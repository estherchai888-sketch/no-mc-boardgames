// 收集主持人会说的所有短句：每款游戏随机打很多局，把记录改写成台词，再按逗号拆开。
// 用法：node tools/voice/collect.js <每款游戏几秒> <输出.json> [游戏id,游戏id…]
// 输出：{ 短句: [所在的整句, 是整句里的第几段] }。录音时整句一起合成再切开，语气才连贯。
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..');
const NMC = require(path.join(root, 'js/core.js'));
for (const f of ['engine', 'words', 'narrate', 'doodles', 'words_draw']) if (fs.existsSync(path.join(root, 'js', f + '.js'))) require(path.join(root, 'js', f + '.js'));
const dir = path.join(root, 'js/games');
fs.readdirSync(dir).sort((a, b) => (a === 'lockdown.js') - (b === 'lockdown.js')).forEach(f => require(path.join(dir, f)));
fs.readdirSync(path.join(root, 'js')).filter(f => /^bots.*\.js$/.test(f)).sort((a, b) => a.length - b.length).forEach(f => require(path.join(root, 'js', f)));
require(path.join(root, 'js/howto.js'));
const N = NMC.narrate, R = NMC.rng;
const NAMES = ['小北', '阿南', '西西', '东东', '老周', '小林', '阿杰', '米粒', '豆豆', '七七', '大壮', '可可', '乐乐', '安安', '果果'];

