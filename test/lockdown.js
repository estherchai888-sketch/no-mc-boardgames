// 禁闭逃杀定向测试：手工摆局面，检查移动、战斗、毒气、暗影、道具、交易是否符合规则书（及默认理解）
const NMC = require('../js/core.js');
require('../js/engine.js'); require('../js/games/lockdown_map.js'); require('../js/games/lockdown.js');
const assert = require('assert');
const G = NMC.games.lockdown, M = NMC.lockMap, R = NMC.rng;
const ok = (st, s, id) => { const e = NMC.doAct(G, st, s, [id]); assert.strictEqual(e, null, id + ' -> ' + e); };
const bad = (st, s, id) => assert(NMC.doAct(G, st, s, [id]), id + ' 应被拒绝');
const names = [...Array(9).keys()].map(i => 'P' + i);

// 开局：所有人分配基因+选出生房间。rooms[i] 是第 i 人的出生房间
function start(rooms, genes) {
  const st = G.setup(names);
  for (let s = 0; s < 9; s++) { const g = (genes && genes[s]) || [3, 4, 3]; ok(st, s, 'setup|' + g.join('|') + '|' + rooms[s]); }
  assert(NMC.shouldEnd(G, st)); G.endPhase(st);
  assert.strictEqual(st.phase.key, 'free');
  return st;
}
const spread = ['B101', 'B201', 'B301', 'B401', 'B502', 'B603', 'B306', 'B404', 'B107'];
function toAction(st) { G.endPhase(st); assert.strictEqual(st.phase.key, 'turn'); }
// 当前行动者按路线走并停下，然后按 after 做事，最后投票
function turn(st, path, after, vote) {
  const s = st.T.s;
  for (const r of path) { const m = G._t.moves(st).find(x => x.to === r); assert(m, nm(st, s) + ' 从 ' + st.T.path[st.T.path.length - 1] + ' 走不到 ' + r + '，可走：' + G._t.moves(st).map(x => x.to + x.via).join(',')); ok(st, s, 'mv|' + r + '|' + m.via); }
  ok(st, s, 'stop');
  (after || []).forEach(id => ok(st, s, id));
  if (st.T && st.T.s === s) ok(st, s, st.shadow[s] ? 'done' : 'vote|' + (vote || M.FLOORS.find(f => !st.poison.includes(f))));
}
const nm = (st, s) => (s + 1) + '号';
// 让所有人按给定路线走完一轮行动（路线按座位给），返回结算前状态
function allTurns(st, paths, afters, votes) {
  while (st.phase.key === 'turn') { const s = st.T.s; turn(st, paths[s], afters && afters[s], votes && votes[s]); }
}

// 1. 地图：同层相贴互通、楼梯、廊桥
assert(M.SIDE.B101.includes('B102') && !M.SIDE['101'].includes('102'), '同层相邻');
assert(M.LAD['201'].includes('102') && M.LAD.B602.includes('B701'), '楼梯');
assert(M.BRI.B105.includes('B106') && M.BRI.B305.includes('B306'), '廊桥');
assert(M.SIDE.B603.includes('B602') && M.SIDE.B603.includes('B604'), 'B6 两栋楼相通');
assert(!M.SIDE.B205.includes('B206'), '两栋楼不能直接走');
assert.strictEqual(M.ids.length, 42);

// 2. 每轮必须移动；步数不超过速度；激光室每进一次 -1
let st = start(['B104', 'B201', 'B301', 'B401', 'B502', 'B603', 'B306', 'B404', 'B107'], [[3, 2, 5]]);
toAction(st);
let s = st.T.s;
st.T.s = 0; st.queue = [0, 1, 2, 3, 4, 5, 6, 7, 8]; st.qi = 1; st.T.path = [st.pos[0]]; // 让0号先走
bad(st, 0, 'stop');
ok(st, 0, 'mv|102|ladder'); ok(st, 0, 'mv|B104|ladder');
assert.strictEqual(G._t.moves(st).length, 0, '速度2走完了');
bad(st, 0, 'stop'); // 回到起点不算移动
ok(st, 0, 'undo'); ok(st, 0, 'stop');
assert.strictEqual(st.hp[0], 9, '进了激光室一次 -1');
assert.strictEqual(st.pos[0], '102');
ok(st, 0, 'vote|B7');

