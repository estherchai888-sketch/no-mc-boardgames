// 数字密码专属一屏界面：第一视角坐在牌桌前。
// 自己的牌立在面前的木架上、数字朝向自己；对手的牌在桌对面，只看得到牌背的黑白颜色；被猜中的牌放倒，数字朝上大家都能看。
// 数据全部来自房主裁剪后的 view.lx（别人的暗牌没有数字），操作仍然发送 view.options 里的选项 id，房主校验和机器人不变。
(function () {
  const NMC = window.NMC;
  const U = NMC.ui;
  const { h, rt, show, S } = U;

  const css = `
  .cx { height:100vh; height:100dvh; display:flex; flex-direction:column; overflow:hidden; color:#f2ead6; user-select:none; -webkit-user-select:none;
    background:radial-gradient(ellipse at 50% 120%, #2a1a0e 0%, #120c08 55%, #07060a 100%); }
  .cx .sbar { flex:none; display:flex; align-items:center; gap:6px; padding:6px 10px; border-bottom:1px solid rgba(255,255,255,.1); background:linear-gradient(90deg,#2b2f3a,#1a1d26); }
  .cx .sbar b { font-size:16px; white-space:nowrap; color:#ffd166; } .cx .sbar .sub { flex:1; font-size:12px; opacity:.8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
  .cx .qbtn { flex:none; white-space:nowrap; padding:4px 8px; font-size:13px; border-radius:9px; background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.22); color:inherit; }
  /* 牌桌：远处窄、近处宽的梯形绒布，营造坐在桌边往前看的感觉 */
  .cx .ctable { flex:1; min-height:0; position:relative; display:flex; flex-direction:column; justify-content:space-evenly; padding:8px 8px 4px; }
  .cx .ctable::before { content:''; position:absolute; left:0; right:0; top:4px; bottom:0; z-index:0; clip-path:polygon(9% 0, 91% 0, 100% 100%, 0 100%);
    background:radial-gradient(ellipse at 50% 85%, #2f6b4a 0%, #1d4a33 55%, #12301f 100%); box-shadow:inset 0 0 40px rgba(0,0,0,.6); }
  .cx .ctable > * { position:relative; z-index:1; }
  .cx .cfar { display:flex; flex-direction:column; gap:6px; align-items:center; }
  .cx .cpair { display:flex; gap:6px; width:100%; justify-content:space-between; }
  .cx .cpair > .copp { flex:1 1 0; min-width:0; }
  .cx .copp { position:relative; display:flex; flex-direction:column; align-items:center; gap:3px; padding:3px 6px 5px; border-radius:12px; border:1.5px solid transparent; transition:border-color .2s, background .2s; }
  .cx .copp.far { transform:scale(.92); }
  .cx .copp.cur { border-color:rgba(255,209,102,.75); background:rgba(255,209,102,.08); box-shadow:0 0 16px rgba(255,209,102,.18); }
  .cx .copp.out { opacity:.55; }
  .cx .cwho { display:flex; align-items:center; gap:4px; font-size:12px; white-space:nowrap; max-width:100%; }
  .cx .cwho .av { font-size:16px; line-height:1; } .cx .cwho .nm { overflow:hidden; text-overflow:ellipsis; }
  .cx .cwho .dir { font-size:10px; opacity:.6; } .cx .cwho .cnt { font-size:10px; padding:0 5px; border-radius:7px; background:rgba(0,0,0,.35); }
  .cx .cwho .ko { font-size:10px; padding:0 5px; border-radius:7px; background:#b3242f; }
  .cx .crow { display:flex; align-items:flex-end; justify-content:center; gap:3px; min-height:calc(var(--w) * 1.42); }
  .cx .crow .gap { width:6px; }
  /* 一块牌 */
  .ct { position:relative; flex:none; width:var(--w); height:calc(var(--w) * 1.42); border-radius:calc(var(--w) * .16); display:flex; align-items:center; justify-content:center;
    font-weight:900; font-size:calc(var(--w) * .64); line-height:1; font-variant-numeric:tabular-nums; transition:transform .18s, box-shadow .18s; }
  .ct.b { background:linear-gradient(180deg,#43434f 0%,#1d1d25 45%,#111117 100%); color:#fff; box-shadow:inset 0 2px 0 rgba(255,255,255,.2), inset 0 -3px 0 rgba(0,0,0,.4), 0 3px 0 #000, 0 6px 8px rgba(0,0,0,.55); }
  .ct.w { background:linear-gradient(180deg,#fffef8 0%,#f1eadb 50%,#ddd3bd 100%); color:#17171d; box-shadow:inset 0 2px 0 #fff, inset 0 -3px 0 rgba(0,0,0,.12), 0 3px 0 #9d947d, 0 6px 8px rgba(0,0,0,.5); }
  .ct .u { text-decoration:underline; text-decoration-thickness:calc(var(--w) * .06); text-underline-offset:calc(var(--w) * .06); }
  /* 牌背：只有颜色，没有数字 */
  .ct.back::after { content:''; position:absolute; inset:calc(var(--w) * .16); border-radius:calc(var(--w) * .1); opacity:.5;
    background:repeating-linear-gradient(45deg, transparent 0 3px, currentColor 3px 4px), repeating-linear-gradient(-45deg, transparent 0 3px, currentColor 3px 4px); -webkit-mask:radial-gradient(circle, #000 55%, transparent 56%); mask:radial-gradient(circle, #000 55%, transparent 56%); }
  .ct.b.back { color:#6a6a7a; } .ct.w.back { color:#b8ae95; }
  /* 被猜中翻开：牌放倒，数字朝上 */
  .ct.up { transform:perspective(calc(var(--w) * 4)) rotateX(52deg); transform-origin:50% 100%; }
  .ct.up::before { content:''; position:absolute; left:8%; right:8%; bottom:-5px; height:6px; border-radius:50%; background:rgba(0,0,0,.45); filter:blur(2px); z-index:-1; }
  .ct.tap { cursor:pointer; animation:cpulse 1.3s ease-in-out infinite; }
  @keyframes cpulse { 50% { box-shadow:0 0 0 3px rgba(255,209,102,.75), 0 0 14px rgba(255,209,102,.6); } }
  .ct.sel { transform:translateY(-8px); box-shadow:0 0 0 3px #ffd166, 0 0 18px rgba(255,209,102,.8), 0 10px 14px rgba(0,0,0,.5); animation:none; }
  .ct.aim { box-shadow:0 0 0 3px #ff8a5b, 0 0 16px rgba(255,138,91,.8); }
  .ct.aim::before { content:'👆'; position:absolute; top:auto; bottom:-1.3em; left:50%; transform:translateX(-50%); font-size:16px; animation:caim .8s ease-in-out infinite; }
  @keyframes caim { 50% { margin-bottom:-4px; } }
  .ct.flip { animation:cflip .7s cubic-bezier(.3,.8,.3,1.1) both; }
  @keyframes cflip { 0% { transform:rotateY(180deg) scale(1.25); filter:brightness(.3); } 60% { transform:rotateY(0) scale(1.2); filter:brightness(1.4); } 100% { transform:perspective(calc(var(--w) * 4)) rotateX(52deg); } }
  .ct.drew { margin-left:6px; transform:translateY(-6px) rotate(6deg); }
  .ct.drew::before { content:'摸'; position:absolute; top:-9px; right:-7px; font-size:9px; font-weight:900; padding:0 3px; border-radius:6px; background:#ffd166; color:#3a2206; }
  .cbub { position:fixed; transform:translateX(-50%); z-index:30; pointer-events:none; white-space:nowrap; padding:2px 8px; border-radius:10px; font-size:14px; font-weight:900; color:#fff;
    animation:cbub 2.4s ease forwards; box-shadow:0 4px 12px rgba(0,0,0,.5); }
  .cbub.ok { background:#2f9a5a; } .cbub.bad { background:#c43a3a; }
  @keyframes cbub { 0% { opacity:0; transform:translate(-50%,10px) scale(.6); } 12% { opacity:1; transform:translate(-50%,-4px) scale(1.1); } 20% { transform:translate(-50%,-4px) scale(1); } 80% { opacity:1; } 100% { opacity:0; transform:translate(-50%,-22px); } }
  @media (prefers-reduced-motion: reduce) { .cbub { animation:none; } }
  /* 桌子中央：牌池和最新战报 */
  .cx .cmid { display:flex; align-items:center; justify-content:center; gap:10px; }
  .cx .cpool { position:relative; width:46px; height:40px; flex:none; }
  .cx .cpool .ct { position:absolute; --w:22px; } .cx .cpool b { position:absolute; right:-10px; top:-8px; min-width:20px; height:20px; padding:0 4px; border-radius:10px; background:#ffd166; color:#3a2206; font-size:12px; line-height:20px; text-align:center; }
  .cx .cnews { flex:1; min-width:0; max-width:260px; font-size:12px; line-height:1.35; padding:5px 8px; border-radius:10px; background:rgba(0,0,0,.35); border:1px solid rgba(255,255,255,.1); }
  .cx .cnews.new { animation:cnews .6s ease; } @keyframes cnews { from { background:rgba(255,209,102,.35); } }
  /* 自己面前：木架上立着的牌 */
  .cx .cme { position:relative; display:flex; flex-direction:column; align-items:center; padding-top:4px; }
  .cx .cme.cur .crack { box-shadow:0 0 0 2px rgba(255,209,102,.7), 0 -6px 18px rgba(255,209,102,.25), 0 6px 10px rgba(0,0,0,.6); }
  .cx .cme .crow { padding:0 8px; gap:4px; }
  .cx .crack { width:calc(100% - 12px); max-width:440px; height:14px; margin-top:-4px; border-radius:4px 4px 8px 8px; background:linear-gradient(180deg,#a8743f 0%,#7a4f26 50%,#4d3016 100%); box-shadow:0 6px 10px rgba(0,0,0,.6); position:relative; z-index:0; }
  .cx .cme .crow .ct { z-index:1; }
  .cx .cme .ct.hid::after { content:'👁'; position:absolute; right:2px; top:2px; font-size:9px; opacity:.35; filter:grayscale(1); }
  .cx .cme .ct.up { transform:perspective(calc(var(--w) * 4)) rotateX(40deg) translateY(4px); }
  .cx .cme .ct.up.tag::after { content:'已亮'; position:absolute; left:50%; bottom:-14px; transform:translateX(-50%); font-size:9px; font-weight:700; color:#ffd166; white-space:nowrap; }
  .cx .cme .ct.flip { animation:cflip2 .7s cubic-bezier(.3,.8,.3,1.1) both; }
  @keyframes cflip2 { 0% { transform:translateY(-14px) scale(1.15); filter:brightness(1.6); } 100% { transform:perspective(calc(var(--w) * 4)) rotateX(40deg) translateY(4px); } }
  .cx .cme .ins { width:4px; height:calc(var(--w) * 1.3); border-radius:2px; background:#ffd166; box-shadow:0 0 10px #ffd166; animation:cblink 1s infinite; align-self:center; }
  @keyframes cblink { 50% { opacity:.25; } }
  .cx .cme .mylab { font-size:12px; margin-top:4px; opacity:.85; white-space:nowrap; }
  .cx .cme.target .crow .ct.aim { animation:cshake .5s 2; }
  @keyframes cshake { 25% { transform:translateX(-3px) rotate(-3deg); } 75% { transform:translateX(3px) rotate(3deg); } }
  .cx .chand { flex:none; display:flex; align-items:center; gap:5px; font-size:10px; color:#ffd166; line-height:1.2; }
  .cx .chand .ct { transform:rotate(-8deg); box-shadow:0 0 0 2px #ffd166, 0 0 16px rgba(255,209,102,.6), 0 8px 12px rgba(0,0,0,.6); }
  /* 底部操作台 */
  .cx .cdock { flex:none; padding:6px 8px calc(8px + env(safe-area-inset-bottom)); border-top:1px solid rgba(255,255,255,.1); background:rgba(0,0,0,.4); }
  .cx .cprompt { text-align:center; font-size:14px; min-height:20px; margin:2px 0 6px; }
  .cx .cpad { display:grid; grid-template-columns:repeat(6,1fr); gap:5px; max-width:400px; margin:0 auto 7px; }
  .cx .cpad .ct { --w:100%; width:auto; height:40px; font-size:20px; cursor:pointer; }
  .cx .cpad .ct.no { opacity:.28; } .cx .cpad .ct.no::after { content:''; position:absolute; left:15%; right:15%; top:50%; height:2px; background:#e5636b; transform:rotate(-30deg); }
  .cx .cpad .ct.pick { transform:translateY(-4px); box-shadow:0 0 0 3px #ffd166, 0 0 14px rgba(255,209,102,.8); }
  .cx .cbtns { display:flex; gap:6px; max-width:440px; margin:0 auto; } .cx .cbtns > * { flex:1; }
  .cx .cgo { width:100%; padding:11px; font-size:16px; font-weight:900; border-radius:12px; border:0; background:linear-gradient(180deg,#ffe08a,#e0a83a); color:#3a2206; }
  .cx .cgo.alt { background:rgba(255,255,255,.12); color:#f2ead6; border:1px solid rgba(255,255,255,.25); font-weight:700; }
  .cx .cgo.danger { background:linear-gradient(180deg,#ff8a7a,#d13b3b); color:#fff; }
  .cx .cgo:disabled { opacity:.4; }
  @media (prefers-reduced-motion: reduce) { .cx .ct, .cx .cbub, .cx .cnews { animation:none !important; } }
  `;
  document.head.appendChild(h('style', { text: css }));

  const ava = (p, s) => (p.avatars && p.avatars[s]) || U.AVAS[s % U.AVAS.length];
  const nameOf = (p, s) => (p.names && p.names[s]) || (s + 1) + '号';
  const key = (c, n) => n * 2 + (c === 'b' ? 0 : 1);
  const cn = t => (t.c === 'b' ? '黑' : '白') + t.n;
  const DIR = { 2: ['对面'], 3: ['左手边', '右手边'], 4: ['左手边', '对面', '右手边'] };

  function tile(t, o) {
    o = o || {};
    const showN = t.n !== null && t.n !== undefined && !o.back;
    const el = h('div', { class: 'ct ' + t.c + (showN ? '' : ' back') + (t.up ? ' up' : '') + (o.cls ? ' ' + o.cls : ''), style: o.w ? '--w:' + o.w + 'px' : null },
      showN ? h('span', { class: t.n === 6 || t.n === 9 ? 'u' : '', text: String(t.n) }) : null);
    if (o.k !== undefined) el.dataset.k = o.k;
    if (o.onTap) el.addEventListener('click', o.onTap);
    return el;
  }
  function logOverlay(log) {
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin' }, h('h2', { text: '📜 战报' }), h('div', { class: 'card log', style: 'max-height:none' }, log.slice().reverse().map(x => h('div', null, rt(x)))),
      h('button', { class: 'pri', style: 'width:100%', text: '回到牌桌', onclick: () => ov.remove() })));
    document.body.appendChild(ov);
  }
  // 已知信息推出“这张牌不可能是几”：自己的牌、所有翻开的牌，以及同一排左右翻开的邻居夹出来的范围
  function possible(X, t, i) {
    const hand = X.hands[t], c = hand[i].c;
    const seen = new Set();
    X.hands.forEach(hd => hd.forEach(x => { if (x.n !== null && x.c === c) seen.add(x.n); }));
    if (X.drawn && X.drawn.n !== null && X.drawn.c === c) seen.add(X.drawn.n);
    let lo = -1, hi = 99;
    for (let j = i - 1; j >= 0; j--) if (hand[j].n !== null) { lo = key(hand[j].c, hand[j].n); break; }
    for (let j = i + 1; j < hand.length; j++) if (hand[j].n !== null) { hi = key(hand[j].c, hand[j].n); break; }
    return [...Array(12).keys()].map(n => !seen.has(n) && key(c, n) > lo && key(c, n) < hi);
  }

  function codaScreen(p) {
    const ui = S.ui, v = p.view, X = v.lx, me = X.me, n = X.n;
    const opts = v.options || [];
    const has = id => opts.some(o => o.id === id);
    const optKey = p.phase.phaseId + '|' + opts.map(o => o.id).join(',');
    if (ui.cKey !== optKey) { ui.cKey = optKey; ui.cPend = false; ui.cNum = null; ui.cPen = null; }
    S.deadline = p.deadline;
    const send = ids => { if (ui.cPend) return; ui.cPend = true; p.onAct(ids); setTimeout(() => { ui.cPend = false; }, 1500); };
    // 换一张目标、或猜中后直接点下一张：先发“返回/继续”，画面刷新后自动接着选
    if (v.canAct && ui.cNext && !X.step && has(ui.cNext)) { const id = ui.cNext; ui.cNext = null; setTimeout(() => send([id]), 0); }
    else if (!v.canAct) ui.cNext = null;
    const myTurn = v.canAct && X.cur === me;
    const step = X.step;

    // 新翻开的牌做翻牌动画；新的一次猜测冒出“7 ✓ / 7 ✗”
    const upNow = new Set();
    X.hands.forEach((hd, s) => hd.forEach(x => { if (x.up) upNow.add(s + x.c + x.n); }));
    const fresh = ui.cUp && upNow.size >= ui.cUp.size ? [...upNow].filter(k => !ui.cUp.has(k)) : [];
    ui.cUp = upNow;
    const lgNew = X.lg && ui.cLg !== X.lg.id && ui.cLg !== undefined;
    if (X.lg) { if (ui.cLg === undefined || lgNew) ui.cLg = X.lg.id; } else ui.cLg = 0;
    if (lgNew && X.lg.t === me && X.lg.ok && navigator.vibrate) try { navigator.vibrate([60, 40, 90]); } catch (e) { /* 不支持 */ }

    const W = Math.min(window.innerWidth || 360, 480);
    const tapTarget = myTurn && (!step || step.k === 'g' || step.k === 'more');
    const tapOpp = (t, i) => {
      const id = 't' + t + '_' + i;
      if (!step) send([id]);
      else if (step.k === 'g') { if (step.t === t && step.i === i) return; ui.cNext = id; send(['back']); }
      else if (step.k === 'more') { ui.cNext = id; send(['again']); }
    };
    function oppBlock(s, dirLabel, wMax, avail, far) {
      const hd = X.hands[s];
      const curDrew = X.cur === s && X.drawn && !X.over;
      const cnt = hd.length + (curDrew ? 1 : 0);
      const w = Math.max(16, Math.min(wMax, Math.floor((avail - (cnt - 1) * 3 - 12) / cnt)));
      const hidden = hd.filter(x => !x.up).length;
      const row = h('div', { class: 'crow', style: '--w:' + w + 'px' }, hd.map((x, i) => {
        const k = s + '_' + i;
        const aimed = step && step.k === 'g' && step.t === s && step.i === i;
        const can = tapTarget && !x.up && !X.out[s];
        const el = tile(x, { w, k, cls: (aimed ? (myTurn ? 'sel' : 'aim') : can ? 'tap' : '') + (x.up && fresh.includes(s + x.c + x.n) ? ' flip' : ''), onTap: can ? () => tapOpp(s, i) : null });
        return el;
      }), curDrew ? tile({ c: X.drawn.c, n: null }, { w, cls: 'drew' }) : null);
      return h('div', { class: 'copp' + (X.cur === s && !X.over ? ' cur' : '') + (X.out[s] ? ' out' : '') + (far ? ' far' : ''), 'data-seat': s },
        h('div', { class: 'cwho' }, h('span', { class: 'av', text: ava(p, s) }), h('span', { class: 'nm', text: (s + 1) + '号 ' + nameOf(p, s) }), h('span', { class: 'dir', text: dirLabel }),
          X.out[s] ? h('span', { class: 'ko', text: '出局' }) : h('span', { class: 'cnt', text: hidden + '张暗' })),
        row);
    }

    // 对手按真实座次摆：下家在左手边、对家在对面、上家在右手边
    const rel = [...Array(n - 1).keys()].map(k => (me + 1 + k) % n);
    const dirs = DIR[n] || rel.map(() => '');
    const full = W - 20;
    let far;
    if (n === 2) far = [oppBlock(rel[0], dirs[0], 40, full)];
    else {
      const L = rel[0], R = rel[rel.length - 1];
      const cntOf = s => X.hands[s].length + (X.cur === s && X.drawn ? 1 : 0);
      const side = Math.max(cntOf(L), cntOf(R)) <= 7;
      const pair = side ? h('div', { class: 'cpair' }, oppBlock(L, dirs[0], 30, (full - 6) / 2), oppBlock(R, dirs[dirs.length - 1], 30, (full - 6) / 2)) : null;
      far = [n === 4 ? oppBlock(rel[1], dirs[1], 34, full, true) : null].concat(side ? [pair] : [oppBlock(L, dirs[0], 30, full), oppBlock(R, dirs[dirs.length - 1], 30, full)]);
    }

    // 桌子中央：牌池 + 最新战报
    const newsNew = ui.cLast !== X.last; ui.cLast = X.last;
    const pool = h('div', { class: 'cpool' }, [0, 1, 2].map(k => { const t = tile({ c: k % 2 ? 'w' : 'b', n: null }, { w: 22 }); t.style.left = (k * 9) + 'px'; t.style.top = (k % 2 ? 4 : 0) + 'px'; t.style.transform = 'rotate(' + (k * 9 - 9) + 'deg)'; return X.pool > k ? t : null; }), h('b', { text: String(X.pool) }));
    const hand = v.canAct && X.cur === me && X.drawn ? h('div', { class: 'chand' }, tile(X.drawn, { w: 30 }), h('div', null, '刚摸到', h('br'), '猜错就亮出')) : null;
    const mid = h('div', { class: 'cmid' }, pool, hand, h('div', { class: 'cnews' + (newsNew ? ' new' : '') }, rt(X.last || '牌池里还有 ' + X.pool + ' 张')));

    // 自己面前的牌
    const mine = X.hands[me];
    const cntMe = mine.length + (myTurn && X.drawn ? 1 : 0);
    const wMe = Math.max(20, Math.min(46, Math.floor((W - 30 - (cntMe - 1) * 4) / cntMe)));
    const penPick = myTurn && step && step.k === 'pen';
    const insAt = myTurn && X.drawn ? mine.filter(x => key(x.c, x.n) < key(X.drawn.c, X.drawn.n)).length : -1;
    const meAimed = step && step.k === 'g' && step.t === me ? step.i : -1;
    const myRow = [];
    mine.forEach((x, i) => {
      if (i === insAt) myRow.push(h('div', { class: 'ins' }));
      const can = penPick && !x.up;
      myRow.push(tile(x, { w: wMe, k: me + '_' + i, cls: (x.up ? 'tag' : 'hid') + (can ? (ui.cPen === i ? ' sel' : ' tap') : '') + (meAimed === i ? ' aim' : '') + (x.up && fresh.includes(me + x.c + x.n) ? ' flip' : ''),
        onTap: can ? () => { ui.cPen = i; p.rerender(); } : null }));
    });
    if (insAt === mine.length) myRow.push(h('div', { class: 'ins' }));
    const meBlock = h('div', { class: 'cme' + (X.cur === me && !X.over ? ' cur' : '') + (meAimed >= 0 ? ' target' : '') },
      h('div', { class: 'crow', style: '--w:' + wMe + 'px' }, myRow),
      h('div', { class: 'crack' }),
      h('div', { class: 'mylab' }, rt(ava(p, me) + ' 你的牌（数字朝着你，别人只看得到颜色）' + (X.out[me] ? ' · {r:已出局}' : ''))));

    // 底部操作台
    let prompt = '', pad = null;
    const btns = [];
    if (X.over) prompt = '对局结束';
    else if (!myTurn) {
      const who = (X.cur + 1) + '号 ' + nameOf(p, X.cur);
      if (X.out[me]) prompt = '你已出局，看大家猜。';
      else if (meAimed >= 0) prompt = '{r:' + who + ' 正指着你从左数第' + (meAimed + 1) + '张}，在想数字…';
      else if (step && step.k === 'g') prompt = who + ' 正在猜 ' + (step.t + 1) + '号 的第' + (step.i + 1) + '张…';
      else if (step && step.k === 'more') prompt = who + ' {g:刚猜中}，在想要不要继续…';
      else prompt = '等 ' + who + ' 猜牌…';
    } else if (!step) {
      prompt = '{y:点对手一张发光的暗牌}，猜它是几';
    } else if (step.k === 'g') {
      const tx = X.hands[step.t][step.i];
      const ok = possible(X, step.t, step.i);
      prompt = '猜 ' + (step.t + 1) + '号 从左数第' + (step.i + 1) + '张' + (tx.c === 'b' ? '{b:黑牌}' : '白牌') + '是几？' + (ok.filter(Boolean).length < 12 ? '（划掉的已排除）' : '');
      pad = h('div', { class: 'cpad' }, [...Array(12).keys()].map(k => tile({ c: tx.c, n: k }, { cls: (ok[k] ? '' : 'no') + (ui.cNum === k ? ' pick' : ''), onTap: () => { ui.cNum = k; p.rerender(); } })));
      btns.push(h('button', { class: 'cgo alt', text: '↩ 换一张', onclick: () => send(['back']) }));
      btns.push(h('button', { class: 'cgo', disabled: ui.cNum === null, text: ui.cNum === null ? '先点一个数字' : '就猜 ' + ui.cNum, onclick: () => send(['n' + ui.cNum]) }));
    } else if (step.k === 'more') {
      prompt = '{g:猜中了！}继续猜（可以直接点下一张），还是收手？' + (X.drawn ? '收手时摸到的牌暗着放进你的牌里。' : '');
      btns.push(h('button', { class: 'cgo alt', text: '收手，结束回合', onclick: () => send(['stop']) }));
      btns.push(h('button', { class: 'cgo', text: '继续猜', onclick: () => send(['again']) }));
    } else if (step.k === 'pen') {
      prompt = '{r:猜错了}，牌池已空：点你自己的一张暗牌翻开';
      const x = ui.cPen !== null ? mine[ui.cPen] : null;
      btns.push(h('button', { class: 'cgo danger', disabled: !x, text: x ? '翻开 ' + cn(x) : '先点一张自己的牌', onclick: () => send(['r' + ui.cPen]) }));
    }
    const dock = h('div', { class: 'cdock' }, h('div', { class: 'cprompt' }, rt(prompt)), pad, btns.length ? h('div', { class: 'cbtns' }, btns) : null);

    const sub = X.over ? '对局结束' : (X.cur === me ? '{y:轮到你}' : '轮到 ' + (X.cur + 1) + '号') + ' · 牌池 ' + X.pool + ' 张';
    const bar = h('div', { class: 'sbar' }, U.exitBtn(), h('b', { text: '🔢 数字密码' }), h('span', { class: 'sub' }, rt(sub)),
      NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
      h('button', { class: 'qbtn', text: '📜', onclick: () => logOverlay(p.log) }),
      h('button', { class: 'qbtn', text: '📖 规则', onclick: () => U.rulesOverlay(p.gameId) }));
    show(h('div', { class: 'cx' }, bar, h('div', { class: 'ctable' }, h('div', { class: 'cfar' }, far), mid, meBlock), dock));
    document.body.classList.add('fullgame');
    U.tickTimer();

    if (lgNew) {
      const g = X.lg;
      const el = document.querySelector('.cx .ct[data-k="' + g.t + '_' + g.i + '"]');
      const r = el && el.getBoundingClientRect();
      if (r) { const b = h('span', { class: 'cbub lfx ' + (g.ok ? 'ok' : 'bad'), style: 'left:' + (r.left + r.width / 2) + 'px;top:' + Math.max(4, r.top - 26) + 'px', text: (g.s === me ? '你' : (g.s + 1) + '号') + '猜 ' + g.g + (g.ok ? ' ✓' : ' ✗') }); document.body.appendChild(b); setTimeout(() => b.remove(), 2500); }
    }
  }

  NMC.screens = NMC.screens || {};
  NMC.screens.coda = codaScreen;
  NMC.codaPossible = possible;
})();
