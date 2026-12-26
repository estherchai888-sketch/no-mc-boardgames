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
  .bghost { position:fixed; z-index:40; pointer-events:none; margin:0; }
  .bghost.drag { box-shadow:0 14px 30px rgba(0,0,0,.6), 0 0 0 3px #ffd77a; transition:box-shadow .15s; } .bghost.drag.armed { box-shadow:0 14px 30px rgba(0,0,0,.6), 0 0 0 3px #8fe3a0, 0 0 22px rgba(143,227,160,.7); }
  .bhand .bcard.lifted { opacity:.25; }
  .bboard.dropzone { position:relative; } .bboard.dropzone::before { content:attr(data-tip); position:absolute; left:8px; right:8px; top:2px; text-align:center; font-size:12px; font-weight:900; color:#10231a; background:#ffd77a; border-radius:8px; padding:2px 6px; z-index:3; }
  .bboard.dropzone .blane { border-style:dashed; }
  .bchip .bback { position:absolute; left:4px; top:-6px; width:16px; height:22px; border-radius:3px; background:repeating-linear-gradient(45deg,#7a1f2e 0 3px,#a8323f 3px 6px); box-shadow:0 0 0 1.5px #f4ecd8, 0 2px 3px rgba(0,0,0,.5); font-size:9px; font-weight:900; color:#2b2213; display:flex; align-items:center; justify-content:center; }
  .bchip .bback.mine { background:#f4ecd8; }
  .bchip .bback.thrown { animation:bthrow .45s cubic-bezier(.2,1.3,.4,1) both; } @keyframes bthrow { from { transform:translate(10px,40px) rotate(-30deg) scale(1.6); opacity:0; } }
  .bhand .bcard.played { box-shadow:0 0 0 3px #8fe3a0; transform:translateY(-4px); } .bhand .bcard.dimc { opacity:.35; }
  .bx .sgo { background:linear-gradient(180deg,#ffe08a,#e0a83a); color:#3a2206; } .bx .sgo.danger { background:linear-gradient(180deg,#ff8a7a,#d13b3b); color:#fff; }
  .bx .sgo.timer { position:relative; overflow:hidden; } .bx .sgo.timer::before { content:''; position:absolute; left:0; top:0; bottom:0; width:100%; background:rgba(255,255,255,.28); transform-origin:left; animation:bcount var(--t,7s) linear forwards; } @keyframes bcount { to { transform:scaleX(0); } }
  .bx .sgo span { position:relative; }

  /* ===== 宝石商会：珠宝行柜台。卡=明码标价的大宝石，币=有名字的纸钞，贵客=VIP卡 ===== */
  .gx2 { background:radial-gradient(ellipse at 50% 0%, #3b2350 0%, #1a1230 55%, #0d0a1c 100%); }
  .gx2 .sbar { background:linear-gradient(90deg,#4a2a12,#2a1846); } .gx2 .sbar b { color:#ffd36b; }
  .c-w { --c1:#ffffff; --c2:#cfd9ee; --c3:#8796b5; --bill:#eef1f7; --ink:#3a4256; }
  .c-u { --c1:#9cc4ff; --c2:#2f6fe0; --c3:#163f91; --bill:#3d79e0; --ink:#fff; }
  .c-g { --c1:#8ff0b8; --c2:#1fa35a; --c3:#0d5c31; --bill:#2a9a5c; --ink:#fff; }
  .c-r { --c1:#ffa0a8; --c2:#d8343f; --c3:#7a1018; --bill:#d23e48; --ink:#fff; }
  .c-k { --c1:#a99bb8; --c2:#3b3340; --c3:#141018; --bill:#3b3340; --ink:#fff; }
  .c-y { --c1:#fff2b0; --c2:#f2b632; --c3:#8a5a00; --bill:#f0b733; --ink:#4a2b00; }
  /* 大宝石 */
  .gemi { position:relative; display:inline-block; width:var(--gs,30px); height:calc(var(--gs,30px) * .9); flex:none; }
  .gemi svg { width:100%; height:100%; display:block; filter:drop-shadow(0 2px 3px rgba(0,0,0,.55)); overflow:visible; }
  .gemi.shine::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg, transparent 35%, rgba(255,255,255,.85) 50%, transparent 65%); background-size:250% 100%; -webkit-mask:var(--gm) center/100% 100% no-repeat; mask:var(--gm) center/100% 100% no-repeat; animation:gsweep 3.2s ease-in-out infinite; animation-delay:var(--sd,0s); mix-blend-mode:screen; }
  @keyframes gsweep { 0%,55% { background-position:150% 0; } 85%,100% { background-position:-60% 0; } }
  .gemi .tw { position:absolute; width:7px; height:7px; color:#fff; font-size:8px; line-height:7px; text-align:center; animation:gtw 2.4s ease-in-out infinite; animation-delay:var(--td,0s); text-shadow:0 0 4px #fff; pointer-events:none; }
  @keyframes gtw { 0%,60%,100% { opacity:0; transform:scale(.3) rotate(0); } 75% { opacity:1; transform:scale(1.1) rotate(45deg); } }
  .gemi .n { position:absolute; right:-6px; bottom:-4px; min-width:15px; height:15px; border-radius:8px; background:#fff; color:#222; font-size:10px; font-weight:900; line-height:15px; text-align:center; padding:0 3px; box-shadow:0 1px 2px rgba(0,0,0,.5); }
  /* 纸钞 */
  .bill { position:relative; display:inline-flex; align-items:center; justify-content:center; gap:2px; height:var(--bh,15px); min-width:calc(var(--bh,15px) * 1.9); padding:0 3px; border-radius:3px; background:linear-gradient(135deg, rgba(255,255,255,.35), transparent 45%), var(--bill); color:var(--ink); font-size:calc(var(--bh,15px) * .62); font-weight:900; line-height:1; white-space:nowrap; box-shadow:inset 0 0 0 1px rgba(255,255,255,.55), inset 0 0 0 2.5px var(--bill), inset 0 0 0 3px rgba(0,0,0,.18), 0 1px 2px rgba(0,0,0,.45); }
  .bill.c-y { background:linear-gradient(135deg, #fff6c8, #f0b733 50%, #c98a12); }
  .bill.big { --bh:32px; min-width:54px; flex-direction:column; gap:0; padding:0 4px; border-radius:5px; }
  .bill.big .bn { font-size:13px; } .bill.big .bv { font-size:9px; font-weight:700; opacity:.85; }
  .bill.big::before, .bill.big::after { content:'✦'; position:absolute; top:2px; font-size:7px; opacity:.6; } .bill.big::before { left:3px; } .bill.big::after { right:3px; }
  .gopp { flex:none; display:grid; gap:5px; padding:6px 7px 2px; } .gopp.c1 { grid-template-columns:1fr; } .gopp.c2 { grid-template-columns:1fr 1fr; } .gopp.c3 { grid-template-columns:repeat(3,1fr); }
  .gseat { position:relative; background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.14); border-radius:11px; padding:4px 6px; min-width:0; }
  .gseat.cur { border-color:#ffd36b; box-shadow:0 0 0 2px rgba(255,211,107,.3), 0 0 14px rgba(255,211,107,.25); }
  .gseat .top { display:flex; align-items:center; gap:4px; font-size:12px; white-space:nowrap; overflow:hidden; } .gseat .top .pt { margin-left:auto; font-size:17px; font-weight:900; color:#ffd36b; } .gseat .top .pt small { font-size:10px; }
  .gseat .pw { display:flex; gap:5px; margin-top:3px; flex-wrap:wrap; align-items:center; } .gseat .pw .gemi { --gs:15px; } .gseat .pw .gemi .n { font-size:8px; min-width:11px; height:11px; line-height:11px; right:-5px; bottom:-3px; }
  .gseat .pw .bill { --bh:12px; } .gseat .pw small { font-size:10px; opacity:.6; }
  .gseat.act { animation:gglow 1.4s ease 1; } @keyframes gglow { 30% { background:rgba(255,211,107,.25); } }
  .gnob { flex:none; display:flex; gap:5px; justify-content:center; padding:4px 7px; }
  .vip { width:68px; height:46px; border-radius:7px; position:relative; padding:3px 5px; display:flex; flex-direction:column; color:#f6dc8e; background:linear-gradient(135deg,#2a2018 0%,#0d0a08 60%,#2a2018 100%); box-shadow:inset 0 0 0 1px #c9a44c, 0 2px 6px rgba(0,0,0,.6); overflow:hidden; cursor:pointer; }
  .vip::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg, transparent 40%, rgba(255,230,160,.35) 50%, transparent 60%); background-size:250% 100%; animation:gsweep 4.5s ease-in-out infinite; }
  .vip .vh { display:flex; justify-content:space-between; align-items:baseline; font-weight:900; } .vip .vh b { font-size:12px; letter-spacing:1px; font-style:italic; background:linear-gradient(180deg,#fff3c4,#c9962c); -webkit-background-clip:text; background-clip:text; color:transparent; } .vip .vh span { font-size:11px; color:#ffd36b; }
  .vip .nd { margin-top:auto; display:flex; gap:5px; } .vip .nd .gemi { --gs:13px; } .vip .nd .gemi .n { font-size:8px; min-width:10px; height:10px; line-height:10px; right:-6px; bottom:-3px; }
  .vip.close { box-shadow:inset 0 0 0 1px #c9a44c, 0 0 0 2px #8fe3a0, 0 2px 6px rgba(0,0,0,.6); }
  .vip .ok { position:absolute; right:3px; bottom:2px; font-size:9px; color:#8fe3a0; font-weight:900; }
  .gmkt { flex:1; min-height:0; display:grid; grid-template-rows:repeat(3,minmax(0,1fr)); align-content:center; gap:5px; padding:4px 7px; }
  .gtier { display:grid; grid-template-columns:.55fr repeat(4,1fr); gap:5px; min-height:0; max-height:33vw; }
  .gdeck { border-radius:9px; display:flex; flex-direction:column; align-items:center; justify-content:center; font-weight:900; font-size:11px; border:1px solid rgba(255,255,255,.25); cursor:pointer; text-align:center; line-height:1.2; }
  .gdeck.t1 { background:linear-gradient(160deg,#3d8a52,#1d4a2b); } .gdeck.t2 { background:linear-gradient(160deg,#c79a2c,#6e4d10); } .gdeck.t3 { background:linear-gradient(160deg,#3c6fd1,#1b2f6e); }
  .gdeck small { font-weight:400; opacity:.8; font-size:9px; } .gdeck.sel { box-shadow:0 0 0 3px #fff; }
  .gmc { position:relative; height:100%; min-height:0; border-radius:9px; padding:3px; display:flex; flex-direction:column; align-items:center; cursor:pointer; overflow:hidden; color:#f2ead6;
    background:radial-gradient(ellipse at 50% 35%, rgba(255,255,255,.16), transparent 60%), linear-gradient(180deg,#2c2140,#17112a); border:1px solid rgba(255,255,255,.16); transition:transform .15s, box-shadow .15s; }
  .gmc .gemi { --gs:clamp(24px,5vh,44px); margin-top:auto; }
  .gmc .pts { position:absolute; left:3px; top:3px; font-size:clamp(10px,1.7vh,13px); font-weight:900; color:#3a2206; background:linear-gradient(180deg,#ffe58f,#e0a83a); border-radius:6px; padding:0 4px; line-height:1.35; box-shadow:0 1px 2px rgba(0,0,0,.5); z-index:1; }
  .gmc .eff { font-size:clamp(8px,1.35vh,10px); opacity:.85; white-space:nowrap; margin:1px 0 2px; }
  .gmc .tagp { margin-top:auto; width:100%; position:relative; background:#f7f1e1; color:#3a2a10; border-radius:5px 5px 7px 7px; padding:6px 2px 2px; display:flex; flex-wrap:wrap; gap:2px; justify-content:center; }
  .gmc .tagp::before { content:'标价'; position:absolute; top:-6px; left:50%; transform:translateX(-50%); font-size:8px; font-weight:900; background:#b8863b; color:#fff; padding:0 4px; border-radius:4px; line-height:1.3; }
  .gmc .tagp .bill { --bh:clamp(12px,2.1vh,16px); min-width:0; padding:0 3px; }
  .gmc .gtag { position:absolute; right:3px; top:3px; font-size:9px; font-weight:900; padding:0 4px; border-radius:6px; z-index:1; }
  .gmc.can { border-color:#ffd36b; box-shadow:0 0 0 1.5px #ffd36b, 0 0 14px rgba(255,211,107,.55); } .gmc.can .gtag { background:#ffd36b; color:#3a2206; }
  .gmc.near .gtag { background:rgba(255,255,255,.18); color:#fff; }
  .gmc.sel { transform:translateY(-5px) scale(1.04); box-shadow:0 0 0 3px #fff, 0 10px 20px rgba(0,0,0,.5); z-index:2; }
  .gmc.new { animation:gflip .6s ease both; } @keyframes gflip { from { transform:rotateY(90deg) scale(.8); opacity:0; } }
  .gmc.empty { background:rgba(255,255,255,.04); border:1px dashed rgba(255,255,255,.15); box-shadow:none; cursor:default; }
  .gbank { flex:none; display:flex; justify-content:center; gap:5px; padding:6px 7px 3px; }
  .gbank .chip { position:relative; cursor:pointer; transition:transform .15s; flex:1 1 0; min-width:0; max-width:62px; } .gbank .chip .bill.big { width:100%; min-width:0; padding:0 2px; }
  .gbank .chip.off { opacity:.3; cursor:default; } .gbank .chip.gold { cursor:help; }
  .gbank .chip.sel { transform:translateY(-6px); } .gbank .chip.sel .bill { box-shadow:0 0 0 2.5px #fff, 0 8px 14px rgba(0,0,0,.5); }
  .gbank .chip .cnt { position:absolute; top:-7px; right:-5px; font-size:11px; font-weight:900; background:#fff; color:#222; border-radius:9px; padding:0 5px; line-height:15px; box-shadow:0 1px 2px rgba(0,0,0,.5); }
  .gbank .chip .pick { position:absolute; bottom:-6px; left:50%; transform:translateX(-50%); font-size:10px; font-weight:900; background:#ffd36b; color:#3a2206; border-radius:8px; padding:0 5px; line-height:14px; }
  .gbank .chip.pulse { animation:gpulse .8s ease 2; } @keyframes gpulse { 50% { transform:scale(1.15); } }
  .gme { flex:none; display:flex; align-items:center; gap:6px; padding:5px 8px; margin:0 7px 4px; border-radius:11px; background:rgba(255,255,255,.07); border:1px solid rgba(255,255,255,.14); }
  .gme.cur { border-color:#ffd36b; }
  .gme .pt { font-size:22px; font-weight:900; color:#ffd36b; line-height:1; text-align:center; } .gme .pt small { display:block; font-size:10px; font-weight:400; color:#f2ead6; opacity:.7; }
  .gme .cols { flex:1; display:flex; gap:3px; justify-content:space-around; }
  .gme .col { display:flex; flex-direction:column; align-items:center; gap:3px; font-size:10px; } .gme .col .gemi { --gs:20px; } .gme .col .bill { --bh:15px; }
  .gme .col .gemi.zero { opacity:.3; }
  .gme .col.drop .bill { cursor:pointer; animation:bpulse 1s infinite; box-shadow:0 0 0 2px #ff8a7a; }
  .gme .col .sum { font-size:9px; opacity:.75; white-space:nowrap; }
  .gme .res { display:flex; gap:3px; } .gme .res .gmc { width:38px; height:54px; padding:2px; } .gme .res .gmc .eff, .gme .res .gmc .tagp::before { display:none; } .gme .res .gmc .gemi { --gs:18px; margin-top:6px; } .gme .res .gmc .tagp { padding:1px; } .gme .res .gmc .tagp .bill { --bh:10px; }
  .gx2 .sgo { background:linear-gradient(180deg,#ffe18a,#d79b2b); color:#3a2206; } .gx2 .sgo.alt { background:rgba(255,255,255,.12); color:#f2ead6; border:1px solid rgba(255,255,255,.3); }
  .gpay { display:inline-flex; gap:3px; vertical-align:middle; } .gpay .bill { --bh:17px; }
  .gord { flex:none; display:flex; align-items:center; gap:4px; padding:3px 8px 0; font-size:12px; overflow:hidden; white-space:nowrap; }
  .gord b { color:#ffd36b; margin-right:2px; } .gord .go { padding:1px 7px; border-radius:9px; background:rgba(255,255,255,.08); } .gord .go + .go::before { content:'→ '; opacity:.5; }
  .gord .go.now { background:#ffd36b; color:#3a2206; font-weight:900; } .gord .go.done { opacity:.45; }
  .gob { font-size:11px; color:#ffd36b; } .gob.done { opacity:.45; } .gob.scep { text-shadow:0 0 6px rgba(255,211,107,.8); }
  .gordpick { display:grid; grid-template-columns:repeat(auto-fit,minmax(70px,1fr)); gap:6px; margin-bottom:6px; }
  .gordpick button { position:relative; display:flex; flex-direction:column; align-items:center; padding:6px 2px; border-radius:11px; background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.25); color:#f2ead6; }
  .gordpick button span { font-size:20px; } .gordpick button b { font-size:12px; } .gordpick button small { font-size:10px; opacity:.7; }
  .gordpick button.on { background:rgba(255,211,107,.2); border-color:#ffd36b; } .gordpick button i { position:absolute; top:-6px; left:-4px; font-style:normal; font-size:16px; color:#ffd36b; text-shadow:0 1px 2px #000; }
  .gzoom { text-align:center; } .gzoom .gemi { --gs:110px; margin:10px auto; } .gzoom .bill { --bh:22px; margin:2px; }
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
    return h('div', { class: 'sbar' }, U.exitBtn(), h('b', { text: title }), sub ? h('span', { class: 'sub' }, rt(sub)) : null,       NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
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
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rectOf = el => el && el.getBoundingClientRect();
  // 浮在最上层的临时牌，用来演示“从谁手里飞到哪一排”“整排被谁吃走”
  function ghostCard(c, r) {
    const g = bcard(c, { cls: 'bghost' });
    Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.appendChild(g);
    return g;
  }
  function flyCards(evs, from) {
    if (reduced() || !document.querySelector('.bx')) return;
    const chip = s => rectOf(document.querySelector('.bchip[data-seat="' + s + '"]'));
    const slotR = (row, k) => { const ln = document.querySelector('.blane[data-row="' + row + '"] .slots'); return ln && ln.children[k] ? rectOf(ln.children[k]) : null; };
    const hide = new Set();
    evs.slice(from).forEach((e, k) => {
      const t0 = k * 650, src = chip(e.s);
      if (!src) return;
      let tIn = t0;
      if (e.ate && e.cards) { // 整排先飞向吃牛的人
        e.cards.forEach((c, j) => {
          const r = slotR(e.row, j); if (!r) return;
          const g = ghostCard(c, r); g.style.opacity = '0';
          const dx = src.left + src.width / 2 - (r.left + r.width / 2), dy = src.top + src.height / 2 - (r.top + r.height / 2);
          g.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translate(0,-6px) rotate(' + (j % 2 ? 6 : -6) + 'deg)', offset: .25 }, { opacity: 0, transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.35) rotate(20deg)' }], { duration: 520, delay: t0 + j * 40, easing: 'ease-in', fill: 'both' });
          setTimeout(() => g.remove(), t0 + j * 40 + 600);
        });
        tIn = t0 + 380;
      }
      const target = document.querySelector('.blane[data-row="' + e.row + '"] .bcard[data-c="' + e.c + '"]');
      if (target) {
        const r = rectOf(target);
        const dx = src.left + src.width / 2 - (r.left + r.width / 2), dy = src.top + src.height / 2 - (r.top + r.height / 2);
        hide.add(target);
        target.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5) rotateY(180deg)', filter: 'brightness(.4)' }, { transform: 'translate(' + dx * .4 + 'px,' + (dy * .4 - 30) + 'px) scale(1.15) rotateY(90deg)', offset: .5 }, { transform: 'none', filter: 'none' }],
          { duration: 560, delay: tIn, easing: 'cubic-bezier(.3,.8,.3,1.1)', fill: 'backwards' });
      }
    });
  }
  // 按住手牌拖到牌桌上松手 = 暗出。拖动时落点那一排亮起，吃牛的排变红。
  function dragPlay(el, c, landRow, rows, play) {
    el.style.touchAction = 'none';
    let st = null;
    // 监听挂在 window 上：拖动途中别人出牌导致画面重画，也不会把拖着的牌弄丢
    const on = () => { window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); };
    const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
    el.addEventListener('pointerdown', e => { st = { x: e.clientX, y: e.clientY, id: e.pointerId, g: null }; on(); });
    const move = e => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.g) {
        if (Math.hypot(dx, dy) < 8) return;
        const r = rectOf(el);
        st.r = r; st.g = ghostCard(c, r); st.g.classList.add('drag');
        el.classList.add('lifted');
        document.querySelectorAll('.blane').forEach(l => l.classList.remove('land'));
        const ln = document.querySelector('.blane[data-row="' + landRow + '"]');
        if (ln) ln.classList.add('land');
        const bd = document.querySelector('.bboard'); if (bd) { bd.classList.add('dropzone'); bd.dataset.tip = landRow < 0 ? c + ' 比每排末尾都小，松手后结算时可能要吃一排' : rows[landRow].length >= 5 ? '危险：' + c + ' 会是第' + (landRow + 1) + '排第6张，吃 ' + rows[landRow].reduce((a, x) => a + heads(x), 0) + ' 头' : '松手暗出 ' + c + '，现在会接在第' + (landRow + 1) + '排'; }
      }
      st.g.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.15) rotate(' + Math.max(-12, Math.min(12, dx / 12)) + 'deg)';
      const dock = document.querySelector('.bx .sdock');
      const over = dock && e.clientY < rectOf(dock).top - 6;
      st.g.classList.toggle('armed', !!over);
    };
    const end = e => {
      if (!st || e.pointerId !== st.id) return;
      const s0 = st; st = null; off();
      if (!s0.g) return;
      el._dragged = true; setTimeout(() => { el._dragged = false; }, 50);
      const bd = document.querySelector('.bboard'); if (bd) bd.classList.remove('dropzone');
      const dock = document.querySelector('.bx .sdock');
      const ok = e.type === 'pointerup' && dock && e.clientY < rectOf(dock).top - 6;
      el.classList.remove('lifted');
      if (ok) {
        const me = rectOf(document.querySelector('.bchip.me')) || s0.r;
        const g = s0.g, gr = rectOf(g);
        g.classList.add('toback');
        g.animate([{ transform: g.style.transform }, { transform: 'translate(' + (me.left + me.width / 2 - s0.r.left - s0.r.width / 2) + 'px,' + (me.top + me.height / 2 - s0.r.top - s0.r.height / 2) + 'px) scale(.4) rotateY(180deg)', opacity: .2 }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
        setTimeout(() => g.remove(), 400);
        void gr;
        play();
      } else {
        const g = s0.g;
        g.animate([{ transform: g.style.transform }, { transform: 'none' }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
        setTimeout(() => g.remove(), 230);
        document.querySelectorAll('.blane').forEach(l => l.classList.remove('land'));
      }
    };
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
    // 本次要播放的落牌动画：同一轮里（先停在“选一排吃”，再到结果）已经播过的不重播
    const animFrom = evNew ? (ui.bAnim && ui.bAnim.evn === X.evn ? ui.bAnim.done : 0) : X.ev.length;
    if (evNew) ui.bAnim = { evn: X.evn, done: X.ev.length };
    const animMs = Math.max(0, X.ev.length - animFrom) * 650 + 300;
    if (evNew && isShow) setTimeout(() => {
      if (ateBy[me]) { fxBanner('😱 你吃了 ' + ateBy[me] + ' 头牛', 'linear-gradient(180deg,#d13b3b,#7a1520)'); if (navigator.vibrate) try { navigator.vibrate([60, 40, 90]); } catch (e) { /* 不支持 */ } }
      else if (X.played && !Object.keys(ateBy).length) fxBanner('🌿 这轮没人吃牛', 'linear-gradient(180deg,#4caf6a,#1d5a32)');
    }, animMs);

    // 计分条
    const seats = [...Array(X.N).keys()];
    const score = h('div', { class: 'bscore' }, seats.map(s => {
      const ghost = s >= X.n;
      const acted = !ghost && X.acted[s];
      const stt = isPlay && !ghost ? h('span', { class: 'stt' + (acted ? '' : ' wait'), text: acted ? '✓' : '💭' }) : isShow && !ghost && acted ? h('span', { class: 'stt', text: '👌' }) : null;
      const thrown = isPlay && acted && !(ui.bActed || []).includes(s);
      const back = isPlay && acted ? h('span', { class: 'bback' + (thrown ? ' thrown' : '') + (s === me && X.mine !== null ? ' mine' : ''), text: s === me && X.mine !== null ? String(X.mine) : '' }) : null;
      return h('div', { class: 'bchip' + (s === me ? ' me' : '') + ((isShow || isPick) && ateBy[s] ? ' ate' : ''), 'data-seat': s }, back,
        h('div', { class: 'av', text: ghost ? '👻' : ava(p, s) }),
        h('div', { class: 'nm', text: ghost ? '幽灵' : s === me ? '你' : nameOf(p, s) }),
        h('div', { class: 'hd' }, String(X.bulls[s]), h('small', { text: '/' + X.limit })),
        h('div', { class: 'mt' }, h('i', { style: 'width:' + Math.min(100, X.bulls[s] / X.limit * 100) + '%' })),
        stt, (isShow || isPick) && X.played ? h('span', { class: 'pl', text: String(X.played[s]) }) : null,
        evNew && ateBy[s] ? h('span', { class: 'plus', text: '+' + ateBy[s] + '🐮' }) : null);
    }));

    ui.bActed = isPlay ? seats.filter(s => s < X.n && X.acted[s]) : [];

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
      const lane = h('div', { 'data-row': i, class: 'blane' + (full ? ' full' : '') + (landRow === i ? ' land' : '') + (myPick ? ' pickable' + (hh === minH ? ' best' : '') : ''), onclick: myPick ? () => send(['r' + i]) : null },
        h('div', { class: 'rng' }, h('b', { text: '#' + (i + 1) }), ranges[i][0] <= ranges[i][1] ? ranges[i][0] + '~' + ranges[i][1] : '—'),
        h('div', { class: 'slots' }, [0, 1, 2, 3, 4, 5].map(k => {
          const c = r[k];
          if (c !== undefined) {
            const isNew = (isShow || isPick) && placedNow.has(c);
            const el = bcard(c, { who: isNew ? nmS(placedNow.get(c)) : null }); el.dataset.c = c; return el;
          }
          return h('div', { class: 'slot' + (k === 5 ? ' skull' : ''), text: k === 5 ? '💀' : '' });
        })),
        h('div', { class: 'tot' }, String(hh), h('small', { text: '头' })),
        evAte.map(e => h('span', { class: 'eaten', style: '--d:' + (evNew ? 0.65 * X.ev.indexOf(e) + 0.5 : 0) + 's', text: nmS(e.s) + ' 吃' + e.ate + '🐮' })));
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
      if (mine === null && v.canAct && sel === null) prompt = '{y:按住一张牌拖到牌桌上}暗出，或点一下先看落点';
      const canPlay = mine === null && v.canAct;
      hand = h('div', { class: 'bhand' }, X.hand.map(c => {
        const el = bcard(c, {
          cls: mine === c ? 'played' : mine !== null ? 'dimc' : sel === c ? 'sel' : '',
          onTap: !canPlay ? null : () => { if (el._dragged) { el._dragged = false; return; } ui.bSel = sel === c ? null : c; p.rerender(); } });
        if (canPlay) dragPlay(el, c, land(c), X.rows, () => send(['c' + c]));
        return el;
      }));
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
    if (animFrom < X.ev.length) flyCards(X.ev, animFrom);
  }

  // =====================================================================
  // 宝石商会
  // =====================================================================
  const GM = NMC.games.gems;
  const COL = ['w', 'u', 'g', 'r', 'k'], ALL = COL.concat(['y']);
  const BILL = GM.BILL, GEMN = GM.GEMN;
  // 大宝石：多切面 SVG，带扫光和闪星。纯静态标记，不含任何玩家文字。
  const GEMSVG = '<svg viewBox="0 0 40 36"><polygon points="8,1 32,1 39,12 20,35 1,12" style="fill:var(--c2)"/>'
    + '<polygon points="1,12 10,12 20,35" style="fill:var(--c2)"/><polygon points="10,12 30,12 20,35" style="fill:var(--c1);opacity:.55"/><polygon points="30,12 39,12 20,35" style="fill:var(--c3)"/>'
    + '<polygon points="12,1 28,1 30,12 10,12" style="fill:var(--c1)"/><polygon points="1,12 8,1 12,1 10,12" style="fill:var(--c1);opacity:.75"/><polygon points="28,1 32,1 39,12 30,12" style="fill:var(--c3);opacity:.6"/>'
    + '<polygon points="8,1 32,1 39,12 20,35 1,12" style="fill:none;stroke:rgba(255,255,255,.7);stroke-width:.8"/><polygon points="14,3 20,3 17,8" style="fill:#fff;opacity:.8"/></svg>';
  const GMASK = 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 40 36\'><polygon points=\'8,1 32,1 39,12 20,35 1,12\'/></svg>")';
  let twk = 0;
  function gemI(c, o) {
    o = o || {};
    const el = h('span', { class: 'gemi c-' + c + (o.shine ? ' shine' : '') + (o.zero ? ' zero' : '') });
    el.innerHTML = GEMSVG;
    el.style.setProperty('--gm', GMASK);
    if (o.shine) {
      el.style.setProperty('--sd', ((twk * 0.37) % 3).toFixed(2) + 's');
      [[18, 8], [70, 22], [45, 60]].forEach(([x, y], i) => { const t = h('span', { class: 'tw', text: '✦' }); t.style.left = x + '%'; t.style.top = y + '%'; t.style.setProperty('--td', (((twk + i) * 0.53) % 2.4).toFixed(2) + 's'); el.appendChild(t); });
      twk++;
    }
    if (o.n !== undefined) el.appendChild(h('span', { class: 'n', text: String(o.n) }));
    return el;
  }
  // 纸钞：颜色 + 名字（红钞、金钞……）+ 张数
  const bill = (c, n, o) => {
    o = o || {};
    if (o.big) return h('span', { class: 'bill big c-' + c }, h('span', { class: 'bn', text: BILL[c] }), h('span', { class: 'bv', text: c === 'y' ? '万能' : '¥' }));
    return h('span', { class: 'bill c-' + c, text: (o.short ? BILL[c][0] : BILL[c]) + (n === undefined || n === null ? '' : '×' + n) });
  };
  function needOf(seat, card) { let gold = 0; const pay = {}; COL.forEach(c => { const n = Math.max(0, (card.cost[c] || 0) - seat.bon[c]); const use = Math.min(n, seat.tok[c]); if (use) pay[c] = use; gold += n - use; }); if (gold) pay.y = gold; return { pay, short: Math.max(0, gold - seat.tok.y) }; }
  function cardZoom(card) {
    const ov = h('div', { class: 'overlay', onclick: () => ov.remove() }, h('div', { class: 'ovin gzoom' },
      h('h2', { text: GEMN[card.b] + (card.p ? '　+' + card.p + '分' : '') }), gemI(card.b, { shine: true }),
      h('div', null, '标价：', COL.filter(c => card.cost[c]).map(c => bill(c, card.cost[c]))),
      h('p', { text: '买下后它归你收藏' + (card.p ? '，马上 +' + card.p + ' 分' : '') + '。以后每次买东西，' + BILL[card.b] + '都少付 1 张（收藏几颗' + GEMN[card.b] + '就少付几张）。' }),
      h('p', { class: 'dim', text: 'VIP 贵宾看的也是你收藏的宝石。点任意处关闭。' })));
    document.body.appendChild(ov);
  }
  function gmc(card, o) {
    o = o || {};
    if (!card) return h('div', { class: 'gmc empty' });
    const el = h('div', { class: 'gmc' + (o.cls ? ' ' + o.cls : '') },
      card.p ? h('span', { class: 'pts', text: '+' + card.p + '分' }) : null,
      o.tag ? h('span', { class: 'gtag', text: o.tag }) : null,
      gemI(card.b, { shine: true }),
      h('div', { class: 'eff', text: '省1张' + BILL[card.b] }),
      h('div', { class: 'tagp' }, COL.filter(c => card.cost[c]).map(c => bill(c, card.cost[c], { short: true }))));
    if (o.onTap) el.addEventListener('click', o.onTap);
    U.longPress(el, () => cardZoom(card));
    return el;
  }
  function gemsScreen(p) {
    const ui = S.ui, v = p.view, X = v.lx, me = X.me, my = X.seats[me];
    const opts = v.options || [];
    const isScep = X.phase === 'scep';
    const myTurn = v.canAct && X.phase === 'turn' && X.cur === me;
    const myScep = isScep && v.canAct && X.scep === me;
    S.deadline = p.deadline;
    twk = 0;
    if (isScep && ui.gScepFx !== X.round) { ui.gScepFx = X.round; ui.gOrd = []; fxBanner('🪄 ' + (X.scep === me ? '你' : (X.scep + 1) + '号') + ' 拿到顺位权杖', 'linear-gradient(135deg,#6b3fa0,#2a1846)', '#ffe58f'); }
    const turnKey = p.phase.phaseId;
    if (ui.gKey !== turnKey) { ui.gKey = turnKey; ui.gSel = { tok: [], card: null }; ui.gq = null; ui.gPend = false; }
    const sel = ui.gSel;
    const send = ids => { if (ui.gPend) return; ui.gPend = true; p.onAct(ids); setTimeout(() => { ui.gPend = false; }, 1200); };
    // 两步操作：先选行动，界面收到新画面后自动发第二步
    const seq = (first, then) => { ui.gq = { want: first, ids: then }; ui.gPend = false; send([first]); };
    if (ui.gq && myTurn && X.step === ui.gq.want) { const q = ui.gq; ui.gq = null; setTimeout(() => { ui.gPend = false; send(q.ids); }, 0); }
    else if (ui.gq && myTurn && X.step === null && !ui.gPend) ui.gq = null;
    const who = s => (s === me ? '你' : (s + 1) + '号');

    // 新事件动画
    const E = X.ev;
    const evNew = E && ui.gEv !== E.id;
    if (evNew) {
      ui.gEv = E.id;
      if (E.noble !== undefined) fxBanner('👑 VIP 贵宾到访！' + who(E.s) + ' +3分', 'linear-gradient(135deg,#2a2018,#0d0a08)', '#ffd36b');
      else if (E.kind === 'buy') fxBanner('💎 ' + who(E.s) + ' 买下' + GEMN[E.card.b] + (E.card.p ? ' +' + E.card.p + '分' : ''), 'linear-gradient(180deg,#6e44b8,#2a1846)');
    }
    const pulseCols = evNew && E && E.g ? Object.keys(E.g) : [];

    // 对手：收藏的宝石 + 手上的钞票
    const opps = [...Array(X.n).keys()].filter(s => s !== me);
    // 本圈顺序：权杖持有人、第几个行动
    const ordBadge = s => {
      const k = X.order.indexOf(s);
      return h('span', { class: 'gob' + (X.scep === s ? ' scep' : '') + (k >= 0 && k < X.oi ? ' done' : '') }, (X.scep === s ? '🪄' : '') + (k >= 0 ? '①②③④'[k] : ''));
    };
    const orderBar = h('div', { class: 'gord' }, h('b', { text: '第' + X.round + '圈' }),
      isScep ? h('span', { text: '🪄 ' + (X.scep === me ? '你' : (X.scep + 1) + '号 ' + nameOf(p, X.scep)) + ' 正在安排顺序…' })
        : X.order.map((t, k) => h('span', { class: 'go' + (k === X.oi ? ' now' : k < X.oi ? ' done' : '') }, (t === X.scep ? '🪄' : '') + (t === me ? '你' : (t + 1) + '号'))));
    const seatTile = s => {
      const st = X.seats[s];
      const gemsOwned = COL.filter(c => st.bon[c]), bills = ALL.filter(c => st.tok[c]);
      return h('div', { class: 'gseat' + (X.cur === s && X.phase === 'turn' ? ' cur' : '') + (evNew && E && E.s === s ? ' act' : '') },
        h('div', { class: 'top' }, ordBadge(s), h('span', { text: ava(p, s) }), h('span', { text: nameOf(p, s) }), st.res ? h('span', { text: '📌' + st.res }) : null, h('span', { class: 'pt' }, String(st.pts), h('small', { text: '分' }))),
        h('div', { class: 'pw' }, gemsOwned.length ? gemsOwned.map(c => gemI(c, { n: st.bon[c] })) : h('small', { class: 'dim', text: '还没宝石' })),
        h('div', { class: 'pw' }, bills.length ? bills.map(c => bill(c, st.tok[c], { short: true })) : h('small', { class: 'dim', text: '没钞票' })));
    };
    const top = h('div', { class: 'gopp c' + Math.min(3, opps.length) }, opps.map(seatTile));

    // VIP 贵宾卡
    const nobles = h('div', { class: 'gnob' }, X.nobles.map(nb => {
      const miss = COL.reduce((a, c) => a + Math.max(0, (nb.need[c] || 0) - my.bon[c]), 0);
      const el = h('div', { class: 'vip' + (miss <= 2 ? ' close' : '') }, h('div', { class: 'vh' }, h('b', { text: 'VIP' }), h('span', { text: '+' + nb.p + '分' })),
        h('div', { class: 'nd' }, COL.filter(c => nb.need[c]).map(c => gemI(c, { n: nb.need[c] }))),
        miss <= 2 ? h('span', { class: 'ok', text: miss ? '差' + miss : '✓' }) : null);
      el.addEventListener('click', () => toast('VIP 贵宾：你收藏了 ' + COL.filter(c => nb.need[c]).map(c => GEMN[c] + '×' + nb.need[c]).join('、') + ' 时，他自动到访 +3分。你还差 ' + miss + ' 颗。'));
      return el;
    }));

    // 珠宝柜台
    const isSel = (from, l, i) => sel.card && sel.card.from === from && sel.card.l === l && sel.card.i === i;
    const tapCard = (from, l, i) => { if (!myTurn || X.step) return; sel.tok = []; sel.card = isSel(from, l, i) ? null : { from, l, i }; p.rerender(); };
    const market = h('div', { class: 'gmkt' }, [2, 1, 0].map(l => h('div', { class: 'gtier' },
      h('div', { class: 'gdeck t' + (l + 1) + (isSel('d', l, -1) ? ' sel' : ''), onclick: X.decks[l] ? () => tapCard('d', l, -1) : null }, h('span', { text: ['普通', '精品', '珍藏'][l] }), h('span', { text: '●'.repeat(l + 1) }), h('small', { text: '余' + X.decks[l] })),
      [0, 1, 2, 3].map(i => {
        const c = X.market[l][i];
        if (!c) return gmc(null);
        const nd = needOf(my, c);
        const fresh = evNew && E && (E.kind === 'buy' || E.kind === 'res') && E.from === 'm' && E.at[0] === l && E.at[1] === i;
        return gmc(c, { cls: (nd.short === 0 ? 'can' : nd.short <= 2 ? 'near' : '') + (isSel('m', l, i) ? ' sel' : '') + (fresh ? ' new' : ''), tag: nd.short === 0 ? '买得起' : nd.short <= 2 ? '差' + nd.short + '张' : '', onTap: () => tapCard('m', l, i) });
      }))));

    // 银行：纸钞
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
      else return toast('最多拿3种不同的钞票');
      p.rerender();
    };
    const bank = h('div', { class: 'gbank' }, ALL.map(c => {
      const k = sel.tok.filter(x => x === c).length;
      return h('div', { class: 'chip' + (c === 'y' ? ' gold' : X.bank[c] ? '' : ' off') + (k ? ' sel' : '') + (pulseCols.includes(c) ? ' pulse' : ''), onclick: c === 'y' || !X.bank[c] ? () => c === 'y' && toast('金钞是万能钞票，能顶任何颜色。只有“预留”一颗宝石时才送 1 张。') : () => tapTok(c) },
        bill(c, null, { big: true }), h('span', { class: 'cnt', text: '×' + X.bank[c] }), k ? h('span', { class: 'pick', text: '拿' + k }) : null);
    }));

    // 我的柜台：收藏的宝石（永久折扣）+ 手上的钞票
    const drop = myTurn && X.step === 'drop';
    const meTile = h('div', { class: 'gme' + (X.cur === me ? ' cur' : '') },
      h('div', { class: 'pt' }, String(my.pts), h('small', { text: '/' + X.goal + '分' })),
      h('div', { class: 'cols' }, ALL.map(c => h('div', { class: 'col' + (drop && my.tok[c] ? ' drop' : '') },
        c === 'y' ? h('span', { class: 'sum', text: '万能' }) : gemI(c, { n: my.bon[c], zero: !my.bon[c] }),
        h('span', { onclick: drop && my.tok[c] ? () => send(['x' + c]) : null }, bill(c, my.tok[c], { short: true })),
        c === 'y' ? null : h('span', { class: 'sum', text: '能付' + (my.bon[c] + my.tok[c]) })))),
      X.myRes.length ? h('div', { class: 'res' }, X.myRes.map((c, i) => { const nd = needOf(my, c); return gmc(c, { cls: (nd.short === 0 ? 'can' : '') + (isSel('r', 0, i) ? ' sel' : ''), onTap: () => tapCard('r', 0, i) }); })) : null);

    // 底部操作
    let prompt = '', btns = [];
    const total = ALL.reduce((a, c) => a + my.tok[c], 0);
    if (X.phase === 'over') prompt = '对局结束';
    else if (myScep) {
      const ord = ui.gOrd = (ui.gOrd || []).filter(t => t < X.n);
      prompt = '🪄 {y:你分最少，拿到顺位权杖}：按顺序点玩家，排出这一圈谁先谁后' + (ord.length ? '（已排 ' + ord.length + '/' + X.n + '）' : '');
      btns.push(h('div', { class: 'gordpick' }, [...Array(X.n).keys()].map(t => {
        const k = ord.indexOf(t);
        return h('button', { class: k >= 0 ? 'on' : '', onclick: () => { if (k >= 0) ui.gOrd = ord.filter(x => x !== t); else ui.gOrd = ord.concat([t]); p.rerender(); } },
          k >= 0 ? h('i', { text: '①②③④'[k] }) : null, h('span', { text: ava(p, t) }), h('b', { text: t === me ? '你' : nameOf(p, t) }), h('small', { text: X.seats[t].pts + '分' }));
      })));
      btns.push(h('div', { class: 'sbtns' }, h('button', { class: 'sgo alt', text: '重排', onclick: () => { ui.gOrd = []; p.rerender(); } }),
        h('button', { class: 'sgo', disabled: ord.length !== X.n, text: ord.length === X.n ? '确认顺序' : '还差 ' + (X.n - ord.length) + ' 人', onclick: () => send(ord.map(t => 'o' + t)) })));
    } else if (isScep) prompt = '等 ' + (X.scep + 1) + '号 ' + nameOf(p, X.scep) + ' 用顺位权杖排这一圈的顺序…';
    else if (!myTurn) prompt = '等 ' + (X.cur + 1) + '号 ' + nameOf(p, X.cur) + ' 行动…' + (X.last ? '　{r:最后一圈}' : '');
    else if (drop) prompt = '{r:钞票最多10张}：点你柜台上闪动的钞票还给银行（还要还 ' + (total - 10) + ' 张）';
    else if (X.step) { prompt = '处理中…'; btns.push(h('button', { class: 'sgo alt', text: '↩ 重新选', onclick: () => { ui.gq = null; send(['back']); } })); }
    else if (sel.tok.length) {
      const dbl = sel.tok.length === 2 && sel.tok[0] === sel.tok[1];
      const ok = dbl || (sel.tok.length === need3);
      prompt = dbl ? '拿 2 张' + BILL[sel.tok[0]] : ok ? '拿这 ' + sel.tok.length + ' 种钞票各 1 张' : '再点 ' + (need3 - sel.tok.length) + ' 种不同的钞票（或同一种再点一次拿2张，银行要有≥4张）';
      if (total + sel.tok.length > 10 && ok) prompt += '　{y:拿完要还回 ' + (total + sel.tok.length - 10) + ' 张}';
      btns.push(h('button', { class: 'sgo alt', text: '清空', onclick: () => { sel.tok = []; p.rerender(); } }));
      btns.push(h('button', { class: 'sgo', disabled: !ok, onclick: () => (dbl ? seq('take2', ['d' + sel.tok[0]]) : seq('take3', sel.tok.map(c => 'g' + c))) }, '拿取 ', h('span', { class: 'gpay' }, sel.tok.map(c => bill(c, null, { short: true })))));
    } else if (sel.card) {
      const sc = sel.card;
      const card = sc.from === 'm' ? X.market[sc.l][sc.i] : sc.from === 'r' ? X.myRes[sc.i] : null;
      const canRes = my.res < 3 && sc.from !== 'r';
      if (card) {
        const nd = needOf(my, card);
        prompt = nd.short ? '钱不够，还差 ' + nd.short + ' 张钞票' + (canRes ? '。可以先预留，送 1 张金钞' : '') : '买下' + GEMN[card.b] + (card.p ? '，+' + card.p + '分' : '') + '，以后买东西少付 1 张' + BILL[card.b];
        if (!nd.short) btns.push(h('button', { class: 'sgo', onclick: () => seq('buy', [sc.from === 'm' ? 'bm' + sc.l + '_' + sc.i : 'br' + sc.i]) }, '付 ', h('span', { class: 'gpay' }, Object.keys(nd.pay).map(c => bill(c, nd.pay[c], { short: true }))), Object.keys(nd.pay).length ? ' 买下' : '免费买下'));
      } else prompt = '盲抽「' + ['普通', '精品', '珍藏'][sc.l] + '」柜台最上面一颗宝石，先预留着';
      if (canRes) btns.push(h('button', { class: 'sgo' + (card && !needOf(my, card).short ? ' alt' : ''), onclick: () => seq('res', [sc.from === 'm' ? 'rm' + sc.l + '_' + sc.i : 'rd' + sc.l]) }, '预留' + (X.bank.y ? ' 送' : ''), X.bank.y ? h('span', { class: 'gpay' }, bill('y', 1, { short: true })) : null));
      else if (sc.from !== 'r') prompt += '（预留已满3颗）';
    } else {
      prompt = '{y:你的回合}：点上面的钞票拿钱，或点一颗宝石买下/预留（长按看说明）' + (X.last ? '　{r:最后一圈！}' : '');
      if (opts.some(o => o.id === 'pass')) btns.push(h('button', { class: 'sgo alt', text: '没事可做，跳过', onclick: () => send(['pass']) }));
    }
    const dock = h('div', { class: 'sdock' }, h('div', { class: 'sprompt' }, rt(prompt)), btns.length ? (myScep ? btns : h('div', { class: 'sbtns' }, btns)) : null);
    finish('gx2', [bar(p, '💎 ' + (isScep ? '顺位权杖' : myTurn ? '你的回合' : '轮到 ' + (X.cur + 1) + '号'), '先到' + X.goal + '分，打完这圈结束' + (X.last ? ' · {r:最后一圈}' : '')), top, orderBar, nobles, market, bank, meTile, dock]);
    U.tickTimer();
  }

  NMC.screens = NMC.screens || {};
  NMC.screens.bull = bullScreen;
  NMC.screens.gems = gemsScreen;
})();
