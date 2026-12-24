// 团建画画游戏测试：全机器人对局、随机乱点、关键规则、画的校验。node test/draw.js [局数]
const NMC = require('../js/core.js');
require('../js/engine.js'); require('../js/doodles.js'); require('../js/words_draw.js'); require('../js/games/draw.js');
require('../js/bots.js'); require('../js/bots_draw.js');
const assert = require('assert');
const R = NMC.rng, B = NMC.bots, Ink = NMC.Ink, N = +process.argv[2] || 40;
const nm = n => Array.from({ length: n }, (_, i) => '玩家' + 'ABCDEFGHIJ'[i]);
const line = () => Ink.enc(R.int(1000), R.int(1000)) + Ink.enc(R.int(1000), R.int(1000));
const ink = () => JSON.stringify([[0, 0, line()]]);

// ---------- 画的校验 ----------
assert.deepStrictEqual(Ink.dec(Ink.enc(0, 1000) + Ink.enc(517, 64)), [[0, 1000], [517, 64]]);
assert.strictEqual(Ink.clean('[[0,0,"abc"]]'), null);
assert.strictEqual(Ink.clean('[[99,0,"0000"]]'), null);
assert.strictEqual(Ink.clean('[[0,0,"<b>x"]]'), null);
assert.strictEqual(Ink.clean('{bad'), null);
assert.strictEqual(Ink.clean(JSON.stringify([[0, 0, '0000'.repeat(6001)]])), null, '太大的画要拒绝');
{ const k = []; assert(Ink.apply(k, ['b', 1, 1, '0000'])); assert(Ink.apply(k, ['a', '1111'])); assert.strictEqual(k[0][2], '00001111'); assert(Ink.apply(k, ['u'])); assert.strictEqual(k.length, 0); assert.strictEqual(Ink.apply(k, ['a', '1111']), null); }
// ---------- 猜词比对 ----------
const W = w => NMC.DRAWWORDS.find(x => x.w === w);
for (const [g, w, ok] of [['大象', '大象', 1], ['一只大象！', '大象', 1], ['小猫', '猫', 1], ['鸭', '鸭子', 1], ['雪糕', '冰淇淋', 1], ['ufo', '飞碟', 1], ['是仙人掌', '仙人掌', 1], ['象', '大象', 0], ['山羊', '山', 0], ['', '猫', 0], ['一', '一箭双雕', 0]]) assert.strictEqual(NMC.sameWord(g, W(w)), !!ok, g + ' / ' + w);
assert.strictEqual(new Set(NMC.DRAWWORDS.map(x => x.w)).size, NMC.DRAWWORDS.length, '词库有重复');
NMC.HARDCHARS.forEach(q => { assert(q.q.includes('□') && q.full.includes(q.ch) && q.py && q.bad !== q.ch, q.full); });

{ const D = require('../vendor/hanzi/chars.json'); NMC.HARDCHARS.forEach(q => assert(D[q.ch], q.ch + ' 缺笔顺数据')); }

