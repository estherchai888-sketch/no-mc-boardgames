// 骷髅船长（2-6人）：机制参考《骷髅王》吃墩叫分。第1轮每人1张牌，第2轮2张……一共10轮。
// 每轮开始所有人同时暗中叫“这轮我能赢几墩”，叫得准就得分，叫不准扣分。
// 牌：黄鹦鹉、紫地图、绿宝箱、黑旗 各1-13（黑旗是王牌），5张白旗（逃跑）、5张海盗、2张美人鱼、1张骷髅船长。
// 海盗 > 美人鱼，美人鱼 > 骷髅船长，骷髅船长 > 海盗；特殊牌 > 黑旗 > 首家花色 > 其他花色。
// 人数自适应：2人时加一个👻幽灵水手（明牌、网页替它随机出合法的牌），让吃墩更有变数；它不叫分、不算赢家。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const ROUNDS = 10;
  const SUITS = ['y', 'p', 'g', 'k'];
  const SN = { y: '黄鹦鹉', p: '紫地图', g: '绿宝箱', k: '黑旗' };
  const SP = { E: { name: '白旗', d: '逃跑牌：永远不会赢这一墩（全是白旗时第一个出的人赢）。任何时候都可以出。' }, P: { name: '海盗', d: '压过所有数字牌和美人鱼。多张海盗时先出的赢。但会被骷髅船长吃掉。任何时候都可以出。' }, M: { name: '美人鱼', d: '压过所有数字牌，并且能抓住骷髅船长！但打不过海盗。任何时候都可以出。' }, K: { name: '骷髅船长', d: '压过所有海盗和数字牌，唯一怕的是美人鱼。任何时候都可以出。' } };
  const G = { id: 'skull', name: '骷髅船长', min: 2, max: 6, desc: '每轮先暗中叫“我能赢几墩”，再一张张比大小。叫得准才得分，多赢少赢都扣分。海盗、美人鱼、骷髅船长三者相克。2人时加一个幽灵水手搅局。约30分钟。' };
  const isNum = c => c.length > 1;
  const suit = c => c[0], num = c => +c.slice(1);
  function cv(c, sub) {
    if (isNum(c)) return { k: 'sk_' + suit(c), big: String(num(c)), name: sub || SN[suit(c)], info: { k: 'sk_' + suit(c), big: String(num(c)), name: SN[suit(c)] + ' ' + num(c), d: suit(c) === 'k' ? '黑旗是王牌：没有特殊牌时，黑旗压过其他所有颜色。' : '数字牌。有首家颜色的牌时必须跟这个颜色（特殊牌随时可以出）。数字大的赢。' } };
    return { k: 'sk_' + c, big: '', name: sub || SP[c].name, info: { k: 'sk_' + c, big: '', name: SP[c].name, d: SP[c].d } };
  }
  const ORD = { K: 0, M: 1, P: 2, E: 3 };
  const sortHand = h => h.sort((a, b) => (isNum(a) ? 10 + SUITS.indexOf(suit(a)) : ORD[a]) - (isNum(b) ? 10 + SUITS.indexOf(suit(b)) : ORD[b]) || (isNum(a) ? num(a) - num(b) : 0));
  const label = c => (isNum(c) ? SN[suit(c)] + num(c) : SP[c].name);

  G.setup = function (names) {
    const n = names.length;
    const ghost = n === 2 ? 1 : 0;
    const st = { game: 'skull', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, ghost, N: n + ghost, round: 0, score: Array(n).fill(0), start: R.int(n), last: null };
    if (ghost) NMC.pub(st, '2人局：加入一个{b:👻幽灵水手}，它的牌公开，网页替它出牌，不叫分也不算赢家。');
    newRound(st);
    return st;
  };
  const nm = (st, s) => (s >= st.n ? '👻幽灵' : NMC.seatShort(s));
  function newRound(st) {
    st.round++;
    const d0 = [];
    SUITS.forEach(x => { for (let i = 1; i <= 13; i++) d0.push(x + i); });
    'EEEEEPPPPPMMK'.split('').forEach(x => d0.push(x));
    const deck = R.shuffle(d0);
    st.hands = [...Array(st.N).keys()].map(() => sortHand(deck.splice(0, st.round)));
    st.bids = Array(st.n).fill(null); st.won = Array(st.N).fill(0);
    st.trick = []; st.last = null;
    st.lead = (st.start + st.round - 1) % st.n;
    NMC.pub(st, '—— 第' + st.round + '/' + ROUNDS + '轮：每人' + st.round + '张牌 ——');
    NMC.newPhase(st, 'bid', { label: '第' + st.round + '轮 · 叫墩', seconds: 300, hideTimer: true, endEarly: 'all' });
  }
  function ledSuit(trick) { const f = trick.find(t => isNum(t.c)); return f ? suit(f.c) : null; }
  function legal(st, s) {
    const h = st.hands[s], led = ledSuit(st.trick);
    if (led && h.some(c => isNum(c) && suit(c) === led)) return h.map(c => !isNum(c) || suit(c) === led);
    return h.map(() => true);
  }
  function winner(trick) {
    const first = k => trick.find(t => t.c === k);
    const K = first('K'), M = first('M'), P = first('P');
    if (K && M) return M;
    if (K) return K;
    if (P) return P;
    if (M) return M;
    const best = s => trick.filter(t => isNum(t.c) && suit(t.c) === s).sort((a, b) => num(b.c) - num(a.c))[0];
    const led = ledSuit(trick);
    return best('k') || (led && best(led)) || trick[0];
  }
  const cur = st => (st.lead + st.trick.length) % st.N;
  G.activeSeats = st => (st.phase.key === 'bid' || st.phase.key === 'show' ? [...Array(st.n).keys()] : st.phase.key === 'trick' ? [cur(st)] : []);
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [st.score[s] + '分'] }));

  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true };
    const tr = st.trick.length ? st.trick : st.last ? st.last.trick : [];
    const led = ledSuit(st.trick);
    v.table = [{ label: st.trick.length ? '本墩' + (led ? '（跟{b:' + SN[led] + '}）' : '') : st.last ? '上一墩 · {g:' + nm(st, st.last.w) + '赢}' : '本墩', big: true, cards: tr.map(t => Object.assign(cv(t.c, nm(st, t.s)), { open: true })) }];
    if (st.ghost) v.table.push({ label: '👻幽灵水手 赢' + st.won[st.n] + '墩', cards: st.hands[st.n].map(c => Object.assign(cv(c), { open: true })) });
    v.table = v.table.concat([...Array(st.n).keys()].map(t => ({ player: t, cur: ph.key === 'trick' && cur(st) === t, label: '{y:' + st.score[t] + '分} ' + (ph.key === 'bid' ? (ph.acts[t] ? '{g:✓已叫}' : '…思考中') : '叫' + st.bids[t] + ' 赢' + st.won[t]) })));
    const hand = st.hands[s] || [];
    // 第一视角牌桌（js/fpvgames.js）用：别人的手牌只给张数（幽灵水手本来就是明牌）
    v.fp = { round: st.round, phase: ph.key, n: st.n, N: st.N, ghost: st.ghost, score: st.score.slice(), bids: ph.key === 'bid' ? null : st.bids.slice(), won: st.won.slice(), acted: st.bids.map((_, t) => ph.key === 'bid' && ph.acts[t] !== undefined),
      hands: st.hands.map(x => x.length), ghostHand: st.ghost ? st.hands[st.n].map(c => ({ id: c, c: cv(c) })) : null, hand: hand.map(c => ({ id: c, c: cv(c) })), cur: ph.key === 'trick' ? cur(st) : null, led: led ? SN[led] : null,
      tno: st.won.reduce((a, b) => a + b, 0), trick: st.trick.map(t => ({ s: t.s, c: cv(t.c) , id: t.c })), last: st.last ? { w: st.last.w, trick: st.last.trick.map(t => ({ s: t.s, c: cv(t.c), id: t.c })) } : null };
    if (st.over) return v;
    if (ph.key === 'bid') {
      v.cards = hand.map(c => Object.assign(cv(c), { open: true }));
      v.canAct = true; v.grid = true;
      v.hint = '看着手牌，暗中叫：这一轮你能赢几墩？叫准了得分（叫0更刺激）。';
      v.options = [...Array(st.round + 1).keys()].map(b => ({ id: 'b' + b, label: '叫' + b }));
      return v;
    }
    if (ph.key === 'show') { v.cards = []; v.earlyLabel = '看完了，下一轮'; v.hint = '本轮结束，看看谁叫准了。全员点“看完了，下一轮”。'; return v; }
    if (ph.key !== 'trick') return v;
    v.info.push('海盗>美人鱼>骷髅船长>海盗；特殊牌>黑旗>首家颜色。长按看牌。');
    if (cur(st) !== s) { v.cards = hand.map(c => Object.assign(cv(c), { open: true })); v.hint = '等待 ' + nm(st, cur(st)) + ' 出牌。你叫了' + st.bids[s] + '墩，已赢' + st.won[s] + '墩。'; return v; }
    v.canAct = true;
    const ok = legal(st, s);
    v.hint = '你叫了' + st.bids[s] + '墩，已赢' + st.won[s] + '墩。' + (led && ok.some(x => !x) ? '有' + SN[led] + '就必须跟' + SN[led] + '（特殊牌随时可出）。' : '出一张牌。');
    v.options = hand.map((c, i) => ({ id: 'h' + i, label: '出 ' + label(c), card: cv(c), disabled: !ok[i], why: ok[i] ? undefined : '你手里有' + SN[led] + '，必须跟' + SN[led] + '或出特殊牌' }));
    return v;
  };
  function play(st, s, i) {
    const c = st.hands[s].splice(i, 1)[0];
    st.trick.push({ s, c });
    if (st.trick.length < st.N) return afterPlay(st);
    const w = winner(st.trick);
    st.won[w.s]++;
    NMC.pub(st, '本墩：' + st.trick.map(t => nm(st, t.s) + '{b:' + label(t.c) + '}').join(' ') + ' → {g:' + nm(st, w.s) + ' 赢}' + (w.c === 'M' && st.trick.some(t => t.c === 'K') ? ' {glow:美人鱼抓住了骷髅船长！}' : ''));
    st.last = { trick: st.trick, w: w.s };
    st.trick = []; st.lead = w.s;
    if (!st.hands[0].length) return endRound(st);
    return afterPlay(st);
  }
  function afterPlay(st) {
    const c = cur(st);
    if (c >= st.n) { const ok = legal(st, c); const idx = st.hands[c].map((_, i) => i).filter(i => ok[i]); return play(st, c, R.pick(idx)); }
    NMC.newPhase(st, 'trick', { label: '第' + st.round + '轮 · 轮到 ' + NMC.seatName(st, c), seconds: 300, hideTimer: true, endEarly: 'all', lapSeats: [c] });
    return null;
  }
  function endRound(st) {
    const d = [...Array(st.n).keys()].map(s => {
      const b = st.bids[s], w = st.won[s];
      if (b === 0) return w === 0 ? 10 * st.round : -10 * st.round;
      return w === b ? 20 * b : -10 * Math.abs(w - b);
    });
    d.forEach((x, s) => { st.score[s] += x; });
    NMC.pub(st, '第' + st.round + '轮得分：' + d.map((x, s) => NMC.seatShort(s) + '（叫' + st.bids[s] + '赢' + st.won[s] + '）' + (x >= 0 ? '{g:+' + x + '}' : '{r:' + x + '}')).join('，'));
    if (st.round >= ROUNDS) return finish(st);
    NMC.newPhase(st, 'show', { kind: 'public', label: '第' + st.round + '轮结束', seconds: 300, hideTimer: true, endEarly: 'consensus' });
    return null;
  }
  function finish(st) {
    const best = Math.max(...st.score), w = [...Array(st.n).keys()].filter(s => st.score[s] === best);
    st.over = true;
    st.result = { winnerLabel: w.map(x => NMC.seatName(st, x)).join('、') + ' 胜', reason: '总分最高（' + best + '分）', winners: w, score: st.score.slice(), lines: st.names.map((x, i) => (i + 1) + '号 ' + x + '：' + st.score[i] + '分') };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }
  G.act = function (st, s, ids) {
    const ph = st.phase, id = ids[0];
    if (ph.key === 'bid' || ph.key === 'show') { ph.acts[s] = ids; return null; }
    if (ph.key !== 'trick' || s !== cur(st)) return '现在不能操作';
    const i = +id.slice(1);
    if (!legal(st, s)[i]) return '必须跟出首家的颜色';
    ph.acts[s] = ids;
    return play(st, s, i);
  };
  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'bid') {
      for (let s = 0; s < st.n; s++) {
        const a = ph.acts[s];
        st.bids[s] = a ? +a[0].slice(1) : R.int(st.round + 1);
        if (!a) NMC.pub(st, NMC.seatShort(s) + ' 掉线太久，替他随机叫墩');
      }
      NMC.pub(st, '叫墩：' + st.bids.map((b, s) => NMC.seatShort(s) + ' {b:' + b + '}').join('　') + '（合计' + st.bids.reduce((a, b) => a + b, 0) + '，本轮共' + st.round + '墩）');
      afterPlay(st);
      return;
    }
    if (ph.key === 'show') return newRound(st);
    if (ph.key === 'trick') {
      const c = cur(st), ok = legal(st, c), idx = st.hands[c].map((_, i) => i).filter(i => ok[i]);
      NMC.pub(st, NMC.seatShort(c) + ' 掉线太久，替他随机出牌');
      play(st, c, R.pick(idx));
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
