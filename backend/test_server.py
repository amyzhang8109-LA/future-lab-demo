from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import os
from unittest.mock import patch

# Source-only CI uses identifiers; a Mac checkout with the private catalog
# still tests the full imported rules.
if not Path(__file__).with_name('rules.private.json').exists():
    os.environ['NEXTSTEP_DEMO_RULES'] = '1'

from fastapi.testclient import TestClient
import server
from advisor import PATHS, diagnose, feedback
from import_rules import build

class LoopTests(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(TemporaryDirectory(dir=Path(__file__).resolve().parents[1] / 'tmp'))
        previous = server.DB
        self.addCleanup(setattr, server, 'DB', previous)
        server.DB = Path(temp) / 'tests.sqlite'
        self.client = self.enterContext(TestClient(server.app))

    def api(self, method, path, status=200, token=None, **body):
        options = {'headers':{'Authorization':'Bearer ' + token}} if token else {}
        if body:
            options['json'] = body
        response = self.client.request(method, path, **options)
        self.assertEqual(response.status_code, status, response.text)
        return response.json()

    def account(self, email='alpha@example.test'):
        return self.api('POST','/register',201,email=email,password='test-account-pass')['token']

    def test_demo_access_gate_protects_browser_and_api(self):
        with patch.dict(os.environ, {'NEXTSTEP_DEMO_ACCESS_CODE': 'fictional-access-code-123456'}):
            with TestClient(server.app, base_url='https://testserver') as browser:
                self.assertEqual(browser.get('/', follow_redirects=False).status_code, 303)
                self.assertEqual(browser.get('/health').status_code, 401)
                self.assertIn('访问码', browser.get('/demo-access').text)
                self.assertEqual(browser.post('/demo-access', data={'code': 'wrong'}).status_code, 403)
                accepted = browser.post('/demo-access',
                                        data={'code': 'fictional-access-code-123456'},
                                        follow_redirects=False)
                self.assertEqual(accepted.status_code, 303)
                self.assertIn('Secure', accepted.headers['set-cookie'])
                self.assertEqual(browser.get('/health').status_code, 200)
                account = browser.post('/register', json={
                    'email': 'demo-gate@example.test', 'password': 'fictional-pass-1234'})
                self.assertEqual(account.status_code, 201)
                self.assertEqual(browser.get('/me', headers={
                    'Authorization': 'Bearer ' + account.json()['token']}).status_code, 200)
            with patch.object(server, 'RULE_SOURCE', 'private_catalog'):
                with self.assertRaisesRegex(RuntimeError, 'identifier-only rules'):
                    with TestClient(server.app):
                        pass

    def test_complete_flow_and_restart(self):
        self.assertEqual(self.api('GET','/health')['rules'], 20)
        token = self.account()
        self.api('PUT','/me',token=token,role=None)
        chat = self.api('POST','/conversations',201,token,text='老板认为增长慢')
        base = '/conversations/' + chat['id']
        self.assertEqual(chat['status'],'draft')
        self.assertEqual(chat['messages'][-1]['rules'],['RULE-007-A'])
        self.assertNotIn('options',chat['messages'][-1])
        chat = self.api('POST',base+'/messages',token=token,text='过去两个月转化率从8%降到6%。')
        options = chat['messages'][-1]['options']
        self.assertEqual(len(options),2)
        self.assertEqual(set(options[0]),set(options[1]))
        self.assertNotEqual(options[0]['title'], options[1]['title'])
        self.assertTrue(chat['messages'][-1]['risk'])
        form = dict(title=options[0]['title'],goal='核查增长',done=options[0]['done'],due='2026-12-01')
        self.api('POST',base+'/actions',409,token,**form)
        chat = self.api('POST',base+'/track',token=token,title='增长核查')
        self.assertEqual(len(chat['messages']),4)
        self.api('POST',base+'/track',409,token,title='重复确认')
        chat = self.api('POST',base+'/actions',201,token,**form)
        action_path = base+'/actions/'+chat['actions'][0]['id']
        form['done'] = '列出转化率和计算口径'
        self.api('PUT',action_path,token=token,**form)
        chat = self.api('POST',action_path+'/feedback',token=token,text='还没做，数据团队没有给我访问权限')
        self.assertEqual(chat['actions'][0]['status'],'pending')
        self.assertEqual(chat['actions'][0]['pending_feedback']['suggested'],'blocked')
        self.assertIn('向有权负责人确认申请方式',
                      chat['actions'][0]['pending_feedback']['guidance'])
        self.assertEqual(chat['actions'][0]['title'], form['title'])
        self.api('POST',action_path+'/feedback',409,token,text='重复反馈')
        chat = self.api('POST',action_path+'/resolve',token=token,accept=True)
        self.assertEqual(chat['actions'][0]['status'],'blocked')
        self.api('POST',action_path+'/feedback',token=token,text='希望延期')
        self.api('POST',action_path+'/resolve',422,token,accept=True)
        chat = self.api('POST',action_path+'/resolve',token=token,accept=True,due='2026-12-03')
        self.assertEqual(chat['actions'][0]['due'],'2026-12-03')
        self.api('POST',action_path+'/feedback',token=token,text='已完成')
        chat = self.api('POST',action_path+'/resolve',token=token,accept=True)
        self.assertEqual(chat['actions'][0]['status'],'done')
        self.assertEqual(chat['status'],'open')
        chat = self.api('POST',base+'/messages',token=token,text='更正：转化率是7%。')
        self.assertNotIn('7%',chat['summaries'][-1]['text'])
        chat = self.api('POST',base+'/summary/resolve',token=token,accept=True)
        self.assertIn('7%',chat['summaries'][-1]['text'])
        self.assertTrue(chat['summaries'][-1]['source'])
        self.api('PUT',base+'/summary',token=token,text='从8%降至7%，数据已核对。')
        self.api('POST',base+'/status/closed',token=token)
        self.api('POST',base+'/messages',409,token,text='继续')
        self.api('POST','/logout',token=token)
        self.api('GET',base,401,token)
        with TestClient(server.app) as restarted:
            self.client = restarted
            token = self.api('POST','/login',email='alpha@example.test',password='test-account-pass')['token']
            self.assertEqual(self.api('GET','/me',token=token)['onboarded'],1)
            chat = self.api('POST',base+'/status/open',token=token)
            self.assertEqual(len(chat['messages']),6)
            self.assertEqual(chat['actions'][0]['done'],form['done'])
            self.assertEqual(len(chat['actions'][0]['feedback']),3)
            self.assertEqual(len(chat['summaries']),7)
            listing = self.api('GET','/conversations',token=token)
            self.assertEqual(listing[0]['actions'],chat['actions'])

    def test_empathy_for_seven_self_reported_emotions(self):
        token = self.account()
        scenarios = {
            '老板否决了方案，我很沮丧': '挫败',
            '老板否决了方案，我很愤怒，他肯定在针对我': '生气',
            '老板否决了方案，我很焦虑': '担心',
            '老板否决了方案，我觉得委屈': '委屈',
            '老板否决了方案，我很失望': '失望',
            '方案通过了，我很开心': '高兴',
            '我对下次汇报准备充分，我很自信': '把握',
        }
        for text, expected in scenarios.items():
            with self.subTest(text=text):
                chat = self.api('POST', '/conversations', 201, token, text=text)
                reply = chat['messages'][-1]
                self.assertIn(expected, reply['text'].splitlines()[0])
                self.assertTrue(reply['text'].startswith('听起来'))
                self.assertNotIn('针对', reply['text'])
                self.assertNotIn('症', reply['text'])
                self.assertEqual(chat['summaries'][-1]['text'], text)
                self.assertEqual(chat['actions'], [])
                self.assertEqual(chat['status'], 'draft')
                self.assertEqual(set(reply), {'id', 'role', 'text', 'at', 'rules'})
                restored = self.api('GET', '/conversations/' + chat['id'], token=token)
                self.assertEqual(restored['messages'][-1], reply)

    def test_empathy_preserves_expert_paths_and_user_choice(self):
        token = self.account()
        chat = self.api('POST', '/conversations', 201, token,
                        text='老板叫停方案，因为预算不足，我很沮丧')
        base = '/conversations/' + chat['id']
        reply = chat['messages'][-1]
        baseline = diagnose([chat['messages'][0]])
        for field in ('rules', 'risk', 'options'):
            self.assertEqual(reply[field], baseline[field])
        self.assertTrue(all(choice in reply['text'] for choice in
                            ('继续倾诉', '分析问题', '调整行动方案', '先聊到这里')))
        chat = self.api('POST', base + '/messages', token=token, text='继续倾诉')
        self.assertIn('我在听', chat['messages'][-1]['text'])
        self.assertNotIn('options', chat['messages'][-1])
        chat = self.api('POST', base + '/messages', token=token, text='先聊到这里')
        self.assertIn('先停', chat['messages'][-1]['text'])
        self.assertEqual(chat['status'], 'draft')
        self.assertEqual(len(chat['summaries']), 1)
        chat = self.api('POST', base + '/messages', token=token, text='分析问题')
        self.assertEqual(chat['messages'][-1]['options'], baseline['options'])
        chat = self.api('POST', base + '/messages', token=token, text='调整行动方案')
        self.assertIn('卡在哪一步', chat['messages'][-1]['text'])
        self.assertEqual(chat['actions'], [])

    def test_empathy_does_not_project_negated_or_reported_emotions(self):
        token = self.account()
        for text in ('我不焦虑', '我没有很生气', '他说他很开心', '老板说：“昨天，我很沮丧”',
                     '焦虑吗？', '我想提高自信'):
            with self.subTest(text=text):
                chat = self.api('POST', '/conversations', 201, token, text=text)
                self.assertFalse(chat['messages'][-1]['text'].startswith('听起来'))

    def test_adjustment_uses_the_reported_obstacle(self):
        token = self.account()
        for report, smaller_step in (
            ('我还没做，因为今天没有时间，我很焦虑', '缩成五分钟'),
            ('对方还没回复，沟通卡住了', '先写好一句待确认的问题'),
            ('我还没拿到数据，分析没法做', '先列出最影响判断的一项'),
        ):
            with self.subTest(report=report):
                chat = self.api('POST', '/conversations', 201, token, text=report)
                path = '/conversations/' + chat['id'] + '/messages'
                adjusted = self.api('POST', path, token=token, text='调整行动方案')
                self.assertIn(smaller_step, adjusted['messages'][-1]['text'])
                self.assertEqual(adjusted['summaries'], chat['summaries'])
                self.assertEqual(adjusted['actions'], [])

    def test_recognition_follows_reported_resolution(self):
        token = self.account()
        chat = self.api('POST', '/conversations', 201, token,
                        text='双方确认了分工，项目阻塞终于解决了，我很开心')
        reply = chat['messages'][-1]['text']
        self.assertTrue(reply.startswith('听起来'))
        self.assertIn('按你说的', reply)
        self.assertIn('哪一步带来了变化', reply)
        self.assertEqual(chat['status'], 'draft')
        base = '/conversations/' + chat['id']
        for text in ('问题还没解决', '如果问题解决了再复盘', '问题解决了吗？'):
            chat = self.api('POST', base + '/messages', token=token, text=text)
            self.assertNotIn('这个问题已经解决了', chat['messages'][-1]['text'])

    def test_isolation_and_validation(self):
        token, other = self.account(), self.account('beta@example.test')
        self.api('POST','/register',409,email='ALPHA@example.test',password='test-account-pass')
        self.api('POST','/login',401,email='alpha@example.test',password='wrong-password')
        chat = self.api('POST','/conversations',201,token,text='你好')
        self.assertEqual(chat['status'],'draft')
        self.assertNotIn('title',chat['messages'][-1])
        self.assertEqual(self.api('GET','/conversations',token=other),[])
        base = '/conversations/' + chat['id']
        self.api('GET',base,404,other)
        self.api('POST',base+'/messages',404,other,text='尝试修改')
        self.api('PUT',base+'/summary',404,other,text='尝试修改摘要')
        self.api('POST',base+'/status/closed',404,other)
        self.api('POST',base+'/track',404,other,title='尝试建卡')
        self.api('POST',base+'/actions',404,other,title='行动',goal='目标',done='完成',due='2026-12-01')
        self.api('POST','/conversations',422,token,text='x'*3001)
        self.api('POST','/conversations',422,token,text='  ')

    def test_rules_and_exclusions(self):
        from import_rules import ARCHIVE
        if not ARCHIVE.exists():
            self.skipTest('Original expert archive is not in the public source package')
        rules = build()
        self.assertEqual(rules,server.RULES)
        self.assertEqual(len(rules),20)
        self.assertEqual(set(rules),{'RULE-'+path[0] for path in PATHS})
        self.assertTrue(all(rule['status']=='confirmed' and rule['lines'][0] > 0 for rule in rules.values()))
        samples = {
            '老板叫停方案':'001','战略优先不一样':'002','方案的跨部门共识':'003',
            '需要衡量机会成本':'004','老板质疑我做更大项目':'005-A',
            '项目经理遇到跨部门风险':'005-B','要做重大决策':'005-C','资源被调走':'006',
            '增长慢':'007-A','更换渠道':'007-B','增长汇报':'007-C','已批准试点':'007-D',
            '测试到期':'007-E','会员体系升级':'008-A','会员体系须六周完成':'008-B',
            '跨部门卡住':'008-C','需要老板协调':'008-D','需求一直变更':'008-E',
            '技术延期':'008-F','会员上线后复购下降':'008-G',
        }
        for text, rule in samples.items():
            with self.subTest(rule=rule):
                self.assertEqual(diagnose([{'role':'user','text':text}])['rules'], ['RULE-'+rule])
        for text in ('绩效争议','晋升受阻'):
            self.assertEqual(diagnose([{'role':'user','text':text}])['rules'],[])
        self.assertEqual(feedback('没完成')[0],'blocked')

if __name__ == '__main__':
    unittest.main()
