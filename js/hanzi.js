// 提笔忘字的自动判字：只看写成的是不是那个字，不管笔顺、起笔方向和笔画数。
// 识别用开源模型 HanScribe，在房主手机上本地运行，不联网调用任何接口。来源和许可见 vendor/hanzi/NOTICE.md
(function (g) {
  const NMC = g.NMC;
  const TOP = 5, MIN = 0.02;

  // ---------- 笔画整理：按标准字形的笔画位置，把写的笔画重新排队、摆正方向 ----------
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function sample(s, n) {
    let L = 0; for (let i = 1; i < s.length; i++) L += gap(s[i], s[i - 1]);
    if (!L) return Array(n).fill(s[0]);
    const out = [s[0]]; let d = 0;
    for (let i = 1; i < s.length; i++) {
      const w = gap(s[i], s[i - 1]);
      while (out.length < n && d + w >= L * out.length / (n - 1) - 1e-6) {
        const t = w ? (L * out.length / (n - 1) - d) / w : 0;
        out.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t]);
      }
      d += w;
    }
    while (out.length < n) out.push(s[s.length - 1]);
    return out;
  }
  function fit(st) {
    const P = st.flat(), x = P.map(p => p[0]), y = P.map(p => p[1]), a = Math.min(...x), b = Math.min(...y), w = Math.max(...x) - a || 1, e = Math.max(...y) - b || 1;
    const S = Math.max(w, e), sx = Math.max(w, S * 0.4), sy = Math.max(e, S * 0.4);
    return st.map(s => sample(s.map(p => [(p[0] - a) / sx, (p[1] - b) / sy]), 8));
  }
  const dist = (p, q) => p.reduce((t, a, i) => t + gap(a, q[i]), 0) / p.length;
  function reorder(st, tpl) {
    const U = fit(st), T = fit(tpl), V = T.map(s => s.slice().reverse()), n = U.length, m = T.length;
    const C = U.map(u => T.map((t, j) => { const a = dist(u, t), b = dist(u, V[j]); return a <= b ? [a, 0] : [b, 1]; }));
    // 先贪心一对一配对，再两两交换改进；多出来的笔画跟在最近的标准笔画后面
    const as = Array(n).fill(-1), used = new Set(), pr = [];
    C.forEach((r, i) => r.forEach((c, j) => pr.push([c[0], i, j]))); pr.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of pr) if (as[i] < 0 && !used.has(j)) { as[i] = j; used.add(j); }
    for (let it = 0, ch = true; ch && it < 30; it++) {
      ch = false;
      for (let a = 0; a < n; a++) {
        if (as[a] < 0) continue;
        for (let b = a + 1; b < n; b++) if (as[b] >= 0 && C[a][as[b]][0] + C[b][as[a]][0] < C[a][as[a]][0] + C[b][as[b]][0] - 1e-9) { [as[a], as[b]] = [as[b], as[a]]; ch = true; }
        for (let j = 0; j < m; j++) if (!used.has(j) && C[a][j][0] < C[a][as[a]][0] - 1e-9) { used.delete(as[a]); as[a] = j; used.add(j); ch = true; }
      }
    }
    return st.map((s, i) => {
      let j = as[i], k = 0;
      if (j < 0) { j = 0; C[i].forEach((c, q) => { if (c[0] < C[i][j][0]) j = q; }); k = 0.5; }
      return { o: j + k, s: C[i][j][1] ? s.slice().reverse() : s };
    }).sort((a, b) => a.o - b.o).map(x => x.s);
  }

  // ---------- 判定 ----------
  // 约2%的笔画会让模型算溢出、什么都不返回；换个取点密度再认一次就好
  async function sure(rec, st) {
    let r = await rec(st);
    for (const n of [10, 7, 14, 5]) { if (r.length) break; r = await rec(st.map(s => sample(s, n).map(p => p.map(Math.round)))); }
    return r;
  }
  // rec(笔画) → [{char, score}]；med(字) → 标准笔画（没有就 null）。返回 { ok, saw: 看起来最像的字 }
  async function judge(strokes, ch, bad, rec, med) {
    strokes = strokes.filter(s => s.length).map(s => (s.length > 1 ? s : [s[0], [s[0][0] + 6, s[0][1] + 6]]));
    if (!strokes.length) return { ok: false, saw: null };
    // 原样认一遍，再分别按“正确的字”和“常见错字”的笔顺整理后各认一遍，每个字取最高分，对两边公平
    const tries = [strokes].concat([ch, bad].map(c => c && med(c)).filter(Boolean).map(t => reorder(strokes, t))), best = {};
    for (const t of tries) for (const r of await sure(rec, t)) best[r.char] = Math.max(best[r.char] || 0, r.score);
    const L = Object.keys(best).sort((a, b) => best[b] - best[a]), i = L.indexOf(ch);
    const ok = i >= 0 && i < TOP && best[ch] >= MIN && !(bad && best[bad] > best[ch]);
    return { ok, saw: ok ? ch : L.find(c => c !== ch) || null };
  }
  const flip = m => m.map(s => s.map(p => [p[0], 900 - p[1]])); // 字形数据的 y 轴朝上

  // ---------- 浏览器里：后台线程跑模型 ----------
  let eng = null;
  function load() {
    if (eng) return eng;
    const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
    const worker = new Promise((ok, no) => {
      const w = new Worker('vendor/hanzi/hw.worker.js?v=1'), q = [];
      w.onerror = () => { no(new Error('worker')); q.splice(0).forEach(x => x[1](new Error('worker'))); };
      w.onmessage = e => {
        const d = e.data;
        if (d.type === 'ready') return ok(strokes => new Promise((a, b) => { q.push([a, b]); w.postMessage({ type: 'recognize', strokes: strokes.map(s => s.map((p, i) => [p[0], p[1], i * 10])), topK: 20 }); }));
        if (d.type === 'result') { const x = q.shift(); if (x) x[0](d.results); return; }
        if (d.type === 'error') { const x = q.shift(); if (x) x[1](new Error(d.message)); else no(new Error(d.message)); }
      };
      w.postMessage({ type: 'init', modelUrl: new URL('vendor/hanzi/hz.hzmodel?v=1', location.href).href });
    });
    eng = Promise.all([worker, json('vendor/hanzi/chars.json'), json('vendor/hanzi/similar.json')])
      .then(([rec, A, B]) => ({ rec, med: c => (A[c] ? flip(A[c].medians) : B[c] ? flip(B[c]) : null) }));
    eng.catch(() => { eng = null; }); // 没下载成功，下个字再试
    return eng;
  }
  // items: [{ s, ink }] → { 座位: {ok, saw} }；模型用不了就 reject，由引擎改成大家挑错字
  async function grade(items, ch, bad) {
    const E = await load(), out = {};
    for (const x of items) out[x.s] = await judge(x.ink.map(k => NMC.Ink.dec(k[2])), ch, bad, E.rec, E.med);
    return out;
  }
  NMC.hanzi = { reorder, judge, flip, grade, warm: () => { load().catch(() => {}); } };
  if (typeof module !== 'undefined') module.exports = NMC;
})(typeof window !== 'undefined' ? window : globalThis);
