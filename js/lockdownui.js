// 禁闭逃杀专属一屏界面：顶部状态条 · 中间地图（点房间移动，长按看房间功能）· 底部操作台（道具卡长按看功能）
(function () {
  const NMC = window.NMC;
  const U = NMC.ui;
  const { h, rt, show, toast, S } = U;
  const G = NMC.games.lockdown;
  const M = G.M, IT = G.IT;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, kids) => { const el = document.createElementNS(SVGNS, tag); for (const k in attrs || {}) if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, attrs[k]); (kids || []).forEach(c => c && el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)); return el; };
  const RH = 13; // 每层高度（地图单位），比截图高一点，手机竖屏更好点
  const VIAORDER = ['walk', 'ladder', 'bridge', 'rope', 'float', 'heli', 'slide', 'tele'];
  const VIA = { walk: '走', ladder: '楼梯', bridge: '廊桥', float: '飘', rope: '绳索', heli: '直升机', slide: '滑道', tele: '传送' };
  const itn = k => IT[k][0] + IT[k][1];

  // ---------- 样式（放在这里，免得和其他游戏的样式冲突） ----------
  const css = `
  .ld { height:100vh; height:100dvh; display:flex; flex-direction:column; overflow:hidden; background:radial-gradient(ellipse at 50% 0%, #1d2a2a 0%, #0c1214 70%); color:#e6efe9; font-variant-numeric:tabular-nums; }
  .ldbar { flex:none; display:flex; align-items:center; gap:6px; padding:5px 8px; border-bottom:1px solid #2d4a40; background:linear-gradient(90deg,#10261f,#0c1214); font-size:14px; }
  .ldbar b { color:#7fe0b0; font-size:15px; white-space:nowrap; } .ldbar .ph { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#cfe; }
  .ldbar .timer { color:#7fe0b0; } .ld .qbtn { padding:4px 8px; font-size:13px; background:#16302a; border-color:#2d4a40; }
  .ldme { flex:none; display:flex; align-items:center; gap:8px; padding:4px 8px; font-size:13px; border-bottom:1px solid #1d3029; }
  .ldme .hp { font-size:16px; font-weight:800; color:#ff8a8a; } .ldme .hp.sh { color:#b9a3ff; }
  .ldme .gn { white-space:nowrap; } .ldme .pos { margin-left:auto; color:#ffd166; font-weight:700; white-space:nowrap; }
  .ldpl { flex:none; display:grid; grid-template-columns:repeat(9,1fr); gap:2px; padding:3px 4px; }
  .ldp { position:relative; text-align:center; font-size:10px; line-height:1.15; padding:2px 0; border-radius:6px; background:#16211e; border:1px solid #23342e; overflow:hidden; white-space:nowrap; }
  .ldp b { display:block; font-size:12px; color:#9fd; } .ldp.me { border-color:#ffd166; } .ldp.cur { border-color:#7fe0b0; box-shadow:0 0 8px #7fe0b0; animation:ldpulse 1.2s ease-in-out infinite; }
  .ldp.sh { background:#221a33; } .ldp.sh b { color:#b9a3ff; } .ldp .ok { position:absolute; right:1px; top:0; font-size:9px; color:#7fe0b0; }
  .ldmap { flex:1 1 0; min-height:120px; position:relative; padding:2px 4px; }
  .ldscroll { width:100%; height:100%; overflow:hidden; } .ldscroll.z { overflow:auto; -webkit-overflow-scrolling:touch; }
  .ldmap svg { width:100%; height:100%; display:block; touch-action:manipulation; } .ldscroll.z svg { width:230%; height:auto; min-height:100%; touch-action:pan-x pan-y; }
  .ldmap .rm { fill:#33403c; stroke:#6c837a; stroke-width:.35; }
  .ldmap .rm.nm { fill:#3b4a5a; } .ldmap .rm.poi { fill:#2d5a34; } .ldmap .rm.fight { stroke:#ff6b6b; stroke-width:.9; }
  .ldmap .rm.path { fill:#2b4c74; } .ldmap .rm.here { stroke:#ffd166; stroke-width:1.1; fill:#5a4a1e; }
  .ldmap .rm.can { stroke:#7fffe0; stroke-width:.9; animation:ldglow 1s ease-in-out infinite; cursor:pointer; }
  .ldmap .rm.pick { fill:#7a5a10; stroke:#ffd166; stroke-width:1.2; } .ldmap .rm.rocket { fill:#7a2a10; }
  .ldmap text { pointer-events:none; fill:#e8f3ee; font-family:-apple-system,"PingFang SC",sans-serif; }
  .ldmap .lad { fill:#7fffe0; opacity:.8; pointer-events:none; } .ldmap .bri { stroke:#ffb347; stroke-width:1.2; stroke-dasharray:1 .6; pointer-events:none; }
  .ldmap .pl { stroke:#ffd166; stroke-width:.7; fill:none; stroke-linecap:round; stroke-linejoin:round; pointer-events:none; }
  .ldmap .fl { fill:#7f9a90; font-size:3px; }
  .ldmap .zoom { position:absolute; right:6px; top:4px; padding:2px 8px; font-size:12px; opacity:.85; }
  .ldnote { flex:none; font-size:12px; color:#c9e6da; padding:3px 8px; background:#132420; border-top:1px solid #1d3029; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .lddock { flex:none; padding:5px 8px calc(6px + env(safe-area-inset-bottom)); background:#0f1a17; border-top:1px solid #2d4a40; max-height:52%; overflow:auto; }
  .lddock .pr { font-size:13px; color:#cfe; margin:2px 0 4px; } .lddock .pr .fx-r { color:#ff8a8a; }
  .ldits { display:flex; flex-wrap:wrap; gap:4px; margin:3px 0; }
  .ldit { display:inline-flex; align-items:center; gap:2px; padding:3px 7px; border-radius:8px; background:#1d2b27; border:1px solid #33504a; font-size:13px; cursor:pointer; user-select:none; -webkit-user-select:none; }
  .ldit.sel { background:#5a4a1e; border-color:#ffd166; } .ldit.dis { opacity:.4; }
  .ldbtns { display:flex; flex-wrap:wrap; gap:5px; margin:4px 0; } .ldbtns button { padding:7px 10px; font-size:14px; }
  .ldbtns.g3 { display:grid; grid-template-columns:repeat(3,1fr); } .ldbtns.g5 { display:grid; grid-template-columns:repeat(5,1fr); } .ldbtns.g5 button, .ldbtns.g3 button { padding:7px 2px; }
  .ld button.pri { background:linear-gradient(180deg,#7fe0b0,#3aa577); border-color:#a8f0cf; color:#06251a; font-weight:800; }
  .ld button.go { width:100%; margin-top:4px; padding:9px; }
  .ldgene { display:grid; grid-template-columns:auto 1fr auto auto auto; gap:4px 8px; align-items:center; font-size:15px; margin:4px 0; }
  .ldgene button { padding:4px 12px; } .ldgene .v { font-size:18px; font-weight:800; min-width:26px; text-align:center; color:#ffd166; }
  .ldgene .bar { height:8px; border-radius:4px; background:#26332f; overflow:hidden; } .ldgene .bar i { display:block; height:100%; background:#7fe0b0; }
  .ldoffer { font-size:13px; padding:5px 7px; margin:3px 0; border-radius:8px; background:#16211e; border:1px solid #2d4a40; }
  .ldoffer .row { gap:5px; margin-top:3px; } .ldoffer button { padding:4px 10px; font-size:13px; }
  .ldrep { font-size:14px; line-height:1.55; } .ldrep div { margin:3px 0; }
  .ldfx { position:fixed; left:50%; top:38%; transform:translate(-50%,-50%); z-index:30; font-size:30px; font-weight:900; padding:10px 22px; border-radius:16px; background:rgba(40,10,10,.85); color:#ffb3b3; box-shadow:0 0 40px rgba(255,80,80,.6); animation:ldboom 2.2s ease both; pointer-events:none; white-space:nowrap; }
  .ldfx.k-rocket { color:#ffd0a0; background:rgba(60,25,0,.88); } .ldfx.k-laser { color:#ff9ad5; background:rgba(50,0,40,.85); }
  @keyframes ldboom { 0% { opacity:0; transform:translate(-50%,-50%) scale(.4); } 15% { opacity:1; transform:translate(-50%,-50%) scale(1.15); } 25% { transform:translate(-50%,-50%) scale(1) rotate(-2deg); } 35% { transform:translate(-50%,-50%) rotate(2deg); } 45% { transform:translate(-50%,-50%) rotate(0); } 85% { opacity:1; } 100% { opacity:0; transform:translate(-50%,-60%); } }
  @keyframes ldglow { 0%,100% { stroke-opacity:1; } 50% { stroke-opacity:.35; } }
  @keyframes ldpulse { 0%,100% { box-shadow:0 0 4px #7fe0b0; } 50% { box-shadow:0 0 12px #7fe0b0; } }
  .ldzoomov { position:fixed; inset:0; z-index:25; background:rgba(0,0,0,.75); display:flex; align-items:center; justify-content:center; padding:16px; }
  .ldzoomin { background:#132420; border:1px solid #3f6b5c; border-radius:14px; padding:14px; max-width:420px; width:100%; max-height:85vh; overflow:auto; }
  .ldzoomin h3 { margin:0 0 6px; color:#7fe0b0; } .ldzoomin .big { font-size:40px; letter-spacing:0; text-align:center; }
  @media (prefers-reduced-motion: reduce) { .ldmap .rm.can, .ldp.cur, .ldfx { animation:none; } }
  `;
  document.head.appendChild(h('style', null, css));

  // ---------- 弹窗 ----------
  function pop(title, body, btns) {
    document.querySelectorAll('.ldzoomov').forEach(e => e.remove());
    const ov = h('div', { class: 'ldzoomov', onclick: e => { if (e.target === ov) ov.remove(); } }, h('div', { class: 'ldzoomin' }, h('h3', null, rt(title)), body, h('div', { class: 'ldbtns', style: 'margin-top:10px' }, (btns || []).concat([h('button', { class: 'pri', text: '关闭', onclick: () => ov.remove() })]))));
    document.body.appendChild(ov);
    return ov;
  }
  function itemPop(k) { pop(itn(k), h('div', null, h('div', { class: 'big', text: IT[k][0] }), h('div', { style: 'margin-top:6px' }, IT[k][2]))); }
  function roomPop(id, lx) {
    const r = M.ROOMS[id];
    const links = [].concat(M.SIDE[id].map(x => x + '（同层）'), M.LAD[id].map(x => x + '（楼梯）'), M.BRI[id].map(x => x + '（廊桥）'));
    pop(id + (r.name ? ' · ' + r.name : ''), h('div', null,
      h('div', { text: '楼层：' + r.floor + (id === 'B501' ? '（横跨 B4、B5）' : '') }),
      G.ROOMFN[id] ? h('div', { style: 'margin:6px 0;color:#ffd166' }, G.ROOMFN[id]) : h('div', { class: 'dim', text: '普通房间：没有特殊功能（传送室可以传送到这里）。' }),
      h('div', { class: 'dim', style: 'margin-top:4px' }, '能走到：' + (links.join('、') || '无')),
      lx && lx.poison.includes(r.floor) ? h('div', { class: 'fx-g', text: '☠ 这层是毒气层' + (id === '202' ? '，但停机坪不受毒气伤害' : '') }) : null));
  }

  // ---------- 地图 ----------
  function mapEl(lx, o) {
    // o: { can: {room: via}, onTap(room), path:[], here, pick, fights:[], rockets:[] }
    const W = 160, Hh = 9 * RH;
    const svg = sv('svg', { viewBox: '-4 -1 ' + (W + 2) + ' ' + (Hh + 2), preserveAspectRatio: 'xMidYMid meet' });
    M.FLOORS.forEach((f, i) => svg.appendChild(sv('text', { x: -3.8, y: i * RH + RH / 2 + 1, class: 'fl' }, [f])));
    const poisonRoom = id => { const r = M.ROOMS[id]; if (id === '202' || (lx.my && lx.my.detox.includes(id))) return false; return id === 'B501' ? lx.poison.includes('B4') && lx.poison.includes('B5') : lx.poison.includes(r.floor); };
    for (const id of M.ids) {
      const r = M.ROOMS[id];
      const cls = ['rm'];
      if (r.name) cls.push('nm');
      if (poisonRoom(id)) cls.push('poi');
      if ((o.fights || []).includes(id)) cls.push('fight');
      if ((o.rockets || []).includes(id)) cls.push('rocket');
      if ((o.path || []).includes(id)) cls.push('path');
      if (o.here === id) cls.push('here');
      if (o.pick === id) cls.push('pick');
      if (o.can && o.can[id]) cls.push('can');
      const rect = sv('rect', { x: r.x0, y: r.row * RH, width: r.x1 - r.x0, height: r.rows * RH, rx: .8, class: cls.join(' ') });
      const cx = (r.x0 + r.x1) / 2, cy = r.row * RH + r.rows * RH / 2;
      const small = r.x1 - r.x0 < 12;
      svg.appendChild(rect);
      svg.appendChild(sv('text', { x: cx, y: cy + (r.name ? -.6 : 1.3), 'text-anchor': 'middle', 'font-size': small ? 3.2 : 3.8, 'font-weight': 700 }, [id]));
      if (r.name) svg.appendChild(sv('text', { x: cx, y: cy + 3.6, 'text-anchor': 'middle', 'font-size': small ? 2.7 : 3.2, fill: '#ffd166' }, [r.name]));
      if (o.here === id) svg.appendChild(sv('text', { x: r.x1 - 2.4, y: r.row * RH + 4, 'text-anchor': 'middle', 'font-size': 4.2 }, [lx.my && lx.my.shadow ? '👻' : '🧍']));
      U.longPress(rect, () => roomPop(id, lx));
      rect.addEventListener('click', () => { if (o.onTap) o.onTap(id); });
    }
    M.LADDERS.forEach(([a, b]) => { const A = M.ROOMS[a], B = M.ROOMS[b]; const top = A.row < B.row ? A : B; const x = (Math.max(A.x0, B.x0) + Math.min(A.x1, B.x1)) / 2; svg.appendChild(sv('rect', { x: x - .9, y: (top.row + top.rows) * RH - 2.4, width: 1.8, height: 4.8, rx: .4, class: 'lad' })); });
    M.BRIDGES.forEach(([a, b]) => { const A = M.ROOMS[a], B = M.ROOMS[b]; const y = A.row * RH + RH * .78; svg.appendChild(sv('line', { x1: A.x1, y1: y, x2: B.x0, y2: y, class: 'bri' })); });
    if (o.path && o.path.length > 1) {
      const pts = o.path.map(id => { const r = M.ROOMS[id]; return ((r.x0 + r.x1) / 2) + ',' + (r.row * RH + r.rows * RH / 2 + 2); }).join(' ');
      svg.appendChild(sv('polyline', { points: pts, class: 'pl' }));
    }
    return svg;
  }

  // ---------- 主界面 ----------
  function screen(p) {
    const v = p.view, lx = v.lx, me = lx.me, my = lx.my;
    const ui = S.ui;
    const key = p.phase.phaseId + '|' + lx.phase;
    if (ui.ldKey !== key) { ui.ldKey = key; ui.ld = { sel: [], form: null }; }
    const L = ui.ld;
    const send = id => p.onAct([id]);
    const rer = () => p.rerender();
    const name = s => (s + 1) + '号' + (lx.players[s] ? lx.players[s].name : '');
    const T = lx.turn;

    // 特效
    if (lx.fx && ui.ldfx !== lx.fx.id) {
      const first = ui.ldfx === undefined; ui.ldfx = lx.fx.id;
      if (!first) { document.querySelectorAll('.ldfx').forEach(e => e.remove()); const fe = h('div', { class: 'ldfx k-' + lx.fx.kind, text: lx.fx.text }); document.body.appendChild(fe); setTimeout(() => fe.remove(), 2300); if (navigator.vibrate) try { navigator.vibrate([50, 40, 80]); } catch (e) { /* 不支持 */ } }
    }
    // 新一轮的结算报告弹一次
    if (lx.report && ui.ldRep !== lx.report.round && (lx.phase === 'free' || lx.phase === 'settle')) {
      ui.ldRep = lx.report.round;
      setTimeout(() => repPop(lx), 50);
    }

    // 顶部
    const bar = h('div', { class: 'ldbar' }, U.exitBtn(),
      h('b', { text: lx.round ? '第' + lx.round + '/' + lx.rounds + '轮' : '准备' }),
      h('span', { class: 'ph', text: p.phase.label.replace(/^第\d+轮 · /, '') }),
      h('span', { class: 'timer', id: 'timer' }),
      lx.report ? h('button', { class: 'qbtn', text: '📋', title: '上一轮结算', onclick: () => repPop(lx) }) : null,
      NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
      h('button', { class: 'qbtn', text: '📜', onclick: () => notesPop(lx, p.log) }),
      h('button', { class: 'qbtn', text: '📖', onclick: () => U.rulesOverlay('lockdown') }));
    const meBar = my ? h('div', { class: 'ldme' },
      h('span', { class: 'hp' + (my.shadow ? ' sh' : '') }, my.shadow ? '👻 暗影 吸' + my.drained + '/2' : '❤️' + my.hp),
      my.protect ? h('span', { title: '肾上腺素锁血', text: '💉' }) : null,
      h('span', { class: 'gn', text: '⚔️' + my.gene.atk + (my.power !== my.gene.atk ? '(' + my.power + ')' : '') + ' 🏃' + my.speed + ' 🎒' + my.items.length + '/' + (my.cap === Infinity || my.cap === null ? '∞' : my.cap) }),
      lx.round ? h('span', { text: '顺位' + my.order }) : null,
      h('span', { class: 'pos', text: my.pos ? '📍' + my.pos + (my.myPoisoned ? '☠' : '') : '' })) : null;
    const pl = h('div', { class: 'ldpl' }, lx.players.map((x, s) => h('div', { class: 'ldp' + (s === me ? ' me' : '') + (x.cur ? ' cur' : '') + (x.shadow ? ' sh' : '') },
      h('b', { text: String(s + 1) }), h('span', { text: x.shadow ? '👻' : '❤️' + x.hp }), x.acted ? h('i', { class: 'ok', text: '✓' }) : null,
      h('div', { style: 'font-size:9px;color:#8aa', text: x.name.slice(0, 3) }))));

    // 地图参数 + 操作台
    const mo = { here: my && my.pos, fights: lx.report && lx.report.round === lx.round - 1 || (lx.report && lx.phase === 'settle') ? lx.report.fights : [], rockets: lx.phase === 'settle' && lx.report ? lx.report.rocket : [] };
    let dock = [];
    const prompt = t => h('div', { class: 'pr' }, rt(t));
    const items = (opt) => {
      opt = opt || {};
      if (!my || !my.items.length) return h('div', { class: 'dim', style: 'font-size:12px', text: my && my.shadow ? '暗影没有道具卡' : '还没有道具卡' });
      return h('div', { class: 'ldits' }, my.items.map((k, i) => {
        const dis = opt.filter && !opt.filter(k);
        const el = h('span', { class: 'ldit' + ((opt.sel || []).includes(i) ? ' sel' : '') + (dis ? ' dis' : ''), text: IT[k][0] + IT[k][1] });
        U.longPress(el, () => itemPop(k));
        el.addEventListener('click', () => { if (opt.onTap && !dis) opt.onTap(i); else itemPop(k); });
        return el;
      }));
    };
    const toggle = i => { L.sel = L.sel.includes(i) ? L.sel.filter(x => x !== i) : L.sel.concat([i]); rer(); };

    if (lx.phase === 'setup') {
      if (!L.g) L.g = { atk: 3, spd: 4, cap: 3 };
      const done = lx.setup;
      mo.pick = done ? done.room : L.room; mo.here = null;
      if (!done) mo.onTap = id => { L.room = id; rer(); };
      const left = 10 - L.g.atk - L.g.spd - L.g.cap;
      const row = (k, ic, nmx) => [h('span', { text: ic + ' ' + nmx }), h('div', { class: 'bar' }, h('i', { style: 'width:' + L.g[k] * 10 + '%' })),
        h('button', { text: '−', disabled: done || L.g[k] <= (k === 'spd' ? 1 : 0), onclick: () => { L.g[k]--; rer(); } }), h('span', { class: 'v', text: String(L.g[k]) }),
        h('button', { text: '+', disabled: done || left <= 0, onclick: () => { L.g[k]++; rer(); } })];
      dock = [prompt(done ? '已确认，等其他人…' : '把 10 点基因分完（还剩 {y:' + left + '} 点），再点地图选出生房间。长按房间看功能。'),
        h('div', { class: 'ldgene' }, row('atk', '⚔️', '武力'), row('spd', '🏃', '速度'), row('cap', '🎒', '负重')),
        h('div', { class: 'dim', style: 'font-size:12px', text: '武力决定战斗；速度=每轮步数；负重=能带几张道具卡。' }),
        done ? null : h('button', { class: 'pri go', disabled: left !== 0 || !L.room, text: left !== 0 ? '还有 ' + left + ' 点没分' : !L.room ? '点地图选出生房间' : '确认：出生在 ' + L.room, onclick: () => send(['setup', L.g.atk, L.g.spd, L.g.cap, L.room].join('|')) })];
    } else if (lx.phase === 'free') {
      dock = freeDock(p, lx, L, send, rer, items, toggle, prompt);
    } else if (lx.phase === 'turn') {
      if (!T) {
        const cur = lx.players.findIndex(x => x.cur);
        dock = [prompt(v.hint || ''), cur >= 0 ? h('div', { class: 'dim', style: 'font-size:12px', text: '还有 ' + lx.queueLeft + ' 人排队。行动是秘密的：地图上看不到别人在哪。' }) : null, items()];
      } else dock = turnDock(p, lx, L, send, rer, items, toggle, prompt, mo);
    } else if (lx.phase === 'settle') {
      dock = settleDock(p, lx, L, send, rer, items, toggle, prompt, v);
    } else dock = [prompt(v.hint || '')];

    const lastNote = my && my.notes.length ? my.notes[my.notes.length - 1] : '';
    const noteEl = lastNote ? h('div', { class: 'ldnote', onclick: () => notesPop(lx, p.log) }, '🤫 ', rt(lastNote)) : (p.log.length ? h('div', { class: 'ldnote', onclick: () => notesPop(lx, p.log) }, rt(p.log[p.log.length - 1])) : null);
    const zoomed = !!ui.ldZoom;
    const svgEl = mapEl(lx, mo);
    const scroller = h('div', { class: 'ldscroll' + (zoomed ? ' z' : '') }, svgEl);
    const mapBox = h('div', { class: 'ldmap' }, scroller, h('button', { class: 'qbtn zoom', text: zoomed ? '🔍 缩小' : '🔍 放大', onclick: () => { ui.ldZoom = !zoomed; rer(); } }));
    show(h('div', { class: 'ld' }, bar, meBar, pl, mapBox, noteEl, h('div', { class: 'lddock' }, dock)));
    document.body.classList.add('fullgame');
    if (zoomed) { // 放大时把自己的位置滚到中间
      const tgt = (mo.here && M.ROOMS[mo.here]) || null;
      if (tgt) requestAnimationFrame(() => { const w = scroller.scrollWidth, ch = scroller.clientWidth; scroller.scrollLeft = Math.max(0, ((tgt.x0 + tgt.x1) / 2 + 4) / 162 * w - ch / 2); const hh = scroller.scrollHeight; scroller.scrollTop = Math.max(0, (tgt.row * RH + RH) / (9 * RH + 2) * hh - scroller.clientHeight / 2); });
    }
    U.tickTimer();
  }

  function freeDock(p, lx, L, send, rer, items, toggle, prompt) {
    const my = lx.my, me = lx.me, out = [];
    out.push(prompt(my.over ? '{r:道具超出负重 ' + my.items.length + '/' + my.cap + '，结束前要丢掉多出的卡。}' : '自由交流、制定策略，可以交易顺位卡和道具卡。长按卡看功能。'));
    if (L.form === 'drop') {
      out.push(prompt('点选要丢掉的卡（会留在 ' + my.pos + '）：'), items({ sel: L.sel, onTap: toggle }),
        h('div', { class: 'ldbtns' }, h('button', { class: 'pri', disabled: !L.sel.length, text: '丢掉 ' + L.sel.length + ' 张', onclick: () => { const a = 'drop|' + L.sel.join(','); L.sel = []; L.form = null; send(a); } }), h('button', { text: '取消', onclick: () => { L.form = null; L.sel = []; rer(); } })));
      return out;
    }
    out.push(items());
    const offers = lx.offers || [];
    const desc = o => { const give = o.give.map(itn).join('、'); const want = Object.keys(o.want).map(k => itn(k) + '×' + o.want[k]).join('、'); return [give || '', o.swap ? '顺位卡' : ''].filter(Boolean).join(' + ') + ' ⇄ ' + ([want || '', o.swap ? '顺位卡' : ''].filter(Boolean).join(' + ') || '什么都不要'); };
    offers.forEach(o => {
      const inc = o.to === me;
      out.push(h('div', { class: 'ldoffer' }, h('div', null, inc ? '📨 ' + (o.from + 1) + '号' + lx.players[o.from].name + ' 想和你交易：' : '📤 你给 ' + (o.to + 1) + '号' + lx.players[o.to].name + ' 的交易：'),
        h('div', { style: 'color:#ffd166' }, (inc ? '他给你 ' : '你给他 ') + desc(o).replace(' ⇄ ', inc ? '，换你的 ' : '，换他的 ')),
        h('div', { class: 'row' }, inc ? [h('button', { class: 'pri', text: '接受', onclick: () => send('acc|' + o.id) }), h('button', { text: '拒绝', onclick: () => send('dec|' + o.id) })] : h('button', { text: '撤回', onclick: () => send('cancel|' + o.id) }))));
    });
    out.push(h('div', { class: 'ldbtns' },
      h('button', { text: '🤝 发起交易', onclick: () => tradePop(p, lx, send) }),
      lx.canDrop ? h('button', { text: '🗑 丢卡', onclick: () => { L.form = 'drop'; L.sel = []; rer(); } }) : null));
    if (p.onEarly || p.phase.canEarly) out.push(h('button', { class: 'pri go', disabled: p.phase.earlyMine || my.over, text: (p.phase.earlyMine ? '已准备' : my.over ? '先丢到负重以内' : '自由阶段结束，开始行动') + '（' + p.phase.earlyCount + '/' + p.phase.activeCount + '）', onclick: () => p.onEarly && p.onEarly() }));
    return out;
  }

  function tradePop(p, lx, send) {
    const my = lx.my, me = lx.me;
    const st = { to: null, give: [], want: {}, swap: false };
    const kinds = ['water', 'food', 'pill', 'adren', 'wine', 'gold', 'knife', 'pistol', 'shotgun', 'rope', 'mask', 'rocket', 'bag', 'recycler'];
    const body = h('div');
    const ov = pop('🤝 发起交易', body);
    const draw = () => {
      const tgt = h('div', { class: 'ldbtns g5' }, lx.players.map((x, s) => s === me ? null : h('button', { class: st.to === s ? 'sel' : '', text: (s + 1) + '号' + (x.shadow ? '👻' : '') + ' ' + x.name.slice(0, 3), onclick: () => { st.to = s; draw(); } })));
      const give = h('div', { class: 'ldits' }, my.items.map((k, i) => { const el = h('span', { class: 'ldit' + (st.give.includes(i) ? ' sel' : ''), text: itn(k), onclick: () => { st.give = st.give.includes(i) ? st.give.filter(x => x !== i) : st.give.concat([i]); draw(); } }); U.longPress(el, () => itemPop(k)); return el; }));
      const want = h('div', { class: 'ldits' }, kinds.map(k => h('span', { class: 'ldit' + (st.want[k] ? ' sel' : ''), onclick: () => { st.want[k] = ((st.want[k] || 0) + 1) % 4; draw(); } }, itn(k) + (st.want[k] ? '×' + st.want[k] : ''))));
      const wantStr = Object.keys(st.want).filter(k => st.want[k]).map(k => k + '*' + st.want[k]).join(',');
      const empty = !st.give.length && !wantStr && !st.swap;
      body.replaceChildren(
        h('div', { class: 'pr', text: '和谁交易？' }), tgt,
        h('div', { class: 'pr', text: '你给出（点选）：' }), my.items.length ? give : h('div', { class: 'dim', text: '你没有道具卡' }),
        h('div', { class: 'pr', text: '你想要（点一下+1，点到4归零）：' }), want,
        h('div', { class: 'ldbtns' }, h('button', { class: st.swap ? 'sel' : '', text: (st.swap ? '✔ ' : '') + '交换顺位卡（你的是顺位' + my.order + '）', onclick: () => { st.swap = !st.swap; draw(); } })),
        h('button', { class: 'pri go', disabled: st.to === null || empty, text: st.to === null ? '先选交易对象' : empty ? '交易内容是空的' : '发给 ' + (st.to + 1) + '号，等他接受', onclick: () => { send(['offer', st.to, st.give.join(','), wantStr, st.swap ? 1 : 0].join('|')); ov.remove(); } }),
        h('div', { class: 'dim', style: 'font-size:12px;margin-top:4px', text: '对方点接受时才会成交，双方的卡会同时交换。暗影不能拿道具卡，但可以换顺位卡。' }));
    };
    draw();
  }

  function turnDock(p, lx, L, send, rer, items, toggle, prompt, mo) {
    const my = lx.my, T = lx.turn, out = [];
    mo.path = T.path; mo.here = T.path[T.path.length - 1];
    if (T.stage === 'move') {
      const can = {};
      T.moves.slice().sort((a, b) => VIAORDER.indexOf(a.via) - VIAORDER.indexOf(b.via)).forEach(m => { if (!can[m.to]) can[m.to] = m.via; });
      mo.can = can; mo.onTap = id => { if (can[id]) send('mv|' + id + '|' + can[id]); else toast(T.left > 0 ? '从这里一步走不到 ' + id : '步数用完了'); };
      const special = T.moves.filter(m => ['heli', 'slide', 'tele'].includes(m.via));
      const kinds = [...new Set(special.map(m => m.via))];
      out.push(prompt('{y:轮到你行动！}剩余 {b:' + T.left + '} 步。点地图上闪光的房间一步一步走' + (T.path.length > 1 ? '，路线：' + T.path.join('→') : '') + '。'));
      if (kinds.length) out.push(prompt('可用：' + kinds.map(k => ({ heli: '🚁直升机（点亮起的5个房间）', slide: '🛝滑道到B503', tele: '🌀传送到任意普通房间' })[k]).join('、')));
      out.push(h('div', { class: 'ldbtns' },
        h('button', { disabled: T.path.length < 2, text: '↩ 撤回一步', onclick: () => send('undo') }),
        h('button', { class: 'pri', style: 'flex:1', disabled: T.path[T.path.length - 1] === T.start, text: T.path[T.path.length - 1] === T.start ? '必须移动到别的房间' : '就停在 ' + T.path[T.path.length - 1], onclick: () => send('stop') })));
      if (T.path.includes('102') || T.moves.some(m => m.to === '102')) out.push(h('div', { class: 'dim', style: 'font-size:12px', text: '⚠ 激光室 102：每经过一次 -1 生命（停下时结算）。' }));
      return out;
    }
    if (T.pend) {
      if (T.pend.type === 'keep2') {
        out.push(prompt('垃圾场一次抽到 ' + T.pend.list.length + ' 张非垃圾卡，{y:最多挑2张}留下（其余放回）：'));
        out.push(h('div', { class: 'ldits' }, T.pend.list.map((k, i) => { const el = h('span', { class: 'ldit' + (L.sel.includes(i) ? ' sel' : ''), text: itn(k), onclick: () => { L.sel = L.sel.includes(i) ? L.sel.filter(x => x !== i) : L.sel.concat([i]).slice(-2); rer(); } }); U.longPress(el, () => itemPop(k)); return el; })));
        out.push(h('button', { class: 'pri go', disabled: !L.sel.length, text: '留下这 ' + L.sel.length + ' 张', onclick: () => { const a = 'keep|' + L.sel.join(','); L.sel = []; send(a); } }));
      } else {
        out.push(prompt('🪙 金条：房间里现在有这些卡，挑一张拿走：'));
        out.push(h('div', { class: 'ldits' }, T.pend.list.map(k => { const el = h('span', { class: 'ldit', text: itn(k), onclick: () => send('gpick|' + k) }); U.longPress(el, () => itemPop(k)); return el; })));
      }
      return out;
    }
    // 房间阶段
    const r = my.pos, room = M.ROOMS[r];
    if (my.over) {
      out.push(prompt('{r:超出负重}（' + my.items.length + '/' + my.cap + '），点选要丢掉的卡（留在 ' + r + '）：'), items({ sel: L.sel, onTap: toggle }));
      out.push(h('button', { class: 'pri go', disabled: !L.sel.length, text: '丢掉 ' + L.sel.length + ' 张', onclick: () => { const a = 'drop|' + L.sel.join(','); L.sel = []; send(a); } }));
      return out;
    }
    if (L.form === 'realloc') {
      const tot = my.gene.atk + my.gene.spd + my.gene.cap;
      if (!L.g) L.g = Object.assign({}, my.gene);
      const left = tot - L.g.atk - L.g.spd - L.g.cap;
      const row = (k, ic) => [h('span', { text: ic }), h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.min(100, L.g[k] * 100 / tot) + '%' })), h('button', { text: '−', disabled: L.g[k] <= (k === 'spd' ? 1 : 0), onclick: () => { L.g[k]--; rer(); } }), h('span', { class: 'v', text: String(L.g[k]) }), h('button', { text: '+', disabled: left <= 0, onclick: () => { L.g[k]++; rer(); } })];
      out.push(prompt('操作室：重新分配 ' + tot + ' 点基因（还剩 ' + left + '）'), h('div', { class: 'ldgene' }, row('atk', '⚔️武力'), row('spd', '🏃速度'), row('cap', '🎒负重')),
        h('div', { class: 'ldbtns' }, h('button', { class: 'pri', disabled: left !== 0, text: '确认分配', onclick: () => { const a = ['realloc', L.g.atk, L.g.spd, L.g.cap].join('|'); L.form = null; L.g = null; send(a); } }), h('button', { text: '取消', onclick: () => { L.form = null; L.g = null; rer(); } })));
      return out;
    }
    if (L.form === 'rocket') {
      mo.pick = L.target; mo.can = {}; M.ids.forEach(x => { mo.can[x] = 1; });
      mo.onTap = id => { L.target = id; rer(); };
      out.push(prompt('🚀 点地图选要袭击的房间（结算时那里每人 -4）'), h('div', { class: 'ldbtns' }, h('button', { class: 'pri', disabled: !L.target, text: L.target ? '袭击 ' + L.target : '先点一个房间', onclick: () => { const a = 'rocket|' + L.target; L.form = null; send(a); } }), h('button', { text: '取消', onclick: () => { L.form = null; rer(); } })));
      return out;
    }
    if (L.form === 'air') {
      const air = T.air || [], ground = T.ground || [];
      if (L.ai === undefined) L.ai = air.length ? 0 : -1;
      out.push(prompt('📦 停机坪：空投任选一个（先到先得），地上的卡可以额外拿（不超过负重 ' + my.items.length + '/' + my.cap + '）'),
        h('div', { class: 'ldits' }, air.map((k, i) => { const el = h('span', { class: 'ldit' + (L.ai === i ? ' sel' : ''), text: itn(k), onclick: () => { L.ai = L.ai === i ? -1 : i; rer(); } }); U.longPress(el, () => itemPop(k)); return el; })),
        ground.length ? h('div', { class: 'pr', text: '地上的卡：' }) : null,
        h('div', { class: 'ldits' }, ground.map((k, i) => { const el = h('span', { class: 'ldit' + (L.sel.includes(i) ? ' sel' : ''), text: itn(k), onclick: () => toggle(i) }); U.longPress(el, () => itemPop(k)); return el; })),
        h('div', { class: 'ldbtns' }, h('button', { class: 'pri', disabled: L.ai < 0 && !L.sel.length, text: '拿走', onclick: () => { const a = 'air|' + (L.ai < 0 ? '' : L.ai) + '|' + L.sel.join(','); L.form = null; L.sel = []; L.ai = undefined; send(a); } }), h('button', { text: '取消', onclick: () => { L.form = null; L.sel = []; rer(); } })));
      return out;
    }
    if (L.form === 'drop') {
      out.push(prompt('点选要丢掉的卡（留在 ' + r + '，之后来这里抽卡可能被别人抽到）：'), items({ sel: L.sel, onTap: toggle }),
        h('div', { class: 'ldbtns' }, h('button', { class: 'pri', disabled: !L.sel.length, text: '丢掉 ' + L.sel.length + ' 张', onclick: () => { const a = 'drop|' + L.sel.join(','); L.form = null; L.sel = []; send(a); } }), h('button', { text: '取消', onclick: () => { L.form = null; L.sel = []; rer(); } })));
      return out;
    }
    if (L.form === 'vote') {
      out.push(prompt('☠ 投一个毒气楼层（票数最高的楼层成为毒气层，平票都中毒）' + (T.vote10 ? '，{y:你这票算10票}' : '') + '。投完行动就结束。'),
        h('div', { class: 'ldbtns g5' }, M.FLOORS.map(f => h('button', { class: L.vf === f ? 'sel' : '', disabled: !T.voteFloors.includes(f), text: f, onclick: () => { L.vf = f; rer(); } }))),
        h('div', { class: 'ldbtns' }, h('button', { class: 'pri', style: 'flex:1', disabled: !L.vf, text: L.vf ? '投 ' + L.vf + '，结束行动' : '先选楼层', onclick: () => send('vote|' + L.vf) }), h('button', { text: '返回', onclick: () => { L.form = null; rer(); } })));
      return out;
    }
    out.push(prompt('你停在 {y:' + r + (room.name ? ' ' + room.name : '') + '}。' + (my.shadow ? '暗影不能用房间功能。' : '可以用房间功能和道具，最后投毒气票。')));
    const ro = T.room;
    const btns = [];
    const draws = ro.filter(o => o.id.startsWith('draw|'));
    if (draws.length) {
      const mx = Math.max(...draws.map(o => +o.id.split('|')[1]));
      const gold = draws.some(o => o.id.endsWith('|1'));
      if (L.dn === undefined || L.dn > mx) L.dn = mx;
      out.push(h('div', { class: 'ldbtns' }, h('span', { class: 'pr', text: '抽几张：' }), [...Array(mx).keys()].map(i => h('button', { class: L.dn === i + 1 ? 'sel' : '', text: String(i + 1), onclick: () => { L.dn = i + 1; rer(); } })),
        gold ? h('button', { class: L.gold ? 'sel' : '', text: (L.gold ? '✔' : '') + '🪙用金条', onclick: () => { L.gold = !L.gold; rer(); } }) : null,
        h('button', { class: 'pri', text: '抽卡', onclick: () => send('draw|' + L.dn + '|' + (L.gold && gold ? 1 : 0)) })));
    }
    ro.filter(o => !o.id.startsWith('draw|')).forEach(o => {
      if (o.form) btns.push(h('button', { text: o.label, onclick: () => { L.form = o.id; L.target = null; rer(); } }));
      else btns.push(h('button', { text: o.label, onclick: () => send(o.id) }));
    });
    if (T.canDrop && my.items.length) btns.push(h('button', { text: '🗑 丢卡', onclick: () => { L.form = 'drop'; L.sel = []; rer(); } }));
    if (btns.length) out.push(h('div', { class: 'ldbtns' }, btns));
    if (T.used.fn) out.push(h('div', { class: 'dim', style: 'font-size:12px', text: '本房间功能已经用过了。' }));
    out.push(items());
    out.push(my.shadow ? h('button', { class: 'pri go', text: '结束行动', onclick: () => send('done') }) : h('button', { class: 'pri go', text: '☠ 投毒气票并结束行动', onclick: () => { L.form = 'vote'; rer(); } }));
    return out;
  }

  function settleDock(p, lx, L, send, rer, items, toggle, prompt, v) {
    const my = lx.my, S2 = lx.settle, out = [];
    if (!S2) return [prompt(v.hint || '等其他人…')];
    if (S2.done) return [prompt('已确认，等其他人…'), items()];
    if (!L.init) { L.init = true; L.sel = S2.def.slice(); }
    const usable = k => /^(water|food|pill|adren|wine|air2|air3|air5|air6)$/.test(k);
    out.push(prompt((S2.rocket.length ? '🚀 火箭筒袭击了 {r:' + S2.rocket.join('、') + '}。' : '') + (S2.need ? '要交 {y:1水1粮}（少一样 -1）。' : '本轮你不用交水粮。') + '选这轮结算要公开使用的卡：'));
    out.push(items({ sel: L.sel, onTap: toggle, filter: usable }));
    out.push(h('div', { class: 'dim', style: 'font-size:12px', text: '药片 +2 生命；酒掷骰子；肾上腺素下一轮锁血、速度10。使用会公开。' }));
    out.push(h('button', { class: 'pri go', text: L.sel.length ? '确认使用 ' + L.sel.length + ' 张' : '什么都不用', onclick: () => send('use|' + L.sel.join(',')) }));
    return out;
  }

  function repPop(lx) {
    const R = lx.report; if (!R) return;
    pop('第' + R.round + '轮 结算公示', h('div', { class: 'ldrep' }, R.lines.map(x => h('div', null, rt(x)))));
  }
  function notesPop(lx, log) {
    const my = lx.my;
    pop('📜 记录', h('div', null,
      my && my.notes.length ? [h('b', { text: '🤫 只有你知道的' }), h('div', { class: 'ldrep' }, my.notes.slice().reverse().map(x => h('div', null, rt(x))))] : null,
      my && my.seen ? [h('b', { text: '🧬 第' + my.seen.round + '轮看到的基因面板' }), h('div', { class: 'ldrep' }, my.seen.list.map((x, i) => h('div', { text: (i + 1) + '号 ' + lx.players[i].name + '：⚔️' + x.g.atk + ' 🏃' + x.g.spd + ' 🎒' + x.g.cap + (x.shadow ? ' 👻' : '') })))] : null,
      h('b', { text: '📢 公开记录' }), h('div', { class: 'ldrep dim' }, log.slice().reverse().map(x => h('div', null, rt(x))))));
  }

  NMC.screens = NMC.screens || {};
  NMC.screens.lockdown = screen;
})();
