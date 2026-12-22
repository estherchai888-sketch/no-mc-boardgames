// 补位机器人测试：全机器人对局（带假时钟）必须能自己打完，自由阶段要有聊天，出手不能被引擎频繁拒绝；
// 再模拟真人在聊天里提问/要东西，检查机器人会回话、会照说的做。
const NMC = require('../js/core.js');
require('../js/engine.js'); require('../js/words.js');
for (const f of ['dual', 'wolf', 'onenight', 'bid', 'coup', 'forest', 'lockdown_map', 'lockdown', 'skull']) require('../js/games/' + f + '.js');
require('../js/bots.js'); require('../js/bots_games.js');
const assert = require('assert');
const B = NMC.bots;

function world(gameId, n, humans, script) {
  const g = NMC.games[gameId];
  const names = ['小北', '阿南', '西西', '东东', '老周', '小林', '阿杰', '米粒', '豆豆', '七七'].slice(0, n);
  const st = g.setup(names, {});
  const ps = B.assign(n);
  const minds = names.map((_, s) => (humans.includes(s) ? null : B.newMind(ps[s])));
  const W = { g, st, now: 0, pace: 500, ver: 0, chat: [], seq: 0, rejects: 0, acts: 0,
    mind: s => minds[s], warn: (s, e, ids) => { W.rejects++; if (process.env.V) console.log('拒绝', s, e, ids); },
    say: (s, text, to, meta) => { W.chat.push({ id: ++W.seq, s, to: to === undefined ? null : to, text, t: W.now, meta }); W.ver++; },
    act: (s, ids) => { const e = NMC.doAct(g, st, s, ids); if (!e) { W.acts++; W.ver++; if (!st.over && NMC.shouldEnd(g, st)) g.endPhase(st); } return e; } };
  let guard = 0, deadline = 0, lastPid = -1;
  while (!st.over) {
    W.now += 300; guard++;
    if (st.phaseId !== lastPid) { lastPid = st.phaseId; deadline = st.phase.seconds ? W.now + st.phase.seconds * 1000 : Infinity; }
    if (script) script(W, guard);
    // 真人座位：讨论阶段直接点结束，其余随机合法操作
    for (const h of humans) {
      const v = g.view(st, h);
      if (st.phase.endEarly === 'consensus' && g.activeSeats(st).includes(h) && !st.phase.early[h] && guard % 7 === 0) W.act(h, ['__early']);
      else if (v.canAct && !v.locked && (v.options || []).length && guard % 5 === 0) { const ok = v.options.filter(o => !o.disabled); if (ok.length) W.act(h, [NMC.rng.pick(ok).id]); }
    }
    if (B.step(W)) W.ver++;
    if (W.now >= deadline || NMC.shouldEnd(g, st)) { g.endPhase(st); W.ver++; }
    assert(guard < 400000, gameId + ' 卡住了：' + st.phase.key);
  }
  return W;
}

// 1) 全机器人打完禁闭逃杀、森林之战
for (let i = 0; i < 4; i++) {
  const W = world('lockdown', 9, []);
  assert(W.chat.length > 9, '禁闭逃杀里机器人应该聊天，实际 ' + W.chat.length);
  assert(W.rejects < W.acts * 0.05 + 5, '禁闭逃杀被拒太多：' + W.rejects + '/' + W.acts);
  if (i === 0) console.log('禁闭逃杀样例聊天：\n' + W.chat.slice(0, 14).map(m => '  ' + (m.s + 1) + '号' + (m.to !== null ? '→' + (m.to + 1) + '号' : '') + '：' + m.text).join('\n'));
  const trades = W.st.log.filter(x => /完成了一笔交易/.test(x)).length;
  console.log('禁闭逃杀 #' + i + '：聊天 ' + W.chat.length + ' 条，交易 ' + trades + ' 笔，操作 ' + W.acts + '，被拒 ' + W.rejects + '，结果 ' + W.st.result.winnerLabel);
}
for (let i = 0; i < 6; i++) {
  const W = world('forest', 9 + (i % 2), []);
  assert(W.chat.length > 5, '森林之战里机器人应该聊天');
  assert(W.rejects < W.acts * 0.05 + 5, '森林之战被拒太多：' + W.rejects + '/' + W.acts);
  if (i === 0) console.log('森林之战样例聊天：\n' + W.chat.slice(0, 12).map(m => '  ' + W.g.board(W.st)[m.s].name + '：' + m.text).join('\n'));
  console.log('森林之战 #' + i + '：聊天 ' + W.chat.length + ' 条，操作 ' + W.acts + '，被拒 ' + W.rejects + '，结果 ' + W.st.result.winnerLabel);
}
// 2) 其他游戏：机器人也能打完（讨论阶段会发言）
for (const [id, n] of [['wolf', 3], ['wolf', 8], ['onenight', 3], ['bid', 4], ['coup', 4], ['skull', 3]]) {
  const W = world(id, n, []);
  console.log(id + ' ' + n + '人：聊天 ' + W.chat.length + ' 条，结果 ' + W.st.result.winnerLabel);
}

