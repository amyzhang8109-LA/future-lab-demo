import React, { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, TextInputProps, View,
} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {demoRequest} from './src/demoApi';

type Option = {title: string; condition: string; done: string};
type Message = {id: string; role: 'user' | 'advisor'; text: string; title?: string;
  risk?: string; rules?: string[]; options?: Option[]};
type Summary = {at: string; text: string; kind: string; source: string | null};
type ActionForm = {title: string; goal: string; due: string; done: string};
type Feedback = {id: string; text: string; suggested: string; guidance: string; accepted?: boolean};
type Action = ActionForm & {id: string; status: string; pending_feedback: Feedback | null; feedback: Feedback[]};
type Item = {id: string; title: string; status: 'draft' | 'open' | 'closed'; actions: Action[]};
type Overview = Item & {snippet: string; updated: string};
type Conversation = Item & {messages: Message[]; summaries: Summary[];
  pending_conflict: {text: string} | null};
type Profile = {email: string; role: string | null; onboarded: number};
type Tab = 'AI参谋' | '我的事项' | '我的';
const tabs: Tab[] = ['AI参谋', '我的事项', '我的'];
const roles = ['员工/专业人士', '管理者', '企业负责人/创业者'];
const states: Record<string, string> = {
  pending: '待行动', blocked: '受阻', paused: '已暂停', done: '已完成', in_progress: '进行中',
};
const summaryKinds: Record<string, string> = {user_report:'用户陈述', feedback:'行动反馈',
  corrected:'用户编辑', conflict_accepted:'用户确认更正'};
// The exported web app is served by FastAPI, so browser API calls stay on
// the same origin. Native builds still use a reachable backend address.
const local = Platform.OS === 'web' ? '' : Platform.OS === 'android' ? 'http://10.0.2.2:8765' : 'http://127.0.0.1:8765';
const endpoint = (process.env.EXPO_PUBLIC_NEXTSTEP_URL || local).replace(/\/$/, '');
const browserDemo = Platform.OS === 'web' && process.env.EXPO_PUBLIC_STATIC_DEMO === '1';
const defaultAction = {id: '', title: '', goal: '', due: '', done: ''};

class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function request<T>(path: string, token: string, method = 'GET', body?: unknown): Promise<T> {
  if (browserDemo) return demoRequest(path, method, body) as Promise<T>;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(endpoint + path, {
      method, signal: controller.signal,
      headers: {'Content-Type': 'application/json', ...(token ? {Authorization: 'Bearer ' + token} : {})},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new RequestError(typeof data.detail === 'string' ? data.detail : '请检查填写内容和日期格式', response.status);
    }
    return data;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new Error('本地服务连接失败，请检查网络和服务地址后重试。');
  } finally {
    clearTimeout(timer);
  }
}

function Button({label, onPress, quiet = false, disabled = false}: {
  label: string; onPress: () => void; quiet?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[s.button, quiet && s.quiet, disabled && s.disabled]}>
    <Text style={[s.buttonText, quiet && s.quietText]}>{label}</Text>
  </Pressable>;
}

function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor="#626B62" {...props}
    style={[s.input, props.multiline && s.multiline, props.style]}/>;
}

function byDate(a: Action, b: Action) { return a.due.localeCompare(b.due); }

export default function App() {
  return <SafeAreaProvider><NextStep/></SafeAreaProvider>;
}

