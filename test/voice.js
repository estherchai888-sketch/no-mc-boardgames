// 主持人台词测试：随机打很多局，每条公开记录改写后必须干净可念（没有数字、符号、字母）、座位号不能变、每个字都有注音；再查一些固定句子。
const fs = require('fs'), path = require('path'), zlib = require('zlib'), assert = require('assert');
const { NMC, play, rare, NAMES: STD } = require('../tools/voice/collect.js'); // 顺带载入全部游戏和机器人
const g2p = require('../js/voice_g2p.js').make(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../vendor/voice/dict.json.gz')))));
const N = NMC.narrate;
const NAMES = ['小北', 'Esther', '胜利', '出局', '老周', '🐱喵', '3号', '米粒', '平安夜', 'A→B', '大壮', '可可'];

// 录音覆盖率：网站自带的录音（voice/）里要有主持人会说的每个短句
const seen = { n: 0, kinds: new Set(), miss: new Map() };
function covered(text) {
  N.clauses(text).forEach(c => { seen.n++; seen.kinds.add(c); if (!fs.existsSync(path.join(__dirname, '../voice', N.clipName(c)))) seen.miss.set(c, (seen.miss.get(c) || 0) + 1); });
}

function check(raw, o) {
  const pl = N.line(raw, Object.assign({ plain: true }, o)); if (pl) covered(pl.text);
  const x = N.line(raw, o); if (!x) return 0;
  assert(!/[^\p{Script=Han}，。！？…]/u.test(x.text), '念不出的字符：' + raw + ' ⇒ ' + x.text);
  assert(/[。！？…]$/.test(x.text), '没有句尾：' + x.text);
  const seats = new Set((raw.match(/\d+(?=号)/g) || []).map(s => N.cnInt(+s)));
  o.names.forEach((n, s) => { if (raw.includes(n)) seats.add(N.cnInt(s + 1)); }); // 有的记录只写昵称
  (x.text.match(/[一二三四五六七八九十]+(?=号(?!牌))/g) || []).forEach(s => assert(seats.has(s) || s === '三', '座位号变了：' + raw + ' ⇒ ' + x.text));
  const han = [...x.text].filter(c => /\p{Script=Han}/u.test(c)).length, ph = g2p.phones(x.text).filter(p => /\d$/.test(p)).length;
  assert.strictEqual(ph, han, '有字没有注音：' + x.text);
  return 1;
}
let lines = 0;
for (const g of Object.values(NMC.games)) {
  const end = Date.now() + 900;
  for (let i = 0; i < 40 && Date.now() < end; i++) { const { log, names } = play(g, NAMES); log.forEach((l, k) => { lines += check(l, { gameId: g.id, names, i: k }); }); }
  (rare[g.id] || []).forEach(l => [0, 1].forEach(i => covered(N.line(l, { gameId: g.id, names: STD, i, plain: true }).text)));
}
['第1夜 · 阶段一', '第1夜 · 阶段二', '第1天 · 讨论', '第1天 · 投票', '查看身份', '查看词语', '猎人开枪'].forEach(l => [0, 1].forEach(i => covered(N.cue(l, { i }))));
N.SAMPLES.forEach(t => covered(N.line(t, { plain: true }).text));
NMC.HARDCHARS.forEach(q => { // 提笔忘字的听写
  const d = NMC.dictation(q); check(d, { gameId: 'forget', names: ['甲', '乙'], i: 0 });
  const t = N.batch([d], { plain: true }).map(x => x.text); t.forEach(covered);
  assert.deepStrictEqual(t.join(''), d, '听写念得不对'); assert.strictEqual(t[1], q.full + '。', '词要单独成句，才能用录音');
});
const lost = [...seen.miss.values()].reduce((a, b) => a + b, 0), rate = lost / seen.n;
console.log('录音覆盖', ((1 - rate) * 100).toFixed(3) + '%', lost ? '缺：' + [...seen.miss.keys()].slice(0, 20).join(' ') : '');
assert(rate < 0.002 && seen.miss.size <= seen.kinds.size * 0.005, '有台词还没录音，会退回系统朗读。请按 tools/voice/build.js 开头的说明补录');
console.log('随机对局台词', lines, '条，全部可念');

const names = ['小北', '阿南', '西西'], say = (t, i, id) => { const x = N.line(t, { gameId: id || 'wolf', names, i: i || 0 }); return x && x.text; };
assert.strictEqual(say('天亮了。昨夜出局：{r:3号（西西）}'), '天亮了。昨天晚上，三号西西，出局了。');
assert.strictEqual(say('投票：1号→3号　2号→3号　3号→弃'), '投票结果出来了。三号两票，还有一个人弃票。');
assert.strictEqual(say('{shake:{r:1号（小北） 是猎人，开枪带走了 2号（阿南）}}'), '等一下，一号小北是猎人！一号小北开枪，带走了二号阿南。');
assert.strictEqual(say('第2轮翻开 {r:-2分}，加上上轮留下的，共 {y:+16}', 0, 'bid'), '第二轮，翻开的是负二分。加上上一轮留下的，一共十六分。');
assert.strictEqual(say('2号 {r:红方} 炮二平三', 0, 'xiangqi'), null);
assert.strictEqual(N.cnInt(110), '一百一十'); assert.strictEqual(N.cnInt(205), '二百零五'); assert.strictEqual(N.cnInt(12), '十二');
// 连着好几个人超时，只说一次；积压时保留最新的；阶段提示接在最后
const b = N.batch(['1号 超时，自动出牌', '2号 超时，自动出牌', '{y:平票或没人投票，今天没人出局}'], { gameId: 'wolf', names, label: '第2夜 · 阶段一' });
assert.strictEqual(b.filter(x => /超时|没动/.test(x.text)).length, 1);
assert(/夜|黑/.test(b.map(x => x.text).join('').slice(-30)));
// 阶段提示不透露身份：只看阶段名
assert.strictEqual(N.cue('对局结束'), null);
// 变调和多音字
const P = t => g2p.phones(t).join(' ');
assert.strictEqual(P('一票'), 'yi2 piao4'); assert.strictEqual(P('一号'), 'yi1 hao4'); assert.strictEqual(P('第一轮'), 'di4 yi1 lun2');
assert.strictEqual(P('不要'), 'bu2 yao4'); assert.strictEqual(P('选得最多'), 'xuan3 de5 zui4 duo1'); assert(/yin2 hang2/.test(P('银行')));
console.log('主持人台词测试通过');