// ---------- 你画我猜：别人看不到答案、计分、提示 ----------
{
  const g = NMC.games.drawguess, st = g.setup(nm(4), {}), d = st.drawer, o = [0, 1, 2, 3].filter(s => s !== d);
  assert(!g.view(st, o[0]).lx.opts); assert(NMC.doAct(g, st, o[0], ['w', '0']));
  assert.strictEqual(NMC.doAct(g, st, d, ['w', '0']), null);
  const w = st.word.w;
  const leak = s => JSON.stringify([g.view(st, s), g.board(st), st.log]);
  o.forEach(s => assert(!leak(s).includes(w), '猜的人能看到答案'));
  assert(g.view(st, d).lx.word === w);
  assert(g.ink(st, d, ['b', 0, 0, line()])); assert.strictEqual(g.ink(st, o[0], ['b', 0, 0, line()]), null, '别人不能画');
  assert(NMC.doAct(g, st, d, ['g', w]), '画家不能猜');
  NMC.doAct(g, st, o[1], ['g', '不对的词']); assert.strictEqual(st.got.length, 0);
  assert.strictEqual(NMC.doAct(g, st, o[0], ['g', w]), null); assert(NMC.doAct(g, st, o[0], ['g', w]), '猜中了不能再猜');
  assert(!leak(o[1]).includes(w), '别人猜中的内容不能泄露答案');
  g.endPhase(st); assert.strictEqual(st.phase.key, 'draw2'); assert(!NMC.shouldEnd(g, st));
  NMC.doAct(g, st, o[1], ['g', w]); NMC.doAct(g, st, o[2], ['g', w]); assert(NMC.shouldEnd(g, st)); g.endPhase(st);
  assert.deepStrictEqual([st.score[o[0]], st.score[o[1]], st.score[o[2]], st.score[d]], [5, 3, 2, 6]);
}
// ---------- 提笔忘字：判定 ----------
{
  const g = NMC.games.forget, st = g.setup(nm(4), {});
  // 开局先试声音：都确认了才开始；有人没确认，到时间也照样开始
  assert.strictEqual(st.phase.key, 'ear'); assert(NMC.doAct(g, st, 0, ['no'])); assert(!g.view(st, 0).lx.q);
  [0, 1, 2].forEach(s => assert.strictEqual(NMC.doAct(g, st, s, ['ok']), null)); assert(!NMC.shouldEnd(g, st));
  assert.strictEqual(NMC.doAct(g, st, 3, ['ok']), null); assert(NMC.shouldEnd(g, st)); g.endPhase(st); assert.strictEqual(st.phase.key, 'write');
  const L = st.q.l;
  { // 听写时：除了给语音用的 say，画面数据里没有字、没有拼音，聊天关闭
    const v = g.view(st, 0), sayT = v.lx.q.say; assert(sayT.includes(st.q.full) && v.lx.nochat && g.noChat(st)); delete v.lx.q.say;
    const all = JSON.stringify([v, g.board(st), st.log]); assert(!all.includes(st.q.ch) && !all.includes(st.q.py) && !all.includes(st.q.full), '听写时泄露了答案');
  }
  NMC.doAct(g, st, 0, ['ink', ink()]); NMC.doAct(g, st, 1, ['ink', ink()]); NMC.doAct(g, st, 2, ['c', st.q.ch]);
  g.ink(st, 3, ['d', st.phaseId, JSON.parse(ink())]); g.endPhase(st); // 3号没交，用草稿
  assert.strictEqual(st.phase.key, 'grade'); assert(st.works[3].ink); assert(!NMC.shouldEnd(g, st)); assert(NMC.doAct(g, st, 0, ['j', '1']), '判字中不能操作');
  const fork = f => f(JSON.parse(JSON.stringify(st)));
  // 自动判字 + 申诉
  fork(t => {
    g.jobDone(t, { 0: { ok: true, saw: 'x' }, 1: { ok: false, saw: '涕' }, 3: { ok: false, saw: '涕' } });
    assert.strictEqual(t.phase.key, 'show'); assert.deepStrictEqual([t.bad, t.score], [[false, true, false, true], [L, 0, L, 0]]);
    assert(NMC.doAct(g, t, 0, ['ask']), '写对的不用申诉'); assert.strictEqual(NMC.doAct(g, t, 1, ['ask']), null); assert(NMC.doAct(g, t, 1, ['ask']));
    [0, 1, 2, 3].forEach(s => NMC.doAct(g, t, s, ['__early'])); assert(NMC.shouldEnd(g, t)); g.endPhase(t);
    assert.strictEqual(t.phase.key, 'judge'); assert(NMC.doAct(g, t, 0, ['j', '3']), '只评申诉的字'); assert(NMC.doAct(g, t, 1, ['j', '']), '不能评自己');
    const at = JSON.stringify(t);
    NMC.doAct(g, t, 0, ['j', '']); NMC.doAct(g, t, 2, ['ab']); NMC.doAct(g, t, 3, ['j', '']); assert(NMC.shouldEnd(g, t)); g.endPhase(t);
    assert.deepStrictEqual([t.phase.key, t.bad, t.score], ['show', [false, false, false, true], [L, L, L, 0]]); assert(NMC.doAct(g, t, 3, ['ask']), '只能申诉一轮');
    g.endPhase(t); assert.deepStrictEqual([t.phase.key, t.round], ['write', 1]);
    const u = JSON.parse(at); NMC.doAct(g, u, 0, ['j', '1']); NMC.doAct(g, u, 3, ['j', '']); g.endPhase(u); assert.deepStrictEqual(u.score, [L, 0, L, 0]);
  });
  // 判字用不了（超时或出错）：改成大家挑错
  g.endPhase(st); assert.strictEqual(st.phase.key, 'judge');
  assert(NMC.doAct(g, st, 0, ['j', '2']), '机器人的字不用人评'); assert(NMC.doAct(g, st, 0, ['j', '9']));
  NMC.doAct(g, st, 0, ['j', '1']); NMC.doAct(g, st, 1, ['j', '']); NMC.doAct(g, st, 2, ['ab']); NMC.doAct(g, st, 3, ['j', '1,3']);
  assert(NMC.shouldEnd(g, st)); g.endPhase(st);
  assert.deepStrictEqual(st.bad, [false, true, false, true]); assert.deepStrictEqual(st.score, [L, 0, L, 0]);
}
// ---------- 传画接龙：每人在每本画册里最多出现一次，词和猜交替，最后一棒是猜 ----------
for (let n = 3; n <= 8; n++) {
  const g = NMC.games.relay, st = g.setup(nm(n), {});
  st.books.forEach((_, s) => NMC.doAct(g, st, s, ['c', '词' + s])); g.endPhase(st);
  while (st.phase.key !== 'album') { const k = st.phase.key; for (let s = 0; s < n; s++) { const v = g.view(st, s).lx; assert.strictEqual(NMC.doAct(g, st, s, k === 'draw' ? ['ink', ink()] : ['g', s === 1 ? '词乱' : '词' + st.books.findIndex(b => b.pages[b.pages.length - 1].v === v.ink)]), null); } assert(NMC.shouldEnd(g, st)); g.endPhase(st); }
  st.books.forEach((b, i) => {
    assert.strictEqual(b.pages[b.pages.length - 1].t, 'guess');
    b.pages.forEach((p, k) => assert.strictEqual(p.t, k === 0 ? 'word' : k % 2 ? 'draw' : 'guess'));
    const who = b.pages.slice(n % 2 ? 0 : 1).map(p => p.s); assert.strictEqual(new Set(who).size, n, n + '人时有人重复'); assert.strictEqual(who[0], i);
  });
  const b = st.books[0], i = b.pages.findIndex(p => p.t === 'draw'); assert(NMC.doAct(g, st, b.pages[i].s, ['like', String(i)]), '不能给自己点赞');
  const before = st.score[b.pages[i].s]; NMC.doAct(g, st, (b.pages[i].s + 1) % n, ['like', String(i)]); g.endPhase(st);
  assert(st.score[b.pages[i].s] > before);
}
// ---------- 画里有鬼：鬼看不到题目，别人不知道谁是鬼；三种结局 ----------
for (const how of ['escape', 'caught', 'flip', 'tie']) {
  const g = NMC.games.ghost, st = g.setup(nm(5), {}), gh = st.ghost, w = st.word.w;
  assert(!JSON.stringify([g.view(st, gh), st.log]).includes('"' + w + '"') && g.view(st, gh).lx.word === null); assert.strictEqual(g.view(st, (gh + 1) % 5).lx.word, w); assert.strictEqual(g.view(st, (gh + 1) % 5).lx.ghost, null);
  g.endPhase(st);
  while (st.phase.key === 'turn') { assert(NMC.doAct(g, st, (st.cur + 1) % 5, ['ink', ink()]), '没轮到不能画'); assert(NMC.doAct(g, st, st.cur, ['ink', JSON.stringify([[0, 0, line()], [0, 0, line()]])]), '一次只能一笔'); assert.strictEqual(NMC.doAct(g, st, st.cur, ['ink', ink()]), null); g.endPhase(st); }
  assert.strictEqual(st.lines.length, 10);
  const a = (gh + 1) % 5, b = (gh + 2) % 5, c = (gh + 3) % 5; assert(NMC.doAct(g, st, a, ['v', String(a)]));
  if (how === 'tie') { NMC.doAct(g, st, a, ['v', String(gh)]); NMC.doAct(g, st, gh, ['v', String(a)]); }
  else for (let s = 0; s < 5; s++) NMC.doAct(g, st, s, ['v', String(how === 'escape' ? (s === a ? b : a) : s === gh ? a : gh)]);
  g.endPhase(st);
  if (how === 'caught' || how === 'flip') { assert.strictEqual(st.phase.key, 'last'); assert.strictEqual(g.view(st, gh).lx.word, null); NMC.doAct(g, st, gh, ['g', how === 'flip' ? w : '乱猜的']); g.endPhase(st); }
  g.endPhase(st); assert(st.over); assert.deepStrictEqual(st.result.winners, how === 'caught' ? [0, 1, 2, 3, 4].filter(s => s !== gh) : [gh], how);
}

