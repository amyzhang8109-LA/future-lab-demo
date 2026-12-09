/** Browser-only interaction demo for GitHub Pages. No accounts or expert rules. */
type Row = Record<string, any>;
type Conversation = Row & {
  id: string; title: string; status: 'draft' | 'open' | 'closed';
  messages: Row[]; summaries: Row[]; actions: Row[];
  pending_conflict: Row | null; history: Row[]; updated: string;
};

const STORE = 'nextstep-browser-interaction-demo-v1';
const CHOICES = '你可以继续倾诉、分析问题、调整行动方案，或先聊到这里。';
const MOODS: [RegExp, string][] = [
  [/沮丧|挫败|灰心|泄气/, '听起来，这件事让你有些挫败。'],
  [/焦虑|担心|紧张|不安|心里没底/, '听起来，这件事让你有些担心。'],
  [/愤怒|生气|气愤|火大|恼火/, '听起来，这件事让你很生气。'],
  [/委屈|冤枉/, '听起来，你在这件事里感到委屈。'],
  [/失望|心寒/, '听起来，事情的发展让你有些失望。'],
  [/开心|高兴|欣慰|松了口气/, '听起来，这个进展让你挺高兴。'],
  [/自信|有信心|有把握/, '听起来，你对接下来要做的事更有把握了。'],
];
const id = () => globalThis.crypto.randomUUID();
const now = () => new Date().toISOString();

