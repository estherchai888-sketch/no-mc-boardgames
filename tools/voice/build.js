// 补录主持人语音：找出 voice/ 里还没有的短句，用 vendor/voice/ 里的模型合成，切开，存成 mp3。
// 需要：npm i --no-save --ignore-scripts onnxruntime-node@1.17.3；系统里有 ffmpeg。
// 用法：node tools/voice/build.js [每款游戏模拟几秒，默认 5] [--prune 顺便删掉不再用的]
//       或 node tools/voice/build.js --from 清单1.json,清单2.json（collect.js 的输出）
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '../..'), OUT = path.join(root, 'voice'), arg = process.argv.slice(2);
globalThis.self = globalThis;
const ort = require('onnxruntime-node'), W = require(path.join(root, 'tools/voice/worker.js')), g2p = require(path.join(root, 'tools/voice/g2p.js'));
const { collect, NMC } = require('./collect.js');

// 一句话里最长的 k 段停顿就是逗号，从停顿正中间切开；停顿不够明显就返回 null
function cutsOf(y, k) {
  const H = 80, runs = []; let a = -1;
  for (let i = 0; i + H <= y.length; i += H) {
    let e = 0; for (let j = i; j < i + H; j++) e += y[j] * y[j];
    const quiet = Math.sqrt(e / H) < 0.012;
    if (quiet && a < 0) a = i;
    if (!quiet && a >= 0) { if (a > 0) runs.push([a, i]); a = -1; }
  }
  const top = runs.sort((p, q) => q[1] - q[0] - (p[1] - p[0])).slice(0, k);
  if (top.length < k || top.some(r => r[1] - r[0] < 0.09 * W.SR)) return null;
  return top.map(r => (r[0] + r[1]) >> 1).sort((p, q) => p - q);
}

(async () => {
  const fi = arg.indexOf('--from'), part = arg.indexOf('--part'); // --part 2/4：多开几个进程分着录
  let map = new Map();
  if (fi >= 0) arg[fi + 1].split(',').forEach(f => Object.entries(JSON.parse(fs.readFileSync(f))).forEach(([k, v]) => { if (!map.has(k)) map.set(k, v); }));
  else map = collect((+arg[0] || 5) * 1000);
  const file = c => path.join(OUT, NMC.narrate.clipName(c)), names = new Map();
  for (const c of map.keys()) { const f = file(c); if (names.has(f)) throw new Error('文件名撞了：' + c + ' / ' + names.get(f)); names.set(f, c); }
  if (arg.includes('--prune') && fs.existsSync(OUT)) for (const d of fs.readdirSync(OUT)) for (const f of fs.readdirSync(path.join(OUT, d))) if (!names.has(path.join(OUT, d, f))) fs.unlinkSync(path.join(OUT, d, f));
  // 同一整句只合成一次，能切出几段就存几段
  const bySent = new Map();
  for (const [c, [s, i]] of map) if (!fs.existsSync(file(c))) { if (!bySent.has(s)) bySent.set(s, []); bySent.get(s).push([c, i]); }
  let jobs = [...bySent]; const total = jobs.length;
  if (part >= 0) { const [a, b] = arg[part + 1].split('/').map(Number); jobs = jobs.filter((_, i) => i % b === a - 1); }
  console.log('短句', map.size, '要合成的整句', total, '本进程', jobs.length);
  if (!jobs.length) return;
  const rd = f => zlib.gunzipSync(fs.readFileSync(path.join(root, 'vendor/voice', f + '.gz')));
  await W.init({ ort, g2p, ep: 'cpu', files: { 'dict.json': rd('dict.json'), 'encoder.onnx': rd('encoder.onnx'), 'estimator.onnx': rd('estimator.onnx'), 'vocoder.onnx': rd('vocoder.onnx') } });
  let done = 0, solo = 0;
  for (const [s, cs] of jobs) {
    const n = NMC.narrate.clauses(s).length, y = await W.synth(s), cuts = cutsOf(y, n - 1);
    for (const [c, i] of cs) {
      if (!cuts) solo++;
      const z = cuts ? y.slice(i ? cuts[i - 1] : 0, i < n - 1 ? cuts[i] : y.length) : await W.synth(c), // 切不开就单独录这一段
        fd = Math.min(80, z.length >> 1); for (let k = 0; k < fd; k++) { z[k] *= k / fd; z[z.length - 1 - k] *= k / fd; }
      fs.mkdirSync(path.dirname(file(c)), { recursive: true });
      const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', '16000', '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '24k', file(c)], { input: Buffer.from(z.buffer, z.byteOffset, z.byteLength) });
      if (r.status) throw new Error(c + ' ' + r.stderr);
    }
    if (++done % 500 === 0) console.log(done + '/' + jobs.length);
  }
  console.log('录好', done, '单独录', solo);
})().catch(e => { console.error(e); process.exit(1); });
