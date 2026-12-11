// 测试用 DOM 桩 + 界面驱动
// 用法：
//   const { makeContext, installUiDriver, code } = require('./life_ui.js');
//   const ctx = makeContext(); vm.createContext(ctx); vm.runInContext(code, ctx);
//   installUiDriver(ctx, 'random'); vm.runInContext('__drive(1)', ctx);
const fs = require('fs');
const path = require('path');

const HTML = path.join(__dirname, '..', 'life.html');
const raw = fs.readFileSync(HTML, 'utf8');
const m = raw.match(/<script>([\s\S]*?)<\/script>/);
if (!m) throw new Error('life.html 里没找到 <script> 块');
const code = m[1];

function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    _html: '',
    value: '',
    disabled: false,
    type: '',
    placeholder: '',
    title: '',
    style: { cssText: '' },
    children: [],
    parentNode: null,
    onclick: null,
    dataset: {},
    scrollTop: 0,
    scrollHeight: 0,
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v == null ? '' : v); this.children.length = 0; },
    replaceChildren(...nodes) { this.innerHTML = ""; nodes.forEach(node => this.appendChild(node)); },
    appendChild(c) { this.children.push(c); c.parentNode = this; this._resync(); return c; },
    _resync() {
      // 让 innerHTML 能反映 appendChild 进去的内容，测试才读得到 narrate() 写了什么
      if (!this.children.length) return;
      this._html = this.children.map(function (x) {
        var cls = x.className ? (' class="' + x.className + '"') : '';
        var body = (x._html || x.textContent || '');
        return '<div' + cls + '>' + body + '</div>';
      }).join('');
    },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
    insertBefore(c) { this.children.unshift(c); c.parentNode = this; return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    addEventListener() {},
    removeEventListener() {},
    setAttribute(k, v) { this[k] = v; },
    getAttribute(k) { return this[k]; },
    focus() {},
    blur() {},
    click() { if (typeof this.onclick === 'function') this.onclick({ target: this, stopPropagation() {} }); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 320, height: 240, top: 0, left: 0 }; },
    getContext() { return null; }
  };
  el.classList = {
    add(...cs) { const s = new Set(String(el.className).split(/\s+/).filter(Boolean)); cs.forEach(c => s.add(c)); el.className = [...s].join(' '); },
    remove(...cs) { const s = new Set(String(el.className).split(/\s+/).filter(Boolean)); cs.forEach(c => s.delete(c)); el.className = [...s].join(' '); },
    contains(c) { return String(el.className).split(/\s+/).indexOf(c) >= 0; },
    toggle(c) { if (this.contains(c)) this.remove(c); else this.add(c); }
  };
  return el;
}

function makeContext() {
  const cache = {};
  const ids = ['choices', 'narrative', 'ageTag', 'assetBar', 'assetDetail', 'stageBar',
    'mgTitle', 'mgDesc', 'mgBadge', 'mgTimer', 'mgScore', 'mgCombo', 'mgHint',
    'mgResult', 'mgCanvasWrap', 'mgTensionLabel', 'page-life', 'page-minigame',
    'freeInput', 'startHint', 'birthYearHint', 'talentText', 'talentBox',
    'siblingForm', 'photoUpload', 'photoAgeLabel', 'networkOverlay', 'backstory'];
  ids.forEach(id => { cache[id] = makeEl('div'); cache[id].id = id; });

  const doc = {
    getElementById(id) { if (!cache[id]) { cache[id] = makeEl('div'); cache[id].id = id; } return cache[id]; },
    createElement(tag) { return makeEl(tag); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    body: makeEl('body'),
    documentElement: makeEl('html')
  };
  const store = {};
  const ctx = {
    console, document: doc, window: {},
    localStorage: {
      getItem(k) { return k in store ? store[k] : null; },
      setItem(k, v) { store[k] = String(v); },
      removeItem(k) { delete store[k]; }
    },
    setTimeout(fn) { return 0; }, clearTimeout() {},
    setInterval() { return 0; }, clearInterval() {},
    requestAnimationFrame() { return 0; }, cancelAnimationFrame() {},
    alert() {}, confirm() { return true; }, prompt() { return null; },
    navigator: { userAgent: 'node' }, location: { href: '', reload() {} },
    Math, Date, JSON, parseInt, parseFloat, isNaN, Number, String, Array, Object, Boolean, RegExp, Error, Set, Map,
    __cache: cache
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  return ctx;
}

// 真正驱动界面：不覆盖 showChoices，靠点 DOM 里的按钮走完一局
function installUiDriver(ctx, mode) {
  ctx.__mode = mode || 'random';
  const driver = `
    var __steps = 0;
    function __children(el){ return (el && el.children) ? el.children : []; }
    function __actRow(box){
      var ch = __children(box);
      for(var i=ch.length-1;i>=0;i--){
        var c = ch[i];
        if(c && c.className === 'act-wrap'){
          var row = null, advance = null, kids = __children(c);
          for(var j=0;j<kids.length;j++){
            if(kids[j] && kids[j].className === 'act-row') row = kids[j];
            if(kids[j] && kids[j].className === 'btn turn-advance') advance = kids[j];
          }
          if(!row) return advance ? {wrap:c,btn:advance} : null;
          var rk = __children(row);
          return {wrap:c, input:rk[0], btn:advance || rk[1], voice:rk[2]};
        }
      }
      return null;
    }
    function __pickIdx(n){
      if(n<=0) return 0;
      if(__mode === 'first') return 0;
      if(__mode === 'last') return n-1;
      return Math.floor(Math.random()*n);
    }
    var __multiPicks = 0;
    function __drive(times){
      for(var t=0;t<(times||1);t++){
        var box = $("choices");
        var ch = __children(box);
        var acts = __actRow(box);
        var multi = [], single = [];
        for(var i=0;i<ch.length;i++){
          var c = ch[i];
          if(!c || !c.className) continue;
          var cn = String(c.className);
          if(cn.indexOf('choice-btn') !== 0 || c.disabled) continue;
          if(cn.indexOf('multi') >= 0) multi.push(c);
          else single.push(c);
        }
        if(multi.length > 0){
          if(__multiPicks < 2){
            var free = [];
            for(var j=0;j<multi.length;j++){
              if(String(multi[j].innerHTML||'').indexOf('choice-cost') < 0 && !multi[j].classList.contains('sel')) free.push(multi[j]);
            }
            if(free.length > 0){
              free[__pickIdx(free.length)].click();
              __multiPicks++;
              __steps++;
              continue;
            }
          }
          if(acts && acts.btn && !acts.btn.disabled){
            __multiPicks = 0;
            if(acts.input) acts.input.value = '';
            acts.btn.click();
            __steps++;
            continue;
          }
          __multiPicks = 0;
          return false;
        }
        if(single.length > 0){
          single[__pickIdx(single.length)].click();
          __steps++;
          continue;
        }
        if(acts && acts.btn && !acts.btn.disabled){
          if(acts.input) acts.input.value = '';
          acts.btn.click();
          __steps++;
          continue;
        }
        return false;
      }
      return true;
    }
    // 小游戏不打，给个随机分直接回调
    mgShow = function(stage,type,onFinish){ var s2 = 100+Math.floor(Math.random()*500); life.points += s2; onFinish(s2); };
  `;
  require('vm').runInContext(driver, ctx);
}

module.exports = { makeContext, installUiDriver, code };
