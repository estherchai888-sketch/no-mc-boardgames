// 团建画画游戏界面：你画我猜、提笔忘字、传画接龙、画里有鬼。
// 画板和输入框在同一阶段里一直保留（别人出手引起的刷新只更新旁边的文字），所以不会打断正在画的笔、正在打的字。
(function () {
  const NMC = window.NMC, U = NMC.ui, Ink = NMC.Ink;
  const { h, rt, show, S } = U;
  const COL = ['#1b1b22', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#6d4c41', '#f48fb1', '#90a4ae', '#ffffff'];
  const WID = [9, 20, 44, 80];
  const SEATC = ['#d32f2f', '#1976d2', '#388e3c', '#f57c00', '#7b1fa2', '#00838f', '#c2185b', '#5d4037', '#7c8b00', '#455a64']; // 画里有鬼：每人一种颜色

  const css = `
  .dx { height:100vh; height:var(--dxh,100dvh); display:flex; flex-direction:column; overflow:hidden; max-width:560px; margin:0 auto; color:#efe9dc; user-select:none; -webkit-user-select:none; }
  .dx .sbar { flex:none; display:flex; align-items:center; gap:6px; padding:6px 10px; border-bottom:1px solid rgba(255,255,255,.1); }
  .dx .sbar b { font-size:15px; white-space:nowrap; color:#ffd166; } .dx .sbar .sub { flex:1; min-width:0; font-size:12px; opacity:.8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .dx .qbtn { flex:none; padding:4px 8px; font-size:13px; border-radius:9px; min-height:0; }
  .dx .timer { font-size:16px; min-width:38px; text-align:right; } .dx .timer.hot { color:#ff6b6b; }
  .dx .who { flex:none; display:flex; gap:5px; overflow-x:auto; padding:5px 10px; scrollbar-width:none; } .dx .who::-webkit-scrollbar { display:none; }
  .dx .wp { flex:none; display:flex; align-items:center; gap:4px; padding:2px 8px; border-radius:12px; font-size:12px; background:rgba(255,255,255,.07); border:1.5px solid transparent; white-space:nowrap; }
  .dx .wp.cur { border-color:#ffd166; background:rgba(255,209,102,.16); } .dx .wp.ok { background:rgba(76,195,138,.28); } .dx .wp.off { opacity:.45; } .dx .wp i { font-style:normal; font-weight:800; color:#ffd166; } .dx .wp .dot { width:10px; height:10px; border-radius:50%; }
  .dx .ask { flex:none; text-align:center; padding:4px 52px 6px; font-size:15px; line-height:1.35; } .dx .ask .w { font-size:24px; font-weight:900; color:#ffd166; letter-spacing:2px; } .dx .ask .dim { font-size:12px; }
  .dx .slots { display:inline-flex; gap:5px; vertical-align:middle; margin:0 6px; } .dx .slots span { min-width:26px; height:30px; line-height:28px; border-bottom:3px solid #ffd166; font-size:20px; font-weight:900; text-align:center; }
  .dx .pstage { flex:1 1 0; min-height:90px; display:flex; align-items:center; justify-content:center; padding:0 10px; overflow:hidden; position:relative; }
  .dx .paper { position:relative; background:#fffdf6; border-radius:10px; box-shadow:0 4px 16px rgba(0,0,0,.5), inset 0 0 0 1px rgba(0,0,0,.12); overflow:hidden; } .dx .paper canvas { display:block; width:100%; height:100%; }
  .dx .paper.pen canvas { touch-action:none; cursor:crosshair; }
  .dx .mi::before { content:''; position:absolute; inset:0; pointer-events:none; border:3px solid #d9534f; border-radius:10px;
    background:linear-gradient(#e8a09d,#e8a09d) center/100% 1px no-repeat, linear-gradient(#e8a09d,#e8a09d) center/1px 100% no-repeat, linear-gradient(to top right, transparent calc(50% - .6px), #f0c4c2 50%, transparent calc(50% + .6px)), linear-gradient(to bottom right, transparent calc(50% - .6px), #f0c4c2 50%, transparent calc(50% + .6px)); }
  .dx .mi canvas { position:relative; }
  .dx .mi.sm::before { border-width:2px; }
  .dx .tools { flex:none; display:flex; align-items:center; justify-content:center; gap:5px; padding:6px 8px 2px; flex-wrap:wrap; }
  .dx .sw { width:25px; height:25px; border-radius:50%; padding:0; min-height:0; border:2px solid rgba(255,255,255,.35); } .dx .sw.on { outline:3px solid #ffd166; outline-offset:1px; }
  .dx .tb { padding:4px 9px; font-size:13px; min-height:30px; border-radius:9px; display:inline-flex; align-items:center; justify-content:center; } .dx .tb.on { outline:2px solid #ffd166; }
  .dx .tb .pt { display:block; border-radius:50%; background:#fff; }
  .dx .dock { flex:none; padding:6px 10px calc(8px + env(safe-area-inset-bottom)); display:flex; flex-direction:column; gap:6px; }
  .dx .rowx { display:flex; gap:8px; } .dx .rowx > button { flex:1; } .dx .rowx input { flex:1; min-width:0; font-size:17px; user-select:text; -webkit-user-select:text; } .dx .rowx .send { flex:none; }
  .dx .feed { height:92px; overflow-y:auto; font-size:14px; line-height:1.45; padding:4px 8px; border-radius:10px; background:rgba(0,0,0,.28); } .dx .feed .ok { color:#5fd38d; font-weight:700; } .dx .feed .near { color:#ffd166; }
  .dx .midx { flex:1 1 0; min-height:0; overflow-y:auto; padding:4px 10px; }
  .dx .pickw { display:flex; flex-direction:column; gap:10px; padding:10px 0; } .dx .pickw button { padding:14px; font-size:20px; font-weight:800; display:flex; justify-content:space-between; align-items:center; } .dx .pickw small { font-size:12px; font-weight:400; opacity:.75; }
  .dx .lnk { color:#ffd166; text-decoration:underline; padding:6px; cursor:pointer; } .dx .earn { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; } .dx .earn button { padding:16px 0; font-size:20px; font-weight:800; }
  .volov { display:flex; align-items:center; justify-content:center; padding:20px; } .volin { max-width:360px; width:100%; background:#232936; border:1.5px solid #ffd166; border-radius:18px; padding:20px; text-align:center; color:#efe9dc; } .volin .em { font-size:48px; } .volin h2 { margin:6px 0 10px; color:#ffd166; } .volin p { margin:0 0 10px; font-size:15px; line-height:1.55; } .volin button { width:100%; margin-top:8px; }
  .dx .waitx { text-align:center; padding:30px 10px; font-size:17px; } .dx .waitx .em { font-size:52px; display:block; margin-bottom:8px; }
  .dx .works { display:grid; grid-template-columns:repeat(auto-fill,minmax(96px,1fr)); gap:8px; } .dx .works.few { grid-template-columns:repeat(2,minmax(0,150px)); justify-content:center; }
  .dx .wk { position:relative; border-radius:12px; padding:5px; background:rgba(255,255,255,.06); border:2px solid transparent; text-align:center; font-size:12px; } .dx .wk.tap { cursor:pointer; } .dx .wk.x { border-color:#ff6b6b; background:rgba(229,99,107,.25); } .dx .wk.good { border-color:#4cc38a; }
  .dx .wk .paper { width:100%; aspect-ratio:1; margin-bottom:3px; } .dx .wk .typed { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:#1b1b22; font:400 64px/1 KaiTi,STKaiti,"Kaiti SC","楷体",serif; } .dx .works.few .typed { font-size:88px; } .dx .wk .none { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:#a59f8e; font-size:14px; }
  .dx .wk .mk { position:absolute; right:2px; top:2px; z-index:2; width:26px; height:26px; line-height:26px; border-radius:50%; font-weight:900; font-size:15px; background:#4cc38a; color:#fff; } .dx .wk .mk.b { background:#e5636b; }
  .dx .ansc { display:inline-block; font:700 46px/1.1 KaiTi,STKaiti,"Kaiti SC","楷体",serif; color:#ffd166; vertical-align:middle; margin:0 8px; }
  .dx .blk { display:flex; justify-content:center; gap:6px; margin:2px 0 4px; } .dx .blk span { width:38px; height:38px; line-height:36px; border:2px solid rgba(255,255,255,.25); border-radius:7px; font-size:22px; font-weight:900; } .dx .blk .on { border-color:#ffd166; color:#ffd166; background:rgba(255,209,102,.15); }
  .dx .hzb { width:104px; height:104px; border-radius:10px; background:#fffdf6; border:2px solid #d9534f; cursor:pointer; }
  /* 聊天和单人测试按钮挪到画纸上方，不挡着画 */
  body:has(.dx) .chatbtn { top:78px; padding:4px 7px; } body:has(.dx) .solopill { top:110px !important; }
  .dx .pg { margin:8px 0; padding:8px; border-radius:12px; background:rgba(255,255,255,.06); } .dx .pg .hd { display:flex; justify-content:space-between; align-items:center; font-size:13px; margin-bottom:4px; } .dx .pg .tx { font-size:26px; font-weight:900; text-align:center; padding:6px; color:#ffe9b0; } .dx .pg.hit .tx { color:#5fd38d; }
  .dx .pg .paper { width:min(100%,250px); aspect-ratio:1; margin:0 auto; } .dx .like { padding:3px 10px; min-height:0; font-size:14px; border-radius:14px; } .dx .like.on { background:#8a2f4d; border-color:#ff8fb1; }
  .dx .votes { display:grid; grid-template-columns:1fr 1fr; gap:6px; } .dx .votes button { padding:8px; font-size:14px; text-align:left; display:flex; align-items:center; gap:6px; } .dx .votes .dot { width:14px; height:14px; border-radius:50%; flex:none; }
  .dx .idc { margin:14px auto; max-width:320px; text-align:center; padding:26px 14px; border-radius:18px; background:#263a5e; border:2px solid #6aa8ff; } .dx .idc.gh { background:#4a1c26; border-color:#ff6b6b; } .dx .idc .em { font-size:50px; } .dx .idc .w { font-size:32px; font-weight:900; margin:6px 0; }
  `;
  document.head.appendChild(h('style', { text: css }));

  // 手机键盘弹出时，整个界面缩到键盘上方，画和输入框都看得见
  const vv = window.visualViewport;
  function fitVV() { if (vv) document.documentElement.style.setProperty('--dxh', Math.round(vv.height) + 'px'); if (document.querySelector('.dx')) window.scrollTo(0, 0); }
  if (vv) { vv.addEventListener('resize', fitVV); fitVV(); }

  // ---------- 画 ----------
  function paint(cv, ink) {
    const g = cv.getContext('2d'), k = cv.width / 1000;
    g.clearRect(0, 0, cv.width, cv.height); g.lineCap = g.lineJoin = 'round';
    ink.forEach(([c, w, pts]) => stroke(g, k, typeof c === 'string' ? c : COL[c], WID[w], Ink.dec(pts)));
  }
  function stroke(g, k, color, w, p) {
    g.strokeStyle = g.fillStyle = color; g.lineWidth = w * k;
    if (p.length === 1) { g.beginPath(); g.arc(p[0][0] * k, p[0][1] * k, w * k / 2, 0, 7); g.fill(); return; }
    g.beginPath(); g.moveTo(p[0][0] * k, p[0][1] * k);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0] * k, p[i][1] * k, (p[i][0] + p[i + 1][0]) / 2 * k, (p[i][1] + p[i + 1][1]) / 2 * k);
    const e = p[p.length - 1]; g.lineTo(e[0] * k, e[1] * k); g.stroke();
  }
  function paper(ink, px, cls) { const cv = h('canvas', { width: px, height: px }); paint(cv, ink); return h('div', { class: 'paper' + (cls ? ' ' + cls : '') }, cv); }

  // 画板。o: { ink 初始, tools 颜色粗细, single 只留最后一笔, mi 米字格, color, under 底图, onOp(op) 实时, onDraft(ink) 自动保存 }
  function makePad(o) {
    const P = { ink: (o.ink || []).map(s => s.slice()), col: 0, wid: o.wid === undefined ? 0 : o.wid, er: false, dead: false };
    const cv = h('canvas', { width: 800, height: 800 }), box = h('div', { class: 'paper pen' + (o.mi ? ' mi' : '') }, cv);
    const draw = () => paint(cv, (o.under || []).concat(o.color ? P.ink.map(s => [o.color, s[1], s[2]]) : P.ink));
    let cur = null, pend = '', last = null, tm = null, dt = null, raf = 0;
    const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
    const op = x => { if (o.onOp) o.onOp(x); };
    const flush = () => { clearTimeout(tm); tm = null; if (pend) { op(['a', pend]); pend = ''; } };
    const changed = () => { if (P.onChange) P.onChange(); if (o.onDraft) { clearTimeout(dt); dt = setTimeout(P.saveDraft, 700); } };
    P.saveDraft = () => { clearTimeout(dt); if (!P.dead && o.onDraft) o.onDraft(P.ink); };
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * 1000]; };
    const room = () => P.ink.reduce((a, s) => a + s[2].length, 0) < 23000 && P.ink.length < 480;
    cv.addEventListener('pointerdown', e => {
      if (P.dead || cur !== null || (e.pointerType === 'mouse' && e.button)) return;
      e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (!room()) return U.toast('这张画已经很满了，撤销几笔再画');
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 忽略 */ }
      cur = e.pointerId; last = pos(e);
      if (o.single) P.ink.length = 0;
      const p = Ink.enc(last[0], last[1]); P.ink.push([P.er ? 10 : P.col, P.er ? 3 : P.wid, p]);
      op(['b', P.er ? 10 : P.col, P.er ? 3 : P.wid, p]); redraw();
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== cur || P.dead) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (evs.length ? evs : [e]).forEach(v => {
        const q = pos(v); if (Math.hypot(q[0] - last[0], q[1] - last[1]) < 7 || !room()) return;
        if (o.single && P.ink[0][2].length >= 1600) return;
        last = q; const p = Ink.enc(q[0], q[1]); P.ink[P.ink.length - 1][2] += p; pend += p;
      });
      if (pend && !tm) tm = setTimeout(flush, 90);
      redraw();
    });
    const up = e => { if (e.pointerId !== cur) return; cur = null; flush(); changed(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    P.undo = () => { if (cur !== null || !P.ink.length) return; P.ink.pop(); op(['u']); redraw(); changed(); };
    P.clear = () => { if (cur !== null || !P.ink.length) return; P.ink.length = 0; op(['x']); redraw(); changed(); };
    P.stop = () => { P.dead = true; clearTimeout(dt); clearTimeout(tm); };
    P.el = box; draw();
    const undo = h('button', { class: 'tb', text: '↩ 撤销', onclick: P.undo }), clr = h('button', { class: 'tb', text: '🗑 清空', onclick: P.clear });
    if (o.tools) {
      const sw = COL.slice(0, 10).map((c, i) => h('button', { class: 'sw', style: 'background:' + c, 'aria-label': '颜色' + (i + 1), onclick: () => { P.col = i; P.er = false; mark(); } }));
      const wd = [0, 1, 2].map(i => { const d = [5, 9, 15][i]; return h('button', { class: 'tb', 'aria-label': ['细', '中', '粗'][i], onclick: () => { P.wid = i; P.er = false; mark(); } }, h('span', { class: 'pt', style: 'width:' + d + 'px;height:' + d + 'px' })); });
      const er = h('button', { class: 'tb', text: '橡皮', onclick: () => { P.er = !P.er; mark(); } });
      const mark = () => { sw.forEach((b, i) => b.classList.toggle('on', !P.er && P.col === i)); wd.forEach((b, i) => b.classList.toggle('on', !P.er && P.wid === i)); er.classList.toggle('on', P.er); };
      mark(); P.tools = [h('div', { class: 'tools' }, sw), h('div', { class: 'tools' }, wd, er, undo, clr)];
    } else P.tools = [h('div', { class: 'tools' }, o.single ? null : undo, clr)];
    return P;
  }

  // 正方形画纸：在剩余空间里取最大的正方形
  const ro = window.ResizeObserver ? new ResizeObserver(es => es.forEach(e => fitStage(e.target))) : null;
  function fitStage(st) { const p = st.firstElementChild; if (!p) return; const d = Math.floor(Math.min(st.clientWidth - 20, st.clientHeight - 4)); if (d > 0) p.style.width = p.style.height = d + 'px'; }
  function stage(el) { const s = h('div', { class: 'pstage' }, el); if (ro) ro.observe(s); requestAnimationFrame(() => fitStage(s)); return s; }

  // ---------- 公共外壳：key 不变就只更新，不重建 ----------
  const cur = { key: null, root: null, upd: null, pad: null, p: null };
  function logOverlay(log) {
    document.querySelectorAll('.overlay').forEach(e => e.remove());
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin' }, h('h2', { text: '📜 公开记录' }), h('div', { class: 'card log', style: 'max-height:none' }, log.slice().reverse().map(x => h('div', null, rt(x)))), h('button', { class: 'pri', style: 'width:100%', text: '返回', onclick: () => ov.remove() })));
    document.body.appendChild(ov);
  }
  const NAME = { drawguess: '🎨 你画我猜', forget: '✍️ 提笔忘字', relay: '🖼️ 传画接龙', ghost: '👻 画里有鬼' };
  const nmOf = (p, s) => (s === p.mySeat ? '你' : (s + 1) + '号 ' + (p.names[s] || ''));
  function frame(p, key, build) {
    S.deadline = p.deadline;
    key = [p.gameId, p.mySeat, p.names.join(), key].join('|');
    if (cur.key !== key || !cur.root || !cur.root.isConnected) {
      if (cur.pad) cur.pad.stop();
      closeVol();
      cur.key = key; cur.pad = null; cur.p = p;
      const who = h('div', { class: 'who' }), sub = h('span', { class: 'sub' });
      const b = build();
      cur.root = h('div', { class: 'dx' }, h('div', { class: 'sbar' }, U.exitBtn(), h('b', { text: NAME[p.gameId] }), sub, h('span', { class: 'timer', id: 'timer' }), NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
        h('button', { class: 'qbtn', text: '📜', onclick: () => logOverlay(cur.p.log) }), h('button', { class: 'qbtn', text: '📖', onclick: () => U.rulesOverlay(p.gameId) })), who, b.nodes);
      cur.upd = b.update; cur.sub = sub; cur.who = who;
      show(cur.root); document.body.classList.add('fullgame');
    }
    cur.p = p;
    cur.sub.textContent = p.phase.label;
    cur.who.replaceChildren(...seatChips(p));
    if (cur.upd) cur.upd(p);
    U.tickTimer();
  }
  function seatChips(p) {
    const x = p.view.lx;
    return p.names.map((n, s) => {
      const isCur = x.drawer === s || x.cur === s, ok = (x.got || []).includes(s) || (['ear', 'write', 'judge', 'word', 'guess', 'look', 'vote'].includes(x.key) || (x.key === 'draw' && p.gameId === 'relay')) && x.done.includes(s);
      return h('div', { class: 'wp' + (isCur ? ' cur' : '') + (ok ? ' ok' : '') + (p.online && !p.online[s] ? ' off' : '') }, p.gameId === 'ghost' ? h('span', { class: 'dot', style: 'background:' + SEATC[s] }) : h('span', { text: (p.avatars && p.avatars[s]) || '' }),
        h('span', { text: s === p.mySeat ? '你' : n }), isCur ? '✏️' : ok ? '✓' : null, p.gameId === 'ghost' || x.coop ? null : h('i', { text: String(x.score[s]) }));
    });
  }
  setInterval(() => { const t = document.querySelector('.dx .timer'); if (t) t.classList.toggle('hot', !!S.deadline && S.deadline - Date.now() < 10000); }, 500);
  const once = fn => { let t = 0; return () => { if (Date.now() - t < 900) return; t = Date.now(); fn(); }; };
  const act = ids => cur.p.onAct(ids);
  const inkOp = op => { if (cur.p.onInk) cur.p.onInk(op); };
  const draft = pid => ink => inkOp(['d', pid, ink]);
  function askBox(ph, max, btn, send) {
    const inp = h('input', { class: 'txin', placeholder: ph, maxlength: max, enterkeyhint: 'send', autocomplete: 'off' });
    const go = () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; send(t); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } });
    const b = h('button', { class: 'pri send', text: btn, onclick: go }); b.addEventListener('pointerdown', e => e.preventDefault()); // 点发送时键盘不收起
    return h('div', { class: 'rowx' }, inp, b);
  }
  const wait = (em, t, sub) => h('div', { class: 'midx' }, h('div', { class: 'waitx' }, h('span', { class: 'em', text: em }), rt(t), sub ? h('div', { class: 'dim', style: 'margin-top:6px' }, rt(sub)) : null));
  // “下一步”按钮：大家都点了就提前往下走
  function nextBtn(label) { const b = h('button', { class: 'pri', onclick: () => { if (cur.p.onEarly) cur.p.onEarly(); } }); return { el: h('div', { class: 'dock' }, h('div', { class: 'rowx' }, b)), update: p => { b.disabled = !!p.phase.earlyMine; b.textContent = (p.phase.earlyMine ? '等其他人…' : label || p.view.earlyLabel || '继续') + '（' + p.phase.earlyCount + '/' + p.phase.activeCount + '）'; } }; }
  const LV = ['', '容易', '中等', '难'];
  const pickList = (opts, bonus) => h('div', { class: 'pickw' }, opts.map((o, i) => h('button', { onclick: once(() => act(['w', String(i)])) }, h('span', { text: o.w }), h('small', { text: o.c + ' · ' + LV[o.l] + (bonus && o.l > 1 ? ' · 每人多' + (o.l - 1) + '分' : '') }))));

  // ---------- 你画我猜 ----------
  function drawguess(p) {
    const x = p.view.lx, me = p.mySeat, mine = x.drawer === me;
    if (x.key === 'choose') return frame(p, 'c' + x.turn, () => ({ nodes: mine ? [h('div', { class: 'ask' }, rt('{y:轮到你画！}选一个词')), h('div', { class: 'midx' }, pickList(x.opts, !x.coop))] : [wait('🤔', nmOf(p, x.drawer) + ' 正在选词…', '马上开始，准备抢答')] }));
    if (x.key === 'show') return frame(p, 's' + x.turn, () => {
      const nb = nextBtn(); const g = Object.keys(x.gain).map(Number).sort((a, b) => x.gain[b] - x.gain[a]);
      return { nodes: [h('div', { class: 'ask' }, '答案是 ', h('span', { class: 'w fx-pop', text: x.word }), h('div', { class: 'dim', text: x.coop ? '已经猜中 ' + x.hits + ' 个，目标 4 个' : g.length ? g.map(s => nmOf(p, s) + ' +' + x.gain[s]).join('　') : '这幅没有人得分' })), stage(paper(x.ink, 800)), nb.el], update: nb.update };
    });

    if (mine) return frame(p, 'd' + x.turn, () => {
      const pad = cur.pad = makePad({ ink: x.ink, tools: true, wid: 0, onOp: inkOp });
      const feed = h('div', { class: 'feed', style: 'height:62px' });
      return { nodes: [h('div', { class: 'ask' }, '画：', h('span', { class: 'w', text: x.word }), h('div', { class: 'dim', text: '不能写字、写数字，也不能说出来' })), stage(pad.el), pad.tools, h('div', { class: 'dock' }, feed, h('button', { class: 'tb', text: '画不出来，跳过这幅', onclick: () => { if (confirmTwice('skip' + x.turn)) act(['skip']); } }))], update: q => fillFeed(feed, q) };
    });
    frame(p, 'g' + x.turn, () => {
      const cv = h('canvas', { width: 800, height: 800 }), ask = h('div', { class: 'ask' }), feed = h('div', { class: 'feed' }), box = askBox('猜猜是什么…', 12, '猜！', t => act(['g', t]));
      cur.live = cv;
      return { nodes: [ask, stage(h('div', { class: 'paper' }, cv)), h('div', { class: 'dock' }, box, feed)], update: q => {
        const y = q.view.lx, got = y.got.includes(me);
        ask.replaceChildren(...(got ? [rt('{g:你猜中了！}答案是 '), h('span', { class: 'w', text: y.word })] : [document.createTextNode(y.cat), h('span', { class: 'slots' }, y.mask.map(c => h('span', { text: c || ' ' }))), h('span', { class: 'dim', text: y.mask.length + '个字' + (y.key === 'draw' ? '，等会儿有提示' : '') })]));
        box.style.display = got ? 'none' : '';
        paint(cv, y.ink); fillFeed(feed, q);
      } };
    });

  }
  let armed = { k: null, t: 0 };
  function confirmTwice(k) { if (armed.k === k && Date.now() - armed.t < 3000) return true; armed = { k, t: Date.now() }; U.toast('再点一次确认'); return false; }
  function fillFeed(el, p) {
    const f = p.view.lx.feed, sig = f.length + '|' + (f.length ? f[f.length - 1].s + f[f.length - 1].t : ''); if (el._sig === sig) return; el._sig = sig;
    el.replaceChildren(...(f.length ? f.map(m => h('div', { class: m.t === null ? 'ok' : m.near ? 'near' : null, text: nmOf(p, m.s) + (m.t === null ? ' 猜中了！' : '：' + m.t + (m.near ? '（很接近了！）' : '')) })) : [h('div', { class: 'dim', text: '大家猜的词会出现在这里' })]));
    el.scrollTop = el.scrollHeight;
  }
  // 别人的实时笔画到了：只重画画布。ink 是已经更新过的整幅画
  let liveRaf = 0;
  function onInk(ink) { if (!cur.live || !cur.live.isConnected || liveRaf) return; liveRaf = requestAnimationFrame(() => { liveRaf = 0; if (cur.live) paint(cur.live, ink); }); }

  // ---------- 提笔忘字 ----------
  // 正确写法的笔顺动画：hanzi-writer + 题库用到的字形数据，进游戏时才下载；下载不了就用系统字体
  let hz = null;
  const loadHz = () => hz || (hz = Promise.all([fetch('vendor/hanzi/chars.json').then(r => { if (!r.ok) throw 0; return r.json(); }),
    new Promise((ok, no) => { if (window.HanziWriter) return ok(); const s = h('script', { src: 'vendor/hanzi/hanzi-writer.min.js' }); s.onload = ok; s.onerror = no; document.head.appendChild(s); })]).then(a => a[0]).catch(() => { hz = null; return null; }));
  function answer(ch) {
    const box = h('span', { class: 'ansc', text: ch });
    loadHz().then(D => {
      if (!D || !D[ch] || !window.HanziWriter) return;
      const g = h('div', { class: 'hzb' }); box.replaceChildren(g);
      const w = window.HanziWriter.create(g, ch, { width: 104, height: 104, padding: 6, strokeColor: '#1b1b22', outlineColor: '#d8d2c2', strokeAnimationSpeed: 2.5, delayBetweenStrokes: 60, charDataLoader: () => D[ch] });
      g.onclick = () => w.animateCharacter(); w.animateCharacter();
    });
    return box;
  }
  let said = '';
  const hear = q => { if (NMC.sound) NMC.sound.preview(q.say); }; // 听写必须出声：右上角静音也照念
  const qLine = q => h('div', null, q.q.split('').map(c => (c === '□' ? h('span', { class: 'w', text: '（' + q.py + '）' }) : h('span', { style: 'font-size:22px;font-weight:700', text: c }))));
  // 听写时屏幕上只有空格子，不出现词，也不出现拼音
  const blanks = q => [h('div', { class: 'blk' }, [...Array(q.len).keys()].map(i => h('span', { class: i === q.at ? 'on' : null, text: i === q.at ? '？' : '' }))),
    h('div', { class: 'dim', text: '听星光念，写第' + (q.at + 1) + '个字 · ' + LV[q.l] + ' ' + q.l + '分' })];
  // ---- 听不到就没法玩：静音、浏览器不让出声、音量太小，都弹出来提醒 ----
  let vol = null, heardAt = 0, muteOk = null;
  const closeVol = () => { if (vol) { clearInterval(vol.t); vol.el.remove(); vol = null; } };
  function volPop(title, lines, btns, loop) {
    closeVol();
    const el = h('div', { class: 'overlay volov' }, h('div', { class: 'volin' }, h('div', { class: 'em', text: '🔊' }), h('h2', { text: title }), lines.map(t => h('p', null, rt(t))), btns.map(([t, f], i) => h('button', { class: i ? null : 'pri', text: t, onclick: () => { closeVol(); f(); } }))));
    document.body.appendChild(el); vol = { el, t: loop ? setInterval(() => { if (!el.isConnected || !cur.root.isConnected) return closeVol(); loop(); }, 8500) : 0 };
    if (loop) loop();
  }
  // 音量帮助：一边循环放声音一边让他调，因为安卓只有正在出声时，侧键调的才是媒体音量
  const volHelp = play => volPop('听得到星光吗？', ['我正在一遍遍地念，{y:你现在按手机侧面的音量＋键}，调到听得清为止。', '还是没声音？看看是不是连着蓝牙耳机或音箱。用 iPhone 的话，再看一下侧面的静音开关。', '别切出网页哦，听写时切出去会自动交卷。'], [['听到你了', () => {}]], play);
  // 返回 true 表示弹了提醒
  function needSound(p, play) {
    if (NMC.sound.mode !== 'all' && muteOk !== p.matchId) {
      volPop('你把星光静音啦', ['这个游戏{y:全靠听我念词}，屏幕上不会显示。帮我打开声音，再把手机音量调大一点吧。'], [['🔊 打开声音', () => { NMC.sound.setMode('all'); play(); }], ['先静音，只听你念词', () => { muteOk = p.matchId; play(); }]]);
      return true;
    }
    return false;
  }
  function checkBlocked(play) { setTimeout(() => { if (!vol && cur.root && cur.root.isConnected && NMC.sound.blocked()) volPop('星光还没法出声', ['浏览器要你先点一下，才让我说话。顺手把音量也调大吧。'], [['🔊 点这里听', play]]); }, 900); }
  // 开局试声音：主持人念一个号码，选对了才算听得到
  function ear(p) {
    if (p.view.locked) return frame(p, 'earw', () => ({ nodes: [wait('👂', '听得到，准备好了', '等其他人都听到星光，就开始')] }));
    frame(p, 'ear', () => {
      const ok = () => { heardAt = Date.now(); act(['ok']); };
      if (NMC.sound.mode === 'all' && !NMC.sound.blocked() && Date.now() - heardAt < 20 * 60000) { setTimeout(ok, 300); return { nodes: [wait('👂', '准备开始…')] }; } // 刚玩过一局，不用再试
      let n = 0; const next = () => { let k; do k = 1 + Math.floor(Math.random() * 6); while (k === n); n = k; };
      const play = () => NMC.sound.preview('请听好。' + n + '号。' + n + '号。'); next();
      const tip = h('div', { class: 'dim', style: 'text-align:center;min-height:22px;margin:10px 0' });
      const nums = h('div', { class: 'earn' }, [1, 2, 3, 4, 5, 6].map(i => h('button', { text: i + '号', onclick: () => {
        if (!heard) { tip.textContent = '先点上面的按钮听一遍'; return; }
        if (i === n) return ok();
        next(); tip.textContent = '不是这个。把音量调大一点，我再念一遍'; play();
      } })));
      let heard = false; const go = () => { heard = true; big.textContent = '🔊 再听一遍'; tip.textContent = '星光念的是几号？'; play(); };
      const big = h('button', { class: 'pri', style: 'width:100%;font-size:20px;padding:16px', text: '🔊 点这里听星光说话', onclick: go });
      setTimeout(() => { if (cur.root && cur.root.contains(big) && !needSound(p, go)) NMC.sound.talk(NMC.HOWTO.say('ear'), 'add'); }, 60);
      return { nodes: [h('div', { class: 'ask' }, h('span', { class: 'w', text: '先试试声音' }), h('div', { class: 'dim', text: '我是星光，这个游戏全靠听我念词。先把手机音量调大吧' })), h('div', { class: 'midx' }, big, tip, nums, h('button', { style: 'width:100%;margin-top:16px', text: '🔇 听不到星光', onclick: () => { heard = true; tip.textContent = '星光念的是几号？'; volHelp(play); } }))] };
    });
  }
  let leave = null; // 听写中切出网页：马上按现在写的样子交卷，回来不能再改
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && leave) { const f = leave; leave = null; f(); } });
  function forget(p) {
    const x = p.view.lx, me = p.mySeat, q = x.q;
    loadHz();
    if (x.key === 'ear') { leave = null; return ear(p); }
    if (x.key !== 'write' || p.view.locked) leave = null;
    if (x.key === 'write') {
      if (p.view.locked) return frame(p, 'ww' + x.round, () => ({ nodes: [h('div', { class: 'ask' }, blanks(q)), wait(x.mine ? '📨' : '🫥', x.mine ? '已经交了，等其他人写完' : '你交了白卷，等其他人写完')] }));
      return frame(p, 'w' + x.round, () => {
        const pad = cur.pad = makePad({ mi: true, wid: 1, onDraft: draft(x.pid) });
        const send = () => act(pad.ink.length ? ['ink', JSON.stringify(pad.ink)] : ['no']);
        leave = () => { pad.stop(); send(); U.toast('你切出了网页，这个字已自动交卷'); };
        const k = p.matchId + '|' + p.phase.phaseId; if (said !== k) { said = k; setTimeout(() => { if (cur.pad !== pad) return; if (!needSound(p, () => hear(q))) { hear(q); checkBlocked(() => hear(q)); } }, 60); }
        return { nodes: [h('div', { class: 'ask' }, blanks(q)), stage(pad.el), pad.tools, h('div', { class: 'dock' }, h('div', { class: 'dim', style: 'text-align:center;font-size:12px' }, '切出网页会自动交卷。', h('span', { class: 'lnk', text: '🔇 听不到星光？', onclick: () => volHelp(() => hear(q)) })), h('div', { class: 'rowx' },
          h('button', { text: '🔊 再念', onclick: () => hear(q) }), h('button', { text: '我忘了', onclick: () => { if (confirmTwice('no' + x.round)) { pad.stop(); act(['no']); } } }),
          h('button', { class: 'pri', text: '写好了', onclick: once(() => { if (!pad.ink.length) return U.toast('还没写呢'); send(); }) })))] };
      });
    }
    const judge = x.key === 'judge', sel = new Set(), can = judge && !p.view.locked, okText = x.appeal ? '确实写对了' : '全都写对了';
    frame(p, x.key + x.round + (can ? '' : 'l'), () => {
      const cards = x.works.map((w, s) => {
        const tap = can && w && w.ink && (!x.appeal || (x.appeal.includes(s) && s !== me)), body = w && w.ink ? paper(w.ink, 300, 'mi sm') : h('div', { class: 'paper mi sm' }, w ? h('div', { class: 'typed', text: w.c }) : h('div', { class: 'none', text: '没写出来' }));
        const res = x.bad && !judge, mk = res ? h('span', { class: 'mk' + (x.bad[s] ? ' b' : ''), text: x.bad[s] ? '✗' : '✓' }) : null;
        const el = h('div', { class: 'wk' + (tap ? ' tap' : '') + (res ? (x.bad[s] ? ' x' : ' good') : ''), onclick: tap ? () => { sel.has(s) ? sel.delete(s) : sel.add(s); el.classList.toggle('x', sel.has(s)); btn.textContent = sel.size ? '这' + sel.size + '个写错了' : okText; } : null }, mk, body, h('div', { text: nmOf(p, s) }), x.saw[s] ? h('div', { class: 'dim', text: '认成了「' + x.saw[s] + '」' }) : null);
        return x.appeal && !x.appeal.includes(s) ? null : el;
      });
      const btn = h('button', { class: 'pri', text: okText, onclick: once(() => act(['j', [...sel].join(',')])) }), nb = x.key === 'show' ? nextBtn() : null;
      const ask = x.canAsk ? h('button', { text: '我写对了，申诉', onclick: () => act(['ask']) }) : null;
      if (ask) nb.el.querySelector('.rowx').prepend(ask);
      return { nodes: [h('div', { class: 'ask' }, qLine(q), h('div', null, '正确写法', answer(q.ch), h('span', { class: 'dim', text: q.full }))),
        h('div', { class: 'midx' }, can ? h('div', { class: 'dim', style: 'text-align:center;margin-bottom:6px', text: x.appeal ? (can ? '有人申诉说自己写对了。觉得确实写错了，就点一下那个字' : '') : '自动判字没用上，这个字大家来判：点出写错的字' }) : null, h('div', { class: 'works' + (x.works.length <= 4 ? ' few' : '') }, cards)),
        judge ? h('div', { class: 'dock' }, can ? h('div', { class: 'rowx' }, btn) : h('div', { class: 'dim', style: 'text-align:center', text: x.appeal && x.appeal.includes(me) ? '申诉已提交，等其他人看你的字…' : '已提交，等其他人看完…' })) : nb ? nb.el : h('div', { class: 'dock dim', style: 'text-align:center', text: '正在判字…' })], update: nb ? q => { nb.update(q); if (ask) { const y = q.view.lx.asked.includes(me); ask.disabled = y; if (y) ask.textContent = '已申诉'; } } : null };
    });
  }

  // ---------- 传画接龙 ----------
  function relay(p) {
    const x = p.view.lx, me = p.mySeat;
    if (x.key === 'album') {
      const b = x.book;
      return frame(p, 'a' + x.at, () => {
        const nb = nextBtn(), likes = [];
        const pages = b.pages.map((g, i) => {
          const lk = g.t === 'word' ? null : h('button', { class: 'like', disabled: g.s === me, onclick: () => act(['like', String(i)]) }); likes[i] = lk;
          return h('div', { class: 'pg' + (g.ok ? ' hit' : '') }, h('div', { class: 'hd' }, h('span', { text: nmOf(p, g.s) + { word: ' 写的词', draw: ' 画的', guess: ' 猜的' }[g.t] + (g.ok ? '　✓ 和原词一样' : '') }), lk),
            g.t === 'draw' ? (g.v.length ? paper(g.v, 500) : h('div', { class: 'tx dim', text: '（没来得及画）' })) : h('div', { class: 'tx', text: g.v || '（没来得及猜）' }));
        });
        const last = b.pages[b.pages.length - 1];
        return { nodes: [h('div', { class: 'ask' }, h('span', { class: 'w', text: b.word }), ' ➜ ', h('span', { class: 'w', style: last.ok ? 'color:#5fd38d' : 'color:#ff8a8a', text: last.v || '？' }), h('div', { class: 'dim', text: '给最好玩的一页点个❤️，每个赞1分' })), h('div', { class: 'midx' }, pages), nb.el],
          update: q => { nb.update(q); const y = q.view.lx; likes.forEach((l, i) => { if (l) { l.textContent = '❤️ ' + y.book.likes[i]; l.classList.toggle('on', y.like === i); } }); } };
      });
    }
    if (p.view.locked) return frame(p, 'l' + x.step, () => ({ nodes: [wait('📨', '交好了，等其他人', '点上面的头像可以看到谁还没交')] }));
    if (x.key === 'word') return frame(p, 'w', () => ({ nodes: [h('div', { class: 'ask' }, rt('{y:写一个词}，等会儿会被画出来、再被猜回来')), h('div', { class: 'dock' }, askBox('自己想一个词（最多10个字）', 10, '就它了', t => act(['c', t]))), h('div', { class: 'midx' }, h('div', { class: 'dim', text: '或者从推荐里选一个：' }), pickList(x.opts))] }));
    if (x.key === 'draw') return frame(p, 'd' + x.step, () => {
      const pad = cur.pad = makePad({ tools: true, wid: 0, onDraft: draft(x.pid) });
      return { nodes: [h('div', { class: 'ask' }, '画：', h('span', { class: 'w', text: x.word }), h('div', { class: 'dim', text: (x.prev === me ? '这是你自己写的词' : '这是 ' + nmOf(p, x.prev) + ' 给的词') + '，不能写字' })), stage(pad.el), pad.tools,
        h('div', { class: 'dock' }, h('div', { class: 'rowx' }, h('button', { class: 'pri', text: '画好了，传下去', onclick: once(() => { if (!pad.ink.length) return U.toast('先画点什么'); act(['ink', JSON.stringify(pad.ink)]); }) })))] };
    });
    frame(p, 'g' + x.step, () => ({ nodes: [h('div', { class: 'ask' }, rt(nmOf(p, x.prev) + ' 画的这是什么？'), x.ink.length ? null : h('div', { class: 'dim', text: '没来得及画，凭感觉猜一个吧' })), stage(paper(x.ink, 800)), h('div', { class: 'dock' }, askBox('你觉得是…', 12, '传下去', t => act(['g', t])))] }));
  }

  // ---------- 画里有鬼 ----------
  const lines = x => x.lines.map(l => [SEATC[l.s], 0, l.p]);
  function ghost(p) {
    const x = p.view.lx, me = p.mySeat;
    const tip = x.word ? h('div', { class: 'ask' }, '画的是 ', h('span', { class: 'w', text: x.word }), h('div', { class: 'dim', text: '画得太明显，鬼就知道了；画得太含糊，别人会怀疑你' })) : h('div', { class: 'ask' }, h('span', { class: 'w', style: 'color:#ff6b6b', text: '你是鬼' }), h('div', { class: 'dim', text: '分类：' + x.cat + '。装作知道，看别人画的猜出来' }));
    if (x.key === 'look') return frame(p, 'look' + p.view.locked, () => ({ nodes: [h('div', { class: 'midx' }, h('div', { class: 'idc' + (x.ghostMe ? ' gh' : '') }, h('div', { class: 'em', text: x.ghostMe ? '👻' : '🎨' }), x.ghostMe ? [h('div', { class: 'w', text: '你是鬼' }), h('div', null, rt('你不知道要画什么，只知道分类是{y:' + x.cat + '}。别被发现！'))] : [h('div', { text: x.cat }), h('div', { class: 'w', text: x.word }), h('div', { text: '有一个人不知道这个词，把他找出来' })]),
      h('div', { style: 'text-align:center' }, h('span', { class: 'dot', style: 'display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:-2px;background:' + SEATC[me] }), ' 这是你的颜色，每次只能画一笔')), h('div', { class: 'dock' }, h('button', { class: 'pri', disabled: p.view.locked, text: p.view.locked ? '等其他人…' : '记住了', onclick: once(() => act(['ok'])) }))] }));
    if (x.key === 'turn' && x.cur === me && !p.view.locked) return frame(p, 't' + x.turn, () => {
      const pad = cur.pad = makePad({ single: true, wid: 0, color: SEATC[me], under: lines(x), onDraft: draft(x.pid) });
      const go = h('button', { class: 'pri', disabled: true, text: '先画一笔（手指不离开屏幕）', onclick: once(() => { if (pad.ink.length) act(['ink', JSON.stringify(pad.ink)]); }) });
      pad.onChange = () => { go.disabled = !pad.ink.length; go.textContent = pad.ink.length ? '就这一笔（不满意可以直接重画）' : '先画一笔（手指不离开屏幕）'; };
      return { nodes: [tip, stage(pad.el), h('div', { class: 'dock' }, h('div', { class: 'rowx' }, go))] };
    });
    if (x.key === 'turn') return frame(p, 'o', () => {
      const cv = h('canvas', { width: 800, height: 800 }), msg = h('div', { class: 'dock', style: 'text-align:center' });
      return { nodes: [tip, stage(h('div', { class: 'paper' }, cv)), msg], update: q => { const y = q.view.lx; paint(cv, lines(y)); msg.replaceChildren(rt(nmOf(q, y.cur) + ' 正在画第 ' + (y.turn + 1) + '/' + y.turns + ' 笔' + (y.next === me ? '，{y:下一个就是你}' : ''))); } };
    });
    if (x.key === 'vote') return frame(p, 'v' + p.view.locked, () => ({ nodes: [tip, stage(paper(lines(x), 800)), h('div', { class: 'dock' }, h('div', { class: 'dim', style: 'text-align:center', text: p.view.locked ? '投好了，等其他人…' : '谁是鬼？可以先点 💬 讨论，投了不能改' }),
      h('div', { class: 'votes' }, p.names.map((n, s) => (s === me ? null : h('button', { class: x.myVote === s ? 'sel' : null, disabled: p.view.locked, onclick: () => { if (confirmTwice('v' + s)) act(['v', String(s)]); } }, h('span', { class: 'dot', style: 'background:' + SEATC[s] }), h('span', { text: nmOf(p, s) }))))))] }));
    if (x.key === 'last') return frame(p, 'last' + p.view.locked, () => ({ nodes: [h('div', { class: 'ask' }, rt(x.ghost === me ? '{r:你被抓住了！}猜中题目就能翻盘：' + x.cat + '，' + x.len + '个字' : '{r:' + nmOf(p, x.ghost) + ' 就是鬼！}他正在猜题目，猜中就翻盘')), stage(paper(lines(x), 800)), x.ghost === me && !p.view.locked ? h('div', { class: 'dock' }, askBox('画的是…（只能猜一次）', 12, '就猜它', t => act(['g', t]))) : null] }));
    frame(p, 'end', () => { const nb = nextBtn('看结果'); return { nodes: [h('div', { class: 'ask' }, h('div', { class: 'fx-pop' }, rt(x.win === 'ghost' ? '{r:👻 鬼赢了！}' : '{g:🎨 画家们赢了！}')), '画的是 ', h('span', { class: 'w', text: x.word }), h('div', { class: 'dim', text: '鬼是 ' + nmOf(p, x.ghost) + (x.guess ? '，猜的是「' + x.guess + '」' : '') })), stage(paper(lines(x), 800)),
      h('div', { class: 'dock' }, h('div', { class: 'dim', style: 'text-align:center', text: x.votes.map((v, s) => (v === null ? null : (s + 1) + '→' + (v + 1))).filter(Boolean).join('　') || '没有人投票' })), nb.el], update: nb.update }; });
  }

  NMC.screens = Object.assign(NMC.screens || {}, { drawguess, forget, relay, ghost });
  NMC.drawui = { onInk, paint };
})();