// 3. 战斗：最高武力不扣血，其余扣差值；同房间3人以上乱斗；有枪打没枪
st = start(spread);
st.pos = ['B203', 'B203', 'B302', 'B302', 'B302', 'B603', 'B306', 'B404', 'B107'];
st.gene[0].atk = 6; st.gene[1].atk = 2; st.gene[2].atk = 3; st.gene[3].atk = 6; st.gene[4].atk = 4;
st.items[1] = ['pistol'];
toAction(st);
allTurns(st, { 0: ['B202'], 1: ['B202'], 2: ['B303'], 3: ['B303'], 4: ['B303'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] });
// 0号和1号都进了手术室：正好2人做手术，不打架
assert.strictEqual(st.phase.key, 'settle');
assert.strictEqual(st.report.surgery, true);
assert.strictEqual(st.hp[0], 10); assert.strictEqual(st.hp[1], 10);
// B303 乱斗：武力 3、6、4 -> 3号不扣，2号 -3，4号 -2
assert.strictEqual(st.hp[3], 10); assert.strictEqual(st.hp[2], 7); assert.strictEqual(st.hp[4], 8);
assert(st.report.fights.includes('B303'));

// 4. 有枪打没枪：没枪的人扣持枪者武力，持枪者不扣
st = start(spread);
st.gene[0].atk = 1; st.items[0] = ['pistol']; st.gene[1].atk = 8;
st.pos[0] = 'B102'; st.pos[1] = 'B103';
toAction(st);
allTurns(st, { 0: ['B103', 'B104'], 1: ['B104'], 2: ['B302'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] });
assert.strictEqual(st.hp[0], 10, '持枪者不扣血');
assert.strictEqual(st.hp[1], 7, '没枪的人扣持枪者武力（1+2=3）');

// 5. 毒气：票数最高的楼层；平票都中毒；202、防毒面具、解毒房间免疫；B501 要 B4 和 B5 都中毒
st = start(spread);
toAction(st);
allTurns(st, { 0: ['B102'], 1: ['B202'], 2: ['B302'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] }, null,
  { 0: 'B3', 1: 'B3', 2: 'B4', 3: 'B4', 4: 'B5', 5: 'B5', 6: '2F', 7: '1F', 8: 'B7' });
assert.deepStrictEqual(st.poison.sort(), ['B3', 'B4', 'B5'].sort());
assert.strictEqual(st.hp[2], 9, 'B302 在 B3 毒气层，第1轮 -1');
assert.strictEqual(st.hp[3], 9); assert.strictEqual(st.hp[4], 9);
assert.strictEqual(st.hp[6], 9, 'B307 也在 B3');
assert.strictEqual(st.hp[0], 10);
assert(G._t.roomPoisoned(st, 'B501'), 'B4、B5 都中毒，大仓库也中毒');
for (let i = 0; i < 9; i++) ok(st, i, 'use|');
G.endPhase(st);
assert.strictEqual(st.phase.key, 'free');
assert.strictEqual(st.round, 2);

// 6. 饥饿：第2轮起交1水1粮；少一样 -1，都没交 -2；餐厅免交
toAction(st);
st.items[0] = ['water', 'food']; st.items[1] = ['water']; st.items[2] = ['air3'];
allTurns(st, { 0: ['B101'], 1: ['B203', 'B204'], 2: ['B303'], 3: ['B401'], 4: ['B502'], 5: ['B603'], 6: ['B306'], 7: ['B404'], 8: ['B107'] }, null,
  { 0: '2F', 1: '2F', 2: '2F', 3: '2F', 4: '2F', 5: '2F', 6: '2F', 7: '2F', 8: '2F' });
const hp0 = st.hp.slice();
G.endPhase(st); // 默认：有就交
assert.strictEqual(st.hp[0], hp0[0], '交了水粮不扣');
assert.strictEqual(st.hp[1], hp0[1], '在餐厅免交');
assert.strictEqual(st.hp[2], hp0[2], '空投水粮抵两样');
assert.strictEqual(st.hp[8], hp0[8] - 2, '什么都没交 -2');
assert.deepStrictEqual(st.items[1], ['water'], '餐厅不消耗水');

