// 抢分牌（2-5人）：机制参考《Hol's der Geier》。每人一手1-15的数字牌，每轮同时暗出一张抢翻开的分数牌。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const PRIZES = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const G = { id: 'bid', name: '抢分牌', min: 2, max: 10, party: true, desc: '每人手里有1到15的数字牌。每轮翻开一张分数牌，大家同时暗出一张：出得最大的人拿走正分，负分则由出得最小的人吃掉。和别人撞牌就作废。约10分钟。' };

  G.setup = function (names) {
    const n = names.length;
    const st = { game: 'bid', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null,
      deck: R.shuffle(PRIZES), hands: Array.from({ length: n }, () => [...Array(15).keys()].map(i => i + 1)), score: Array(n).fill(0), won: Array.from({ length: n }, () => []), pot: [], round: 0, last: null };
    NMC.pub(st, '对局开始：共15轮，分数牌是 -5 到 10。');
    nextRound(st);
    return st;
  };
  const potSum = st => st.pot.reduce((a, b) => a + b, 0);
  const sg = x => (x > 0 ? '+' + x : '' + x);
  function nextRound(st) {
    st.round++;
    const p = st.deck.pop();
    st.pot.push(p);
    const tot = potSum(st);
    NMC.pub(st, '第' + st.round + '轮翻开 ' + (p > 0 ? '{g:' + sg(p) + '分}' : '{r:' + p + '分}') + (st.pot.length > 1 ? '，加上上轮留下的，共 {y:' + sg(tot) + '}' : ''));
    NMC.newPhase(st, 'play', { label: '第' + st.round + '/15轮 · 抢 ' + sg(tot) + ' 分', seconds: 300, hideTimer: true, endEarly: 'all' }); // 不读秒：大家都出完就亮牌。只有有人掉线5分钟才替他随机出，防止卡死
  }
  G.activeSeats = st => (st.phase.key === 'play' || st.phase.key === 'show' ? [...Array(st.n).keys()] : []);
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [st.score[s] + '分'].concat(st.last ? ['出了' + st.last[s]] : []) }));

  G.view = function (st, s) {
    const ph = st.phase, tot = potSum(st);
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.compact = true;
    v.table = [{ parts: [{ label: '本轮奖励', hl: true, cards: st.pot.map(x => ({ k: x >= 0 ? 'plus' : 'minus', name: x >= 0 ? '正分' : '负分', big: sg(x) })) }, { label: '分数牌堆', pile: st.deck.length }] }]
      .concat([...Array(st.n).keys()].map(t => {
        const used = [...Array(15).keys()].map(i => i + 1).filter(c => !st.hands[t].includes(c));
        return { player: t, label: '{y:' + st.score[t] + '分}' + (ph.key === 'play' ? (ph.acts[t] ? ' {g:✓已出}' : ' …思考中') : '') + (st.last ? ' · 上轮出{b:' + st.last[t] + '}' : '') + (used.length ? '\n用过 ' + used.join(' ') : '') };
      }));
    if (ph.key !== 'play') v.cards = st.hands[s].map(c => ({ k: 'num', name: '', big: String(c), open: true }));
    // 第一视角牌桌（js/fpvgames.js）用：全是公开信息，别人暗出的牌只说“出了”，不给数字
    v.fp = { round: st.round, phase: ph.key, pot: st.pot.slice(), deck: st.deck.length, score: st.score.slice(), hands: st.hands.map((x, t) => x.length - (ph.key === 'play' && ph.acts[t] ? 1 : 0)),
      acted: st.hands.map((_, t) => ph.key === 'play' && ph.acts[t] !== undefined), mine: ph.key === 'play' && ph.acts[s] ? +ph.acts[s][0].slice(1) : null, last: st.last ? st.last.slice() : null,
      hand: (st.hands[s] || []).slice(), used: st.hands.map(x => [...Array(15).keys()].map(i => i + 1).filter(c => !x.includes(c))), won: st.won.map(x => x.slice()) };
    if (st.over) return v;
    if (ph.key === 'play') {
      v.canAct = true;
      v.hint = tot >= 0 ? '出得{y:最大}且没和别人撞牌的人拿走这些分。' : '这是{r:负分}！出得{y:最小}且没撞牌的人要吃下它。';
      v.options = st.hands[s].map(c => ({ id: 'c' + c, label: '出 ' + c, card: { k: 'num', name: '', big: String(c) } }));
    } else if (ph.key === 'show') { v.hint = '看看大家出了什么。全员点“看完了，下一轮”就继续。'; v.earlyLabel = '看完了，下一轮'; }
    return v;
  };
  G.act = function (st, s, ids) { st.phase.acts[s] = ids; return null; };

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'show') return st.deck.length ? nextRound(st) : finish(st);
    if (ph.key !== 'play') return;
    const played = [...Array(st.n).keys()].map(s => {
      const a = ph.acts[s];
      const c = a ? +a[0].slice(1) : R.pick(st.hands[s]);
      if (!a) NMC.pub(st, NMC.seatShort(s) + ' 掉线太久，替他随机出牌');
      st.hands[s].splice(st.hands[s].indexOf(c), 1);
      return c;
    });
    st.last = played;
    NMC.pub(st, '亮牌：' + played.map((c, s) => NMC.seatShort(s) + ' {b:' + c + '}').join('　'));
    const cnt = {};
    played.forEach(c => { cnt[c] = (cnt[c] || 0) + 1; });
    const clash = [...new Set(played.filter(c => cnt[c] > 1))];
    if (clash.length) NMC.pub(st, '{shake:撞牌作废：' + clash.join('、') + '}');
    const ok = played.map((c, s) => ({ c, s })).filter(x => cnt[x.c] === 1);
    const tot = potSum(st);
    if (!ok.length) NMC.pub(st, '所有人都撞牌了，分数留到下一轮');
    else {
      const w = tot >= 0 ? ok.reduce((a, b) => (b.c > a.c ? b : a)) : ok.reduce((a, b) => (b.c < a.c ? b : a));
      st.score[w.s] += tot; st.won[w.s].push(...st.pot); st.pot = [];
      NMC.pub(st, tot >= 0 ? '{glow:' + NMC.seatShort(w.s) + ' 用 ' + w.c + ' 拿走 ' + sg(tot) + ' 分}' : '{r:' + NMC.seatShort(w.s) + ' 用 ' + w.c + ' 吃下 ' + tot + ' 分}');
    }
    if (!st.deck.length) {
      if (st.pot.length) NMC.pub(st, '最后一轮撞牌，剩下的分数没人拿');
      return finish(st);
    }
    NMC.newPhase(st, 'show', { kind: 'public', label: '第' + st.round + '轮亮牌', seconds: 300, hideTimer: true, endEarly: 'consensus' }); // 不读秒：全员点“下一轮”才继续
  };
  function finish(st) {
    const best = Math.max(...st.score);
    const winners = [...Array(st.n).keys()].filter(s => st.score[s] === best);
    st.over = true;
    st.result = { winnerLabel: winners.length === st.n ? '平局' : winners.map(w => NMC.seatName(st, w)).join('、') + ' 胜', reason: '15轮结束，分高者胜', winners, score: st.score.map((_, i) => (winners.includes(i) ? 1 : 0)),
      lines: st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.score[i] + '分（' + (st.won[i].map(sg).join(' ') || '没拿到分数牌') + '）') };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '{glow:对局结束：' + st.result.winnerLabel + '}');
  }
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
