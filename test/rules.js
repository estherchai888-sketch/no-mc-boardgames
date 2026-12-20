// 关键规则的定向测试：手工摆出局面，检查结算是否符合规则书
const NMC = require('../js/core.js');
require('../js/engine.js'); require('../js/words.js');
require('../js/games/dual.js'); require('../js/games/onenight.js'); require('../js/games/undercover.js');
const assert = require('assert');
const D = NMC.games.dual, O = NMC.games.onenight;

function dualWith(cards, buried) { // cards: 6张，按座位两两分配
  const st = D.setup(['A', 'B', 'C']);
  st.seats.forEach((p, i) => { p.cards = [cards[2 * i], cards[2 * i + 1]]; p.know = p.cards.slice(); p.idx = 0; p.alive = true; p.revealed = []; });
  st.buried = buried || ['vil', 'vil'];
  D.endPhase(st); // deal -> n1
  return st;
}
const act = (g, st, s, id) => { const e = NMC.doAct(g, st, s, [id]); assert.strictEqual(e, null, e); };

// 1. 被守卫守住：无事；守卫下一夜不能守同一人
let st = dualWith(['guard', 'vil', 'wolf', 'vil', 'seer', 'drunk'], ['trouble', 'vil']);
act(D, st, 0, 's0'); act(D, st, 1, 's0'); D.endPhase(st);
assert.strictEqual(st.attack, 0);
D.endPhase(st);
assert.strictEqual(st.seats[0].idx, 0, '被守应无事');
D.endPhase(st); D.endPhase(st);
assert.strictEqual(st.phase.key, 'n1');
assert(NMC.doAct(D, st, 0, ['s0']), '不能连续两夜守同一人');

// 2. 狼不能刀自己；没被守的人失去一命
st = dualWith(['guard', 'vil', 'wolf', 'vil', 'seer', 'vil'], ['trouble', 'drunk']);
assert(NMC.doAct(D, st, 1, ['s1']), '狼不能选自己');
act(D, st, 1, 's2'); D.endPhase(st); D.endPhase(st);
assert.strictEqual(st.seats[2].idx, 1, '没被守的人失去一命');

// 3. 狼牌在备用位：第一夜无人被袭击；翻掉当前牌后狼接替
st = dualWith(['vil', 'wolf', 'guard', 'vil', 'seer', 'vil'], ['trouble', 'drunk']);
D.endPhase(st); assert.strictEqual(st.attack, null); D.endPhase(st); D.endPhase(st);
act(D, st, 1, 's0'); act(D, st, 2, 's0'); D.endPhase(st);
assert(!st.over && st.seats[0].cards[st.seats[0].idx] === 'wolf', '翻开村民后狼接替');

// 4. 翻开狼牌：好人胜，持狼牌者算负
st = dualWith(['wolf', 'vil', 'seer', 'vil', 'guard', 'vil'], ['trouble', 'drunk']);
D.endPhase(st); D.endPhase(st); D.endPhase(st);
act(D, st, 1, 's0'); act(D, st, 2, 's0'); D.endPhase(st);
assert(st.over && st.result.winnerLabel === '好人阵营胜');
assert(!st.result.winners.includes(0) && st.result.winners.includes(1));

// 5. 自己决定顺序
st = D.setup(['A', 'B', 'C']);
st.seats.forEach(p => { p.cards = ['vil', 'vil']; p.know = ['vil', 'vil']; }); st.seats[0].cards = ['vil', 'wolf']; st.seats[0].know = ['vil', 'wolf'];
act(D, st, 0, 'k1'); D.endPhase(st);
assert.deepStrictEqual(st.seats[0].cards, ['wolf', 'vil']);

// 6. 捣蛋鬼交换另外两人的当前牌，他们自己看到的不变；狼牌跟着换走，阵营也跟着变
st = dualWith(['trouble', 'vil', 'wolf', 'vil', 'seer', 'guard'], ['drunk', 'vil']);
act(D, st, 0, 'swap'); D.endPhase(st);
assert.strictEqual(st.seats[1].cards[0], 'seer'); assert.strictEqual(st.seats[2].cards[0], 'wolf');
assert.strictEqual(st.seats[1].know[0], 'wolf', '1号仍以为自己是狼');
D.endPhase(st); D.endPhase(st);
act(D, st, 0, 's2'); act(D, st, 1, 's2'); D.endPhase(st);
assert(st.over && st.result.winnerLabel === '好人阵营胜' && st.result.winners.includes(1), '被换走狼牌的1号算好人');

