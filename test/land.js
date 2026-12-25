// 星城大亨定向测试：收租、凑齐街区、盖楼、交易、还债、破产、强制换地、机器人整局和聊天谈交易。
// 运行：node test/land.js
const NMC = require('../js/core.js');
require('../js/engine.js');
require('../js/games/land.js');
require('../js/bots.js'); require('../js/bots_land.js');
const assert = require('assert');
const G = NMC.games.land, B = NMC.bots;
const act = (st, s, id) => NMC.doAct(G, st, s, [id]);
function fresh(n) {
  const st = G.setup(Array.from({ length: n }, (_, i) => 'P' + i), {});
  st.cur = 0; st.first = 0; st.step = 'roll';
  return st;
}
const totalMoney = st => st.cash.reduce((a, b) => a + b, 0);

// 1) 收租：空地、凑齐翻倍、盖楼
{
  const st = fresh(2);
  st.own[1] = 1;
  assert.strictEqual(G.rentOf(st, 1), SQrent(1));
  st.own[3] = 1; st.own[4] = 1;
  assert.strictEqual(G.rentOf(st, 1), SQrent(1) * 2, '凑齐街区租金翻倍');
  st.hs[1] = 2;
  assert.strictEqual(G.rentOf(st, 1), SQrent(1) * G.HMUL[2], '两栋楼');
  st.mort[1] = true; assert.strictEqual(G.rentOf(st, 1), 0, '抵押不收租');
  console.log('收租 ✓');
}
function SQrent(i) { return G.SQ[i].r0; }

// 2) 盖楼要凑齐街区、钱够；交易不能动有楼的街区
{
  const st = fresh(2);
  st.own[1] = 0; st.own[3] = 0;
  st.step = 'end';
  assert(act(st, 0, 'build|1'), '没凑齐不能盖');
  st.own[4] = 0;
  assert.strictEqual(act(st, 0, 'build|1'), null);
  assert.strictEqual(st.hs[1], 1);
  assert.strictEqual(st.cash[0], 1500 - G.SQ[1].h);
  assert(act(st, 0, 'offer|1|3|0|0||100|0'), '街区有楼不能交易');
  assert(act(st, 0, 'mort|3'), '街区有楼不能抵押');
  assert.strictEqual(act(st, 0, 'sell|1'), null);
  assert.strictEqual(st.hs[1], 0);
  console.log('盖楼 ✓');
}

// 3) 交易：任何人随时发起，对方接受后地契和现金转移；钱不够作废
{
  const st = fresh(3);
  st.own[6] = 1; st.own[7] = 2;
  const m0 = totalMoney(st);
  assert.strictEqual(act(st, 2, 'offer|1||300|0|6|0|0'), null, '不是自己回合也能发交易');
  const o = st.offers[0];
  assert.strictEqual(o.from, 2); assert.strictEqual(o.to, 1);
  assert(act(st, 0, 'acc|' + o.id), '第三人不能替别人接受');
  assert.strictEqual(act(st, 1, 'acc|' + o.id), null);
  assert.strictEqual(st.own[6], 2); assert.strictEqual(st.cash[2], 1200); assert.strictEqual(st.cash[1], 1800);
  assert.strictEqual(totalMoney(st), m0, '交易前后总钱数不变');
  assert(act(st, 1, 'offer|2||99999|0||0|0'), '钱不够不能发');
  assert(act(st, 1, 'offer|1||0|0||0|0'), '不能和自己交易');
  assert(act(st, 1, 'offer|2||0|0||0|0'), '空交易');
  // 发出后对方钱变少了：接受时作废
  assert.strictEqual(act(st, 1, 'offer|2|||0|7|500|0'), null);
  const o2 = st.offers.find(x => x.from === 1);
  st.cash[2] = 100;
  assert(act(st, 2, 'acc|' + o2.id), '钱不够时成交失败');
  assert(!st.offers.some(x => x.id === o2.id), '作废的交易被移除');
  // 免租券
  st.tickets[1] = 1;
  assert.strictEqual(act(st, 1, 'offer|0||0|1||50|0'), null);
  const o3 = st.offers.find(x => x.from === 1 && x.to === 0);
  assert.strictEqual(act(st, 0, 'acc|' + o3.id), null);
  assert.strictEqual(st.tickets[0], 1); assert.strictEqual(st.tickets[1], 0);
  console.log('交易 ✓');
}