// 7. 暗影：吸血、累计2点复活、从停尸间出发、道具进停尸间
st = start(spread);
st.hp[0] = 1; st.items[0] = ['knife', 'pill']; st.gene[1].atk = 9;
st.pos[0] = 'B102'; st.pos[1] = 'B103';
toAction(st);
allTurns(st, { 0: ['B103', 'B104'], 1: ['B104'], 2: ['B302'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] });
assert(st.shadow[0], '0号成为暗影');
assert.deepStrictEqual(st.items[0], []);
G.endPhase(st);
assert.strictEqual(st.pos[0], 'B701', '暗影下一轮从停尸间出发');
assert(st.stock.B701.includes('knife') && st.stock.B701.includes('pill'), '道具进停尸间');
// 暗影不用楼梯也能上下楼（B701 → B602 有楼梯，B602 → B503 是上下重叠）
toAction(st);
while (st.T.s !== 0) { const t = st.T.s; turn(st, [G._t.moves(st).find(m => m.via === 'walk' || m.via === 'ladder').to]); void t; }
const fl = G._t.moves(st).map(m => m.via);
assert(fl.includes('ladder'));
ok(st, 0, 'mv|B602|ladder');
assert(G._t.moves(st).some(m => m.to === 'B503' && m.via === 'float'), '暗影可以直接飘到楼上');

// 8. 暗影吸两个人 -> 复活，血量=吸到的血
st = start(spread);
st.shadow[0] = true; st.hp[0] = 0; st.pos[0] = 'B104';
st.pos[1] = 'B202'; st.pos[2] = 'B204'; st.gene[1].atk = 5; st.gene[2].atk = 5;
toAction(st);
allTurns(st, { 0: ['B203'], 1: ['B203'], 2: ['B203'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] });
assert.strictEqual(st.hp[1], 9); assert.strictEqual(st.hp[2], 9);
assert.strictEqual(st.drained[0], 2);
G.endPhase(st);
assert(!st.shadow[0], '吸满2点复活'); assert.strictEqual(st.hp[0], 2); assert.strictEqual(st.pos[0], 'B203');
assert.strictEqual(st.reviveImm[0], 2, '复活后第一轮免毒免饥饿');

// 9. 肾上腺素：锁血1点，下一轮速度10
st = start(spread);
st.items[0] = ['adren']; st.hp[0] = 3;
toAction(st);
allTurns(st, { 0: ['B102'], 1: ['B202'], 2: ['B302'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] });
ok(st, 0, 'use|0');
for (let i = 1; i < 9; i++) ok(st, i, 'use|');
G.endPhase(st);
assert.strictEqual(st.round, 2);
toAction(st);
st.items[0] = [];
while (st.T.s !== 0) turn(st, [G._t.moves(st).find(m => m.via === 'walk' || m.via === 'ladder').to]);
assert.strictEqual(G.view(st, 0).lx.turn.left, 10, '速度变成10');
st.hp[0] = 2;
ok(st, 0, 'mv|101|ladder'); ok(st, 0, 'mv|B102|ladder'); ok(st, 0, 'mv|B103|walk'); ok(st, 0, 'mv|B104|walk'); ok(st, 0, 'mv|102|ladder'); ok(st, 0, 'mv|B104|ladder'); ok(st, 0, 'mv|102|ladder'); ok(st, 0, 'stop');
assert.strictEqual(st.hp[0], 1, '激光两次也只扣到1');
assert(!st.shadow[0]);

// 10. 停机坪直升机、回收站滑道、传送室
st = start(['202', 'B104', 'B402', 'B401', 'B502', 'B603', 'B306', 'B404', 'B107'], [[1, 3, 6], [1, 3, 6], [1, 3, 6]]);
toAction(st);
st.queue = [0, 1, 2, 3, 4, 5, 6, 7, 8]; st.qi = 1; st.T = { s: 0, path: ['202'], via: [null], stage: 'move', used: {}, pend: null, heli: true };
assert(G._t.moves(st).some(m => m.to === 'B105' && m.via === 'heli'));
ok(st, 0, 'mv|B105|heli'); ok(st, 0, 'mv|B503|slide');
assert(!G._t.moves(st).some(m => m.via === 'heli'), '直升机只能坐一次');
ok(st, 0, 'stop'); ok(st, 0, 'vote|2F');
ok(st, 1, 'mv|B105|walk'); ok(st, 1, 'mv|B106|bridge'); ok(st, 1, 'mv|B107|walk'); ok(st, 1, 'stop'); ok(st, 1, 'vote|2F');
assert.strictEqual(st.pos[1], 'B107', '廊桥过楼');

