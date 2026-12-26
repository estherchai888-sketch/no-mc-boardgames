// 星城大亨的横屏棋盘界面。28格环城棋盘绕一圈，中间是玩家、骰子和操作区。
// 手机竖着拿（或者锁了自动旋转）时，整页转90度显示，横过来拿就是正的；聊天框、规则、弹窗跟着一起转。
// 数据来自 view.lx（局面全是公开信息），操作发送字符串 id，房主引擎完整校验。
(function () {
  const NMC = window.NMC;
  const U = NMC.ui;
  const { h, rt, show, toast, S } = U;
  const G = NMC.games.land;
  const SQ = G.SQ, DIST = G.DIST, CARDS = G.CARDS;
  const SEATC = ['#e5636b', '#f0a64b', '#d8c34a', '#4cc38a', '#4aa8e0', '#9b7bf0'];
  const STEP_MS = 170;

  const css = `
  html.mxon .chatbtn { display:none !important; }
  html.mxon .solopill { display:none !important; }
  html.mxon .chatpanel { top:0; bottom:0; right:0; left:auto; transform:none; height:auto; width:min(58%,440px); border-radius:16px 0 0 16px; }
  html.mxon .chatbub { left:auto; right:8px; top:34px; bottom:auto; transform:none; max-width:50%; }
  html.mxrot, html.mxrot body { overflow:hidden; }
  html.mxrot body { position:fixed; top:0; left:0; width:100vh; width:100dvh; height:100vw; transform-origin:top left; transform:rotate(90deg) translateY(-100%); }
  html.mxrot .overlay .ovin { max-width:620px; }
  .mx { position:fixed; inset:0; display:flex; flex-direction:column; background:radial-gradient(ellipse at 50% 45%, #22324f 0%, #121a2e 70%, #0b1020 100%); color:#f1ead8; user-select:none; -webkit-user-select:none; font-variant-numeric:tabular-nums; overflow:hidden; }
  .mx .mbar { flex:none; height:30px; display:flex; align-items:center; gap:6px; padding:0 8px; background:linear-gradient(90deg,#3a2a12,#1b2b48); border-bottom:1px solid rgba(255,255,255,.12); font-size:13px; }
  .mx .mbar b { color:#ffd77a; white-space:nowrap; } .mx .mbar .sub { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; opacity:.85; font-size:12px; }
  .mx .qbtn { flex:none; position:relative; white-space:nowrap; padding:2px 8px; min-height:0; font-size:12px; border-radius:8px; background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.22); color:inherit; }
  .mx .qbtn .mbd { position:absolute; top:-6px; right:-6px; background:#e5483f; color:#fff; border-radius:9px; font-size:10px; padding:0 4px; line-height:15px; }
  .mx .timer { font-size:12px; opacity:.8; min-width:34px; text-align:right; }
  .mboard { flex:1; min-height:0; position:relative; display:grid; grid-template-columns:repeat(10,1fr); grid-template-rows:repeat(6,1fr); gap:2px; padding:3px; }
  .mc { position:relative; border-radius:6px; background:#f3ead2; color:#2a2216; overflow:hidden; display:flex; flex-direction:column; align-items:center; justify-content:flex-start; text-align:center; line-height:1.1; font-size:11px; box-shadow:inset 0 0 0 1.5px rgba(0,0,0,.18); cursor:pointer; }
  .mc .stripe { flex:none; align-self:stretch; height:13px; background:var(--dc); display:flex; align-items:center; justify-content:center; gap:1px; font-size:9px; color:#fff; }
  .mc .nm { font-weight:800; margin-top:3px; padding:0 2px; white-space:nowrap; } .mc .pr { font-size:9.5px; opacity:.75; margin-top:1px; }
  .mc.own { box-shadow:inset 0 0 0 2.5px var(--oc); background:color-mix(in srgb, var(--oc) 22%, #f3ead2); }
  .mc .ow { position:absolute; right:1px; bottom:0; font-size:12px; }
  .mc .rent { font-size:9.5px; font-weight:800; color:#8a2b1a; margin-top:1px; }
  .mc.mort { background:repeating-linear-gradient(135deg,#d9d2c0 0 6px,#c8c0ac 6px 12px); opacity:.85; } .mc .mg { position:absolute; left:2px; bottom:1px; font-size:9px; font-weight:900; color:#7a2b1a; }
  .mc.sp, .mc.stn { padding-top:3px; } .mc.sp { background:#2c3c5e; color:#f1ead8; box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.12); } .mc.sp .ic { font-size:15px; line-height:1; } .mc.sp .nm { margin-top:1px; font-weight:700; font-size:10.5px; }
  .mc.corner { background:#3d2f55; } .mc.corner .nm { font-size:11px; }
  .mc.stn { background:#e3e7ee; } .mc.stn .ic { font-size:14px; line-height:1; }
  .mc.here { outline:2px solid #ffd77a; outline-offset:-2px; z-index:1; }
  .mc.hl { animation:mhl 1s ease-in-out infinite; } @keyframes mhl { 50% { filter:brightness(1.25); box-shadow:inset 0 0 0 3px #ffd77a; } }
  .mc.pickable { outline:2px dashed #ffd77a; outline-offset:-3px; }
  .mcenter { grid-row:2/6; grid-column:2/10; display:flex; gap:6px; padding:4px 2px; min-height:0; }
  .mpl { flex:0 0 40%; display:flex; flex-direction:column; gap:3px; min-height:0; overflow:hidden; }
  .mprow { position:relative; flex:1 1 0; max-height:44px; min-height:0; display:flex; align-items:center; gap:5px; padding:0 6px; border-radius:9px; background:rgba(0,0,0,.25); border:1px solid rgba(255,255,255,.1); font-size:12px; cursor:pointer; }
  .mprow.cur { border-color:#ffd77a; background:rgba(255,215,122,.13); } .mprow.me .pn { color:#ffd77a; }
  .mprow.out { opacity:.4; text-decoration:line-through; }
  .mprow .av { width:22px; height:22px; flex:none; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; border:2px solid var(--sc); background:rgba(255,255,255,.1); }
  .mprow .pn { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .mprow .cs { font-weight:900; color:#9fe0a8; } .mprow .cs.neg { color:#ff8a7a; }
  .mprow .ex { font-size:10.5px; opacity:.75; white-space:nowrap; }
  .mflo { position:absolute; right:6px; top:-4px; font-weight:900; font-size:14px; text-shadow:0 1px 3px #000; animation:mflo 1.8s ease both; pointer-events:none; }
  .mflo.p { color:#7dff9a; } .mflo.m { color:#ff7a6a; }
  @keyframes mflo { 0% { opacity:0; transform:translateY(8px); } 15% { opacity:1; } 80% { opacity:1; } 100% { opacity:0; transform:translateY(-14px); } }
  .mact { flex:1; min-width:0; display:flex; flex-direction:column; gap:4px; min-height:0; }
  .mtop { display:flex; align-items:center; gap:6px; min-height:0; }
  .mdice { display:flex; gap:4px; flex:none; }
  .die { width:26px; height:26px; border-radius:6px; background:#fbf7ec; color:#2a2216; display:grid; grid-template-columns:repeat(3,1fr); grid-template-rows:repeat(3,1fr); padding:3px; box-shadow:0 2px 0 #b9ae93; }
  .die i { width:5px; height:5px; border-radius:50%; background:#2a2216; place-self:center; }
  .die.roll { animation:mroll .6s ease; } @keyframes mroll { 0% { transform:rotate(0) translateY(-6px); } 40% { transform:rotate(200deg) translateY(2px); } 100% { transform:rotate(360deg); } }
  .mnews { flex:1; min-width:0; font-size:11.5px; line-height:1.3; opacity:.9; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .mprompt { font-size:13px; line-height:1.35; min-height:0; overflow:hidden; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; }
  .mbtns { display:flex; flex-wrap:wrap; gap:5px; margin-top:auto; }
  .mbtns button { flex:1 1 auto; min-height:0; padding:7px 10px; font-size:13px; font-weight:800; border-radius:10px; border:0; background:rgba(255,255,255,.12); color:#f1ead8; border:1px solid rgba(255,255,255,.22); white-space:nowrap; }
  .mbtns button.go { background:linear-gradient(180deg,#ffe18a,#d79b2b); color:#3a2206; border:0; }
  .mbtns button.red { background:linear-gradient(180deg,#ff8a7a,#c0392b); color:#fff; border:0; }
  .mbtns button:disabled { opacity:.4; }
  .mbtns.chips button { flex:0 1 auto; font-weight:700; padding:5px 8px; font-size:12px; }
  .mfoot { display:flex; gap:5px; } .mfoot button { flex:1; min-height:0; padding:5px 6px; font-size:12px; border-radius:9px; background:rgba(0,0,0,.25); color:inherit; border:1px solid rgba(255,255,255,.18); position:relative; }
  .mfoot button .mbd { position:absolute; top:-6px; right:-4px; background:#e5483f; color:#fff; border-radius:9px; font-size:10px; padding:0 4px; line-height:15px; }
  .moffer { background:linear-gradient(135deg,#3b2a5c,#24183a); border:1px solid #b79cff; border-radius:10px; padding:5px 8px; font-size:12px; line-height:1.35; }
  .moffer .ot { font-weight:900; color:#d9c8ff; }
  .mtoks { position:absolute; inset:3px; pointer-events:none; }
  .mtok { position:absolute; width:18px; height:18px; margin:-9px 0 0 -9px; font-size:11px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:12px; background:#fff; border:2px solid var(--sc); box-shadow:0 2px 4px rgba(0,0,0,.45); transition:left .15s ease, top .15s ease; z-index:3; }
  .mtok.cur { animation:mtok 1.1s ease-in-out infinite; z-index:4; } @keyframes mtok { 50% { transform:translateY(-4px) scale(1.12); } }
  .msheet { position:absolute; inset:0; z-index:20; background:rgba(5,8,16,.72); display:flex; align-items:center; justify-content:center; padding:8px; }
  .msin { background:#1c2540; border:1px solid rgba(255,255,255,.18); border-radius:14px; width:min(100%,640px); max-height:100%; display:flex; flex-direction:column; padding:8px 10px; box-shadow:0 10px 40px rgba(0,0,0,.6); }
  .msin h3 { margin:0 0 4px; font-size:15px; display:flex; align-items:center; gap:6px; } .msin h3 .x { margin-left:auto; }
  .msbody { overflow:auto; min-height:0; font-size:12.5px; }
  .mrent { display:grid; grid-template-columns:auto auto; gap:1px 12px; font-size:12px; margin:4px 0; } .mrent .on { color:#ffd77a; font-weight:900; }
  .mlot { display:inline-flex; align-items:center; gap:3px; margin:2px; padding:3px 7px; border-radius:8px; background:rgba(255,255,255,.08); border:1.5px solid rgba(255,255,255,.18); font-size:12px; cursor:pointer; }
  .mlot i { width:9px; height:9px; border-radius:2px; background:var(--dc); display:inline-block; }
  .mlot.sel { background:rgba(255,215,122,.25); border-color:#ffd77a; } .mlot.off { opacity:.35; cursor:default; }
  .mtrade { display:flex; gap:8px; } .mtrade > div { flex:1; min-width:0; background:rgba(0,0,0,.2); border-radius:10px; padding:5px; }
  .mtrade b { font-size:12px; display:block; margin-bottom:2px; }
  .mstep { display:flex; align-items:center; gap:3px; margin-top:4px; flex-wrap:wrap; } .mstep button { min-height:0; padding:2px 7px; font-size:12px; border-radius:7px; } .mstep span { min-width:44px; text-align:center; font-weight:900; color:#9fe0a8; }
  .mwho { display:flex; gap:4px; flex-wrap:wrap; margin:2px 0 6px; } .mwho button { min-height:0; padding:3px 8px; font-size:12px; border-radius:9px; } .mwho button.sel { background:#ffd77a; color:#3a2206; }
  .mrowb { display:flex; align-items:center; gap:4px; padding:3px 0; border-bottom:1px solid rgba(255,255,255,.07); flex-wrap:wrap; } .mrowb .n { flex:1; min-width:90px; }
  .mrowb button { min-height:0; padding:3px 8px; font-size:12px; border-radius:8px; }
  .mcard { position:absolute; left:50%; top:50%; z-index:15; width:200px; transform:translate(-50%,-50%); background:linear-gradient(160deg,#fff6dc,#f0d99a); color:#3a2a10; border-radius:14px; border:3px solid #c99a2e; padding:10px 12px; text-align:center; box-shadow:0 12px 40px rgba(0,0,0,.6); animation:mcard 3.2s ease both; pointer-events:none; }
  .mcard .k { font-size:11px; letter-spacing:2px; color:#a0741a; } .mcard .t { font-size:18px; font-weight:900; margin:2px 0 4px; } .mcard .d { font-size:12.5px; line-height:1.4; }
  @keyframes mcard { 0% { opacity:0; transform:translate(-50%,-40%) rotateY(90deg); } 12% { opacity:1; transform:translate(-50%,-50%) rotateY(0); } 85% { opacity:1; } 100% { opacity:0; } }
  .mban { position:absolute; left:50%; top:30%; z-index:14; transform:translateX(-50%); padding:6px 16px; border-radius:14px; font-size:17px; font-weight:900; white-space:nowrap; background:linear-gradient(135deg,#ffcf5a,#e0882a); color:#3a2206; box-shadow:0 8px 30px rgba(0,0,0,.5); animation:mban 2.4s ease both; pointer-events:none; }
  @keyframes mban { 0% { opacity:0; transform:translate(-50%,10px) scale(.7); } 12% { opacity:1; transform:translate(-50%,0) scale(1.05); } 20% { transform:translate(-50%,0) scale(1); } 80% { opacity:1; } 100% { opacity:0; transform:translate(-50%,-12px); } }
  @media (prefers-reduced-motion: reduce) { .mx *, .mx { animation:none !important; transition:none !important; } }
  `;
  document.head.appendChild(h('style', { text: css }));

  // ---------- 横屏：竖着的时候整页转90度 ----------
  function orient() {
    const on = !!document.querySelector('.mx');
    const de = document.documentElement;
    de.classList.toggle('mxon', on);
    de.classList.toggle('mxrot', on && window.innerHeight > window.innerWidth);
    if (!on && NMC.dice3d && (NMC.dice3d.shaking || NMC.dice3d.playing)) NMC.dice3d.hide();
  }
  window.addEventListener('resize', orient);
  setInterval(orient, 600);

  // ---------- 小工具 ----------
  function cellRC(i) { if (i <= 9) return [0, i]; if (i <= 13) return [i - 9, 9]; if (i <= 23) return [5, 9 - (i - 14)]; return [5 - (i - 23), 0]; }
  const lotName = i => G.lotName(i);
  const ava = (p, s) => (p.avatars && p.avatars[s]) || U.AVAS[s % U.AVAS.length];
  const nameOf = (p, s) => (p.names && p.names[s]) || (s + 1) + '号';
  const who = (p, X, s) => (s === X.me ? '你' : (s + 1) + '号' + nameOf(p, s));
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  function die(n, roll) {
    const el = h('div', { class: 'die' + (roll ? ' roll' : '') });
    for (let k = 1; k <= 9; k++) el.appendChild(PIPS[n] && PIPS[n].includes(k) ? h('i') : h('span'));
    return el;
  }
  function rentRows(X, i) {
    const q = SQ[i];
    if (q.t === 'st') { const k = SQ.filter(x => x.t === 'st' && X.own[x.i] === X.own[i] && !X.mort[x.i]).length; return [['有1个站', '¥' + G.ST_RENT[1], k === 1], ['两个站都有', '¥' + G.ST_RENT[2], k === 2]]; }
    const ds = SQ.filter(x => x.t === 'lot' && x.d === q.d).map(x => x.i), o = X.own[i], full = o !== null && ds.every(j => X.own[j] === o);
    return [['空地', '¥' + q.r0, o !== null && !full], ['凑齐' + DIST[q.d].name + '（翻倍）', '¥' + q.r0 * 2, full && !X.hs[i]], ['1栋楼', '¥' + q.r0 * G.HMUL[1], X.hs[i] === 1], ['2栋楼', '¥' + q.r0 * G.HMUL[2], X.hs[i] === 2], ['3栋楼', '¥' + q.r0 * G.HMUL[3], X.hs[i] === 3]];
  }
  function curRent(X, i) {
    const q = SQ[i], o = X.own[i];
    if (o === null || X.mort[i]) return 0;
    if (q.t === 'st') return G.ST_RENT[SQ.filter(x => x.t === 'st' && X.own[x.i] === o && !X.mort[x.i]).length];
    const k = X.hs[i], full = SQ.filter(x => x.t === 'lot' && x.d === q.d).every(x => X.own[x.i] === o);
    return q.r0 * (k ? G.HMUL[k] : full ? 2 : 1);
  }
  const tradable = (X, i) => SQ[i].t === 'st' || !SQ.some(x => x.t === 'lot' && x.d === SQ[i].d && X.hs[x.i] > 0);

  // ---------- 动画：棋子一格一格走 ----------
  // ui.mAnim = { id, t0, seq:[{s, cell}], base:{s: cell} }
  function shownPos(ui, X, s, now) {
    const A = ui.mAnim;
    if (!A) return X.pos[s];
    const k = Math.floor((now - A.t0) / STEP_MS);
    let pos = A.base[s] !== undefined ? A.base[s] : X.pos[s];
    for (let j = 0; j < A.seq.length && j <= k; j++) if (A.seq[j].s === s) pos = A.seq[j].cell;
    return pos;
  }
  const animEnd = A => (A ? A.t0 + A.seq.length * STEP_MS : 0);
  function placeTokens(X, ui, layer) {
    const now = Date.now(), groups = {};
    const live = [...Array(X.n).keys()].filter(s => !X.out[s]);
    live.forEach(s => { const c = shownPos(ui, X, s, now); (groups[c] = groups[c] || []).push(s); });
    Object.keys(groups).forEach(c => {
      const [r, col] = cellRC(+c), arr = groups[c];
      arr.forEach((s, k) => {
        const el = layer.querySelector('[data-s="' + s + '"]'); if (!el) return;
        const dx = (k % 3 - (Math.min(arr.length, 3) - 1) / 2) * 14, dy = -Math.floor(k / 3) * 13;
        el.style.left = 'calc(' + ((col + 0.5) * 10) + '% + ' + dx + 'px)';
        el.style.top = 'calc(' + ((r + 1) * 100 / 6) + '% - 12px + ' + dy + 'px)';
      });
    });
  }
  setInterval(() => {
    const ui = S.ui, layer = document.querySelector('.mx .mtoks');
    if (!layer || !ui.mAnim || !ui.mX) return;
    if (Date.now() > animEnd(ui.mAnim) + 400) return;
    placeTokens(ui.mX, ui, layer);
  }, 60);

  // ---------- 主画面 ----------
  function screen(p) {
    const ui = S.ui, v = p.view, X = v.lx, me = X.me;
    S.deadline = p.deadline;
    ui.mX = X;
    const myTurn = !!v.myTurn;
    const opts = v.options || [];
    const has = id => opts.some(o => o.id === id && !o.disabled);
    const send = ids => { if (ui.mPend) return; ui.mPend = true; p.onAct(ids); setTimeout(() => { ui.mPend = false; }, 700); };
    if (ui.mStepKey !== p.phase.phaseId + '|' + X.step) { ui.mStepKey = p.phase.phaseId + '|' + X.step; ui.mConfirm = null; }
    const now = Date.now();

    // 新事件：棋子动画、钱的飘字、机会卡、横幅
    const E = X.ev;
    if (E && ui.mEvId !== E.id) {
      const first = ui.mEvId === undefined;
      ui.mEvId = E.id;
      if (!first) {
        const seq = [], base = {};
        (E.mvs || []).forEach(m => {
          if (base[m.s] === undefined) base[m.s] = m.from;
          if (m.fw || m.back) { let c = m.from, g = 0; while (c !== m.to && g++ < 40) { c = m.fw ? (c + 1) % 28 : (c + 27) % 28; seq.push({ s: m.s, cell: c }); } }
          else seq.push({ s: m.s, cell: m.to }, { s: m.s, cell: m.to });
        });
        // 3D 物理骰子：先滚完，棋子再走
        let wait = 0;
        if (E.dice && E.thr && NMC.dice3d && NMC.dice3d.ok()) {
          const pl = NMC.dice3d.plan(E.thr, E.dice);
          if (pl && NMC.dice3d.play(pl, (E.mvs[0] || {}).s === me)) wait = pl.dur + 250;
        } else if (NMC.dice3d && NMC.dice3d.shaking) NMC.dice3d.hide();
        ui.mRollUntil = now + wait;
        ui.mAnim = seq.length ? { id: E.id, t0: now + wait, seq, base } : null;
        const at = (seq.length ? now + seq.length * STEP_MS : now) + wait;
        ui.mFlo = {}; E.money.forEach((d, s) => { if (d) ui.mFlo[s] = { d, at }; });
        ui.mDiceAt = E.dice ? now + wait : ui.mDiceAt;
        ui.mCard = E.card ? { k: E.card, at } : null;
        ui.mBan = E.text ? { t: E.text, at: at + (E.card ? 2600 : 0) } : null;
      }
    }
    const delay = at => 'animation-delay:' + Math.round(at - now) + 'ms';

    // ----- 棋盘格 -----
    const pickIds = new Set(myTurn && X.step === 'pick' ? opts.map(o => o.id) : []);
    const here = X.pos[X.cur];
    const cells = SQ.map(q => {
      const i = q.i, [r, c] = cellRC(i), o = X.own[i];
      const style = 'grid-row:' + (r + 1) + ';grid-column:' + (c + 1) + ';' + (q.t === 'lot' ? '--dc:' + DIST[q.d].col + ';' : '') + (o !== null ? '--oc:' + SEATC[o % 6] + ';' : '');
      const pk = pickIds.has('h|' + i) || pickIds.has('m|' + i) || pickIds.has('o|' + i);
      const cls = 'mc' + (q.t === 'lot' ? ' lot' : q.t === 'st' ? ' stn' : ' sp') + ([0, 9, 14, 23].includes(i) ? ' corner' : '') + (o !== null ? ' own' : '') + (X.mort[i] ? ' mort' : '') + (i === here && X.step === 'buy' ? ' hl' : '') + (pk ? ' pickable' : '');
      let kids;
      if (q.t === 'lot') kids = [h('div', { class: 'stripe' }, X.hs[i] ? '🏠'.repeat(X.hs[i]) : DIST[q.d].name), h('div', { class: 'nm', text: q.name }),
        o === null ? h('div', { class: 'pr', text: '¥' + q.p }) : h('div', { class: 'rent', text: X.mort[i] ? '' : '租' + curRent(X, i) }), o !== null ? h('span', { class: 'ow', text: ava(p, o) }) : null, X.mort[i] ? h('span', { class: 'mg', text: '押' }) : null];
      else if (q.t === 'st') kids = [h('div', { class: 'ic', text: '🚇' }), h('div', { class: 'nm', style: 'margin-top:1px', text: q.name }), o === null ? h('div', { class: 'pr', text: '¥' + q.p }) : h('div', { class: 'rent', text: X.mort[i] ? '' : '租' + curRent(X, i) }), o !== null ? h('span', { class: 'ow', text: ava(p, o) }) : null, X.mort[i] ? h('span', { class: 'mg', text: '押' }) : null];
      else {
        const ic = { go: '🏁', ch: '❓', tax: '💸', park: '🌳', jail: '🚓', cop: '🚨' }[q.t];
        const sub = { go: '经过 +200', tax: '交 100', jail: '探视/拘留', cop: '去拘留所', park: '歇一歇', ch: '抽一张' }[q.t];
        kids = [h('div', { class: 'ic', text: ic }), h('div', { class: 'nm', text: q.name }), h('div', { class: 'pr', style: 'opacity:.7', text: sub })];
      }
      return h('div', { class: cls, style, onclick: () => tapCell(i) }, kids);
    });
    function tapCell(i) {
      if (myTurn && X.step === 'pick') {
        const id = ['h|' + i, 'm|' + i, 'o|' + i].find(x => pickIds.has(x));
        if (id) { if (ui.mConfirm === id) { ui.mConfirm = null; send([id]); } else { ui.mConfirm = id; p.rerender(); toast('再点一次确认'); } return; }
      }
      ui.mSheet = { k: 'lot', i }; p.rerender();
    }

    // ----- 玩家列表 -----
    const rows = [...Array(X.n).keys()].map(s => {
      const f = ui.mFlo && ui.mFlo[s] && now - ui.mFlo[s].at < 1800 ? ui.mFlo[s] : null;
      const lots = SQ.filter(q => X.own[q.i] === s).length, hs = SQ.reduce((a, q) => a + (X.own[q.i] === s ? X.hs[q.i] : 0), 0);
      return h('div', { class: 'mprow' + (s === X.cur ? ' cur' : '') + (s === me ? ' me' : '') + (X.out[s] ? ' out' : ''), style: '--sc:' + SEATC[s % 6], onclick: () => { if (s !== me && !X.out[s] && !X.out[me]) { openTrade(s); } } },
        h('span', { class: 'av', text: ava(p, s) }), h('span', { class: 'pn', text: (s === me ? '你' : (s + 1) + '号 ' + nameOf(p, s)) }),
        h('span', { class: 'ex', text: (X.jail[s] ? '🚓' : '') + (X.tickets[s] ? '🎟️' + X.tickets[s] : '') + lots + '地' + (hs ? hs + '楼' : '') }),
        h('span', { class: 'cs' + (X.cash[s] < 0 ? ' neg' : ''), text: X.out[s] ? '破产' : '¥' + X.cash[s] }),
        f ? h('span', { class: 'mflo ' + (f.d > 0 ? 'p' : 'm'), style: delay(f.at), text: (f.d > 0 ? '+' : '') + f.d }) : null);
    });

    // ----- 操作区 -----
    // 甩手机掷骰：3D 物理骰子能用就进“摇一摇”，不能用（老手机、没加载完）就直接掷
    const throwDice = id => {
      const D = NMC.dice3d;
      if (!D || !D.ok()) { if (D) D.preload(); return send([id]); }
      D.askMotion();
      D.shake({ onThrow: t => { ui.mPend = false; send([id + '|' + t.join(',')]); } });
    };
    if (NMC.dice3d) { NMC.dice3d.preload(); if (NMC.dice3d.shaking && !(myTurn && (X.step === 'roll' || X.step === 'jail'))) NMC.dice3d.hide(); }
    const rolling = ui.mRollUntil && now < ui.mRollUntil;
    const inc = X.offers.filter(o => o.to === me);
    const out = X.offers.filter(o => o.from === me);
    let prompt = '', btns = [];
    const q = SQ[X.pos[me]];
    if (X.out[me]) prompt = '你已经破产了，可以继续看大家玩。';
    else if (!myTurn) prompt = '等 ' + who(p, X, X.cur) + ' 行动… 随时可以点左边的人或「交易」去谈买卖。';
    else if (rolling) { prompt = '🎲 骰子滚动中…'; }
    else if (X.step === 'jail') { prompt = '{r:你在拘留所}。交 ¥50 保释后照常掷骰，或者蹲一回合。'; btns = [h('button', { class: 'go', disabled: !has('bail'), text: '交¥50 保释，甩手机掷骰', onclick: () => throwDice('bail') }), h('button', { text: '蹲一回合', onclick: () => send(['wait']) })]; }
    else if (X.step === 'roll') { prompt = '{y:轮到你了}！掷骰子前也可以盖楼、抵押或谈交易。'; btns = [h('button', { class: 'go', text: NMC.dice3d && NMC.dice3d.ok() ? '🎲 甩手机掷骰子' : '🎲 掷骰子', onclick: () => throwDice('roll') })]; }
    else if (X.step === 'buy') {
      const can = has('buy');
      prompt = '走到 {y:' + lotName(q.i) + '}，没人买。地价 ¥' + q.p + (q.t === 'lot' ? '，租金 ¥' + q.r0 + ' 起，凑齐' + DIST[q.d].name + '翻倍还能盖楼。' : '，地铁站收 ¥25/¥60。') + (can ? '' : ' {r:钱不够}');
      btns = [h('button', { class: 'go', disabled: !can, text: '买下 ¥' + q.p, onclick: () => send(['buy']) }), h('button', { text: '不买', onclick: () => send(['skip']) })];
    } else if (X.step === 'pick') {
      prompt = '【' + CARDS[X.card].name + '】' + (v.hint || '');
      btns = opts.map(o => h('button', { class: ui.mConfirm === o.id ? 'go' : '', text: (ui.mConfirm === o.id ? '确认：' : '') + o.label.replace(/^我的 /, ''), onclick: () => { if (o.id === 'back' || ui.mConfirm === o.id) { ui.mConfirm = null; send([o.id]); } else { ui.mConfirm = o.id; p.rerender(); } } }));
    } else if (X.step === 'debt') {
      prompt = '{r:现金是 ¥' + X.cash[me] + '，欠着钱！}卖楼、抵押，或者找人卖地/借钱，把现金凑回 0 以上。';
      btns = [h('button', { class: 'go', text: '🏘️ 卖楼 / 抵押', onclick: () => { ui.mSheet = { k: 'mine' }; p.rerender(); } }),
        h('button', { class: 'red', text: ui.mConfirm === 'bankrupt' ? '真的破产？再点一次' : '宣布破产', onclick: () => { if (ui.mConfirm === 'bankrupt') send(['bankrupt']); else { ui.mConfirm = 'bankrupt'; p.rerender(); } } })];
    } else if (X.step === 'end') {
      const nb = opts.filter(o => o.id.startsWith('build|')).length;
      prompt = (nb ? '{g:你有 ' + nb + ' 块地可以盖楼}（点「我的地产」）。' : '') + '谈交易、抵押都行，好了就结束回合。';
      btns = [h('button', { class: 'go', text: '✅ 结束回合', onclick: () => send(['end']) })];
    }
    if (myTurn && X.step === 'pick') btns = [h('div', { class: 'mbtns chips' }, btns)];
    // 别人发给我的交易：直接在这里接受/拒绝
    const offerBox = inc.length ? offerCard(p, X, inc[0], true, send, inc.length) : null;
    const dice = X.dice && !rolling ? h('div', { class: 'mdice' }, die(X.dice[0], ui.mDiceAt && now - ui.mDiceAt < 600), die(X.dice[1], ui.mDiceAt && now - ui.mDiceAt < 600)) : null;
    const canManage = SQ.some(x => X.own[x.i] === me);
    const nBuild = opts.filter(o => o.id.startsWith('build|')).length;
    const act = h('div', { class: 'mact' },
      h('div', { class: 'mtop' }, dice, h('div', { class: 'mnews' }, rt(rolling ? '🎲 ' + who(p, X, X.cur) + ' 掷骰子…' : p.log.length ? p.log[p.log.length - 1] : ''))),
      offerBox || h('div', { class: 'mprompt' }, rt(prompt)),
      offerBox ? h('div', { class: 'mprompt', style: '-webkit-line-clamp:1' }, rt(prompt)) : null,
      btns.length ? h('div', { class: 'mbtns' }, btns) : null,
      h('div', { class: 'mfoot' },
        h('button', { disabled: !canManage, onclick: () => { ui.mSheet = { k: 'mine' }; p.rerender(); } }, '🏘️ 我的地产', nBuild && myTurn ? h('span', { class: 'mbd', text: '可盖' }) : null),
        h('button', { disabled: !!X.out[me], onclick: () => openTrade(null) }, '🤝 交易', inc.length + out.length ? h('span', { class: 'mbd', text: String(inc.length + out.length) }) : null)));

    // ----- 棋子 -----
    const toks = h('div', { class: 'mtoks' }, [...Array(X.n).keys()].filter(s => !X.out[s]).map(s => h('div', { class: 'mtok' + (s === X.cur ? ' cur' : ''), 'data-s': String(s), style: '--sc:' + SEATC[s % 6], text: ava(p, s) })));

    // ----- 弹层 -----
    function openTrade(to) {
      const live = [...Array(X.n).keys()].filter(s => s !== me && !X.out[s]);
      if (!ui.mTrade || ui.mTrade.match !== X.n + '|' + p.names.join()) ui.mTrade = { match: X.n + '|' + p.names.join(), to: live[0], gl: [], gc: 0, gt: 0, wl: [], wc: 0, wt: 0 };
      if (to !== null && to !== undefined && ui.mTrade.to !== to) Object.assign(ui.mTrade, { to, gl: [], gc: 0, gt: 0, wl: [], wc: 0, wt: 0 });
      ui.mSheet = { k: 'trade' }; p.rerender();
    }
    ui.mOpenTrade = openTrade;
    const close = () => { ui.mSheet = null; p.rerender(); };
    let sheet = null;
    const Sh = ui.mSheet;
    if (Sh && Sh.k === 'lot') sheet = lotSheet(p, X, Sh.i, opts, myTurn, send, close, openTrade);
    else if (Sh && Sh.k === 'mine') sheet = mineSheet(p, X, opts, myTurn, send, close);
    else if (Sh && Sh.k === 'trade') sheet = tradeSheet(p, X, send, close);

    const card = ui.mCard && now - ui.mCard.at < 3200 ? h('div', { class: 'mcard', style: delay(ui.mCard.at) }, h('div', { class: 'k', text: '机 会' }), h('div', { class: 't', text: CARDS[ui.mCard.k].name }), h('div', { class: 'd', text: CARDS[ui.mCard.k].d })) : null;
    const ban = ui.mBan && now - ui.mBan.at < 2400 ? h('div', { class: 'mban', style: delay(ui.mBan.at) }, ui.mBan.t) : null;

    const cb = document.querySelector('.chatbtn .cbadge');
    const chatB = h('button', { class: 'qbtn', onclick: () => { const b = document.querySelector('.chatbtn'); if (b) b.click(); } }, '💬 聊天', cb ? h('span', { class: 'mbd', text: cb.textContent }) : null);
    const bar = h('div', { class: 'mbar' }, U.exitBtn(), h('b', { text: '🏙️ 星城大亨' }),
      h('span', { class: 'sub' }, rt('第' + X.round + '/' + X.maxRound + '轮 · ' + (myTurn ? '{y:你的回合}' : '轮到 ' + who(p, X, X.cur)) + (X.round === X.maxRound ? ' · {r:最后一轮}' : ''))),
      h('span', { class: 'timer', id: 'timer' }), chatB,
      document.querySelector('.solopill') ? h('button', { class: 'qbtn', text: '🤖', title: '单人测试菜单', onclick: () => document.querySelector('.solopill').click() }) : null,
      NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
      h('button', { class: 'qbtn', text: '📜', onclick: () => logOverlay(p.log) }),
      h('button', { class: 'qbtn', text: '📖', onclick: () => U.rulesOverlay(p.gameId) }));
    const board = h('div', { class: 'mboard' }, cells, h('div', { class: 'mcenter' }, h('div', { class: 'mpl' }, rows), act), toks, card, ban);
    show(h('div', { class: 'mx' }, bar, board, sheet));
    document.body.classList.add('fullgame');
    orient();
    placeTokens(X, ui, toks);
    U.tickTimer();
    // 动画进行中时，到点再刷新一次，让飘字/卡片按时出现
    const pend = [ui.mCard && ui.mCard.at, ui.mBan && ui.mBan.at, ui.mRollUntil, ...Object.values(ui.mFlo || {}).map(f => f.at)].filter(t => t && t > now);
    if (pend.length) { clearTimeout(ui.mReT); ui.mReT = setTimeout(() => { if (document.querySelector('.mx')) p.rerender(); }, Math.min(...pend) - now + 30); }
  }

  function offerCard(p, X, o, mine, send, total) {
    const me = X.me;
    const desc = (l, c, t) => [].concat(l.map(lotName), c ? ['¥' + c] : [], t ? ['免租券×' + t] : []).join('、') || '什么都不给';
    const them = o.from === me ? o.to : o.from;
    const theyGive = o.from === me ? desc(o.wl, o.wc, o.wt) : desc(o.gl, o.gc, o.gt);
    const iGive = o.from === me ? desc(o.gl, o.gc, o.gt) : desc(o.wl, o.wc, o.wt);
    return h('div', { class: 'moffer' },
      h('div', null, h('span', { class: 'ot', text: '🤝 ' + (o.from === me ? '你 → ' + (them + 1) + '号' : (them + 1) + '号 ' + nameOf(p, them) + ' 想交易') + (total > 1 ? '（还有' + (total - 1) + '笔）' : '') })),
      h('div', null, '你给：', h('b', { text: iGive })), h('div', null, '你得：', h('b', { text: theyGive })),
      o.from === me ? h('div', { class: 'mbtns', style: 'margin-top:3px' }, h('button', { text: '撤回', onclick: () => send(['cancel|' + o.id]) }))
        : h('div', { class: 'mbtns', style: 'margin-top:3px' }, h('button', { class: 'go', text: '接受', onclick: () => send(['acc|' + o.id]) }), h('button', { text: '拒绝', onclick: () => send(['dec|' + o.id]) })));
  }

  function sheetBox(title, body, close, extra) {
    return h('div', { class: 'msheet', onclick: e => { if (e.target.classList.contains('msheet')) close(); } },
      h('div', { class: 'msin' }, h('h3', null, title, h('button', { class: 'qbtn x', text: '✕ 关闭', onclick: close })), h('div', { class: 'msbody' }, body), extra || null));
  }
  function lotSheet(p, X, i, opts, myTurn, send, close, openTrade) {
    const q = SQ[i], o = X.own[i], me = X.me;
    if (q.t !== 'lot' && q.t !== 'st') {
      const D = { go: '每次经过或停在起点，领 ¥200。', ch: '停下抽一张机会卡：有好事，也有举报、顺手牵羊、强拆、强制换地这些坑人的牌。', tax: '停下交物业费 ¥100。', park: '公园，什么都不发生，歇一歇。', jail: '路过只是探视。被抓进来的人下回合要交 ¥50 保释，或者蹲一回合。', cop: '停在这里被抓去拘留所（不经过起点）。' }[q.t];
      return sheetBox(q.name, h('div', { style: 'font-size:13px;line-height:1.5' }, D), close);
    }
    const mineOpts = opts.filter(x => x.id.endsWith('|' + i) && /^(build|sell|mort|redeem)\|/.test(x.id));
    const lab = { build: '🏗️ 盖楼', sell: '卖一栋楼', mort: '抵押', redeem: '赎回' };
    const body = [
      h('div', null, h('span', { class: 'mlot', style: '--dc:' + (q.t === 'lot' ? DIST[q.d].col : '#8fa3c0') }, h('i'), q.t === 'lot' ? DIST[q.d].name : '地铁'), ' 地价 ¥' + q.p + (q.h ? ' · 盖一栋楼 ¥' + q.h : '') + ' · 抵押可拿 ¥' + q.p / 2),
      h('div', { style: 'margin:3px 0' }, '主人：', h('b', { text: o === null ? '还没人买' : o === me ? '你' : (o + 1) + '号 ' + nameOf(p, o) }), X.mort[i] ? h('b', { style: 'color:#ff8a7a', text: '（已抵押，不收租）' }) : null, X.hs[i] ? ' · ' + '🏠'.repeat(X.hs[i]) : null),
      h('div', { class: 'mrent' }, rentRows(X, i).map(([a, b, on]) => [h('span', { class: on ? 'on' : '', text: a }), h('span', { class: on ? 'on' : '', text: b })])),
      q.t === 'lot' ? h('div', { class: 'dim', style: 'font-size:11.5px' }, '凑齐同色街区的全部地，租金翻倍，而且可以盖楼（最多3栋）。街区里有楼时不能交易或抵押。') : null,
    ];
    const btns = [];
    if (o === me) {
      if (!myTurn) btns.push(h('span', { class: 'dim', style: 'font-size:12px', text: '盖楼、抵押只能在自己的回合。' }));
      mineOpts.forEach(x => btns.push(h('button', { class: x.id.startsWith('build') ? 'go' : '', text: lab[x.id.split('|')[0]] + ' ' + (x.label.match(/（.*）/) || [''])[0], onclick: () => send([x.id]) })));
    } else if (o !== null && !X.out[me] && !X.out[o] && tradable(X, i)) btns.push(h('button', { class: 'go', text: '想要这块：跟' + (o + 1) + '号谈', onclick: () => { openTrade(o); const T = S.ui.mTrade; if (!T.wl.includes(i)) T.wl.push(i); p.rerender(); } }));
    return sheetBox(lotName(i), body, close, btns.length ? h('div', { class: 'mbtns', style: 'margin-top:6px' }, btns) : null);
  }
  function mineSheet(p, X, opts, myTurn, send, close) {
    const me = X.me;
    const lab = { build: '🏗️ 盖楼', sell: '卖楼', mort: '抵押', redeem: '赎回' };
    const mine = SQ.filter(q => X.own[q.i] === me);
    const body = [h('div', { class: 'dim', style: 'font-size:11.5px;margin-bottom:3px', text: myTurn ? '凑齐整个街区才能盖楼；抵押拿一半地价，赎回要付 55%。' : '盖楼、抵押、赎回只能在自己的回合操作。' })].concat(mine.map(q => {
      const i = q.i, os = opts.filter(x => x.id.endsWith('|' + i) && /^(build|sell|mort|redeem)\|/.test(x.id));
      return h('div', { class: 'mrowb' }, h('span', { class: 'n' }, h('span', { class: 'mlot', style: '--dc:' + (q.t === 'lot' ? DIST[q.d].col : '#8fa3c0') }, h('i'), lotName(i)), X.hs[i] ? '🏠'.repeat(X.hs[i]) : '', X.mort[i] ? '（押）' : '', ' 租¥' + curRent(X, i)),
        os.map(x => h('button', { class: x.id.startsWith('build') ? 'go' : '', style: x.id.startsWith('build') ? 'background:#ffd77a;color:#3a2206' : '', text: lab[x.id.split('|')[0]] + ' ' + (x.label.match(/（.*）/) || [''])[0], onclick: () => send([x.id]) })));
    }));
    if (!mine.length) body.push(h('div', { class: 'dim', text: '你还没有地。' }));
    return sheetBox('🏘️ 我的地产 · 现金 ¥' + X.cash[me], body, close);
  }
  function tradeSheet(p, X, send, close) {
    const ui = S.ui, T = ui.mTrade, me = X.me;
    const live = [...Array(X.n).keys()].filter(s => s !== me && !X.out[s]);
    if (!live.includes(T.to)) T.to = live[0];
    const t = T.to;
    const rer = () => p.rerender();
    const lotChip = (i, arr) => {
      const ok = tradable(X, i), on = arr.includes(i);
      return h('span', { class: 'mlot' + (on ? ' sel' : '') + (ok ? '' : ' off'), style: '--dc:' + (SQ[i].t === 'lot' ? DIST[SQ[i].d].col : '#8fa3c0'), onclick: () => { if (!ok) return toast('街区里有楼，不能交易'); const k = arr.indexOf(i); if (k >= 0) arr.splice(k, 1); else arr.push(i); rer(); } }, h('i'), SQ[i].name + (X.mort[i] ? '（押）' : ''));
    };
    const stepper = (key, max) => h('div', { class: 'mstep' }, h('span', { text: '¥' + T[key] }),
      [-100, -10, 10, 100].map(d => h('button', { text: (d > 0 ? '+' : '') + d, onclick: () => { T[key] = Math.max(0, Math.min(max, T[key] + d)); rer(); } })));
    const myLots = G.LOTS.filter(i => X.own[i] === me), theirLots = t !== undefined ? G.LOTS.filter(i => X.own[i] === t) : [];
    T.gl = T.gl.filter(i => myLots.includes(i)); T.wl = T.wl.filter(i => theirLots.includes(i));
    T.gc = Math.min(T.gc, Math.max(0, X.cash[me])); if (t !== undefined) T.wc = Math.min(T.wc, Math.max(0, X.cash[t]));
    T.gt = Math.min(T.gt, X.tickets[me]); if (t !== undefined) T.wt = Math.min(T.wt, X.tickets[t]);
    const empty = !T.gl.length && !T.wl.length && !T.gc && !T.wc && !T.gt && !T.wt;
    const pending = X.offers;
    const body = [
      h('div', { class: 'mwho' }, h('span', { class: 'dim', style: 'font-size:12px;align-self:center', text: '跟谁谈：' }), live.map(s => h('button', { class: s === t ? 'sel' : '', text: (s + 1) + '号 ' + nameOf(p, s) + ' ¥' + X.cash[s], onclick: () => { Object.assign(T, { to: s, gl: [], gc: 0, gt: 0, wl: [], wc: 0, wt: 0 }); rer(); } }))),
      t === undefined ? h('div', { class: 'dim', text: '没有可以交易的人。' }) : h('div', { class: 'mtrade' },
        h('div', null, h('b', { text: '你给出' }), myLots.length ? myLots.map(i => lotChip(i, T.gl)) : h('span', { class: 'dim', style: 'font-size:12px', text: '你没有地' }), stepper('gc', Math.max(0, X.cash[me])),
          X.tickets[me] ? h('div', { class: 'mstep' }, h('button', { class: T.gt ? 'sel' : '', text: '🎟️ 免租券 ×' + T.gt + '/' + X.tickets[me], onclick: () => { T.gt = (T.gt + 1) % (X.tickets[me] + 1); rer(); } })) : null),
        h('div', null, h('b', { text: '你想要（' + (t + 1) + '号的）' }), theirLots.length ? theirLots.map(i => lotChip(i, T.wl)) : h('span', { class: 'dim', style: 'font-size:12px', text: '他没有地' }), stepper('wc', Math.max(0, X.cash[t])),
          X.tickets[t] ? h('div', { class: 'mstep' }, h('button', { class: T.wt ? 'sel' : '', text: '🎟️ 他的免租券 ×' + T.wt + '/' + X.tickets[t], onclick: () => { T.wt = (T.wt + 1) % (X.tickets[t] + 1); rer(); } })) : null)),
      h('div', { class: 'dim', style: 'font-size:11.5px;margin-top:4px', text: '只给钱什么都不要，就是借钱/送钱；说好的“以后还”星光不管，靠信用。' }),
      pending.length ? h('div', { style: 'margin-top:6px' }, h('b', { style: 'font-size:12px', text: '进行中的交易' }), pending.map(o => offerCard(p, X, o, true, send, 1))) : null,
    ];
    const go = h('div', { class: 'mbtns', style: 'margin-top:6px' }, h('button', { class: 'go', disabled: empty || t === undefined, text: '📨 发出交易', onclick: () => { send([['offer', t, T.gl.join(','), T.gc, T.gt, T.wl.join(','), T.wc, T.wt].join('|')]); Object.assign(T, { gl: [], gc: 0, gt: 0, wl: [], wc: 0, wt: 0 }); toast('交易已发出，等对方回应'); } }));
    return sheetBox('🤝 交易', body, close, go);
  }
  function logOverlay(log) {
    document.querySelectorAll('.overlay').forEach(e => e.remove());
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin' }, h('h2', { text: '📜 战报' }), h('div', { class: 'card log', style: 'max-height:none' }, log.slice().reverse().map(x => h('div', null, rt(x)))),
      h('button', { class: 'pri', style: 'width:100%', text: '回到棋盘', onclick: () => ov.remove() })));
    document.body.appendChild(ov);
  }

  NMC.screens = NMC.screens || {};
  NMC.screens.land = screen;
})();
