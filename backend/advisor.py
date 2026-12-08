"""Deterministic, local diagnostic paths. Guidance is product copy, not archive text."""
import json
import os
import re
from pathlib import Path

# More specific situations precede the general entry point for each case.
PATHS = [
    ('008-G', r'(会员|跨部门).*(上线后|复购|上线效果)|上线后.*复购', '上线效果', '现在观察到的业务指标是什么，采用什么口径？', '指标|口径|转化|复购率', '核对交付与使用数据', '比较目标人群在观察周期内的业务结果', '在口径与观察周期明确前，避免把结果归因于某个功能。'),
    ('008-F', r'技术.{0,8}(延期|延迟)|开发延期', '技术延期', '技术负责人已确认哪个环节影响关键路径？', '关键路径|负责人.{0,8}(确认|反馈)|因为', '与技术负责人重估交付', '整理范围与期限调整供决策', '范围、资源和期限的重大变更需要授权。'),
    ('008-E', r'需求.{0,5}(变更|频繁变化)|共同目标', '协作中的需求变更', '目前谁确认需求变更及影响？', '审批|确认人|负责人', '对齐共同目标及负责人', '明确需求变更与重大偏差升级流程', ''),
    ('008-D', r'老板协调|协调必要资源|需要老板.{0,5}授权', '协调资源与授权', '需要哪位负责人决定哪些资源？', '负责人|管理层|审批', '汇总已有协调与资源缺口', '列出需授权的资源请求供决策', '在获得授权前避免承诺交付结果。'),
    ('008-C', r'(跨部门|技术|产品).{0,12}(卡住|不配合|优先级冲突)|升级沟通', '跨部门阻塞', '你已和相关负责人核实了哪些具体阻塞？', '已沟通|确认|因为', '与负责人核实剩余障碍', '向有权者说明事实、路径和待决事项', ''),
    ('008-B', r'(会员|跨部门|开发).{0,20}(期限|[0-9六八]+周|工期)', '跨部门交付期限', '当前确认的范围和预计工期各是什么？', '工期|[0-9六八]+周|关键路径', '比较可交付范围与关键路径', '整理资源或时间调整供有权者决定', '交付范围、资源与期限未经授权前，不应对外承诺。'),
    ('007-E', r'(试验|试点|测试).{0,18}(结束|到期|复购|回报|延长|积极信号)', '试验复盘', '下一轮要补充哪条证据？', '目标|退出|验证|预算', '界定有限续试的证据目标与退出条件', '暂停或重设试验并复核信息增量', '继续试验前明确预算、存量业务保护和审批边界。'),
    ('007-D', r'(试验|试点|测试).{0,10}(获批|批准)|批准.{0,10}(试验|试点|测试)', '已获批试验', '目前最需要监测哪项经营或存量业务指标？', '转化|复购|指标|获客成本', '落地已批准的监测计划', '梳理异常时的上报和调整办法', '重大异常应及时升级，重大预算变更须经授权。'),
    ('007-C', r'(增长|运营).{0,16}(催|汇报|今天)', '运营阶段汇报', '目前哪个发现已经有数据支持？', '数据|指标|下降|上升', '整理事实、假设和待决事项', '在授权内做低成本、可逆的验证', ''),
    ('007-B', r'客户需求|更换渠道|用户定位|渠道匹配', '需求与渠道匹配', '哪些现象能帮助区分客户需求变化和渠道效率下降？', '访谈|反馈|转化|留存', '通过客户分群核实需求变化', '比较现有渠道的转化与触达', ''),
    ('007-A', r'增长|业绩差|运营调整', '经营增长诊断', '这里的增长指哪个指标，近期变化是什么？', '转化率|收入|营收|销售额|留存率|复购率|活跃|用户数|订单量|%|％', '校验指标口径和历史基线', '按用户、产品或渠道做分群对比', '同期变化只能提供线索，因果关系仍需验证。'),
    ('006', r'资源.{0,10}(调配|调走|优先)|原项目.{0,10}(移交|风险)', '项目资源变动', '目前需要移交的责任或关键风险是什么？', '移交|交付|风险|责任', '按管理层优先级梳理责任移交', '披露原项目重大风险并约定升级条件', ''),
    ('005-C', r'重大决策|越权|紧急安全事项', '重大项目决策', '谁有权做这项决定？', '管理层|负责人|审批', '准备事实、理由和可行选择', '向具备权限的人提交待决事项', '紧急安全事项及时升级。'),
    ('005-B', r'项目经理.{0,16}(风险|跨部门)|项目风险', '项目风险协调', '哪项重大风险需要哪个部门处理？', '部门|团队|负责人', '明确风险责任人与处理节点', '把超出控制范围的风险升级并跟踪', ''),
    ('005-A', r'更大项目|质疑.{0,8}能力|按期交付', '更大项目的能力反馈', '对方具体质疑哪项职责或哪次行为？', '职责|行为|例如|比如|证据', '对照更高级职责收集行为证据', '请主管明确期望并约定验证机会', ''),
    ('004', r'机会成本|经济贡献|品牌价值|有限实验', '方案价值核实', '当前哪个价值假设最缺证据？', '成本|收益|预算|数据', '比较贡献与机会成本', '在授权内设计有限验证', ''),
    ('003', r'(方案|否决).{0,12}(跨部门|共识)|共识.{0,6}批准', '方案跨部门依赖', '哪些团队须承诺资源，谁正式批准？', '负责人|审批|批准|资源', '梳理跨部门承诺与依赖', '核实正式决策权与审批节点', '跨部门共识不能代替审批。'),
    ('002', r'战略.{0,8}(优先|冲突)|资源有限|时机不对', '战略与资源取舍', '反馈指向方向冲突还是时间或资源限制？', '战略|资源|时机|方向', '对照当前战略优先事项调整范围', '沉淀证据并约定适合复议的窗口', '最终决策须由有权管理者作出。'),
    ('001', r'否决|被拒|叫停|驳回|老板.{0,8}(不认可|不同意|拒绝|否定|否了)', '方案被否决', '对方明确给出的反馈是什么？', '因为|理由|预算|资源|优先级|战略|证据|风险', '核实否决原因与缺失证据', '整理调整、延后或停止的条件', '明确叫停后，继续执行需重新获得授权。'),
    ('008-A', r'会员体系|会员升级|跨部门', '跨部门协作', '当前最大的阻塞是范围、资源还是决策权限？', '缺人|资源不足|范围|权限|没排期', '与相关负责人核实障碍与影响', '整理可行路径和需管理层决定的事项', ''),
]

