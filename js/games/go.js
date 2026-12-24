// 围棋（中国规则）：9/13/19路可选，提子、禁着点（不能自杀）、打劫（全局同形禁止）、
// 双方连续停一手后进入点目：双方一起标死子，都点同意后数子（子+空），白贴 7.5 目。
// 严格轮流：只有轮到的一方能落子，引擎拒绝其他任何人的落子。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const SIZES = [9, 13, 19];
  const KOMI = 7.5;
  const CE = { 1: '⚫', 2: '⚪' };
  const G = { id: 'go', name: '围棋', min: 2, max: 2, openInfo: true, botMinMs: 1500, desc: '黑白轮流落子围地盘。被围住、没有气的棋子会被提走。双方都停一手后数子，子和围住的空点多的一方胜（白棋贴7.5目）。9路约15分钟，19路约1小时。' };

  // ---------- 规则核心（纯函数，测试里直接用） ----------
  function nbrs(N, i) {
    const x = i % N, y = (i - x) / N, out = [];
    if (x > 0) out.push(i - 1); if (x < N - 1) out.push(i + 1);
    if (y > 0) out.push(i - N); if (y < N - 1) out.push(i + N);
    return out;
  }
  // 一块棋：连在一起的同色子，以及它的气
  function chain(bd, N, i) {
    const c = bd[i], stones = [i], libs = new Set(), seen = new Set([i]);
    for (let k = 0; k < stones.length; k++) {
      for (const j of nbrs(N, stones[k])) {
        if (bd[j] === 0) libs.add(j);
        else if (bd[j] === c && !seen.has(j)) { seen.add(j); stones.push(j); }
      }
    }
    return { stones, libs };
  }
  function hash(bd) { // 32位 FNV，用来判断全局同形
    let h = 0x811c9dc5;
    for (let i = 0; i < bd.length; i++) { h ^= bd[i]; h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36);
  }
  // 试下一手：返回 { bd, caps } 或 { err }
  function tryMove(bd, N, i, c, seen) {
    if (bd[i]) return { err: '这里已经有棋子了' };
    const nb = bd.slice(); nb[i] = c;
    const o = 3 - c, caps = [];
    for (const j of nbrs(N, i)) {
      if (nb[j] === o) { const ch = chain(nb, N, j); if (!ch.libs.size) ch.stones.forEach(k => { if (nb[k]) { nb[k] = 0; caps.push(k); } }); }
    }
    if (!chain(nb, N, i).libs.size) return { err: '禁着点：这里下了自己没有气' };
    if (seen && seen.includes(hash(nb))) return { err: '打劫：不能马上提回（不能让棋盘回到出现过的样子），先在别处下一手' };
    return { bd: nb, caps };
  }
  // 数子：去掉死子后，子 + 只被一种颜色围住的空点
  function score(bd, N, dead) {
    const b = bd.slice();
    (dead || []).forEach(i => { b[i] = 0; });
    const own = Array(N * N).fill(0), seen = new Set();
    for (let i = 0; i < N * N; i++) {
      if (b[i]) { own[i] = b[i]; continue; }
      if (seen.has(i)) continue;
      const reg = [i], border = new Set(); seen.add(i);
      for (let k = 0; k < reg.length; k++) for (const j of nbrs(N, reg[k])) { if (b[j]) border.add(b[j]); else if (!seen.has(j)) { seen.add(j); reg.push(j); } }
      if (border.size === 1) { const c = [...border][0]; reg.forEach(j => { own[j] = c; }); }
    }
    return { own, b: own.filter(x => x === 1).length, w: own.filter(x => x === 2).length };
  }
  // 点目开始时的死子初判：没有自己的眼（相邻的空地都也挨着对方）且气不超过3口的块
  function guessDead(bd, N) {
    const dead = new Set(), done = new Set();
    const regs = [], regOf = Array(N * N).fill(-1);
    for (let i = 0; i < N * N; i++) {
      if (bd[i] || regOf[i] >= 0) continue;
      const r = { pts: [i], border: new Set() }; regOf[i] = regs.length;
      for (let k = 0; k < r.pts.length; k++) for (const j of nbrs(N, r.pts[k])) { if (bd[j]) r.border.add(bd[j]); else if (regOf[j] < 0) { regOf[j] = regs.length; r.pts.push(j); } }
      regs.push(r);
    }
    for (let i = 0; i < N * N; i++) {
      if (!bd[i] || done.has(i)) continue;
      const ch = chain(bd, N, i); ch.stones.forEach(k => done.add(k));
      const eyes = new Set([...ch.libs].map(l => regOf[l]).filter(r => regs[r].border.size === 1));
      if (!eyes.size && ch.libs.size <= 3) ch.stones.forEach(k => dead.add(k));
    }
    return [...dead];
  }
  G.rules = { nbrs, chain, tryMove, score, hash, guessDead, KOMI };

  // ---------- 流程 ----------
  const col = (st, s) => (s === st.black ? 1 : 2);
  const turnPhase = st => NMC.newPhase(st, 'turn', { label: '轮到 ' + NMC.seatName(st, st.cur) + ' ' + CE[col(st, st.cur)], seconds: 600, hideTimer: true, lapSeats: [st.cur] });
  G.setup = function (names, opts) {
    const st = { game: 'go', n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null, N: 0, bd: [], black: R.int(2), last: -1, caps: [0, 0], passes: 0, moves: 0, seen: [], dead: [], agree: [false, false], capsLast: [] };
    st.cur = st.black;
    const sz = opts && SIZES.includes(+opts.size) ? +opts.size : 0;
    if (sz) start(st, sz);
    else NMC.newPhase(st, 'size', { label: '选棋盘大小', seconds: 120, hideTimer: true, lapSeats: [0] });
    return st;
  };
  function start(st, N) {
    st.N = N; st.bd = Array(N * N).fill(0); st.seen = [hash(st.bd)];
    NMC.pub(st, N + '路棋盘。' + NMC.seatShort(st.black) + ' 执{b:⚫黑}先走，' + NMC.seatShort(1 - st.black) + ' 执⚪白（贴' + KOMI + '目）。');
    turnPhase(st);
  }
  const stars = N => {
    const e = N === 9 ? 2 : 3, m = (N - 1) / 2, pts = [[e, e], [N - 1 - e, e], [e, N - 1 - e], [N - 1 - e, N - 1 - e], [m, m]];
    if (N === 19) pts.push([m, e], [m, N - 1 - e], [e, m], [N - 1 - e, m]);
    return pts.map(([x, y]) => y * N + x);
  };
  G.activeSeats = st => (st.over ? [] : st.phase.key === 'size' ? [0] : st.phase.key === 'turn' ? [st.cur] : st.phase.key === 'score' ? [0, 1].filter(s => !st.agree[s]) : []);
  G.board = st => [0, 1].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: st.N ? [CE[col(st, s)] + ' 提' + st.caps[s]] : [] }));

  function cells(st, sc) {
    const N = st.N, st8 = new Set(stars(N)), dead = new Set(st.dead);
    return st.bd.map((c, i) => {
      const x = i % N, y = (i - x) / N;
      let k = (c === 1 ? 'b' : c === 2 ? 'w' : '');
      if (!c && st8.has(i)) k += ' star';
      if (x === 0) k += ' el'; if (x === N - 1) k += ' er'; if (y === 0) k += ' et'; if (y === N - 1) k += ' eb';
      if (i === st.last) k += ' last';
      if (dead.has(i)) k += ' dead';
      if (sc && (!c || dead.has(i)) && sc.own[i]) k += sc.own[i] === 1 ? ' tb' : ' tw';
      return k.trim();
    });
  }
  const xy = (st, i) => { const N = st.N, x = i % N, y = (i - x) / N; return String.fromCharCode(65 + x + (x >= 8 ? 1 : 0)) + (N - y); }; // 坐标：字母跳过 I

  G.view = function (st, s) {
    const ph = st.phase, me = s === 0 || s === 1;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: false, selected: null, hint: '', compact: true };
    if (ph.key === 'size') {
      if (s !== 0 || st.over) { v.hint = '等 ' + NMC.seatName(st, 0) + ' 选棋盘大小。'; v.waitMsg = '等房主选棋盘大小'; return v; }
      v.canAct = true; v.hint = '选棋盘大小：新手推荐9路（约15分钟），19路是正式比赛的大小。';
      v.options = SIZES.map(n => ({ id: 'z' + n, label: n + '路' + (n === 9 ? '（推荐新手）' : n === 19 ? '（标准）' : '') }));
      return v;
    }
    v.fp = { side: [st.black, 1 - st.black], cur: st.cur, last: st.last, caps: [st.caps[st.black], st.caps[1 - st.black]], k: ph.key, agree: st.agree };
    const sc = ph.key === 'score' || st.over ? score(st.bd, st.N, st.dead) : null;
    const turnTxt = st.over ? '' : ph.key === 'score' ? '　{y:点目中}' : me && s === st.cur ? '　{glow:▶ 轮到你}' : '　⏳对手思考中…';
    v.boards = [{ label: CE[1] + NMC.seatShort(st.black) + ' 提' + st.caps[st.black] + '　' + CE[2] + NMC.seatShort(1 - st.black) + ' 提' + st.caps[1 - st.black] + '　第' + (st.moves + 1) + '手' + turnTxt, w: st.N, h: st.N, style: 'go wq' + (st.N >= 19 ? ' n19' : st.N >= 13 ? ' n13' : '') + (!st.over && ph.key === 'turn' && s !== st.cur ? ' wait' : ''), cells: cells(st, sc) }];
    if (sc) v.info.push('数子：⚫' + sc.b + '　⚪' + sc.w + ' + 贴' + KOMI + ' = ' + (sc.w + KOMI));
    if (st.over || !me) return v;
    if (ph.key === 'score') {
      v.canAct = !st.agree[s]; v.locked = st.agree[s];
      v.hint = st.agree[s] ? '你已同意，等对手确认。对手改了死子标记的话需要重新同意。' : '双方都停了一手，进入点目。点两下一块棋可以把它标成死子/改回活棋（半透明=死子）。确认无误后点“同意计分”。';
      st.bd.forEach((c, i) => { if (c) v.options.push({ id: 'd' + i, at: 'bd0_' + i, label: (st.dead.includes(i) ? '改回活棋 ' : '标成死子 ') + xy(st, i) }); });
      v.options.push({ id: 'agree', label: '✅同意计分' }, { id: 'resume', label: '↩有争议，继续下' });
      return v;
    }
    if (s !== st.cur) { v.hint = '等 ' + NMC.seatName(st, st.cur) + ' 落子。现在点棋盘不会落子。'; v.waitMsg = '还没轮到你，等对手落子'; return v; }
    v.canAct = true;
    const c = col(st, s);
    v.hint = '你执' + CE[c] + '：点空位选中，再点一次落子。' + (st.passes ? '{y:对手停了一手，你也停的话就进入点目。}' : '');
    for (let i = 0; i < st.N * st.N; i++) if (!st.bd[i] && !tryMove(st.bd, st.N, i, c, st.seen).err) v.options.push({ id: 'm' + i, at: 'bd0_' + i, label: '落子 ' + xy(st, i) });
    v.options.push({ id: 'pass', label: '停一手' }, { id: 'resign', label: '认输' });
    return v;
  };

  function finish(st, winners, reason) {
    st.over = true;
    st.result = { winnerLabel: winners.length === 1 ? NMC.seatName(st, winners[0]) + ' 胜' : '平局', reason, winners, score: [0, 1].map(s => (winners.includes(s) ? 1 : 0)), lines: [] };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}（' + reason + '）');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }
  function count(st) {
    const sc = score(st.bd, st.N, st.dead), w = sc.w + KOMI, d = Math.abs(sc.b - w);
    return finish(st, [sc.b > w ? st.black : 1 - st.black], '数子 ⚫' + sc.b + ' 比 ⚪' + sc.w + '+' + KOMI + '，' + (sc.b > w ? '黑' : '白') + '胜' + d + '子');
  }
  function enterScore(st) {
    st.dead = guessDead(st.bd, st.N); st.agree = [false, false];
    NMC.pub(st, '{y:双方连续停一手，进入点目。}已自动标出看起来没活的棋，双方可以改，都同意后数子。');
    NMC.newPhase(st, 'score', { label: '点目', seconds: 600, hideTimer: true });
  }

  G.act = function (st, s, ids) {
    const ph = st.phase, id = ids[0];
    if (s !== 0 && s !== 1) return '无效座位';
    if (ph.key === 'size') {
      if (s !== 0) return '等房主选棋盘大小';
      const n = +String(id).slice(1); if (!SIZES.includes(n)) return '无效大小';
      start(st, n); return null;
    }
    if (ph.key === 'score') {
      if (st.agree[s]) return '你已经同意了';
      if (id === 'agree') { st.agree[s] = true; if (st.agree[0] && st.agree[1]) return count(st); return null; }
      if (id === 'resume') {
        st.dead = []; st.passes = 0; st.agree = [false, false];
        NMC.pub(st, NMC.seatShort(s) + ' 对死活有争议，继续下棋');
        st.cur = 1 - s; turnPhase(st); return null;
      }
      const i = +String(id).slice(1);
      if (!st.bd[i]) return '这里没有棋子';
      const ch = chain(st.bd, st.N, i).stones, isDead = st.dead.includes(i);
      st.dead = isDead ? st.dead.filter(k => !ch.includes(k)) : st.dead.concat(ch);
      st.agree = [false, false];
      NMC.pub(st, NMC.seatShort(s) + ' 把 ' + xy(st, i) + ' 那块 ' + ch.length + ' 子' + (isDead ? '改回活棋' : '标成死子'));
      return null;
    }
    if (ph.key !== 'turn' || s !== st.cur) return '还没轮到你';
    if (id === 'resign') { NMC.pub(st, NMC.seatShort(s) + ' 认输'); return finish(st, [1 - s], '对手认输'); }
    if (id === 'pass') {
      st.passes++; st.moves++; st.last = -1;
      NMC.pub(st, NMC.seatShort(s) + CE[col(st, s)] + ' 停一手');
      if (st.passes >= 2) { enterScore(st); return null; }
      st.cur = 1 - s; turnPhase(st); return null;
    }
    const i = +String(id).slice(1), c = col(st, s);
    if (!(i >= 0 && i < st.N * st.N)) return '无效位置';
    const r = tryMove(st.bd, st.N, i, c, st.seen);
    if (r.err) return r.err;
    st.bd = r.bd; st.last = i; st.passes = 0; st.moves++; st.caps[s] += r.caps.length; st.capsLast = r.caps;
    st.seen.push(hash(st.bd));
    NMC.pub(st, NMC.seatShort(s) + CE[c] + ' ' + xy(st, i) + (r.caps.length ? '，{r:提' + r.caps.length + '子}' : ''));
    if (st.moves >= st.N * st.N * 3) { NMC.pub(st, '{y:手数太多，直接进入点目}'); enterScore(st); return null; }
    st.cur = 1 - s; turnPhase(st);
    return null;
  };
  G.endPhase = function (st) {
    if (st.over) return;
    const k = st.phase.key;
    if (k === 'size') { NMC.pub(st, '没人选，默认9路'); start(st, 9); return; }
    if (k === 'turn') { NMC.pub(st, NMC.seatShort(st.cur) + ' 太久没落子，替他停一手'); G.act(st, st.cur, ['pass']); return; }
    if (k === 'score') { NMC.pub(st, '点目超时，按当前标记数子'); count(st); }
  };

  // ---------- 机器人：会提子、逃子、不自填眼、不送死，没好棋就停 ----------
  G.botMove = function (st, s) {
    const N = st.N, c = col(st, s), o = 3 - c, bd = st.bd;
    let best = null, bestV = -Infinity;
    const stones = bd.filter(x => x).length;
    // 已经成形的小块地（只挨着一种颜色、不超过棋盘1/8）：别往里乱下
    const area = Array(N * N).fill(0), seenR = new Set();
    for (let i = 0; i < N * N; i++) {
      if (bd[i] || seenR.has(i)) continue;
      const reg = [i], border = new Set(); seenR.add(i);
      for (let k = 0; k < reg.length; k++) for (const j of nbrs(N, reg[k])) { if (bd[j]) border.add(bd[j]); else if (!seenR.has(j)) { seenR.add(j); reg.push(j); } }
      if (border.size === 1 && reg.length <= N * N / 8) reg.forEach(j => { area[j] = [...border][0]; });
    }
    for (let i = 0; i < N * N; i++) {
      if (bd[i]) continue;
      const ns = nbrs(N, i);
      if (ns.every(j => bd[j] === c)) { // 自己的眼：只有能救活旁边被打吃的棋才下
        if (!ns.some(j => chain(bd, N, j).libs.size === 1)) continue;
      }
      const r = tryMove(bd, N, i, c, st.seen); if (r.err) continue;
      let val = r.caps.length * 10;
      ns.forEach(j => { if (bd[j] === c) { const ch = chain(bd, N, j); if (ch.libs.size === 1) val += 8 * ch.stones.length; } });
      const mine = chain(r.bd, N, i);
      if (mine.libs.size === 1 && !r.caps.length) val -= 15 + 2 * mine.stones.length;
      else if (mine.libs.size === 2) val -= 1;
      ns.forEach(j => { if (r.bd[j] === o) { const ch = chain(r.bd, N, j); if (ch.libs.size === 1) val += 3 + ch.stones.length; } });
      const x = i % N, y = (i - x) / N, line = Math.min(x, y, N - 1 - x, N - 1 - y);
      if (stones < N * 1.5) val += line === 2 || line === 3 ? 3 : line <= 1 ? -3 : 0;
      else if (line === 0) val -= 1;
      if (ns.some(j => bd[j])) val += 1;
      // 已经被对方围住的空里别乱下
      if (area[i] === o) val -= 6;
      if (area[i] === c) val -= 4;
      val += R.int(200) / 100;
      if (val > bestV) { bestV = val; best = i; }
    }
    if (best === null || bestV < 0) return 'pass';
    if (st.passes) { const sc = score(bd, N, guessDead(bd, N)); const lead = c === 1 ? sc.b - sc.w - KOMI : sc.w + KOMI - sc.b; if (lead > 0 && bestV < 6) return 'pass'; }
    return 'm' + best;
  };

  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
