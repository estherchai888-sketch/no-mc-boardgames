// 数字密码（2-4人）：机制参考《达芬奇密码》。每人一排按大小排好的暗牌（0-11，黑白两色），轮流猜别人的牌，
// 猜中继续或收手，猜错就要亮出自己刚摸的牌。所有暗牌都被猜中的人出局，最后剩下的人胜。
// 人数自适应：2人每人5张、3人4张、4人3张。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const START = { 2: 5, 3: 4, 4: 3 };
  const G = { id: 'coda', name: '数字密码', min: 2, max: 4, desc: '每人一排暗牌，从小到大排好。轮流猜别人某张牌的数字，猜中就翻开它；猜错要亮出自己刚摸的牌。暗牌全被猜出的人出局，最后剩下的人胜。约10分钟。' };
  const key = t => t.n * 2 + (t.c === 'b' ? 0 : 1);
  const cn = t => (t.c === 'b' ? '黑' : '白') + t.n;
  const ins = (hand, t) => { hand.push(t); hand.sort((a, b) => key(a) - key(b)); };

  G.setup = function (names) {
    const n = names.length;
    const all = [];
    for (let i = 0; i <= 11; i++) { all.push({ c: 'b', n: i, up: false }); all.push({ c: 'w', n: i, up: false }); }
    const pool = R.shuffle(all);
    const st = { game: 'coda', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, pool, hands: [], out: Array(n).fill(false), cur: R.int(n), drawn: null, step: null, order: [] };
    for (let s = 0; s < n; s++) { st.hands[s] = []; for (let k = 0; k < START[n]; k++) ins(st.hands[s], pool.pop()); }
    NMC.pub(st, '每人' + START[n] + '张暗牌，已按从小到大排好（同数字黑在左）。' + NMC.seatShort(st.cur) + ' 先猜。');
    startTurn(st);
    return st;
  };
  const hidden = (st, s) => st.hands[s].filter(t => !t.up).length;
  const live = st => [...Array(st.n).keys()].filter(s => !st.out[s]);
  function startTurn(st) {
    st.drawn = st.pool.length ? st.pool.pop() : null;
    st.step = null;
    if (st.drawn) NMC.note(st, st.cur, '你摸到了 ' + cn(st.drawn));
    NMC.newPhase(st, 'turn', { label: '轮到 ' + NMC.seatName(st, st.cur), seconds: 120, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] });
  }
  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : []);
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: !st.out[s], tags: [hidden(st, s) + '张暗牌'] }));

  const tileCard = (t, see) => ({ k: t.c === 'b' ? 'codab' : 'codaw', big: t.up || see ? String(t.n) : '?', name: t.up ? '已翻' : see ? '暗' : '', dead: t.up });
  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: false, selected: null, hint: '', compact: true };
    (st.priv[s] || []).slice(-2).forEach(x => v.info.push(x));
    v.table = [{ parts: [{ label: '牌池', pile: st.pool.length }].concat(s === st.cur && st.drawn && !st.over ? [{ label: '你摸到的', hl: true, cards: [tileCard(st.drawn, true)] }] : []) }]
      .concat([...Array(st.n).keys()].map(t => ({ player: t, out: st.out[t], cur: ph.key === 'turn' && st.cur === t, label: st.out[t] ? '出局' : hidden(st, t) + '张暗', cards: st.hands[t].map(x => tileCard(x, t === s)) })));
    // 第一视角牌桌（js/codaui.js）用的数据：别人的暗牌只给颜色不给数字，刚摸的牌只有摸牌的人看得到数字
    v.lx = { me: s, n: st.n, cur: st.cur, over: st.over, pool: st.pool.length, out: st.out.slice(),
      hands: st.hands.map((hd, t) => hd.map(x => ({ c: x.c, n: x.up || t === s ? x.n : null, up: x.up }))),
      drawn: st.drawn && !st.over ? { c: st.drawn.c, n: s === st.cur ? st.drawn.n : null } : null,
      step: st.step && !st.over ? Object.assign({}, st.step) : null, lg: st.lg || null, last: st.log.length ? st.log[st.log.length - 1] : '' };
    if (st.over) return v;
    if (s !== st.cur) { v.hint = st.out[s] ? '你已出局，看大家猜。' : '等待 ' + NMC.seatName(st, st.cur) + ' 猜牌。'; return v; }
    v.canAct = true;
    const step = st.step;
    if (!step) {
      v.hint = '点牌桌上一张{y:发光}的别人的暗牌，再点“确认”。';
      live(st).filter(t => t !== s).forEach(t => st.hands[t].forEach((x, i) => { if (!x.up) v.options.push({ id: 't' + t + '_' + i, at: (t + 1) + '_' + i, label: '猜 ' + (t + 1) + '号 从左数第' + (i + 1) + '张（' + (x.c === 'b' ? '黑' : '白') + '）' }); }));
    } else if (step.k === 'g') {
      const x = st.hands[step.t][step.i];
      v.hint = '猜 ' + (step.t + 1) + '号 从左数第' + (step.i + 1) + '张' + (x.c === 'b' ? '黑' : '白') + '牌是几？';
      v.grid = true;
      v.options = [...Array(12).keys()].map(k => ({ id: 'n' + k, label: String(k) })).concat([{ id: 'back', label: '↩' }]);
    } else if (step.k === 'more') {
      v.hint = '{g:猜中了！}继续猜，还是收手？' + (st.drawn ? '收手时摸到的牌会暗着放进你的牌里；继续猜要是猜错，它就得亮出来。' : '');
      v.options = [{ id: 'again', label: '继续猜' }, { id: 'stop', label: '收手，结束回合' }];
    } else if (step.k === 'pen') {
      v.hint = '{r:猜错了}，牌池已空：选一张你自己的暗牌翻开。';
      st.hands[s].forEach((x, i) => { if (!x.up) v.options.push({ id: 'r' + i, label: '翻开 ' + cn(x), card: tileCard(x, true) }); });
    }
    return v;
  };

  function endTurn(st) {
    st.phase.acts[st.cur] = ['done'];
    if (checkWin(st)) return null;
    let n = st.cur;
    do { n = (n + 1) % st.n; } while (st.out[n]);
    st.cur = n; startTurn(st);
    return null;
  }
  function knockout(st, t) {
    if (!st.out[t] && hidden(st, t) === 0) { st.out[t] = true; st.order.push(t); NMC.pub(st, '{shake:{r:' + NMC.seatName(st, t) + ' 的暗牌全被猜出，出局}}'); }
  }
  function checkWin(st) {
    const l = live(st);
    if (l.length > 1) return false;
    const w = l[0];
    st.over = true;
    const rank = [w].concat(st.order.slice().reverse());
    st.result = { winnerLabel: NMC.seatName(st, w) + ' 胜', reason: '其他人的暗牌全被猜出', winners: [w], score: [...Array(st.n).keys()].map(s => st.n - 1 - rank.indexOf(s)), lines: st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.hands[i].map(cn).join(' ')) };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return true;
  }

  G.act = function (st, s, ids) {
    const id = ids[0];
    if (st.phase.key !== 'turn' || s !== st.cur) return '现在不能操作';
    const step = st.step;
    if (!step && id[0] === 't') { const m = /^t(\d)_(\d+)$/.exec(id); st.step = { k: 'g', t: +m[1], i: +m[2] }; return null; }
    if (step && step.k === 'g') {
      if (id === 'back') { st.step = null; return null; }
      const g = +id.slice(1), x = st.hands[step.t][step.i];
      st.lg = { id: (st.lg ? st.lg.id : 0) + 1, s, t: step.t, i: step.i, c: x.c, g, ok: x.n === g };
      if (x.n === g) {
        x.up = true;
        NMC.pub(st, NMC.seatShort(s) + ' 猜 ' + NMC.seatShort(step.t) + ' 第' + (step.i + 1) + '张是 ' + g + '，{g:猜中}！翻开 ' + cn(x));
        knockout(st, step.t);
        if (checkWin(st)) return null;
        st.step = { k: 'more' }; return null;
      }
      NMC.pub(st, NMC.seatShort(s) + ' 猜 ' + NMC.seatShort(step.t) + ' 第' + (step.i + 1) + '张是 ' + g + '，{r:猜错}');
      if (st.drawn) { st.drawn.up = true; NMC.pub(st, NMC.seatShort(s) + ' 亮出刚摸的 ' + cn(st.drawn)); ins(st.hands[s], st.drawn); st.drawn = null; return endTurn(st); }
      if (hidden(st, s)) { st.step = { k: 'pen' }; return null; }
      return endTurn(st);
    }
    if (step && step.k === 'more') {
      if (id === 'again') { st.step = null; return null; }
      if (st.drawn) { ins(st.hands[s], st.drawn); st.drawn = null; }
      NMC.pub(st, NMC.seatShort(s) + ' 收手');
      return endTurn(st);
    }
    if (step && step.k === 'pen') {
      const x = st.hands[s][+id.slice(1)];
      x.up = true; NMC.pub(st, NMC.seatShort(s) + ' 翻开自己的 ' + cn(x));
      knockout(st, s);
      return endTurn(st);
    }
    return '无效操作';
  };
  G.endPhase = function (st) {
    if (st.over || st.phase.key !== 'turn') return;
    NMC.pub(st, NMC.seatShort(st.cur) + ' 超时，星光替他操作');
    const pid = st.phaseId;
    for (let k = 0; k < 10 && st.phaseId === pid && !st.over; k++) {
      const v = G.view(st, st.cur);
      const ok = v.options.filter(o => !o.disabled && o.id !== 'back' && o.id !== 'again');
      if (!ok.length) { endTurn(st); break; }
      G.act(st, st.cur, [R.pick(ok).id]);
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