function add(map, text) {
  (text.match(/[^。！？…]+(?:[。！？]|…+)?/g) || []).forEach(sent => N.clauses(sent).forEach((c, i) => { if (!map.has(c)) map.set(c, [sent, i]); }));
}
// 打一局，返回公开记录。随机乱点和机器人认真打轮着来：乱点碰得到怪情况，机器人走得到完整流程（森林之战捕食、谈交易等）
let turn = 0;
function play(g, pool) {
  const n = g.min + R.int(g.max - g.min + 1), names = (pool || NAMES).slice(0, n), st = g.setup(names, {});
  if (NMC.bots && turn++ % 2) return botPlay(g, st, names);
  const lazy = R.pick([12, 60, 300]); // 超时的频繁程度
  for (let k = 0; !st.over && k < 3000; k++) {
    const s = R.int(n), v = g.view(st, s), ok = ((v && v.options) || []).filter(o => !o.disabled);
    if (R.int(lazy * 4) === 0) g.endPhase(st);
    else if (st.phase.endEarly === 'consensus' && R.int(3) === 0) NMC.doAct(g, st, s, ['__early']);
    else if (v && v.canAct && !v.locked && v.text) NMC.doAct(g, st, s, ['__txt'].concat([...Array(v.text.n).keys()].map(j => '词' + j)));
    else if (v && v.canAct && ok.length) NMC.doAct(g, st, s, R.shuffle(ok).slice(0, v.pick || 1).map(o => o.id));
    else if (R.int(lazy) === 0) g.endPhase(st);
    if (!st.over && NMC.shouldEnd(g, st)) g.endPhase(st);
  }
  return { log: st.log, names };
}
function botPlay(g, st, names) {
  const B = NMC.bots, ps = B.assign(names.length), minds = ps.map(p => B.newMind(p));
  const W = { g, st, now: 0, pace: 500, ver: 0, chat: [], seq: 0, mind: s => minds[s], warn: () => {},
    say: (s, text, to, meta) => { W.chat.push({ id: ++W.seq, s, to: to === undefined ? null : to, text, t: W.now, meta }); },
    act: (s, ids) => { const e = NMC.doAct(g, st, s, ids); if (!e && !st.over && NMC.shouldEnd(g, st)) g.endPhase(st); return e; } };
  let pid = -1, dead = 0;
  for (let k = 0; !st.over && k < 20000; k++) {
    W.now += 300;
    if (st.phaseId !== pid) { pid = st.phaseId; dead = W.now + (st.phase.seconds || 60) * 1000; }
    B.step(W);
    if (!st.over && (W.now >= dead || NMC.shouldEnd(g, st))) g.endPhase(st);
  }
  return { log: st.log, names };
}
// 出现一个座位号的短句，给每个座位都补上；两个座位号的，补全所有组合
const SEAT = /[一二三四五六七八九十]+(?=号(?!牌))/g;
function fillSeats(map, max) {
  for (const [c, [sent, i]] of [...map]) {
    const m = c.match(SEAT) || []; if (!m.length || m.length > 2) continue;
    for (let a = 1; a <= max; a++) for (let b = 1; b <= (m.length === 2 ? max : 1); b++) {
      if (m.length === 2 && a === b) continue;
      let k = 0; const c2 = c.replace(SEAT, () => N.cnInt([a, b][k++]));
      if (!map.has(c2)) { const cs = N.clauses(sent); cs[i] = c2; map.set(c2, [cs.join(''), i]); }
    }
  }
}
// 同一句式里只有数字不同（“一共十二分”），随机对局不一定碰到每个数：把见过的最小到最大之间都补上（最多到一百）
const NUM = /[零一二三四五六七八九十百]+/g, VAL = new Map(Array.from({ length: 101 }, (_, i) => [N.cnInt(i), i]));
function fillNumbers(map) {
  const T = new Map();
  for (const [c, [sent, i]] of map) for (const m of c.matchAll(NUM)) {
    if (!VAL.has(m[0]) || c[m.index + m[0].length] === '号') continue;
    const a = c.slice(0, m.index), b = c.slice(m.index + m[0].length), k = a + '#' + b;
    if (!T.has(k)) T.set(k, { a, b, sent, i, v: new Set() }); T.get(k).v.add(VAL.get(m[0]));
  }
  for (const { a, b, sent, i, v } of T.values()) {
    if (v.size < 5) continue;
    for (let n = Math.min(...v); n <= Math.max(...v); n++) {
      const c = a + N.cnInt(n) + b; if (map.has(c) || (n === 2 && !/^[，。！？号、排]/.test(b) && !/第$/.test(a))) continue;
      const cs = N.clauses(sent); cs[i] = c; map.set(c, [cs.join(''), i]);
    }
  }
}
// 随机对局很难碰到的记录，直接写在这里（格式和游戏里的 NMC.pub 一样）
const wins = why => why.map(x => '{glow:1号（小北） 胜}（' + x + '）'), draws = (w, why) => why.map(x => '{glow:' + w + '}（' + x + '）');
const RARE = {
  xiangqi: [...wins(['绝杀', '困毙（对方无子可走）', '2号 长将，判负', '对手认输']), ...draws('和棋', ['同一局面重复三次', '60回合没有吃子', '双方都没有进攻子力']), '1号 {r:红方} 炮二平五，{r:将军！}'],
  chess: [...wins(['将死', '对手认输']), ...draws('和棋', ['逼和（对方没有合法走法，但没被将军）', '同一局面重复三次', '50回合没有吃子或动兵', '双方子力都不足以将死']), '1号 ⚪白方 后a4+ {r:将军！}'],
  reversi: Array.from({ length: 63 }, (_, i) => '{glow:1号（小北） 胜}（⚫' + (i + 1) + ' 比 ⚪' + (63 - i) + '）'),
  gomoku: [...wins(['五子连珠', '对手认输']), ...draws('平局', ['棋盘下满'])], planes: wins(['击落对方全部飞机']), ludo: wins(['4架飞机全部到达终点']),
  dual: ['狼人牌被翻开了。', '第5天结束，狼人牌被酒鬼换进了底牌，场上没有狼。'].map(x => '对局结束：好人阵营胜。' + x).concat(['只剩狼人阵营的玩家。', '第5天结束，狼人牌仍未翻开。'].map(x => '对局结束：狼人阵营胜。' + x)),
  bid: ['1号 掉线太久，替他随机出牌', '所有人都撞牌了，分数留到下一轮', '最后一轮撞牌，剩下的分数没人拿'],
  bull: ['1号 掉线太久，替他随机出牌'], letter: ['1号 超时，自动出牌'], coup: ['1号 换好了牌', '1号 超时'],
  decode: ['红队人不够，系统把 1号 调了过去', '蓝队人不够，系统把 1号 调了过去', '{y:分队完成}：红队 1号、2号，蓝队 3号、4号。拦截对手2次胜，自己失误2次负。'],
  go: ['1号 对死活有争议，继续下棋', '1号 把 C5 那块 3 子标成死子', '1号 把 C5 那块 3 子改回活棋', '1号 认输', '{y:手数太多，直接进入点目}', '没人选，默认9路', '1号 太久没落子，替他停一手', '点目超时，按当前标记数子'],
  land: ['1号 走到 2号 的老街·修车铺，{g:用免租券免掉了 20 租金}', '1号 付 150 给 2号', '没有能换的地。', '没有别人的楼可拆。', '1号 在拘留所蹲了一回合', '{r:1号 举报了 2号}，罚款 100', '{r:1号 顺走了 2号 的 50}', '{r:1号 强拆了 2号 在老街·修车铺的一栋楼}', '1号 向 2号 提出了一笔交易', '1号 拒绝了 2号 的交易', '{y:🤝 成交}：1号 给 老街·修车铺，换 2号 的 现金100', '{r:1号 强行用老街·修车铺换走了 2号 的夜市·奶茶店}', '{r:1号（小北） 破产了！}全部地产和现金归 2号。', '{r:1号（小北） 破产了！}地产收回银行。'],
  lockdown: ['1号小北 和 2号阿南 完成了一笔交易。', '1号小北 行动超时，系统替他完成。', ...Array.from({ length: 10 }, (_, i) => '金条兑换：1号小北 ' + (i + 1) + '根，2号阿南 ' + (i + 1) + '根（每根 +1 生命，不超过10）。')],
  spy: ['两人指控了 {b:1号（小北）}，翻开身份……', '{shake:{r:他就是间谍！}}间谍还有一次猜地点的机会。', '表态结束，没有人被揪出，继续提问。'],
  wolf: ['{shake:{r:1号（小北） 是猎人，开枪带走了 2号（阿南）}}', '1号（小北） 没有开枪。', '天亮了。昨夜出局：{r:1号（小北）、2号（阿南）、3号（西西）}', '{glow:好人阵营胜}　狼人全部出局。', ...['村民全部出局（屠边）。', '神职全部出局（屠边）。', '狼人数量追平了好人。'].map(x => '{glow:狼人阵营胜}　' + x), '{glow:平局}　打满12天还没分出胜负。'],
  skull: ['1号 掉线太久，替他随机叫墩', '1号 掉线太久，替他随机出牌'],
  sgomoku: ['护盾', '策反', '狂风', '悔棋令', '落石'].map(k => '1号 用' + k + '，。').concat('1号 认输', ...wins(['五子连珠', '对手认输']), ...draws('平局', ['棋盘下满'])),
  forest: ['豆豆(9号) 转给 米粒(8号) 一张捕食卡', '豆豆(9号) 超时，视为跳过', '{shake:{r:豆豆(9号) 出局}}'],
};
function collect(ms, ids) {
  const all = new Map();
  for (const g of Object.values(NMC.games)) {
    if (ids && !ids.includes(g.id)) continue;
    const map = new Map(), rare = (RARE[g.id] || []).map(l => [l, NAMES.slice(0, g.max)]), end = Date.now() + ms;
    do { const { log, names } = play(g); log.forEach(l => [0, 1].forEach(i => { const x = N.line(l, { gameId: g.id, names, i, plain: true }); if (x) add(map, x.text); })); } while (Date.now() < end);
    rare.forEach(([l, names]) => [0, 1].forEach(i => { const x = N.line(l, { gameId: g.id, names, i, plain: true }); if (x) add(map, x.text); }));
    fillSeats(map, g.max); fillNumbers(map);
    map.forEach((v, k) => { if (!all.has(k)) all.set(k, v); });
  }
  for (const label of ['第1夜 · 阶段一', '第1夜 · 阶段二', '第1天 · 讨论', '第1天 · 投票', '查看身份', '查看词语', '猎人开枪', '选棋盘大小']) [0, 1].forEach(i => add(all, N.cue(label, { i })));
  for (let i = 1; i <= 6; i++) N.batch(['请听好。' + i + '号。' + i + '号。'], { plain: true }).forEach(x => add(all, x.text)); // 提笔忘字开局试声音
  NMC.HOWTO.allLines().forEach(t => add(all, t)); // 星光打招呼、讲操作指南
  if (NMC.dictation) NMC.HARDCHARS.forEach(q => N.batch([NMC.dictation(q)], { plain: true }).forEach(x => add(all, x.text))); // 提笔忘字的听写
  return all;
}
module.exports = { collect, play, rare: RARE, NAMES, NMC };
if (require.main === module) {
  const [sec, out, ids] = process.argv.slice(2);
  const m = collect(+sec * 1000, ids && ids.split(',')); fs.writeFileSync(out, JSON.stringify(Object.fromEntries(m)));
  console.log(ids || '全部', '短句', m.size);
}
