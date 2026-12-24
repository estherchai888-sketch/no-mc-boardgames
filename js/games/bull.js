// 别吃牛头（2-10人）：机制参考《谁是牛头王》。所有人同时暗出一张牌，从小到大接到桌上4排里，
// 谁放下某排第6张，谁就要把前5张（连同牛头）吃掉。一手牌打完计分，有人累计到66头时结束，牛头最少的人胜。
// 人数自适应：牌库只用 1 到 10×人数+4；2人局加一个网页控制的“幽灵玩家”一起出牌搅局。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const heads = c => (c === 55 ? 7 : c % 11 === 0 ? 5 : c % 10 === 0 ? 3 : c % 5 === 0 ? 2 : 1);
  const LIMIT = 66, MAXDEAL = 6, SHOWSEC = 7; // 亮牌结果停留7秒自动继续（大家都点“继续”会更快）
  const G = { id: 'bull', name: '别吃牛头', min: 2, max: 10, desc: '所有人同时暗出一张牌，按大小接到桌上4排里。谁放下某排第6张，就要吃掉前5张和上面的牛头。牛头最少的人胜。2人时星光加一个幽灵玩家搅局。约15分钟。', heads };
  const bc = c => ({ k: 'bull' + heads(c), big: String(c), name: '🐮' + heads(c) });

  G.setup = function (names) {
    const n = names.length;
    const ghost = n === 2 ? 1 : 0;
    const st = { game: 'bull', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, ghost, N: n + ghost, max: 10 * (n + ghost) + 4, bulls: Array(n + ghost).fill(0), deal: 0, q: [], played: null, ev: [], evn: 0 };
    NMC.pub(st, '本局用 1-' + st.max + ' 号牌' + (ghost ? '，另有一个{b:幽灵玩家}一起出牌（不算赢家）' : '') + '。');
    newDeal(st);
    return st;
  };
  const isGhost = (st, s) => s >= st.n;
  const nm = (st, s) => (isGhost(st, s) ? '👻幽灵' : NMC.seatShort(s));
  function newDeal(st) {
    st.deal++;
    const deck = R.shuffle([...Array(st.max).keys()].map(i => i + 1));
    st.hands = [...Array(st.N).keys()].map(() => deck.splice(0, 10).sort((a, b) => a - b));
    st.rows = [0, 1, 2, 3].map(() => [deck.pop()]);
    st.round = 0;
    NMC.pub(st, '—— 第' + st.deal + '手牌 ——');
    newRound(st);
  }
  function newRound(st) {
    st.round++; st.played = null; st.ev = [];
    NMC.newPhase(st, 'play', { label: '第' + st.deal + '手 · 第' + st.round + '/10张', seconds: 300, hideTimer: true, endEarly: 'all' });
  }
  const rowHeads = r => r.reduce((a, c) => a + heads(c), 0);
  G.activeSeats = st => (st.phase.key === 'play' ? [...Array(st.n).keys()] : st.phase.key === 'pick' ? [st.q[0].s] : st.phase.key === 'show' ? [...Array(st.n).keys()] : []);
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [st.bulls[s] + '头'] }));

  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true };
    v.table = st.rows.map((r, i) => ({ label: '第' + (i + 1) + '排 {r:' + rowHeads(r) + '头}' + (r.length === 5 ? ' {y:满5}' : ''), hl: r.length === 5, cards: r.map(bc) }))
      .concat([...Array(st.N).keys()].filter(t => t < st.n || st.ghost).map(t => ({ player: t < st.n ? t : undefined, label: (t < st.n ? '' : '👻幽灵 ') + '{r:' + st.bulls[t] + '头}' + (ph.key === 'play' && t < st.n ? (ph.acts[t] ? ' {g:✓已出}' : ' …思考中') : '') + (st.played && st.played[t] ? ' · 出{b:' + st.played[t] + '}' : '') })));
    if (ph.key !== 'play' && st.hands[s] && st.hands[s].length) v.cards = st.hands[s].map(c => Object.assign(bc(c), { open: true }));
    v.lx = { me: s, n: st.n, N: st.N, ghost: st.ghost, deal: st.deal, round: st.round, maxDeal: MAXDEAL, limit: LIMIT, max: st.max, phase: st.over ? 'over' : ph.key,
      rows: st.rows.map(r => r.slice()), hand: (st.hands[s] || []).slice(), bulls: st.bulls.slice(), played: st.played ? st.played.slice() : null,
      acted: [...Array(st.n).keys()].map(t => ph.key === 'play' ? ph.acts[t] !== undefined : ph.key === 'show' ? !!ph.early[t] : false),
      mine: ph.key === 'play' && ph.acts[s] ? +ph.acts[s][0].slice(1) : null, ev: st.ev.slice(), evn: st.evn, pick: ph.key === 'pick' ? st.q[0] : null, showSec: SHOWSEC };
    if (st.over) return v;
    if (ph.key === 'play') {
      v.canAct = true;
      v.hint = '选一张牌暗出。大家都出完后从小到大接到桌上：接到末尾比它小、且最接近的那一排。';
      v.options = st.hands[s].map(c => ({ id: 'c' + c, label: '出 ' + c + '（' + heads(c) + '头）', card: bc(c) }));
    } else if (ph.key === 'pick') {
      const it = st.q[0];
      if (it.s === s) {
        v.canAct = true; v.locked = false;
        v.hint = '你的 {b:' + it.c + '} 比每排末尾都小：选一排整排吃掉，' + it.c + ' 成为这排的新开头。';
        v.options = st.rows.map((r, i) => ({ id: 'r' + i, label: '吃第' + (i + 1) + '排（' + rowHeads(r) + '头）' }));
      } else v.hint = '等 ' + nm(st, it.s) + ' 选择吃哪一排。';
    } else if (ph.key === 'show') {
      v.earlyLabel = '看完了，继续'; v.hint = '看看这轮谁吃了牛头。全员点“看完了，继续”。';
    }
    return v;
  };
  G.act = function (st, s, ids) {
    const ph = st.phase, id = ids[0];
    if (ph.key === 'play') { ph.acts[s] = ids; return null; }
    if (ph.key === 'pick' && st.q[0] && st.q[0].s === s) { take(st, +id.slice(1)); resolve(st); return null; }
    return '现在不能操作';
  };
  function take(st, ri) {
    const it = st.q.shift();
    const h = rowHeads(st.rows[ri]);
    st.bulls[it.s] += h;
    st.ev.push({ s: it.s, c: it.c, row: ri, ate: h, low: true, cards: st.rows[ri].slice() });
    NMC.pub(st, nm(st, it.s) + ' 的 ' + it.c + ' 太小，{r:吃掉第' + (ri + 1) + '排 ' + h + '头}');
    st.rows[ri] = [it.c];
  }
  function resolve(st) {
    while (st.q.length) {
      const it = st.q[0];
      let best = -1;
      st.rows.forEach((r, i) => { const last = r[r.length - 1]; if (last < it.c && (best < 0 || last > st.rows[best][st.rows[best].length - 1])) best = i; });
      if (best < 0) {
        if (isGhost(st, it.s)) { const m = st.rows.map(rowHeads); take(st, m.indexOf(Math.min(...m))); continue; }
        NMC.newPhase(st, 'pick', { label: nm(st, it.s) + ' 选择吃哪一排', seconds: 300, hideTimer: true, endEarly: 'all', lapSeats: [it.s] });
        return;
      }
      st.q.shift();
      const row = st.rows[best];
      if (row.length === 5) {
        const h = rowHeads(row);
        st.bulls[it.s] += h;
        st.ev.push({ s: it.s, c: it.c, row: best, ate: h, cards: row.slice() });
        NMC.pub(st, nm(st, it.s) + ' 的 ' + it.c + ' 是第' + (best + 1) + '排第6张，{shake:{r:吃掉 ' + h + ' 头}}');
        st.rows[best] = [it.c];
      } else { row.push(it.c); st.ev.push({ s: it.s, c: it.c, row: best, ate: 0 }); }
    }
    st.evn++;
    NMC.newPhase(st, 'show', { kind: 'public', label: '第' + st.round + '张结果', seconds: SHOWSEC, hideTimer: true, endEarly: 'consensus' });
  }
  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'play') {
      st.played = [...Array(st.N).keys()].map(s => {
        const a = !isGhost(st, s) && ph.acts[s];
        const c = a ? +a[0].slice(1) : R.pick(st.hands[s]);
        if (!a && !isGhost(st, s)) NMC.pub(st, NMC.seatShort(s) + ' 掉线太久，替他随机出牌');
        st.hands[s].splice(st.hands[s].indexOf(c), 1);
        return c;
      });
      NMC.pub(st, '亮牌：' + st.played.map((c, s) => nm(st, s) + ' {b:' + c + '}').join('　'));
      st.q = st.played.map((c, s) => ({ s, c })).sort((a, b) => a.c - b.c);
      return resolve(st);
    }
    if (ph.key === 'pick') { const m = st.rows.map(rowHeads); take(st, m.indexOf(Math.min(...m))); return resolve(st); }
    if (ph.key === 'show') {
      if (st.hands[0].length) return newRound(st);
      NMC.pub(st, '第' + st.deal + '手结束：' + [...Array(st.N).keys()].map(s => nm(st, s) + ' ' + st.bulls[s] + '头').join('，'));
      if (st.bulls.some(b => b >= LIMIT) || st.deal >= MAXDEAL) return finish(st);
      return newDeal(st);
    }
  };
  function finish(st) {
    const hs = st.bulls.slice(0, st.n), m = Math.min(...hs);
    const winners = [...Array(st.n).keys()].filter(s => hs[s] === m);
    st.over = true;
    st.result = { winnerLabel: winners.map(w => NMC.seatName(st, w)).join('、') + ' 胜', reason: '牛头最少（' + m + '头）', winners, score: hs.map(x => -x), lines: [...Array(st.N).keys()].map(s => (s < st.n ? (s + 1) + '号 ' + st.names[s] : '👻幽灵') + '：' + st.bulls[s] + '头') };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
  }
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
