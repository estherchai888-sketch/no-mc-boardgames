// 关键规则的定向测试：手工摆出局面，检查结算是否符合规则书
const NMC = require('../js/core.js');
require('../js/engine.js'); require('../js/words.js');
require('../js/games/dual.js'); require('../js/games/onenight.js'); require('../js/games/undercover.js');
const assert = require('assert');
const D = NMC.games.dual, O = NMC.games.onenight;

function dualWith(cards) { // cards: 6张，按座位两两分配
  const st = D.setup(['A', 'B', 'C']);
  st.seats.forEach((p, i) => { p.cards = [cards[2 * i], cards[2 * i + 1]]; p.idx = 0; p.alive = true; p.revealed = []; });
  st.buried = ['vil', 'vil'];
  D.endPhase(st); // deal -> n1
  return st;
}
const act = (g, st, s, id) => { const e = NMC.doAct(g, st, s, [id]); assert.strictEqual(e, null, e); };

// 1. 同守同救：仍失去一命
let st = dualWith(['guard', 'vil', 'wolf', 'vil', 'witch', 'seer']);
act(D, st, 0, 's0'); act(D, st, 1, 's0'); D.endPhase(st);
assert.strictEqual(st.attack, 0);
act(D, st, 2, 's0'); D.endPhase(st);
assert.strictEqual(st.seats[0].idx, 1, '同守同救应失去一命');

// 2. 只守不救：无事；守卫下一夜不能守同一人
st = dualWith(['guard', 'vil', 'wolf', 'vil', 'witch', 'seer']);
act(D, st, 0, 's0'); act(D, st, 1, 's0'); D.endPhase(st); act(D, st, 2, 'none'); D.endPhase(st);
assert.strictEqual(st.seats[0].idx, 0, '被守应无事');
D.endPhase(st); D.endPhase(st); // 讨论、投票（全员弃票）
assert.strictEqual(st.phase.key, 'n1');
assert(NMC.doAct(D, st, 0, ['s0']), '不能连续两夜守同一人');

// 3. 女巫不能救自己、不能同夜用两瓶（单选天然保证）
st = dualWith(['wolf', 'vil', 'witch', 'vil', 'seer', 'guard']);
act(D, st, 0, 's1'); D.endPhase(st); // 狼刀女巫
assert(NMC.doAct(D, st, 1, ['s1']), '女巫不能对自己用药');

// 4. 翻牌后由狼变好人：好人胜判定看手中狼牌是否全翻
st = dualWith(['wolf', 'vil', 'seer', 'vil', 'guard', 'witch']);
D.endPhase(st); D.endPhase(st); D.endPhase(st);
act(D, st, 1, 's0'); act(D, st, 2, 's0'); D.endPhase(st);
assert(st.over && st.result.winnerLabel === '好人阵营胜', '唯一狼牌翻开应好人胜');
assert(st.result.winners.includes(0), '0号翻成村民后最终身份是好人，应算胜');

// 5. 一夜狼人：强盗抢狼后变狼，捣蛋鬼在强盗之后结算
let o = O.setup(['A', 'B', 'C']);
o.orig = ['robber', 'wolf', 'trouble']; o.cur = o.orig.slice(); o.center = ['wolf', 'seer', 'vil']; o.curCenter = o.center.slice();
O.endPhase(o); // deal -> night
act(O, o, 0, 's1'); act(O, o, 2, 'swap'); O.endPhase(o);
// 强盗换后：0=wolf,1=robber；捣蛋鬼换0和1：0=robber,1=wolf
assert.deepStrictEqual(o.cur, ['robber', 'wolf', 'trouble']);
assert(o.priv[0].some(x => x.includes('狼人')), '强盗应看到换来的狼人');

console.log('规则定向测试全部通过');

// 宫廷暗斗：定向规则
require('../js/games/coup.js');
{
  const G = NMC.games.coup;
  const mk = () => { const st = G.setup(['A', 'B', 'C']); st.cur = 0; st.coins = [3, 2, 2]; st.q = []; st.cards = [[{ c: 'assassin', dead: false }, { c: 'duke', dead: false }], [{ c: 'captain', dead: false }, { c: 'amb', dead: false }], [{ c: 'duke', dead: false }, { c: 'contessa', dead: false }]]; NMC.newPhase(st, 'act', { lapSeats: [0], endEarly: 'all' }); return st; };
  // 1. 真有刺客被质疑：质疑者翻牌；目标假装女伯爵阻挡被拆穿，再被刺杀 → 目标两张全翻
  let st = mk();
  assert.strictEqual(NMC.doAct(G, st, 0, ['assassinate']), null);
  assert.strictEqual(NMC.doAct(G, st, 0, ['tg1']), null);
  assert.strictEqual(st.coins[0], 0, '刺杀先付3金');
  NMC.doAct(G, st, 1, ['b_contessa']); NMC.doAct(G, st, 2, ['ch']);
  assert(NMC.shouldEnd(G, st)); G.endPhase(st);
  assert.strictEqual(st.phase.key, 'lose'); assert.strictEqual(st.loseSeat, 2, '质疑失败者翻牌');
  NMC.doAct(G, st, 2, ['c0']);
  assert.strictEqual(st.phase.key, 'blockresp', '再处理阻挡');
  NMC.doAct(G, st, 0, ['ch']); NMC.doAct(G, st, 2, ['pass']); G.endPhase(st);
  // 1号没有女伯爵：先翻一张（选择），然后被刺杀翻最后一张
  assert.strictEqual(st.phase.key, 'lose'); NMC.doAct(G, st, 1, ['c0']);
  assert(st.cards[1].every(x => x.dead), '假阻挡 + 刺杀 = 失去两张');
  // 2. 假公爵被质疑：行动作废，不加钱
  st = mk(); st.cards[0] = [{ c: 'assassin', dead: false }, { c: 'captain', dead: false }];
  NMC.doAct(G, st, 0, ['tax']); NMC.doAct(G, st, 1, ['ch']); NMC.doAct(G, st, 2, ['pass']); G.endPhase(st);
  assert.strictEqual(st.phase.key, 'lose'); assert.strictEqual(st.loseSeat, 0);
  NMC.doAct(G, st, 0, ['c1']); assert.strictEqual(st.coins[0], 3, '税收作废');
  assert.strictEqual(st.cur, 1, '轮到下一人');
  // 3. 10金必须政变
  st = mk(); st.coins[0] = 10;
  assert(NMC.doAct(G, st, 0, ['income']), '10金不能收入');
  console.log('coup 规则测试通过');
}