function NextStep() {
  const [ruleSource, setRuleSource] = useState('');
  const [token, setToken] = useState(browserDemo ? 'browser-demo' : '');
  const [profile, setProfile] = useState<Profile | null>(browserDemo ?
    {email:'演示访客（仅此浏览器）',role:null,onboarded:1} : null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState<Tab>('AI参谋');
  const [items, setItems] = useState<Overview[]>([]);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [composing, setComposing] = useState(false);
  const [text, setText] = useState('');
  const [title, setTitle] = useState<string | null>(null);
  const [form, setForm] = useState<(typeof defaultAction & {messageId?: string}) | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [view, setView] = useState<'问题' | '日期'>('问题');
  const [feedback, setFeedback] = useState({id: '', text: ''});
  const [reschedule, setReschedule] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = React.useRef(false);

  React.useEffect(() => {
    void request<{rule_source: string}>('/health', '').then(result => setRuleSource(result.rule_source)).catch(() => {});
    if (browserDemo) void refresh('browser-demo');
  }, []);

  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await work(); }
    catch (err) {
      if (err instanceof RequestError && err.status === 401 && token) resetAccount();
      setError(err instanceof Error ? err.message : '操作失败，请重试');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function resetConversation() {
    setConv(null);
    setComposing(false);
    setText('');
    setTitle(null);
    setForm(null);
    setSummary(null);
    setShowSummary(false);
    setShowHistory(false);
    setFeedback({id: '', text: ''});
    setReschedule({});
  }

  function resetAccount() {
    resetConversation();
    setToken('');
    setProfile(null);
    setItems([]);
    setTab('AI参谋');
    setPassword('');
  }

  async function refresh(auth = token) {
    setItems(await request<Overview[]>('/conversations', auth));
  }

  function authenticate(mode: 'register' | 'login') {
    void run(async () => {
      const session = await request<{token: string}>('/' + mode, '', 'POST', {email, password});
      const me = await request<Profile>('/me', session.token);
      await refresh(session.token);
      setProfile(me);
      setPassword('');
      setToken(session.token);
    });
  }

  function enter(id: string) {
    void run(async () => {
      const conversation = await request<Conversation>('/conversations/' + id, token);
      resetConversation();
      setConv(conversation);
      setTab('AI参谋');
    });
  }

  const path = conv ? '/conversations/' + conv.id : '/conversations';
  async function change(suffix: string, method: string, body?: unknown) {
    const updated = await request<Conversation>(path + suffix, token, method, body);
    setConv(updated);
  }

  function send() {
    if (!text.trim()) return;
    void run(async () => {
      await change(conv ? '/messages' : '', 'POST', {text});
      setText('');
      setComposing(false);
    });
  }

  function swap(next: Tab) {
    if (busy) return;
    if (next === '我的事项' || (next === 'AI参谋' && !conv)) void run(() => refresh());
    setTab(next);
  }

  const userMessages = conv?.messages ?? [];
  const latest = [...userMessages].reverse().find(message => message.role === 'advisor');
  const open = items.filter(item => item.status === 'open');
  const earliest = (item: Item) => item.actions.filter(action => ['pending','in_progress','blocked'].includes(action.status))
    .sort(byDate)[0]?.due ?? '9999-12-31';
  const priority = open.sort((a, b) => earliest(a).localeCompare(earliest(b)))[0];
  const dated = items.flatMap(item => item.actions.map(action => ({action, item})))
    .sort((a, b) => byDate(a.action, b.action));

  const submit = (label: string, callback: () => Promise<void>, quiet = false) =>
    <Button label={label} onPress={() => void run(callback)} quiet={quiet} disabled={busy}/>;

  const closeProblem = (closed: boolean) => {
    const label = closed ? '确认结束' : '确认重开';
    if (Platform.OS === 'web') {
      if (globalThis.confirm(`${label}？对话、反馈与行动记录会保留。`)) {
        void run(() => change('/status/' + (closed ? 'closed' : 'open'), 'POST'));
      }
      return;
    }
    Alert.alert(label, closed ? '对话、反馈与行动记录会保留。' : '在原对话继续跟进。', [
      {text:'取消', style:'cancel'},
      {text:label, onPress:() => void run(() => change('/status/' + (closed ? 'closed' : 'open'), 'POST'))},
    ]);
  };

  function renderForm() {
    if (!form) return null;
    const fields = [['goal','目标'],['title','下一步'],['due','日期（YYYY-MM-DD）'],['done','完成标准']] as const;
    return <View style={s.card}>
      <Text style={s.heading}>{form.id ? '编辑行动' : '确认行动'}</Text>
      {fields.map(([key, label]) => <View key={key} style={s.group}>
        <Text style={s.muted}>{label}</Text>
        <Field accessibilityLabel={label} value={form[key]} onChangeText={value => setForm({...form,[key]:value})}/>
      </View>)}
      {submit(form.id ? '确认保存修改' : '确认保存行动', async () => {
        if (conv?.status === 'draft') throw new Error('请先确认创建问题');
        const {id, title, goal, due, done} = form;
        const body = {title, goal, due, done};
        await change('/actions' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', body);
        setForm(null);
      })}
      <Button label="取消" quiet onPress={() => setForm(null)}/>
    </View>;
  }

  function renderAction(action: Action) {
    const suffix = '/actions/' + action.id;
    const pending = action.pending_feedback;
    return <View key={action.id} style={s.card}>
      <Text style={s.heading}>{action.title}</Text>
      <Text style={s.muted}>{action.due} · {states[action.status]}</Text>
      <Text style={s.body}>目标 {action.goal}</Text>
      <Text style={s.body}>完成标准 {action.done}</Text>
      {action.feedback.length > 0 && <Text style={s.muted}>
        最近反馈 {action.feedback[action.feedback.length - 1].text}
      </Text>}
      {conv?.status === 'open' && <>
        {pending ? <>
          <Text style={s.body}>{pending.guidance}</Text>
          {pending.suggested === 'pending' && <Field accessibilityLabel="新的行动日期"
            placeholder="新日期（YYYY-MM-DD）" value={reschedule[action.id] || ''}
            onChangeText={value => setReschedule({...reschedule, [action.id]:value})}/>}
          {submit('确认更新为' + states[pending.suggested], () =>
            change(suffix + '/resolve', 'POST', {accept:true, due:pending.suggested === 'pending' ? reschedule[action.id] || null : null}))}
          {submit('保留原状态', () => change(suffix + '/resolve', 'POST', {accept:false}), true)}
        </> : <>
          {feedback.id === action.id ? <>
            <Field accessibilityLabel="行动反馈" placeholder="做到了哪一步，或者卡在了哪里？" multiline
              value={feedback.text} onChangeText={value => setFeedback({id:action.id,text:value})}/>
            <View style={s.row}>{['已完成','遇到障碍，暂时卡住','希望延期','希望暂停'].map(value =>
              <Button key={value} label={value} quiet onPress={() => setFeedback({id:action.id,text:value})}/>)}</View>
            {submit('提交反馈', async () => {
              await change(suffix + '/feedback','POST',{text:feedback.text});
              setFeedback({id:'',text:''});
            })}
          </> : <Button label="反馈进展" quiet onPress={() => setFeedback({id:action.id,text:''})}/>}
          <Button label="编辑行动" quiet onPress={() => setForm({
            id:action.id, title:action.title, goal:action.goal, done:action.done, due:action.due,
          })}/>
        </>}
      </>}
    </View>;
  }

  function renderConversation() {
    if (!conv) return null;
    const current = conv.summaries[conv.summaries.length - 1];
    return <>
      <View style={s.row}>
        {submit('返回参谋首页', async () => { await refresh(); resetConversation(); }, true)}
        <Button label={showSummary ? '收起摘要' : '查看摘要'} quiet onPress={() => setShowSummary(!showSummary)}/>
      </View>
      <Text style={s.pageTitle}>{conv.title || '新对话'}</Text>
      {showSummary && <View style={s.card}>
        <Text style={s.heading}>对话摘要</Text>
        <Text style={s.muted}>用户陈述与行动反馈 · 可更正</Text>
        <Text style={s.body}>{current?.text || '暂无摘要'}</Text>
        {conv.summaries.length > 1 && <Button label={showHistory ? '收起更新记录' : '查看更新记录'}
          quiet onPress={() => setShowHistory(!showHistory)}/>}
        {showHistory && [...conv.summaries].reverse().map((version, index) => <View key={version.at + index} style={s.option}>
          <Text style={s.muted}>{new Date(version.at).toLocaleString()} · {summaryKinds[version.kind] || '摘要更新'}</Text>
          {version.source && <Text style={s.muted}>{conv.messages.some(message => message.id === version.source) ? '来源：对话中的用户陈述' : '来源：行动反馈'}</Text>}
          <Text style={s.body}>{version.text}</Text>
        </View>)}
        {summary === null ? <Button label="编辑摘要" quiet onPress={() => setSummary(current?.text || '')}/> : <>
          <Field accessibilityLabel="编辑摘要" value={summary} onChangeText={setSummary} multiline/>
          {submit('保存摘要', async () => { await change('/summary','PUT',{text:summary}); setSummary(null); })}
          <Button label="取消编辑" quiet onPress={() => setSummary(null)}/>
        </>}
      </View>}
      {conv.pending_conflict && <View style={s.card}>
        <Text style={s.heading}>待确认的摘要更正</Text>
        <Text style={s.body}>{conv.pending_conflict.text}</Text>
        {submit('确认替换摘要', () => change('/summary/resolve','POST',{accept:true}))}
        {submit('保留现有摘要', () => change('/summary/resolve','POST',{accept:false}), true)}
      </View>}
      {userMessages.map(message => <View key={message.id} style={[s.card,message.role === 'user' && s.userCard]}>
        <Text style={s.muted}>{message.role === 'user' ? '你 · 陈述' :
          browserDemo ? '参谋 · 浏览器交互模拟' : '参谋 · 本地规则诊断'}</Text>
        <Text style={s.body}>{message.text}</Text>
        {message.risk ? <Text style={s.risk}>{message.risk}</Text> : null}
        {message.options?.map(option => <View key={option.title} style={s.option}>
          <Text style={s.heading}>{option.title}</Text>
          <Text style={s.muted}>{option.condition}</Text>
          {conv.status !== 'closed' && <Button label="使用这条路径" quiet onPress={() => setForm({
            ...defaultAction, messageId:message.id, goal:message.title || conv.title, title:option.title, done:option.done,
          })}/>}
        </View>)}
        {conv.status === 'open' && form?.messageId === message.id && renderForm()}
      </View>)}
      {conv.status !== 'closed' && <>
        <Field accessibilityLabel="对话内容" placeholder="补充情况或告诉我进展" value={text} onChangeText={setText} multiline/>
        <Button label="发送" onPress={send} disabled={busy || !text.trim()}/>
      </>}
      {conv.status === 'draft' && (latest?.title || title !== null || form) && <View style={s.card}>
        <Text style={s.heading}>跟踪这个问题</Text>
        {title === null ? <Button label="查看问题卡" quiet onPress={() => setTitle(latest?.title || form?.goal || '')}/> : <>
          <Field accessibilityLabel="问题标题" value={title} onChangeText={setTitle}/>
          {submit('确认创建问题', async () => { await change('/track','POST',{title}); setTitle(null); })}
          <Button label="取消" quiet onPress={() => setTitle(null)}/>
        </>}
      </View>}
      {form && (!form.messageId || conv.status === 'draft') && renderForm()}
      {conv.actions.map(renderAction)}
      {conv.status === 'open' && conv.actions.length > 0 && conv.actions.every(action => action.status === 'done') &&
        <Text style={s.body}>已记录全部行动结果。你可以回顾问题是否解决，再决定继续跟进或结束。</Text>}
      {conv.status === 'open' && <View style={s.row}>
        <Button label="自拟行动" quiet onPress={() => setForm({...defaultAction,goal:conv.title})}/>
        <Button label="结束问题" quiet onPress={() => closeProblem(true)} disabled={busy}/>
      </View>}
      {conv.status === 'closed' && <Button label="重开问题" quiet onPress={() => closeProblem(false)} disabled={busy}/>}
    </>;
  }

  function itemLink(item: Overview) {
    return <Pressable key={item.id} accessibilityRole="button" style={s.card} onPress={() => enter(item.id)}>
      <Text style={s.heading}>{item.title || item.snippet}</Text>
      <Text style={s.muted}>{item.status === 'closed' ? '已结束' : item.status === 'open' ? '跟进中' : '对话草稿'}
        {item.actions.length ? ' · ' + item.actions.length + ' 条行动' : ''}</Text>
    </Pressable>;
  }

  return <SafeAreaView style={s.safe}>
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>
        <Text style={s.brand}>NextStep</Text>
        {ruleSource === 'demo_identifiers' && <Text style={s.demoNotice}>
          规则编号演示版 · 请用虚构资料测试。当前回答未接入真实大模型或专家原始知识库。
        </Text>}
        {browserDemo && <Text style={s.demoNotice}>
          浏览器交互演示 · 记录只保存在当前浏览器。无真实账号或后端数据库，不验证专家规则或大模型。请用虚构资料。
        </Text>}
        {error ? <Text accessibilityLiveRegion="polite" style={s.risk}>{error}</Text> : null}
        {!token ? <>
          <Text style={s.pageTitle}>登录或注册</Text>
          <Field accessibilityLabel="邮箱" placeholder="邮箱" keyboardType="email-address"
            autoCapitalize="none" value={email} onChangeText={setEmail}/>
          <Field accessibilityLabel="密码" placeholder="密码（至少 8 个字符）" secureTextEntry value={password} onChangeText={setPassword}/>
          <Button label="登录" onPress={() => authenticate('login')} disabled={busy}/>
          <Button label="注册" quiet onPress={() => authenticate('register')} disabled={busy}/>
        </> : profile && !profile.onboarded ? <>
          <Text style={s.pageTitle}>你目前的角色</Text>
          {[...roles,'跳过'].map(role => <React.Fragment key={role}>
            {submit(role, async () => setProfile(await request<Profile>('/me',token,'PUT',
              {role:role === '跳过' ? null : role})), true)}
          </React.Fragment>)}
        </> : tab === '我的' ? <>
          <Text style={s.pageTitle}>我的</Text>
          <View style={s.card}>
            <Text style={s.heading}>{profile?.email}</Text>
            <Text style={s.muted}>{profile?.role || '未设置角色'}</Text>
          </View>
          <Text style={s.muted}>{browserDemo ? '这是浏览器本地交互演示，关闭页面后可在同一浏览器继续。' :
            '诊断由本地规则提供，账户和对话存储在本地服务。'}</Text>
          {!browserDemo && submit('退出登录', async () => {await request('/logout',token,'POST'); resetAccount();}, true)}
        </> : tab === '我的事项' ? <>
          <Text style={s.pageTitle}>我的事项</Text>
          <View style={s.row}>{(['问题','日期'] as const).map(mode =>
            <Button key={mode} label={mode} quiet={mode !== view} onPress={() => setView(mode)}/>)}</View>
          {view === '问题' ? items.filter(item => item.status !== 'draft').map(itemLink) : dated.map(({item,action}) =>
            <Pressable key={action.id} accessibilityRole="button" style={s.card} onPress={() => enter(item.id)}>
              <Text style={s.muted}>{action.due} · {states[action.status]}</Text>
              <Text style={s.heading}>{action.title}</Text><Text style={s.body}>{item.title}</Text>
            </Pressable>)}
          {(view === '问题' ? items.every(item => item.status === 'draft') : !dated.length) &&
            <Text style={s.muted}>{view === '问题' ? '还没有已确认的问题' : '还没有已保存的行动'}</Text>}
        </> : conv ? renderConversation() : <>
          <Text style={s.pageTitle}>AI参谋</Text>
          {priority && <><Text style={s.heading}>优先跟进</Text>{itemLink(priority)}</>}
          {composing ? <>
            <Field accessibilityLabel="新问题" placeholder="工作中发生了什么？" multiline value={text} onChangeText={setText}/>
            <Button label="发送" onPress={send} disabled={busy || !text.trim()}/>
          </> : <Button label="开始新对话" onPress={() => setComposing(true)} disabled={busy}/>}
          {items.length > 0 && <><Text style={s.heading}>最近对话</Text>{items.slice(0,5).map(itemLink)}</>}
        </>}
      </ScrollView>
      {token && profile?.onboarded ? <View style={s.tabs}>{tabs.map(item =>
        <Pressable key={item} accessibilityRole="tab" accessibilityState={{selected:item === tab}}
          onPress={() => swap(item)} style={[s.tab, item === tab && s.selectedTab]}>
          <Text style={[s.muted,item === tab && s.quietText]}>{item}</Text>
        </Pressable>)}</View> : null}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe:{flex:1,backgroundColor:'#F5F4ED'},
  fill:{flex:1},
  container:{padding:20,paddingTop:24,paddingBottom:36,gap:12,width:'100%',maxWidth:660,alignSelf:'center'},
  brand:{color:'#276150',fontSize:18,fontWeight:'800',letterSpacing:1},
  pageTitle:{fontSize:32,fontWeight:'800',color:'#172B23',marginVertical:6},
  heading:{fontSize:18,fontWeight:'700',color:'#172B23'},
  body:{fontSize:16,color:'#263B33',lineHeight:24},
  muted:{fontSize:14,color:'#4B5E55',lineHeight:20},
  risk:{fontSize:15,color:'#8B381F',lineHeight:22,backgroundColor:'#FFF0DE',borderRadius:10,padding:10},
  demoNotice:{fontSize:13,color:'#66450F',lineHeight:19,backgroundColor:'#FFF4D9',borderRadius:10,padding:10},
  card:{backgroundColor:'#FFFFFF',borderRadius:16,padding:15,gap:8,borderWidth:1,borderColor:'#DCE5DB'},
  userCard:{backgroundColor:'#E5EEE5',marginLeft:24},
  option:{backgroundColor:'#F6F8F3',borderRadius:12,padding:12,gap:8,borderWidth:1,borderColor:'#DCE5DB'},
  button:{backgroundColor:'#205849',borderRadius:12,paddingVertical:12,paddingHorizontal:14,minHeight:44,justifyContent:'center'},
  quiet:{backgroundColor:'#E9F0E8'},
  buttonText:{color:'#FFFFFF',fontSize:15,fontWeight:'700',textAlign:'center'},
  quietText:{color:'#205849',fontWeight:'800'},
  disabled:{opacity:0.55},
  input:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#B7C9BE',borderRadius:12,padding:12,
    minHeight:46,fontSize:16,color:'#182D24'},
  multiline:{minHeight:82,textAlignVertical:'top'},
  group:{gap:4},
  row:{flexDirection:'row',flexWrap:'wrap',gap:8},
  tabs:{flexDirection:'row',backgroundColor:'#FFFFFF',borderTopWidth:1,borderColor:'#DCE5DB',padding:8,gap:6},
  tab:{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:10},
  selectedTab:{backgroundColor:'#E9F0E8'},
});
