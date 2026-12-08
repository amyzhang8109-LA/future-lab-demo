"""Turn-level support for self-reported experiences in workplace conversations."""
import re

from advisor import diagnose

CHOICES = '你可以继续倾诉、分析问题、调整行动方案，或先聊到这里。'
INTENTS = {
    '继续倾诉': 'listen',
    '只想倾诉': 'listen',
    '我只想倾诉': 'listen',
    '分析问题': 'analyze',
    '帮我分析': 'analyze',
    '调整行动方案': 'adjust',
    '帮我调整行动方案': 'adjust',
    '先聊到这里': 'pause',
    '暂时结束对话': 'pause',
}

EMOTIONS = (
    ('沮丧|挫败|灰心|心灰意冷|泄气', '听起来，这件事让你有些挫败。'),
    ('焦虑|担心|紧张|不安|心里没底|慌', '听起来，这件事让你有些担心。'),
    ('愤怒|生气|气愤|气死了|火大|恼火', '听起来，这件事让你很生气。'),
    ('委屈|冤枉', '听起来，你在这件事里感到委屈。'),
    ('失望|心寒', '听起来，事情的发展让你有些失望。'),
    ('开心|高兴|欣慰|松了口气', '听起来，这个进展让你挺高兴。'),
    ('自信|有信心|有把握', '听起来，你对接下来要做的事更有把握了。'),
)
NEGATED = re.compile(r'(?:不再|不怎么|不太|并不|不|没(?:有)?|不是)(?:觉得|感到|那么|很|特别|有点)?$')
SELF_REPORT = re.compile(r'我(?:现在|当时|今天|真的|其实|确实|也|自己|心里|觉得|感到|有点|很|特别|好|挺|还是|非常)*$')
OTHER_REPORT = re.compile(r'(?:老板|领导|主管|同事|经理|客户|团队|他|她)(?:说|觉得|看起来|很|也|都|有点|特别|挺|很是|非常|还)*$')


def intent(text):
    return INTENTS.get(text.strip(' 。！!？?，,'))


def empathy(text):
    text = re.sub(r'“[^”]*”|「[^」]*」|‘[^’]*’|"[^"]*"', ' 引语 ', text)
    for clause in re.split(r'[，,。！!？?；;\n]', text):
        if re.search(r'[“”「」"‘’]', clause) or clause.endswith(('吗', '呢')):
            continue
        for pattern, reply in EMOTIONS:
            for match in re.finditer(pattern, clause):
                prefix = clause[:match.start()]
                if NEGATED.search(prefix) or OTHER_REPORT.search(prefix):
                    continue
                if SELF_REPORT.search(prefix) or re.fullmatch(
                    r'(?:现在|当时|真的|太|好|很|有点|挺|特别|非常|感到|觉得)*', prefix
                ):
                    return reply
    return ''


def adjustment(text):
    if re.search(r'没(?:有)?(?:拿到|给(?:我)?)?(?:访问)?权限|权限不足|无权|没(?:有)?授权|未授权', text):
        return '你提到权限受限。可以先记下需要访问的内容，再向有权负责人确认申请方式。'
    if re.search(r'没(?:有)?时间|来不及|时间不够|排不开|太忙', text):
        return '你提到时间不够。可以把这一步缩成五分钟，只记下当前最需要确认的一件事。'
    if re.search(r'没(?:有)?回复|没回(?:我|消息)|未回复|等.{0,8}回复', text):
        return '你提到还在等回复。可以先写好一句待确认的问题，再决定何时跟进。'
    if re.search(r'(?:缺|拿不到|没(?:有)?).{0,4}(?:数据|资料|材料)', text):
        return '你提到缺少资料。可以先列出最影响判断的一项，再确认谁能提供。'
    return '具体卡在哪一步？知道障碍后，我们可以一起把下一步缩小，或重新安排。'


def reflection(text):
    if re.search(r'没(?:有)?(?:真正)?解决|未解决|还没|尚未|如果|希望|能否|(?:[吗么]|[?？])$', text):
        return ''
    if re.search(r'(?:问题|分歧|争议|阻塞|这件事).{0,5}(?:已|终于|顺利)?解决了|(?:已经|终于|成功)解决了|问题已解决', text):
        return '按你说的，这个问题已经解决了。可以回顾一下，哪一步带来了变化，下次遇到类似情况时能复用什么？'
    return ''


def companion_reply(messages):
    current = messages[-1]['text']
    selected = intent(current)
    acknowledgment = empathy(current)
    previous_report = next(
        (entry['text'] for entry in reversed(messages[:-1])
         if entry['role'] == 'user' and not intent(entry['text'])
         and entry.get('summary_resolution') not in ('pending', 'rejected')), ''
    )

    if selected == 'listen' or re.search(r'^我?(?:现在)?只想(?:倾诉|吐槽|说说)', current):
        response = dict(text='我在听。你可以从最想说的那一段开始。', rules=[])
    elif selected == 'pause':
        response = dict(text='好，我们先停在这里。想继续时，随时可以回来。', rules=[])
    elif selected == 'adjust':
        response = dict(text=adjustment(previous_report), rules=[])
    else:
        reports = [entry for entry in messages if entry['role'] != 'user' or not intent(entry['text'])]
        outcome = reflection(current)
        if outcome:
            response = dict(text=outcome, rules=[])
        else:
            if selected == 'analyze':
                response = (diagnose(reports, current=previous_report) if previous_report
                            else dict(text='你想分析的是哪件事？', rules=[]))
            else:
                response = diagnose(reports)
            if selected != 'analyze' and acknowledgment:
                response['text'] += '\n\n' + CHOICES
    if acknowledgment:
        response['text'] = acknowledgment + '\n\n' + response['text']
    return response