// ---------- 全机器人 / 随机乱点 ----------
function bots(id, n) {
  const g = NMC.games[id], st = g.setup(nm(n), {}), ps = B.assign(n), minds = ps.map(p => B.newMind(p));
  const W = { g, st, now: 0, pace: 500, ver: 0, chat: [], seq: 0, mind: s => minds[s], warn: (s, e, ids) => { throw new Error(id + ' 机器人操作被拒：' + e + ' ' + JSON.stringify(ids).slice(0, 80)); },
    say: (s, text, to, meta) => { W.chat.push({ id: ++W.seq, s, to: to === undefined ? null : to, text, t: W.now, meta }); W.ver++; }, ink: (s, op) => { assert(g.ink(st, s, op), '机器人画的笔画不合法'); },
    act: (s, ids) => { const e = NMC.doAct(g, st, s, ids); if (!e) { W.ver++; if (!st.over && NMC.shouldEnd(g, st)) g.endPhase(st); } return e; } };
  let pid = -1, dl = 0, late = 0, hit = 0, tot = 0;
  while (!st.over) { W.now += 300; if (pid !== st.phaseId) { if (id === 'drawguess' && st.phase.key === 'show') { tot += n - 1; hit += st.got.length; } if (id === 'relay' && st.phase.key === 'album') { const p = st.books[st.at].pages; tot++; hit += p[p.length - 1].ok ? 1 : 0; } pid = st.phaseId; dl = W.now + st.phase.seconds * 1000; } assert(W.now < 3.6e6, id + ' 卡住'); if (W.now >= dl) { late++; g.endPhase(st); } B.step(W); }
  return { t: W.now, late, hit, tot };
}
function junk(id, n) {
  const g = NMC.games[id], st = g.setup(nm(n), {});
  let k = 0;
  while (!st.over) {
    assert(++k < 20000, id + ' 卡住');
    const s = R.int(n + 1) - (R.int(9) ? 0 : 1), x = R.int(12);
    if (x === 0) g.endPhase(st);
    else if (st.phase.key === 'grade') g.jobDone(st, R.int(3) ? Object.fromEntries(st.works.map((_, i) => [i, { ok: !R.int(2), saw: '一' }])) : null);
    else if (x === 1) NMC.doAct(g, st, s, ['__early']);
    else if (x === 2 && s >= 0 && s < n) g.ink(st, s, R.pick([['d', st.phaseId, JSON.parse(ink())], ['d', 0, 5], ['b', 0, 0, line()], ['a', '}{'], null, ['u'], ['x'], ['d', st.phaseId, null]]));
    else { const e = NMC.doAct(g, st, s, R.pick([['ok'], ['w', '1'], ['w', '7'], ['g', '猫'], ['g', '{r:x}'], ['g'], ['c', '尴'], ['c'], ['ink', ink()], ['ink', '[]'], ['ink', 'zz'], ['no'], ['j', '0,1'], ['j', 'a'], ['j'], ['v', String(R.int(n))], ['v'], ['like', '1'], ['like', '-1'], ['skip'], ['ask'], []])); assert(e === null || typeof e === 'string'); }
    if (s >= 0 && s < n) JSON.stringify(g.view(st, s));
    if (!st.over && NMC.shouldEnd(g, st)) g.endPhase(st);
  }
  assert(st.result.score.length === n && Array.isArray(st.result.winners));
}
for (const id of ['drawguess', 'forget', 'relay', 'ghost']) {
  const g = NMC.games[id]; let T = 0, late = 0, hit = 0, tot = 0, c = 0;
  for (let i = 0; i < N; i++) { const n = g.min + i % (g.max - g.min + 1); const r = bots(id, n); T += r.t; late += r.late; hit += r.hit; tot += r.tot; c++; for (let j = 0; j < 5; j++) junk(id, n); }
  console.log(g.name, '通过', c, '局机器人 +', c * 5, '局乱点；平均', Math.round(T / c / 1000) + '秒', '超时阶段', late, tot ? '猜中率 ' + Math.round(100 * hit / tot) + '%' : '');
}
console.log('全部通过');
