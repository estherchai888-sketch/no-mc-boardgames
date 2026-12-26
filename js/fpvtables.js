// 第一视角牌桌（续）：棋盘类、宝石商会、围桌推理类。画面引擎在 js/fpv.js，外壳和手牌类游戏在 js/fpvgames.js。
// 和前面一样：只读每个座位自己的 view，所有操作仍然发送 view.options 里的选项 id，规则和房主校验不变。
(function () {
  const NMC = window.NMC, U = NMC.ui, AD = NMC.fpvGames, { range, row, backs, myFan, plain } = NMC.fpvKit;
  const { h, toast, S } = U;
  const DEG = Math.PI / 180;
  const has = (c, k) => (' ' + c + ' ').includes(' ' + k + ' ');

  // ======================================================================
  // 棋盘类：俯身看棋盘，抬头看对手
  // ======================================================================
  const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); };
  const wood = (g, W, H, a, b) => { const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(120,70,20,.10)'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { const y = H * i / 26 + (i * 37 % 17); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * .3, y + 14, W * .6, y - 16, W, y + 6); g.stroke(); } };
  const BOARD = {
    go(g, W, H, c, p, B) { // 交叉点落子：五子棋、围棋
      wood(g, W, H, '#e6bf7c', '#d3a55c'); const n = B.w, at = i => p + (i + .5) * c;
      g.strokeStyle = '#5d4218'; g.lineWidth = Math.max(1.6, c * .045); g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(at(i), at(0)); g.lineTo(at(i), at(n - 1)); g.moveTo(at(0), at(i)); g.lineTo(at(n - 1), at(i)); } g.stroke();
      g.lineWidth *= 2; g.strokeRect(at(0), at(0), c * (n - 1), c * (n - 1)); g.fillStyle = '#5d4218';
      const st = n === 15 ? [3, 7, 11] : null; for (let i = 0; i < n * n; i++) if (st ? st.includes(i % n) && st.includes((i / n) | 0) && ((i % n === 7) === (((i / n) | 0) === 7)) : has(B.cells[i], 'star')) { circle(g, at(i % n), at((i / n) | 0), c * .12); g.fill(); }
    },
    rev(g, W, H, c, p, B) {
      g.fillStyle = '#4b2f1d'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f8d5b'; g.fillRect(p, p, c * 8, c * 8); g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 64; i++) if ((i + ((i / 8) | 0)) % 2) g.fillRect(p + (i % 8) * c, p + ((i / 8) | 0) * c, c, c);
      g.strokeStyle = '#14402a'; g.lineWidth = 5; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(p + i * c, p); g.lineTo(p + i * c, p + 8 * c); g.moveTo(p, p + i * c); g.lineTo(p + 8 * c, p + i * c); g.stroke(); }
    },
    ch(g, W, H, c, p, B) { g.fillStyle = '#5a3720'; g.fillRect(0, 0, W, H); B.cells.forEach((k, i) => { g.fillStyle = has(k, 'D') ? '#a8744a' : '#f2dcb4'; g.fillRect(p + (i % 8) * c, p + ((i / 8) | 0) * c, c, c); }); g.strokeStyle = '#ffd98a'; g.lineWidth = 4; g.strokeRect(p - 6, p - 6, c * 8 + 12, c * 8 + 12); },
    xq(g, W, H, c, p) {
      wood(g, W, H, '#edcb92', '#dcb070'); const X = i => p + (i + .5) * c, L = (a, b, d, e) => { g.moveTo(X(a), X(b)); g.lineTo(X(d), X(e)); };
      g.strokeStyle = '#6b4520'; g.lineWidth = 4; g.beginPath(); for (let y = 0; y < 10; y++) L(0, y, 8, y); for (let x = 0; x < 9; x++) { if (x === 0 || x === 8) L(x, 0, x, 9); else { L(x, 0, x, 4); L(x, 5, x, 9); } }
      L(3, 0, 5, 2); L(5, 0, 3, 2); L(3, 7, 5, 9); L(5, 7, 3, 9); g.stroke(); g.lineWidth = 8; g.strokeRect(X(0) - 12, X(0) - 12, c * 8 + 24, c * 9 + 24);
      g.fillStyle = '#6b4520'; g.font = '700 ' + c * .56 + 'px "STKaiti","KaiTi","Kaiti SC","Noto Serif SC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('楚 河', X(2), X(4.5)); g.fillText('汉 界', X(6), X(4.5));
    },
  };
  // 棋子脚下的提示圈：选中、能走的点、刚走的一步、被将军……
  function marks(g, c, p, B, sel) {
    const line = B.line; B.cells.forEach((k, i) => {
      const x = p + (i % B.w + .5) * c, y = p + (((i / B.w) | 0) + .5) * c, sq = (f, a) => { g.globalAlpha = a; g.fillStyle = f; if (line) { circle(g, x, y, c * .5); g.fill(); } else g.fillRect(x - c / 2, y - c / 2, c, c); g.globalAlpha = 1; }, ring = (f, r, w) => { g.strokeStyle = f; g.lineWidth = c * w; circle(g, x, y, c * r); g.stroke(); };
      if (has(k, 'lf')) sq('#2e9d5a', .32); if (has(k, 'lt')) { sq('#2e9d5a', .3); if (line) ring('#2e9d5a', .5, .07); }
      if (has(k, 'fx')) sq('#ff7a2e', .4); if (has(k, 'win')) sq('#ffd84d', .75); if (has(k, 'chk')) { sq('#e74c3c', .6); if (line) ring('#e74c3c', .52, .09); }
      if (has(k, 'pk')) sq('#ffd166', .75);
      if (has(k, 'hint') || has(k, 'dst')) { g.fillStyle = has(k, 'dst') ? '#1f9d55' : 'rgba(255,255,255,.55)'; circle(g, x, y, c * (has(k, 'dst') ? .17 : .13)); g.fill(); }
      if (has(k, 'cap')) { sq('#e74c3c', .35); ring('#e74c3c', line ? .5 : .44, .08); } if (has(k, 'tgt')) ring('#e74c3c', .48, .08);
      if (has(k, 'tb') || has(k, 'tw')) { g.fillStyle = has(k, 'tb') ? '#111' : '#fff'; g.fillRect(x - c * .15, y - c * .15, c * .3, c * .3); g.strokeStyle = '#0008'; g.lineWidth = 2; g.strokeRect(x - c * .15, y - c * .15, c * .3, c * .3); }
      if (i === sel) { ring('#ffcf3d', .49, .1); }
    });
  }
  // 认出“同一颗棋子”走到了哪里，棋子才会自己走过去，而不是凭空换位
  function track(ui, list, near) {
    const old = ui.trk || {}, used = new Set(), out = {}, left = []; let id = ui.trkid || 0;
    list.forEach(q => { const k = Object.keys(old).find(k => old[k].i === q.i && old[k].kind === q.kind); if (k) { used.add(k); out[k] = q; } else left.push(q); });
    left.forEach(q => { const c = Object.keys(old).filter(k => !used.has(k) && old[k].kind === q.kind).sort((a, b) => near(old[a].i, q.i) - near(old[b].i, q.i)); if (c.length) { used.add(c[0]); out[c[0]] = q; } else out['p' + (++id)] = q; });
    ui.trk = out; ui.trkid = id; return out;
  }
  const SW = 4.85; // 棋盘在桌上的宽度
  function sizeOf(w, hh) { const pad = 0.16, cell = SW / w, d = cell * hh + pad * 2, z = 4 + (d - 5.1) / 2, Rt = d / 2 + 1.05; return { pad, cell, Rt, eye: { h: 7.1 + (d - 5.1) * .35, b: z - Rt, p: -61 * DEG } }; }
  const localFixed = (v, p) => (S.mode === 'local' ? 0 : p.mySeat); // 一台手机对下：牌桌不来回转
  function boardGame(title, o) {
    const dims = v => (v.boards ? [v.boards[0].w, v.boards[0].h] : [9, 9]);
    return {
      title, N: () => 2, me: o.flips ? (v, p) => p.mySeat : localFixed,
      env(p, v) { const [w, hh] = dims(v), z = sizeOf(w, hh); const e = Object.assign({}, z.eye); if (S.ui.fzoom) Object.assign(e, { h: 4.3, b: e.b - .7, p: -58 * DEG }); return { mk: w + 'x' + hh, Rt: z.Rt, eye: e }; },
      build(p, v, T, ctx) {
        const B = v.boards[0], F = v.fp, z = sizeOf(B.w, B.h), me = this.me(v, p), ui = ctx.ui, style = /\bgo\b/.test(B.style) ? 'go' : B.style.split(' ')[0], line = style === 'go' || style === 'xq';
        const opt = {}; (v.options || []).forEach(q => { if (q.at) opt[+q.at.split('_')[1]] = q; });
        const selO = (v.options || []).find(q => q.at && q.id === ctx.sel[0]), sel = selO ? +selO.at.split('_')[1] : -1;
        const shape = { w: B.w, h: B.h, cell: z.cell }, pos = i => T.cellPos(shape, i), pieces = [], c = z.cell, col = { b: '#2a2a33', w: '#fbf7ee' };
        const occ = i => /(^| )(b|w|rk|xr|xb|cw|cb)( |$)/.test(B.cells[i]);
        const mover = p.mySeat, mine = F.side.indexOf(mover);
        const dot = (i, color, y, s) => { const q = pos(i); pieces.push({ key: 'dot' + color + i, k: 'dot', x: q.x, z: q.z, y: q.y + y, s: s || c * 1.1, color }); };
        if (style === 'go') B.cells.forEach((k, i) => {
          const t = has(k, 'b') ? 'b' : has(k, 'w') ? 'w' : has(k, 'rk') ? 'rk' : ''; if (!t) return; const q = pos(i), side = t === 'rk' ? F.side[1 - F.side.indexOf(F.cur)] : F.side[t === 'b' ? 0 : 1], dead = has(k, 'dead');
          pieces.push({ key: t + i, k: t === 'rk' ? 'rock' : 'stone', x: q.x, z: q.z, y: q.y, s: c * (dead ? .62 : 1), color: col[t], from: sel < 0 && ui.fgh === i ? { key: 'ghost' } : { seat: side }, carrier: side, arc: ui.fgh === i ? .1 : .7, exit: o.caps ? { seat: F.side[t === 'b' ? 1 : 0] } : null });
          if (has(k, 'sh')) pieces.push({ key: 'sh' + i, k: 'bubble', x: q.x, z: q.z, y: q.y + c * .2, s: c * 1.12 });
          if (has(k, 'win')) dot(i, '#ffcf3d', c * .35); else if (has(k, 'last')) dot(i, '#ff4d3d', c * .35);
        });
        else if (style === 'rev') B.cells.forEach((k, i) => { const t = has(k, 'b') ? 'b' : has(k, 'w') ? 'w' : ''; if (!t) return; const q = pos(i), side = F.side[t === 'b' ? 0 : 1], fl = has(k, 'flip'); pieces.push({ key: 'd' + i, k: 'disc', x: q.x, z: q.z, y: q.y + .08 * c, s: c, up: t === 'b', from: ui.fgh === i ? { key: 'ghost' } : { seat: side }, carrier: fl ? undefined : side, delay: fl ? .45 + (i % 5) * .05 : undefined, arc: .6 }); if (has(k, 'last')) dot(i, '#ff4d3d', c * .17, c * .9); });
        else {
          const list = []; B.cells.forEach((k, i) => { const t = /(^| )(xr|xb|cw|cb)( |$)/.exec(k); if (t) list.push({ i, kind: t[2] + '|' + plain(B.text[i]).replace(/\uFE0E/g, '') }); });
          const tr = track(ui, list, (a, b) => Math.hypot(a % B.w - b % B.w, ((a / B.w) | 0) - ((b / B.w) | 0)) - (has(B.cells[a], 'lf') ? 50 : 0));
          Object.keys(tr).forEach(key => { const q = tr[key], [t, gl] = q.kind.split('|'), ps = pos(q.i), sd = t === 'xr' || t === 'cw' ? 0 : 1, pk = has(B.cells[q.i], 'pk');
            const kind = style === 'xq' ? 'xq' + (sd ? 'b' : 'r') + gl : 'c' + ({ '♚': 'K', '♛': 'Q', '♜': 'R', '♝': 'B', '♞': 'N', '♟': 'P' }[gl] || 'P');
            pieces.push({ key, k: kind, x: ps.x, z: ps.z, y: ps.y + (pk ? .32 : 0), s: c * (style === 'xq' ? 1 : 1.02), color: sd ? '#4a4553' : '#fff6e4', yaw: style === 'xq' ? 0 : (F.side[sd] === me ? 1 : -1) * Math.PI * .5 - Math.PI / 2 + (sd ? .35 : -.35), carrier: F.side[sd], arc: .75, exit: { seat: F.side[1 - sd] } }); });
        }
        if (sel >= 0 && !occ(sel) && (style === 'go' || style === 'rev') && mine >= 0 && /^m/.test(ctx.sel[0])) { const q = pos(sel); pieces.push({ key: 'ghost', k: style === 'go' ? 'stone' : 'disc', x: q.x, z: q.z, y: q.y + .32, s: c, up: mine === 0, color: col[mine ? 'w' : 'b'], from: { seat: mover }, arc: .3 }); ui.fgh = sel; } else if (sel >= 0 || ctx.can) ui.fgh = -1;
        const board = { key: p.gameId + B.w, w: B.w, h: B.h, cell: c, pad: z.pad, wood: style === 'rev' || style === 'ch' ? '#6b4427' : '#b98a4e', sig: B.cells.join('|') + '#' + sel, draw(g, W, H, cc, pp) { const q = Object.assign({ line }, B); BOARD[style](g, W, H, cc, pp, q); marks(g, cc, pp, q, sel); },
          hitH: style === 'ch' ? c * .9 : style === 'xq' ? c * .2 : 0, solid: (i, f) => occ(i) && (style === 'xq' || f < .7 || /[♚♛♝♞]/.test(B.text[i])),
          onCell(i) { const q = opt[i]; if (!ctx.can) return toast(v.waitMsg || '还没轮到你，等对手走'); if (!q) { if (ctx.sel.length) ctx.set([]); return; } if (q.disabled) return toast(q.why || '这里不能下'); if (q.now || ctx.sel[0] === q.id) ctx.send([q.id]); else ctx.set([q.id]); } };
        const seats = range(2).map(s => ({ nFan: 0, cur: F.cur === s && !v.over, tag: o.tag(F, F.side.indexOf(s), s) }));
        const plainO = (v.options || []).filter(q => !q.at), D = { prompt: v.hint, opts: plainO.map(q => ({ t: plain(q.label), dis: !!q.disabled, sel: ctx.sel.includes(q.id), on: () => (q.now || /^(k|cancel|skip2)/.test(q.id) ? ctx.send([q.id]) : ctx.set([q.id])) })), priv: (v.info || []).join('　') };
        D.cols = plainO.length > 4 ? 4 : Math.max(1, plainO.length);
        if (B.w >= 13 && style === 'go') D.opts.push({ t: ui.fzoom ? '🔍 退远看全盘' : '🔍 凑近看', on: () => { ui.fzoom = !ui.fzoom; p.rerender(); } }), D.cols = Math.min(4, D.opts.length);
        ctx.stdGo(D, v.options || []);
        return { seats, pieces, board, dock: D, labels: [], sub: (F.cur === mover ? '{y:▶ 轮到你}' : '⏳ 对手思考中') + (mine >= 0 ? ' · 你执' + o.side[mine] + ' ' + (o.mine ? o.mine(F, mine) : '') : '') };
      },
    };
  }
  const BW = ['⚫', '⚪'];
  AD.gomoku = boardGame('⚫ 五子棋', { side: BW, tag: (F, i) => BW[i] });
  AD.sgomoku = boardGame('⚡ 技能五子棋', { side: BW, tag: (F, i, s) => BW[i] + ' ⚡' + F.en[i] + (F.frozen === s ? ' ❄️冰封' : ''), mine: (F, i) => '⚡' + F.en[i] });
  AD.reversi = boardGame('⚪ 黑白棋', { side: BW, tag: (F, i) => BW[i] + ' ' + F.cnt[i] + '颗', mine: (F, i) => F.cnt[i] + '颗' });
  AD.go = boardGame('⚫ 围棋', { side: BW, caps: true, tag: (F, i, s) => BW[i] + ' 提' + F.caps[i] + (F.k === 'score' ? (F.agree[s] ? ' ✓同意' : ' 点目中') : ''), mine: (F, i) => '提' + F.caps[i] });
  AD.xiangqi = boardGame('🐘 中国象棋', { flips: true, side: ['红', '黑'], tag: (F, i) => (i ? '黑方' : '{r:红方}') + (F.caps[i].length ? ' 吃' + F.caps[i].join('') : '') });
  AD.chess = boardGame('♞ 国际象棋', { flips: true, side: ['白', '黑'], tag: (F, i) => (i ? '⚫黑方' : '⚪白方') + (F.caps[i].length ? ' 吃' + F.caps[i].join('') : '') });

  // ---------- 飞行棋：开源小飞船当飞机，骰子真的滚出来 ----------
  const LC = ['#e5484d', '#f2c232', '#3b82f6', '#2fb36b'], LD = ['#7e2a2f', '#80671c', '#234b86', '#1f6641'];
  const turnCell = (i, k) => { let x = i % 15, y = (i / 15) | 0; for (let q = 0; q < k; q++) [x, y] = [14 - y, x]; return y * 15 + x; }; // 棋盘转到自己的机库在左下角
  function aero(g, W, H, c, p, cells, lt) {
    g.fillStyle = '#f4ead2'; g.fillRect(0, 0, W, H); const R = (x, y, w, hh, f, r) => { g.fillStyle = f; g.beginPath(); g.roundRect ? g.roundRect(p + x * c, p + y * c, w * c, hh * c, (r || .16) * c) : g.rect(p + x * c, p + y * c, w * c, hh * c); g.fill(); };
    const yard = {}; cells.forEach((k, i) => { const m = /\by(\d)/.exec(k); if (m) { const x = i % 15, y = (i / 15) | 0, q = yard[m[1]] || (yard[m[1]] = [x, y]); q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); } });
    Object.keys(yard).forEach(k => { const [x, y] = yard[k]; R(x + .1, y + .1, 5.8, 5.8, LC[k], .8); R(x + .7, y + .7, 4.6, 4.6, '#fff8e8', .7); });
    cells.forEach((k, i) => { const x = i % 15, y = (i / 15) | 0, m = /\bk(\d)/.exec(k), yc = /\by(\d)/.exec(k), cx = p + (x + .5) * c, cy = p + (y + .5) * c;
      if (has(k, 'tr') || has(k, 'hm')) R(x + .05, y + .05, .9, .9, LC[m[1]]); if (has(k, 'hm')) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(cx, cy, c * .16, 0, 7); g.fill(); }
      if (has(k, 'gl')) { R(x, y, 1, 1, m ? LC[m[1]] : '#fff3cf', .05); } if (has(k, 'sp')) { g.fillStyle = LC[yc[1]]; circle(g, cx, cy, c * .42); g.fill(); g.fillStyle = LD[yc[1]]; circle(g, cx, cy, c * .3); g.fill(); }
      if (has(k, 'lp')) { R(x + .05, y + .05, .9, .9, LD[yc[1]]); g.fillStyle = '#fff'; g.font = '800 ' + c * .5 + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('起', cx, cy + 2); }
      if (has(k, 'fly') || has(k, 'flyto')) { g.fillStyle = '#fff'; g.font = '800 ' + c * .56 + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(has(k, 'fly') ? '飞' : '✦', cx, cy + 2); }
      if (lt.includes(i)) { g.strokeStyle = '#fff'; g.lineWidth = c * .12; g.strokeRect(p + (x + .06) * c, p + (y + .06) * c, c * .88, c * .88); } });
  }
  AD.ludo = {
    title: '✈️ 飞行棋', N: v => v.fp.planes.length, me: localFixed,
    env() { const z = sizeOf(15, 15); return { Rt: z.Rt, eye: z.eye }; },
    build(p, v, T, ctx) {
      const F = v.fp, G = NMC.games.ludo, me = this.me(v, p), my = F.col[me], k = (3 - my + 4) % 4, z = sizeOf(15, 15), c = z.cell, sh = { w: 15, h: 15, cell: c }, at = i => T.cellPos(sh, turnCell(i, k)), pieces = [], gests = [];
      const opt = {}; (v.options || []).forEach(q => { if (q.at) opt[turnCell(+q.at.split('_')[1], k)] = q; }); const selO = (v.options || []).find(q => q.at && q.id === ctx.sel[0]), sel = selO ? turnCell(+selO.at.split('_')[1], k) : -1;
      const stack = {};
      F.planes.forEach((ps, s) => ps.forEach((q, j) => { const w = at(q.at), n = stack[q.at] = (stack[q.at] || 0) + 1, i = turnCell(q.at, k), nx = q.done || q.home ? null : at(G.cellOf(F.col[s], q.p + 1, j)); const lit = ctx.can && opt[i] && s === p.mySeat;
        pieces.push({ key: 's' + s + '_' + j, k: 'ship', x: w.x + (n - 1) * .04, z: w.z - (n - 1) * .03, y: w.y + (n - 1) * .13 + (lit ? .16 : 0), s: c * (q.done ? .8 : 1.25), color: LC[F.col[s]], yaw: nx ? Math.atan2(-(nx.x - w.x), -(nx.z - w.z)) : 0, carrier: q.home ? undefined : s, arc: q.home ? 1.6 : .8, float: lit }); }));
      if (F.roll) pieces.push({ key: 'die' + F.roll.id, k: 'die', x: 0, z: 0, y: T.BT + .24, s: .46, face: F.roll.d, yaw: (F.roll.id * 1.7) % 6.28, from: { seat: F.roll.s }, carrier: F.roll.s, spin: 16, arc: 1.1 });
      const cells = Array(225).fill(''); F.base.forEach((x, i) => { cells[turnCell(i, k)] = x; }); const lt = []; v.boards[0].cells.forEach((x, i) => { if (has(x, 'lt')) lt.push(turnCell(i, k)); });
      const lits = Object.keys(opt).map(Number);
      const board = { key: 'ludo' + k, w: 15, h: 15, cell: c, pad: z.pad, wood: '#c9995a', sig: lt.join() + '#' + sel + '#' + lits.join(), draw(g, W, H, cc, pp) { aero(g, W, H, cc, pp, cells, lt); lits.concat(sel < 0 ? [] : [sel]).forEach(i => { g.strokeStyle = i === sel ? '#ff7a1a' : '#ffe14d'; g.lineWidth = cc * .16; circle(g, pp + (i % 15 + .5) * cc, pp + (((i / 15) | 0) + .5) * cc, cc * .56); g.stroke(); }); },
        hitH: c * .5, solid: i => !!opt[i], onCell(i) { const q = opt[i]; if (!ctx.can) return toast('还没轮到你'); if (!q) return ctx.sel.length ? ctx.set([]) : undefined; if (ctx.sel[0] === q.id) ctx.send([q.id]); else ctx.set([q.id]); } };
      const nm = ['红', '黄', '蓝', '绿'], CE = ['🔴', '🟡', '🔵', '🟢'], dn = s => F.planes[s].filter(q => q.done).length;
      const D = { prompt: v.hint, opts: [] }, roll = (v.options || []).find(q => q.id === 'roll');
      if (roll && ctx.can) D.go = { t: '🎲 掷骰子', on: () => ctx.send(['roll']) }; else ctx.stdGo(D, v.options || []);
      const labels = F.roll && F.step === 'move' ? [{ key: 'die', cls: 'go', t: '掷到 ' + F.roll.d, p: [0, .95, 0] }] : [];
      return { seats: range(F.planes.length).map(s => ({ nFan: 0, cur: F.cur === s, tag: CE[F.col[s]] + ' 到达' + dn(s) + '/4' })), pieces, board, labels, gests, dock: D, sub: (F.cur === p.mySeat ? '{y:▶ 轮到你}' : '等 ' + ctx.name(F.cur)) + ' · 你是' + nm[my] + '色 ' + dn(me) + '/4' };
    },
  };

  // ======================================================================
  // 宝石商会：珠宝柜台，真的钞票叠和会转的宝石
  // ======================================================================
  const COL = ['w', 'u', 'g', 'r', 'k'], ALL = COL.concat(['y']), GC = { w: '#f4f6ff', u: '#4a8df0', g: '#35b86f', r: '#e8475a', k: '#4b465c', y: '#ffc93d' };
  const { BILL, GEMN } = NMC.games.gems;
  const rrect = (g, x, y, w, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const chip = (g, c, n, x, y, r, sq) => { g.fillStyle = GC[c]; g.strokeStyle = '#2a1c22'; g.lineWidth = 5; if (sq) rrect(g, x - r, y - r * .82, r * 2, r * 1.64, 10); else circle(g, x, y, r); g.fill(); g.stroke(); g.fillStyle = c === 'w' || c === 'y' ? '#2a1c22' : '#fff'; g.font = '900 ' + r * 1.45 + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, y + r * .08); };
  const gemCard = c => ({ k: 'gem', pid: 'g' + [c.id, c.b, c.p].join('_') + JSON.stringify(c.cost), name: GEMN[c.b], info: null, paint(g, W, H) {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, W, H); const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, GC[c.b]); q.addColorStop(1, '#fff3da'); g.fillStyle = q; g.globalAlpha = .75; rrect(g, 10, 10, W - 20, H - 20, 20); g.fill(); g.globalAlpha = 1;
    if (c.p) { g.fillStyle = '#2a1c22'; g.font = '900 92px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineWidth = 12; g.strokeStyle = '#fff'; g.strokeText(c.p, 24, 96); g.fillText(c.p, 24, 96); }
    const cs = COL.filter(x => c.cost[x]), r = 44; cs.forEach((x, i) => chip(g, x, c.cost[x], cs.length < 3 ? W / 2 + (i - (cs.length - 1) / 2) * 100 : i < 2 || cs.length === 4 ? 74 + (i % 2) * 108 : W / 2, cs.length < 3 ? H - 66 : H - 146 + ((i / 2) | 0) * 88, r, true)); } });
  const vipCard = (nb, miss) => ({ k: 'vip', pid: 'v' + nb.id + JSON.stringify(nb.need), name: '贵宾', paint(g, W, H) { g.fillStyle = '#1c1626'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffd36b'; g.lineWidth = 9; rrect(g, 14, 14, W - 28, H - 28, 20); g.stroke(); g.fillStyle = '#ffd36b'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '900 66px system-ui,sans-serif'; g.fillText('VIP+' + nb.p, W / 2, 92); const cs = COL.filter(x => nb.need[x]); cs.forEach((x, i) => chip(g, x, nb.need[x], cs.length === 1 ? W / 2 : 80 + (i % 2) * 98 + (cs.length === 3 && i === 2 ? 49 : 0), 172 + ((i / 2) | 0) * 104, 46)); } });
  function needOf(seat, card) { let gold = 0; const pay = {}; COL.forEach(c => { const n = Math.max(0, (card.cost[c] || 0) - seat.bon[c]), u = Math.min(n, seat.tok[c]); if (u) pay[c] = u; gold += n - u; }); if (gold) pay.y = gold; return { pay, short: Math.max(0, gold - seat.tok.y) }; }
  AD.gems = {
    title: '💎 宝石商会', me: v => v.lx.me, N: v => v.lx.n,
    env: () => ({ Rt: 4.5, eye: { h: 6.5, b: 0.2, p: -61 * DEG } }),
    build(p, v, T, ctx) {
      const X = v.lx, me = X.me, my = X.seats[me], ui = ctx.ui, opts = v.options || [], can = !!v.canAct, turn = can && X.phase === 'turn' && X.cur === me, scep = X.phase === 'scep', cards = [], pieces = [], labels = [], gests = [];
      if (ui.gk !== p.phase.phaseId) { ui.gk = p.phase.phaseId; ui.gs = { tok: [], card: null }; ui.gq = null; ui.go = []; }
      const sel = ui.gs, upd = q => { Object.assign(sel, q); p.rerender(); };
      // 两步操作：先选行动，收到新画面后自动发第二步
      const seq = (first, then) => { ui.gq = { want: first, ids: then }; ctx.send([first]); };
      if (ui.gq && turn && X.step === ui.gq.want) { const q = ui.gq; ui.gq = null; setTimeout(() => { ui.fpend = false; ctx.send(q.ids); }, 0); }
      const Ev = X.ev; if (Ev && ui.gev !== Ev.id) { const old = ui.gev; ui.gev = Ev.id; if (old !== undefined) { if (Ev.noble !== undefined) { ctx.banner('👑 VIP 贵宾到访 ' + (Ev.s === me ? '你' : ctx.name(Ev.s)) + ' +3分', 'k-win'); gests.push({ s: Ev.s, k: 'thumb', id: 'n' + Ev.id, dur: 3 }); } else if (Ev.kind === 'buy') gests.push({ s: Ev.s, k: 'thumb', id: 'b' + Ev.id, dur: 1.8, t: -.5 }); } }
      const S0 = 0.76, xs = i => -1.18 + i * 0.86, zs = l => [0.72, -0.42, -1.56][l], isSel = (f, l, i) => sel.card && sel.card.f === f && sel.card.l === l && sel.card.i === i;
      const tapC = (f, l, i) => (turn && !X.step ? () => upd({ tok: [], card: isSel(f, l, i) ? null : { f, l, i } }) : null);
      const pop = c => ({ k: 'plus', big: c.p ? '+' + c.p : '', name: GEMN[c.b], d: '标价：' + COL.filter(x => c.cost[x]).map(x => BILL[x] + c.cost[x] + '张').join('、') + '。买下后归你收藏' + (c.p ? '，加' + c.p + '分' : '') + '，以后每次买东西都少付1张' + BILL[c.b] + '。' });
      X.nobles.forEach((nb, i) => { const miss = COL.reduce((a, c) => a + Math.max(0, (nb.need[c] || 0) - my.bon[c]), 0); cards.push({ key: 'nb' + nb.id, c: vipCard(nb), zone: 'table', up: true, x: (i - (X.nobles.length - 1) / 2) * .84, z: -2.72, s: .7, hl: miss <= 2, tap: () => toast('VIP 贵宾：收藏 ' + COL.filter(c => nb.need[c]).map(c => GEMN[c] + '×' + nb.need[c]).join('、') + ' 时自动到访，加' + nb.p + '分。你还差 ' + miss + ' 颗') }); });
      [2, 1, 0].forEach(l => {
        if (X.decks[l]) { range(Math.min(3, X.decks[l])).forEach(j => cards.push({ key: 'dk' + l + '_' + j, c: null, zone: 'table', up: false, x: -2.08, z: zs(l), y: j * .03, s: S0, hl: j === 2 && isSel('d', l, -1), tap: tapC('d', l, -1) })); labels.push({ key: 'dk' + l, t: ['普通', '精品', '珍藏'][l] + ' ' + X.decks[l], p: [-2.08, .12, zs(l) + .42] }); }
        X.market[l].forEach((c, i) => { if (!c) return; const nd = needOf(my, c), on = isSel('m', l, i), q = { x: xs(i), z: zs(l) };
          cards.push({ key: 'c' + c.id, c: gemCard(c), info: pop(c), zone: 'table', up: true, x: q.x, z: q.z, y: on ? .12 : 0, s: S0, hl: on || (turn && nd.short === 0), from: { key: 'dk' + l + '_2' }, flipFirst: true, tap: tapC('m', l, i), exit: Ev && (Ev.kind === 'buy' || Ev.kind === 'res') ? { seat: Ev.s } : null });
          pieces.push({ key: 'g' + c.id, k: 'gem', x: q.x + .1, z: q.z - .06, y: on ? .2 : .07, s: .42, color: GC[c.b], float: true, from: { key: 'none' }, exit: null }); });
      });
      // 上一位买走的牌飞向他
      T.debug.cards.forEach((o, k) => { if (/^c\d/.test(k) && o.sp && o.sp.zone === 'table' && Ev && Ev.s !== undefined) o.sp.exit = { seat: Ev.s }; });
      // 银行：六叠钞票
      const zb = 1.78, xb = i => -1.9 + i * .76, xm = i => -1.75 + i * .7, tapTok = c => { if (!turn || X.step) return; if (c === 'y') return toast('金钞能顶任何颜色，只有“预留”时才送 1 张'); if (!X.bank[c]) return toast('银行没有' + BILL[c] + '了'); const t = sel.tok, hs = t.includes(c); let n;
        if (t.length === 2 && t[0] === c && t[1] === c) n = []; else if (hs && t.length === 1 && X.bank[c] >= 4) n = [c, c]; else if (hs) n = t.filter(x => x !== c); else if (t.length === 2 && t[0] === t[1]) n = [c]; else if (t.length < 3) n = t.concat([c]); else return toast('最多拿3种不同的钞票'); upd({ tok: n, card: null }); };
      ALL.forEach((c, i) => { const n = X.bank[c], k = sel.tok.filter(x => x === c).length; range(n).forEach(j => pieces.push({ key: 'bk' + c + j, k: 'bill', x: xb(i), z: zb, y: j * .052 + (j >= n - k ? .22 : 0), yaw: (j % 3 - 1) * .06, s: 1.05, color: GC[c] })); labels.push({ key: 'bk' + c, cls: 'tap' + (k ? ' go' : ''), t: BILL[c][0] + '×' + n + (k ? ' 拿' + k : ''), p: [xb(i), .1, zb + .42], tap: () => tapTok(c) }); });
      const bank = { onCell: null };
      // 每个人面前：钞票叠 + 收藏的宝石
      const drop = turn && X.step === 'drop';
      X.seats.forEach((st, s) => {
        const mine = s === me, a = T.angOf(s), at = (x, d) => T.front(s, d, x), al = ALL.filter(c => st.tok[c]);
        if (mine) { ALL.forEach((c, i) => { range(st.tok[c]).forEach(j => pieces.push({ key: 't' + s + c + j, k: 'bill', x: xm(i), z: 2.75, y: j * .052, yaw: (j % 3 - 1) * .08, s: .9, color: GC[c], from: { key: 'bk' + c + Math.max(0, X.bank[c]) }, carrier: s })); range(Math.min(st.bon[c] || 0, 7)).forEach(j => pieces.push({ key: 'b' + s + c + j, k: 'gem', x: xm(i) - .2 + (j % 3) * .2, z: 3.5 + ((j / 3) | 0) * .2, y: .02, s: .3, color: GC[c], from: { seat: s } }));
          if (st.tok[c] || st.bon[c]) labels.push({ key: 'my' + c, cls: 'tap' + (drop && st.tok[c] ? ' warn' : ''), t: drop && st.tok[c] ? '还1张' : c === 'y' ? '万能' + st.tok.y : '能付' + (st.tok[c] + st.bon[c]), p: [xm(i), .1, 3.13], tap: drop && st.tok[c] ? () => ctx.send(['x' + c]) : null }); }); }
        else { al.forEach((c, i) => range(st.tok[c]).forEach(j => { const q = at((i - (al.length - 1) / 2) * .5, 1.12); pieces.push({ key: 't' + s + c + j, k: 'bill', x: q.x, z: q.z, y: j * .045, yaw: a, s: .72, color: GC[c], from: { key: 'bk' + c + Math.max(0, X.bank[c]) }, carrier: s }); }));
          COL.filter(c => st.bon[c]).forEach((c, i, l) => { range(Math.min(st.bon[c], 5)).forEach(j => { const q = at((i - (l.length - 1) / 2) * .46, .62 - j * .02); pieces.push({ key: 'b' + s + c + j, k: 'gem', x: q.x, z: q.z, y: j * .2, s: .32, color: GC[c], from: { seat: s } }); }); }); }
        if (!mine) cards.push(...backs(s, st.res, { from: { key: 'none' } }));
      });
      const res = X.myRes.map((c, i) => ({ key: 'c' + c.id, c: gemCard(c), info: pop(c), zone: 'fan', seat: me, mine: true, i, n: X.myRes.length, s: .95, sel: isSel('r', 0, i), hl: isSel('r', 0, i) || (turn && needOf(my, c).short === 0), tap: tapC('r', 0, i) }));
      cards.push(...res);
      const k0 = s => X.order.indexOf(s), pay = o => Object.keys(o).map(c => BILL[c] + o[c]).join(' + '), D = { prompt: '', opts: [], cols: 3 }, total = ALL.reduce((a, c) => a + my.tok[c], 0);
      if (X.phase === 'over') D.prompt = '对局结束';
      else if (scep && can && X.scep === me) {
        const ord = ui.go; D.prompt = '🪄 {y:你分最少，拿到顺位权杖}：按顺序点人，排出这一圈谁先谁后'; D.opts = range(X.n).map(t => ({ t: (ord.includes(t) ? '①②③④'[ord.indexOf(t)] + ' ' : '') + (t === me ? '你' : ctx.ava(t) + ctx.name(t)) + ' ' + X.seats[t].pts + '分', sel: ord.includes(t), on: () => { ui.go = ord.includes(t) ? ord.filter(x => x !== t) : ord.concat([t]); p.rerender(); } })); D.cols = 2; D.go = { t: ord.length === X.n ? '确认顺序' : '还差 ' + (X.n - ord.length) + ' 人', dis: ord.length !== X.n, on: () => ctx.send(ord.map(t => 'o' + t)) };
      } else if (scep) D.prompt = '等 ' + ctx.name(X.scep) + ' 用顺位权杖排这一圈的顺序…';
      else if (!turn) D.prompt = '等 ' + ctx.name(X.cur) + ' 行动…' + (X.last ? '　{r:最后一圈}' : '');
      else if (drop) { D.prompt = '{r:钞票最多10张}：点你面前的钞票还给银行（还要还 ' + (total - 10) + ' 张）'; D.opts = ALL.filter(c => my.tok[c]).map(c => ({ t: '还 ' + BILL[c], on: () => ctx.send(['x' + c]) })); }
      else if (X.step) { D.prompt = '处理中…'; D.alt = null; D.go = { t: '↩ 重新选', cls: 'alt', on: () => { ui.gq = null; ctx.send(['back']); } }; }
      else if (sel.tok.length) {
        const need = Math.min(3, COL.filter(c => X.bank[c] > 0).length), dbl = sel.tok.length === 2 && sel.tok[0] === sel.tok[1], ok = dbl || sel.tok.length === need;
        D.prompt = (ok ? '拿 ' + (dbl ? BILL[sel.tok[0]] + ' 2 张' : sel.tok.map(c => BILL[c]).join('、')) : '再点 ' + (need - sel.tok.length) + ' 种不同的钞票（同一种再点一次拿2张，要有≥4张）') + (ok && total + sel.tok.length > 10 ? '　{y:拿完要还回 ' + (total + sel.tok.length - 10) + ' 张}' : '');
        D.alt = { t: '清空', on: () => upd({ tok: [] }) }; D.go = { t: '拿钱', dis: !ok, on: () => (dbl ? seq('take2', ['d' + sel.tok[0]]) : seq('take3', sel.tok.map(c => 'g' + c))) };
      } else if (sel.card) {
        const q = sel.card, c = q.f === 'm' ? X.market[q.l][q.i] : q.f === 'r' ? X.myRes[q.i] : null, canRes = my.res < 3 && q.f !== 'r', nd = c && needOf(my, c);
        const doRes = { t: '预留' + (X.bank.y ? '，送1金钞' : ''), on: () => seq('res', [q.f === 'm' ? 'rm' + q.l + '_' + q.i : 'rd' + q.l]) };
        if (c) { D.prompt = '{b:' + GEMN[c.b] + (c.p ? ' +' + c.p + '分' : '') + '}　标价 ' + pay(Object.fromEntries(COL.filter(x => c.cost[x]).map(x => [x, c.cost[x]]))) + (nd.short ? '　{r:还差' + nd.short + '张}' : '　{g:买得起}');
          const buy = { t: nd.short ? '钱不够' : Object.keys(nd.pay).length ? '付 ' + pay(nd.pay) + ' 买下' : '免费买下', dis: !!nd.short, on: () => seq('buy', [q.f === 'm' ? 'bm' + q.l + '_' + q.i : 'br' + q.i]) }; D.go = buy; if (canRes) D.alt = doRes; }
        else { D.prompt = '盲抽「' + ['普通', '精品', '珍藏'][q.l] + '」最上面一张，先预留在手里' + (canRes ? '' : '（预留已满3张）'); if (canRes) D.go = doRes; }
      } else { D.prompt = '{y:你的回合}：点钞票拿钱，或点一张宝石买下/预留' + (X.last ? '　{r:最后一圈！}' : ''); if (opts.some(o => o.id === 'pass')) D.go = { t: '没事可做，跳过', cls: 'alt', on: () => ctx.send(['pass']) }; }
      const seats = X.seats.map((st, s) => ({ nFan: st.res, rest: s === me ? [1.5, .35] : null, fan: s === me ? [0, 1.7, -.12] : null, cur: X.phase === 'turn' && X.cur === s, tag: (X.scep === s ? '🪄' : '') + (k0(s) >= 0 ? '①②③④'[k0(s)] : '') + ' {y:' + st.pts + '分} 💎' + COL.reduce((a, c) => a + (st.bon[c] || 0), 0) + (st.res ? ' 📌' + st.res : '') }));
      return { seats, cards, pieces, labels, gests, dock: D, sub: '第' + X.round + '圈 · 你 {y:' + my.pts + '/' + X.goal + '分}' + (X.last ? ' {r:最后一圈}' : '') };
    },
  };

  // ======================================================================
  // 围桌推理：篝火边坐一圈，手里扣着身份牌，投票时一起指人
  // ======================================================================
  const SEATID = { wolf: /^[sp](\d+)$/, onenight: /^s(\d+)$/, dual: /^s(\d+)$/, forest: /^[tfewp](\d+)$/ };
  function talk(title, id, o) {
    o = o || {};
    return {
      title, me: (v, p) => p.mySeat, N: v => v.fp.alive.length, env: () => ({ camp: true }),
      build(p, v, T, ctx) {
        const F = v.fp, me = p.mySeat, n = F.alive.length, ui = ctx.ui, cards = [], labels = [], gests = [], pub = p.phase.kind === 'public';
        const night = /^(n1|n2|night|deal)$/.test(F.k), opts = v.options || [], rx = SEATID[id], seatOf = q => { const m = rx.exec(q.id); return m && +m[1] < n && +m[1] !== undefined ? +m[1] : null; };
        const selT = opts.filter(q => ctx.sel.includes(q.id) || (v.locked && (v.selected || []).includes(q.id))).map(seatOf).find(x => x !== null);
        // 我的身份牌拿在手里，牌面朝我、牌背朝别人；旁边有人时点一下，整叠扣到桌上，再点拿起来
        const down = !!ui.fcover, flip = () => { ui.fcover = !down; p.rerender(); };
        const mc = v.cards || [], f0 = T.front(me, 2.5), dead = mc.filter(c => c.dead), liveC = mc.filter(c => !c.dead), prey = F.mine || [], out = !F.alive[me];
        const roles = (out ? [] : liveC).map((c, i) => ({ key: 'me' + i + c.k + (c.name || ''), c, info: c.info, tap: flip }));
        const fan = (down ? [] : roles).concat(prey.map(c => ({ key: 'pr' + c, c: { k: 'num', big: String(c), name: '捕食卡' } })));
        fan.forEach((x, i) => cards.push(Object.assign(x, { zone: 'fan', seat: me, mine: true, i, n: fan.length, s: fan.length <= 3 ? 1.12 : fan.length > 7 ? .88 : 1, tap: x.tap || null })));
        if (down && roles.length) { const y = prey.length ? -1.3 : 0; cards.push(...row(roles.map(x => Object.assign(x, { up: false, hl: true, info: null })), f0.x + y, f0.z, .86, { s: .8 })); labels.push({ key: 'cover', cls: 'tap go', t: '点一下拿起来', p: [f0.x + y, .1, f0.z + .75], tap: flip }); }
        cards.push(...row(dead.concat(out ? liveC : []).map((c, i) => ({ key: 'med' + i, c: c.dead ? c : null, up: !!c.dead })), f0.x, f0.z, .7, { s: .62 }));
        // 桌子中间的公共牌
        const mid = []; (v.table || []).forEach(t => { if (t.player === undefined) (t.parts || [t]).forEach(q => { if (q.cards && q.cards.length) mid.push(q); }); });
        const midOpt = opts.filter(q => q.card && q.card.back); let mx = mid.reduce((a, q) => a + q.cards.length, 0) + mid.length * .4, x0 = -mx * .42;
        mid.forEach((q, gi) => { q.cards.forEach((c, i) => { const om = !q.parts && midOpt[i]; cards.push({ key: 'mid' + gi + '_' + i, c: c.back ? null : c, zone: 'table', up: !c.back, x: x0 + .42 + i * .84, z: .55, s: .74, hl: om && (ctx.can || ctx.sel.includes(om.id)), tap: om && ctx.can ? () => ctx.set([om.id]) : null }); }); labels.push({ key: 'mid' + gi, t: q.label, p: [x0 + q.cards.length * .42, .1, 1.28] }); x0 += q.cards.length * .84 + .34; });
        const tb = {}; (v.table || []).forEach(t => { if (t.player !== undefined) tb[t.player] = t; });
        range(n).forEach(s => {
          if (s !== me) {
            const t = tb[s], cs = t && t.cards ? t.cards : [{ back: true }], up = cs.filter(c => !c.back), dn = cs.length - up.length, q = T.front(s, 1.5);
            if (F.alive[s]) cards.push(...backs(s, dn, { from: null, s: 1.15 })); else cards.push(...row(range(dn).map(i => ({ key: 'h' + s + '_' + i, c: null, up: false })), q.x, q.z, .7, { s: .7, yaw: .3 }));
            cards.push(...row(up.map((c, i) => ({ key: 'up' + s + '_' + i, c, from: { seat: s, n: 2 } })), q.x, q.z, .7, { s: .72 }));
          }
          const sk = F.skills && F.skills[s]; if (sk && sk.length) { const q = T.front(s, s === me ? 2.9 : 1.3, s === me ? -1.7 : 0); cards.push(...row(sk.map(k => ({ key: 'sk' + s + k, c: { k: 'skill', name: k }, info: (() => { const G = NMC.games.forest.SK, e = Object.keys(G).find(e => G[e][0] === k); return { k: 'plus', name: k, d: e ? G[e][1] : '' }; })(), from: { key: 'lot' }, carrier: s })), q.x, q.z, Math.min(.5, 1.8 / sk.length), { s: .5 })); }
        });
        if (F.auc) { cards.push({ key: 'lot', c: { k: 'skill', name: F.auc.n }, info: { k: 'plus', name: F.auc.n, d: F.auc.d }, zone: 'table', up: true, x: 0, z: .55, s: 1.15, hl: true }); labels.push({ key: 'lot', cls: 'go', t: F.auc.leader === null ? '还没人出价' : ctx.name(F.auc.leader) + ' 出 ' + F.auc.price + ' 血', p: [0, .1, 1.6] }); }
        // 开票：每个人的手一起指向他投的人
        const vt = F.votes; if (vt && ui.fvt !== vt.id) { const first = ui.fvt === undefined && ui.fvs !== p.gameId; ui.fvt = vt.id; if (!first || F.k !== 'vote') vt.v.forEach((t, s) => { if (t !== null && t !== s && s !== me) gests.push({ s, k: 'point', to: { seat: t }, id: 'v' + vt.id, dur: 5, t: -s * .12 }); }); } ui.fvs = p.gameId;
        if (F.hunt) F.hunt.t.slice(0, 1).forEach(t => gests.push({ s: F.hunt.a, k: 'point', to: { seat: t }, id: 'h' + F.hunt.id, dur: 6 }));
        const acted = {}; (v.table || []).forEach(t => { if (t.player !== undefined && /✓/.test(t.label || '')) acted[t.player] = 1; });
        const choose = q => { if (q.disabled) return toast(plain(q.why || '现在不能选')); if (q.now) return ctx.send([q.id]); ctx.set([q.id]); };
        const seats = range(n).map(s => { const q = ctx.can ? opts.find(x => seatOf(x) === s && !x.disabled) : null;
          return { nFan: s === me ? (out ? 0 : fan.length) : F.alive[s] ? cards.filter(c => c.zone === 'fan' && c.seat === s).length : 0, cur: F.cur === s, out: !F.alive[s], tap: q && s !== me ? () => choose(q) : null, aim: s === me && selT !== undefined && selT !== me ? { seat: selT } : null,
            tag: !F.alive[s] ? '{r:出局}' : (F.pos ? F.pos[s] + '号 {y:' + F.hp[s] + '血}' + (F.prot.includes(s) ? '🛡' : '') + (F.hib.includes(s) ? '💤' : '') : '') + (acted[s] ? '{g:✓}' : '') }; });
        cards.forEach(c => { if (c.zone === 'fan' && c.seat !== me && seats[c.seat].tap) { c.tap = seats[c.seat].tap; c.hl = selT === c.seat || n <= 6; } });
        // 操作台：牌扣着的时候，私密提示也一起收起来
        const shut = down && !pub, D = { prompt: shut ? '牌扣在桌上，点一下拿起来看身份和提示' : v.hint, opts: [], cols: 2 }, info = (v.info || []).filter(x => !(F.pos && /^(捕食卡|你的技能)：/.test(x)));
        if (!down) D.priv = info.slice(-4).join('　');
        const vis = opts.filter(q => !(q.card && q.card.back)), nSeat = vis.filter(q => seatOf(q) !== null).length;
        D.opts = vis.map(q => { const t = seatOf(q), lab = plain(q.label), nm = t !== null && (lab.replace(/^\d+号[（(]?|[）)]$/g, '') === ctx.name(t) || lab === ctx.name(t)); return { t: nm ? ctx.ava(t) + ' ' + (t === me ? '自己' : ctx.name(t)) : lab, dis: v.locked || !v.canAct || !!q.disabled, sel: ctx.sel.includes(q.id) || (v.locked && (v.selected || []).includes(q.id)), on: () => { choose(q); if (t !== null && t !== me && !q.now) T.lookAtSeat(t, true); } }; });
        if (shut && !F.pos && v.canAct && !v.locked) D.opts = [{ t: '🖐 拿起牌再选', on: flip }]; // 选项里会写着身份，牌扣着时也收起来
        midOpt.length && !shut && (D.prompt += '　（点桌上发光的牌）');
        const longest = Math.max(0, ...D.opts.map(q => [...q.t].length)); D.cols = vis.length <= 1 ? 1 : longest <= 6 ? (vis.length > 8 ? 4 : 3) : longest <= 13 ? 2 : 1; if (nSeat > 6 && longest <= 9) D.cols = 3; if (shut && !F.pos) D.cols = 1;
        if (v.locked && !pub && !F.pos && !shut) D.prompt = '已确认，等其他人…';
        ctx.stdGo(D, opts);
        return { seats, cards, labels, gests, night: night || (F.k === 'hunter' && false), dock: D, sub: ctx.label };
      },
    };
  }
  AD.wolf = talk('🐺 狼人杀', 'wolf'); AD.dual = talk('🐺 三人双身份', 'dual'); AD.onenight = talk('🌙 一夜狼人', 'onenight');
  AD.forest = talk('🌲 森林之战', 'forest');
})();
