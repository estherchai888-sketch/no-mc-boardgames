// 语音线程：文字 -> 拼音 -> 声学模型 -> 波形。全部在手机本地算，不联网、不上传。
// 主线程发 {t:'init', files:{...}}，之后发 {t:'say', id, text}；回 {t:'pcm', id, pcm(Float32Array 16kHz), ms}。
/* global importScripts */
var ort; // 浏览器里由 importScripts 填上
let g2p, dict, enc, est, voc;
const SR = 16000, N = 1024, HOP = 256;

self.onmessage = async e => {
  const d = e.data;
  try {
    if (d.t === 'init') { await init(d); self.postMessage({ t: 'ready' }); }
    else if (d.t === 'say') { const t0 = performance.now(); const pcm = await synth(d.text); self.postMessage({ t: 'pcm', id: d.id, pcm, ms: performance.now() - t0 }, [pcm.buffer]); }
  } catch (err) { self.postMessage({ t: 'err', id: d.id, stage: d.t, msg: String((err && err.message) || err) }); }
};

async function init(d) {
  if (d.ort) { ort = d.ort; return start(d); } // node 里录音（tools/voice/build.js）直接给现成的运行库
  importScripts(d.ortUrl, d.g2pUrl);
  ort.env.wasm.numThreads = 1; ort.env.wasm.simd = true; ort.env.logLevel = 'error';
  const u = URL.createObjectURL(new Blob([d.files['ort.wasm']], { type: 'application/wasm' }));
  ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': u, 'ort-wasm.wasm': u };
  await start(d);
  URL.revokeObjectURL(u);
}
async function start(d) {
  dict = JSON.parse(new TextDecoder().decode(d.files['dict.json']));
  g2p = (d.g2p || self.NMCG2P).make(dict); dict.lexicon = '';
  const opt = { executionProviders: [d.ep || 'wasm'], graphOptimizationLevel: 'all' };
  if (d.ort) opt.intraOpNumThreads = 1;
  enc = await ort.InferenceSession.create(new Uint8Array(d.files['encoder.onnx']), opt);
  est = await ort.InferenceSession.create(new Uint8Array(d.files['estimator.onnx']), opt);
  voc = await ort.InferenceSession.create(new Uint8Array(d.files['vocoder.onnx']), opt);
  await synth('你好。'); // 先跑一次热身，第一句就不会慢
}

const T = (type, data, dims) => new ort.Tensor(type, data, dims);
async function synth(text) {
  const ids = g2p.ids(text), L = ids.length;
  if (!L) return new Float32Array(0);
  // 1) 每个音多长、什么音色
  const r = await enc.run({ x: T('int64', BigInt64Array.from(ids, BigInt), [1, L]), x_length: T('int64', BigInt64Array.from([BigInt(L)]), [1]), length_scale: T('float32', Float32Array.from([1]), [1]) });
  const cum = r.cum.data, mu0 = r.mu.data, F = Math.round(cum[L - 1]), W = Math.ceil(F / 4) * 4;
  const mu = new Float32Array(80 * W), mask = new Float32Array(W).fill(1, 0, F);
  for (let i = 0, f = 0; i < L; i++) for (const end = Math.round(cum[i]); f < end; f++) for (let b = 0; b < 80; b++) mu[b * W + f] = mu0[b * L + i];
  // 2) 从噪声三步走到频谱
  const rnd = gauss(ids.reduce((a, x) => (a * 31 + x) >>> 0, 7));
  let x = Float32Array.from({ length: 80 * W }, () => rnd() * 0.667);
  const tmu = T('float32', mu, [1, 80, W]), tm = T('float32', mask, [1, 1, W]);
  for (let s = 0; s < dict.dts.length; s++) {
    const v = (await est.run({ x: T('float32', x, [1, 80, W]), mu: tmu, mask: tm, temb: T('float32', Float32Array.from(dict.timeEmb[s]), [1, 160]) })).v.data;
    const y = new Float32Array(x.length); for (let i = 0; i < y.length; i++) y[i] = x[i] + dict.dts[s] * v[i]; x = y;
  }
  const mel = new Float32Array(80 * F);
  for (let b = 0; b < 80; b++) for (let f = 0; f < F; f++) mel[b * F + f] = x[b * W + f] * dict.melMul + dict.melAdd;
  // 3) 频谱 -> 声音
  const o = await voc.run({ mels: T('float32', mel, [1, 80, F]) });
  return polish(istft(o.mag.data, o.x.data, o.y.data, o.mag.dims[2]));
}

// 同一句话在每台手机上念得一模一样
function gauss(seed) {
  let a = seed | 0, keep = null;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296; };
  return () => { if (keep !== null) { const k = keep; keep = null; return k; } const r = Math.sqrt(-2 * Math.log(u())), p = 2 * Math.PI * u(); keep = r * Math.sin(p); return r * Math.cos(p); };
}

const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
function istft(mag, cx, cy, F) {
  const H = N / 2 + 1, y = new Float32Array(N + HOP * (F - 1)), w = new Float32Array(y.length), re = new Float64Array(N), im = new Float64Array(N);
  for (let f = 0; f < F; f++) {
    for (let k = 0; k < H; k++) { const m = mag[k * F + f], a = m * cx[k * F + f], b = m * cy[k * F + f]; re[k] = a; im[k] = b; if (k && k < N / 2) { re[N - k] = a; im[N - k] = -b; } }
    im[0] = im[N / 2] = 0;
    ifft(re, im);
    for (let i = 0, p = f * HOP; i < N; i++, p++) { y[p] += re[i] * win[i]; w[p] += win[i] * win[i]; }
  }
  for (let i = 0; i < y.length; i++) y[i] /= Math.max(w[i], 1e-8);
  return y.slice(N / 2, y.length - N / 2);
}
function ifft(re, im) {
  const n = N;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a), h = len >> 1;
    for (let i = 0; i < n; i += len) for (let k = 0, cr = 1, ci = 0; k < h; k++) {
      const p = i + k, q = p + h, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
      re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
      const c = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = c;
    }
  }
  for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// 去掉头尾空白、统一响度、首尾淡入淡出
function polish(y) {
  let a = 0, b = y.length; const th = 0.012, pad = SR * 0.03;
  while (a < b && Math.abs(y[a]) < th) a++;
  while (b > a && Math.abs(y[b - 1]) < th) b--;
  y = y.slice(Math.max(0, a - pad), Math.min(y.length, b + pad * 2));
  let s = 0, c = 0, pk = 0;
  for (const v of y) { const u = Math.abs(v); if (u > pk) pk = u; if (u > 0.02) { s += v * v; c++; } }
  const g = c ? Math.min(0.13 / Math.sqrt(s / c), 0.95 / pk) : 1, fade = Math.min(240, y.length >> 1);
  for (let i = 0; i < y.length; i++) y[i] *= g * Math.min(1, (i + 1) / fade, (y.length - i) / fade);
  return y;
}

if (typeof module !== 'undefined') module.exports = { init, synth, SR };
