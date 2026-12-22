// 随机模拟：大量对局里随机做合法、非法、重复、超时等各种操作，检查引擎从不崩溃且总能结束
const NMC = require('../js/core.js');
require('../js/engine.js'); require('../js/words.js');
require('../js/games/dual.js'); require('../js/games/onenight.js'); require('../js/games/undercover.js');
for (const f of ['spy', 'bid', 'letter', 'coup', 'quick', 'party', 'coda', 'bull', 'decode', 'gems', 'land', 'skull', 'duel', 'skillgomoku', 'go', 'forest', 'lockdown_map', 'lockdown', 'wolf']) require('../js/games/' + f + '.js');
const assert = require('assert');
const R = NMC.rng;

function sortedCards(a) { return a.slice().sort().join(','); }

function play(game, n) {
  const names = Array.from({ length: n }, (_, i) => 'P' + i);
  const st = game.setup(names, {});
  let steps = 0, ends = 0;
  const startDeck = game.id === 'onenight' ? sortedCards(st.cur.concat(st.curCenter)) : null;
  while (!st.over) {
    steps++;
    assert(steps < (game.id === 'letter' ? 30000 : 5000), game.id + ' 卡住了，阶段 ' + st.phase.key);
    const roll = R.int(100);
    const s = R.int(n + 1) - (R.int(10) === 0 ? 1 : 0); // 偶尔给出越界座位
    if (roll < 15) { game.endPhase(st); ends++; continue; } // 超时
    let err;
    if (roll < 25) err = NMC.doAct(game, st, s, ['__early']);
    else if (roll < 35) err = NMC.doAct(game, st, s, ['bogus' + R.int(5)]);
    else if (roll < 40) err = NMC.doAct(game, st, s, []);
    else if (roll < 45) err = NMC.doAct(game, st, s, ['s0', 's1']);
    else {
      if (s < 0 || s >= n) { err = NMC.doAct(game, st, s, ['ok']); assert(err); continue; }
      const v = game.view(st, s);
      if (v.text && v.canAct && !v.locked) { err = NMC.doAct(game, st, s, ['__txt'].concat([...Array(v.text.n).keys()].map(i => 'w' + R.int(40) + i))); assert(err === null || typeof err === 'string'); if (NMC.shouldEnd(game, st)) { game.endPhase(st); ends++; } continue; }
      const ok = (v.options || []).filter(o => !o.disabled);
      if (!v.canAct || !ok.length) { err = NMC.doAct(game, st, s, ['ok']); continue; }
      const pick = R.shuffle(ok).slice(0, v.pick || 1).map(o => o.id);
      const before = v.locked;
      err = NMC.doAct(game, st, s, pick);
      if (!before) assert.strictEqual(err, null, game.id + ' 合法操作被拒：' + err + ' ' + JSON.stringify(pick));
      else assert(err, '已锁定却还能改');
    }
    assert(err === null || typeof err === 'string');
    if (NMC.shouldEnd(game, st)) { game.endPhase(st); ends++; }
    if (startDeck) assert.strictEqual(sortedCards(st.cur.concat(st.curCenter)), startDeck, '牌数不守恒');
    if (game.id === 'coup' && !st.over) { const tot = st.deck.length + st.cards.reduce((a, c) => a + c.length, 0) + (st.phase.key === 'exchange' ? 2 : 0); assert.strictEqual(tot, 15, 'coup 牌数不守恒'); assert(st.coins.every(c => c >= 0), '金币为负'); }
    if (game.id === 'letter' && !st.over) { const tot = st.deck.length + (st.burn !== null ? 1 : 0) + st.faceup.length + st.hands.reduce((a, h) => a + h.length, 0) + st.disc.reduce((a, d) => a + d.length, 0); assert.strictEqual(tot, 16, 'letter 牌数不守恒 ' + tot); }
    if (game.id === 'bid') assert(st.hands.every(h => h.length === 15 - st.round + (st.phase.key === 'play' ? 1 : 0)) || st.over, 'bid 手牌数不对');
    if (game.id === 'dual') {
      st.seats.forEach(p => { assert(p.idx >= 0 && p.idx <= 2); assert.strictEqual(p.alive, p.idx < 2); assert.strictEqual(p.revealed.length, p.idx); });
      assert.strictEqual(st.seats.flatMap(p => p.cards).concat(st.buried).sort().join(), ['wolf', 'guard', 'seer', 'trouble', 'drunk', 'vil', 'vil', 'vil'].sort().join(), '双身份牌数不守恒');
    }
  }
  const r = st.result;
  assert(r && Array.isArray(r.winners) && r.score.length === n, '结果不完整');
  r.winners.forEach(w => assert(w >= 0 && w < n));
  if (game.id === 'dual') {
    if (st.result.winnerLabel === '狼人阵营胜') assert(st.result.winners.length >= 1, '狼胜却没有狼阵营玩家');
  }
  return { steps, ends, label: r.winnerLabel };
}

const N = +process.argv[2] || 3000;
for (const [id, n] of (process.argv[3] ? JSON.parse(process.argv[3]) : [['dual', 3], ['onenight', 3], ['undercover', 3], ['samediff', 2], ['spy', 3], ['spy2', 2], ['bid', 2], ['bid', 3], ['bid', 5], ['letter', 2], ['letter', 3], ['letter', 4], ['coup', 2], ['coup', 3], ['coup', 6], ['q_undercover', 3], ['q_undercover', 8], ['q_samediff', 2], ['q_spy', 3], ['q_spy', 8], ['q_spy2', 2], ['moqi', 3], ['moqi', 10], ['unique', 6], ['unique', 10], ['bid', 10], ['go', 2], ['gomoku', 2], ['reversi', 2], ['planes', 2], ['land', 2], ['land', 4], ['land', 6]])) {
  const g = NMC.games[id]; const tally = {};
  for (let i = 0; i < N; i++) { const r = play(g, n); tally[r.label] = (tally[r.label] || 0) + 1; }
  console.log(id, n + '人', '通过', N, '局', JSON.stringify(tally));
}
