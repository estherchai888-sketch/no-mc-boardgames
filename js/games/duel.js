// 双人对弈：五子棋、黑白棋、炸飞机。棋盘用 v.boards 显示，点格子选中，再点一次（或按确认）落子。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const seats2 = st => [0, 1];
  const turnPhase = (st, label) => NMC.newPhase(st, 'turn', { label, seconds: 600, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] });
  function finish(st, winners, reason, lines) {
    st.over = true;
    st.result = { winnerLabel: winners.length === 1 ? NMC.seatName(st, winners[0]) + ' 胜' : '平局', reason, winners, score: [0, 1].map(s => (winners.includes(s) ? 1 : 0)), lines: lines || [] };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}' + (reason ? '（' + reason + '）' : ''));
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }
  // 棋盘标题上的回合提示，非自己回合时棋盘变暗、点了会提示“还没轮到你”
  const turnTag = (st, s) => (st.over ? '' : s === st.cur ? '　{glow:▶ 轮到你}' : '　⏳对手思考中…');
  const waitCls = (st, s) => (!st.over && st.phase.key === 'turn' && s !== st.cur ? ' wait' : '');
  const xy = (i, w) => '(' + (i % w + 1) + ',' + (Math.floor(i / w) + 1) + ')';

  // ---------------- 五子棋 ----------------
  {
    const N = 15;
    const G = { id: 'gomoku', name: '五子棋', min: 2, max: 2, openInfo: true, botMinMs: 1500, desc: '黑白轮流落子，先把五颗同色棋子连成一条线（横、竖、斜都行）的人胜。黑棋先走。约10分钟。' };
    G.setup = function (names) {
      const st = { game: 'gomoku', n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null, bd: Array(N * N).fill(0), black: R.int(2), last: -1, moves: 0, line: [] };
      st.cur = st.black;
      NMC.pub(st, NMC.seatShort(st.black) + ' 执{b:⚫黑}先走，' + NMC.seatShort(1 - st.black) + ' 执⚪白。');
      turnPhase(st, '轮到 ' + NMC.seatName(st, st.cur) + ' ⚫');
      return st;
    };
    const col = (st, s) => (s === st.black ? 1 : 2);
    const CE = { 1: '⚫', 2: '⚪' };
    function five(bd, i) {
      const c = bd[i], x = i % N, y = Math.floor(i / N);
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const ln = [i];
        for (const sg of [1, -1]) { let a = x + dx * sg, b = y + dy * sg; while (a >= 0 && a < N && b >= 0 && b < N && bd[b * N + a] === c) { ln.push(b * N + a); a += dx * sg; b += dy * sg; } }
        if (ln.length >= 5) return ln;
      }
      return null;
    }
    G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : []);
    G.board = st => seats2(st).map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [CE[col(st, s)]] }));
    G.view = function (st, s) {
      const ph = st.phase, my = ph.key === 'turn' && s === st.cur && !st.over;
      const v = { title: ph.label, info: [], options: [], pick: 1, canAct: my, locked: false, selected: null, hint: '', compact: true };
      const me = s === 0 || s === 1 ? col(st, s) : 0;
      v.fp = { side: [st.black, 1 - st.black], cur: st.cur, last: st.last, moves: st.moves };
      v.boards = [{ label: CE[1] + NMC.seatShort(st.black) + ' 对 ' + CE[2] + NMC.seatShort(1 - st.black) + ' · 第' + (st.moves + 1) + '手' + (me ? turnTag(st, s) : ''), w: N, h: N, style: 'go' + waitCls(st, s), cells: st.bd.map((c, i) => (c === 1 ? 'b' : c === 2 ? 'w' : '') + (i === st.last ? ' last' : '') + (st.line.includes(i) ? ' win' : '')) }];
      if (st.over) return v;
      if (!my) { v.hint = '等 ' + NMC.seatName(st, st.cur) + ' 落子。'; if (me) v.waitMsg = '还没轮到你，等对手落子'; return v; }
      v.hint = '你执' + CE[me] + '：点空位选中，再点一次落子。先连成五颗的人胜。';
      st.bd.forEach((c, i) => { if (!c) v.options.push({ id: 'm' + i, at: 'bd0_' + i, label: '落子 ' + xy(i, N) }); });
      return v;
    };
    G.act = function (st, s, ids) {
      if (st.phase.key !== 'turn' || s !== st.cur) return '还没轮到你';
      const id = ids[0];
      if (id === 'resign') { NMC.pub(st, NMC.seatShort(s) + ' 认输'); return finish(st, [1 - s], '对手认输'); }
      const i = +id.slice(1);
      if (st.bd[i]) return '这里已经有棋子了';
      st.bd[i] = col(st, s); st.last = i; st.moves++;
      const ln = five(st.bd, i);
      if (ln) { st.line = ln; return finish(st, [s], '五子连珠'); }
      if (st.moves >= N * N) return finish(st, [], '棋盘下满');
      st.cur = 1 - s;
      turnPhase(st, '轮到 ' + NMC.seatName(st, st.cur) + ' ' + CE[col(st, st.cur)]);
      return null;
    };
    G.endPhase = function (st) {
      if (st.over || st.phase.key !== 'turn') return;
      const empt = st.bd.map((c, i) => (c ? -1 : i)).filter(i => i >= 0);
      const near = empt.filter(i => st.last >= 0 && Math.abs(i % N - st.last % N) <= 1 && Math.abs(Math.floor(i / N) - Math.floor(st.last / N)) <= 1);
      NMC.pub(st, NMC.seatShort(st.cur) + ' 掉线太久，替他随机落子');
      G.act(st, st.cur, ['m' + R.pick(near.length ? near : empt)]);
    };
    NMC.register(G);
  }

  // ---------------- 黑白棋 ----------------
  {
    const N = 8;
    const G = { id: 'reversi', name: '黑白棋', min: 2, max: 2, openInfo: true, botMinMs: 1500, desc: '落子时要把对方的棋子夹在中间，被夹住的全部翻成你的颜色。下满或双方都不能走时，棋子多的人胜。约15分钟。' };
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    function flips(bd, i, c) {
      if (bd[i]) return [];
      const x = i % N, y = Math.floor(i / N), out = [];
      for (const [dx, dy] of DIRS) {
        const run = []; let a = x + dx, b = y + dy;
        while (a >= 0 && a < N && b >= 0 && b < N && bd[b * N + a] === 3 - c) { run.push(b * N + a); a += dx; b += dy; }
        if (run.length && a >= 0 && a < N && b >= 0 && b < N && bd[b * N + a] === c) out.push(...run);
      }
      return out;
    }
    const moves = (bd, c) => bd.map((_, i) => i).filter(i => flips(bd, i, c).length);
    G.setup = function (names) {
      const bd = Array(N * N).fill(0);
      bd[27] = 2; bd[36] = 2; bd[28] = 1; bd[35] = 1;
      const st = { game: 'reversi', n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null, bd, black: R.int(2), last: -1, flipped: [] };
      st.cur = st.black;
      NMC.pub(st, NMC.seatShort(st.black) + ' 执{b:⚫黑}先走，' + NMC.seatShort(1 - st.black) + ' 执⚪白。');
      turnPhase(st, '轮到 ' + NMC.seatName(st, st.cur) + ' ⚫');
      return st;
    };
    const col = (st, s) => (s === st.black ? 1 : 2);
    const CE = { 1: '⚫', 2: '⚪' };
    const cnt = (st, c) => st.bd.filter(x => x === c).length;
    G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : []);
    G.board = st => seats2(st).map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [CE[col(st, s)] + cnt(st, col(st, s))] }));
    G.view = function (st, s) {
      const ph = st.phase, my = ph.key === 'turn' && s === st.cur && !st.over;
      const v = { title: ph.label, info: [], options: [], pick: 1, canAct: my, locked: false, selected: null, hint: '', compact: true };
      const lm = my ? moves(st.bd, col(st, s)) : [];
      const seated = s === 0 || s === 1;
      v.fp = { side: [st.black, 1 - st.black], cur: st.cur, last: st.last, cnt: [cnt(st, 1), cnt(st, 2)] };
      v.boards = [{ label: CE[1] + NMC.seatShort(st.black) + ' {b:' + cnt(st, 1) + '}　' + CE[2] + NMC.seatShort(1 - st.black) + ' {b:' + cnt(st, 2) + '}' + (seated ? turnTag(st, s) : ''), w: N, h: N, style: 'rev' + waitCls(st, s), cells: st.bd.map((c, i) => (c === 1 ? 'b' : c === 2 ? 'w' : lm.includes(i) ? 'hint' : '') + (i === st.last ? ' last' : '') + (st.flipped.includes(i) ? ' flip' : '')) }];
      if (st.over) return v;
      if (!my) { v.hint = '等 ' + NMC.seatName(st, st.cur) + ' 落子。'; if (seated) v.waitMsg = '还没轮到你，等对手落子'; return v; }
      v.hint = '你执' + CE[col(st, s)] + '：小圆点是能下的位置。落子要夹住对方的棋子，夹住的都会翻面。';
      lm.forEach(i => v.options.push({ id: 'm' + i, at: 'bd0_' + i, label: '落子 ' + xy(i, N) + '，翻 ' + flips(st.bd, i, col(st, s)).length + ' 颗' }));
      return v;
    };
    function end(st) {
      const b = cnt(st, 1), w = cnt(st, 2);
      const ws = b === w ? [] : [b > w ? st.black : 1 - st.black];
      return finish(st, ws, '⚫' + b + ' 比 ⚪' + w);
    }
    G.act = function (st, s, ids) {
      if (st.phase.key !== 'turn' || s !== st.cur) return '还没轮到你';
      const id = ids[0];
      if (id === 'resign') { NMC.pub(st, NMC.seatShort(s) + ' 认输'); return finish(st, [1 - s], '对手认输'); }
      const i = +id.slice(1), c = col(st, s), f = flips(st.bd, i, c);
      if (!f.length) return '这里不能下';
      st.bd[i] = c; f.forEach(j => { st.bd[j] = c; });
      st.last = i; st.flipped = f;
      NMC.pub(st, NMC.seatShort(s) + CE[c] + ' 落子 ' + xy(i, N) + '，翻了 ' + f.length + ' 颗');
      const o = 1 - s;
      if (moves(st.bd, col(st, o)).length) st.cur = o;
      else if (moves(st.bd, c).length) { NMC.pub(st, '{y:' + NMC.seatShort(o) + ' 没有地方可下，跳过一次}'); st.cur = s; }
      else return end(st);
      turnPhase(st, '轮到 ' + NMC.seatName(st, st.cur) + ' ' + CE[col(st, st.cur)]);
      return null;
    };
    G.endPhase = function (st) {
      if (st.over || st.phase.key !== 'turn') return;
      NMC.pub(st, NMC.seatShort(st.cur) + ' 掉线太久，替他随机落子');
      G.act(st, st.cur, ['m' + R.pick(moves(st.bd, col(st, st.cur)))]);
    };
    NMC.register(G);
  }

  // ---------------- 炸飞机 ----------------
  {
    const N = 10, PLANES = 3;
    const G = { id: 'planes', name: '炸飞机', min: 2, max: 2, botMinMs: 1500, desc: '各自在10×10的海域里藏3架飞机，轮流往对方海域开炮。打中机头就击落整架飞机，先击落对方全部飞机的人胜。约15分钟。' };
    // 机头朝上时各格相对机头的位置：机头、机翼5格、机身、机尾3格，共10格
    const SHAPE = [[0, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [0, 2], [-1, 3], [0, 3], [1, 3]];
    const DIRN = ['朝上', '朝下', '朝左', '朝右'];
    const rot = (d, dx, dy) => (d === 0 ? [dx, dy] : d === 1 ? [dx, -dy] : d === 2 ? [dy, dx] : [-dy, dx]);
    function cellsOf(head, d) {
      const hx = head % N, hy = Math.floor(head / N), out = [];
      for (const [dx, dy] of SHAPE) { const [a, b] = rot(d, dx, dy); const x = hx + a, y = hy + b; if (x < 0 || x >= N || y < 0 || y >= N) return null; out.push(y * N + x); }
      return out;
    }
    const used = pl => pl.flatMap(p => p.cells);
    const fits = (pl, head, d) => { const c = cellsOf(head, d); if (!c) return null; const u = used(pl); return c.some(x => u.includes(x)) ? null : c; };
    const dirsAt = (pl, head) => [0, 1, 2, 3].filter(d => fits(pl, head, d));
    function randomFill(pl) {
      for (let tries = 0; tries < 500 && pl.length < PLANES; tries++) {
        const head = R.int(N * N), d = R.int(4), c = fits(pl, head, d);
        if (c) pl.push({ head, d, cells: c });
      }
      return pl;
    }
    G.setup = function (names) {
      const st = { game: 'planes', n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null, pl: [[], []], draft: [null, null], shots: [{}, {}], cur: R.int(2), kills: [0, 0] };
      NMC.pub(st, '双方各自藏好 ' + PLANES + ' 架飞机。');
      NMC.newPhase(st, 'place', { label: '布阵：藏好3架飞机', seconds: 600, hideTimer: true, endEarly: 'all' });
      return st;
    };
    G.activeSeats = st => (st.phase.key === 'place' ? [0, 1] : st.phase.key === 'turn' ? [st.cur] : []);
    G.board = st => seats2(st).map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: ['击落' + st.kills[s]] }));
    // 我方海域：自己的飞机 + 对手打过来的炮
    function ownCells(st, s, prev) {
      const cells = Array(N * N).fill('');
      st.pl[s].forEach(p => p.cells.forEach(c => { cells[c] = c === p.head ? 'ph' : 'p'; }));
      if (prev) prev.forEach(c => { cells[c] = 'pv'; });
      if (st.draft[s] !== null && st.draft[s] !== undefined) cells[st.draft[s]] = 'pvh';
      const sh = st.shots[1 - s];
      for (const k in sh) cells[k] = sh[k] === 'm' ? (cells[k] ? cells[k] + ' x' : 'x') : sh[k];
      return cells;
    }
    // 对手海域：我打过的炮
    function enemyCells(st, s) {
      const cells = Array(N * N).fill('');
      const sh = st.shots[s];
      for (const k in sh) cells[k] = sh[k] === 'm' ? 'x' : sh[k];
      return cells;
    }
    G.view = function (st, s) {
      const ph = st.phase;
      const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true };
      if (s !== 0 && s !== 1) return v;
      if (ph.key === 'place') {
        const pl = st.pl[s], dh = st.draft[s];
        v.boards = [{ label: '我方海域 · 已藏 ' + pl.length + '/' + PLANES + ' 架', w: N, h: N, style: 'sea pl', cells: ownCells(st, s) }];
        if (v.locked) { v.hint = '已布好阵，等对手。'; return v; }
        v.canAct = true;
        if (pl.length >= PLANES) {
          v.hint = '3架飞机都藏好了。确认后不能再改。';
          v.options = [{ id: 'done', label: '✅确认布阵' }, { id: 'clear', label: '全部重摆' }];
        } else if (dh === null || dh === undefined) {
          v.hint = '点一格放第' + (pl.length + 1) + '架飞机的{b:机头}，再选朝向。';
          for (let i = 0; i < N * N; i++) if (dirsAt(pl, i).length) v.options.push({ id: 'h' + i, at: 'bd0_' + i, label: '机头放在 ' + xy(i, N) });
          v.options.push({ id: 'rand', label: '🎲随机摆好' });
          if (pl.length) v.options.push({ id: 'clear', label: '全部重摆' });
        } else {
          v.hint = '机头在 ' + xy(dh, N) + '，选它朝哪边（机身往反方向伸出去）。';
          v.options = dirsAt(pl, dh).map(d => ({ id: 'd' + d, label: '机头' + DIRN[d] })).concat([{ id: 'cancel', label: '↩换位置' }]);
        }
        return v;
      }
      const o = 1 - s;
      v.boards = [{ label: '对手海域 击落{r:' + st.kills[s] + '}/' + PLANES + (ph.key === 'turn' ? turnTag(st, s) : ''), w: N, h: N, style: 'sea' + waitCls(st, s), cells: enemyCells(st, s) },
        { label: '我方 被落' + st.kills[o] + '/' + PLANES, w: N, h: N, style: 'sea sm', cells: ownCells(st, s) }];
      if (st.over) { v.boards[0].cells = ownCells(st, o).map((c, i) => enemyCells(st, s)[i] || c); return v; }
      if (ph.key !== 'turn') return v;
      if (s !== st.cur) { v.hint = '等 ' + NMC.seatName(st, st.cur) + ' 开炮。'; v.waitMsg = '还没轮到你，等对手开炮'; return v; }
      v.canAct = true;
      v.hint = '点对手海域一格，再点一次开炮。橙=机身，红=机头击落。';
      for (let i = 0; i < N * N; i++) if (!st.shots[s][i]) v.options.push({ id: 'f' + i, at: 'bd0_' + i, label: '炮击 ' + xy(i, N) });
      return v;
    };
    G.act = function (st, s, ids) {
      const ph = st.phase, id = ids[0];
      if (s !== 0 && s !== 1) return '无效座位';
      if (ph.key === 'place') {
        if (ph.acts[s]) return '已经确认了';
        const pl = st.pl[s];
        if (id === 'done') { if (pl.length < PLANES) return '还没摆完'; ph.acts[s] = ids; return null; }
        if (id === 'clear') { st.pl[s] = []; st.draft[s] = null; return null; }
        if (id === 'rand') { randomFill(pl); st.draft[s] = null; if (pl.length < PLANES) { st.pl[s] = randomFill([]); } return null; }
        if (id === 'cancel') { st.draft[s] = null; return null; }
        if (id[0] === 'h') { st.draft[s] = +id.slice(1); return null; }
        if (id[0] === 'd') { const head = st.draft[s], d = +id.slice(1), c = fits(pl, head, d); if (!c) return '放不下'; pl.push({ head, d, cells: c }); st.draft[s] = null; return null; }
        return '无效操作';
      }
      if (ph.key !== 'turn' || s !== st.cur) return '还没轮到你';
      const i = +id.slice(1), o = 1 - s;
      if (st.shots[s][i]) return '这里已经打过了';
      const p = st.pl[o].find(q => q.cells.includes(i));
      if (!p) { st.shots[s][i] = 'm'; NMC.pub(st, NMC.seatShort(s) + ' 炮击 ' + xy(i, N) + '：落空'); }
      else if (p.head === i) {
        p.cells.forEach(c => { st.shots[s][c] = 'kill'; });
        st.kills[s]++;
        NMC.pub(st, NMC.seatShort(s) + ' 炮击 ' + xy(i, N) + '：{shake:{r:击中机头，整架击落！}}');
        if (st.kills[s] >= PLANES) return finish(st, [s], '击落对方全部飞机');
      } else { st.shots[s][i] = 'hit'; NMC.pub(st, NMC.seatShort(s) + ' 炮击 ' + xy(i, N) + '：{y:打中机身}'); }
      st.cur = o;
      turnPhase(st, '轮到 ' + NMC.seatName(st, st.cur) + ' 开炮');
      return null;
    };
    G.endPhase = function (st) {
      if (st.over) return;
      if (st.phase.key === 'place') {
        [0, 1].forEach(s => { if (st.pl[s].length < PLANES) { randomFill(st.pl[s]); if (st.pl[s].length < PLANES) st.pl[s] = randomFill([]); NMC.pub(st, NMC.seatShort(s) + ' 掉线太久，替他随机布阵'); } st.draft[s] = null; });
        NMC.pub(st, '布阵完成，' + NMC.seatShort(st.cur) + ' 先开炮。');
        turnPhase(st, '轮到 ' + NMC.seatName(st, st.cur) + ' 开炮');
        return;
      }
      if (st.phase.key === 'turn') {
        const free = [...Array(N * N).keys()].filter(i => !st.shots[st.cur][i]);
        NMC.pub(st, NMC.seatShort(st.cur) + ' 掉线太久，替他随机开炮');
        G.act(st, st.cur, ['f' + R.pick(free)]);
      }
    };
    NMC.register(G);
  }
})(typeof window !== 'undefined' ? window : globalThis);
