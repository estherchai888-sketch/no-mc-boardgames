// 吹牛骰（2-6人）：每人5颗骰子，轮流叫“几个几”，或者开。1点是万能点，除非叫的就是1。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const G = { id: 'dice', name: '吹牛骰', min: 2, max: 6, desc: '每人5颗暗骰，轮流叫“场上至少有几个几”，不信就开。输的人少一颗骰子，最后剩下的人胜。约10分钟。' };
  const FACE = ['', '一', '二', '三', '四', '五', '六'];
  const bidText = b => b.q + '个' + FACE[b.f];

  G.setup = function (names) {
    const n = names.length;
    const st = { game: 'dice', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, cnt: Array(n).fill(5), dice: [], bid: null, bidder: null, cur: R.int(n), step: {}, round: 0 };
    newRound(st);
    return st;
  };
  const alive = st => st.cnt.map((c, s) => (c > 0 ? s : -1)).filter(s => s >= 0);
  const total = st => st.cnt.reduce((a, b) => a + b, 0);
  function nextAlive(st, s) { for (let i = 1; i <= st.n; i++) { const t = (s + i) % st.n; if (st.cnt[t] > 0) return t; } return s; }

  function newRound(st) {
    st.round++;
    st.dice = st.cnt.map(c => Array.from({ length: c }, () => R.int(6) + 1).sort());
    st.bid = null; st.bidder = null;
    NMC.pub(st, '—— 第' + st.round + '轮，场上共 {b:' + total(st) + '} 颗骰子 ——');
    NMC.newPhase(st, 'roll', { label: '第' + st.round + '轮 · 看骰子', seconds: 30, endEarly: 'all', lapSeats: alive(st) });
  }
  function bidPhase(st) {
    st.step = {};
    NMC.newPhase(st, 'bid', { label: '轮到 ' + NMC.seatName(st, st.cur), seconds: 45, endEarly: 'all', lapSeats: [st.cur] });
  }
  G.activeSeats = st => (st.phase.key === 'bid' ? [st.cur] : alive(st));
  G.board = st => st.cnt.map((c, s) => ({ seat: s, name: NMC.seatName(st, s), alive: c > 0, tags: [c + '颗骰子'].concat(s === st.cur && st.phase.key === 'bid' ? ['叫价中'] : []) }));

  function legalFaces(st, q) {
    const b = st.bid;
    return [1, 2, 3, 4, 5, 6].filter(f => !b || q > b.q || (q === b.q && f > b.f));
  }

  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    if (st.cnt[s] > 0 && st.dice[s]) v.info.push('你的骰子：{big:' + st.dice[s].map(d => '⚀⚁⚂⚃⚄⚅'[d - 1]).join(' ') + '}（' + st.dice[s].join(' ') + '）');
    v.info.push('当前叫价：' + (st.bid ? '{y:' + bidText(st.bid) + '}（' + NMC.seatShort(st.bidder) + '叫的）' : '还没有人叫'));
    if (st.over) return v;
    if (st.cnt[s] === 0) { v.hint = '你已出局，请旁观。'; return v; }
    if (ph.key === 'roll') { v.hint = '记住你的骰子。1点是万能点，可以当任何点数（除非叫的就是“几个一”）。'; v.options = [{ id: 'ok', label: '我记住了' }]; v.canAct = true; return v; }
    if (ph.key === 'bid') {
      if (s !== st.cur) { v.hint = '等待 ' + NMC.seatName(st, st.cur) + ' 叫价。'; return v; }
      v.canAct = true; v.locked = false;
      const step = st.step[s];
      if (!step) {
        v.hint = '加注：叫更多的数量，或同样数量更大的点数。不信上家就开！';
        v.options = [{ id: 'raise', label: '加注' }, { id: 'call', label: '开！不信 ' + (st.bid ? bidText(st.bid) : ''), disabled: !st.bid }];
      } else if (step.k === 'q') {
        v.hint = '选数量（场上共' + total(st) + '颗）。';
        const min = st.bid ? st.bid.q : 1;
        for (let q = min; q <= total(st); q++) if (legalFaces(st, q).length) v.options.push({ id: 'q' + q, label: q + '个' });
        v.options.push({ id: 'back', label: '返回' });
      } else {
        v.hint = '选点数：' + step.q + '个几？';
        const ok = legalFaces(st, step.q);
        v.options = [1, 2, 3, 4, 5, 6].map(f => ({ id: 'f' + f, label: step.q + '个' + FACE[f], disabled: !ok.includes(f) })).concat([{ id: 'back', label: '返回' }]);
      }
      return v;
    }
    if (ph.key === 'reveal') { v.hint = '开骰结果见公开记录。全员点“提前结束”进入下一轮。'; return v; }
    return v;
  };

  G.act = function (st, s, ids) {
    const id = ids[0];
    if (st.phase.key !== 'bid') { st.phase.acts[s] = ids; return null; }
    if (id === 'back') { st.step[s] = null; return null; }
    if (id === 'raise') { st.step[s] = { k: 'q' }; return null; }
    if (id[0] === 'q') { st.step[s] = { k: 'f', q: +id.slice(1) }; return null; }
    if (id[0] === 'f') { placeBid(st, s, { q: st.step[s].q, f: +id.slice(1) }); return null; }
    if (id === 'call') { st.phase.acts[s] = ids; callBid(st, s); return null; }
    return '无效操作';
  };

  function placeBid(st, s, b) {
    st.bid = b; st.bidder = s;
    st.phase.acts[s] = ['bid'];
    NMC.pub(st, NMC.seatShort(s) + ' 叫：{y:' + bidText(b) + '}');
    st.cur = nextAlive(st, s);
    bidPhase(st);
  }
  function callBid(st, s) {
    const b = st.bid;
    let n = 0;
    st.dice.forEach(arr => (arr || []).forEach(d => { if (d === b.f || (d === 1 && b.f !== 1)) n++; }));
    NMC.pub(st, '{shake:{r:' + NMC.seatShort(s) + ' 开！}}');
    st.dice.forEach((arr, t) => { if (st.cnt[t] > 0) NMC.pub(st, NMC.seatShort(t) + '：' + arr.join(' ')); });
    const loser = n >= b.q ? s : st.bidder;
    NMC.pub(st, '数一数：' + FACE[b.f] + (b.f !== 1 ? '（含万能的一）' : '') + '共 {b:' + n + '} 个，叫的是 ' + bidText(b) + '。{r:' + NMC.seatShort(loser) + ' 输了，少一颗骰子}');
    st.cnt[loser]--;
    if (st.cnt[loser] === 0) NMC.pub(st, '{r:' + NMC.seatName(st, loser) + ' 骰子输光，出局}');
    const al = alive(st);
    if (al.length === 1) {
      st.over = true;
      st.result = { winnerLabel: NMC.seatName(st, al[0]) + ' 胜', reason: '其他人的骰子都输光了', winners: al, score: st.cnt.map((c, t) => (t === al[0] ? 1 : 0)), lines: ['共进行了' + st.round + '轮'] };
      NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
      NMC.pub(st, '{glow:对局结束：' + st.result.winnerLabel + '}');
      return;
    }
    st.cur = st.cnt[loser] > 0 ? loser : nextAlive(st, loser);
    NMC.newPhase(st, 'reveal', { kind: 'public', label: '开骰结果', seconds: 15, endEarly: 'consensus' });
  }

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'roll') return bidPhase(st);
    if (ph.key === 'reveal') return newRound(st);
    if (ph.key === 'bid') {
      // 超时：有叫价就开，没有就叫最小的“1个二”
      if (st.bid) callBid(st, st.cur); else placeBid(st, st.cur, { q: 1, f: 2 });
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
