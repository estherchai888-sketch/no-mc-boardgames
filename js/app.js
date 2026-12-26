// 界面与联机。三种模式：local（一台手机传着用）、host（开房的手机）、client（加入的手机）
(function () {
  const NMC = window.NMC;
  const $app = document.getElementById('app');
  const PEER_PREFIX = 'nmc-zt-';
  const PASS_MIN_SEC = 12;          // 传手机模式每人最少持机秒数（所有人一致）
  const PARTY = { moqi: 1, unique: 1 };          // 多人安静区：只有“开房间”一个按钮
  // 首页分类标签：每类最多6款，一屏放得下
  const CATS = [['推理', ['coda', 'decode', 'undercover', 'spy', 'moqi', 'unique']], ['策略', ['land', 'bid', 'bull', 'coup', 'gems', 'skull']], ['身份', ['wolf', 'onenight', 'letter', 'forest', 'lockdown']], ['棋类', ['go', 'xiangqi', 'chess', 'gomoku', 'sgomoku', 'reversi']], ['休闲', ['ludo', 'planes']], ['团建', ['drawguess', 'forget', 'relay', 'ghost']]];

  // 一个入口、按人数分成两种玩法的游戏：首页滑动选人数时，牌面跟着换成对应的玩法。
  // 小人数版有自己名字和规则的，写在 js/guide.js 的 small 里（谁是卧底、地点间谍、狼人杀）；
  // 名字相同、只是玩法不同的写在这里：n 人以内是 lo，再多是 hi
  const SPLIT = { decode: { n: 3, lo: '合作', hi: '对抗' }, drawguess: { n: 2, lo: '合作', hi: '抢答' } };

  // ---------- 小工具 ----------
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存储满或禁用 */ } },
  };
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'disabled') el.disabled = !!v;
      else el.setAttribute(k, v);
    }
    kids.flat(9).forEach(c => { if (c === null || c === undefined || c === false) return; el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function show(...nodes) { document.body.classList.remove('fullgame'); document.querySelectorAll('.lfx, .fpill').forEach(e => e.remove()); $app.replaceChildren(...nodes.flat(9).filter(x => x !== null && x !== undefined && x !== false)); }
  // ---------- 文字效果 ----------
  // 引擎文本里可以写 {r:红字} {g:绿} {y:金} {b:蓝} {d:暗淡删除} {big:大字} {shake:抖动} {glow:发光} {wave:波浪}，可嵌套。
  // 只生成文本节点和 span，不用 innerHTML，玩家昵称里写什么都不会变成代码。
  const FX = { r: 1, g: 1, y: 1, b: 1, d: 1, big: 1, shake: 1, glow: 1, wave: 1 };
  const KW = /(【[^】]{1,20}】|狼人|狼|间谍|卧底|好人|平民|预言家|女巫|守卫|出局|胜)/g;
  const KWC = { 狼人: 'r', 狼: 'r', 间谍: 'r', 卧底: 'r', 出局: 'r', 好人: 'g', 平民: 'g', 预言家: 'b', 女巫: 'b', 守卫: 'b', 胜: 'y' };
  function rtText(parent, text, chars) {
    let last = 0, m;
    KW.lastIndex = 0;
    const put = (t, cls) => {
      if (!t) return;
      if (chars) { for (const ch of t) { const sp = h('span', { class: 'ch' + (cls ? ' fx-' + cls : '') , text: ch }); sp.style.setProperty('--i', chars.i++); parent.appendChild(sp); } return; }
      parent.appendChild(cls ? h('span', { class: 'fx-' + cls, text: t }) : document.createTextNode(t));
    };
    while ((m = KW.exec(text))) {
      put(text.slice(last, m.index));
      put(m[0], m[0][0] === '【' ? 'key' : KWC[m[0]]);
      last = m.index + m[0].length;
    }
    put(text.slice(last));
  }
  function rt(str, anim) {
    const root = h('span', { class: 'rt' + (anim ? ' typing' : '') });
    const stack = [root];
    const chars = anim ? { i: 0 } : null;
    const s = String(str == null ? '' : str);
    let buf = '';
    const flush = () => { if (buf) { const top = stack[stack.length - 1]; rtText(top, buf, top.classList.contains('fx-wave') ? (top._c || (top._c = { i: 0 })) : chars); buf = ''; } };
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '{') {
        const bm = /^\{bar:(\d+)\/(\d+)\}/.exec(s.slice(i, i + 16));
        if (bm) { flush(); const w = Math.round(100 * +bm[1] / Math.max(1, +bm[2])); const inner = h('span', { class: 'barfill' }); inner.style.width = w + '%'; stack[stack.length - 1].appendChild(h('span', { class: 'barbox' }, inner)); i += bm[0].length - 1; continue; }
        const m = /^\{([a-z]+):/.exec(s.slice(i, i + 8));
        if (m && FX[m[1]]) { flush(); const sp = h('span', { class: 'fx-' + m[1] }); stack[stack.length - 1].appendChild(sp); stack.push(sp); i += m[0].length - 1; continue; }
      }
      if (c === '}' && stack.length > 1) { flush(); stack.pop(); continue; }
      buf += c;
    }
    flush();
    return root;
  }
  const plain = str => String(str == null ? '' : str).replace(/\{[a-z]+:/g, '').replace(/\}/g, '');

  let toastTimer;
  function toast(msg) {
    document.querySelectorAll('.toast').forEach(e => e.remove());
    const t = h('div', { class: 'toast', text: msg }); document.body.appendChild(t);
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2600);
  }
  function rid(len) { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < len; i++) s += a[NMC.rng.int(a.length)]; return s; }
  const myToken = LS.get('nmc_token', null) || (() => { const t = rid(16); LS.set('nmc_token', t); return t; })();
  const myName = () => LS.get('nmc_name', '');
  const AVAS = ['🦊', '🐼', '🐯', '🐰', '🐸', '🦉', '🐙', '🦄', '🐳', '🐝', '🌸', '🍀'];
  const myAva = () => { const a = LS.get('nmc_ava', null); return AVAS.includes(a) ? a : AVAS[myToken.charCodeAt(0) % AVAS.length]; };

  let wake = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* 不支持就算了 */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.mode) keepAwake(); });


  // ---------- 新手规则（图文） ----------
  // ---------- 实体牌 ----------
  // c: {k, name, big, sub, dead, back(只显示背面), open(永远正面)}
  // 长按卡牌看功能：按住约0.45秒弹出说明，松手后不会再触发点击
  function longPress(el, fn) {
    let t = null, x0 = 0, y0 = 0;
    el.dataset.lp = '1'; // 告诉全站“长按看全文”这里已有自己的长按
    const stop = () => { clearTimeout(t); t = null; };
    el.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; el._lp = false; stop(); t = setTimeout(() => { t = null; el._lp = true; fn(); }, 450); });
    el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => el.addEventListener(k, stop));
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('click', e => { if (el._lp) { el._lp = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  function cardInfo(c) {
    if (c.info) return c.info;
    const own = NMC.GUIDE[S.curGuide];
    let r = own && own.roles && own.roles.find(x => x.k === c.k);
    if (!r) for (const id in NMC.GUIDE) { const g = NMC.GUIDE[id]; r = g.roles && g.roles.find(x => x.k === c.k); if (r) break; }
    if (r) return { k: r.k, big: r.big || c.big, name: r.name, d: r.d };
    if (c.k === 'num' && own) return { k: 'num', big: c.big, name: '数字 ' + c.big, d: own.numCard || own.goal };
    return null;
  }
  function cardPop(info) {
    document.querySelectorAll('.cardpop').forEach(e => e.remove());
    const ov = h('div', { class: 'overlay cardpop', onclick: () => ov.remove() }, h('div', { class: 'cpin' },
      NMC.art(info.k, 96, info.big), h('div', { class: 'cpname', text: info.name }), h('div', { class: 'cpd' }, rt(info.d)), h('div', { class: 'dim', text: '点任意处关闭' })));
    document.body.appendChild(ov);
  }
  function cardEl(c, o) {
    o = o || {};
    const mini = !!o.mini;
    const el = h('div', { class: 'pcard' + (c.k ? ' k-' + c.k : '') + (mini ? ' mini' : '') + (o.down || c.back ? ' down' : '') + (o.sel ? ' sel' : '') + (o.dis ? ' dis' : '') + (c.dead ? ' gone' : '') + (o.anim ? ' a-' + o.anim : '') + (o.onTap ? ' tap' : '') },
      h('div', { class: 'pin' },
        h('div', { class: 'pface front' }, c.back ? null : [NMC.art(c.k, mini ? 26 : 54, c.big), h('div', { class: 'pname' }, rt(c.name || '')), !mini && c.sub ? h('div', { class: 'psub', text: c.sub }) : null]),
        h('div', { class: 'pface back' }, h('div', { class: 'bk' }))), c.count > 1 ? h('span', { class: 'cnt', text: '×' + c.count }) : null);
    if (o.onTap) el.addEventListener('click', o.onTap);
    if (!c.back) longPress(el, () => { if (el.classList.contains('down')) return; const i = cardInfo(c); if (i) cardPop(i); });
    return el;
  }
  function pileEl(n) {
    return h('div', { class: 'pile' }, [0, 1, 2].slice(0, Math.min(3, n)).map(i => { const c = cardEl({ back: true }, { mini: true }); c.style.left = i * 3 + 'px'; c.style.top = -i * 3 + 'px'; return c; }),
      h('span', { class: 'pcount', text: n + '张' }));
  }
  // 比较前后两次的牌，决定播放“摸牌/翻开/换牌”动画
  function cardAnims(key, cards) {
    const ui = S.ui; ui.prevSig = ui.prevSig || {};
    const sig = cards.map(c => (c.back ? 'B' : c.k + '|' + c.name) + '|' + (c.dead ? 1 : 0));
    const prev = ui.prevSig[key];
    ui.prevSig[key] = sig;
    if (!prev) return [];
    return sig.map((x, i) => (i >= prev.length ? 'drawn' : prev[i] === x ? null : (x.endsWith('|1') && !prev[i].endsWith('|1')) ? 'reveal' : 'swap'));
  }

  // 能口头聊的游戏只用“发身份”模式（q_ 开头），其余用完整流程
  function guideMeta(id0) {
    const id = (NMC.games[id0] && NMC.games[id0].base) || id0;
    const q = NMC.games['q_' + id], g = q || NMC.games[id], G = NMC.GUIDE[id] || { tags: [], icon: '' };
    const range = g.min + (g.max > g.min ? '-' + g.max : '') + '人';
    return { id, G, icon: G.icon, title: (q ? NMC.QUICK[id].name : g.name.replace(/（.*/, '')) + '（' + range + '）',
      tags: G.tags.map(t => (/人$/.test(t) ? range : t)), desc: q ? NMC.QUICK[id].blurb : g.desc };
  }
  const entryGame = id => NMC.games['q_' + id] || NMC.games[id];
  // 这款游戏在 n 人时是哪种玩法：{ from, to, id, tag }，没选人数算人多的那种；只有一种玩法的返回 null
  function modeOf(id0, n) {
    const id = (NMC.games[id0] && NMC.games[id0].base) || id0, sm = (NMC.GUIDE[id] || {}).small, sp = SPLIT[id], g = entryGame(id);
    if (!sm && !sp) return null;
    const cut = (sm || sp).n;
    return n && n <= cut ? { from: g.min, to: cut, id: sm ? sm.id : id, tag: sp && sp.lo } : { from: cut + 1, to: g.max, id, tag: sp && sp.hi };
  }
  // 首页牌面和详情用的介绍：选了人数 n 就换成那种玩法的名字、图标、人数
  function modeMeta(id, n) {
    const g = entryGame(id), base = guideMeta(id), ok = !n || (n >= g.min && n <= g.max), m = ok && n ? modeOf(id, n) : null;
    const range = m ? m.from + (m.to > m.from ? '-' + m.to : '') + '人' : g.min + (g.max > g.min ? '-' + g.max : '') + '人';
    const M = m && m.id !== id ? guideMeta(m.id) : base, tags = M.tags.map(t => (/^\d+(-\d+)?人$/.test(t) ? range : t));
    return { id: M.id, icon: M.icon, desc: M.desc, ok, range, name: M.title.replace(/（.*/, ''), tags: [...new Set(m && m.tag ? [m.tag].concat(tags) : tags)],
      note: !n && modeOf(id) ? '2种玩法' : m && m.tag ? m.tag : M.tags.find(t => !/人$|分钟/.test(t)) || '' };
  }
  // 房间标题：两种玩法的游戏按人数显示玩法名
  const roomTitle = (g, n) => { const m = n >= g.min && modeOf(g.id, n); return m && m.id !== (g.base || g.id) ? guideMeta(m.id).title.replace(/（.*/, '') : g.name; };

  // 滑动选人数：滑块跟手，松手带一点惯性，再吸到最近的一格；也可以直接点数字或用键盘方向键
  // 滑块和牌面共用同一个连续位置 pos（第几格，可以是小数）：onPos 每帧收到它，onPick 只在最近的那一格变了才调用
  // 样式跟着这段代码走，不放在 index.html 里：手机缓存着旧网页时，新代码也不会变成没有样式的纯文字
  document.head.appendChild(h('style', { text: `
  .cbar { width:100%; box-sizing:border-box; padding:0 0 6px; color:#cfc5a5; font-size:12px; }
  .chead { display:flex; justify-content:space-between; align-items:baseline; padding:0 2px; line-height:18px; } .chead b { color:#f3dc95; font-size:13px; } .chead span { white-space:nowrap; }
  .ctrack { position:relative; display:flex; height:50px; margin:0 14px; touch-action:none; cursor:grab; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; outline:none; }
  .ctrack::before { content:''; position:absolute; left:-14px; right:-14px; top:2px; height:30px; border-radius:15px; background:linear-gradient(180deg,#080c22,#151d47); box-shadow:inset 0 0 0 1px rgba(217,180,90,.45), inset 0 2px 7px rgba(0,0,0,.7); }
  .cfill { position:absolute; left:0; right:0; top:14px; height:6px; transform-origin:0 50%; will-change:transform; border-radius:3px; background:linear-gradient(90deg,rgba(217,180,90,.15),#e2c06a); pointer-events:none; }
  .ctrack > span { position:relative; flex:1 1 0; min-width:0; height:50px; box-sizing:border-box; padding-top:33px; text-align:center; white-space:nowrap; font-size:12px; line-height:15px; font-variant-numeric:tabular-nums; pointer-events:none; display:flex; justify-content:center; }
  .ctrack > span::before { content:''; position:absolute; left:50%; top:15px; width:4px; height:4px; margin-left:-2px; border-radius:50%; background:#f3dc95; box-shadow:0 0 5px rgba(255,225,150,.8); opacity:.75; }
  .ctrack > span.on { color:#ffe7a8; font-weight:900; }
  .ctrack > i { position:absolute; top:0; left:0; height:34px; width:calc(100% / var(--n)); will-change:transform; pointer-events:none; font-style:normal; }
  .ctrack em { position:absolute; left:50%; top:0; width:58px; height:34px; margin-left:-29px; box-sizing:border-box; display:flex; align-items:center; justify-content:space-between; padding:0 6px; border-radius:17px; font-style:normal; font-size:14px; font-weight:900; color:#2a0d16; white-space:nowrap;
    background:linear-gradient(180deg,#fff0bd,#e2c06a 45%,#b48a2c); border:1px solid #fff1c4; box-shadow:0 3px 9px rgba(0,0,0,.65), 0 0 14px rgba(255,220,140,.5); transition:transform .15s; }
  .ctrack em::before, .ctrack em::after { content:''; width:5px; height:5px; border:solid #7a5312; border-width:0 0 2px 2px; transform:rotate(45deg); flex:none; } .ctrack em::after { transform:rotate(225deg); }
  .ctrack em.lo::before, .ctrack em.hi::after { opacity:.2; }
  .ctrack.drag { cursor:grabbing; } .ctrack.drag em { transform:scale(1.12); } .ctrack:focus-visible em { outline:2px solid #fff; outline-offset:2px; }
  .cbar.hint em { animation:cnudge 1.5s ease-in-out 1s 2; } @keyframes cnudge { 0%, 60%, 100% { transform:none; } 25% { transform:translateX(16px); } 45% { transform:translateX(-3px); } }
  .homex { isolation:isolate; } .hback, .hback div { position:fixed; inset:0; pointer-events:none; } .hback { z-index:-1; }
  .hback div { background:linear-gradient(180deg, var(--hc) 0%, color-mix(in srgb, var(--hc) 72%, #070a1c) 45%, color-mix(in srgb, var(--hc) 38%, #070a1c) 100%); will-change:opacity; }
  .homex .cbar, .homex .hsub { color:#f4ecd6; } .homex .chead b { color:#ffe9ad; } .homex .htab:not(.on) { background:rgba(8,12,34,.62); color:#efe6c8; }
  .gdn { font-size:13px; line-height:1.4; color:#ffe9ad; background:rgba(0,0,0,.35); border-radius:10px; padding:6px 10px; } .seat.wait { color:var(--dim); font-style:italic; }
  .tarot.off { opacity:.35; filter:grayscale(.8); }
  @media (max-height:540px) { .homex .chead { display:none; } }
  @media (orientation:landscape) and (max-height:520px) { .chead { display:none; } .homex .cbar { padding-bottom:2px; } }
  @media (prefers-reduced-motion: reduce) { .cbar.hint em { animation:none; } }
  ` }));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countBar(stops, cur, onPos, onPick, note) {
    const last = stops.length - 1, lim = x => Math.min(last, Math.max(0, x));
    let at = Math.max(0, stops.indexOf(cur)), pos = at, goal = at, raf = 0, t0 = 0, drag = false, box = null, trail = [];
    const nums = stops.map(n => h('span', { text: String(n) })), lab = h('em'), knob = h('i', null, lab), fill = h('div', { class: 'cfill' }), tip = h('span');
    const track = h('div', { class: 'ctrack', role: 'slider', tabindex: '0', 'aria-label': '几个人玩', style: '--n:' + stops.length }, fill, nums, knob);
    const place = () => { knob.style.transform = 'translateX(' + pos * 100 + '%)'; fill.style.transform = 'scaleX(' + (pos + .5) / stops.length + ')'; };
    function mark() {
      nums.forEach((e, i) => { e.className = i === at ? 'on' : ''; });
      lab.textContent = stops[at] + '人'; lab.className = at === 0 ? 'lo' : at === last ? 'hi' : ''; tip.textContent = (note && note(stops[at])) || '左右滑动'; // 选中的字写在滑块上，跟着滑块一起走
      track.setAttribute('aria-valuemin', 0); track.setAttribute('aria-valuemax', last); track.setAttribute('aria-valuenow', at); track.setAttribute('aria-valuetext', stops[at] + '人');
    }
    function step(t) {
      raf = 0;
      const dt = Math.min(50, t0 ? t - t0 : 16); t0 = t;
      pos += (goal - pos) * (calm() ? 1 : 1 - Math.exp(-dt / (drag ? 16 : 65))); // 拖动时紧跟手指，松手后缓缓停下
      if (Math.abs(goal - pos) < .003) pos = goal;
      const i = Math.round(pos), ch = i !== at; at = i;
      place(); if (ch) { onPick(stops[i]); mark(); }
      onPos(pos);
      if (pos !== goal && track.isConnected) raf = requestAnimationFrame(step); else t0 = 0;
    }
    const to = x => { goal = lim(x); if (!raf) raf = requestAnimationFrame(step); };
    const under = e => lim((e.clientX - box.left) / box.width * stops.length - .5);
    function move(e) { const x = under(e); trail.push([e.timeStamp, x]); trail = trail.filter(p => e.timeStamp - p[0] < 90); to(x); }
    const end = e => {
      if (!drag) return; drag = false; track.classList.remove('drag');
      const a = trail[0], b = trail[trail.length - 1], dt = b[0] - a[0], v = dt > 15 && e.timeStamp - b[0] < 60 ? (b[1] - a[1]) / dt : 0;
      to(Math.round(lim(goal + v * 110)));
    };
    track.addEventListener('pointerdown', e => { if (e.button) return; drag = true; bar.classList.remove('hint'); box = track.getBoundingClientRect(); trail = []; try { track.setPointerCapture(e.pointerId); } catch (x) { /* 忽略 */ } track.classList.add('drag'); move(e); });
    track.addEventListener('pointermove', e => { if (drag) move(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => track.addEventListener(t, end));
    track.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); to(Math.round(goal) + d); } });
    place(); mark();
    const bar = h('div', { class: 'cbar' }, h('div', { class: 'chead' }, h('b', { text: '几个人玩？' }), tip), track);
    return { el: bar, set: n => { const i = stops.indexOf(n); if (i >= 0) { at = pos = goal = i; place(); mark(); onPos(pos); } }, mark };
  }
  // 牌面跟着滑块翻：a、b 是相邻两格的样子，f 是走到两格之间的哪里（0~1）。走到一半时牌正好侧对着你，这时换内容
  function turn(els, f, two) {
    const d = !two || calm() ? 0 : f < .5 ? -f * 180 : (1 - f) * 180;
    els.forEach(e => { if (e._deg !== d) { e._deg = d; e.style.transform = d ? 'perspective(600px) rotateY(' + d.toFixed(1) + 'deg)' : ''; } });
  }
  const FIRST_N = 3; // 第一次来默认几个人；滑过以后记住上次选的（localStorage 的 nmc_homen）
  let homeN = LS.get('nmc_homen', 0);
  // 首页背景色随人数升温：2 人是安静的深夜蓝，人越多越暖、越亮，到 12 人是热闹的篝火橙。
  // 按色相环一格一格走（蓝 → 紫 → 酒红 → 橙），都压在暗调上，和牌面的星夜蓝、金边、小剧场的红幕布同一套。从 2 人开始往后排
  const TINTS = ['#014271', '#1c3b88', '#3b3589', '#503084', '#622b7a', '#71276c', '#7d255a', '#862447', '#8c2730', '#8e2f12', '#844002'];
  // 两层颜色叠着，滑到两格之间就调上面那层的透明度：颜色跟着手指连续变，手机也不用每帧重画整页
  function tintBack(stops) {
    const lay = [h('div'), h('div')], on = [-1, -1], paint = (k, i) => { if (on[k] !== i) { on[k] = i; lay[k].style.setProperty('--hc', TINTS[Math.min(TINTS.length, stops[i] - 1) - 1]); } };
    return { el: h('div', { class: 'hback' }, lay), to: pos => { const i = Math.floor(pos); paint(0, i); paint(1, Math.min(stops.length - 1, i + 1)); lay[1].style.opacity = (pos - i).toFixed(3); } };
  }

  function guideNodes(id0) {
    const M = guideMeta(id0), G = M.G;
    if (!NMC.GUIDE[M.id]) return [h('div', { class: 'card', text: M.desc })];
    return [
      h('div', { class: 'hero' }, NMC.art(G.icon, 64), h('div', null, h('div', { class: 'htitle', text: M.title }), h('div', { class: 'row tags' }, M.tags.map(t => h('span', { class: 'tag', text: t }))))),
      h('div', { class: 'goal' }, h('b', { text: '目标　' }), rt(G.goal)),
      G.roles ? h('div', { class: 'card' }, h('h3', { text: '牌和身份' }), G.roles.map(r => h('div', { class: 'role' }, NMC.art(r.k, 44, r.big), h('div', null, h('b', { text: r.name }), h('div', { class: 'dim' }, rt(r.d)))))) : null,
      h('div', { class: 'card' }, h('h3', { text: '怎么玩' }), G.steps.map((t, i) => h('div', { class: 'step' }, h('span', { class: 'num', text: String(i + 1) }), h('div', null, rt(t))))),
      h('div', { class: 'example' }, h('b', { text: '举个例子' }), h('div', null, rt(G.example))),
      h('div', { class: 'card' }, h('h3', { text: '新手提示' }), G.tips.map(t => h('div', { class: 'tip' }, rt(t)))),
      h('div', { class: 'card dim', text: '长按任意一张牌，可以随时查看它的功能。星光会替大家发牌、计时和结算。每个阶段都有倒计时，超时按默认处理。选好后要点“确认”，确认后不能改。' }),
    ];
  }
  // 人数少时会自动换规则的游戏：两套规则都能看，默认打开现在人数用的那套
  // n：想看几个人的规则，不传就按当前房间或对局的人数
  function rulesNodes(id0, n) {
    const id = guideMeta(id0).id, sm = (NMC.GUIDE[id] || {}).small;
    if (!sm) return guideNodes(id);
    const body = h('div'), name = x => guideMeta(x).title.replace(/（.*/, '');
    const lo = sm.n + 1, hi = NMC.games['q_' + id] ? NMC.games['q_' + id].max : NMC.games[id].max;
    const btns = [[id, lo + '-' + hi + '人'], [sm.id, sm.n + '人']].map(([x, r]) => h('button', { 'data-rule': x, onclick: () => pick(x) }, h('b', { text: name(x) }), h('div', { class: 'dim', style: 'color:inherit', text: r + '规则' })));
    function pick(x) {
      btns.forEach(b => b.classList.toggle('sel', b.dataset.rule === x));
      body.replaceChildren(...guideNodes(x).filter(Boolean));
      if (x === id) { body.querySelector('.htitle').textContent = name(id) + '（' + lo + '-' + hi + '人）'; body.querySelectorAll('.tag').forEach(t => { if (/人$/.test(t.textContent)) t.textContent = lo + '-' + hi + '人'; }); }
    }
    pick((n || S.curN) === sm.n ? sm.id : id);
    return [h('div', { class: 'row rulesw', style: 'flex-wrap:nowrap;margin-bottom:10px' }, btns), body];
  }
  function rulesOverlay(id, n) {
    document.querySelectorAll('.overlay').forEach(e => e.remove());
    const close = () => ov.remove();
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin' }, NMC.howto.has(id) ? h('button', { style: 'width:100%;margin-bottom:10px', text: '👆 怎么操作？看图示指南', onclick: () => NMC.howto.show(id) }) : null, rulesNodes(id, n), h('button', { class: 'pri', style: 'width:100%', text: '看懂了，回到游戏', onclick: close })));
    document.body.appendChild(ov);
  }
  const SEATC = ['#e5636b', '#f0a64b', '#d8c34a', '#4cc38a', '#4aa8e0', '#9b7bf0'];
  const avatar = (s, num) => h('span', { class: 'ava', style: 'background:' + SEATC[s % 6], text: String(num || s + 1) });

  // ---------- 全局状态 ----------
  // 顺序：开场小剧场（js/intro.js）→ 星光讲解（js/howto.js）→ 开始玩。第一次玩某款游戏才走全套；玩过的只闪过短版开场，不用点
  const showId = (gameId, n) => { const m = modeOf(gameId, n); return m ? m.id : gameId; };
  let taught = false; // 刚看完整套开场和讲解，开局时不再演短版
  function showtime(gameId, n) {
    if (taught) { taught = false; return; }
    if (NMC.intro && !NMC.intro.on && !NMC.howto.busy) NMC.intro.play(showId(gameId, n), { short: true }); // 还在听讲解的人不打断
  }
  const lead = first => (first && NMC.intro ? NMC.intro.SHORT * 1000 : 0); // 第一个限时阶段把演出时间补上，不占大家的思考时间
  const S = { mode: null, game: null, ui: { phaseId: -1, sel: [], privOpen: false, privTimer: null } };

  // ---------- 中途退出 ----------
  // 每个对局画面的顶栏最左边都放一个 exitBtn()；加新界面时别漏（test/exit.js 会查）
  function exitBtn(cls = 'qbtn') { return h('button', { class: (cls + ' exitb').trim(), text: '退出', title: '中途退出这局', onclick: askExit }); }
  function askExit() {
    if (!S.mode) return;
    document.querySelectorAll('.overlay').forEach(e => e.remove());
    const solo = S.mode === 'host' && H.solo, away = S.mode === 'client';
    const text = away && !C.last ? '还没开局，你会离开这个房间。' : away ? '你的座位会交给机器人继续玩，其他人不受影响。这局结束前，用房间码 ' + C.code + ' 还能回来接着玩。'
      : S.mode === 'host' && !solo ? '你是房主，牌局在你这台手机上运行。你退出后房间会解散，其他人也不能继续玩。' : '这局会直接结束，不记战绩。';
    const go = () => (S.mode === 'client' ? clientLeave() : S.mode === 'host' ? hostClose() : S.mode === 'local' ? localQuit() : null);
    const ov = h('div', { class: 'overlay exitov', onclick: e => { if (e.target === ov) ov.remove(); } }, h('div', { class: 'ovin' },
      h('h2', { text: '要退出这局吗？' }), h('div', { class: 'card', text }),
      h('div', { class: 'row' }, h('button', { class: 'pri', text: '继续玩', onclick: () => ov.remove() }), h('button', { class: 'exitgo', text: S.mode === 'host' && !solo ? '退出并解散房间' : '确定退出', onclick: go }))));
    document.body.appendChild(ov);
  }
  // 离开对局：把挂在页面最外层的弹窗、浮层和正在念的话都收掉
  function clearGame() {
    NMC.howto.leave(); taught = false;
    document.querySelectorAll('.overlay, .ldzoomov, .solopill, .fpill, .lfx, .ldfx, .hto').forEach(e => e.remove());
    document.documentElement.classList.remove('mxon', 'mxrot'); // 星城大亨转过的画面转回来
    chatHide(); S.fpvRer = null; S.deadline = Infinity;
    if (NMC.sound) NMC.sound.stop();
  }
  // 讲解顶栏的“退出”：已经在房间或牌局里就先问一句；还没开始就直接回首页
  function quitLesson() { if (S.mode) return askExit(); clearGame(); home(); }
  // 最后一条消息要留一点时间发出去，马上断开的话对方收不到
  function closePeer(peer) { if (peer) setTimeout(() => { try { peer.destroy(); } catch (e) { /* 忽略 */ } }, 500); }

  // ---------- 发现新版本就换上 ----------
  // GitHub Pages 会让手机把网页存 10 分钟，更新后可能是“旧网页配新代码”。每次打开都问一下服务器现在的网页，
  // 和正在用的不一样（样式或脚本版本号变了）就刷新一次；正在房间、对局或填字时不打断，等回到首页再刷
  let stale = '';
  function swapNew() {
    if (!stale || S.mode || document.querySelector('.overlay, .gdrawer, .hto') || (document.activeElement && document.activeElement.tagName === 'INPUT')) return;
    try { if (sessionStorage.getItem('nmc_swap') === stale) return; sessionStorage.setItem('nmc_swap', stale); } catch (e) { return; } // 同一个新版本只刷一次，不会反复刷
    location.reload();
  }
  async function checkNew() {
    if (!/^https?:$/.test(location.protocol)) return;
    try {
      const r = await fetch(location.href, { cache: 'no-cache' }); if (!r.ok) return;
      const d = new DOMParser().parseFromString(await r.text(), 'text/html'), css = x => (x.querySelector('style') || {}).textContent;
      const src = x => [...x.querySelectorAll('script[src]')].map(e => e.getAttribute('src')), mine = new Set(src(document)), next = src(d);
      if (!d.getElementById('app') || (css(d) === css(document) && next.every(x => mine.has(x)))) return;
      stale = next.join() + css(d).length; swapNew();
    } catch (e) { /* 没网就用手上的版本 */ }
  }
  if (document.readyState === 'complete') checkNew(); else window.addEventListener('load', checkNew);

  // ---------- 首页 ----------
  function home() {
    S.mode = null; S.curN = 0; swapNew();
    const params = new URLSearchParams(location.search);
    const roomFromLink = params.get('room');
    const nameIn = h('input', { placeholder: '昵称', value: myName(), maxlength: 10 });
    nameIn.addEventListener('change', () => LS.set('nmc_name', nameIn.value.trim().slice(0, 10)));
    const codeIn = h('input', { placeholder: '房间码', value: roomFromLink || '', maxlength: 4, style: 'text-transform:uppercase' });
    const needName = () => { const n = nameIn.value.trim().slice(0, 10); if (!n) { toast('先填一个昵称'); return null; } LS.set('nmc_name', n); return n; };
    const saved = LS.get('nmc_hostroom', null);
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX', 'XXXI', 'XXXII', 'XXXIII', 'XXXIV', 'XXXV'];
    const cats = CATS.filter(c => c[1].length);
    let tab = Math.min(LS.get('nmc_tab', 0), cats.length - 1);
    const allIds = [...new Set([].concat(...cats.map(c => c[1])))];
    const cards = {};
    const maxN = Math.max(...allIds.map(id => entryGame(id).max)), STOPS = Array.from({ length: maxN - 1 }, (_, i) => i + 2), back = tintBack(STOPS);
    let fresh = !STOPS.includes(homeN); if (fresh) homeN = FIRST_N; // fresh：还没自己选过人数
    const bar = countBar(STOPS, homeN, pos => { back.to(pos); allIds.forEach(id => cards[id](pos)); }, n => { homeN = n; fresh = false; LS.set('nmc_homen', n); }, n => { // 这一类没有合适的，就指一条路
      const can = c => c[1].some(id => modeMeta(id, n).ok), other = cats.find(can);
      return fresh ? '左右滑动选人数' : can(cats[tab]) ? '亮着的牌 ' + n + ' 人都能玩' : other ? n + ' 人看看「' + other[0] + '」' : '';
    });
    back.to(STOPS.indexOf(homeN));
    if (fresh) bar.el.classList.add('hint'); // 还没选过人数：滑块自己轻轻晃两下，告诉人可以滑
    const tabBtns = cats.map((c, i) => h('button', { class: 'htab' + (i === tab ? ' on' : ''), text: c[0], onclick: () => setTab(i) }));
    const grids = cats.map((c, i) => h('div', { class: 'tarots n' + c[1].length, style: i === tab ? '' : 'display:none' }, c[1].map(id => tarot(id, !!PARTY[id], allIds.indexOf(id)))));
    function setTab(i) { tab = i; LS.set('nmc_tab', i); bar.mark(); tabBtns.forEach((b, k) => b.classList.toggle('on', k === i)); grids.forEach((g, k) => { g.style.display = k === i ? '' : 'none'; if (k === i) { g.classList.remove('tabin'); void g.offsetWidth; g.classList.add('tabin'); } }); }
    const avaBtn = h('button', { class: 'avabtn', text: myAva(), title: '换头像', onclick: () => {
      const pop = h('div', { class: 'overlay avaov', onclick: e => { if (e.target === pop) pop.remove(); } }, h('div', { class: 'avapop' }, h('b', { text: '选一个头像' }),
        h('div', { class: 'avapick' }, AVAS.map(a => h('button', { class: a === myAva() ? 'sel' : null, text: a, onclick: () => { LS.set('nmc_ava', a); avaBtn.textContent = a; pop.remove(); } })))));
      document.body.appendChild(pop);
    } });
    const join = () => { if (!needName()) return; const c = codeIn.value.trim().toUpperCase(); if (c.length !== 4) return toast('房间码是4位'); clientJoin(c); };
    fitShow({
      top: [back.el, h('div', { class: 'hhead' }, h('div', null, h('div', { class: 'htl', text: '星夜桌游馆' }), h('div', { class: 'dim hsub' }, h('span', { class: 'en', text: 'STARLIT TABLE · ' }), '主持人星光在等你开局')), h('span', { class: 'row', style: 'flex-wrap:nowrap;gap:6px' }, h('button', { class: 'qbtn', text: '❓ 指南', onclick: () => NMC.howto.list(cats) }), h('button', { class: 'qbtn', text: '🏆 战绩', onclick: historyPage }))),
        h('div', { class: 'hbar' }, avaBtn, nameIn, codeIn, h('button', { class: 'pri', text: '加入', onclick: join })),
        h('div', { class: 'htabs' }, tabBtns), bar.el,
        saved && Date.now() - saved.savedAt < 3 * 3600e3 ? h('div', { class: 'hresume' }, h('span', { text: '房间 ' + saved.code + ' 可以恢复' }), h('button', { class: 'qbtn', text: '恢复', onclick: () => hostResume(saved) }), h('button', { class: 'qbtn', text: '丢弃', onclick: () => { LS.set('nmc_hostroom', null); home(); } })) : null],
      mid: grids,
    });
    document.querySelector('.gx').classList.add('homex'); fitNow(); // 加上首页样式后重新量一次，否则横屏会按旧高度把牌缩小
    function tarot(id, party, k) {
      const fr = h('div', { class: 'tfr' }), el = h('div', { class: 'gcard tarot', 'data-id': id, onclick: () => detail(id, party, k) }, fr);
      const tint = M => el.style.setProperty('--tc', (NMC.ARTBG && NMC.ARTBG[M.icon]) || '#3a4a7a');
      // 每一格人数对应的牌面先算好、画好，滑动时只换现成的，不现画
      const made = {}, faces = STOPS.map(n => {
        const M = modeMeta(id, n), key = M.name + M.range + M.note;
        return made[key + M.ok] || (made[key + M.ok] = { M, key, nodes: [h('div', { class: 'troman', text: ROMAN[k] }),
          h('div', { class: 'tart' }, NMC.art(M.icon, 46)),
          h('div', { class: 'tname' }, h('h3', { class: M.name.length > 5 ? 'long' : null, text: M.name })),
          h('div', { class: 'ttags' }, h('span', { text: M.range }), party ? h('span', { class: 'q', text: '安静' }) : h('span', { text: M.note }))] });
      });
      let shown = null;
      function setCount(pos) {
        const i = Math.floor(pos), f = pos - i, a = faces[i], b = faces[i + 1] || a, F = f < .5 ? a : b;
        if (F !== shown) { shown = F; tint(F.M); el.classList.toggle('off', !F.M.ok); fr.replaceChildren(...F.nodes); }
        turn([fr], f, a.key !== b.key && a.M.ok && b.M.ok); // 只有玩法真的不同才翻面
      }
      cards[id] = setCount;
      setCount(STOPS.indexOf(homeN));
      return el;
    }
    function detail(id, party, k) {
      document.querySelectorAll('.gdrawer').forEach(e => e.remove());
      document.querySelectorAll('.tarot.picked').forEach(e => e.classList.remove('picked'));
      const card = [...document.querySelectorAll('.tarot[data-id="' + id + '"]')].find(x => x.offsetParent); if (card) card.classList.add('picked');
      const q = NMC.games['q_' + id], g = q || NMC.games[id];
      // 人数用首页选的，后面开房、传手机、单人测试都直接用它，不再问；超出这款游戏的范围时取最近的，并写清楚
      const n = Math.min(g.max, Math.max(g.min, homeN));
      const close = () => { dr.classList.remove('open'); if (card) { card.classList.remove('picked'); card.classList.add('unpick'); setTimeout(() => card.classList.remove('unpick'), 500); } setTimeout(() => dr.remove(), 250); };
      const art = h('div', { class: 'gdart', title: '看开场小剧场', onclick: () => NMC.intro && NMC.intro.play(modeMeta(id, n).id) }), title = h('h2'), tags = h('div', { class: 'row tags', style: 'justify-content:center' }), desc = h('div', { class: 'gddesc' });
      const din = h('div', { class: 'gdin' });
      const M = modeMeta(id, n);
      din.style.setProperty('--tc', (NMC.ARTBG && NMC.ARTBG[M.icon]) || '#3a4a7a');
      art.append(NMC.art(M.icon, 84), h('i', { class: 'gdplay', text: '▶ 看开场' })); title.textContent = M.name + '（' + M.range + '）';
      tags.append(...M.tags.map(t => h('span', { class: 'tag', text: t }))); desc.textContent = M.desc;
      const fixed = n === homeN ? null : h('div', { class: 'gdn', text: '你选了 ' + homeN + ' 人，这款' + (g.max === g.min ? '只能 ' + g.min : n < homeN ? '最多 ' + g.max : '最少 ' + g.min) + ' 人，会按 ' + n + ' 人开局' });
      const go = (fn, gid, name) => () => { if (name && !needName()) return; dr.remove(); fn(gid, n); };
      const dr = h('div', { class: 'gdrawer', onclick: e => { if (e.target === dr) close(); } }, din);
      din.append(...[
        h('button', { class: 'gdx', text: '✕', onclick: close }),
        h('div', { class: 'troman', text: ROMAN[k] }),
        art, title, tags, desc,
        h('div', { class: 'gdbtns' }, fixed,
          party || g.netOnly ? h('button', { class: 'pri', text: '开 ' + n + ' 人房间（每人一台手机）', onclick: go(hostCreate, id, true) })
          : q ? h('button', { class: 'pri', text: '开 ' + n + ' 人房间（每人一台手机）', onclick: go(hostCreate, q.id, true) })
            : [h('button', { class: 'pri', text: '开 ' + n + ' 人房间（每人一台手机）', onclick: go(hostCreate, id, true) }),
              h('button', { text: g.openInfo ? '一台手机对下' : '一台手机传着玩', onclick: go(localSetup, id) })],
          h('button', { text: '🤖 单人测试', onclick: go(soloSetup, party ? id : g.id, true) }),
          h('div', { class: 'row', style: 'flex-wrap:nowrap' }, h('button', { text: '👆 操作指南', onclick: () => NMC.howto.show(id) }), h('button', { text: '📖 新手规则', onclick: () => rulesOverlay(id, n) }))),
      ]);
      document.body.appendChild(dr);
      requestAnimationFrame(() => dr.classList.add('open'));
    }
    if (roomFromLink && myName()) { /* 带链接进来且已有昵称，直接加入 */ history.replaceState(null, '', location.pathname); clientJoin(roomFromLink.toUpperCase()); return; }
    const last = LS.get('nmc_lastroom', null);
    if (last && Date.now() - last.t < 3 * 3600e3 && myName()) { clientJoin(last.code); return; } // 刷新或误关网页后自动回到原房间
    NMC.howto.home(!!roomFromLink);
  }

  function rulesPage(id) {
    const g = NMC.games[id];
    show(rulesNodes(id), h('button', { class: 'pri', style: 'width:100%', text: '返回', onclick: home }));
  }

  // ---------- 战绩 ----------
  function recordMatch(gameId, names, result, matchId) {
    const hist = LS.get('nmc_history', []);
    if (hist.some(x => x.id === matchId)) return;
    hist.push({ id: matchId, t: Date.now(), game: gameId, names, score: result.score, winners: result.winners, label: result.winnerLabel });
    LS.set('nmc_history', hist.slice(-500));
    if (result.usedWord) { const u = LS.get('nmc_used', []); u.push(result.usedWord); LS.set('nmc_used', u.slice(-300)); }
  }
  function historyPage() {
    const hist = LS.get('nmc_history', []);
    const agg = {};
    hist.forEach(m => m.names.forEach((n, i) => {
      const a = agg[n] || (agg[n] = { games: 0, wins: 0, pts: 0 });
      a.games++; if (m.winners.includes(i)) a.wins++; a.pts += m.score[i] || 0;
    }));
    const rows = Object.entries(agg).sort((a, b) => b[1].pts - a[1].pts);
    const ta = h('input', { placeholder: '粘贴存档码后点“导入”' });
    show(h('h1', { text: '战绩与排行' }),
      h('div', { class: 'dim', text: '战绩只保存在这台手机的浏览器里。换手机时用“导出/导入”搬运。' }),
      h('div', { class: 'card' }, rows.length ? rows.map(([n, a]) => h('div', { class: 'seat' }, h('span', { text: n }), h('span', { text: a.pts + '分 · ' + a.wins + '/' + a.games + '胜' }))) : h('div', { class: 'dim', text: '还没有对局记录。' })),
      h('div', { class: 'card' }, h('h3', { text: '最近对局' }),
        hist.slice(-15).reverse().map(m => h('div', { class: 'seat' }, h('span', { text: (NMC.games[m.game] || { name: m.game }).name }), h('span', { class: 'dim', text: new Date(m.t).toLocaleString() + ' ' + m.label })))),
      h('div', { class: 'card' },
        h('div', { class: 'row' },
          h('button', { text: '导出存档码', onclick: async () => { const code = btoa(unescape(encodeURIComponent(JSON.stringify(hist)))); try { await navigator.clipboard.writeText(code); toast('已复制到剪贴板'); } catch (e) { ta.value = code; toast('请手动复制输入框里的内容'); } } }),
          h('button', { text: '导入', onclick: () => { try { const add = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim())))); if (!Array.isArray(add)) throw 0; const cur = LS.get('nmc_history', []); const ids = new Set(cur.map(x => x.id)); add.forEach(x => { if (x && x.id && !ids.has(x.id) && Array.isArray(x.names)) cur.push(x); }); LS.set('nmc_history', cur.slice(-500)); toast('导入完成'); historyPage(); } catch (e) { toast('存档码无效'); } } })),
        ta),
      h('button', { text: '返回', onclick: home }));
  }

  // ---------- 通用对局画面 ----------
  // p: {view, board, log, phase:{label,kind,endEarly,phaseId,earlyCount,activeCount,earlyMine}, deadline, mySeat, onAct, onEarly, extra, title}
  function gameScreen(p) {
    S.curGuide = p.gameId ? guideMeta(p.gameId).id : null;
    S.curN = (p.names || p.board || []).length;
    if (NMC.sound && !p.hooked) NMC.sound.hook(p); // 轮到你“叮咚↗”、主持人宣布朗读
    if (NMC.fpvScreen && NMC.fpvScreen(p)) return; // 手牌类游戏：第一视角牌桌（可在牌桌上切回平面）
    if (p.view && p.view.lx && NMC.screens && NMC.screens[p.gameId]) return NMC.screens[p.gameId](p);
    const ui = S.ui;
    const v = p.view || { options: [], info: [] };
    const optKey = p.phase.phaseId + '|' + (v.options || []).map(o => o.id).join(',');
    if (v.text && document.activeElement && document.activeElement.classList.contains('txin') && ui.txtKey === optKey + '|' + !!v.canAct + !!v.locked) return; // 正在打字时不刷新画面，免得键盘收起
    if (ui.phaseId !== p.phase.phaseId) { ui.phaseId = p.phase.phaseId; ui.privOpen = false; }
    if (ui.optKey !== optKey) { ui.optKey = optKey; ui.sel = []; }
    const hintNew = v.hint && ui.lastHint !== v.hint; ui.lastHint = v.hint;
    const logTotal = p.logTotal || p.log.length;
    const fresh = logTotal > (ui.logSeen || 0) ? Math.min(p.log.length, logTotal - (ui.logSeen || 0)) : 0;
    ui.logSeen = logTotal;
    const timerEl = h('span', { class: 'timer', id: 'timer' });
    S.deadline = p.deadline;
    const pub = p.phase.kind === 'public';

    const mineKey = (p.gameId || '') + '-' + p.mySeat;
    if (ui.flipPhase !== mineKey + '|' + p.phase.phaseId) { ui.flip = {}; ui.flipPhase = mineKey + '|' + p.phase.phaseId; }
    const mineCards = v.cards && v.cards.length && p.mySeat !== null && p.mySeat !== undefined && !p.hideInfo ? v.cards : null;
    // 手牌默认牌面朝自己，点一下整叠扣过去；“只发身份”的游戏手机要放在大家中间，平时扣着，点开5秒后盖回
    const held = /^(wolf|dual|onenight|forest|coup)$/.test(p.gameId);
    const mineAnim = mineCards ? cardAnims('mine' + mineKey, mineCards) : [];
    const mine = mineCards ? h('div', { class: 'card minec' },
      h('div', { class: 'mlab' }, h('b', { text: '你的牌' }), mineCards.some(c => !c.open && !c.dead) ? h('div', { class: 'dim', text: held ? '旁边有人？点牌扣住' : '点牌翻开，5秒后盖回' }) : null),
      h('div', { class: 'hand' + (mineCards.length > 6 ? ' many' : '') }, mineCards.map((c, i) => {
        const el = cardEl(c, { down: !c.open && !c.dead && (held ? !!ui.fcover : !ui.flip[i]), anim: mineAnim[i], onTap: c.open || c.dead ? null : () => {
          if (held) { ui.fcover = !ui.fcover; el.parentElement.querySelectorAll('.pcard.tap').forEach(e => e.classList.toggle('down', ui.fcover)); return; }
          ui.flip[i] = !ui.flip[i]; el.classList.toggle('down', !ui.flip[i]);
          clearTimeout(ui['ft' + i]);
          if (ui.flip[i]) ui['ft' + i] = setTimeout(() => { ui.flip[i] = false; el.classList.add('down'); }, 5000);
        } });
        return el;
      }))) : null;
    const nPl = (v.table || []).filter(t => t.player !== undefined).length;
    const groupRows = rows => { // 玩家行多于3个时两列排布，省出竖向空间
      if (nPl <= 3 && !(v.pgrid && nPl > 1)) return rows;
      const out = []; let buf = null;
      rows.forEach(r => { if (r.classList.contains('prow')) { if (!buf) { buf = h('div', { class: 'tgrid' + (nPl > 6 && v.table.every(t => t.player === undefined || !t.cards) ? ' c3' : '') }); out.push(buf); } buf.appendChild(r); } else { buf = null; out.push(r); } });
      return out;
    };
    const table = v.table && v.table.length ? h('div', { class: 'card' }, groupRows(
      v.table.map((t, ti) => {
        const grp = tt => { if (!tt.group || !tt.cards) return tt; const g = {}; tt.cards.forEach(c => { const k = c.k + '|' + c.name; (g[k] = g[k] || Object.assign({}, c, { count: 0 })).count++; }); return Object.assign({}, tt, { cards: Object.values(g) }); };
        t = grp(t);
        const an = t.cards ? cardAnims('t' + ti + t.label, t.cards) : [];
        const body = (tt, a) => (tt.pile === undefined && !tt.cards ? null : h('div', { class: 'mini' }, tt.pile !== undefined ? pileEl(tt.pile) : (tt.cards.length ? tt.cards.map((c, i) => { const o = !tt.parts && (v.options || []).find(x => x.at === ti + '_' + i); if (!o) return cardEl(c, { mini: !tt.big, anim: a && a[i] }); const off = o.disabled || v.locked || !v.canAct; const el = cardEl(c, { mini: !tt.big, anim: a && a[i], sel: (v.locked ? (v.selected || []) : ui.sel).includes(o.id), onTap: off ? null : () => pickOpt(o) }); el.classList.add('pickable'); return el; }) : h('span', { class: 'dim', text: '无' }))));
        if (t.parts) return h('div', { class: 'trow parts' }, t.parts.map(pt => h('div', { class: 'part' + (pt.hl ? ' hl' : '') }, h('span', { class: 'tlabel' }, rt(pt.label)), body(grp(pt)))));
        const lab = t.player !== undefined
          ? h('span', { class: 'tlabel pl' + (t.out ? ' out' : '') }, h('span', { class: 'row', style: 'gap:4px;flex-wrap:nowrap' }, avatar(t.player, t.badge), h('b', { text: t.player === p.mySeat ? '你' : (p.board[t.player] ? p.board[t.player].name.replace(/^\d+号/, '').replace(/[（）]/g, '') || NMC.seatShort(t.player) : NMC.seatShort(t.player)) })), t.label ? h('span', { class: 'tsub2' }, rt(t.label)) : null)
          : h('span', { class: 'tlabel' }, rt(t.label));
        return h('div', { class: 'trow' + (t.player !== undefined ? ' prow' : '') + (t.hl ? ' hl' : '') + (t.player === p.mySeat && t.player !== undefined ? ' mine' : '') + (t.cur ? ' cur' : '') }, lab, body(t, an));
      }))) : null;
    // 棋盘：v.boards = [{ label, w, h, style, cells: ['b last', 'w', '', ...] }]；选项 at: 'bd<k>_<格子序号>' 让那一格可点，再点一次同一格直接确认
    const boardEls = v.boards && v.boards.length ? v.boards.map((bd, k) => h('div', { class: 'card bdcard' + (/\bsm\b/.test(bd.style || '') ? ' sm' : '') }, bd.label ? h('div', { class: 'bdlab' }, rt(bd.label)) : null,
      h('div', { class: 'bd ' + (bd.style || 'go'), style: 'grid-template-columns:repeat(' + bd.w + ',1fr);aspect-ratio:' + bd.w + '/' + bd.h }, /\bwq\b/.test(bd.style || '') ? wqGrid(bd) : null, bd.cells.map((c, i) => {
        const o = (v.options || []).find(x => x.at === 'bd' + k + '_' + i);
        const sel = o && (v.locked ? (v.selected || []) : ui.sel).includes(o.id);
        const el = h('div', { class: 'bc ' + (c || '') + (o && !o.disabled && v.canAct && !v.locked ? ' tap' : '') + (sel ? ' sel' : '') }, bd.text && bd.text[i] ? h('span', { class: 'bt', text: bd.text[i] }) : null);
        // o.now：点一下立刻生效（比如象棋里先拿起一颗棋子）；其余点一下选中、再点一次确认
        if (o && !o.disabled && v.canAct && !v.locked) el.onclick = () => { if (o.now || (need === 1 && ui.sel[0] === o.id)) return p.onAct([o.id]); pickOpt(o); };
        else if (!v.canAct && v.waitMsg) el.onclick = () => toast(v.waitMsg); // 不是你的回合：点了只提示，不会落子
        return el;
      })))) : null;
    const boards = boardEls && boardEls.length > 1 ? h('div', { class: 'bdrow' }, boardEls) : boardEls;
    const privBody = h('div', null, (v.info || []).map(x => h('div', null, rt(x))), !pub && v.hint ? h('div', { class: 'hint', style: 'margin-top:6px' }, rt(v.hint, hintNew)) : null);
    privBody.style.display = ui.privOpen ? '' : 'none';
    const privBtn = h('button', { text: ui.privOpen ? '隐藏提示' : '👁 查看私密提示（10秒后隐藏）' });
    privBtn.onclick = () => {
      ui.privOpen = !ui.privOpen; privBody.style.display = ui.privOpen ? '' : 'none'; if (privBody._wrap) privBody._wrap.style.display = privBody.style.display;
      privBtn.textContent = ui.privOpen ? '隐藏提示' : '👁 查看私密提示（10秒后隐藏）';
      clearTimeout(ui.privTimer);
      if (ui.privOpen) ui.privTimer = setTimeout(() => { ui.privOpen = false; privBody.style.display = 'none'; if (privBody._wrap) privBody._wrap.style.display = 'none'; privBtn.textContent = '👁 查看私密提示（10秒后隐藏）'; fitNow(); }, 10000);
      fitNow();
    };

    const privWrap = () => { const w = h('div', { class: 'priv', style: 'margin-top:6px' }, privBody); w.style.display = ui.privOpen ? '' : 'none'; privBody._wrap = w; return w; };
    const need = v.pick || 1;
    const pickOpt = o => {
      if (need === 1) ui.sel = [o.id];
      else ui.sel = ui.sel.includes(o.id) ? ui.sel.filter(x => x !== o.id) : ui.sel.concat([o.id]).slice(-need);
      p.rerender();
    };
    const cardOpts = (v.options || []).filter(o => o.card && !o.at);
    const handOpts = cardOpts.length ? h('div', { class: 'hand pick' + (cardOpts.length > 6 ? ' many' : '') }, cardOpts.map(o => {
      const chosen = v.locked ? (v.selected || []).includes(o.id) : ui.sel.includes(o.id);
      const off = o.disabled || v.locked || !v.canAct;
      return cardEl(o.card, { sel: chosen, dis: o.disabled, onTap: off ? null : () => pickOpt(o) });
    })) : null;
    const selDesc = (v.options || []).filter(o => (o.card || o.at) && ui.sel.includes(o.id)).map(o => h('div', { class: 'hint', style: 'margin-top:6px' }, rt(o.label)));
    const optBtns = (v.options || []).filter(o => !o.card && !o.at).map(o => {
      const chosen = v.locked ? (v.selected || []).includes(o.id) : ui.sel.includes(o.id);
      const b = h('button', { class: (v.grid ? 'gbtn' : 'wide') + (chosen ? ' sel' : ''), disabled: o.disabled || v.locked || !v.canAct }, rt(o.label));
      b.onclick = () => (o.now ? p.onAct([o.id]) : pickOpt(o));
      return b;
    });
    let txtBox = null;
    if (v.text && v.canAct && !v.locked) {
      const tk = optKey + '|' + !!v.canAct + !!v.locked; ui.txt = ui.txtKey === tk ? ui.txt || [] : []; ui.txtKey = tk;
      const ins = [...Array(v.text.n).keys()].map(i => { const x = h('input', { class: 'txin', placeholder: (v.text.ph && v.text.ph[i]) || '第' + (i + 1) + '项', maxlength: v.text.max || 12, value: ui.txt[i] || '' }); x.addEventListener('input', () => { ui.txt[i] = x.value; }); return x; });
      txtBox = h('div', { class: 'card' }, ins, h('button', { class: 'pri', style: 'width:100%;margin-top:6px', text: v.text.btn || '发送', onclick: () => p.onAct(['__txt'].concat(ins.map(x => x.value.trim()))) }));
    }
    const confirm = v.canAct && !v.locked && (v.options || []).some(o => !o.now)
      ? h('button', { class: 'pri', style: 'width:100%;margin-top:8px', text: '确认', disabled: ui.sel.length !== need, onclick: () => p.onAct(ui.sel.slice()) })
      : null;

    const hasSeat = p.mySeat !== null && p.mySeat !== undefined;
    fitShow({
      top: [h('div', { class: 'bar' + (/夜/.test(p.phase.label) ? ' night' : pub ? ' day' : '') }, exitBtn(), h('b', { style: 'flex:1;margin:0 8px', text: p.phase.label }), h('span', { class: 'row', style: 'flex-wrap:nowrap;gap:6px' }, timerEl,
          p.log.length ? h('button', { class: 'qbtn', text: '📜', title: '公开记录', onclick: () => logOverlay(p.log) }) : null,
          NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
          p.gameId ? h('button', { class: 'qbtn', text: '规则', onclick: () => rulesOverlay(p.gameId) }) : null)),
        p.log.length ? h('div', { class: 'news' + (fresh ? ' new' : '') }, rt(p.log[p.log.length - 1])) : null],
      mid: [
        p.extraTop || null,
        table,
        boards,
        v.compact || nPl >= p.board.length - 1 ? null : h('div', { class: 'card seats' }, p.board.map(b => h('div', { class: 'seat' + (b.seat === p.mySeat ? ' me' : '') },
          avatar(b.seat), h('div', { class: 'sinfo' }, h('div', { class: 'sname' + (b.alive ? '' : ' dead'), text: b.name.replace(/^\d+号/, '').replace(/[（）]/g, '') + (b.seat === p.mySeat ? '（你）' : '') }), b.tags.length ? h('div', { class: 'stags', text: b.tags.join(' ') }) : null)))),
        v.open ? h('div', { class: 'card' }, (v.info || []).map(x => h('div', null, rt(x))), v.hint ? h('div', { class: 'hint' }, rt(v.hint, hintNew)) : null) : null,
        v.compact && ((v.info || []).length || (!pub && v.hint)) ? h('div', { class: 'cinfo' }, (v.info || []).map(x => h('div', null, rt(x))), !pub && v.hint ? h('div', { class: 'hint' }, rt(v.hint, hintNew)) : null) : null,
        !v.compact && !v.open && hasSeat && !pub ? h('div', { class: 'card' }, privBtn, privWrap()) : null,
        !v.open && pub && hasSeat ? h('div', { class: 'card' }, p.hideInfo ? null : [privBtn, privWrap()], v.hint ? h('div', { class: 'hint', style: 'margin-top:6px' }, rt(v.hint, hintNew)) : null) : null,
        mine],
      dock: [
        txtBox,
        (optBtns.length || handOpts || confirm) ? h('div', { class: 'card' },
          !pub ? h('div', { class: 'dim', text: v.note ? v.note : v.locked ? '已确认，等待本阶段结束。' : (v.canAct ? '请选择并确认（确认后不能更改）' : '本阶段你无需操作') }) : null,
          handOpts, selDesc, v.grid ? h('div', { class: 'grid' }, optBtns) : (optBtns.length >= 3 || (optBtns.length === 2 && (v.options || []).filter(o => !o.card && !o.at).every(o => plain(o.label).length <= 6))) ? h('div', { class: 'ogrid' + (optBtns.length >= 3 && (v.options || []).filter(o => !o.card && !o.at).every(o => plain(o.label).length <= 6) ? ' c3' : '') }, optBtns) : optBtns, confirm) : null,
        p.phase.endEarly === 'consensus' && p.onEarly ? h('button', { class: 'wide', style: 'text-align:center', text: (p.phase.earlyMine ? '已同意' : (v.earlyLabel || '提前结束讨论')) + '（' + p.phase.earlyCount + '/' + p.phase.activeCount + '）', disabled: p.phase.earlyMine, onclick: p.onEarly }) : null,
        p.extra || null],
    });
    tickTimer();
  }
  // 围棋盘的线和星位用一张 SVG 画，19路也不会因为格子宽度不是整数而出现粗细不一的线
  function wqGrid(bd) {
    const N = bd.w, ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + N + ' ' + bd.h); svg.setAttribute('class', 'wqg'); svg.setAttribute('preserveAspectRatio', 'none');
    let d = '';
    for (let k = 0; k < N; k++) d += 'M' + (k + 0.5) + ' 0.5V' + (bd.h - 0.5) + 'M0.5 ' + (k + 0.5) + 'H' + (N - 0.5);
    const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); svg.appendChild(path);
    bd.cells.forEach((c, i) => { if (/\bstar\b/.test(c)) { const e = document.createElementNS(ns, 'circle'); e.setAttribute('cx', i % N + 0.5); e.setAttribute('cy', Math.floor(i / N) + 0.5); e.setAttribute('r', N >= 19 ? 0.14 : 0.1); svg.appendChild(e); } });
    return svg;
  }
  function logOverlay(log) {
    document.querySelectorAll('.overlay').forEach(e => e.remove());
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin' }, h('h2', { text: '📜 公开记录' }), h('div', { class: 'card log', style: 'max-height:none' }, log.slice().reverse().map(x => h('div', null, rt(x)))),
      h('button', { class: 'pri', style: 'width:100%', text: '返回', onclick: () => ov.remove() })));
    document.body.appendChild(ov);
  }
  // 一屏布局：上（固定）+ 中（自动缩放到刚好放下）+ 下（操作区，自动缩放）。整页永远不需要上下滑动。
  function fitShow(parts) {
    const box = (cls, kids) => { const kk = (kids || []).flat(9).filter(Boolean); return kk.length ? h('div', { class: cls }, h('div', { class: 'gfit' }, kk)) : null; };
    show(h('div', { class: 'gx' }, (parts.top || []).filter(Boolean), box('gmid', parts.mid) || h('div', { class: 'gmid' }), box('gdock', parts.dock)));
    document.body.classList.add('fullgame');
    fitNow();
  }
  function fitNow() {
    document.querySelectorAll('.gx .gfit').forEach(el => {
      el.style.zoom = ''; el.parentNode.style.overflowY = '';
      const have = el.parentNode.clientHeight;
      const hgt = () => el.getBoundingClientRect().height;
      if (have <= 0 || hgt() <= have + 1) return;
      let z = Math.max(0.45, have / hgt()); el.style.zoom = z;
      for (let k = 0; k < 6 && hgt() > have + 1 && z > 0.45; k++) { z = Math.max(0.45, z * 0.94); el.style.zoom = z; }
      el.parentNode.style.overflowY = hgt() > have + 1 ? 'auto' : ''; // 极端情况兜底：缩到最小仍放不下时，只让这一块可以滑动，不会被截掉
    });
  }
  window.addEventListener('resize', () => { if (document.querySelector('.gx')) fitNow(); });
  NMC.fitNow = fitNow;
  function tickTimer() {
    const el = document.getElementById('timer');
    if (!el) return;
    if (!S.deadline || S.deadline === Infinity) { el.textContent = ''; return; }
    const sec = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000));
    el.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  setInterval(tickTimer, 250);
  // 内容在渲染后又变了（倒计时、按钮文字、动画结束）：发现放不下就重新缩放
  setInterval(() => { const els = document.querySelectorAll('.gx .gfit'); for (const el of els) { if (el.getBoundingClientRect().height > el.parentNode.clientHeight + 1 && el.parentNode.style.overflowY !== 'auto') { fitNow(); break; } } }, 400);

  function resultScreen(gameId, names, result, buttons) {
    fitShow({ top: [h('h1', { class: 'fx-glow fx-pop', style: 'margin:10px 0 4px' }, rt(result.winnerLabel)), h('div', { class: 'dim' }, rt(result.reason))],
      mid: [h('div', { class: 'card' + (names.length > 5 ? ' seats' : '') }, names.map((n, i) => h('div', { class: 'seat' },
        h('span', { class: result.winners.includes(i) ? 'win' : 'lose', text: (i + 1) + '号 ' + n }),
        h('span', { text: ' +' + (result.score[i] || 0) + '分' })))),
      h('div', { class: 'card' }, result.lines.map(x => h('div', null, rt(x))))],
      dock: [h('div', { class: 'row', style: 'margin:8px 0' }, buttons)] });
  }

  // ---------- 一台手机传着玩 ----------
  function localSetup(gameId, count) {
    const g = NMC.games[gameId];
    const saved = LS.get('nmc_localnames', []);
    const n = Math.min(g.max, Math.max(g.min, count)); // 人数在首页选好了，这里不再问
    const ins = Array.from({ length: n }, (_, i) => h('input', { placeholder: (i + 1) + '号的昵称', value: saved[i] || '', maxlength: 10 }));
    const keep = () => { const cur = LS.get('nmc_localnames', []); ins.forEach((x, i) => { cur[i] = x.value.trim().slice(0, 10); }); LS.set('nmc_localnames', cur); };
    fitShow({ top: [h('h1', { text: roomTitle(g, n) + ' · 传手机模式' })], mid: [
      h('div', { class: 'card dim', text: '所有人轮流拿这台手机。需要保密的阶段每人都会拿到手机、做同样的操作、拿同样长的时间，别人就无法从动静判断你的身份。轮到别人时请闭眼，不要看屏幕。' }),
      h('h3', { text: n + ' 人局，填一下昵称' }),
      h('div', { class: 'card' + (n > 4 ? ' seats' : '') }, ins)], dock: [
      h('div', { class: 'row', style: 'margin:8px 0' }, h('button', { class: 'pri', text: '开始', onclick: () => {
        const names = ins.map((x, i) => x.value.trim().slice(0, 10) || ('玩家' + (i + 1)));
        keep(); localBegin(gameId, names);
      } }), h('button', { text: '返回', onclick: home }))] });
    NMC.howto.game(gameId);
  }
  let L = null, localLoop = null;
  function localBegin(gameId, names) { NMC.howto.before(gameId, showId(gameId, names.length), quitLesson, t => { taught = t; localDeal(gameId, names); }); }
  function localDeal(gameId, names) {
    const g = NMC.games[gameId];
    L = { g, names, st: g.setup(names, { usedWords: LS.get('nmc_used', []) }), seatIdx: 0, stage: 'handoff', turnStart: 0, phaseId: -1, matchId: rid(10) };
    S.mode = 'local'; keepAwake();
    NMC.howto.live();
    clearInterval(localLoop); localLoop = setInterval(localTick, 300);
    localRender(); showtime(gameId, names.length);
  }
  function localEnterPhaseIfNew() {
    const st = L.st;
    if (L.phaseId !== st.phaseId) {
      L.phaseId = st.phaseId; L.seatIdx = 0; L.stage = 'handoff';
      L.lap = st.phase.lapSeats ? st.phase.lapSeats.slice() : [...Array(st.n).keys()];
      L.hold = L.lap.length > 1 ? PASS_MIN_SEC : 0; // 只有多人轮流保密时才强制等时
      L.deadline = st.phase.kind === 'public' && st.phase.seconds ? Date.now() + st.phase.seconds * 1000 + lead(st.phaseId === 1) : Infinity;
    }
  }
  function localQuit() { clearInterval(localLoop); clearGame(); S.mode = null; home(); }
  function localTick() {
    if (S.mode !== 'local' || !L || L.st.over) return;
    if (L.st.phase.kind === 'public' && Date.now() >= L.deadline) { L.g.endPhase(L.st); localRender(); return; }
    if (L.stage === 'turn') {
      const b = document.getElementById('passbtn');
      if (b) { const left = L.hold - Math.floor((Date.now() - L.turnStart) / 1000); b.disabled = left > 0; const tx = left > 0 ? left + '秒后可交给下一位' : (L.seatIdx + 1 < L.lap.length ? '完成，交给下一位' : '完成'); if (b.textContent !== tx) { b.textContent = tx; fitNow(); } }
    }
  }
  function localRender() {
    if (S.mode !== 'local') return; // 已经退出：还没走完的定时刷新不能把牌局又画出来
    const st = L.st, g = L.g;
    if (NMC.sound) NMC.sound.hook({ gameId: g.id, matchId: L.matchId, names: L.names, view: {}, log: st.log, over: st.over, phase: { label: st.phase.label, phaseId: st.phaseId } });
    if (st.over) {
      clearInterval(localLoop);
      recordMatch(g.id, L.names, st.result, L.matchId);
      return resultScreen(g.id, L.names, st.result, [
        h('button', { class: 'pri', text: '再来一局', onclick: () => localBegin(g.id, L.names) }),
        h('button', { text: '返回首页', onclick: localQuit })]);
    }
    if (L.stage === 'after') {
      // 刚才的操作直接推进了流程（如出牌、叫价）：先让本人看完结果，再交出手机
      const s0 = L.afterSeat, v0 = g.view(st, s0);
      return fitShow({ top: [h('div', { class: 'bar' }, exitBtn(), h('b', { style: 'flex:1;margin:0 8px', text: (s0 + 1) + '号 ' + L.names[s0] + ' · 操作完成' })),
        st.log.length ? h('div', { class: 'news new' }, rt(st.log[st.log.length - 1])) : null],
        mid: [h('div', { class: 'card' }, h('div', { class: 'priv' }, v0.cards && v0.cards.length ? h('div', { class: 'hand' }, v0.cards.map(c => cardEl(c, {}))) : null, (v0.info || []).map(x => h('div', null, rt(x)))))],
        dock: [h('button', { class: 'pri', style: 'width:100%;margin:8px 0', text: '看完了，下一步', onclick: () => { L.stage = 'handoff'; localRender(); } })] });
    }
    localEnterPhaseIfNew();
    const ph = st.phase;
    const common = { hooked: true, gameId: g.id, board: g.board(st), log: st.log, phase: { label: ph.label, kind: ph.kind, endEarly: null, phaseId: st.phaseId + '-' + L.seatIdx } };
    if (ph.kind === 'public' && g.id === 'letter') {
      const v0 = g.view(st, 0); v0.lx.hand = []; v0.lx.priv = []; v0.lx.me = -1; v0.options = []; v0.canAct = false;
      return gameScreen(Object.assign(common, { view: v0, mySeat: null, deadline: L.deadline, names: L.names, localNext: () => { g.endPhase(st); localRender(); }, rerender: localRender, onAct: () => {} }));
    }
    if (ph.kind === 'public') {
      const sp = ph.speaker;
      return gameScreen(Object.assign(common, {
        view: sp !== undefined ? g.view(st, sp) : { options: [], info: [], hint: '' }, mySeat: sp !== undefined ? sp : null, deadline: ph.hideTimer ? Infinity : L.deadline, hideInfo: true,
        onAct: ids => { const e = NMC.doAct(g, st, sp, ids); if (e) toast(e); localRender(); }, rerender: localRender,
        extra: ph.endEarly === 'consensus' ? h('div', { class: 'card' }, h('div', { class: 'dim', text: L.deadline === Infinity || ph.hideTimer ? '看完后点下面的按钮。' : '时间到会自动进入下一阶段。' }), h('button', { class: 'wide', text: g.view(st, 0).earlyLabel || '大家都同意，结束讨论', onclick: () => { g.endPhase(st); localRender(); } })) : null,
        extraTop: sp === undefined ? h('div', { class: 'card' }, g.publicInfo ? g.publicInfo(st).map(x => h('div', { class: 'hint', style: 'margin:4px 0' }, rt(x))) : h('div', { text: ph.label + '：大家面对面讨论。' })) : null,
      }));
    }
    const s = L.lap[L.seatIdx];
    if (L.stage === 'handoff' && g.openInfo) { L.stage = 'turn'; L.turnStart = Date.now(); } // 明棋（五子棋、黑白棋）：同一台手机对下，不用交接
    if (L.stage === 'handoff') {
      const hk = st.phaseId + '-' + L.seatIdx; if (NMC.sound && L.handed !== hk) { L.handed = hk; NMC.sound.drop(/^请把手机交给/); NMC.sound.talk(NMC.HOWTO.handLine(s), 'add'); }
      return fitShow({ top: [h('div', { class: 'bar' }, exitBtn())], mid: [h('div', { style: 'text-align:center;padding-top:40px' },
        h('div', { class: 'dim', text: ph.label }),
        h('div', { class: 'big', style: 'margin:20px 0', text: (s + 1) + '号' }),
        h('div', { style: 'font-size:20px', text: '请把手机交给 ' + L.names[s] }),
        h('div', { class: 'dim', style: 'margin:12px 0 30px', text: '其他人请闭眼或转开视线。' }),
        h('button', { class: 'pri', text: '我是 ' + (s + 1) + '号 ' + L.names[s] + '，开始', onclick: () => { if (NMC.sound) NMC.sound.drop(/^请把手机交给/); L.stage = 'turn'; L.turnStart = Date.now(); localRender(); } }))] });
    }
    const vs = g.view(st, s);
    const soloTurn = L.lap.length === 1 && vs.canAct && !vs.locked; // 单人回合：做完操作就自动往下走，不显示“完成”以免误触跳过
    gameScreen(Object.assign(common, {
      view: vs, mySeat: s, deadline: Infinity, names: L.names,
      onAct: ids => {
        const pid = st.phaseId;
        const e = NMC.doAct(g, st, s, ids); if (e) toast(e);
        if (!e && st.phaseId !== pid && !st.over && !g.openInfo) { L.stage = 'after'; L.afterSeat = s; }
        localRender();
      }, rerender: localRender,
      extra: soloTurn ? null : h('button', { id: 'passbtn', class: 'pri', style: 'width:100%', disabled: true, text: '…', onclick: () => {
        if (Date.now() - L.turnStart < L.hold * 1000) return;
        S.ui.privOpen = false;
        L.seatIdx++; L.stage = 'handoff';
        if (L.seatIdx >= L.lap.length && st.phaseId === L.phaseId) g.endPhase(st);
        localRender();
      } }),
    }));
    localTick();
  }

  // ---------- 房主 ----------
  let H = null;
  function hostCreate(gameId, want) {
    const g = NMC.games[gameId];
    H = { g, opts: { want }, code: rid(4), seats: [{ name: myName(), ava: myAva(), token: myToken, conn: null }], st: null, conns: new Map(), deadline: Infinity, phaseId: -1, ver: 0, sentVer: -1, matchId: null };
    S.mode = 'host';
    hostOpenPeer();
  }
  function hostResume(saved) {
    const g = NMC.games[saved.gameId];
    H = { g, code: saved.code, opts: saved.opts || {}, seats: saved.seats.map(x => ({ name: x.name, ava: x.ava, token: x.token, bot: x.bot || null, conn: null })), st: saved.st, chat: saved.chat || [], chatSeq: (saved.chat || []).reduce((a, m) => Math.max(a, m.id), 0), conns: new Map(), deadline: Infinity, phaseId: -1, ver: 1, sentVer: -1, matchId: saved.matchId };
    S.mode = 'host';
    hostOpenPeer();
  }
  function hostOpenPeer() {
    show(h('h1', { text: '正在创建房间…' }), h('div', { class: 'dim', text: '需要联网。' }), h('button', { text: '取消', onclick: () => hostClose(!!H.st) }));
    if (typeof Peer === 'undefined') { toast('联机组件加载失败，请检查网络'); return home(); }
    const peer = new Peer(PEER_PREFIX + H.code.toLowerCase(), { debug: 0 });
    H.peer = peer;
    const mine = () => !!H && H.peer === peer; // 房间已经关掉：迟到的联机事件不理
    peer.on('open', () => { if (!mine()) return; keepAwake(); hostSave(); H.st ? hostBroadcast(true) : hostLobby(); });
    peer.on('error', e => {
      if (!mine()) return;
      if (e.type === 'unavailable-id' && !H.st) { peer.destroy(); H.code = rid(4); hostOpenPeer(); return; }
      if (e.type === 'peer-unavailable') return;
      toast('联机出错：' + e.type);
    });
    peer.on('disconnected', () => { setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (x) { /* 忽略 */ } }, 2000); });
    peer.on('connection', conn => {
      conn.on('data', d => { if (mine()) hostOnData(conn, d); });
      conn.on('close', () => { if (!mine()) return; H.seats.forEach(x => { if (x.conn === conn) x.conn = null; }); H.ver++; hostRefresh(); });
    });
    clearInterval(H.loop); H.loop = setInterval(hostTick, 300);
  }
  function hostSave() {
    if (!H || H.solo) return;
    LS.set('nmc_hostroom', { code: H.code, gameId: H.g.id, seats: H.seats.map(x => ({ name: x.name, ava: x.ava, token: x.token, bot: x.bot || null })), opts: H.opts, st: H.st && !H.st.over ? H.st : null, chat: H.st && !H.st.over ? (H.chat || []).slice(-3000) : [], matchId: H.matchId, savedAt: Date.now() });
  }
  function hostOnData(conn, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      const name = String(d.name || '').slice(0, 10) || '玩家';
      let token = String(d.token || '').slice(0, 40);
      const ava = AVAS.includes(d.ava) ? d.ava : AVAS[0];
      let s = H.seats.findIndex(x => x.token === token);
      // 同一个浏览器另开一页加入自己开的房间时，token 和房主一样：不能让它接管房主的座位（否则两边操作同一个座位），当成另一位玩家
      if (s === 0) { token = 'dup:' + token; s = H.seats.findIndex(x => x.token === token); }
      if (s < 0) {
        if (H.st || H.seats.length >= H.g.max) { conn.send({ t: 'full', msg: H.st ? '对局已开始，无法加入' : '房间已满' }); return; }
        H.seats.push({ name, ava, token, conn }); s = H.seats.length - 1;
      } else { if (H.seats[s].conn && H.seats[s].conn !== conn) try { H.seats[s].conn.close(); } catch (e) { /* 旧连接 */ } H.seats[s].conn = conn; if (H.seats[s].bot && H.seats[s].bot.away) { H.seats[s].bot = null; if (H.minds) H.minds[s] = null; tellAll(s, '回来了，从机器人手里接回座位'); } if (!H.st) { H.seats[s].name = name; H.seats[s].ava = ava; } }
      if (H.chatSent) H.chatSent[s] = 0; // 重新连上：把整局聊天记录重发一遍
      H.ver++; hostSave(); hostRefresh(true);
      return;
    }
    if (d.t === 'act') {
      const s = H.seats.findIndex(x => x.conn === conn);
      if (s < 0 || !H.st) return;
      const key = JSON.stringify(d.ids), la = (H.lastAct = H.lastAct || {})[s];
      if (la && la.key === key && Date.now() - la.t < 800) return; // 连点防抖：同一人0.8秒内的相同操作只算一次
      H.lastAct[s] = { key, t: Date.now() };
      hostDoAct(s, d.ids);
      return;
    }
    if (d.t === 'ink') { // 画画游戏的实时笔画 / 草稿：不推进流程，不重发整个画面
      const s = H.seats.findIndex(x => x.conn === conn);
      if (s > 0 && H.st) hostInk(s, d.op);
      return;
    }
    if (d.t === 'chat') {
      const s = H.seats.findIndex(x => x.conn === conn);
      if (s < 0 || !H.st) return;
      const lc = (H.lastChat = H.lastChat || {});
      if (lc[s] && Date.now() - lc[s] < 400) return;
      lc[s] = Date.now();
      chatPost(s, d.text, d.to, NMC.bots.cleanAct(d.act));
      return;
    }
    if (d.t === 'learn') { // 第一次玩的人在房间里听讲解：房主看得到，可以等他一下
      const x = H.seats.find(y => y.conn === conn);
      if (x && !H.st) { x.learn = !!d.on; hostLobby(); }
      return;
    }
    if (d.t === 'leave') {
      const s = H.seats.findIndex(x => x.conn === conn);
      if (s > 0 && !H.st) { H.seats.splice(s, 1); H.ver++; hostRefresh(true); }
      else if (s > 0) seatAway(s, '退出了');
    }
  }
  // 有人中途走了：座位交给机器人，牌局不会卡住。座位还记着他的 token，他再进房间就接回去
  const AWAY_MS = 60000; // 断线（关网页、没网）多久算走了
  function tellAll(s, what) {
    const msg = (s + 1) + '号 ' + H.seats[s].name + ' ' + what; toast(msg);
    H.seats.forEach((x, i) => { if (i !== s && x.conn && x.conn.open) try { x.conn.send({ t: 'err', msg }); } catch (e) { /* 忽略 */ } });
  }
  function seatAway(s, why) {
    const x = H.seats[s];
    x.conn = null; x.goneAt = 0; x.bot = { p: NMC.rng.pick(NMC.bots.KEYS), away: true };
    if (H.minds) H.minds[s] = null;
    tellAll(s, why + '，机器人接着玩'); H.ver++; hostRefresh();
  }
  function hostAway() {
    if (H.solo) return;
    H.seats.forEach((x, s) => {
      if (s === 0 || x.bot || (x.conn && x.conn.open)) { x.goneAt = 0; return; }
      if (!x.goneAt) x.goneAt = Date.now(); else if (Date.now() - x.goneAt > AWAY_MS) seatAway(s, '断线太久');
    });
  }
  function hostDoAct(s, ids) {
    if (!H || !H.st) return;
    const err = NMC.doAct(H.g, H.st, s, Array.isArray(ids) ? ids.map(String) : [String(ids)]);
    if (err) { if (s === 0 || (H.solo && s === H.me)) toast(err); else { const c = H.seats[s].conn; if (c) c.send({ t: 'err', msg: err }); } }
    H.ver++;
    if (!H.st.over && NMC.shouldEnd(H.g, H.st)) H.g.endPhase(H.st);
    hostRefresh();
  }
  function hostInk(s, op) {
    if (!H || !H.st || H.st.over || !H.g.ink) return false;
    const out = H.g.ink(H.st, s, op);
    if (!out) return false;
    H.seats.forEach((x, i) => { if (i > 0 && i !== s && x.conn && x.conn.open) try { x.conn.send({ t: 'ink', op: out, pid: H.st.phaseId }); } catch (e) { /* 等下次整包 */ } });
    if (s !== (H.solo ? H.me : 0)) NMC.drawui.onInk(H.st.ink);
    return true;
  }
  // 有的阶段要在房主手机上算一会儿（提笔忘字的自动判字）：每个阶段只算一次，算不出来就交 null 给引擎兜底
  function hostJob() {
    const g = H.g, st = H.st, id = st.phaseId, me = H;
    if (g.prep && !H.prep) { H.prep = true; g.prep(); }
    const run = !st.over && g.job && g.job(st);
    if (!run || (H.jobAt && H.jobAt.st === st && H.jobAt.id === id)) return;
    H.jobAt = { st, id };
    run().catch(e => { console.warn('自动判字失败', e); return null; }).then(r => { if (H === me && H.st === st && st.phaseId === id) { g.jobDone(st, r); H.ver++; hostRefresh(); } });
  }
  function hostTick() {
    if (!H || !H.st || H.st.over) return;
    if (H.phaseId !== H.st.phaseId) { H.phaseId = H.st.phaseId; H.deadline = H.st.phase.seconds ? Date.now() + H.st.phase.seconds * 1000 + lead(H.phaseId === 1) : Infinity; H.ver++; }
    if (Date.now() >= H.deadline || NMC.shouldEnd(H.g, H.st)) { H.g.endPhase(H.st); H.ver++; }
    hostJob(); hostAway();
    if ((H.solo || H.seats.some(x => x.bot)) && !(NMC.intro && NMC.intro.on)) runBots(); // 演出时机器人先等着
    if (H.ver !== H.sentVer) hostRefresh();
  }
  function hostRefresh(lobbyChanged) {
    if (!H) return;
    if (!H.st) { hostLobby(); return; }
    if (H.phaseId !== H.st.phaseId) { H.phaseId = H.st.phaseId; H.deadline = H.st.phase.seconds ? Date.now() + H.st.phase.seconds * 1000 + lead(H.phaseId === 1) : Infinity; }
    hostBroadcast(lobbyChanged);
  }
  // 聊天记录整局保留：本机直接给全部；发给别的手机只发对方还没收到的（重连时重发全部）
  function chatFor(s, remote) {
    const vis = (H.chat || []).filter(m => m.to === null || m.to === s || m.s === s);
    H.chatSent = H.chatSent || {};
    const since = remote ? (H.chatSent[s] || 0) : 0;
    const out = vis.filter(m => m.id > since).map(m => ({ id: m.id, s: m.s, to: m.to, text: m.text, t: m.t }));
    if (remote && H.chat && H.chat.length) H.chatSent[s] = H.chat[H.chat.length - 1].id;
    return out;
  }
  function packFor(s, remote) {
    const st = H.st, ph = st.phase, act = H.g.activeSeats(st);
    return {
      t: 'view', you: s, avatars: H.seats.map(x => x.ava), online: H.seats.map((x, i) => i === 0 || !!H.solo || !!x.bot || !!(x.conn && x.conn.open)), isHost: s === 0,
      chat: chatFor(s, remote), chatAll: !remote || !(H.chatSent && H.chatSent[s]), talk: !!(NMC.bots && NMC.bots.isTalk(H.g, st)), bots: H.seats.map((x, i) => i).filter(i => (H.solo ? i !== s || H.auto : !!H.seats[i].bot)), gameId: H.g.id, names: H.seats.map(x => x.name), over: st.over, result: st.result, matchId: H.matchId,
      view: H.g.view(st, s), board: H.g.board(st), log: st.log.slice(-60), logTotal: st.log.length,
      phase: { label: ph.label, kind: ph.kind, endEarly: ph.endEarly, hideTimer: !!ph.hideTimer, phaseId: st.phaseId, earlyCount: act.filter(x => ph.early[x]).length, activeCount: act.length, earlyMine: !!ph.early[s], canEarly: act.includes(s) },
      remain: H.deadline === Infinity ? null : Math.max(0, H.deadline - Date.now()),
    };
  }
  function hostBroadcast() {
    H.sentVer = H.ver;
    if (H.st.over && !H.solo) recordMatch(H.g.id, H.seats.map(x => x.name), H.st.result, H.matchId);
    hostSave();
    H.seats.forEach((x, s) => { if (s > 0 && x.conn && x.conn.open) try { x.conn.send(packFor(s, true)); } catch (e) { /* 发送失败等重连 */ } });
    renderPack(packFor(H.solo ? H.me : 0), true);
    if (H.solo) soloPill();
  }
  function hostLobby() {
    const g = H.g;
    H.seats = H.seats.filter(x => !x.bot); // 等人时只有真人；机器人是开局那一下才补进来的
    // 要等几个人：首页选的人数；来的真人更多就按实际人数（最多到这款游戏的上限）
    const here = H.seats.length, planned = Math.min(g.max, Math.max(here, g.min, H.opts.want || 0)), lack = planned - here;
    S.curN = planned;
    H.seats.forEach((x, s) => { if (s > 0 && x.conn && x.conn.open) x.conn.send({ t: 'lobby', you: s, code: H.code, gameId: g.id, names: H.seats.map(y => y.name), avatars: H.seats.map(y => y.ava), goal: g.GOAL ? (H.opts.goal || g.GOAL(planned)) : null, want: planned }); });
    const link = location.origin + location.pathname + '?room=' + H.code;
    const fillBots = () => { while (H.seats.length < planned) hostAddBot(); hostStartGame(); };
    fitShow({ top: [h('h1', { text: roomTitle(g, planned), style: 'margin:8px 0 2px' })], mid: [
      h('div', { class: 'card', style: 'text-align:center' }, h('div', { class: 'dim', text: '房间码' }), h('div', { class: 'big', text: H.code }),
        h('div', { class: 'row', style: 'justify-content:center' },
          h('button', { text: '复制链接', onclick: async () => { try { await navigator.clipboard.writeText(link); toast('已复制'); } catch (e) { toast('复制失败，请手动复制'); } } }),
          navigator.share ? h('button', { text: '分享', onclick: () => navigator.share({ title: '来玩' + g.name, url: link }).catch(() => {}) }) : null)),
      h('div', { class: 'card' }, h('h3', { text: '座位（' + here + '/' + planned + '）' }),
        h('div', { class: 'dim', text: lack ? '还差 ' + lack + ' 人，把房间码或链接发给朋友。' : here > (H.opts.want || 0) ? '来了 ' + here + ' 人，就按 ' + here + ' 人开局。' : '人到齐了，可以开始。' }), g.variant && g.variant(planned) ? h('div', { class: 'hint', text: g.variant(planned) }) : null,
        h('div', { class: planned > 4 ? 'seats' : '' }, H.seats.map((x, s) => h('div', { class: 'seat' }, h('span', { text: (x.ava || '') + ' ' + (s + 1) + '号 ' + x.name + (s === 0 ? '（房主）' : '') }),
          h('span', { class: 'dim', text: s === 0 || (x.conn && x.conn.open) ? ' 在线' : ' 离线' }))), Array.from({ length: lack }, (_, i) => h('div', { class: 'seat wait' }, h('span', { text: (here + i + 1) + '号 等人加入…' }))))),
      lack ? h('div', { class: 'card' }, h('div', { class: 'dim', text: '人来不齐？不用干等：' }), h('div', { class: 'row', style: 'margin-top:8px' },
        h('button', { text: '🤖 补 ' + lack + ' 个机器人开始', onclick: fillBots }),
        here >= g.min ? h('button', { text: '就我们 ' + here + ' 人开始', onclick: hostStartGame }) : null)) : null,
      g.GOAL ? h('div', { class: 'card' }, h('h3', { text: '好感印记目标（先到先赢整场）' }), h('div', { class: 'row' },
        [0, 3, 4, 5, 6, 7].map(k => h('button', { class: (H.opts.goal || 0) === k ? 'sel' : null, text: k ? k + '枚' : '默认（2人6/3人5/4人4）', onclick: () => { H.opts.goal = k || null; hostSave(); hostLobby(); } }))),
        h('div', { class: 'dim', text: planned + '人局，目标 ' + (H.opts.goal || g.GOAL(planned)) + ' 枚。' })) : null,
      h('div', { class: 'card dim', text: '开房的这台手机负责发牌和结算，对局中请不要锁屏或切到别的应用。大家最好连同一个Wi-Fi。' })], dock: [
      h('div', { class: 'row', style: 'margin:8px 0' },
        h('button', { class: 'pri', text: lack ? '等 ' + lack + ' 人加入…' : '开始游戏（' + here + '人）', disabled: !!lack, onclick: hostStartGame }),
        h('button', { text: '规则', onclick: () => rulesOverlay(g.id) }),
        h('button', { text: '解散房间', onclick: hostClose }))] });
    document.querySelectorAll('.seat').forEach((el, s) => { if (H.seats[s] && H.seats[s].learn) el.firstChild.append(' 📖 在听讲解'); });
    NMC.howto.game(g.id, showId(g.id, planned), quitLesson, () => {});
  }
  function hostStartGame() {
    const names = H.seats.map(x => x.name);
    H.st = H.g.setup(names, { usedWords: LS.get('nmc_used', []), goal: H.opts && H.opts.goal });
    H.matchId = rid(10); H.phaseId = -1; H.ver++;
    H.chat = []; H.chatSeq = 0; H.minds = []; H.bw = null;
    NMC.howto.live(); keepAwake(); hostRefresh(); showtime(H.g.id, names.length);
  }
  function hostClose(keep) { // keep === true：只是取消恢复，存着的房间留着
    H.seats.forEach(x => { if (x.conn) try { x.conn.send({ t: 'full', msg: '房主已解散房间' }); } catch (e) { /* 忽略 */ } });
    clearInterval(H.loop); closePeer(H.peer);
    clearGame();
    if (keep !== true) LS.set('nmc_hostroom', null);
    H = null; S.mode = null; home();
  }

  // ---------- 单人测试：一台手机开房，其他座位由机器人自动出手 ----------
  // 不联网、不记战绩。机器人只看自己座位的 view（和真人看到的一样），在合法选项里随机挑，所以不会偷看别人的牌。
  const BOT_NAMES = ['小北', '阿南', '西西', '东东', '老周', '小林', '阿杰', '米粒', '豆豆', '七七', '团子', '阿布'];
  const BOT_SPEEDS = [[500, '快'], [1200, '中'], [2500, '慢']];
  const soloSpeed = () => LS.get('nmc_botms', 1200);
  function soloSetup(gameId, count) {
    const g = NMC.games[gameId];
    const n = Math.min(g.max, Math.max(g.min, count));
    fitShow({ top: [h('h1', { text: roomTitle(g, n) + ' · 单人测试' })], mid: [
      h('div', { class: 'card dim', text: '你坐1号，其他座位由机器人补满。每个机器人有一种随机的隐藏性格，影响它怎么出手、怎么说话；它们只看自己座位能看到的信息，不会偷看。自由阶段和讨论时可以点右侧 💬 跟它们公聊或私聊。不联网，不记战绩。点右侧的 🤖 可以切换座位替别人操作、调速度或退出。' }),
      g.variant && g.variant(n) ? h('div', { class: 'card hint', text: g.variant(n) }) : null,
      g.GOAL ? h('div', { class: 'card dim', text: '好感印记目标：' + g.GOAL(n) + ' 枚。' }) : null], dock: [
      h('div', { class: 'row', style: 'margin:8px 0' }, h('button', { class: 'pri', text: '开始（1个你 + ' + (n - 1) + '个机器人）', onclick: () => soloBegin(gameId, n) }), h('button', { text: '返回', onclick: home }))] });
    NMC.howto.game(gameId);
  }
  function soloBegin(gameId, n) { NMC.howto.before(gameId, showId(gameId, n), quitLesson, t => { taught = t; soloDeal(gameId, n); }); }
  function soloDeal(gameId, n) {
    const g = NMC.games[gameId];
    const ps = NMC.bots.assign(n - 1);
    const bots = NMC.rng.shuffle(BOT_NAMES).slice(0, n - 1).map((name, i) => ({ name, ava: AVAS[(AVAS.indexOf(myAva()) + 1 + i) % AVAS.length], token: 'bot' + i, conn: null, bot: { p: ps[i] } }));
    H = { solo: true, me: 0, g, opts: {}, code: 'TEST', seats: [{ name: myName(), ava: myAva(), token: myToken, conn: null }].concat(bots), st: null, conns: new Map(), deadline: Infinity, phaseId: -1, ver: 0, sentVer: -1, matchId: null, bot: { key: '', since: 0, fails: {} } };
    S.mode = 'host';
    clearInterval(H.loop); H.loop = setInterval(hostTick, 300);
    hostStartGame();
  }
  function hostAddBot() {
    if (H.seats.length >= H.g.max) return;
    const used = new Set(H.seats.map(x => x.name)), usedA = new Set(H.seats.map(x => x.ava));
    const name = NMC.rng.shuffle(BOT_NAMES).find(x => !used.has(x)) || ('机器人' + H.seats.length);
    const ava = NMC.rng.shuffle(AVAS).find(x => !usedA.has(x)) || AVAS[0];
    H.seats.push({ name, ava, token: 'bot' + rid(8), conn: null, bot: { p: NMC.rng.pick(NMC.bots.KEYS) } });
    H.ver++; hostSave();
  }
  // 哪些座位由机器人操作：单人测试里除了你正在操作的座位都是；联机房间里是“机器人”座位
  function botMind(s) {
    if (!H || !H.st) return null;
    const seat = H.seats[s];
    if (H.solo) { if (s === H.me && !H.auto) return null; } else if (!seat || !seat.bot) return null;
    H.minds = H.minds || [];
    return H.minds[s] || (H.minds[s] = NMC.bots.newMind(seat && seat.bot ? seat.bot.p : null));
  }
  function chatPost(s, text, to, meta) {
    if (!H || (H.st && H.g.noChat && H.g.noChat(H.st))) return;
    text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!text) return;
    to = Number.isInteger(to) && to >= 0 && to < H.seats.length && to !== s ? to : null;
    H.chat = H.chat || []; H.chatSeq = (H.chatSeq || 0) + 1;
    H.chat.push({ id: H.chatSeq, s, to, text, t: Date.now(), meta: meta || null });
    if (H.chat.length > 5000) H.chat.shift();
    H.ver++;
  }
  function runBots() {
    const st = H.st, g = H.g;
    if (!st || st.over) return;
    const W = H.bw || (H.bw = {});
    Object.assign(W, { g, st, now: Date.now(), pace: soloSpeed(), ver: H.ver, chat: H.chat || (H.chat = []), mind: botMind,
      say: (s, text, to, meta) => chatPost(s, text, to, meta),
      ink: (s, op) => hostInk(s, op),
      act: (s, ids) => { const e = NMC.doAct(g, st, s, ids); if (!e) { H.ver++; if (!st.over && NMC.shouldEnd(g, st)) g.endPhase(st); } return e; },
      warn: (s, err, ids) => console.warn('机器人' + (s + 1) + '号操作被拒：', err, ids) });
    if (NMC.bots.step(W)) H.ver++;
  }
  function soloPill() {
    let b = document.querySelector('.solopill');
    if (!b) {
      b = h('button', { class: 'solopill', style: 'position:fixed;right:0;top:42%;z-index:60;padding:5px 6px;border-radius:10px 0 0 10px;font-size:12px;line-height:1.2;opacity:.8;min-height:0;white-space:nowrap', onclick: soloMenu });
      document.body.appendChild(b);
    }
    b.textContent = '🤖 ' + (H.me + 1) + '号' + (H.auto ? ' 托管中' : '');
  }
  function soloMenu() {
    if (!H || !H.solo) return;
    document.querySelectorAll('.overlay').forEach(e => e.remove());
    const close = () => ov.remove();
    const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov) close(); } }, h('div', { class: 'ovin' },
      h('h2', { text: '🤖 单人测试' }),
      h('div', { class: 'card' }, h('h3', { text: '你在操作哪个座位' }), h('div', { class: 'dim', text: '切过去就看到他的私密信息并替他出手，原来的座位交给机器人。' }),
        h('div', { class: H.seats.length > 4 ? 'seats' : '' }, H.seats.map((x, s) => h('button', { class: s === H.me ? 'sel' : null, style: 'margin:3px', text: (s + 1) + '号 ' + x.name + (s === 0 ? '（你）' : ''), onclick: () => { H.me = s; S.ui.privOpen = false; H.ver++; close(); hostRefresh(); } })))),
      h('div', { class: 'card' }, h('h3', { text: '托管' }), h('div', { class: 'dim', text: '打开后你的座位也由机器人出手，可以看一整局自动打完。' }),
        h('button', { class: H.auto ? 'sel' : null, text: H.auto ? '托管中（点一下关闭）' : '把我的座位也交给机器人', onclick: () => { H.auto = !H.auto; H.ver++; soloPill(); soloMenu(); } })),
      h('div', { class: 'card' }, h('h3', { text: '机器人速度' }), h('div', { class: 'row' }, BOT_SPEEDS.map(([ms, t]) => h('button', { class: soloSpeed() === ms ? 'sel' : null, text: t, onclick: () => { LS.set('nmc_botms', ms); soloMenu(); } })))),
      h('div', { class: 'row' }, h('button', { class: 'pri', text: '继续', onclick: close }), h('button', { text: '重开一局', onclick: () => { close(); hostStartGame(); } }), h('button', { text: '退出测试', onclick: () => { close(); hostClose(); } }))));
    document.body.appendChild(ov);
  }

  // ---------- 加入者 ----------
  let C = null;
  function clientJoin(code) {
    if (typeof Peer === 'undefined') return toast('联机组件加载失败，请检查网络');
    if (C && C.peer) try { C.peer.destroy(); } catch (e) { /* 忽略 */ }
    C = { code, peer: new Peer({ debug: 0 }), conn: null, last: null, alive: true };
    LS.set('nmc_lastroom', { code, t: Date.now() });
    if (location.search) history.replaceState(null, '', location.pathname); // 网址里还留着房间码的话，退出回到首页又会自动加入
    S.mode = 'client';
    show(h('h1', { text: '正在加入 ' + code + '…' }), h('button', { text: '取消', onclick: clientLeave }));
    const me = C; // 退出后迟到的联机事件不理
    C.peer.on('open', () => { if (C === me) clientConnect(); });
    C.peer.on('error', e => { if (C !== me) return; if (e.type === 'peer-unavailable') { show(h('h1', { text: '找不到房间 ' + code }), h('div', { class: 'dim', text: '请确认房间码，或让房主保持网页打开。' }), h('div', { class: 'row' }, h('button', { class: 'pri', text: '重试', onclick: () => clientJoin(code) }), h('button', { text: '返回', onclick: clientLeave }))); } else toast('联机出错：' + e.type); });
  }
  function clientConnect() {
    if (!C || !C.alive) return;
    const conn = C.peer.connect(PEER_PREFIX + C.code.toLowerCase(), { reliable: true });
    C.conn = conn;
    conn.on('open', () => { conn.send({ t: 'hello', token: myToken, name: myName(), ava: myAva() }); keepAwake(); });
    conn.on('data', d => { if (C && C.conn === conn) clientOnData(d); });
    conn.on('close', () => {
      if (!C || !C.alive || C.conn !== conn) return;
      toast('与房主断开，正在重连…');
      setTimeout(clientConnect, 3000);
    });
  }
  function clientOnData(d) {
    if (!d || typeof d !== 'object') return;
    if (!C || !C.alive) return;
    if (d.t === 'full') { C.alive = false; LS.set('nmc_lastroom', null); clearGame(); show(h('h1', { text: d.msg }), h('button', { text: '返回首页', onclick: clientLeave })); return; }
    if (d.t === 'err') { toast(d.msg); return; }
    if (d.t === 'lobby') {
      const g = NMC.games[d.gameId]; S.curN = d.want || d.names.length;
      fitShow({ top: [h('h1', { text: roomTitle(g, S.curN), style: 'margin:8px 0 2px' })], mid: [h('div', { class: 'card' }, h('div', { text: '已加入房间 ' + d.code + '，你是 ' + (d.you + 1) + '号。' + (d.want > d.names.length ? '还差 ' + (d.want - d.names.length) + ' 人。' : '') + '等待房主开始。' })),
        h('div', { class: 'card' }, h('div', { class: d.names.length > 4 ? 'seats' : '' }, d.names.map((n, i) => h('div', { class: 'seat' }, h('span', { text: ((d.avatars && d.avatars[i]) || '') + ' ' + (i + 1) + '号 ' + n + (i === d.you ? '（你）' : '') })))), d.goal ? h('div', { class: 'dim', text: '好感印记目标：' + d.goal + ' 枚' }) : null),
        h('div', { class: 'card dim', text: '还没玩过？点下面的“规则”看图文说明，房主开始后会自动进入对局。' })], dock: [
        h('div', { class: 'row', style: 'margin:8px 0' }, h('button', { class: 'pri', text: '看规则', onclick: () => rulesOverlay(g.id) }),
        h('button', { text: '离开房间', onclick: clientLeave }))] });
      NMC.howto.game(g.id, showId(g.id, S.curN), quitLesson, on => { if (C && C.conn && C.conn.open) C.conn.send({ t: 'learn', on }); });
      return;
    }
    if (d.t === 'view') {
      const fresh = d.matchId !== C.match && d.phase.phaseId === 1 && !d.over; C.match = d.matchId; // 中途进来、掉线回来不演
      C.last = d; renderPack(d, false); NMC.howto.live(); if (fresh) showtime(d.gameId, d.names.length); return;
    }
    if (d.t === 'ink') { // 画家的新笔画：接到手里这份画上（顺序有保证；换了阶段的旧笔画不要）
      const lx = C.last && C.last.view && C.last.view.lx;
      if (lx && lx.ink && lx.pid === d.pid && NMC.Ink.apply(lx.ink, d.op)) NMC.drawui.onInk(lx.ink);
    }
  }
  function clientLeave() { clearGame(); LS.set('nmc_lastroom', null); if (C) { if (C.alive && C.conn && C.conn.open) try { C.conn.send({ t: 'leave' }); } catch (e) { /* 忽略 */ } C.alive = false; closePeer(C.peer); } C = null; S.mode = null; home(); }

  // ---------- 聊天框（自由阶段/讨论时跟真人、机器人公聊或私聊，可以翻看整局记录） ----------
  function chatHide() { document.querySelectorAll('.chatbtn,.chatpanel,.chatbub').forEach(e => e.remove()); if (S.chat) S.chat.open = false; }
  function chatName(d, s) { const b = d.board && d.board[s]; return b && b.name ? b.name : (s + 1) + '号 ' + (d.names[s] || ''); }
  // 跟机器人说话用选项：意图和参数都是确定的，机器人一定理解对
  function chatOpts(d) {
    const v = d.view || {}, n = d.names.length, me = d.you;
    const seatCh = () => d.names.map((_, s) => s).filter(s => s !== me).map(s => [s, chatName(d, s)]);
    if (d.gameId === 'lockdown') {
      const G = NMC.games.lockdown, M = NMC.lockMap, IN = k => G.IT[k][0] + G.IT[k][1];
      const my = v.lx && v.lx.my;
      const mine = my && my.items ? [...new Set(my.items)] : [];
      const kinds = ['water', 'food', 'pill', 'adren', 'wine', 'gold', 'knife', 'pistol', 'shotgun', 'rope', 'mask', 'rocket', 'bag', 'recycler'];
      const rooms = M.ids.filter(r => r !== '102').map(r => [r, r + (M.ROOMS[r].name ? ' ' + M.ROOMS[r].name : '')]);
      return [
        { l: '🤝 结盟吧', a: 'ally', t: () => '我们结盟吧？' },
        { l: '❓ 你这轮去哪', a: 'where', t: () => '你这轮打算去哪？' },
        { l: '❓ 毒气投哪层', a: 'askvote', t: () => '毒气你投哪层？' },
        { l: '📍 我这轮去…', a: 'claim', p: [['room', '去哪个房间', rooms]], t: x => '我这轮去 ' + x.room + '。' },
        { l: '🚫 别去…', a: 'avoid', p: [['room', '叫对方别去哪', rooms]], t: x => '别去 ' + x.room + '。' },
        { l: '☠️ 毒气我投…', a: 'claimvote', p: [['floor', '投哪层', M.FLOORS.map(f => [f, f])]], t: x => '毒气我投 ' + x.floor + '。' },
        { l: '🔁 我拿…换你的…', a: 'trade', p: [['give', '你拿出什么', mine.map(k => [k, IN(k)])], ['want', '想要对方什么', kinds.map(k => [k, IN(k)])]], t: x => '我用' + IN(x.give) + '换你的' + IN(x.want) + '。', need: mine.length ? null : '你没有道具可以换' },
        { l: '🙏 送我…', a: 'trade', p: [['want', '想要对方什么', kinds.map(k => [k, IN(k)])]], t: x => '能给我' + IN(x.want) + '吗？' },
        { l: '😠 威胁', a: 'threat', t: () => '小心点，别撞到我手里。' },
      ];
    }
    if (d.gameId === 'forest') {
      const ids = ['SK', 'SQ', 'SJ', 'HK', 'HQ', 'HJ', 'CK', 'CQ', 'CJ', 'JO'].map(x => [x, x === 'JO' ? '狐狸' : { S: '水', H: '火', C: '木' }[x[0]] + { K: '象', Q: '虎', J: '鼠' }[x[1]]]);
      return [
        { l: '🤝 互不捕食', a: 'ally', t: () => '我们互不捕食吧？' },
        { l: '❓ 你是什么身份', a: 'ident', t: () => '你是什么身份？' },
        { l: '🩸 给我…血', a: 'blood', p: [['n', '要几血', [1, 2, 3, 4, 5].map(k => [k, k + '血'])]], t: x => '给我' + x.n + '血吧。' },
        { l: '🃏 给我…号捕食卡', a: 'card', p: [['n', '要哪张卡', [...Array(n).keys()].map(i => [i + 1, (i + 1) + '号卡'])]], t: x => '把' + x.n + '号捕食卡给我。', priv: true },
        { l: '🎭 我是…', a: 'claimid', p: [['id', '宣称自己是', ids]], t: x => '我是' + ids.find(y => y[0] === x.id)[1] + '。' },
        { l: '😠 我要吃你', a: 'threat', t: () => '我要吃你，等着。', priv: true },
      ];
    }
    if (d.gameId === 'land' && v.lx) { // 星城大亨：买地、卖地、换地、借钱、结盟
      const L = NMC.games.land, X = v.lx;
      const lot = i => L.lotName(i) + '（¥' + L.SQ[i].p + '）';
      const theirs = L.LOTS.filter(i => X.own[i] !== null && X.own[i] !== me && !X.out[X.own[i]] && L.tradable(X, i)).map(i => [String(i), (X.own[i] + 1) + '号的' + lot(i)]);
      const mine = L.LOTS.filter(i => X.own[i] === me && L.tradable(X, i)).map(i => [String(i), lot(i)]);
      const price = [50, 100, 150, 200, 250, 300, 400, 500, 700, 900].map(k => [k / 10, '¥' + k]);
      const nmL = i => L.lotName(+i);
      return [
        { l: '💰 买你的…', a: 'trade', p: [['want', '想买哪块地', theirs], ['n', '出价', price]], t: x => '我出¥' + x.n * 10 + '买' + nmL(x.want) + '，卖不卖？', need: theirs.length ? null : '别人还没有能卖的地' },
        { l: '🏷️ 卖你…', a: 'trade', p: [['give', '卖哪块', mine], ['n', '开价', price]], t: x => '我的' + nmL(x.give) + '卖¥' + x.n * 10 + '，要不要？', need: mine.length ? null : '你没有能卖的地' },
        { l: '🔁 我的…换你的…', a: 'trade', p: [['give', '拿出哪块', mine], ['want', '换哪块', theirs]], t: x => '我的' + nmL(x.give) + '换' + nmL(x.want) + '，换不换？', need: mine.length && theirs.length ? null : '没有能换的地' },
        { l: '🙏 借我…', a: 'trade', p: [['n', '借多少', [10, 20, 30, 50].map(k => [k, '¥' + k * 10])]], t: x => '能借我¥' + x.n * 10 + '吗？下回还你。' },
        { l: '❓ 你想要哪块地', a: 'where', t: () => '你想要哪块地？' },
        { l: '🤝 结盟', a: 'ally', t: () => '我们结盟吧，互相别坑。' },
        { l: '😠 威胁', a: 'threat', t: () => '再坑我，我抽到举报卡第一个举报你。' },
      ];
    }
    if (['wolf', 'dual', 'onenight'].includes(d.gameId)) return [
      { l: '🙋 我是好人', a: 'good', t: () => '我是好人。' },
      { l: '👉 我怀疑…', a: 'suspect', p: [['t', '怀疑谁', seatCh()]], t: x => '我怀疑' + (x.t + 1) + '号，今天投他。' },
      { l: '❓ 你投谁', a: 'askvote', t: () => '你投谁？' },
      { l: '❓ 你是好人吗', a: 'ident', t: () => '你是好人吗？' },
    ];
    if (d.gameId === 'ghost') return [
      { l: '👻 我怀疑…', a: 'suspect', p: [['t', '怀疑谁', seatCh()]], t: x => '我怀疑' + (x.t + 1) + '号是鬼。' },
      { l: '❓ 你投谁', a: 'askvote', t: () => '你投谁？' },
      { l: '❓ 你是鬼吗', a: 'ident', t: () => '你是鬼吗？' },
      { l: '🙋 我不是鬼', a: 'good', t: () => '我不是鬼。' },
    ];
    return [{ l: '👋 打招呼', a: 'greet', t: () => '你好！' }];
  }
  function chatPick(o) { // 选项：逐个选参数，选完就发
    const CS = S.chat;
    CS.pick = { o, x: {}, i: 0 };
    if (!o.p || !o.p.length) return chatSendOpt();
    chatRender(true);
  }
  function chatSendOpt() {
    const CS = S.chat, P = CS.pick; if (!P) return;
    const act = Object.assign({ a: P.o.a }, P.x);
    CS.send(P.o.t(P.x), CS.to, act);
    CS.pick = null; CS.stick = true; chatRender(true);
  }

  function chatSync(d, send) {
    const CS = S.chat || (S.chat = { seen: 0, bub: 0, open: false, to: null });
    if (d.over || !Array.isArray(d.chat)) { chatHide(); return; }
    // 新的一局：清空；否则把收到的消息并进整局记录（别的手机只收增量）
    if (CS.match !== d.matchId) { CS.match = d.matchId; CS.seen = 0; CS.bub = 0; CS.to = null; CS.all = []; CS.listKey = null; }
    if (d.chatAll) CS.all = d.chat.slice();
    else if (d.chat.length) { const have = new Set(CS.all.map(m => m.id)); d.chat.forEach(m => { if (!have.has(m.id)) CS.all.push(m); }); CS.all.sort((a, b) => a.id - b.id); }
    d = Object.assign({}, d, { chat: CS.all });
    const msgs = d.chat, last = msgs.length ? msgs[msgs.length - 1].id : 0;
    Object.assign(CS, { send, d, me: d.you });
    if (d.view && d.view.lx && d.view.lx.nochat) { CS.bub = last; chatHide(); return; } // 听写中：不能打字，免得用输入法查字
    if (CS.open) CS.seen = last;
    // 新消息冒泡（聊天框关着的时候）
    const fresh = msgs.filter(m => m.id > CS.bub && m.s !== d.you);
    if (fresh.length && !CS.open && CS.bub) chatBubble(d, fresh[fresh.length - 1], fresh.length);
    CS.bub = last;
    const unread = msgs.filter(m => m.id > CS.seen && m.s !== d.you).length;
    let b = document.querySelector('.chatbtn');
    if (!b) { b = h('button', { class: 'chatbtn', onclick: () => chatOpen() }); document.body.appendChild(b); }
    b.classList.toggle('talk', !!d.talk);
    b.replaceChildren(document.createTextNode('💬' + (d.talk ? ' 聊天' : '')), unread ? h('span', { class: 'cbadge', text: unread > 99 ? '99+' : String(unread) }) : '');
    if (CS.open) chatRender();
  }
  function chatBubble(d, m, n) {
    document.querySelectorAll('.chatbub').forEach(e => e.remove());
    const el = h('div', { class: 'chatbub', onclick: () => { el.remove(); chatOpen(m.to !== null ? m.s : null); } },
      h('b', { text: chatName(d, m.s) + (m.to !== null ? ' 🔒' : '') + '：' }), document.createTextNode(m.text + (n > 1 ? '（+' + (n - 1) + '条）' : '')));
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }
  function chatOpen(to) {
    const CS = S.chat; if (!CS || !CS.d) return;
    CS.open = true; if (to !== undefined) CS.to = to;
    document.querySelectorAll('.chatbub').forEach(e => e.remove());
    let p = document.querySelector('.chatpanel');
    if (!p) {
      const inp = h('input', { class: 'chatin', placeholder: '说点什么…（回车发送）', maxlength: 120 });
      const go = () => { const t = inp.value.trim(); if (!t) return; CS.send(t, CS.to); inp.value = ''; CS.stick = true; };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      p = h('div', { class: 'chatpanel' },
        h('div', { class: 'chathead' }, h('b', { text: '💬 聊天' }), h('span', { class: 'dim chatsub' }), h('button', { class: 'qbtn', text: '收起', onclick: () => { CS.open = false; p.remove(); chatSync(CS.d, CS.send); } })),
        h('div', { class: 'chatlist' }),
        h('div', { class: 'chatto' }),
        h('div', { class: 'chatpick' }),
        h('div', { class: 'chatquick' }),
        h('div', { class: 'chatrow' }, inp, h('button', { class: 'pri', text: '发送', onclick: go })));
      document.body.appendChild(p);
      CS.stick = true; CS.listKey = null; CS.qk = null; CS.toKey = null; // 新开的聊天框：整局记录全部重画

    }
    chatSync(CS.d, CS.send);
  }
  function chatRender(force) {
    const CS = S.chat, d = CS.d, p = document.querySelector('.chatpanel');
    if (force) { CS.qk = null; CS.toKey = null; }
    if (!p) return;
    const list = p.querySelector('.chatlist');
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 30;
    const hm = t => { const x = new Date(t); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
    const key = d.chat.length + '|' + (d.chat.length ? d.chat[d.chat.length - 1].id : 0);
    if (CS.listKey !== key) {
      CS.listKey = key;
      list.replaceChildren(...(d.chat.length ? d.chat.map(m => {
        const mine = m.s === d.you;
        const tag = m.to === null ? '' : mine ? ' → 私聊 ' + chatName(d, m.to) : ' 🔒 私聊你';
        return h('div', { class: 'cm' + (mine ? ' mine' : '') + (m.to !== null ? ' pm' : '') },
          h('div', { class: 'cmeta' }, h('span', { text: (d.avatars && d.avatars[m.s] ? d.avatars[m.s] + ' ' : '') + (mine ? '你' : chatName(d, m.s)) + tag }), h('span', { class: 'ct', text: hm(m.t) })),
          h('div', { class: 'ctext', text: m.text }));
      }) : [h('div', { class: 'dim', style: 'text-align:center;margin-top:20px', text: '还没有人说话。自由阶段可以在这里谈交易、结盟、套话。' })]));
      if (atBottom || CS.stick) { list.scrollTop = list.scrollHeight; CS.stick = false; }
    }
    p.querySelector('.chatsub').textContent = d.talk ? '自由交流中' : '现在不是讨论阶段，机器人可能不回';
    const others = d.names.map((_, s) => s).filter(s => s !== d.you);
    const toKey = others.join(',') + '|' + CS.to;
    if (CS.toKey !== toKey) {
      CS.toKey = toKey;
      p.querySelector('.chatto').replaceChildren(h('span', { class: 'dim', text: '发给：' }),
        h('button', { class: 'chip' + (CS.to === null ? ' sel' : ''), text: '所有人', onclick: () => { CS.to = null; CS.typeAnyway = false; CS.pick = null; chatRender(true); } }),
        ...others.map(s => h('button', { class: 'chip' + (CS.to === s ? ' sel' : ''), text: '🔒 ' + chatName(d, s), onclick: () => { CS.to = s; CS.typeAnyway = false; CS.pick = null; chatRender(true); } })));
    }
    // 对机器人说话：只出选项；全是机器人的公聊也只出选项；有真人时选项和打字都有
    const bots = d.bots || [];
    const toBot = CS.to !== null && bots.includes(CS.to);
    const allBot = CS.to === null && others.length > 0 && others.every(s => bots.includes(s));
    const optOnly = (toBot || allBot) && !CS.typeAnyway;
    p.querySelector('.chatrow').style.display = optOnly ? 'none' : '';
    const opts = bots.length ? chatOpts(d).filter(o => !(o.priv && CS.to === null)) : [];
    const P = CS.pick && opts.some(o => o.l === CS.pick.o.l && o.a === CS.pick.o.a) ? CS.pick : (CS.pick = null);
    const qk = d.gameId + '|' + opts.map(o => o.l + (o.need || '')).join() + '|' + optOnly + '|' + (P ? P.i + JSON.stringify(P.x) : '') + '|' + CS.to;
    if (CS.qk !== qk) {
      CS.qk = qk;
      const pk = p.querySelector('.chatpick');
      if (P) {
        const [key, title, ch] = P.o.p[P.i];
        pk.replaceChildren(h('div', { class: 'dim', style: 'font-size:12px;margin:4px 0', text: P.o.l + ' · ' + title + '：' }),
          h('div', { class: 'pickgrid' }, ch.length ? ch.map(([val, lab]) => h('button', { class: 'chip', text: lab, onclick: () => { P.x[key] = val; P.i++; if (P.i >= P.o.p.length) chatSendOpt(); else chatRender(true); } })) : [h('span', { class: 'dim', text: '没有可选的' })]),
          h('button', { class: 'chip', style: 'margin-top:4px', text: '↩ 取消', onclick: () => { CS.pick = null; chatRender(true); } }));
      } else pk.replaceChildren();
      p.querySelector('.chatquick').replaceChildren(...[...(P ? [] : opts.map(o => h('button', { class: 'chip opt', text: o.l, disabled: !!o.need, onclick: () => chatPick(o) }))),
        optOnly && !P ? h('button', { class: 'chip', text: '⌨️ 打字', onclick: () => { CS.typeAnyway = true; chatRender(true); } }) : null,
        !optOnly && CS.typeAnyway && (toBot || allBot) ? h('div', { class: 'dim', style: 'font-size:12px', text: '机器人只能大概看懂打字，选项最准。' }) : null].filter(Boolean));
    }
  }

  // 房主和加入者共用：根据数据包渲染
  function renderPack(d, isHost) {
    const send = isHost ? (ids => hostDoAct(H.solo ? H.me : 0, ids)) : (ids => C && C.conn && C.conn.send({ t: 'act', ids }));
    chatSync(d, isHost ? ((text, to, act) => chatPost(H.solo ? H.me : 0, text, to, NMC.bots.cleanAct(act))) : ((text, to, act) => C.conn && C.conn.send({ t: 'chat', text, to, act })));
    if (d.over) {
      if (NMC.sound) NMC.sound.hook(d); // 最后几步和谁赢了，也要念出来
      if (!isHost) recordMatch(d.gameId, d.names, d.result, d.matchId);
      return resultScreen(d.gameId, d.names, d.result, isHost
        ? [h('button', { class: 'pri', text: d.gameId === 'letter' ? '再赛一场（印记清零）' : '再来一局', onclick: hostStartGame }), h('button', { text: H.solo ? '退出测试' : '解散房间', onclick: hostClose })]
        : [h('div', { class: 'dim', text: '等待房主开始下一局…' }), h('button', { text: '离开', onclick: clientLeave })]);
    }
    const at = isHost ? H : C, rer = () => { if (at === (isHost ? H : C)) renderPack(isHost ? packFor(H.solo ? H.me : 0) : C.last, isHost); }; // 已经退出就不再画
    gameScreen({
      gameId: d.gameId, view: d.view, board: d.board, log: d.log, logTotal: d.logTotal, phase: d.phase, mySeat: d.you, names: d.names, avatars: d.avatars, online: d.online, isHost,
      deadline: d.remain === null || d.phase.hideTimer ? Infinity : Date.now() + d.remain,
      onAct: send, rerender: rer,
      matchId: d.matchId,
      onInk: isHost ? (op => hostInk(H.solo ? H.me : 0, op)) : (op => { if (C && C.conn && C.conn.open) C.conn.send({ t: 'ink', op }); }),
      onEarly: d.phase.canEarly ? () => send(['__early']) : null,
    });
  }

  // 所有可点元素的按下反馈：按下压扁、松手回弹拉长；同时在最上层画一个“残影”波纹，
  // 即使按钮在点击后立刻被新画面替换，动效也能完整播完。
  const TAPSEL = 'button:not(:disabled), .tarot, .pcard.tap, .lcard, .lseat.tgt, .lme.tgt';
  let pressed = null;
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest(TAPSEL);
    if (!el) return;
    pressed = el; el.classList.remove('springy'); el.classList.add('pressed');
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) { /* 不支持就算了 */ }
  }, { passive: true });
  const release = () => { if (!pressed) return; const el = pressed; pressed = null; el.classList.remove('pressed'); void el.offsetWidth; el.classList.add('springy'); setTimeout(() => el.classList.remove('springy'), 500); };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => document.addEventListener(k, release, { passive: true }));
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest(TAPSEL);
    if (!el) return;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const g = document.createElement('div'); g.className = 'tapghost';
    Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: cs.borderRadius });
    const rp = document.createElement('span'); rp.className = 'ripple';
    rp.style.left = ((e.clientX || r.left + r.width / 2) - r.left) + 'px'; rp.style.top = ((e.clientY || r.top + r.height / 2) - r.top) + 'px';
    g.appendChild(rp); document.body.appendChild(g); setTimeout(() => g.remove(), 560);
  }, true);
  NMC.ui = { exitBtn, h, rt, show, toast, cardEl, pileEl, cardPop, cardInfo, logOverlay, plain, S, LS, AVAS, rulesOverlay, tickTimer, longPress };
  window.addEventListener('beforeunload', e => { if (S.mode === 'host' || S.mode === 'local') { e.preventDefault(); e.returnValue = ''; } });
  home();
})();
