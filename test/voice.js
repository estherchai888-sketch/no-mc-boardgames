// 主持人台词测试：随机打很多局，每条公开记录改写后必须干净可念（没有数字、符号、字母）、座位号不能变、每个字都有注音；再查一些固定句子。
const fs = require('fs'), path = require('path'), zlib = require('zlib'), assert = require('assert');
const NMC = require('../js/core.js');
require('../js/engine.js'); require('../js/words.js'); require('../js/narrate.js'); require('../js/doodles.js'); require('../js/words_draw.js');
const dir = path.join(__dirname, '../js/games');
fs.readdirSync(dir).sort((a, b) => (a === 'lockdown.js') - (b === 'lockdown.js')).forEach(f => require(path.join(dir, f)));
const g2p = require('../js/voice_g2p.js').make(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../vendor/voice/dict.json.gz')))));
const N = NMC.narrate, R = NMC.rng;
const NAMES = ['小北', 'Esther', '胜利', '出局', '老周', '🐱喵', '3号', '米粒', '平安夜', 'A→B', '大壮', '可可'];

function check(raw, o) {
  const x = N.line(raw, o); if (!x) return 0;
  assert(!/[^\p{Script=Han}，。！？…]/u.test(x.text), '念不出的字符：' + raw + ' ⇒ ' + x.text);
  assert(/[。！？…]$/.test(x.text), '没有句尾：' + x.text);
  const seats = new Set((raw.match(/\d+(?=号)/g) || []).map(s => N.cnInt(+s)));
  (x.text.match(/[一二三四五六七八九十]+(?=号(?!牌))/g) || []).forEach(s => assert(seats.has(s) || s === '三', '座位号变了：' + raw + ' ⇒ ' + x.text));
  const han = [...x.text].filter(c => /\p{Script=Han}/u.test(c)).length, ph = g2p.phones(x.text).filter(p => /\d$/.test(p)).length;
  assert.strictEqual(ph, han, '有字没有注音：' + x.text);
  return 1;
}
let lines = 0;
for (const g of Object.values(NMC.games)) {
  const end = Date.now() + 500;
  for (let i = 0; i < 25 && Date.now() < end; i++) {
    const n = g.min + R.int(g.max - g.min + 1), names = NAMES.slice(0, n), st = g.setup(names, {});
    for (let k = 0; !st.over && k < 2500; k++) {
      const s = R.int(n), v = g.view(st, s), ok = ((v && v.options) || []).filter(o => !o.disabled);
      if (v && v.canAct && !v.locked && v.text) NMC.doAct(g, st, s, ['__txt'].concat([...Array(v.text.n).keys()].map(j => '词' + j)));
      else if (v && v.canAct && ok.length) NMC.doAct(g, st, s, R.shuffle(ok).slice(0, v.pick || 1).map(o => o.id));
      else if (R.int(12) === 0) g.endPhase(st);
      if (!st.over && NMC.shouldEnd(g, st)) g.endPhase(st);
    }
    st.log.forEach((l, k) => { lines += check(l, { gameId: g.id, names, i: k }); });
  }
}
NMC.HARDCHARS.forEach(q => { const d = NMC.dictation(q); check(d, { gameId: 'forget', names: ['甲', '乙'], i: 0 }); const t = N.batch([d], {}).map(x => x.text); assert.deepStrictEqual(t.join(''), d, '听写念得不对'); assert.strictEqual(t[1], q.full + '。', '词要单独成句，才能用录音'); });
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
