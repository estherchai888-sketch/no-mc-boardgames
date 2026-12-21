// 策略组专属一屏界面：别吃牛头（牛栏牌桌）、宝石商会（商会柜台）。
// 数据全部来自房主裁剪后的 view.lx（只含自己的手牌/预留卡），操作仍然发送 view.options 里的选项 id，机器人和房主校验不变。
(function () {
  const NMC = window.NMC;
  const U = NMC.ui;
  const { h, rt, show, toast, S } = U;

  // ---------- 样式（单独注入，避免和其他改动挤在 index.html 里） ----------
  const css = `
  .sx { height:100vh; height:100dvh; display:flex; flex-direction:column; overflow:hidden; color:#f2ead6; font-variant-numeric:tabular-nums; user-select:none; -webkit-user-select:none; }
  .sx .sbar { flex:none; display:flex; align-items:center; gap:6px; padding:6px 10px; border-bottom:1px solid rgba(255,255,255,.12); }
  .sx .sbar b { font-size:16px; white-space:nowrap; } .sx .sbar .sub { font-size:12px; opacity:.75; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
  .sx .sbar .sp { margin-left:auto; } .sx .sbar .sub { flex:1; } .sx .qbtn { flex:none; white-space:nowrap; padding:4px 8px; font-size:13px; border-radius:9px; background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.22); color:inherit; }
  .sx .sdock { flex:none; padding:6px 8px calc(8px + env(safe-area-inset-bottom)); border-top:1px solid rgba(255,255,255,.12); background:rgba(0,0,0,.25); }
  .sx .sprompt { text-align:center; font-size:14px; min-height:20px; margin:2px 0 6px; }
  .sx .sgo { width:100%; padding:11px; font-size:16px; font-weight:900; border-radius:12px; border:0; }
  .sx .sgo:disabled { opacity:.45; }
  .sx .sbtns { display:flex; gap:6px; } .sx .sbtns > * { flex:1; }
  .sfx { position:fixed; left:50%; top:38%; transform:translate(-50%,-50%); z-index:30; pointer-events:none; padding:10px 18px; border-radius:16px; font-size:20px; font-weight:900; white-space:nowrap; animation:sfxIn 2.2s ease forwards; box-shadow:0 10px 40px rgba(0,0,0,.5); }
  @keyframes sfxIn { 0% { opacity:0; transform:translate(-50%,-30%) scale(.6); } 12% { opacity:1; transform:translate(-50%,-50%) scale(1.08); } 20% { transform:translate(-50%,-50%) scale(1); } 80% { opacity:1; } 100% { opacity:0; transform:translate(-50%,-70%); } }

  /* ===== 别吃牛头：绿色牧场牌桌 ===== */
  .bx { background:radial-gradient(ellipse at 50% 30%, #2f5d3a 0%, #193524 60%, #10231a 100%); }
  .bx .sbar { background:linear-gradient(90deg,#3d2a14,#1d3a26); } .bx .sbar b { color:#ffd77a; }
  .bscore { flex:none; display:flex; gap:5px; padding:6px 8px 2px; overflow-x:auto; scrollbar-width:none; }
  .bchip { flex:1 0 0; min-width:54px; position:relative; background:rgba(0,0,0,.28); border:1px solid rgba(255,255,255,.14); border-radius:11px; padding:4px 4px 5px; text-align:center; }
  .bchip.me { border-color:#ffd77a; background:rgba(255,215,122,.12); }
  .bchip .av { font-size:18px; line-height:1.1; } .bchip .nm { font-size:11px; opacity:.85; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .bchip .hd { font-size:15px; font-weight:900; color:#ff9a8a; } .bchip .hd small { font-size:10px; opacity:.7; color:#f2ead6; font-weight:400; }
  .bchip .mt { height:4px; border-radius:3px; background:rgba(255,255,255,.12); overflow:hidden; margin-top:2px; } .bchip .mt i { display:block; height:100%; background:linear-gradient(90deg,#f0c84b,#e5636b); }
  .bchip .stt { position:absolute; top:-5px; right:-3px; font-size:11px; padding:0 5px; border-radius:8px; background:#3a7d4f; }
  .bchip .stt.wait { background:#555; animation:bthink 1.2s infinite; } @keyframes bthink { 50% { opacity:.4; } }
  .bchip .pl { position:absolute; bottom:-7px; left:50%; transform:translateX(-50%); font-size:11px; font-weight:900; padding:0 5px; border-radius:6px; background:#f4ecd8; color:#2b2213; }
  .bchip.ate { animation:bshake .5s 2; border-color:#e5636b; } .bchip .plus { position:absolute; top:-12px; left:50%; transform:translateX(-50%); color:#ff6b5b; font-weight:900; font-size:15px; animation:bfloat 1.8s ease forwards; text-shadow:0 1px 3px #000; white-space:nowrap; }
  @keyframes bshake { 25% { transform:translateX(-4px) rotate(-2deg); } 75% { transform:translateX(4px) rotate(2deg); } }
  @keyframes bfloat { 0% { opacity:0; transform:translate(-50%,8px); } 20% { opacity:1; } 100% { opacity:0; transform:translate(-50%,-18px); } }
  .bboard { flex:1; min-height:0; display:flex; flex-direction:column; justify-content:center; gap:7px; padding:8px 8px; }
  .blane { position:relative; display:flex; align-items:center; gap:4px; padding:5px 6px; border-radius:12px; background:rgba(0,0,0,.22); border:1.5px solid rgba(255,255,255,.08); transition:background .2s, border-color .2s, transform .2s; }
  .blane .rng { width:34px; flex:none; text-align:center; font-size:10px; line-height:1.15; opacity:.7; }
  .blane .rng b { display:block; font-size:13px; opacity:1; color:#cfe8c9; }
  .blane .slots { flex:1; display:grid; grid-template-columns:repeat(6,1fr); gap:3px; }
  .blane .slot { aspect-ratio:.72; border-radius:7px; border:1.5px dashed rgba(255,255,255,.14); display:flex; align-items:center; justify-content:center; font-size:13px; opacity:.9; }
  .blane .slot.skull { border-color:rgba(229,99,107,.6); color:#e5636b; background:rgba(229,99,107,.08); }
  .blane .tot { width:38px; flex:none; text-align:center; font-weight:900; font-size:15px; color:#ffb4a8; line-height:1.1; } .blane .tot small { display:block; font-size:10px; font-weight:400; opacity:.7; color:#f2ead6; }
  .blane.full { border-color:rgba(229,99,107,.65); background:rgba(120,20,30,.28); } .blane.full .slot.skull { animation:bdanger 1s infinite; }
  @keyframes bdanger { 50% { background:rgba(229,99,107,.35); } }
  .blane.land { border-color:#8fe3a0; background:rgba(143,227,160,.16); transform:scale(1.02); } .blane.land.full { border-color:#ff5b5b; background:rgba(255,60,60,.3); }
  .blane.pickable { cursor:pointer; border-color:#ffd77a; animation:bpulse 1.1s infinite; } .blane.pickable.best { border-color:#8fe3a0; }
  @keyframes bpulse { 50% { box-shadow:0 0 0 3px rgba(255,215,122,.35); } }
  .blane .eaten { position:absolute; right:44px; top:50%; transform:translateY(-50%); font-size:11px; font-weight:900; padding:2px 7px; border-radius:9px; background:#b3242f; color:#fff; animation:bfloat2 .4s ease both; animation-delay:var(--d,0s); white-space:nowrap; }
  @keyframes bfloat2 { from { opacity:0; transform:translateY(-50%) scale(.5); } to { opacity:1; transform:translateY(-50%) scale(1); } }
  .bcard { position:relative; aspect-ratio:.72; border-radius:7px; background:var(--bc,#f4ecd8); color:#2b2213; display:flex; flex-direction:column; align-items:center; justify-content:center; box-shadow:0 2px 0 rgba(0,0,0,.35), inset 0 0 0 2px rgba(255,255,255,.35); overflow:hidden; }
  .bcard .n { font-size:clamp(13px,4.4vw,20px); font-weight:900; line-height:1; letter-spacing:-.5px; }
  .bcard .hh { font-size:clamp(7px,2.2vw,10px); line-height:1; margin-top:2px; white-space:nowrap; }
  .bcard.h2 { --bc:#bfe0f7; } .bcard.h3 { --bc:#ffd08a; } .bcard.h5 { --bc:#ff9a9a; } .bcard.h7 { --bc:linear-gradient(160deg,#e3b5ff,#a35be6); color:#fff; box-shadow:0 0 10px rgba(195,120,255,.8), inset 0 0 0 2px rgba(255,255,255,.5); }
  .bcard.new { animation:bdrop .5s cubic-bezier(.2,1.4,.4,1) both; animation-delay:var(--d,0s); } @keyframes bdrop { from { opacity:0; transform:translateY(-30px) scale(1.3) rotate(-8deg); } }
  .bcard.who::after { content:attr(data-who); position:absolute; left:0; right:0; bottom:0; font-size:8px; background:rgba(0,0,0,.55); color:#fff; text-align:center; line-height:1.3; }
  .breveal { flex:none; display:flex; justify-content:center; gap:4px; padding:0 8px 4px; flex-wrap:wrap; }
  .breveal .rv { width:40px; text-align:center; font-size:11px; } .breveal .rv .bcard { width:40px; }
  .breveal .rv.ate .bcard { box-shadow:0 0 0 2px #e5636b, 0 0 12px rgba(229,99,107,.8); }
  .bhand { display:grid; grid-template-columns:repeat(5,1fr); gap:5px; margin:0 auto 6px; max-width:420px; }
  .bhand .bcard { cursor:pointer; transition:transform .15s, box-shadow .15s; aspect-ratio:auto; height:clamp(46px,11vw,62px); }
  .bhand .bcard .n { font-size:clamp(18px,5.6vw,26px); }
  .bhand .bcard.sel { transform:translateY(-7px); box-shadow:0 0 0 3px #ffd77a, 0 8px 16px rgba(0,0,0,.5); }
  .bhand .bcard.played { box-shadow:0 0 0 3px #8fe3a0; transform:translateY(-4px); } .bhand .bcard.dimc { opacity:.35; }
  .bx .sgo { background:linear-gradient(180deg,#ffe08a,#e0a83a); color:#3a2206; } .bx .sgo.danger { background:linear-gradient(180deg,#ff8a7a,#d13b3b); color:#fff; }
  .bx .sgo.timer { position:relative; overflow:hidden; } .bx .sgo.timer::before { content:''; position:absolute; left:0; top:0; bottom:0; width:100%; background:rgba(255,255,255,.28); transform-origin:left; animation:bcount var(--t,7s) linear forwards; } @keyframes bcount { to { transform:scaleX(0); } }
  .bx .sgo span { position:relative; }

  /* ===== 宝石商会：深色丝绒柜台 ===== */
  .gx2 { background:radial-gradient(ellipse at 50% 0%, #3b2350 0%, #1a1230 55%, #0d0a1c 100%); }
  .gx2 .sbar { background:linear-gradient(90deg,#4a2a12,#2a1846); } .gx2 .sbar b { color:#ffd36b; }
  .gem { --c:#ddd; display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; border-radius:50%; font-size:11px; font-weight:900; color:#fff; background:radial-gradient(circle at 35% 30%, rgba(255,255,255,.75), var(--c) 45%, rgba(0,0,0,.35) 100%); box-shadow:0 1px 2px rgba(0,0,0,.5); text-shadow:0 1px 1px rgba(0,0,0,.7); }
  .gem.sq { border-radius:4px; background:linear-gradient(160deg, rgba(255,255,255,.45), var(--c) 40%, rgba(0,0,0,.3)); }
  .c-w { --c:#e9e9ee; color:#333; text-shadow:none; } .c-u { --c:#2f6fe0; } .c-g { --c:#23a35a; } .c-r { --c:#d8343f; } .c-k { --c:#3b3340; } .c-y { --c:#f2b632; color:#4a2b00; text-shadow:none; }
  .gem.c-w, .gem.c-y { color:#333; }
  .gopp { flex:none; display:grid; gap:5px; padding:6px 7px 2px; } .gopp.c1 { grid-template-columns:1fr; } .gopp.c2 { grid-template-columns:1fr 1fr; } .gopp.c3 { grid-template-columns:repeat(3,1fr); }
  .gseat { position:relative; background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.14); border-radius:11px; padding:4px 6px; min-width:0; }
  .gseat.cur { border-color:#ffd36b; box-shadow:0 0 0 2px rgba(255,211,107,.3), 0 0 14px rgba(255,211,107,.25); }
  .gseat .top { display:flex; align-items:center; gap:4px; font-size:12px; white-space:nowrap; overflow:hidden; } .gseat .top .pt { margin-left:auto; font-size:17px; font-weight:900; color:#ffd36b; }
  .gseat .pw { display:flex; gap:2px; margin-top:3px; flex-wrap:wrap; } .gseat .pw .gem { width:15px; height:15px; font-size:9px; }
  .gseat .pw .pair { display:flex; flex-direction:column; gap:1px; align-items:center; }
  .gseat.act { animation:gglow 1.4s ease 1; } @keyframes gglow { 0%,100% { } 30% { background:rgba(255,211,107,.25); } }
  .gnob { flex:none; display:flex; gap:5px; justify-content:center; padding:4px 7px; }
  .gnoble { width:46px; height:44px; border-radius:9px; background:linear-gradient(160deg,#f7e3b4,#c79a54); color:#3a2206; position:relative; padding:3px; box-shadow:0 2px 6px rgba(0,0,0,.5); display:flex; flex-direction:column; }
  .gnoble .p { font-weight:900; font-size:14px; line-height:1; } .gnoble .face { position:absolute; right:3px; top:2px; font-size:16px; }
  .gnoble .nd { margin-top:auto; display:flex; gap:2px; } .gnoble .nd .gem { width:14px; height:16px; font-size:9px; }
  .gnoble.close { box-shadow:0 0 0 2px #8fe3a0, 0 2px 6px rgba(0,0,0,.5); }
  .gmkt { flex:1; min-height:0; display:grid; grid-template-rows:repeat(3,minmax(0,1fr)); align-content:center; gap:5px; padding:4px 7px; }
  .gtier { display:grid; grid-template-columns:.62fr repeat(4,1fr); gap:5px; min-height:0; max-height:31vw; }
  .gdeck { border-radius:9px; display:flex; flex-direction:column; align-items:center; justify-content:center; font-weight:900; font-size:12px; border:1px solid rgba(255,255,255,.25); cursor:pointer; }
  .gdeck.t1 { background:linear-gradient(160deg,#3d8a52,#1d4a2b); } .gdeck.t2 { background:linear-gradient(160deg,#c79a2c,#6e4d10); } .gdeck.t3 { background:linear-gradient(160deg,#3c6fd1,#1b2f6e); }
  .gdeck small { font-weight:400; opacity:.8; font-size:10px; } .gdeck.sel { box-shadow:0 0 0 3px #fff; }
  .gmc { position:relative; height:100%; min-height:0; border-radius:9px; padding:3px 4px; display:flex; flex-direction:column; cursor:pointer; background:linear-gradient(170deg, rgba(255,255,255,.95) 0 30%, #f4efe4 30%); color:#2b2213; box-shadow:0 2px 0 rgba(0,0,0,.4); transition:transform .15s, box-shadow .15s; overflow:hidden; }
  .gmc .band { position:absolute; left:0; right:0; top:0; height:30%; background:linear-gradient(160deg, rgba(255,255,255,.35), var(--c) 55%); }
  .gmc .hd { position:relative; display:flex; align-items:center; justify-content:space-between; } .gmc .hd .p { font-size:clamp(15px,4.6vw,20px); font-weight:900; color:#fff; text-shadow:0 1px 2px rgba(0,0,0,.8); }
  .gmc.cw .hd .p { color:#333; text-shadow:none; }
  .gmc .hd .gem { width:clamp(16px,4.6vw,20px); height:clamp(16px,4.6vw,20px); }
  .gmc .cost { margin-top:auto; display:grid; grid-template-columns:repeat(2,max-content); gap:1px 2px; } .gmc .cost .gem { width:clamp(14px,2.8vh,22px); height:clamp(14px,2.8vh,22px); font-size:clamp(9px,1.7vh,13px); }
  .gmc .gtag { position:absolute; right:2px; bottom:2px; font-size:9px; font-weight:900; padding:0 4px; border-radius:6px; }
  .gmc.can { box-shadow:0 0 0 2px #ffd36b, 0 0 12px rgba(255,211,107,.55); } .gmc.can .gtag { background:#ffd36b; color:#3a2206; }
  .gmc.near .gtag { background:rgba(0,0,0,.6); color:#fff; }
  .gmc.sel { transform:translateY(-5px) scale(1.04); box-shadow:0 0 0 3px #fff, 0 10px 20px rgba(0,0,0,.5); z-index:2; }
  .gmc.new { animation:gflip .6s ease both; } @keyframes gflip { from { transform:rotateY(90deg) scale(.8); opacity:0; } }
  .gmc.empty { background:rgba(255,255,255,.04); border:1px dashed rgba(255,255,255,.15); box-shadow:none; cursor:default; }
  .gbank { flex:none; display:flex; justify-content:center; gap:7px; padding:5px 7px 3px; }
  .gbank .chip { position:relative; display:flex; flex-direction:column; align-items:center; cursor:pointer; }
  .gbank .chip .gem { width:clamp(34px,10vw,44px); height:clamp(34px,10vw,44px); font-size:16px; border:2px dashed rgba(255,255,255,.35); transition:transform .15s; }
  .gbank .chip.off { opacity:.3; cursor:default; } .gbank .chip.gold { cursor:default; }
  .gbank .chip.sel .gem { transform:translateY(-6px); box-shadow:0 0 0 3px #fff, 0 8px 14px rgba(0,0,0,.5); }
  .gbank .chip .cnt { position:absolute; top:-6px; right:-6px; font-size:12px; font-weight:900; background:#fff; color:#222; border-radius:9px; padding:0 5px; }
  .gbank .chip.pulse .gem { animation:gpulse .8s ease 2; } @keyframes gpulse { 50% { transform:scale(1.18); } }
  .gme { flex:none; display:flex; align-items:center; gap:6px; padding:5px 8px; margin:0 7px 4px; border-radius:11px; background:rgba(255,255,255,.07); border:1px solid rgba(255,255,255,.14); }
  .gme.cur { border-color:#ffd36b; }
  .gme .pt { font-size:22px; font-weight:900; color:#ffd36b; line-height:1; text-align:center; } .gme .pt small { display:block; font-size:10px; font-weight:400; color:#f2ead6; opacity:.7; }
  .gme .cols { flex:1; display:flex; gap:4px; justify-content:space-around; }
  .gme .col { display:flex; flex-direction:column; align-items:center; gap:2px; font-size:10px; } .gme .col .gem { width:22px; height:22px; font-size:12px; }
  .gme .col.drop .gem.tk { cursor:pointer; animation:bpulse 1s infinite; box-shadow:0 0 0 2px #ff8a7a; }
  .gme .col .sum { font-size:10px; opacity:.75; }
  .gme .res { display:flex; gap:3px; } .gme .res .gmc { width:34px; height:48px; padding:2px; } .gme .res .gmc .cost .gem { width:11px; height:11px; font-size:8px; } .gme .res .gmc .hd .p { font-size:12px; } .gme .res .gmc .hd .gem { width:12px; height:12px; }
  .gx2 .sgo { background:linear-gradient(180deg,#ffe18a,#d79b2b); color:#3a2206; } .gx2 .sgo.alt { background:rgba(255,255,255,.12); color:#f2ead6; border:1px solid rgba(255,255,255,.3); }
  .gpay { display:inline-flex; gap:2px; vertical-align:middle; } .gpay .gem { width:16px; height:16px; font-size:10px; }
  @media (prefers-reduced-motion: reduce) { .sx *, .sfx { animation:none !important; transition:none !important; } }
  `;
  document.head.appendChild(h('style', { text: css }));

  const ava = (p, s) => (p.avatars && p.avatars[s]) || U.AVAS[s % U.AVAS.length];
  const nameOf = (p, s) => (p.names && p.names[s]) || (s + 1) + '号';
  function fxBanner(text, bg, color) {
    document.querySelectorAll('.sfx').forEach(e => e.remove());
    const el = h('div', { class: 'sfx lfx', style: 'background:' + bg + ';color:' + (color || '#fff') }, text);
    document.body.appendChild(el); setTimeout(() => el.remove(), 2300);
  }
  function logOverlay(log) {
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin' }, h('h2', { text: '📜 战报' }), h('div', { class: 'card log', style: 'max-height:none' }, log.slice().reverse().map(x => h('div', null, rt(x)))),
      h('button', { class: 'pri', style: 'width:100%', text: '回到牌桌', onclick: () => ov.remove() })));
    document.body.appendChild(ov);
  }
  function bar(p, title, sub) {
    return h('div', { class: 'sbar' }, h('b', { text: title }), sub ? h('span', { class: 'sub' }, rt(sub)) : null,       NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
      h('button', { class: 'qbtn', text: '📜', onclick: () => logOverlay(p.log) }),
      h('button', { class: 'qbtn', text: '📖 规则', onclick: () => U.rulesOverlay(p.gameId) }));
  }
  function finish(cls, parts) {
    show(h('div', { class: 'sx ' + cls }, parts));
    document.body.classList.add('fullgame');
  }

  // =====================================================================
  // 别吃牛头
  // =====================================================================
  const B = NMC.games.bull;
  const heads = B.heads;
  function bcard(c, o) {
    o = o || {};
    const hd = heads(c);
    const el = h('div', { class: 'bcard h' + hd + (o.cls ? ' ' + o.cls : ''), style: o.style || null },
      h('div', { class: 'n', text: String(c) }), h('div', { class: 'hh', text: hd <= 3 ? '🐮'.repeat(hd) : '🐮×' + hd }));
    if (o.who) { el.classList.add('who'); el.dataset.who = o.who; }
    if (o.onTap) el.addEventListener('click', o.onTap);
    return el;
  }
  function bullScreen(p) {
    const ui = S.ui, v = p.view, X = v.lx, me = X.me;
    const opts = v.options || [];
    const optKey = p.phase.phaseId + '|' + opts.map(o => o.id).join(',');
    if (ui.bKey !== optKey) { ui.bKey = optKey; ui.bSel = null; ui.bPend = false; }
    S.deadline = p.deadline;
    const send = ids => { if (ui.bPend) return; ui.bPend = true; p.onAct(ids); setTimeout(() => { ui.bPend = false; }, 1500); };
    const nmS = s => (s >= X.n ? '👻幽灵' : (s + 1) + '号');
    const tails = X.rows.map(r => r[r.length - 1]);
    const land = c => { let b = -1; tails.forEach((t, i) => { if (t < c && (b < 0 || t > tails[b])) b = i; }); return b; };
    const rowHeads = r => r.reduce((a, c) => a + heads(c), 0);
    // 每排“收哪些牌”：比末尾大、又小于下一个更大的末尾
    const ranges = tails.map(t => { const up = tails.filter(x => x > t); return [t + 1, up.length ? Math.min(...up) - 1 : X.max]; });
    const isShow = X.phase === 'show', isPick = X.phase === 'pick', isPlay = X.phase === 'play';
    const evNew = (isShow || isPick) && ui.bEvn !== X.evn + '|' + X.phase;
    if (evNew) ui.bEvn = X.evn + '|' + X.phase;
    const ateBy = {}; X.ev.forEach(e => { if (e.ate) ateBy[e.s] = (ateBy[e.s] || 0) + e.ate; });
    if (evNew && isShow && ateBy[me]) { fxBanner('😱 你吃了 ' + ateBy[me] + ' 头牛', 'linear-gradient(180deg,#d13b3b,#7a1520)'); if (navigator.vibrate) try { navigator.vibrate([60, 40, 90]); } catch (e) { /* 不支持 */ } }
    else if (evNew && isShow && X.played && !Object.keys(ateBy).length) fxBanner('🌿 这轮没人吃牛', 'linear-gradient(180deg,#4caf6a,#1d5a32)');

    // 计分条
    const seats = [...Array(X.N).keys()];
    const score = h('div', { class: 'bscore' }, seats.map(s => {
      const ghost = s >= X.n;
      const acted = !ghost && X.acted[s];
      const stt = isPlay && !ghost ? h('span', { class: 'stt' + (acted ? '' : ' wait'), text: acted ? '✓' : '💭' }) : isShow && !ghost && acted ? h('span', { class: 'stt', text: '👌' }) : null;
      return h('div', { class: 'bchip' + (s === me ? ' me' : '') + ((isShow || isPick) && ateBy[s] ? ' ate' : '') },
        h('div', { class: 'av', text: ghost ? '👻' : ava(p, s) }),
        h('div', { class: 'nm', text: ghost ? '幽灵' : s === me ? '你' : nameOf(p, s) }),
        h('div', { class: 'hd' }, String(X.bulls[s]), h('small', { text: '/' + X.limit })),
        h('div', { class: 'mt' }, h('i', { style: 'width:' + Math.min(100, X.bulls[s] / X.limit * 100) + '%' })),
        stt, (isShow || isPick) && X.played ? h('span', { class: 'pl', text: String(X.played[s]) }) : null,
        evNew && ateBy[s] ? h('span', { class: 'plus', text: '+' + ateBy[s] + '🐮' }) : null);
    }));

    // 牌桌四排
    const sel = ui.bSel;
    const landRow = isPlay && sel ? land(sel) : -2;
    const minH = Math.min(...X.rows.map(rowHeads));
    const myPick = isPick && X.pick && X.pick.s === me && v.canAct;
    const order = X.played ? seats.map(s => ({ s, c: X.played[s] })).sort((a, b) => a.c - b.c) : [];
    const delayOf = c => { const k = order.findIndex(o => o.c === c); return k < 0 ? 0 : k * 0.35; };
    const placedNow = new Map(); X.ev.forEach(e => placedNow.set(e.c, e.s));
    const lanes = X.rows.map((r, i) => {
      const hh = rowHeads(r), full = r.length >= 5;
      const evAte = X.ev.filter(e => e.row === i && e.ate);
      const lane = h('div', { class: 'blane' + (full ? ' full' : '') + (landRow === i ? ' land' : '') + (myPick ? ' pickable' + (hh === minH ? ' best' : '') : ''), onclick: myPick ? () => send(['r' + i]) : null },
        h('div', { class: 'rng' }, h('b', { text: '#' + (i + 1) }), ranges[i][0] <= ranges[i][1] ? ranges[i][0] + '~' + ranges[i][1] : '—'),
        h('div', { class: 'slots' }, [0, 1, 2, 3, 4, 5].map(k => {
          const c = r[k];
          if (c !== undefined) {
            const isNew = (isShow || isPick) && placedNow.has(c);
            return bcard(c, { cls: isNew && evNew ? 'new' : '', style: isNew && evNew ? '--d:' + delayOf(c) + 's' : null, who: isNew ? nmS(placedNow.get(c)) : null });
          }
          return h('div', { class: 'slot' + (k === 5 ? ' skull' : ''), text: k === 5 ? '💀' : '' });
        })),
        h('div', { class: 'tot' }, String(hh), h('small', { text: '头' })),
        evAte.map(e => h('span', { class: 'eaten', style: '--d:' + (evNew ? delayOf(e.c) : 0) + 's', text: nmS(e.s) + ' 吃' + e.ate + '🐮' })));
      return lane;
    });
    const board = h('div', { class: 'bboard' }, lanes);

    // 亮牌顺序条
    const reveal = (isShow || isPick) && X.played ? h('div', { class: 'breveal' }, order.map(o => h('div', { class: 'rv' + (ateBy[o.s] ? ' ate' : '') }, bcard(o.c), h('div', { text: o.s === me ? '你' : nmS(o.s) })))) : null;

    // 底部
    let prompt = '', action = null, hand = null;
    if (X.phase === 'over') prompt = '本局结束';
    else if (isPlay) {
      const mine = X.mine;
      if (mine === null && v.canAct && sel === null) prompt = '点一张牌，看它会落到哪一排';
      hand = h('div', { class: 'bhand' }, X.hand.map(c => bcard(c, {
        cls: mine === c ? 'played' : mine !== null ? 'dimc' : sel === c ? 'sel' : '',
        onTap: mine !== null || !v.canAct ? null : () => { ui.bSel = sel === c ? null : c; p.rerender(); } })));
      const waitN = X.acted.filter(x => !x).length;
      if (mine !== null) prompt = '已暗出 {b:' + mine + '}，等 ' + waitN + ' 人出牌…';
      else if (sel !== null) {
        const L = land(sel);
        if (L < 0) prompt = '{y:' + sel + ' 比每排末尾都小}，结算时要{r:选一排整排吃掉}（除非有人更小）';
        else if (X.rows[L].length >= 5) prompt = '{r:危险！}' + sel + ' 现在会成为第' + (L + 1) + '排第6张，吃掉 {r:' + rowHeads(X.rows[L]) + ' 头}';
        else prompt = sel + ' 现在会接在{g:第' + (L + 1) + '排}（第' + (X.rows[L].length + 1) + '张）。别人出牌可能改变落点。';
        const danger = L < 0 || X.rows[L].length >= 5;
        action = h('button', { class: 'sgo' + (danger ? ' danger' : ''), text: '暗出 ' + sel, onclick: () => send(['c' + sel]) });
      }
    } else if (isPick) {
      const it = X.pick;
      if (myPick) prompt = '你的 {b:' + it.c + '} 比每排末尾都小：{y:点一排整排吃掉}，' + it.c + ' 成为新开头（绿框最少）';
      else prompt = '等 ' + (it.s === me ? '你' : nmS(it.s) + ' ' + nameOf(p, it.s)) + ' 选择吃哪一排…';
      hand = X.hand.length ? h('div', { class: 'bhand' }, X.hand.map(c => bcard(c, { cls: 'dimc' }))) : null;
    } else if (isShow) {
      const done = X.acted.filter(Boolean).length;
      const mineDone = X.acted[me];
      prompt = X.hand.length ? '下一张很快开始…' : '这一手打完了，马上计分';
      if (p.onEarly) action = h('button', { class: 'sgo timer', style: '--t:' + X.showSec + 's', disabled: mineDone, onclick: p.onEarly }, h('span', { text: (mineDone ? '等其他人' : '继续') + '（' + done + '/' + X.n + '）' }));
      else if (p.localNext) action = h('button', { class: 'sgo', text: '继续', onclick: p.localNext });
      hand = X.hand.length ? h('div', { class: 'bhand' }, X.hand.map(c => bcard(c, { cls: 'dimc' }))) : null;
    }
    const dock = h('div', { class: 'sdock' }, hand, h('div', { class: 'sprompt' }, rt(prompt)), action);
    finish('bx', [bar(p, '🐮 第' + X.deal + '手 · ' + X.round + '/10', (X.ghost ? '👻幽灵一起出牌 · ' : '') + '吃到' + X.limit + '头结束'), score, board, reveal, dock]);
    U.tickTimer();
  }

  // =====================================================================
  // 宝石商会
  // =====================================================================
  const GM = NMC.games.gems;
  const COL = ['w', 'u', 'g', 'r', 'k'], ALL = COL.concat(['y']);
  const CN = GM.CN;
  const gem = (c, n, sq) => h('span', { class: 'gem c-' + c + (sq ? ' sq' : ''), text: n === undefined || n === null ? '' : String(n) });
  function needOf(seat, card) { let gold = 0; const pay = {}; COL.forEach(c => { const n = Math.max(0, (card.cost[c] || 0) - seat.bon[c]); const use = Math.min(n, seat.tok[c]); if (use) pay[c] = use; gold += n - use; }); if (gold) pay.y = gold; return { pay, short: Math.max(0, gold - seat.tok.y) }; }
  function gmc(card, o) {
    o = o || {};
    if (!card) return h('div', { class: 'gmc empty' });
    const el = h('div', { class: 'gmc c' + card.b + (o.cls ? ' ' + o.cls : ''), style: '--c:var(--g' + card.b + ')' },
      h('div', { class: 'band c-' + card.b }),
      h('div', { class: 'hd' }, h('span', { class: 'p', text: card.p ? String(card.p) : '' }), gem(card.b)),
      h('div', { class: 'cost' }, COL.filter(c => card.cost[c]).map(c => gem(c, card.cost[c]))),
      o.tag ? h('span', { class: 'gtag', text: o.tag }) : null);
    if (o.onTap) el.addEventListener('click', o.onTap);
    U.longPress(el, () => toast(CN[card.b] + '宝石卡：价格 ' + COL.filter(c => card.cost[c]).map(c => CN[c] + card.cost[c]).join('、') + '，买下后永久给你 1 颗' + CN[card.b] + '折扣' + (card.p ? '，得 ' + card.p + ' 分' : '')));
    return el;
  }
  function gemsScreen(p) {
    const ui = S.ui, v = p.view, X = v.lx, me = X.me, my = X.seats[me];
    const opts = v.options || [];
    const myTurn = v.canAct && X.cur === me;
    S.deadline = p.deadline;
    const turnKey = p.phase.phaseId;
    if (ui.gKey !== turnKey) { ui.gKey = turnKey; ui.gSel = { tok: [], card: null }; ui.gq = null; ui.gPend = false; }
    const sel = ui.gSel;
    const send = ids => { if (ui.gPend) return; ui.gPend = true; p.onAct(ids); setTimeout(() => { ui.gPend = false; }, 1200); };
    // 两步操作：先选行动，界面收到新画面后自动发第二步
    const seq = (first, then) => { ui.gq = { want: first, ids: then }; ui.gPend = false; send([first]); };
    if (ui.gq && myTurn && X.step === ui.gq.want) { const q = ui.gq; ui.gq = null; setTimeout(() => { ui.gPend = false; send(q.ids); }, 0); }
    else if (ui.gq && myTurn && X.step === null && !ui.gPend) ui.gq = null;

    // 新事件动画
    const E = X.ev;
    const evNew = E && ui.gEv !== E.id;
    if (evNew) {
      ui.gEv = E.id;
      if (E.noble !== undefined) fxBanner('👑 贵客来访！' + (E.s === me ? '你' : (E.s + 1) + '号') + ' +3分', 'linear-gradient(180deg,#f7e3b4,#c79a54)', '#3a2206');
      else if (E.kind === 'buy' && E.card.p >= 3) fxBanner('💎 ' + (E.s === me ? '你' : (E.s + 1) + '号') + ' 买下 ' + E.card.p + ' 分大卡', 'linear-gradient(180deg,#6e44b8,#2a1846)');
    }
    const pulseCols = evNew && E && E.g ? Object.keys(E.g) : [];

    // 对手
    const opps = [...Array(X.n).keys()].filter(s => s !== me);
    const seatTile = s => {
      const st = X.seats[s];
      return h('div', { class: 'gseat' + (X.cur === s && X.phase === 'turn' ? ' cur' : '') + (evNew && E && E.s === s ? ' act' : '') },
        h('div', { class: 'top' }, h('span', { text: ava(p, s) }), h('span', { text: nameOf(p, s) }), st.res ? h('span', { text: '📌' + st.res }) : null, h('span', { class: 'pt', text: String(st.pts) })),
        h('div', { class: 'pw' }, ALL.filter(c => c === 'y' ? st.tok.y : st.bon[c] || st.tok[c]).map(c => h('span', { class: 'pair' }, c === 'y' ? null : gem(c, st.bon[c] || '', true), gem(c, st.tok[c] || (c === 'y' ? 0 : ''))))));
    };
    const top = h('div', { class: 'gopp c' + Math.min(3, opps.length) }, opps.map(seatTile));

    // 贵客
    const nobles = h('div', { class: 'gnob' }, X.nobles.map(nb => {
      const miss = COL.reduce((a, c) => a + Math.max(0, (nb.need[c] || 0) - my.bon[c]), 0);
      const el = h('div', { class: 'gnoble' + (miss <= 2 ? ' close' : '') }, h('span', { class: 'p', text: '+' + nb.p }), h('span', { class: 'face', text: '👑' }),
        h('div', { class: 'nd' }, COL.filter(c => nb.need[c]).map(c => gem(c, nb.need[c], true))));
      el.addEventListener('click', () => toast('贵客：你买的卡里' + COL.filter(c => nb.need[c]).map(c => CN[c] + nb.need[c] + '张').join('、') + '时自动来访 +3分。你还差 ' + miss + ' 张。'));
      return el;
    }));

    // 市场
    const isSel = (from, l, i) => sel.card && sel.card.from === from && sel.card.l === l && sel.card.i === i;
    const tapCard = (from, l, i) => { if (!myTurn || X.step) return; sel.tok = []; sel.card = isSel(from, l, i) ? null : { from, l, i }; p.rerender(); };
    const market = h('div', { class: 'gmkt' }, [2, 1, 0].map(l => h('div', { class: 'gtier' },
      h('div', { class: 'gdeck t' + (l + 1) + (isSel('d', l, -1) ? ' sel' : ''), onclick: X.decks[l] ? () => tapCard('d', l, -1) : null }, h('span', { text: '●'.repeat(l + 1) }), h('small', { text: '余' + X.decks[l] })),
      [0, 1, 2, 3].map(i => {
        const c = X.market[l][i];
        if (!c) return gmc(null);
        const nd = needOf(my, c);
        const fresh = evNew && E && (E.kind === 'buy' || E.kind === 'res') && E.from === 'm' && E.at[0] === l && E.at[1] === i;
        return gmc(c, { cls: (nd.short === 0 ? 'can' : nd.short <= 2 ? 'near' : '') + (isSel('m', l, i) ? ' sel' : '') + (fresh ? ' new' : ''), tag: nd.short === 0 ? '可买' : nd.short <= 2 ? '差' + nd.short : '', onTap: () => tapCard('m', l, i) });
      }))));

    // 宝石库
    const availCols = COL.filter(c => X.bank[c] > 0);
    const need3 = Math.min(3, availCols.length);
    const tapTok = c => {
      if (!myTurn || X.step) return;
      sel.card = null;
      const t = sel.tok, has = t.includes(c);
      if (t.length === 2 && t[0] === c && t[1] === c) sel.tok = [];
      else if (has && t.length === 1 && X.bank[c] >= 4) sel.tok = [c, c];
      else if (has) sel.tok = t.filter(x => x !== c);
      else if (t.length === 2 && t[0] === t[1]) sel.tok = [c];
      else if (t.length < 3) sel.tok = t.concat([c]);
      else return toast('最多拿3种不同颜色');
      p.rerender();
    };
    const bank = h('div', { class: 'gbank' }, ALL.map(c => {
      const k = sel.tok.filter(x => x === c).length;
      return h('div', { class: 'chip' + (c === 'y' ? ' gold' : X.bank[c] ? '' : ' off') + (k ? ' sel' : '') + (pulseCols.includes(c) ? ' pulse' : ''), onclick: c === 'y' || !X.bank[c] ? () => c === 'y' && toast('金色万能宝石只能通过“预留”拿到，买卡时可以当任何颜色用') : () => tapTok(c) },
        gem(c, k ? '✓' + (k > 1 ? k : '') : ''), h('span', { class: 'cnt', text: String(X.bank[c]) }));
    }));

    // 我的柜台
    const drop = myTurn && X.step === 'drop';
    const meTile = h('div', { class: 'gme' + (X.cur === me ? ' cur' : '') },
      h('div', { class: 'pt' }, String(my.pts), h('small', { text: '/' + X.goal + '分' })),
      h('div', { class: 'cols' }, ALL.map(c => h('div', { class: 'col' + (drop && my.tok[c] ? ' drop' : '') },
        c === 'y' ? h('span', { class: 'sum', text: '金' }) : gem(c, my.bon[c], true),
        h('span', { class: 'gem tk c-' + c, text: String(my.tok[c]), onclick: drop && my.tok[c] ? () => send(['x' + c]) : null }),
        c === 'y' ? null : h('span', { class: 'sum', text: '=' + (my.bon[c] + my.tok[c]) })))),
      X.myRes.length ? h('div', { class: 'res' }, X.myRes.map((c, i) => { const nd = needOf(my, c); return gmc(c, { cls: (nd.short === 0 ? 'can' : '') + (isSel('r', 0, i) ? ' sel' : ''), onTap: () => tapCard('r', 0, i) }); })) : null);

    // 底部操作
    let prompt = '', btns = [];
    const total = ALL.reduce((a, c) => a + my.tok[c], 0);
    if (X.phase === 'over') prompt = '对局结束';
    else if (!myTurn) prompt = '等 ' + (X.cur + 1) + '号 ' + nameOf(p, X.cur) + ' 行动…' + (X.last ? '　{r:最后一圈}' : '');
    else if (drop) prompt = '{r:手上超过10颗}：点你柜台上闪动的宝石还回去（还要还 ' + (total - 10) + ' 颗）';
    else if (X.step) { prompt = '处理中…'; btns.push(h('button', { class: 'sgo alt', text: '↩ 重新选', onclick: () => { ui.gq = null; send(['back']); } })); }
    else if (sel.tok.length) {
      const dbl = sel.tok.length === 2 && sel.tok[0] === sel.tok[1];
      const ok = dbl || (sel.tok.length === need3);
      prompt = dbl ? '拿 2 颗' + CN[sel.tok[0]] + '宝石' : ok ? '拿这 ' + sel.tok.length + ' 种颜色各 1 颗' : '再选 ' + (need3 - sel.tok.length) + ' 种不同颜色（或再点一次同色拿2颗，库里要≥4）';
      if (total + sel.tok.length > 10 && ok) prompt += '　{y:拿完要还回 ' + (total + sel.tok.length - 10) + ' 颗}';
      btns.push(h('button', { class: 'sgo alt', text: '清空', onclick: () => { sel.tok = []; p.rerender(); } }));
      btns.push(h('button', { class: 'sgo', disabled: !ok, onclick: () => (dbl ? seq('take2', ['d' + sel.tok[0]]) : seq('take3', sel.tok.map(c => 'g' + c))) }, '拿取 ', h('span', { class: 'gpay' }, sel.tok.map(c => gem(c)))));
    } else if (sel.card) {
      const sc = sel.card;
      const card = sc.from === 'm' ? X.market[sc.l][sc.i] : sc.from === 'r' ? X.myRes[sc.i] : null;
      const canRes = my.res < 3 && sc.from !== 'r';
      if (card) {
        const nd = needOf(my, card);
        prompt = nd.short ? '还差 ' + nd.short + ' 颗宝石才能买' + (canRes ? '，可以先预留' : '') : '付出后得到 1 颗永久' + CN[card.b] + '折扣' + (card.p ? '和 ' + card.p + ' 分' : '');
        if (!nd.short) btns.push(h('button', { class: 'sgo', onclick: () => seq('buy', [sc.from === 'm' ? 'bm' + sc.l + '_' + sc.i : 'br' + sc.i]) }, '买下 ', h('span', { class: 'gpay' }, Object.keys(nd.pay).map(c => gem(c, nd.pay[c]))), Object.keys(nd.pay).length ? null : '（免费）'));
      } else prompt = '盲抽 ' + '●'.repeat(sc.l + 1) + ' 级牌堆顶的一张作为预留';
      if (canRes) btns.push(h('button', { class: 'sgo' + (card && !needOf(my, card).short ? ' alt' : ''), onclick: () => seq('res', [sc.from === 'm' ? 'rm' + sc.l + '_' + sc.i : 'rd' + sc.l]) }, '预留' + (X.bank.y ? ' +' : ''), X.bank.y ? gem('y') : null));
      else if (sc.from !== 'r') prompt += '（预留已满3张）';
    } else {
      prompt = '{y:你的回合}：点宝石拿取，或点一张卡买下/预留' + (X.last ? '　{r:最后一圈！}' : '');
      if (opts.some(o => o.id === 'pass')) btns.push(h('button', { class: 'sgo alt', text: '没事可做，跳过', onclick: () => send(['pass']) }));
    }
    const dock = h('div', { class: 'sdock' }, h('div', { class: 'sprompt' }, rt(prompt)), btns.length ? h('div', { class: 'sbtns' }, btns) : null);
    finish('gx2', [bar(p, '💎 ' + (myTurn ? '你的回合' : '轮到 ' + (X.cur + 1) + '号'), '先到' + X.goal + '分，打完这圈结束' + (X.last ? ' · {r:最后一圈}' : '')), top, nobles, market, bank, meTile, dock]);
    U.tickTimer();
  }

  NMC.screens = NMC.screens || {};
  NMC.screens.bull = bullScreen;
  NMC.screens.gems = gemsScreen;
})();