function fail(detail: string): never { throw new Error(detail); }
function load(): Conversation[] {
  try { return JSON.parse(globalThis.localStorage.getItem(STORE) || '[]') as Conversation[]; }
  catch { return []; }
}
function save(rows: Conversation[]): void { globalThis.localStorage.setItem(STORE, JSON.stringify(rows)); }
function required(value: unknown, limit = 3000): string {
  const text = String(value ?? '').trim();
  if (!text || text.length > limit) fail('请填写内容并检查字数');
  return text;
}
function stamp(role: string, text: string, details: Row = {}): Row {
  return {id:id(), role, text, at:now(), ...details};
}
function mood(text: string): string {
  const withoutQuotes = text.replace(/“[^”]*”|「[^」]*」|"[^"]*"/g, ' 引语 ');
  for (const clause of withoutQuotes.split(/[，,。！!？?；;\n]/)) {
    if (/老板说|领导说|同事说|他说|她说/.test(clause)) continue;
    for (const [pattern, reply] of MOODS) {
      const match = pattern.exec(clause);
      if (!match) continue;
      const prefix = clause.slice(0, match.index);
      if (/(?:不|没|不是|不太|不怎么)(?:觉得|感到|很|有点)?$/.test(prefix)) continue;
      if (/我(?:现在|当时|真的|确实|觉得|感到|很|有点|有些|挺|非常)*$/.test(prefix)) return reply;
    }
  }
  return '';
}
function choice(text: string): 'listen' | 'analyze' | 'adjust' | 'pause' | '' {
  const value = text.trim().replace(/[。！!？?，,]$/, '');
  if (['继续倾诉','只想倾诉','我只想倾诉'].includes(value)) return 'listen';
  if (['分析问题','帮我分析'].includes(value)) return 'analyze';
  if (['调整行动方案','帮我调整行动方案'].includes(value)) return 'adjust';
  if (['先聊到这里','暂时结束对话'].includes(value)) return 'pause';
  return '';
}
function adjustment(text: string): string {
  if (/权限|未授权|无权/.test(text)) return '你提到权限受限。先记下需要什么，再向有权负责人确认申请方式。';
  if (/没时间|时间不够|来不及|太忙/.test(text)) return '你提到时间不够。可以先花五分钟，只记下一件最需要确认的事。';
  if (/没回复|未回复|等.*回复/.test(text)) return '你提到还在等回复。先写好一句待确认的问题，再决定何时跟进。';
  if (/缺.*(?:数据|资料)|没拿到.*(?:数据|资料)/.test(text)) return '你提到缺少资料。先列出最影响判断的一项，再确认谁能提供。';
  return '具体卡在哪一步？知道障碍后，我们可以把下一步缩小，或重新安排。';
}
function reflection(text: string): string {
  if (/没解决|未解决|还没|尚未|如果|希望|[吗么?？]$/.test(text)) return '';
  if (/(?:问题|分歧|争议|阻塞|这件事).{0,5}(?:已|终于|顺利)?解决了|(?:已经|终于|成功)解决了/.test(text)) {
    return '按你说的，这个问题已经解决了。哪一步带来了变化，下次遇到类似情况时能复用什么？';
  }
  return '';
}
function diagnose(messages: Row[], current: string): Row {
  if (/^(你好|您好|谢谢|早上好|在吗)[！!。？?\s]*$/.test(current)) {
    return {text:'你好。你可以告诉我现在想处理的一件工作上的事。',rules:[]};
  }
  const context = messages.filter(m => m.role === 'user' && m.summary_resolution !== 'rejected')
    .map(m => m.text).join('\n');
  const growth = /增长|业绩|运营/.test(context);
  const denial = /否决|叫停|驳回|拒绝/.test(context);
  const title = growth ? '经营增长诊断' : denial ? '方案被否决' : '工作问题跟进';
  if (growth && !/转化率|收入|营收|销售额|留存率|复购率|用户数|订单量|[%％]/.test(context)
      && !messages.some(m => m.role === 'advisor' && m.text.includes('这里的增长指哪个指标'))) {
    return {text:'这里的增长指哪个指标，近期变化是什么？',rules:[]};
  }
  if (!growth && !denial && context.length < 24 && messages.filter(m => m.role === 'user').length === 1) {
    return {text:'目前发生了什么？你可以先说一个具体事件。',rules:[]};
  }
  const risk = /没.*(?:授权|权限)|无权|预算|资源承诺/.test(context) ?
    '涉及预算、资源或权限的决定，先确认谁有权批准；不要替组织承诺。' :
    growth ? '同期变化只能提供线索，因果关系仍需验证。' : '';
  const first = growth ? '校验指标口径和历史基线' : denial ? '核实否决原因与缺失证据' : '整理已知事实与待核实点';
  const second = growth ? '按用户、产品或渠道做分群对比' : denial ? '整理调整、延后或停止的条件' : '与相关人核对一个具体分歧';
  return {text:`可以围绕「${title}」先核实证据，再决定下一步。`,rules:[],title,risk,
    options:[
      {title:first,condition:'适合需要先形成独立判断时。',done:'写下已核实的信息、来源及待核实点。'},
      {title:second,condition:'适合需要与相关人对齐或验证时。',done:'记录参与人、确认结果和后续分工。'},
    ]};
}
function answer(messages: Row[]): Row {
  const current = messages[messages.length - 1].text as string;
  const selected = choice(current);
  const previous = [...messages.slice(0, -1)].reverse().find(m => m.role === 'user' && !choice(m.text))?.text || '';
  const acknowledgment = mood(current);
  let response: Row;
  if (selected === 'listen' || /^我?(?:现在)?只想(?:倾诉|吐槽|说说)/.test(current)) {
    response = {text:'我在听。你可以从最想说的那一段开始。',rules:[]};
  } else if (selected === 'pause') {
    response = {text:'好，我们先停在这里。想继续时，随时可以回来。',rules:[]};
  } else if (selected === 'adjust') {
    response = {text:adjustment(previous),rules:[]};
  } else {
    const outcome = reflection(current);
    response = outcome ? {text:outcome,rules:[]} :
      diagnose(messages, selected === 'analyze' ? previous : current);
    if (!outcome && !selected && acknowledgment) response.text += '\n\n' + CHOICES;
  }
  if (acknowledgment) response.text = acknowledgment + '\n\n' + response.text;
  return response;
}
function summarize(conv: Conversation, source: string | null, text: string, kind: string): void {
  const previous = conv.summaries.at(-1)?.text || '';
  const value = kind === 'corrected' || kind === 'conflict_accepted' ? text :
    [previous,text].filter(Boolean).join('\n');
  conv.summaries.push({at:now(),source,text:value.slice(-3000),kind});
}
function report(conv: Conversation, text: string): void {
  if (conv.status === 'closed') fail('请先重开问题');
  const entry = stamp('user',text);
  conv.messages.push(entry);
  let response: Row;
  if (/^(更正|纠正|实际上|其实不是)[:：，,\s]*/.test(text) && conv.summaries.length) {
    if (conv.pending_conflict) fail('请先处理待确认的摘要更正');
    entry.summary_resolution = 'pending';
    conv.pending_conflict = {text:text.replace(/^(更正|纠正|实际上)[:：，,\s]*/, '').trim() || text,source:entry.id};
    response = {text:'你提供了可能改变摘要的信息，请确认是否用这条更正替换当前摘要。',rules:[]};
  } else {
    if (!choice(text)) summarize(conv, entry.id, text, 'user_report');
    response = answer(conv.messages);
  }
  conv.messages.push(stamp('advisor',response.text,response));
}
function tracked(conv: Conversation): void {
  if (conv.status !== 'open') fail('请先确认创建或重开问题');
}
function due(value: unknown): string {
  const text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(text))) fail('请填写 YYYY-MM-DD 日期');
  return text;
}
function feedback(text: string): [string,string] {
  if (/暂停|搁置/.test(text)) return ['paused','可以先暂停，等障碍解除后再调整计划。'];
  if (/延期|延后|改期|推迟/.test(text)) return ['pending','可以重新选择日期，保留原行动目标。'];
  if (/未完成|没完成|没做|还没|卡住|受阻|没执行|无法|做不了/.test(text)) {
    return ['blocked',adjustment(text)];
  }
  if (/完成|办妥|做完|已提交/.test(text)) return ['done','可以确认这条行动的结果，并继续观察问题是否解决。'];
  return ['in_progress','可以按当前进展继续，必要时调整下一步。'];
}