// 11. 抽卡：随机抽、超负重要丢、垃圾场最多留2张非垃圾、金条挑一张
st = start(['B107', 'B502', 'B402', 'B401', 'B501', 'B603', 'B306', 'B404', 'B206'], [[3, 4, 3], [3, 4, 3], [1, 3, 6], [3, 4, 3], [3, 4, 3], [3, 4, 3], [3, 4, 3], [3, 4, 3], [3, 4, 3]]);
st.items[0] = ['gold'];
toAction(st);
st.queue = [0, 1, 2, 3, 4, 5, 6, 7, 8]; st.qi = 1; st.T = { s: 0, path: ['B107'], via: [null], stage: 'move', used: {}, pend: null };
ok(st, 0, 'mv|B106|walk'); ok(st, 0, 'mv|B107|walk');
bad(st, 0, 'stop'); // 绕一圈回原地不算移动
ok(st, 0, 'undo'); ok(st, 0, 'stop');
ok(st, 0, 'vote|2F');
// 1号：B502 → B503 垃圾场，把库存换成全是好东西，抽5张只能留2张
st.stock.B503 = ['rope', 'mask', 'rocket', 'bag', 'recycler'];
ok(st, 1, 'mv|B503|walk'); ok(st, 1, 'stop');
bad(st, 1, 'draw|5|1');
ok(st, 1, 'draw|5|0');
assert.strictEqual(st.T.pend.type, 'keep2');
bad(st, 1, 'keep|0,1,2');
ok(st, 1, 'keep|0,2');
assert.strictEqual(st.items[1].length, 2);
assert.strictEqual(st.stock.B503.length, 3, '没挑的卡回到房间');
ok(st, 1, 'vote|2F');
// 2号：负重6、到 B501 大仓库抽3张 + 用金条
st.items[2] = ['gold'];
ok(st, 2, 'mv|B401|walk'); ok(st, 2, 'mv|B501|walk'); ok(st, 2, 'stop');
st.stock.B501 = st.stock.B501.filter(x => x !== 'gold');
const before = st.stock.B501.length;
ok(st, 2, 'draw|3|1');
assert.strictEqual(st.T.pend.type, 'gold');
const pickK = st.T.pend.list[0];
ok(st, 2, 'gpick|' + pickK);
assert.strictEqual(st.items[2].length, 4);
assert(!st.items[2].includes('gold'), '金条用掉了');
assert.strictEqual(st.stock.B501.length, before - 4);
bad(st, 2, 'draw|1|0'); // 每次只能抽一次
ok(st, 2, 'vote|2F');

// 12. 交易：给卡换卡、交换顺位卡；对方没有要的卡就不能接受
st = start(spread);
st.items[0] = ['water', 'knife']; st.items[1] = ['food'];
const o0 = st.order[0], o1 = st.order[1];
ok(st, 0, 'offer|1|1|food*1|1');
bad(st, 2, 'acc|1');
ok(st, 1, 'acc|1');
assert.deepStrictEqual(st.items[0].sort(), ['food', 'water']);
assert.deepStrictEqual(st.items[1], ['knife']);
assert.strictEqual(st.order[0], o1); assert.strictEqual(st.order[1], o0);
ok(st, 0, 'offer|1||knife*1|0');
ok(st, 1, 'acc|2');
ok(st, 0, 'offer|1||pill*1|0');
bad(st, 1, 'acc|3');
ok(st, 1, 'dec|3');
// 超负重：自由阶段结束时随机丢到负重以内
st.items[0] = ['water', 'water', 'water', 'water', 'water'];
G.endPhase(st);
assert.strictEqual(st.items[0].length, 3);

// 13. 酒：骰1丢光道具
st = start(spread);
st.items[0] = ['wine', 'knife', 'gold'];
toAction(st);
allTurns(st, { 0: ['B102'], 1: ['B202'], 2: ['B302'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] });
const realInt = R.int; R.int = () => 0; // 骰子固定 1
ok(st, 0, 'use|0');
G.endPhase(st);
R.int = realInt;
assert.deepStrictEqual(st.items[0], [], '骰到1丢掉所有道具');