// 4) 欠债：现金为负进入还债，不能结束回合；抵押凑回来后继续；破产地产归债主
{
  const st = fresh(2);
  st.own[25] = 1; st.hs[25] = 0; st.own[26] = 1; st.own[27] = 1; st.hs[27] = 3;
  st.cash[0] = 100; st.own[6] = 0;
  const rent = G.rentOf(st, 27);
  assert(rent >= 800, '3栋楼的云顶酒店租金很高：' + rent);
  st.pos[0] = 27; st.step = 'end';
  // 模拟停在云顶酒店交租后现金变负（骰子随机，这里直接设置结算后的状态）
  st.cash[0] -= rent; st.cash[1] += rent; st.step = 'debt'; st.after = 'end'; st.debtTo = 1;
  assert(act(st, 0, 'end'), '欠债不能结束回合');
  assert.strictEqual(act(st, 0, 'mort|6'), null);
  assert(st.cash[0] < 0 && st.step === 'debt');
  const c1 = st.cash[1];
  assert.strictEqual(act(st, 0, 'bankrupt'), null);
  assert(st.out[0], '破产');
  assert.strictEqual(st.own[6], 1, '地产归债主');
  assert(st.cash[1] < c1, '债主只拿到对方付得起的部分');
  assert(st.over, '只剩一人，对局结束');
  assert.deepStrictEqual(st.result.winners, [1]);
  console.log('还债与破产 ✓');
}

// 5) 机会卡：强制换地两步、举报
{
  const st = fresh(3);
  st.own[1] = 0; st.own[6] = 1;
  st.step = 'pick'; st.card = 'swap'; st.swapA = null;
  const v = G.view(st, 0);
  assert(v.options.every(o => o.id.startsWith('m|')));
  assert.strictEqual(act(st, 0, 'm|1'), null);
  const v2 = G.view(st, 0);
  assert(v2.options.some(o => o.id === 'o|6'));
  assert.strictEqual(act(st, 0, 'o|6'), null);
  assert.strictEqual(st.own[1], 1); assert.strictEqual(st.own[6], 0); assert.strictEqual(st.step, 'end');
  st.step = 'pick'; st.card = 'report';
  assert(act(st, 0, 't|0'), '不能举报自己');
  assert.strictEqual(act(st, 0, 't|2'), null);
  assert.strictEqual(st.cash[2], 1400);
  console.log('机会卡 ✓');
}

// 6) 超时：网页替他走完，永远能推进
{
  for (let k = 0; k < 200; k++) {
    const st = G.setup(['a', 'b', 'c', 'd'], {});
    let guard = 0;
    while (!st.over && guard++ < 2000) G.endPhase(st);
    assert(st.over, '只靠超时也能打完');
  }
  console.log('超时推进 ✓');
}

// 7) 机器人整局 + 聊天 + 交易
function world(n, humans, script) {
  const names = ['小北', '阿南', '西西', '东东', '老周', '小林'].slice(0, n);
  const st = G.setup(names, {});
  const ps = B.assign(n);
  const minds = names.map((_, s) => (humans.includes(s) ? null : B.newMind(ps[s])));
  const W = { g: G, st, now: 0, pace: 500, ver: 0, chat: [], seq: 0, rejects: 0, acts: 0,
    mind: s => minds[s], warn: (s, e, ids) => { W.rejects++; if (process.env.V) console.log('拒绝', s, e, ids); },
    say: (s, text, to, meta) => { W.chat.push({ id: ++W.seq, s, to: to === undefined ? null : to, text, t: W.now, meta }); W.ver++; },
    act: (s, ids) => { const e = NMC.doAct(G, st, s, ids); if (!e) { W.acts++; W.ver++; } return e; } };
  let guard = 0, deadline = 0, lastPid = -1;
  while (!st.over) {
    W.now += 300; guard++;
    if (st.phaseId !== lastPid) { lastPid = st.phaseId; deadline = W.now + st.phase.seconds * 1000; }
    if (script && script(W, guard)) break;
    for (const hm of humans) { const v = G.view(st, hm); if (v.myTurn && guard % 4 === 0) { const ok = v.options.filter(o => !o.disabled && !/^(mort|sell|redeem)/.test(o.id)); if (ok.length) W.act(hm, [ok[0].id]); } }
    if (B.step(W)) W.ver++;
    if (W.now >= deadline) { G.endPhase(st); W.ver++; }
    assert(guard < 300000, '卡住了：' + st.step);
  }
  return W;
}
let trades = 0, chats = 0;
for (const n of [2, 3, 4, 5, 6]) for (let i = 0; i < 4; i++) {
  const W = world(n, []);
  assert.strictEqual(W.rejects, 0, '机器人操作被拒');
  trades += W.st.log.filter(x => /成交/.test(x)).length; chats += W.chat.length;
}
assert(trades > 20, '机器人之间应该有交易：' + trades);
assert(chats > 100, '机器人应该聊天：' + chats);
console.log('机器人整局 20 局 ✓ 交易 ' + trades + ' 笔，聊天 ' + chats + ' 条');

