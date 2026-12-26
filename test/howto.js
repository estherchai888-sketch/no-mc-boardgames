// 操作指南：主页上的每款游戏都有指南，用到的示意图都画了
const fs = require('fs'), path = require('path'), assert = require('assert');
global.NMC = require('../js/core.js') || global.NMC;
require('../js/narrate.js'); require('../js/howto.js');
const H = global.NMC.HOWTO, src = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8'), self = fs.readFileSync(path.join(__dirname, '../js/howto.js'), 'utf8');
const ids = eval(/const CATS = (\[\[.*\]\]);/.exec(src)[1]).flatMap(c => c[1]);
assert(ids.length > 20);
ids.forEach(id => assert(H.G[id], '主页有 ' + id + '，但没有操作指南'));
Object.keys(H.G).forEach(id => assert(ids.includes(id), '指南里的 ' + id + ' 不在主页上'));
const pages = [...H.HOME, ...H.JOIN, H.LOOK, ...Object.values(H.G).flatMap(g => g.c)];
pages.forEach(([a, t, d]) => {
  assert(new RegExp('^    ' + a + ': \\(\\) =>', 'm').test(self), '没有示意图 ' + a);
  assert(t.length <= 14 && d.length <= 110, '太长了：' + t);
});
// 人数少时自动换规则的游戏，两套规则都写了，规则页能切换过去
require('../js/guide.js');
[['undercover', 'samediff', 2], ['spy', 'spy2', 2], ['wolf', 'dual', 3]].forEach(([a, b, n]) => {
  const g = global.NMC.GUIDE; assert.deepStrictEqual(g[a].small, { id: b, n }, a + ' 的规则页看不到 ' + b);
  assert(g[b].goal && g[b].steps.length >= 3 && g[b].example && g[b].tips.length, b + ' 的规则不完整');
});
// 星光的每一句都念得出来，而且有录音
const N = global.NMC.narrate, lines = H.allLines().concat(N.cue('选棋盘大小')), miss = new Set();
lines.forEach(t => { assert(/^[\p{Script=Han}，。！？]+[。！？]$/u.test(t), '念不出：' + t); N.clauses(t).forEach(c => { if (!fs.existsSync(path.join(__dirname, '../voice', N.clipName(c)))) miss.add(c); }); });
if (process.argv[2] === '--lines') console.log(lines.join('\n'));
assert(!miss.size, '有 ' + miss.size + ' 小句还没录音：' + [...miss].slice(0, 10).join(' '));
console.log('ok：' + ids.length + ' 款游戏，' + pages.length + ' 页');