// 14. 6轮结束：金条换生命，按生命排名，同血比武力，暗影排在后面
st = start(spread);
st.round = 6;
st.hp = [5, 9, 9, 3, 3, 3, 3, 3, 3]; st.gene[1].atk = 5; st.gene[2].atk = 2; st.items[0] = ['gold', 'gold', 'gold', 'gold', 'gold', 'water', 'food']; st.gene[0].cap = 8;
st.shadow[8] = true; st.hp[8] = 0;
toAction(st);
allTurns(st, { 0: ['B102'], 1: ['B202'], 2: ['B302'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B106'] });
ok(st, 0, 'use|5,6'); for (let i = 1; i < 8; i++) ok(st, i, 'use|');
G.endPhase(st);
assert(st.over);
assert.strictEqual(st.hp[0], 10, '金条换生命');
assert.deepStrictEqual(st.result.winners, [0]);
assert(/第2名 2号/.test(st.result.lines[1]), '同血比武力');
assert(/👻/.test(st.result.lines[8]), '暗影排最后');

// 15. 只剩一人存活立即获胜
st = start(spread);
for (let i = 1; i < 9; i++) { st.shadow[i] = true; st.hp[i] = 0; }
st.shadow[8] = false; st.hp[8] = 1; st.pos[8] = 'B204'; st.gene[0].atk = 9; st.pos[0] = 'B202';
toAction(st);
allTurns(st, { 0: ['B203'], 1: ['B202'], 2: ['B302'], 3: ['B402'], 4: ['B503'], 5: ['B602'], 6: ['B307'], 7: ['B405'], 8: ['B203'] });
G.endPhase(st);
assert(st.over); assert.deepStrictEqual(st.result.winners, [0]);

// 16. 道具守恒：随机打很多局，卡的总数只因空投增加
function total(st) { let t = st.air.length + st.consumed.length + st.morguePend.length; for (const r in st.stock) t += st.stock[r].length; st.items.forEach(x => { t += x.length; }); if (st.T && st.T.pend && st.T.pend.type === 'keep2') t += st.T.pend.list.length; return t; }
for (let g = 0; g < 300; g++) {
  const st2 = G.setup(names);
  for (let i = 0; i < 9; i++) { const sp = 1 + R.int(9), at = R.int(11 - sp); ok(st2, i, 'setup|' + at + '|' + sp + '|' + (10 - sp - at) + '|' + R.pick(M.ids)); }
  G.endPhase(st2);
  const base = total(st2) - st2.air.length;
  let guard = 0;
  while (!st2.over && guard++ < 4000) {
    const k = st2.phase.key;
    if (k === 'free') {
      if (R.int(3) === 0) { const a = R.int(9), b = R.int(9); if (a !== b && st2.items[a].length) NMC.doAct(G, st2, a, ['offer|' + b + '|0||' + R.int(2)]); const o = st2.offers[0]; if (o) NMC.doAct(G, st2, o.to, ['acc|' + o.id]); }
      else G.endPhase(st2);
    } else if (k === 'turn') {
      const s2 = st2.T.s, v = G.view(st2, s2), opts = v.options.filter(o => o.id !== 'undo');
      if (!opts.length || R.int(30) === 0) { G.endPhase(st2); continue; }
      const stop = opts.find(o => o.id === 'stop');
      const pick = stop && R.int(3) === 0 ? stop : R.pick(opts);
      NMC.doAct(G, st2, s2, [pick.id]);
    } else if (k === 'settle') G.endPhase(st2);
    else G.endPhase(st2);
    const airAdded = st2.round;
    assert.strictEqual(total(st2), base + airAdded, '卡牌总数不守恒：' + total(st2) + ' vs ' + (base + airAdded) + ' 阶段 ' + k);
    st2.hp.forEach((h, i) => assert(h >= 0 && h <= 10, '生命越界 ' + h));
    st2.items.forEach((it, i) => { if (st2.shadow[i]) assert.strictEqual(it.length, 0, '暗影不能有道具'); });
  }
  assert(st2.over, '对局没结束');
}
console.log('禁闭逃杀定向测试全部通过');