// 8) 真人用选项私聊机器人：想买它的地 → 机器人回话，并发出一笔真的交易（或报价）
{
  let ok = 0, tries = 0;
  for (let k = 0; k < 30; k++) {
    let asked = null;
    const W = world(3, [0], (W, g) => {
      const st = W.st;
      if (asked === null && st.round >= 2) {
        const lot = G.LOTS.find(i => st.own[i] === 1 && G.tradable(st, i));
        if (lot === undefined) return false;
        asked = { lot, at: W.now };
        W.chat.push({ id: ++W.seq, s: 0, to: 1, text: '我出¥' + G.SQ[lot].p * 2 + '买你的地', t: W.now, meta: { a: 'trade', want: String(lot), n: G.SQ[lot].p * 2 / 10 } });
        return false;
      }
      if (asked && W.now - asked.at > 8000) return true;
      return false;
    });
    if (!asked) continue;
    tries++;
    const rep = W.chat.find(m => m.s === 1 && m.to === 0);
    assert(rep, '机器人应该私聊回话');
    if (W.st.offers.some(o => o.from === 1 && o.to === 0 && o.gl.includes(asked.lot))) ok++;
  }
  assert(tries > 5 && ok > tries / 3, '机器人应该把地报价卖给真人：' + ok + '/' + tries);
  console.log('真人选项谈交易 ✓ ' + ok + '/' + tries + ' 次机器人发来了交易');
}
// 9) 机器人不做会被拒的操作：最后几轮在拘留所、钱不够保释就蹲着；欠钱时不去接 / 发不起的交易
{
  const mk = () => { const st = fresh(3); const M = B.newMind('aggro'); return { st, M }; };
  const ctxOf = (st, M, s) => ({ W: { mind: x => (x === s ? M : null), now: 0, pace: 500 }, st, g: G, s, v: G.view(st, s), M, mem: M.mem, P: {}, pk: 'aggro', brain: B.BR.land, now: 0 });
  const LA = B.BR.land;
  const { st, M } = mk();
  st.step = 'jail'; st.round = st.maxRound; st.cash[0] = 30;
  let C = ctxOf(st, M, 0);
  assert.deepStrictEqual(LA.act(C), ['wait'], '钱不够保释应该蹲着');
  st.cash[0] = 60; C = ctxOf(st, M, 0);
  assert.deepStrictEqual(LA.act(C), ['bail'], '最后一轮钱够应该保释');
  st.cash[0] = 30; C = ctxOf(st, M, 0);
  assert(!LA.legal(C, ['bail']), '保险应该拦下钱不够的保释');
  assert.deepStrictEqual(LA.fallback(C), ['wait']);
  // 发不起的交易、已经失效的交易都拦下
  assert(!LA.legal(C, ['offer|1||100|0||0|0']), '现金不够不能发交易');
  st.offers.push({ id: 99, from: 1, to: 0, gl: [], gc: 0, gt: 0, wl: [], wc: 100, wt: 0, round: 1 });
  assert(!LA.legal(C, ['acc|99']), '付不起的交易不能接');
  assert(LA.legal(C, ['dec|99']), '可以拒绝');
  console.log('机器人合法性保险 ✓');
}
console.log('星城大亨全部通过');
