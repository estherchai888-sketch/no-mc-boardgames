// 提笔忘字自动判字的测试：真的跑模型，用变形后的标准笔画模拟手写。node test/hanzi.js
// 四种写法各占一个子进程，同时跑，约一分钟
const { execFile } = require('child_process'), fs = require('fs'), path = require('path'), vm = require('vm');
const KINDS = [['工整', 0.6, {}, 0.97], ['潦草', 1.4, {}, 0.93], ['乱笔顺加反着写', 0.8, { shuffle: 1, rev: 1 }, 0.95], ['连笔', 0.8, { join: 0.3 }, 0.9]];
if (process.argv[2] === undefined) {
  let left = KINDS.length;
  KINDS.forEach((_, i) => execFile(process.execPath, [__filename, String(i)], (e, out, err) => { process.stdout.write(out); if (e) { process.stderr.write(err); process.exitCode = 1; } if (!--left && !process.exitCode) console.log('全部通过'); }));
  return;
}
const NMC = require('../js/core.js'); require('../js/words_draw.js'); require('../js/hanzi.js');
const assert = require('assert'), V = path.join(__dirname, '../vendor/hanzi/');
const model = fs.readFileSync(V + 'hz.hzmodel'); let cb;
const self = { postMessage: m => cb(m) };
vm.runInNewContext(fs.readFileSync(V + 'hw.worker.js', 'utf8'), { self, console, WebAssembly, TextDecoder, atob, URL, fetch: async () => ({ ok: true, arrayBuffer: async () => model.buffer.slice(model.byteOffset, model.byteOffset + model.length) }) });
const call = m => new Promise(r => { cb = r; self.onmessage({ data: m }); });
const A = require('../vendor/hanzi/chars.json'), B = require('../vendor/hanzi/similar.json');
const med = c => (A[c] ? NMC.hanzi.flip(A[c].medians) : B[c] ? NMC.hanzi.flip(B[c]) : null);
const rec = async s => { const r = await call({ type: 'recognize', strokes: s.map(k => k.map((p, i) => [p[0], p[1], i * 10])), topK: 20 }); assert.strictEqual(r.type, 'result', r.message); return r.results; };

let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const N = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
// 整体倾斜、每笔错位、手抖；再按需要打乱笔顺、反向、连笔
function scrawl(st, k, o) {
  const a = 1 + N() * 0.1 * k, b = N() * 0.12 * k, c = N() * 0.1 * k, d = 1 + N() * 0.1 * k;
  let r = st.map(s => {
    const dx = N() * 22 * k, dy = N() * 22 * k, z = 1 + N() * 0.1 * k, [mx, my] = s[0], p = [s[0]];
    for (let i = 1; i < s.length; i++) for (let j = 1; j <= 4; j++) p.push([0, 1].map(t => s[i - 1][t] + (s[i][t] - s[i - 1][t]) * j / 4));
    return p.map(([x, y]) => { x = mx + (x - mx) * z + dx + N() * 4 * k; y = my + (y - my) * z + dy + N() * 4 * k; return [a * x + b * y, c * x + d * y]; });
  });
  if (o.shuffle) for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  if (o.rev) r = r.map(s => (rnd() < 0.3 ? s.slice().reverse() : s));
  if (o.join) { const q = []; for (const s of r) if (q.length && rnd() < o.join) q[q.length - 1] = q[q.length - 1].concat(s); else q.push(s); r = q; }
  return r;
}
(async () => {
  await call({ type: 'init', modelUrl: 'x' });
  const i = +process.argv[2], [name, k, o, need] = KINDS[i], H = NMC.HARDCHARS;
  if (i === 0) {
    H.forEach(q => { assert(med(q.ch), q.ch); if (q.bad) assert(med(q.bad), q.bad + ' 缺笔画数据'); });
    assert.strictEqual((await NMC.hanzi.judge([[[500, 500]]], H[0].ch, H[0].bad, rec, med)).ok, false, '点一下不能算对');
    assert.strictEqual((await NMC.hanzi.judge([], H[0].ch, H[0].bad, rec, med)).ok, false);
  }
  let ok = 0, wrong = 0, W = 0, other = 0; const miss = [], pass = [];
  for (const [n, q] of H.entries()) {
    const j = c => NMC.hanzi.judge(scrawl(med(c), k, o), q.ch, q.bad, rec, med);
    const a = await j(q.ch); if (a.ok) ok++; else miss.push(q.ch + '→' + a.saw);
    if (q.bad) { W++; if ((await j(q.bad)).ok) { wrong++; pass.push(q.ch + '←' + q.bad); } }
    if (n % 4 === 0 && (await j(H[(n + 37) % H.length].ch)).ok) other++;
  }
  console.log(name, '写对判对', (100 * ok / H.length).toFixed(1) + '%', '形近错字放过', (100 * wrong / W).toFixed(1) + '%', '别的字放过', other, miss.join(' '), '|', pass.join(' '));
  assert(ok / H.length >= need, name + '判对率太低'); assert(wrong / W <= 0.05, name + '放过太多错字'); assert.strictEqual(other, 0);
})().catch(e => { console.error(e); process.exit(1); });
