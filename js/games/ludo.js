// 飞行棋（2-4人）：严格回合制，只有轮到的人能掷骰子和走飞机，房主端掷骰并校验。
// 规则（常见中国版）：掷到6才能起飞；掷到6再掷一次，连续第三个6作废；
// 停在自己颜色的格子往前跳到下一个同色格；停在自己的「飞」格直接飞过12格；
// 停在别人飞机所在的格子把它们全部撞回基地；回终点必须刚好走到，多出来的步数往回退。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const LOOP = 52, HOME0 = 52, GOAL = 57, FLY = 17, FLY_TO = 29, LAST_JUMP = 47;
  const COL = ['红', '黄', '蓝', '绿'];
  const CE = ['🔴', '🟡', '🔵', '🟢'];

  // 15×15 棋盘：外圈52格的坐标（从红色起点开始顺时针）
  const rot = ([x, y], k) => { for (let i = 0; i < k; i++) [x, y] = [14 - y, x]; return [x, y]; };
  const PATH = [];
  const seg = (x0, y0, x1, y1) => { const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0); let x = x0, y = y0; for (;;) { PATH.push([x, y]); if (x === x1 && y === y1) break; x += dx; y += dy; } };
  seg(1, 6, 5, 6); seg(6, 5, 6, 0); seg(7, 0, 7, 0); seg(8, 0, 8, 5); seg(9, 6, 14, 6); seg(14, 7, 14, 7);
  seg(14, 8, 9, 8); seg(8, 9, 8, 14); seg(7, 14, 7, 14); seg(6, 14, 6, 9); seg(5, 8, 0, 8); seg(0, 7, 0, 7); seg(0, 6, 0, 6);
  const idx = ([x, y]) => y * 15 + x;
  const absOf = (c, p) => (13 * c + p - 1) % LOOP; // 颜色 c 的第 p 步在外圈的位置
  const HANGAR = [[2, 2], [3, 2], [2, 3], [3, 3]];
  // 颜色 c 的飞机在第 p 步时画在哪一格（p：-1 基地，0 起飞点，1-51 外圈，52-56 终点跑道，57 到达）
  function cellOf(c, p, k) {
    if (p < 0) return idx(rot(HANGAR[k], c));
    if (p === 0) return idx(rot([0, 5], c));
    if (p <= 51) return idx(PATH[absOf(c, p)]);
    if (p < GOAL) return idx(rot([p - 51, 7], c));
    return idx(rot([6, 7], c));
  }
  const ownColor = p => p >= 1 && p <= 51 && (p - 1) % 4 === 0;

  function finish(st, winners, reason) {
    st.over = true;
    st.result = { winnerLabel: winners.length === 1 ? NMC.seatName(st, winners[0]) + ' 胜' : '平局', reason, winners, score: [...Array(st.n).keys()].map(s => (winners.includes(s) ? 1 : 0)), lines: [] };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}' + (reason ? '（' + reason + '）' : ''));
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }

  const G = { id: 'ludo', name: '飞行棋', min: 2, max: 4, openInfo: true, desc: '每人4架飞机，掷骰子轮流走，掷到6才能起飞。跳到同色格、走捷径飞过去、撞回别人的飞机，最先让4架飞机都回到终点的人胜。约20分钟。' };
  const COLORS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
  const turnPhase = st => NMC.newPhase(st, 'turn', { label: '轮到 ' + NMC.seatName(st, st.cur) + ' ' + CE[st.col[st.cur]], seconds: 600, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] });
  G.setup = function (names) {
    const n = Math.max(2, Math.min(4, names.length));
    const st = { game: 'ludo', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, col: COLORS[n], pl: [...Array(n)].map(() => [-1, -1, -1, -1]), cur: R.int(n), step: 'roll', die: 0, sixes: 0, last: null, trail: [] };
    NMC.pub(st, st.col.map((c, s) => CE[c] + NMC.seatShort(s)).join('　') + '　由 ' + NMC.seatShort(st.cur) + ' 先掷。');
    turnPhase(st);
    return st;
  };

  // 计算一架飞机走 r 步的结果（不改状态）：落点、途经的停靠点、会撞回谁
  function plan(st, s, k, r) {
    const c = st.col[s], p0 = st.pl[s][k];
    if (p0 >= GOAL) return null;
    if (p0 < 0) return r === 6 ? { to: 0, stops: [0], hits: [], note: '起飞' } : null;
    let to = p0 + r, note = '';
    if (to > GOAL) { to = GOAL - (to - GOAL); note = '多出的步数往回退'; }
    const stops = [to];
    if (to === FLY) { to = FLY_TO; stops.push(to); note = '✈ 走捷径飞过12格'; if (to <= LAST_JUMP) { to += 4; stops.push(to); note += '，再跳4格'; } }
    else if (ownColor(to) && to <= LAST_JUMP) {
      to += 4; stops.push(to); note = '踩到同色格，跳4格';
      if (to === FLY) { to = FLY_TO; stops.push(to); note += '，再飞过12格'; }
    }
    const hits = [];
    for (const q of stops) {
      if (q < 1 || q > 51) continue;
      const a = absOf(c, q);
      st.pl.forEach((ps, o) => { if (o === s) return; ps.forEach((pp, j) => { if (pp >= 1 && pp <= 51 && absOf(st.col[o], pp) === a && !hits.some(h => h[0] === o && h[1] === j)) hits.push([o, j]); }); });
    }
    return { to, stops, hits, note };
  }
  const movable = (st, s) => [0, 1, 2, 3].filter(k => plan(st, s, k, st.die));

  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : []);
  const doneCnt = (st, s) => st.pl[s].filter(p => p >= GOAL).length;
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [CE[st.col[s]] + '到达' + doneCnt(st, s) + '/4'] }));

  function cells(st) {
    const cl = Array(225).fill(''), tx = Array(225).fill('');
    for (let c = 0; c < 4; c++) {
      for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) cl[idx(rot([x, y], c))] = 'yd y' + c;
      HANGAR.forEach(h => { cl[idx(rot(h, c))] = 'sp y' + c; });
      cl[idx(rot([0, 5], c))] = 'lp y' + c;
      for (let p = HOME0; p < GOAL; p++) cl[idx(rot([p - 51, 7], c))] = 'hm k' + c;
      cl[idx(rot([6, 7], c))] = 'gl k' + c;
    }
    PATH.forEach((xy, a) => { cl[idx(xy)] = 'tr k' + (a % 4); });
    for (let c = 0; c < 4; c++) { cl[idx(PATH[absOf(c, FLY)])] += ' fly'; cl[idx(PATH[absOf(c, FLY_TO)])] += ' flyto'; }
    for (const i of [idx([6, 6]), idx([8, 6]), idx([6, 8]), idx([8, 8]), idx([7, 7])]) cl[i] = 'gl';
    // 飞机
    const stack = {};
    st.pl.forEach((ps, s) => ps.forEach((p, k) => {
      const i = cellOf(st.col[s], p, k);
      (stack[i] = stack[i] || { c: st.col[s], n: 0 }).n++;
    }));
    for (const i in stack) { cl[i] += ' pc pc' + stack[i].c; tx[i] = stack[i].n > 1 ? String(stack[i].n) : '✈'; }
    if (st.last) st.last.forEach(i => { cl[i] += ' lt'; });
    return { cl, tx };
  }

  G.view = function (st, s) {
    const ph = st.phase, my = ph.key === 'turn' && s === st.cur && !st.over;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: my, locked: false, selected: null, hint: '', compact: true };
    const { cl, tx } = cells(st);
    v.fp = { col: st.col, cur: st.cur, step: st.step, roll: st.roll || null, planes: st.pl.map((ps, o) => ps.map((p, k) => ({ p, at: cellOf(st.col[o], p, k), done: p >= GOAL, home: p < 0 }))), base: cells(Object.assign({}, st, { pl: [], last: null })).cl };
    const dieTxt = st.die ? '🎲' + st.die : '';
    v.boards = [{ label: st.col.map((c, t) => CE[c] + (t === st.cur && !st.over ? '{b:' + NMC.seatShort(t) + '}' : NMC.seatShort(t)) + ' ' + doneCnt(st, t) + '/4').join('　') + (dieTxt && st.step === 'move' ? '　' + dieTxt : ''), w: 15, h: 15, style: 'aero', cells: cl, text: tx }];
    if (st.over) return v;
    if (!my) { v.hint = s >= 0 && s < st.n ? '等 ' + NMC.seatName(st, st.cur) + (st.step === 'roll' ? ' 掷骰子。' : ' 走飞机（掷到 ' + st.die + '）。') : '观战中。'; return v; }
    const c = st.col[s];
    if (st.step === 'roll') {
      v.hint = '你是' + CE[c] + COL[c] + '色。' + (st.sixes ? '{y:刚才掷到6，再掷一次！}' : '掷到6才能起飞。');
      v.options.push({ id: 'roll', label: '🎲 掷骰子', now: true });
      return v;
    }
    v.hint = '掷到 {b:' + st.die + '}。点一架亮起的飞机，再点一次就走。';
    const seenCell = new Set();
    movable(st, s).forEach(k => {
      const at = cellOf(c, st.pl[s][k], k);
      if (seenCell.has(at)) return; seenCell.add(at);
      const pn = plan(st, s, k, st.die);
      const where = pn.to >= GOAL ? '到达终点' : pn.to === 0 ? '起飞点' : pn.to > 51 ? '终点跑道第' + (pn.to - 51) + '格' : '第' + pn.to + '格';
      v.options.push({ id: 'm' + k, at: 'bd0_' + at, label: '这架飞机' + (pn.note ? '：' + pn.note + '，' : '：') + '走到' + where + (pn.hits.length ? '，{r:撞回 ' + [...new Set(pn.hits.map(h => NMC.seatShort(h[0])))].join('、') + ' 的 ' + pn.hits.length + ' 架飞机}' : '') });
    });
    return v;
  };

  function nextTurn(st) {
    st.cur = (st.cur + 1) % st.n; st.step = 'roll'; st.sixes = 0; st.die = 0;
    turnPhase(st);
  }
  G.act = function (st, s, ids) {
    if (st.phase.key !== 'turn' || s !== st.cur) return '还没轮到你';
    const id = ids[0];
    if (st.step === 'roll') {
      if (id !== 'roll') return '先掷骰子';
      const d = R.int(6) + 1;
      st.die = d; st.roll = { s, d, id: ((st.roll && st.roll.id) || 0) + 1 };
      if (d === 6) st.sixes++;
      if (st.sixes >= 3) { NMC.pub(st, NMC.seatShort(s) + ' 🎲6，{y:连续第三个6作废}，换下一位'); nextTurn(st); return null; }
      const ms = movable(st, s);
      if (!ms.length) {
        NMC.pub(st, NMC.seatShort(s) + ' 🎲' + d + '，没有能走的飞机');
        if (d === 6) { st.step = 'roll'; return null; }
        nextTurn(st); return null;
      }
      st.step = 'move';
      NMC.pub(st, NMC.seatShort(s) + ' 🎲' + d);
      return null;
    }
    if (id[0] !== 'm') return '先选一架飞机';
    const k = +id.slice(1);
    if (!(k >= 0 && k < 4)) return '无效飞机';
    const pn = plan(st, s, k, st.die);
    if (!pn) return '这架飞机走不了';
    const c = st.col[s];
    st.last = [cellOf(c, st.pl[s][k], k)];
    st.pl[s][k] = pn.to;
    pn.hits.forEach(([o, j]) => { st.last.push(cellOf(st.col[o], st.pl[o][j], j)); st.pl[o][j] = -1; });
    st.last.push(cellOf(c, pn.to, k));
    const where = pn.to >= GOAL ? '{glow:到达终点！}' : pn.to === 0 ? '起飞' : '';
    NMC.pub(st, CE[c] + NMC.seatShort(s) + (pn.to === 0 ? ' 一架飞机{b:起飞}' : ' 走了' + st.die + '步') + (pn.note && pn.to !== 0 ? '，' + pn.note : '') + (where && pn.to !== 0 ? '，' + where : '') + (pn.hits.length ? '，{shake:{r:撞回 ' + [...new Set(pn.hits.map(h => NMC.seatShort(h[0])))].join('、') + ' 的 ' + pn.hits.length + ' 架飞机！}}' : ''));
    if (doneCnt(st, s) === 4) return finish(st, [s], '4架飞机全部到达终点');
    if (st.die === 6) { st.step = 'roll'; return null; } // 掷到6再掷一次（同一个回合，不重复响铃）
    nextTurn(st);
    return null;
  };
  // 机器人和超时代走：到终点 > 撞人 > 起飞 > 走最远的那架；性格激进的更爱撞人
  G.aiPick = function (st, s, aggr) {
    const ms = movable(st, s);
    if (!ms.length) return null;
    let best = null, bv = -Infinity;
    for (const k of ms) {
      const p0 = st.pl[s][k], pn = plan(st, s, k, st.die);
      let v = (pn.to - Math.max(0, p0)) + R.int(3);
      if (pn.to >= GOAL) v += 100;
      v += pn.hits.length * (40 + 60 * (aggr === undefined ? 0.5 : aggr));
      if (p0 < 0) v += 45;
      if (pn.to > 51 && p0 <= 51) v += 25; // 进入终点跑道就安全了
      // 停下后离对手飞机近（对手掷1-6能撞到）稍微扣分
      if (pn.to >= 1 && pn.to <= 51) {
        const a = absOf(st.col[s], pn.to);
        st.pl.forEach((ps, o) => { if (o === s) return; ps.forEach(pp => { if (pp >= 1 && pp <= 51) { const b = absOf(st.col[o], pp); const dd = (a - b + LOOP) % LOOP; if (dd >= 1 && dd <= 6) v -= 12; } }); });
      }
      if (v > bv) { bv = v; best = k; }
    }
    // 叠在同一格的飞机只列出第一架（走哪架都一样）
    const p = st.pl[s][best];
    return p >= 0 ? st.pl[s].indexOf(p) : best;
  };
  G.endPhase = function (st) {
    if (st.over || st.phase.key !== 'turn') return;
    const s = st.cur, pid = st.phaseId;
    NMC.pub(st, NMC.seatShort(s) + ' 太久没动，替他操作');
    for (let guard = 0; guard < 20 && !st.over && st.phaseId === pid && st.cur === s; guard++) {
      if (st.step === 'roll') G.act(st, s, ['roll']);
      else G.act(st, s, ['m' + G.aiPick(st, s)]);
    }
  };
  G.PATH = PATH; G.plan = plan; G.absOf = absOf; G.cellOf = cellOf; G.rot = rot;
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