# The public checkout can run an explicitly labeled demo without the private
# rule catalog. Demo entries contain identifiers only, never expert text.
RULE_FILE = Path(__file__).with_name('rules.private.json')
if RULE_FILE.exists():
    RULES = json.loads(RULE_FILE.read_text())
    RULE_SOURCE = 'private_catalog'
elif os.environ.get('NEXTSTEP_DEMO_RULES') == '1':
    RULES = {f'RULE-{row[0]}': {'id': f'RULE-{row[0]}'} for row in PATHS}
    RULE_SOURCE = 'demo_identifiers'
else:
    raise RuntimeError('Private rule catalog missing; set NEXTSTEP_DEMO_RULES=1 for an identifier-only demo')

def diagnose(messages, current=None):
    if current is None:
        current = messages[-1]['text']
    if re.search(r'^(你好|您好|谢谢|早上好|在吗)[！!。？?\s]*$', current):
        return dict(text='你好。你可以告诉我现在想处理的一件工作上的事。', rules=[])
    if re.search(r'绩效.{0,6}(争议|申诉|待改进)|晋升.{0,6}(受阻|失败|被拒|没通过)', current):
        return dict(text='你现在最想厘清的是对方给出的具体依据，还是接下来可以采取的行动？', rules=[])
    reports = [m['text'] for m in messages if m['role'] == 'user'
               and m.get('summary_resolution') not in ('pending', 'rejected')]
    context = '\n'.join(reports)
    path = next((row for row in PATHS if re.search(row[1], current)), None)
    if path is None:
        path = next((row for row in PATHS if re.search(row[1], context)), None)
    if path:
        rule, _, title, question, signal, first, second, risk = path
        ids = [RULES[f'RULE-{rule}']['id']]
        if not re.search(signal, context) and not any(question in m['text'].split('\n\n') for m in messages if m['role'] == 'advisor'):
            return dict(text=question, rules=ids)
        result = dict(text=f'可以围绕「{title}」先核实证据，再决定下一步。', rules=ids,
                      title=title, risk=risk)
    else:
        if len(current) < 24 and len(reports) == 1:
            return dict(text='目前发生了什么？你可以先说一个具体事件。', rules=[])
        if not re.search(r'希望|想要|目标|想.{0,8}(解决|做到)|需要', context):
            question = '这件事如果有进展，你最希望看到什么变化？'
            if not any(question in m['text'].split('\n\n') for m in messages if m['role'] == 'advisor'):
                return dict(text=question, rules=[])
        title = '工作问题跟进'
        first, second = '整理目前已知的事实与缺口', '与相关人核对一个具体分歧'
        result = dict(text='先把你描述的情况和仍需核实的判断分开。你可以比较以下两条路径。', rules=[], title=title)
    result['options'] = [
        dict(title=first, condition='适合需要先形成独立判断时。', done='写下已核实的信息、来源及待核实点。'),
        dict(title=second, condition='适合需要与相关人对齐或验证时。', done='记录参与人、确认结果和后续分工。'),
    ]
    return result


def feedback(text):
    if re.search(r'暂停|搁置', text):
        return 'paused', '可以先暂停，等障碍解除后再调整计划。'
    if re.search(r'延期|延后|改期|推迟', text):
        return 'pending', '可以重新选择日期，保留原行动目标。'
    if re.search(r'未完成|没完成|没做|还没|卡住|受阻|没执行|无法|做不了|不顺利', text):
        return 'blocked', '可以先明确卡在哪一步，再决定调整、延期或暂停。'
    if re.search(r'完成|办妥|做完|已提交', text):
        return 'done', '可以确认这条行动的结果，并继续观察问题是否解决。'
    return 'in_progress', '可以按当前进展继续，必要时调整下一步。'