// 3) 真人在禁闭逃杀自由阶段说话：被点名的机器人会回，私聊只回给私聊的人
{
  let asked = false, askedId = 0;
  const W = world('lockdown', 9, [0], (W, k) => {
    if (!asked && W.st.phase.key === 'free' && W.st.round === 1 && k > 5) {
      asked = true; askedId = W.seq + 1;
      W.chat.push({ id: ++W.seq, s: 0, to: 2, text: '3号你这轮去哪？我们结盟吧', t: W.now });
      W.chat.push({ id: ++W.seq, s: 0, to: null, text: '有没有人要换水？', t: W.now });
    }
  });
  const rep = W.chat.filter(m => m.id > askedId && m.s === 2 && m.to === 0);
  assert(rep.length >= 1, '3号应该私聊回复');
  console.log('私聊回复：' + rep.slice(0, 2).map(m => m.text).join(' / '));
}
// 3b) 选项发言：意图确定，被私聊的机器人一定回话
{
  let asked = 0;
  const W = world('forest', 9, [0], (W) => {
    if (!asked && W.st.phase.key === 'free') { asked = W.seq + 1; W.chat.push({ id: ++W.seq, s: 0, to: 4, text: '你是什么身份？', t: W.now, meta: B.cleanAct({ a: 'ident' }) }); W.chat.push({ id: ++W.seq, s: 0, to: 4, text: '给我2血吧。', t: W.now, meta: B.cleanAct({ a: 'blood', n: 2 }) }); }
  });
  const rep = W.chat.filter(m => m.id > asked && m.s === 4 && m.to === 0);
  assert(rep.length >= 2, '选项发言应得到两条私聊回复，实际 ' + rep.length);
  assert.strictEqual(B.cleanAct({ a: 'hack' }), null);
  console.log('选项发言回复：' + rep.map(m => m.text).join(' / '));
}
// 3c) 局内记忆：森林之战签了互不捕食又去吃机器人，下一轮自由阶段会被当众揭穿；之后不肯再跟他结盟
{
  let ok = 0;
  for (let i = 0; i < 6 && !ok; i++) {
    let said = false, hit = false, after = 0;
    const W = world('forest', 9, [0], (W) => {
      const st = W.st;
      if (!said && st.phase.key === 'free') { said = true; W.chat.push({ id: ++W.seq, s: 0, to: null, text: '大家都别吃我，我们互不捕食吧？', t: W.now, meta: B.cleanAct({ a: 'ally' }) }); }
      if (st.phase.key === 'turn' && st.pred.cur === 0 && !hit) {
        const v = W.g.view(st, 0); const pacted = v.options.find(o => /^t\d/.test(o.id) && W.mind(+o.id.slice(1)) && W.mind(+o.id.slice(1)).mem.pact && W.mind(+o.id.slice(1)).mem.pact[0]);
        if (pacted) { hit = +pacted.id.slice(1); W.act(0, [pacted.id]); }
      }
      if (hit !== false && !after && st.round === 2 && st.phase.key === 'free') { after = W.seq; }
      if (after && st.round === 2 && st.phase.key === 'free' && W.now % 9000 === 0 && !W._asked) { W._asked = 1; W.chat.push({ id: ++W.seq, s: 0, to: hit, text: '我们结盟吧？', t: W.now, meta: B.cleanAct({ a: 'ally' }) }); }
    });
    const call = W.chat.find(m => /签了互不捕食，结果吃我/.test(m.text));
    const refuse = W.chat.find(m => m.s === hit && m.to === 0 && /背叛|没法再信|免谈|滚|诚意/.test(m.text));
    if (call) { ok = 1; console.log('记忆：' + call.text + (refuse ? ' / ' + refuse.text : '')); }
  }
  assert(ok, '背约应该被揭穿');
}
// 3d) 禁闭逃杀：上一轮说去我在的房间却没来 → 被揭穿
{
  const g = NMC.games.lockdown;
  const st = g.setup(['我', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  for (let s = 0; s < 9; s++) NMC.doAct(g, st, s, ['setup|3|4|3|' + ['B101', 'B201', 'B301', 'B401', 'B502', 'B603', 'B306', 'B404', 'B107'][s]]);
  g.endPhase(st); // 第1轮自由阶段
  const mind = B.newMind('aggro');
  const W = { g, st, now: 0, pace: 500, chat: [], mind: s => (s === 1 ? mind : null), say() {}, act: () => null };
  st.round = 2; st.report = { round: 1, fights: [], lines: [] };
  mind.mem.claimHist = { 0: { 1: st.pos[1] } };
  const out = B.BR.lockdown.review({ W, st, g, s: 1, v: g.view(st, 1), M: mind, mem: mind.mem, P: B.PERSONAS.aggro, pk: 'aggro', brain: B.BR.lockdown, now: 0 });
  assert(out.length && /根本没见到你/.test(out[0].text), '应该揭穿说谎');
  assert.strictEqual(B.rel({ mem: mind.mem }, 0).lied, 1);
  console.log('记忆：' + out[0].text);
}
// 4) 森林之战：真人和合作派签协议，合作派之后不会捕食他
{
  let n = 0, bad = 0;
  for (let i = 0; i < 12; i++) {
    const ps = Array(9).fill('peace');
    let said = false;
    const g = NMC.games.forest;
    const W0 = { };
    const W = (function () {
      const orig = B.assign; B.assign = k => ps.slice(0, k);
      try {
        return world('forest', 9, [0], (W) => {
          if (!said && W.st.phase.key === 'free') { said = true; W.chat.push({ id: ++W.seq, s: 0, to: null, text: '大家都别吃我，我们和平共处', t: W.now }); }
          if (W.st.phase.key === 'turn' && W.st.pred.cur === 0) W.act(0, ['skip']); // 真人自己守约，从不捕食
        });
      } finally { B.assign = orig; }
    })();
    // 森林之战没有 1号 被捕食记录就算守约（合作派只有被逼“再问一次”扣血时才可能动手）
    const hits = W.st.log.filter(x => /发起捕食 →/.test(x) && x.split('→')[1].includes(W.st.names[0] + '(')).length;
    const struck = W.st.log.some(x => /发起捕食 →/.test(x) && x.startsWith(W.st.names[0] + '(')); // 真人先动手的局：合作派会还手，不算违约
    if (!struck) { n++; if (hits) bad++; }
    void g; void W0;
  }
  console.log('合作派守约：真人没先动手的 ' + n + ' 局里，' + (n - bad) + ' 局没有被合作派捕食');
  assert(bad <= 1, '合作派不该先背约');
}
console.log('bots ok');

// 5) 难度：一个“随手乱点”的座位对 8 个机器人，胜率应该明显低于平均（1/9）
{
  const RUNS = +process.env.RUNS || 30;
  for (const id of ['forest', 'lockdown']) {
    let win = 0;
    for (let i = 0; i < RUNS; i++) {
      const W = world(id, 9, [0]);
      if (W.st.result.winners.includes(0)) win++;
    }
    console.log(id + '：随机乱点的座位 ' + RUNS + ' 局赢了 ' + win + ' 局（平均水平约 ' + (RUNS / 9).toFixed(1) + ' 局）');
  }
}
