import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator

from advisor import PATHS, RULES, RULE_SOURCE, feedback
from companion import adjustment, companion_reply, empathy, intent, reflection

DB = Path(os.environ.get('NEXTSTEP_DB', Path(__file__).resolve().parents[1] / 'data/nextstep.sqlite3'))
ROLES = ('员工/专业人士', '管理者', '企业负责人/创业者')

def now():
    return datetime.now(timezone.utc).isoformat()

@contextmanager
def database():
    connection = sqlite3.connect(DB, timeout=10)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute('PRAGMA foreign_keys=ON')
        with connection:
            yield connection
    finally:
        connection.close()

@asynccontextmanager
async def lifespan(_app):
    if {f'RULE-{p[0]}' for p in PATHS} != set(RULES):
        raise RuntimeError('Rule inventory mismatch')
    if os.environ.get('NEXTSTEP_DEMO_ACCESS_CODE') and RULE_SOURCE != 'demo_identifiers':
        raise RuntimeError('Shared demo access requires identifier-only rules')
    DB.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with database() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL,
                password TEXT NOT NULL, role TEXT, onboarded INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY, owner TEXT REFERENCES users(id),
                expires INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY, owner TEXT REFERENCES users(id), payload TEXT NOT NULL,
                updated TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS conversations_owner ON conversations(owner, updated);
        """)
    yield

app = FastAPI(title='NextStep Local', lifespan=lifespan)


@app.middleware('http')
async def demo_access_gate(request: Request, call_next):
    code = os.environ.get('NEXTSTEP_DEMO_ACCESS_CODE', '')
    if not code:
        return await call_next(request)
    if len(code) < 16:
        return JSONResponse({'detail': '演示访问码配置长度不足'}, status_code=503)
    cookie = hmac.new(code.encode(), b'nextstep-demo-access', hashlib.sha256).hexdigest()
    if request.url.path == '/demo-access':
        if request.method == 'POST':
            body = await request.body()
            if len(body) > 1024 or not request.headers.get('content-type', '').startswith('application/x-www-form-urlencoded'):
                return JSONResponse({'detail': '无效的访问码请求'}, status_code=400)
            supplied = parse_qs(body.decode('utf-8', errors='replace')).get('code', [''])[0]
            if not hmac.compare_digest(supplied, code):
                return HTMLResponse('访问码不正确，请返回重试。', status_code=403)
            response = RedirectResponse('/', status_code=303)
            response.set_cookie('_nextstep_demo', cookie, max_age=3600, httponly=True,
                                secure=True, samesite='lax')
            return response
        return HTMLResponse('''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NextStep 测试版</title><body style="font:18px system-ui;max-width:28rem;margin:15vh auto;padding:1rem">
<h1>NextStep 测试版</h1><p>请输入单独提供的访问码。仅用虚构资料测试。</p>
<form method="post"><label>访问码 <input name="code" type="password" required autocomplete="off"></label>
<button type="submit">进入</button></form></body></html>''', headers={'X-Robots-Tag': 'noindex, nofollow'})
    if not hmac.compare_digest(request.cookies.get('_nextstep_demo', ''), cookie):
        if request.method == 'GET' and request.url.path in ('/', '/index.html'):
            return RedirectResponse('/demo-access', status_code=303)
        return JSONResponse({'detail': '需要演示访问码'}, status_code=401)
    return await call_next(request)

@app.exception_handler(RequestValidationError)
async def invalid_input(_request, _exc):
    return JSONResponse(status_code=422, content={'detail': '请检查填写内容、字段长度和日期格式'})


class Input(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

class Credentials(Input):
    model_config = ConfigDict(str_strip_whitespace=False)

    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator('email')
    @classmethod
    def valid_email(cls, value):
        value = value.strip()
        if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', value):
            raise ValueError('请输入有效邮箱')
        return value.lower()

class Profile(Input):
    role: str | None = None

class Text(Input):
    text: str = Field(min_length=1, max_length=3000)

class Title(Input):
    title: str = Field(min_length=1, max_length=120)

class ActionInput(Title):
    goal: str = Field(min_length=1, max_length=200)
    done: str = Field(min_length=1, max_length=300)
    due: date

class Resolution(Input):
    accept: bool

class ActionResolution(Resolution):
    due: date | None = None

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def password_hash(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 600_000).hex()

def new_session(db, owner):
    token = secrets.token_urlsafe(32)
    db.execute("INSERT INTO sessions VALUES (?, ?, unixepoch() + 604800)", (digest(token), owner))
    return {'token': token}

def session(authorization: str = Header(default='')):
    if not authorization.startswith('Bearer '):
        raise HTTPException(401, '请先登录')
    token_hash = digest(authorization[7:])
    with database() as db:
        row = db.execute('SELECT owner FROM sessions WHERE token_hash=? AND expires>unixepoch()',
                         (token_hash,)).fetchone()
    if row is None:
        raise HTTPException(401, '登录已失效')
    return row['owner'], token_hash

def owner(active=Depends(session)):
    return active[0]

@app.get('/health')
def health():
    with database() as db:
        db.execute('SELECT id FROM conversations LIMIT 1')
    return {'status': 'ok', 'database': 'sqlite', 'diagnosis': 'local_rules', 'rules': len(RULES), 'rule_source': RULE_SOURCE}

@app.post('/register', status_code=201)
def register(body: Credentials):
    salt, user = secrets.token_hex(16), uuid4().hex
    password = password_hash(body.password, salt)
    with database() as db:
        try:
            db.execute('INSERT INTO users (id,email,salt,password) VALUES (?,?,?,?)',
                       (user, body.email, salt, password))
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409, '邮箱已注册') from exc
        return new_session(db, user)

@app.post('/login')
def login(body: Credentials):
    with database() as db:
        row = db.execute('SELECT * FROM users WHERE email=?', (body.email,)).fetchone()
        candidate = password_hash(body.password, row['salt'] if row else '00' * 16)
        if not row or not hmac.compare_digest(candidate, row['password']):
            raise HTTPException(401, '邮箱或密码不正确')
        return new_session(db, row['id'])

@app.post('/logout')
def logout(active=Depends(session)):
    with database() as db:
        db.execute('DELETE FROM sessions WHERE token_hash=?', (active[1],))
    return {'ok': True}

@app.get('/me')
def me(user=Depends(owner)):
    with database() as db:
        row = db.execute('SELECT email,role,onboarded FROM users WHERE id=?', (user,)).fetchone()
    return dict(row)

@app.put('/me')
def set_profile(body: Profile, user=Depends(owner)):
    if body.role is not None and body.role not in ROLES:
        raise HTTPException(422, '请选择有效角色')
    with database() as db:
        db.execute('UPDATE users SET role=?,onboarded=1 WHERE id=?', (body.role, user))
    return me(user)

def message(role, text, **details):
    return {'id': uuid4().hex, 'role': role, 'text': text, 'at': now(), **details}

def create_conversation():
    return dict(id=uuid4().hex, title='', status='draft', messages=[], actions=[],
                summaries=[], pending_conflict=None, history=[])

def load(db, user, identifier):
    row = db.execute('SELECT payload FROM conversations WHERE owner=? AND id=?',
                     (user, identifier)).fetchone()
    if row is None:
        raise HTTPException(404, '对话不存在')
    return json.loads(row['payload'])

@contextmanager
def edit(user, identifier):
    with database() as db:
        db.execute('BEGIN IMMEDIATE')
        conv = load(db, user, identifier)
        yield conv
        db.execute('UPDATE conversations SET payload=?,updated=? WHERE owner=? AND id=?',
                   (json.dumps(conv, ensure_ascii=False), now(), user, identifier))

@app.get('/conversations')
def conversations(user=Depends(owner)):
    with database() as db:
        rows = db.execute('SELECT payload,updated FROM conversations WHERE owner=? ORDER BY updated DESC',
                          (user,))
        result = []
        for row in rows:
            conv = json.loads(row['payload'])
            snippet = next((m['text'] for m in conv['messages'] if m['role'] == 'user'), '')
            result.append({k: conv[k] for k in ('id', 'title', 'status', 'actions')} |
                          {'snippet': snippet[:100], 'updated': row['updated']})
        return result

@app.get('/conversations/{identifier}')
def conversation(identifier: str, user=Depends(owner)):
    with database() as db:
        return load(db, user, identifier)

def active(conv):
    if conv['status'] == 'closed':
        raise HTTPException(409, '请先重开问题')

def audit(conv, event, **details):
    conv['history'].append(dict(event=event, at=now(), **details))

def summarize(conv, source, text, kind):
    prev = conv['summaries'][-1]['text'] if conv['summaries'] else ''
    value = text if kind in ('corrected', 'conflict_accepted') else ('\n'.join(filter(None, [prev, text])))
    conv['summaries'].append(dict(at=now(), source=source, text=value[-3000:], kind=kind))

def report(conv, body):
    active(conv)
    entry = message('user', body.text)
    conv['messages'].append(entry)
    if re.match(r'^(更正|纠正|实际上|其实不是)[:：，,\s]*', body.text) and conv['summaries']:
        if conv['pending_conflict']:
            raise HTTPException(409, '请先处理待确认的摘要更正')
        proposed = re.sub(r'^(更正|纠正|实际上)[:：，,\s]*', '', body.text).strip() or body.text
        entry['summary_resolution'] = 'pending'
        conv['pending_conflict'] = {'text': proposed, 'source': entry['id']}
        response = dict(text='你提供了可能改变摘要的信息，请确认是否用这条更正替换当前摘要。', rules=[])
    else:
        if not intent(body.text):
            summarize(conv, entry['id'], body.text, 'user_report')
        response = companion_reply(conv['messages'])
    conv['messages'].append(message('advisor', **response))

@app.post('/conversations', status_code=201)
def start(body: Text, user=Depends(owner)):
    conv = create_conversation()
    report(conv, body)
    with database() as db:
        db.execute('INSERT INTO conversations VALUES (?,?,?,?)',
                   (conv['id'], user, json.dumps(conv, ensure_ascii=False), now()))
    return conv

@app.post('/conversations/{identifier}/messages')
def reply(identifier: str, body: Text, user=Depends(owner)):
    with edit(user, identifier) as conv:
        report(conv, body)
    return conv

@app.post('/conversations/{identifier}/track')
def track(identifier: str, body: Title, user=Depends(owner)):
    with edit(user, identifier) as conv:
        if conv['status'] != 'draft':
            raise HTTPException(409, '此对话已有问题卡')
        conv.update(title=body.title, status='open')
        audit(conv, 'tracked')
    return conv

@app.put('/conversations/{identifier}/summary')
def correct(identifier: str, body: Text, user=Depends(owner)):
    with edit(user, identifier) as conv:
        summarize(conv, None, body.text, 'corrected')
        if conv['pending_conflict']:
            record_conflict(conv, False)
    return conv

def record_conflict(conv, accept):
    pending = conv['pending_conflict']
    source = pending['source']
    entry = next(entry for entry in conv['messages'] if entry['id'] == source)
    entry['summary_resolution'] = 'accepted' if accept else 'rejected'
    audit(conv, 'summary_conflict', accepted=accept, source=source)
    conv['pending_conflict'] = None


@app.post('/conversations/{identifier}/summary/resolve')
def resolve_summary(identifier: str, body: Resolution, user=Depends(owner)):
    with edit(user, identifier) as conv:
        pending = conv['pending_conflict']
        if not pending:
            raise HTTPException(409, '没有待确认的更正')
        if body.accept:
            summarize(conv, pending['source'], pending['text'], 'conflict_accepted')
        record_conflict(conv, body.accept)
    return conv

def require_tracked(conv):
    if conv['status'] != 'open':
        raise HTTPException(409, '请先确认创建或重开问题')

def get_action(conv, action_id):
    for action in conv['actions']:
        if action['id'] == action_id:
            return action
    raise HTTPException(404, '行动不存在')

@app.post('/conversations/{identifier}/actions', status_code=201)
def create_action(identifier: str, body: ActionInput, user=Depends(owner)):
    with edit(user, identifier) as conv:
        require_tracked(conv)
        action = dict(**body.model_dump(mode='json'), id=uuid4().hex, status='pending',
                      feedback=[], pending_feedback=None)
        conv['actions'].append(action)
        audit(conv, 'action_created', action=action['id'])
    return conv

@app.put('/conversations/{identifier}/actions/{action_id}')
def update_action(identifier: str, action_id: str, body: ActionInput, user=Depends(owner)):
    with edit(user, identifier) as conv:
        require_tracked(conv)
        action = get_action(conv, action_id)
        action.update(body.model_dump(mode='json'))
        audit(conv, 'action_updated', action=action_id)
    return conv

@app.post('/conversations/{identifier}/actions/{action_id}/feedback')
def add_feedback(identifier: str, action_id: str, body: Text, user=Depends(owner)):
    with edit(user, identifier) as conv:
        require_tracked(conv)
        action = get_action(conv, action_id)
        if action['pending_feedback']:
            raise HTTPException(409, '请先处理前一条反馈')
        status, guidance = feedback(body.text)
        if status == 'blocked':
            guidance = adjustment(body.text)
        parts = [empathy(body.text), reflection(body.text), guidance]
        guidance = '\n\n'.join(filter(None, parts))
        entry = dict(id=uuid4().hex, text=body.text, at=now(), suggested=status, guidance=guidance)
        action['feedback'].append(entry)
        action['pending_feedback'] = entry
        summarize(conv, entry['id'], f"行动「{action['title']}」反馈：{body.text}", 'feedback')
    return conv

@app.post('/conversations/{identifier}/actions/{action_id}/resolve')
def resolve_action(identifier: str, action_id: str, body: ActionResolution, user=Depends(owner)):
    with edit(user, identifier) as conv:
        require_tracked(conv)
        action = get_action(conv, action_id)
        pending = action['pending_feedback']
        if not pending:
            raise HTTPException(409, '没有待确认的反馈')
        if body.accept:
            if pending['suggested'] == 'pending' and body.due is None:
                raise HTTPException(422, '延期需要指定日期')
            action['status'] = pending['suggested']
            if body.due:
                action['due'] = body.due.isoformat()
        pending['accepted'] = body.accept
        for entry in action['feedback']:
            if entry['id'] == pending['id']:
                entry['accepted'] = body.accept
        action['pending_feedback'] = None
        audit(conv, 'action_feedback_resolved', action=action_id, accepted=body.accept)
    return conv

@app.post('/conversations/{identifier}/status/{status}')
def change_status(identifier: str, status: str, user=Depends(owner)):
    with edit(user, identifier) as conv:
        if (conv['status'], status) not in {('open', 'closed'), ('closed', 'open')}:
            raise HTTPException(409, '此状态变更不可用')
        conv['status'] = status
        audit(conv, f'problem_{status}')
    return conv

# Mount last: API routes above keep precedence, while an exported Expo web
# build can share the same origin and avoid browser CORS configuration.
WEB_DIST = Path(os.environ.get('NEXTSTEP_WEB_DIST', Path(__file__).resolve().parents[1] / 'app/dist'))
if (WEB_DIST / 'index.html').is_file():
    app.mount('/', StaticFiles(directory=WEB_DIST, html=True), name='web')