export async function demoRequest(path: string, method: string, body?: unknown): Promise<unknown> {
  const data = body as Row | undefined;
  if (path === '/health') return {status:'ok',rule_source:'browser_demo',diagnosis:'interaction_simulation'};
  const rows = load();
  if (path === '/conversations' && method === 'GET') {
    return rows.sort((a,b) => b.updated.localeCompare(a.updated)).map(conv => ({
      id:conv.id,title:conv.title,status:conv.status,actions:conv.actions,
      snippet:conv.messages.find(m => m.role === 'user')?.text.slice(0,100) || '',updated:conv.updated,
    }));
  }
  if (path === '/conversations' && method === 'POST') {
    const conv: Conversation = {id:id(),title:'',status:'draft',messages:[],actions:[],
      summaries:[],pending_conflict:null,history:[],updated:now()};
    report(conv, required(data?.text));
    rows.unshift(conv); save(rows); return conv;
  }
  const parts = path.split('/').filter(Boolean);
  if (parts[0] !== 'conversations' || !parts[1]) fail('演示请求不存在');
  const conv = rows.find(row => row.id === parts[1]);
  if (!conv) fail('对话不存在');
  if (parts.length === 2 && method === 'GET') return conv;
  if (parts[2] === 'messages' && method === 'POST') report(conv, required(data?.text));
  else if (parts[2] === 'track' && method === 'POST') {
    if (conv.status !== 'draft') fail('此对话已有问题卡');
    conv.title = required(data?.title,120); conv.status = 'open';
  } else if (parts[2] === 'summary' && parts[3] === 'resolve' && method === 'POST') {
    if (!conv.pending_conflict) fail('没有待确认的更正');
    const source = conv.pending_conflict.source;
    if (data?.accept) summarize(conv,source,conv.pending_conflict.text,'conflict_accepted');
    const message = conv.messages.find(m => m.id === source);
    if (message) message.summary_resolution = data?.accept ? 'accepted' : 'rejected';
    conv.pending_conflict = null;
  } else if (parts[2] === 'summary' && method === 'PUT') {
    summarize(conv,null,required(data?.text),'corrected');
  } else if (parts[2] === 'status' && method === 'POST') {
    const next = parts[3];
    if (!((conv.status === 'open' && next === 'closed') || (conv.status === 'closed' && next === 'open'))) {
      fail('此状态变更不可用');
    }
    conv.status = next as 'open' | 'closed';
  } else if (parts[2] === 'actions' && method === 'POST' && parts.length === 3) {
    tracked(conv);
    conv.actions.push({id:id(),title:required(data?.title,120),goal:required(data?.goal,200),
      done:required(data?.done,300),due:due(data?.due),status:'pending',feedback:[],pending_feedback:null});
  } else if (parts[2] === 'actions' && parts[3]) {
    tracked(conv);
    const action = conv.actions.find(a => a.id === parts[3]);
    if (!action) fail('行动不存在');
    if (parts.length === 4 && method === 'PUT') {
      Object.assign(action,{title:required(data?.title,120),goal:required(data?.goal,200),
        done:required(data?.done,300),due:due(data?.due)});
    } else if (parts[4] === 'feedback' && method === 'POST') {
      if (action.pending_feedback) fail('请先处理前一条反馈');
      const text = required(data?.text);
      const [suggested,guidance] = feedback(text);
      const entry = {id:id(),text,at:now(),suggested,guidance:[mood(text),reflection(text),guidance].filter(Boolean).join('\n\n')};
      action.feedback.push(entry); action.pending_feedback = entry;
      summarize(conv,entry.id,`行动「${action.title}」反馈：${text}`,'feedback');
    } else if (parts[4] === 'resolve' && method === 'POST') {
      if (!action.pending_feedback) fail('没有待确认的反馈');
      if (data?.accept) {
        if (action.pending_feedback.suggested === 'pending' && !data.due) fail('延期需要指定日期');
        action.status = action.pending_feedback.suggested;
        if (data.due) action.due = due(data.due);
      }
      action.pending_feedback.accepted = !!data?.accept;
      action.pending_feedback = null;
    } else fail('演示请求不存在');
  } else fail('演示请求不存在');
  conv.updated = now(); save(rows); return conv;
}
