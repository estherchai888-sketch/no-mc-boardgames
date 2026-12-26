// 每个对局界面的顶栏都要有“退出”：有静音按钮（只有对局顶栏才用 qbtn 这个样式）的地方，就必须有 exitBtn
const fs = require('fs'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '../js');
const count = (s, re) => (s.match(re) || []).length;
let bars = 0;
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/function (exitBtn|toggleBtn)\(/g, '');
  const n = count(s, /sound\.toggleBtn\('qbtn'\)/g); bars += n;
  assert(count(s, /exitBtn\(/g) >= n, 'js/' + f + ' 有对局顶栏没放“退出”按钮（NMC.ui.exitBtn）');
}
assert(bars >= 8, '没找到对局顶栏，检查方法可能过时了');
console.log('退出按钮检查通过：' + bars + ' 处顶栏');
