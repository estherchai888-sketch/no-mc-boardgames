// 开场小剧场：每款游戏都有一出，整场每一帧都画得出来，画布状态不泄漏
const fs = require('fs'), path = require('path'), assert = require('assert');
global.NMC = require('../js/core.js') || global.NMC; global.window = global;
let depth = 0;
const ctx = () => new Proxy({ createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getTransform: () => ({}) }, {
  get(o, k) {
    if (k in o) return o[k];
    return (...a) => { if (k === 'save') depth++; if (k === 'restore') assert(--depth >= 0, 'restore 多了'); a.forEach(x => assert(typeof x !== 'number' || Number.isFinite(x), k + ' 收到了 ' + x)); };
  }, set(o, k, v) { assert(!(typeof v === 'number' && !Number.isFinite(v)), k + ' = ' + v); o[k] = v; return true; } });
const canvas = () => { const c = ctx(); return { width: 0, height: 0, getContext: () => c }; };
global.document = { createElement: canvas };
global.Path2D = class { constructor(d) { assert(!/NaN|undefined|Infinity/.test(d), '路径坏了：' + d.slice(0, 80)); } };
require('../js/intro.js'); require('../js/introshows.js');
const I = NMC.intro, src = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const ids = eval(/const CATS = (\[\[.*\]\]);/.exec(src)[1]).flatMap(c => c[1]).concat('samediff', 'spy2', 'dual');
ids.forEach(id => assert(I.showOf(id), '没有开场：' + id));
Object.keys(I.SHOWS).forEach(id => assert(ids.includes(id), '多余的开场：' + id));
assert.strictEqual(I.showOf('q_spy2'), 'spy2');
let n = 0;
for (const id of ids) for (const [w, h] of [[390, 844], [844, 390], [320, 568]]) for (let t = 0; t < I.END; t += .05) { I.frame(canvas(), id, t, w, h, 1); assert.strictEqual(depth, 0, id + ' 在 ' + t.toFixed(2) + ' 秒漏了 restore'); n++; }
console.log('ok：' + ids.length + ' 出，' + n + ' 帧');
