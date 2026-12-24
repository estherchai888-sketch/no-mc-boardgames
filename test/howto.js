// 操作指南：主页上的每款游戏都有指南，用到的示意图都画了
const fs = require('fs'), path = require('path'), assert = require('assert');
global.NMC = require('../js/core.js') || global.NMC;
require('../js/howto.js');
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
console.log('ok：' + ids.length + ' 款游戏，' + pages.length + ' 页');
