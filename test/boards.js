// 中国象棋、国际象棋、飞行棋：走法生成（标准 perft 数）、关键规则、严格回合、随机乱点、机器人对局
const NMC = require('../js/core.js');
require('../js/engine.js');
require('../js/games/chess.js'); require('../js/games/ludo.js');
require('../js/bots.js'); require('../js/bots_games.js');
const assert = require('assert');
const { XQ, CH } = NMC.boardAI;
const XG = NMC.games.xiangqi, CG = NMC.games.chess, LG = NMC.games.ludo;

// ---------- 1. 走法生成：和公认的 perft 数一致 ----------
function perft(A, pos, d) { if (!d) return 1; let n = 0; for (const m of A.legal(pos)) n += perft(A, A.make(pos, m), d - 1); return n; }
function fen(f) {
  const [b, side, cr, ep, hm] = f.split(' '); const bd = [];
  for (const ch of b.replace(/\//g, '')) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) bd.push(null); else bd.push((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase()); }
  return { bd, side: side === 'w' ? 0 : 1, cr: cr === '-' ? '' : cr, ep: ep === '-' ? -1 : 'abcdefgh'.indexOf(ep[0]) + (8 - +ep[1]) * 8, hm: +hm || 0 };
}
assert.deepStrictEqual([1, 2, 3].map(d => perft(CH, CH.init(), d)), [20, 400, 8902]);
assert.deepStrictEqual([1, 2, 3].map(d => perft(CH, fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0'), d)), [48, 2039, 97862], 'kiwipete');
assert.deepStrictEqual([1, 2, 3, 4].map(d => perft(CH, fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0'), d)), [14, 191, 2812, 43238], '吃过路兵局面');
assert.deepStrictEqual([1, 2, 3].map(d => perft(CH, fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0'), d)), [6, 264, 9467], '升变局面');
assert.deepStrictEqual([1, 2, 3].map(d => perft(XQ, XQ.init(), d)), [44, 1920, 79666], '象棋开局');
console.log('perft 通过');

// ---------- 2. 关键规则 ----------
const act = (g, st, s, id) => { const e = NMC.doAct(g, st, s, [id]); assert.strictEqual(e, null, id + ': ' + e); };
const actErr = (g, st, s, id) => NMC.doAct(g, st, s, [id]);
const sqC = n => 'abcdefgh'.indexOf(n[0]) + (8 - +n[1]) * 8; // 国际象棋格子名 -> 序号
function chessMoves(st, list) { for (const mv of list) { const [f, t, q] = mv.split('-'); act(CG, st, st.cur, 'p' + sqC(f)); act(CG, st, st.cur, 't' + sqC(t)); if (q) act(CG, st, st.cur, 'q' + q); } }

// 国际象棋：严格回合——不是你走时任何点击都被拒绝
let st = CG.setup(['甲', '乙']);
const w = st.cur, b = 1 - w;
assert(actErr(CG, st, b, 'p' + sqC('e7')), '没轮到时不能拿子');
assert(!CG.view(st, b).canAct && CG.view(st, w).canAct);
assert(actErr(CG, st, w, 'p' + sqC('e7')), '不能拿对方的子');
assert(actErr(CG, st, w, 't' + sqC('e4')), '没拿子不能走');
act(CG, st, w, 'p' + sqC('e2'));
assert(actErr(CG, st, w, 't' + sqC('e5')), '兵不能走三格');
act(CG, st, w, 't' + sqC('e4'));
assert.strictEqual(st.cur, b);
assert(actErr(CG, st, w, 'p' + sqC('d2')), '走完不能连走');
// 学者将杀
st = CG.setup(['甲', '乙']);
chessMoves(st, ['e2-e4', 'e7-e5', 'f1-c4', 'b8-c6', 'd1-h5', 'g8-f6', 'h5-f7']);
assert(st.over && st.result.winners[0] === st.first && /将死/.test(st.result.reason));
// 王车易位、吃过路兵、升变
st = CG.setup(['甲', '乙']);
chessMoves(st, ['e2-e4', 'a7-a6', 'g1-f3', 'a6-a5', 'f1-e2', 'a5-a4', 'e1-g1']);
assert.strictEqual(st.pos.bd[sqC('g1')], 'wK'); assert.strictEqual(st.pos.bd[sqC('f1')], 'wR');
chessMoves(st, ['b7-b5', 'e4-e5', 'd7-d5', 'e5-d6']);
assert.strictEqual(st.pos.bd[sqC('d5')], null, '吃过路兵要拿掉对方的兵');
chessMoves(st, ['a4-a3', 'd6-c7', 'a3-b2', 'c7-d8-N']);
assert.strictEqual(st.pos.bd[sqC('d8')], 'wN', '升变成马');
// 逼和
st = CG.setup(['甲', '乙']);
st.pos = fen('7k/8/6K1/8/8/8/8/5Q2 w - - 0'); st.cur = st.first;
act(CG, st, st.cur, 'p' + sqC('f1')); act(CG, st, st.cur, 't' + sqC('f7'));
assert(st.over && st.result.winners.length === 0 && /逼和/.test(st.result.reason), '逼和判和');
// 三次重复
st = CG.setup(['甲', '乙']);
chessMoves(st, ['g1-f3', 'g8-f6', 'f3-g1', 'f6-g8', 'g1-f3', 'g8-f6', 'f3-g1', 'f6-g8']);
assert(st.over && /重复三次/.test(st.result.reason));
console.log('国际象棋规则 通过');

// 中国象棋
const sqX = (x, y) => y * 9 + x;
st = XG.setup(['甲', '乙']);
const red = st.cur;
assert(actErr(XG, st, 1 - red, 'p' + sqX(1, 2)), '黑方不能先走');
// 炮二平五：红炮 (7,7) -> (4,7)
act(XG, st, red, 'p' + sqX(7, 7)); act(XG, st, red, 't' + sqX(4, 7));
assert(/炮二平五/.test(st.log[st.log.length - 1]), st.log[st.log.length - 1]);
// 马8进7：黑马 (7,0) -> (6,2)
act(XG, st, 1 - red, 'p' + sqX(7, 0)); act(XG, st, 1 - red, 't' + sqX(6, 2));
assert(/马8进7/.test(st.log[st.log.length - 1]), st.log[st.log.length - 1]);
// 炮不能隔两个子打、马蹩腿
assert(!XQ.legal(st.pos).some(m => m.f === sqX(4, 7) && m.t === sqX(4, 0)), '炮不能隔两个子吃');
st.pos.bd[sqX(1, 8)] = 'rP';
assert(!XQ.legal(st.pos).some(m => m.f === sqX(1, 9) && m.t === sqX(2, 7)), '蹩马腿');
// 将帅照面不能走
let pos = { bd: Array(90).fill(null), side: 0 };
pos.bd[sqX(4, 0)] = 'bK'; pos.bd[sqX(3, 9)] = 'rK'; pos.bd[sqX(0, 5)] = 'rR';
assert(!XQ.legal(pos).some(m => m.f === sqX(3, 9) && m.t === sqX(4, 9)), '帅不能和将照面');
// 困毙判负：黑方无子可走（未被将军）
st = XG.setup(['甲', '乙']);
st.pos = { bd: Array(90).fill(null), side: 0 };
st.pos.bd[sqX(3, 0)] = 'bK'; st.pos.bd[sqX(5, 9)] = 'rK'; st.pos.bd[sqX(4, 1)] = 'rP'; st.pos.bd[sqX(0, 5)] = 'rR';
st.cur = st.first; st.hist = [{ key: XQ.key(st.pos), chk: false, by: 1, cap: false }];
// 车到 (0,1)：黑将 (3,0) 只能去 (4,0)/(3,1)，(3,1) 被车和兵控、(4,0) 被兵控，又没被将军 -> 困毙
act(XG, st, st.cur, 'p' + sqX(0, 5)); act(XG, st, st.cur, 't' + sqX(0, 1));
assert(st.over && st.result.winners[0] === st.first, '困毙判红胜：' + (st.result && st.result.reason));
// 长将判负
st = XG.setup(['甲', '乙']);
st.pos = { bd: Array(90).fill(null), side: 0 };
st.pos.bd[sqX(4, 0)] = 'bK'; st.pos.bd[sqX(3, 9)] = 'rK'; st.pos.bd[sqX(0, 3)] = 'rR'; st.pos.bd[sqX(8, 5)] = 'bR'; st.pos.bd[sqX(0, 9)] = 'bP';
st.cur = st.first; st.hist = [{ key: XQ.key(st.pos), chk: false, by: 1, cap: false }];
const R0 = sqX(0, 3);
// 红车 (0,0) 将 -> 黑将 (4,1) 躲；车 (0,1) 将 -> 将 (4,0)；车 (0,0) 将 …… 循环
const seq = [[R0, sqX(0, 0)], [sqX(4, 0), sqX(4, 1)], [sqX(0, 0), sqX(0, 1)], [sqX(4, 1), sqX(4, 0)], [sqX(0, 1), sqX(0, 0)], [sqX(4, 0), sqX(4, 1)], [sqX(0, 0), sqX(0, 1)], [sqX(4, 1), sqX(4, 0)], [sqX(0, 1), sqX(0, 0)]];
for (const [f, t] of seq) { if (st.over) break; act(XG, st, st.cur, 'p' + f); act(XG, st, st.cur, 't' + t); }
assert(st.over && st.result.winners[0] === 1 - st.first && /长将/.test(st.result.reason), '长将判负：' + (st.result && st.result.reason));
console.log('中国象棋规则 通过');

// ---------- 3. 飞行棋 ----------
function ludo(n) { const s = LG.setup(['甲', '乙', '丙', '丁'].slice(0, n)); return s; }
st = ludo(2);
const p0 = st.cur;
assert(actErr(LG, st, 1 - p0, 'roll'), '没轮到不能掷骰');
// 没有6不能起飞
assert.strictEqual(LG.plan(st, p0, 0, 5), null);
assert.deepStrictEqual(LG.plan(st, p0, 0, 6).to, 0);
// 同色跳、飞
st.pl[p0] = [1, -1, -1, -1];
assert.strictEqual(LG.plan(st, p0, 0, 4).to, 9, '1+4=5 同色格，跳到9');
assert.strictEqual(LG.plan(st, p0, 0, 16).to, 33, '落在飞格17：飞到29，再跳到33');
st.pl[p0] = [12, -1, -1, -1];
assert.strictEqual(LG.plan(st, p0, 0, 1).to, 29, '13同色跳到17，再飞到29');
// 终点刚好 / 回退
st.pl[p0] = [55, -1, -1, -1];
assert.strictEqual(LG.plan(st, p0, 0, 2).to, 57); assert.strictEqual(LG.plan(st, p0, 0, 5).to, 54);
// 撞机：对手停在我要落的格子上
const o = 1 - p0, co = st.col[o], cp = st.col[p0];
st.pl[p0] = [2, -1, -1, -1];
// 找一个对手的步数，使它和我第 4 格（2+2，非同色格）在同一位置
const myAbs = LG.absOf(cp, 4);
const oppP = ((myAbs - 13 * co + 52) % 52) + 1;
st.pl[o] = [oppP, oppP, -1, -1];
const pl = LG.plan(st, p0, 0, 2);
assert.strictEqual(pl.hits.length, 2, '两架都撞回去');
st.step = 'move'; st.die = 2;
act(LG, st, p0, 'm0');
assert.deepStrictEqual(st.pl[o].slice(0, 2), [-1, -1]);
assert.strictEqual(st.cur, o, '不是6就换人');
// 掷到6再掷一次，同一个阶段不重复响铃
st = ludo(3);
const pid = st.phaseId, c3 = st.cur;
st.pl[c3] = [5, -1, -1, -1]; st.step = 'move'; st.die = 6;
act(LG, st, c3, 'm0');
assert(st.cur === c3 && st.step === 'roll' && st.phaseId === pid, '掷到6同一个人再掷');
console.log('飞行棋规则 通过');

// ---------- 4. 随机乱点：任何座位随便点，引擎都不崩，最后都能下完 ----------
function fuzz(g, n, games, cap) {
  for (let k = 0; k < games; k++) {
    const st = g.setup(['A', 'B', 'C', 'D'].slice(0, n));
    let steps = 0;
    while (!st.over) {
      assert(++steps < cap, g.id + ' 卡住了');
      const s = NMC.rng.int(n), r = NMC.rng.int(100);
      if (r < 3) { g.endPhase(st); continue; }
      if (r < 10) { assert.notStrictEqual(NMC.doAct(g, st, s, ['p' + NMC.rng.int(120)]), undefined); continue; }
      if (s !== st.cur) { assert(NMC.doAct(g, st, s, ['roll']) && NMC.doAct(g, st, s, ['m0']), '不是你的回合必须被拒绝'); continue; }
      const v = g.view(st, s);
      const opts = (v.options || []).filter(o => o.id !== 'resign' && o.id !== 'x');
      if (!opts.length) { g.endPhase(st); continue; }
      const e = NMC.doAct(g, st, s, [NMC.rng.pick(opts).id]);
      assert.strictEqual(e, null, g.id + ' 合法操作被拒：' + e);
    }
    assert(st.result && st.result.score.length === n);
  }
}
fuzz(LG, 2, 40, 20000); fuzz(LG, 3, 40, 20000); fuzz(LG, 4, 40, 20000);
fuzz(CG, 2, 6, 60000); fuzz(XG, 2, 6, 60000);
console.log('随机乱点 通过');

// ---------- 5. 机器人全自动对局 ----------
function botGame(id, n, maxMs) {
  const g = NMC.games[id];
  const st = g.setup(['小北', '阿南', '西西', '东东'].slice(0, n), {});
  const ps = NMC.bots.assign(n);
  const minds = ps.map(p => NMC.bots.newMind(p));
  const W = { g, st, now: 0, pace: 500, ver: 0, chat: [], rejects: 0, mind: s => minds[s], warn: (s, e, ids) => { W.rejects++; if (process.env.V) console.log('拒绝', s, e, ids, st.step); }, say: () => { W.ver++; },
    act: (s, ids) => { const e = NMC.doAct(g, st, s, ids); if (!e) { W.ver++; if (!st.over && NMC.shouldEnd(g, st)) g.endPhase(st); } return e; } };
  let guard = 0, slow = 0;
  while (!st.over && guard < 40000) {
    W.now += 300; guard++;
    const t = Date.now(); NMC.bots.step(W); slow = Math.max(slow, Date.now() - t);
    if (id !== 'ludo' && st.plies > 300) { g.endPhase(st); }
  }
  assert(st.over || id !== 'ludo', id + ' 机器人没下完');
  assert.strictEqual(W.rejects, 0, id + ' 机器人被拒绝了 ' + W.rejects + ' 次');
  if (maxMs) assert(slow < maxMs, id + ' 机器人想太久：' + slow + 'ms');
  return { over: st.over, label: st.result && st.result.winnerLabel, reason: st.result && st.result.reason, plies: st.plies, slow };
}
for (let i = 0; i < 4; i++) console.log('飞行棋机器人', botGame('ludo', 2 + (i % 3)));
console.log('象棋机器人', botGame('xiangqi', 2, 3000));
console.log('国际象棋机器人', botGame('chess', 2, 3000));
console.log('全部通过');
