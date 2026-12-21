// 围棋规则 + 双人棋类严格轮流的定向测试
const NMC = require('../js/core.js');
require('../js/engine.js');
require('../js/games/duel.js'); require('../js/games/go.js');
require('../js/bots.js'); require('../js/bots_games.js');
const assert = require('assert');
const G = NMC.games.go, { tryMove, score, chain } = G.rules;

// 用字符画摆棋盘：. 空 X 黑 O 白
const parse = rows => rows.join('').split('').map(c => (c === 'X' ? 1 : c === 'O' ? 2 : 0));

// 1) 提子：白子四面被围，黑下最后一口气提掉
let bd = parse(['.X...', 'XO...', '.X...', '.....', '.....']);
let r = tryMove(bd, 5, 7, 1); // (2,1)
assert(!r.err); assert.deepStrictEqual(r.caps, [6]); assert.strictEqual(r.bd[6], 0);

// 2) 禁着点：自己没气又吃不到
bd = parse(['.O...', 'O....', '.....', '.....', '.....']);
assert(/禁着点/.test(tryMove(bd, 5, 0, 1).err));
// 但能吃子时不算自杀
bd = parse(['.OX..', 'OX...', 'X....', '.....', '.....']);
r = tryMove(bd, 5, 0, 1); assert(!r.err, r.err); assert.strictEqual(r.caps.length, 2);

// 3) 打劫：提一子后对方不能马上提回
let st = G.setup(['A', 'B'], { size: 9 });
const N = 9, at = (x, y) => y * N + x;
const B = st.black, W = 1 - B;
const play = (s, i) => { const e = NMC.doAct(G, st, s, ['m' + i]); assert.strictEqual(e, null, e); };
// 摆一个劫：黑 (1,0)(0,1)(2,1)(1,2)... 白 (2,0)(3,1)(2,2)(1,1)
play(B, at(1, 0)); play(W, at(2, 0));
play(B, at(0, 1)); play(W, at(3, 1));
play(B, at(1, 2)); play(W, at(2, 2));
play(B, at(8, 8)); play(W, at(1, 1));
play(B, at(2, 1)); // 黑提白 (1,1)
assert.strictEqual(st.bd[at(1, 1)], 0); assert.strictEqual(st.caps[B], 1);
const e = NMC.doAct(G, st, W, ['m' + at(1, 1)]);
assert(e, '打劫应当不能马上提回');
play(W, at(7, 7)); play(B, at(6, 6)); // 找劫材后
play(W, at(1, 1)); assert.strictEqual(st.bd[at(2, 1)], 0, '隔一手后可以提回');

// 4) 严格轮流：不是你的回合，落子/停一手/认输全被拒
for (const id of ['gomoku', 'reversi', 'go']) {
  const g = NMC.games[id], s2 = g.setup(['A', 'B'], { size: 9 });
  const other = 1 - s2.cur;
  const v = g.view(s2, other);
  assert(!v.canAct && !(v.options || []).length, id + ' 非回合方不该有可点选项');
  assert(v.waitMsg, id + ' 非回合方点棋盘要有提示');
  const leg = g.view(s2, s2.cur).options.find(o => /^m/.test(o.id));
  assert(NMC.doAct(g, s2, other, [leg.id]), id + ' 非回合方落子必须被拒');
  if (id === 'go') { assert(NMC.doAct(g, s2, other, ['pass'])); assert(NMC.doAct(g, s2, other, ['resign'])); }
  assert(g.activeSeats(s2).length === 1 && g.activeSeats(s2)[0] === s2.cur);
  assert.strictEqual(NMC.doAct(g, s2, s2.cur, [leg.id]), null);
  assert(NMC.doAct(g, s2, 1 - s2.cur, [leg.id]), id + ' 刚下完的人不能连下');
}

// 5) 数子：黑占左边、白占右边，各自围空
bd = parse(['..XO.', '..XO.', '..XO.', '..XO.', '..XO.']);
let sc = score(bd, 5, []); assert.strictEqual(sc.b, 15); assert.strictEqual(sc.w, 10);
// 死子去掉后算对方的地
bd = parse(['.OXO.', '..XO.', '..XO.', '..XO.', '..XO.']);
sc = score(bd, 5, [1]); assert.strictEqual(sc.b, 15);

// 6) 两次停一手 → 点目 → 双方同意 → 结束
st = G.setup(['A', 'B'], { size: 9 });
NMC.doAct(G, st, st.cur, ['m' + at(4, 4)]);
assert.strictEqual(NMC.doAct(G, st, st.cur, ['pass']), null);
assert.strictEqual(NMC.doAct(G, st, st.cur, ['pass']), null);
assert.strictEqual(st.phase.key, 'score');
assert.strictEqual(NMC.doAct(G, st, 0, ['agree']), null);
assert(NMC.doAct(G, st, 0, ['agree']), '同意后锁定');
// 对方改死子标记 → 已同意的人要重新同意
assert.strictEqual(NMC.doAct(G, st, 1, ['d' + at(4, 4)]), null);
assert.deepStrictEqual(st.agree, [false, false]);
NMC.doAct(G, st, 1, ['d' + at(4, 4)]);
NMC.doAct(G, st, 0, ['agree']); NMC.doAct(G, st, 1, ['agree']);
assert(st.over && st.result.winners.length === 1);
assert.strictEqual(st.result.winners[0], st.black, '9路只有黑一子，黑81子胜');

// 7) 选棋盘：只有房主能选
st = G.setup(['A', 'B'], {});
assert.strictEqual(st.phase.key, 'size');
assert(NMC.doAct(G, st, 1, ['z13']));
assert.strictEqual(NMC.doAct(G, st, 0, ['z13']), null); assert.strictEqual(st.N, 13);

// 8) 两个机器人自己下完 9 路和 13 路，过程中从不被引擎拒绝
for (const size of [9, 9, 13]) {
  st = G.setup(['A', 'B'], { size });
  let k = 0;
  while (!st.over) {
    const s = G.activeSeats(st)[0];
    const id = st.phase.key === 'score' ? 'agree' : G.botMove(st, s);
    const err = NMC.doAct(G, st, s, [id]); assert.strictEqual(err, null, err + ' ' + id);
    assert(++k < size * size * 4, '机器人对局没结束');
  }
  console.log(size + '路 机器人对局', st.moves, '手', st.result.reason);
}
console.log('围棋与轮流测试全部通过');