// 7. 酒鬼必须和底牌换，换来的牌自己看不到
st = dualWith(['drunk', 'vil', 'wolf', 'vil', 'seer', 'guard'], ['trouble', 'vil']);
assert(NMC.doAct(D, st, 0, ['none']), '酒鬼不能不换');
act(D, st, 0, 'd00'); D.endPhase(st);
assert.strictEqual(st.seats[0].cards[0], 'trouble'); assert.strictEqual(st.seats[0].know[0], '?'); assert.strictEqual(st.buried[0], 'drunk');

// 8. 一夜狼人：强盗抢狼后变狼，捣蛋鬼在强盗之后结算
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

// ---- 密信 ----
{
  require('../js/games/letter.js'); const L = NMC.games.letter;
  const mk = n => { const st = L.setup(Array.from({ length: n }, (_, i) => 'P' + i), {}); return st; };
  // 默认目标
  assert.strictEqual(mk(2).goal, 6); assert.strictEqual(mk(3).goal, 5); assert.strictEqual(mk(4).goal, 4);
  assert.strictEqual(mk(2).faceup.length, 3); assert.strictEqual(mk(3).faceup.length, 0);
  // 防呆锁：7 + 5 时打 5 被拒，并给出指定提示
  let st = mk(3); st.cur = 0; st.hands[0] = [7, 5]; NMC.newPhase(st, 'turn', { endEarly: 'all', lapSeats: [0] });
  assert.strictEqual(NMC.doAct(L, st, 0, ['p5-t1']), L.LOCK_MSG);
  assert.strictEqual(NMC.doAct(L, st, 0, ['p7']), null);
  // 空放：对手都受保护时，卫兵只能空放
  st = mk(3); st.cur = 0; st.hands[0] = [1, 3]; st.prot = [false, true, true]; NMC.newPhase(st, 'turn', { endEarly: 'all', lapSeats: [0] });
  const ids = L.view(st, 0).options.map(o => o.id);
  assert(ids.includes('p1-x') && ids.includes('p3-x') && !ids.some(x => /-t/.test(x)), '空放选项不对 ' + ids);
  assert.strictEqual(NMC.doAct(L, st, 0, ['p1-x']), null); assert.strictEqual(st.fx.kind, 'block');
  // 王子遇空牌堆：目标拿起底牌
  st = mk(3); st.cur = 0; st.deck = []; st.burn = 2; st.hands = [[5, 1], [3], [4]]; NMC.newPhase(st, 'turn', { endEarly: 'all', lapSeats: [0] });
  assert.strictEqual(NMC.doAct(L, st, 0, ['p5-t1']), null); assert.strictEqual(st.burn, null);
  // 牌堆空后结算：1号手里是底牌2，比大小
  assert(st.last && st.last.reveal[1] === 2, '王子没拿底牌');
  // 平局：同点、弃牌和相同 => 并列胜出
  st = mk(3); st.cur = 0; st.deck = [4]; st.hands = [[6, 4], [6], [2]]; st.disc = [[3], [7], [1]]; st.tokens = [0, 0, 0]; NMC.newPhase(st, 'turn', { endEarly: 'all', lapSeats: [0] });
  st.deck = []; // 打完这张牌就进入结算
  assert.strictEqual(NMC.doAct(L, st, 0, ['p4']), null);
  // 0号弃 3+4=7，1号弃 7；都拿 6 => 并列
  assert.deepStrictEqual(st.last.winners, [0, 1]); assert.deepStrictEqual(st.tokens, [1, 1, 0]);
  // 回合结束后房主可重置整场
  assert.strictEqual(NMC.doAct(L, st, 0, ['reset']), null); assert.deepStrictEqual(st.tokens, [0, 0, 0]); assert.strictEqual(st.round, 1);
  // 别人不能重置
  st.phase.key = 'roundend'; assert(NMC.doAct(L, st, 1, ['reset']));
  console.log('密信规则测试通过');
}
