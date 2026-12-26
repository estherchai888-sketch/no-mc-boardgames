// 开场小剧场：每次开局先演一出3秒多的纸片小戏，大幕合上再拉开，后面就是牌桌。点一下跳过。
// 这里是剧场本身（幕布、舞台、观众、招牌、画纸片的工具）；每款游戏演什么写在 introshows.js。
// 画面完全由时间 t 决定，不存状态，所以可以快放、可以停在任意一帧截图（见 frame）。
(function () {
  const NMC = window.NMC;
  const FONT = '"PingFang SC","Noto Sans CJK SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif';
  // 时间表（秒）：拉幕 → 演 ACT 秒 → 合幕 → 拉开，露出牌桌
  const OPEN = .2, ACT0 = .45, ACT = 2.85, SHUT = ACT0 + ACT, REVEAL = SHUT + .36, END = REVEAL + .55;
  const PAL = ['#ef5350', '#ffb300', '#43a047', '#1e88e5', '#8e44ad', '#ff7043'];

  // ---------- 缓动 ----------
  const cl = x => Math.max(0, Math.min(1, x));
  const seg = (t, a, b) => cl((t - a) / (b - a));
  const mix = (a, b, p) => a + (b - a) * p;
  const eo = p => 1 - Math.pow(1 - cl(p), 3), ei = p => Math.pow(cl(p), 3), eio = p => { p = cl(p); return p * p * (3 - 2 * p); };
  const back = p => { p = cl(p) - 1; return 1 + 2.7 * p * p * p + 1.7 * p * p; };
  const el = p => { p = cl(p); return p === 0 || p === 1 ? p : 1 + Math.pow(2, -9 * p) * Math.sin((p * 9 - .75) * 2.094); };
  const bnc = p => { p = cl(p); const n = 7.5625, d = 2.75; return p < 1 / d ? n * p * p : p < 2 / d ? n * (p -= 1.5 / d) * p + .75 : p < 2.5 / d ? n * (p -= 2.25 / d) * p + .9375 : n * (p -= 2.625 / d) * p + .984375; };
  const hop = p => (p <= 0 || p >= 1 ? 0 : 4 * p * (1 - p)); // 抛物线：0 → 1 → 0
  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  // ---------- 画纸片 ----------
  let c = null; const paths = new Map();
  const P = d => { if (typeof d !== 'string') return d; let p = paths.get(d); if (!p) { if (paths.size > 900) paths.clear(); paths.set(d, p = new Path2D(d)); } return p; };
  const f1 = x => Math.round(x * 100) / 100;
  const ell = (x, y, a, b) => `M${f1(x - a)} ${f1(y)}a${f1(a)} ${f1(b)} 0 1 0 ${f1(2 * a)} 0a${f1(a)} ${f1(b)} 0 1 0 ${f1(-2 * a)} 0Z`;
  const cir = (x, y, r) => ell(x, y, r, r);
  const box = (x, y, w, h, r) => { r = Math.min(r || 0, w / 2, h / 2); return `M${f1(x + r)} ${f1(y)}h${f1(w - 2 * r)}q${r} 0 ${r} ${r}v${f1(h - 2 * r)}q0 ${r} ${-r} ${r}h${f1(-(w - 2 * r))}q${-r} 0 ${-r} ${-r}v${f1(-(h - 2 * r))}q0 ${-r} ${r} ${-r}Z`; };
  const star = (n, R, r, a) => { let s = ''; for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r : R, g = (a || 0) - Math.PI / 2 + i * Math.PI / n; s += (i ? 'L' : 'M') + f1(q * Math.cos(g)) + ' ' + f1(q * Math.sin(g)); } return s + 'Z'; };
  const HEART = 'M0 9C-14 -1 -9 -11 -3.5 -9.5Q-.8 -8.8 0 -5.5Q.8 -8.8 3.5 -9.5C9 -11 14 -1 0 9Z';
  const CLOUD = 'M-13 5a5 5 0 0 1 .5 -9.8a7 7 0 0 1 12.5 -3.6a6 6 0 0 1 9.4 4.2a4.8 4.8 0 0 1 2.6 9.2Z';
  function at(x, y, r, s, fn) { c.save(); c.translate(x, y); if (r) c.rotate(r); if (s !== 1) Array.isArray(s) ? c.scale(s[0], s[1]) : c.scale(s, s); fn(); c.restore(); }
  // 一片剪纸：影子 + 白边 + 颜色
  function paper(d, fill, b) {
    const p = P(d); b = b === undefined ? 1.1 : b;
    if (b) {
      c.lineJoin = 'round'; c.lineWidth = b * 2;
      c.save(); c.translate(.9, 1.4); c.strokeStyle = c.fillStyle = 'rgba(25,10,35,.3)'; c.stroke(p); c.restore();
      c.strokeStyle = '#fffaf0'; c.stroke(p);
    }
    c.fillStyle = fill; c.fill(p);
  }
  const flat = (d, fill) => { c.fillStyle = fill; c.fill(P(d)); };
  const ink = (d, col, w) => { c.strokeStyle = col || '#3b2a3f'; c.lineWidth = w || .9; c.lineCap = c.lineJoin = 'round'; c.stroke(P(d)); };
  function txt(s, x, y, size, fill, o) {
    o = o || {}; c.save(); c.translate(x, y); if (o.r) c.rotate(o.r);
    c.scale(size / 40, size / 40); c.font = '900 40px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (o.line !== 0) { c.lineWidth = o.w || 9; c.strokeStyle = o.line || (/^#ff[de]/.test(fill) ? '#4a2060' : '#fffaf0'); c.strokeText(s, 0, 2); }
    c.fillStyle = fill; c.fillText(s, 0, 2); c.restore();
  }
  // 表情：眼睛 + 腮红 + 嘴。s 是大小，约等于脸的半径/10
  const MOUTH = { smile: 'M-3 1.6Q0 5 3 1.6', sad: 'M-2.6 4Q0 1.4 2.6 4', flat: 'M-2 3H2', wave: 'M-3 3q1.5 -2 3 0t3 0', smirk: 'M-2 3.4Q1.5 4 3.4 1.4' };
  function face(x, y, s, mood, t) {
    at(x, y, 0, s, () => {
      const D = '#33213a', bl = t !== undefined && (t * .9 + x * .13) % 1.7 < .1, open = mood === 'laugh' || mood === 'wow' || mood === 'cry';
      if (mood === 'laugh') ink('M-5.4 -.6Q-3.8 -3.4 -2.2 -.6M2.2 -.6Q3.8 -3.4 5.4 -.6', D, 1.1);
      else if (mood === 'sleep') ink('M-5.4 -1Q-3.8 .8 -2.2 -1M2.2 -1Q3.8 .8 5.4 -1', D, 1);
      else if (mood === 'dizzy' || mood === 'cry') ink('M-5.2 -2.6L-2.4 -.2M-5.2 -.2L-2.4 -2.6M5.2 -2.6L2.4 -.2M5.2 -.2L2.4 -2.6', D, 1);
      else if (bl) ink('M-5 -1.4H-2.6M2.6 -1.4H5', D, 1);
      else {
        const e = mood === 'wow' ? 2.5 : 2.1;
        flat(cir(-3.8, -1.6, e) + cir(3.8, -1.6, e), '#fff'); flat(cir(-3.6, -1.4, 1.35) + cir(4, -1.4, 1.35), D); flat(cir(-4.1, -2, .5) + cir(3.5, -2, .5), '#fff');
        if (mood === 'angry' || mood === 'smirk') ink('M-6 -5L-2 -3.4M6 -5L2 -3.4', D, 1.2);
      }
      if (open) { flat(mood === 'laugh' ? 'M-3.4 1.4H3.4Q3 6 0 6Q-3 6 -3.4 1.4Z' : ell(0, 4, 1.9, 2.4), '#7a1f35'); if (mood === 'laugh') flat('M-1.9 5Q0 3.4 1.9 5Q1 6 0 6Q-1 6 -1.9 5Z', '#ff8a80'); }
      else ink(MOUTH[mood === 'angry' ? 'sad' : mood === 'sleep' || mood === 'dizzy' ? 'wave' : mood] || MOUTH.smile, D, 1);
      flat(ell(-6.6, 1.8, 1.5, 1) + ell(6.6, 1.8, 1.5, 1), 'rgba(255,90,110,.45)');
    });
  }
  // 动物头，半径10
  const HEAD = {
    bear: ['#a9713f', () => { paper(cir(-7.5, -7.5, 4) + cir(7.5, -7.5, 4), '#a9713f'); }, () => flat(ell(0, 3.4, 4.6, 3.6), '#e8c39a')],
    panda: ['#ffffff', () => { paper(cir(-7.5, -7.5, 4) + cir(7.5, -7.5, 4), '#2b2b33'); }, () => flat(ell(-3.9, -1.2, 3.3, 3.9) + ell(3.9, -1.2, 3.3, 3.9), '#2b2b33')],
    cat: ['#ffb74d', () => { paper('M-9.5 -3L-9 -13L-2 -9ZM9.5 -3L9 -13L2 -9Z', '#ffb74d'); }, () => ink('M-13 1L-8.5 2M-13 5L-8.5 4M13 1L8.5 2M13 5L8.5 4', '#6b3e1c', .6)],
    fox: ['#f4733a', () => { paper('M-10 -2L-10 -15L-1 -9ZM10 -2L10 -15L1 -9Z', '#f4733a'); }, () => { flat('M-10 1Q-5 1 0 6Q5 1 10 1Q8 10 0 10Q-8 10 -10 1Z', '#fff3e0'); }],
    wolf: ['#7d86a6', () => { paper('M-10 -2L-11 -16L-1 -9ZM10 -2L11 -16L1 -9Z', '#7d86a6'); }, () => { flat('M-10 1Q-5 0 0 4Q5 0 10 1Q8 10 0 10Q-8 10 -10 1Z', '#dfe3f0'); flat('M-3 5.6L-2 8.4L-1 5.6ZM3 5.6L2 8.4L1 5.6Z', '#fff'); }],
    bunny: ['#fbeff5', () => { paper(ell(-4, -14, 2.7, 8) + ell(4, -14, 2.7, 8), '#fbeff5'); flat(ell(-4, -14, 1.3, 5.5) + ell(4, -14, 1.3, 5.5), '#ffb3c7'); }],
    mouse: ['#b0b7c9', () => { paper(cir(-9, -8, 6) + cir(9, -8, 6), '#b0b7c9'); flat(cir(-9, -8, 3.6) + cir(9, -8, 3.6), '#ffb3c7'); }],
    tiger: ['#ffa726', () => { paper(cir(-7.5, -7.5, 4) + cir(7.5, -7.5, 4), '#ffa726'); }, () => { ink('M0 -9V-6M-3 -8.6L-2.4 -6.4M3 -8.6L2.4 -6.4M-9 -2L-7.4 -1.6M9 -2L7.4 -1.6', '#4e2a10', 1.2); }],
    elephant: ['#90a9c9', () => { paper(ell(-11, -1, 7, 8.5) + ell(11, -1, 7, 8.5), '#90a9c9'); }, null, () => { paper('M-2.2 2Q-3 10 1 14Q5 16 6 12Q3 12 2.4 8L2.2 2Z', '#7f99bb', .7); }],
    sheep: ['#ffe5d0', () => { let s = ''; for (let i = 0; i < 10; i++) s += cir(9 * Math.cos(i * .628), 9 * Math.sin(i * .628) - 1, 4); paper(s, '#ffffff'); }, () => flat(cir(-3, -9, 3) + cir(1, -10, 3) + cir(4.5, -8.6, 2.6), '#fff')],
    chick: ['#ffd54f', () => { paper('M-2 -9Q-4 -14 0 -13Q1 -16 3 -12Q6 -13 3 -9Z', '#ffb300', .8); }, null, () => { paper('M-3 1.4L0 5.4L3 1.4Q0 -.2 -3 1.4Z', '#ff8f00', .5); }],
    bull: ['#8d5a3b', () => { paper('M-8 -6Q-17 -6 -16 -15Q-12 -10 -5 -10ZM8 -6Q17 -6 16 -15Q12 -10 5 -10Z', '#fff0cf'); paper(ell(-11, -2, 4, 2.4) + ell(11, -2, 4, 2.4), '#8d5a3b'); }, () => { flat(ell(0, 5, 6.4, 4.2), '#f3c9a4'); }],
    kid: ['#ffd9b3', null, null],
  };
  function head(x, y, r, kind, mood, t, col) {
    const H = HEAD[kind] || HEAD.kid;
    at(x, y, 0, r / 10, () => { if (H[1]) H[1](); paper(cir(0, 0, 10), col || H[0]); if (H[2]) H[2](); face(0, 0, 1, mood || 'smile', t); if (H[3]) H[3](); });
  }
  // 棍子木偶：脚底在 (x, y)，高约32。o: kind 头、body 衣服颜色、mood、r 倾斜、s 大小、hat、arm 举手(0-1)
  const HATS = {
    crown: () => { paper('M-7 -8L-8.5 -17L-3.6 -12.5L0 -19L3.6 -12.5L8.5 -17L7 -8Z', '#ffca28', .9); flat(cir(0, -11, 1.3), '#ef5350'); },
    pirate: () => { paper('M-13 -6Q-10 -18 0 -18Q10 -18 13 -6Q0 -11 -13 -6Z', '#2b2b38', 1); flat(cir(0, -13, 2.1), '#fff'); },
    fedora: () => { paper('M-13 -5.5Q0 -9 13 -5.5L12.4 -8Q8 -9 7 -10L6 -16Q0 -13.5 -6 -16L-7 -10Q-8 -9 -12.4 -8Z', '#5b4636', 1); flat('M-7 -10Q0 -12 7 -10L6.8 -11.6Q0 -13.6 -6.8 -11.6Z', '#ef5350'); },
    wizard: () => { paper('M-11 -6Q0 -10 11 -6L2 -24Z', '#5e35b1', 1); at(0, -12, .2, .32, () => flat(star(5, 9, 4), '#ffd54f')); },
    helmet: () => { paper('M-10 -3Q-10 -14 0 -14Q10 -14 10 -3L6 -4Q0 -7 -6 -4Z', '#ffb300', 1); paper('M-1 -13Q-2 -20 4 -21Q2 -17 1.4 -13Z', '#ef5350', .7); },
    cap: () => { paper('M-9.5 -4Q-9 -13 0 -13Q9 -13 9.5 -4Q0 -7 -9.5 -4Z', '#e53935', 1); },
    night: () => { paper('M-9.5 -4Q-6 -14 4 -15Q14 -16 15 -6Q10 -10 9.5 -4Q0 -7 -9.5 -4Z', '#4f7fd8', 1); paper(cir(15, -5, 2.2), '#fff', .5); },
  };
  function pup(x, y, o) {
    o = o || {}; const t = o.t || 0;
    at(x, y, (o.r || 0) + Math.sin(t * 9 + x) * .035, o.s || 1, () => {
      flat(box(-.8, -4, 1.6, 40), '#c89b62');
      if (o.arm) { const a = -o.arm * 1.9 + .5; [1, -1].forEach(k => at(6 * k, -12, a * k, 1, () => paper(box(k > 0 ? 0 : -9, -1.7, 9, 3.4, 1.7), o.body || '#42a5f5', .9))); }
      paper('M-8.5 0Q-9 -13 -3.5 -17H3.5Q9 -13 8.5 0Q0 2 -8.5 0Z', o.body || '#42a5f5');
      if (o.mark) txt(o.mark, 0, -7, 8, '#fff', { line: 0 });
      head(0, -24, 9.6, o.kind, o.mood, t, o.skin);
      if (o.hat) at(0, -24, 0, .96, HATS[o.hat]);
    });
  }
  function smiley(x, y, r, mood, t, col) { at(x, y, Math.sin(t * 5 + x) * .16, r / 10, () => { paper(cir(0, 0, 10), col || '#ffd23f'); face(0, 0, 1.12, mood || 'laugh', t); }); }
  // 爆开的一下：p 0→1
  function pow(x, y, r, p, col, word) {
    if (p <= 0 || p >= 1) return;
    c.save(); c.globalAlpha = 1 - ei(p); at(x, y, p * .3, r * back(p * 2.2) / 10, () => { paper(star(10, 12, 7.4), col || '#ffca28'); flat(star(10, 8, 5, .2), '#fff3c4'); }); if (word) txt(word, x, y, r * .8, '#d32f2f'); c.restore();
  }
  // 从一点炸开的纸屑；col 可以是一种颜色或一组
  function spray(x, y, n, p, R, col, d) {
    if (p <= 0 || p >= 1) return;
    for (let i = 0; i < n; i++) { const a = rnd(i + x) * 6.283, v = R * (.35 + .65 * rnd(i * 3 + 1)), q = eo(p); at(x + Math.cos(a) * v * q, y + Math.sin(a) * v * q + 26 * p * p, p * 8 * (rnd(i) - .5) * 2, Math.min(1, (1 - p) * 3), () => flat(d || box(-1.2, -.8, 2.4, 1.6), Array.isArray(col) ? col[i % col.length] : col || PAL[i % 6])); }
  }
  // 彩带雨
  function confetti(t, n) {
    if (t <= 0) return; const H = -S.top + 6, X = S.vw / 2;
    for (let i = 0; i < n; i++) {
      const v = 55 + 50 * rnd(i * 7), y = S.top - 12 + v * (t - rnd(i * 5) * .9); if (y < S.top - 8 || y > 4) continue;
      const x = (rnd(i * 13) * 2 - 1) * X + Math.sin(t * 5 + i) * 4;
      at(x, y, t * 4 + i, [1, Math.cos(t * 11 + i * 2)], () => i % 5 ? flat(box(-1.5, -1, 3, 2, .3), PAL[i % 6]) : ink('M-4 0q2 -4 4 0t4 0', PAL[i % 6], 1.3));
    }
  }
  // 笑脸气球从台下弹上来
  function smiles(t, n) { for (let i = 0; i < n; i++) { const p = t - i * .13; if (p <= 0) continue; const x = ((i + .5) / n - .5) * 92; smiley(x, 14 - (30 + 12 * rnd(i)) * back(p * 1.7) + Math.sin(t * 6 + i) * 2, 7 + 2.5 * rnd(i * 3), i % 3 === 1 ? 'smile' : 'laugh', t, PAL[(i * 2 + 1) % 6] === '#ffb300' ? '#ffd23f' : ['#ffd23f', '#ff8a65', '#81d4fa', '#aed581', '#f48fb1'][i % 5]); } }
  const cloud = (x, y, s, col) => at(x, y, 0, s, () => paper(CLOUD, col || '#fff'));
  const moon = (x, y, r, mood, t) => at(x, y, 0, r / 10, () => { flat(cir(0, 0, 13), 'rgba(255,244,190,.16)'); paper(cir(0, 0, 10), '#ffe9a3'); flat(cir(-5, -6, 1.6) + cir(6, 6, 1.9) + cir(5.6, -6.4, 1), '#f3d27a'); face(0, 0, 1, mood || 'smile', t); });
  const sun = (x, y, r, mood, t) => at(x, y, 0, r / 10, () => { at(0, 0, t * .6, 1, () => paper(star(12, 16, 11), '#ffa726')); paper(cir(0, 0, 10), '#ffd23f'); face(0, 0, 1, mood || 'laugh', t); });
  const tree = (x, y, s, col) => at(x, y, 0, s, () => { paper(box(-1.6, -9, 3.2, 10), '#8d6e4a', .7); paper('M0 -34L9 -20H5L12 -8H-12L-5 -20H-9Z', col || '#2e7d5b'); });
  function hills(cols, y, amp) { cols.forEach((k, i) => { const w = S.vw / 2 + 10, a = amp * (1 - i * .18), b = y + i * 9; paper(`M${-w} 6V${b}Q${-w * .6} ${b - a} ${-w * .15} ${b}T${w * .5} ${b - 3}T${w} ${b}V6Z`, k); }); }
  function stars(n, col) { for (let i = 0; i < n; i++) at((rnd(i * 3) * 2 - 1) * S.vw / 2, S.top * (.25 + .72 * rnd(i * 7 + 2)), rnd(i) * 3, .1 + .16 * rnd(i * 11), () => flat(star(5, 9, 4), col || '#ffeeb0')); }

  // ---------- 剧场 ----------
  let S = null;
  function measure(w, h) {
    const land = w > h * .95, u = land ? h / 138 : Math.min(w / 100, h / 185), fy = h * (land ? .87 : .76);
    return { w, h, land, u, fy, top: -fy / u, bot: (h - fy) / u, vw: w / u, side: land ? Math.max(8, w / u / 2 - 78) : 6.5 };
  }
  // 两片幕布。o: 0 合上 → 1 拉开；y0-y1 上下范围；keep 是拉开后留在两边的宽度
  function drapes(o, y0, y1, keep, t) {
    const X = S.vw / 2, wide = mix(X + 1.5, keep, o), n = Math.max(5, Math.round(X / 9)), fw = wide / n;
    if (wide <= .2) return;
    [-1, 1].forEach(k => {
      c.save(); c.scale(k, 1);
      c.fillStyle = 'rgba(20,0,10,.3)'; c.fillRect(X - wide - 2, y0, 3, y1 - y0);
      for (let i = 0; i < n; i++) {
        const x = X - wide + i * fw + Math.sin(t * 7 + i) * .25 * (1 - Math.abs(o - .5));
        c.fillStyle = '#c2273a'; c.fillRect(x, y0, fw + .4, y1 - y0);
        c.fillStyle = '#e2485a'; c.fillRect(x + fw * .18, y0, fw * .26, y1 - y0);
        c.fillStyle = '#8e1528'; c.fillRect(x + fw * .72, y0, fw * .3, y1 - y0);
      }
      c.fillStyle = '#ffcf5c'; c.fillRect(X - wide, y1 - 5, wide, 1.6); c.fillRect(X - wide, y1 - 2.6, wide, .8);
      c.restore();
    });
  }
  function valance(dy) {
    const X = S.vw / 2, n = Math.max(5, Math.round(S.vw / 20)), w = S.vw / n; c.save(); c.translate(0, dy);
    for (let i = 0; i < n; i++) { const x = -X + i * w; paper(`M${f1(x)} ${f1(S.top - 4)}H${f1(x + w)}V${f1(S.top + 9)}Q${f1(x + w / 2)} ${f1(S.top + 21)} ${f1(x)} ${f1(S.top + 9)}Z`, i % 2 ? '#d5354a' : '#c2273a', 0); ink(`M${f1(x)} ${f1(S.top + 8)}Q${f1(x + w / 2)} ${f1(S.top + 20)} ${f1(x + w)} ${f1(S.top + 8)}`, '#ffcf5c', 1.5); }
    for (let i = 0; i <= n; i++) paper(cir(-X + i * w, S.top + 9, 1.9), '#ffcf5c', 0);
    c.restore();
  }
  function apron() { // 台口：木板、脚灯
    const X = S.vw / 2;
    c.fillStyle = '#8a5a34'; c.fillRect(-X, 0, S.vw, S.bot + 1);
    c.fillStyle = '#a9713f'; c.fillRect(-X, 0, S.vw, 4.5); c.fillStyle = '#6d4426'; c.fillRect(-X, 4.5, S.vw, 1);
    for (let x = -Math.ceil(X / 14) * 14; x < X; x += 14) { c.fillStyle = 'rgba(60,30,10,.25)'; c.fillRect(x, 5.5, .7, S.bot); }
    const g = c.createLinearGradient(0, 6, 0, S.bot); g.addColorStop(0, 'rgba(40,10,40,0)'); g.addColorStop(1, 'rgba(40,10,40,.75)'); c.fillStyle = g; c.fillRect(-X, 5.5, S.vw, S.bot);
    for (let x = -Math.floor(X / 16) * 16; x < X; x += 16) { const q = c.createRadialGradient(x, 0, 0, x, 0, 13); q.addColorStop(0, 'rgba(255,240,170,.6)'); q.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = q; c.fillRect(x - 13, -13, 26, 14); flat(`M${x - 4} 4a4 4 0 0 1 8 0Z`, '#ffcf5c'); }
  }
  // 台下的小动物观众，只看得到后脑勺
  function crowd(t, joy) {
    const n = Math.max(5, Math.round(S.vw / 21)), w = S.vw / n, y = S.land ? S.bot + 1 : Math.min(S.bot - 7, 34);
    for (let i = 0; i < n; i++) {
      const x = -S.vw / 2 + (i + .5) * w, b = joy > 0 ? Math.abs(Math.sin(t * 11 + i * 1.3)) * 5 * joy : Math.sin(t * 2 + i) * .6;
      at(x, y - b, Math.sin(t * 3 + i) * .05, S.land ? .8 : 1.05, () => {
        const k = i % 5, col = ['#4a2a4f', '#3f2650', '#54304a'][i % 3];
        const ear = [cir(-7, -8, 4) + cir(7, -8, 4), 'M-9 -3L-9 -14L-2 -8ZM9 -3L9 -14L2 -8Z', ell(-4, -14, 2.8, 8) + ell(4, -14, 2.8, 8), cir(-9, -8, 5.6) + cir(9, -8, 5.6), 'M-1 -9Q-3 -15 1 -14Q3 -16 3 -9Z'][k];
        flat(ear, col); flat(cir(0, 0, 10) + 'M-14 40Q-14 8 0 8Q14 8 14 40Z', col);
      });
    }
  }
  function sign(name, s, hard) { // 招牌从天上吊下来
    if (s <= 0) return; const ch = [...name], sz = Math.min(12.5, 76 / ch.length), W = ch.length * sz + 9, y = S.top + (S.land ? 25 : 36), dy = (1 - bnc(s * 1.5)) * -52;
    at(0, y + dy, Math.sin(s * 5) * .05 * Math.max(0, 1 - s * .6), 1, () => {
      ink(`M${-W * .36} -9L${-W * .3} -60M${W * .36} -9L${W * .3} -60`, '#f3dfb0', .9);
      paper(box(-W / 2, -9.5, W, 19, 4), hard ? '#3a2350' : '#fff1c9', 1.3); ink(box(-W / 2 + 1.6, -7.9, W - 3.2, 15.8, 3), hard ? '#ffcf5c' : '#f0a93b', .7);
      ch.forEach((k, i) => { const p = s - .28 - i * .05, q = p <= 0 ? 0 : el(p * 1.3); if (q) txt(k, (i - (ch.length - 1) / 2) * sz, Math.sin(s * 5 + i) * .5, sz * .96 * q, hard ? ['#ff7a59', '#ffd23f'][i % 2] : PAL[i % 6], { line: hard ? '#1c0f2b' : '#fff', r: (i % 2 ? 1 : -1) * .05 }); });
    });
  }
  // 高难度游戏：庙会的“大力士”敲锤柱，滑块一路飙上去撞响铃铛
  function striker(s, lv) {
    if (s <= 0) return; const X = S.land ? 60 : 37, H = 66, top = -H - 8, up = 1 - back(s * 3), hit = .45, q = eo((s - hit) / .4) * (lv >= 5 ? 1 : .84), on = s > hit;
    at(X, up * 90 - 7, on && s < hit + .7 ? Math.sin(s * 60) * .012 : 0, 1, () => {
      paper(box(-4.2, top, 8.4, H + 9, 3), '#fff1c9'); flat(box(-1.5, top + 3, 3, H + 2, 1.5), '#5d4037');
      for (let i = 0; i < 5; i++) { const y = -10 - i * H * .21, lit = on && q * H > i * H * .21; at(0, y, 0, lit ? .34 : .24, () => flat(star(5, 9, 4), lit ? ['#8bc34a', '#cddc39', '#ffc107', '#ff7043', '#f44336'][i] : '#c9b48a')); }
      const py = -5 - q * (H - 1);
      if (on && s < 2) at(0, py, 0, 1, () => { const f = .8 + .2 * Math.sin(s * 50); flat(`M-3.4 0Q-3 ${12 * f} 0 ${19 * f}Q3 ${12 * f} 3.4 0Z`, '#ff7043'); flat(`M-1.8 0Q-1.6 ${7 * f} 0 ${11 * f}Q1.6 ${7 * f} 1.8 0Z`, '#ffe082'); });
      paper(box(-4.6, py - 2.4, 9.2, 4.8, 1.6), '#e53935', .8);
      at(0, top - 4, lv >= 5 && s > hit + .3 ? Math.sin(s * 40) * .3 * Math.max(0, 1.4 - s) : 0, 1, () => { paper('M-6 3Q-5 -6 0 -6.5Q5 -6 6 3Z', '#ffcf5c'); flat(cir(0, 4, 1.5), '#8a5a34'); });
      paper(box(-8, -3, 16, 7, 2), '#e53935'); txt('难度', 0, .6, 5.4, '#fff', { line: 0 });
    });
    if (lv >= 5) { pow(X, top - 11, 9, seg(s, hit + .3, hit + .85), '#ffca28'); spray(X, top - 11, 16, seg(s, hit + .3, hit + 1.2), 26); }
  }

  // ---------- 一整场 ----------
  const T = { cl, seg, mix, eo, ei, eio, back, el, bnc, hop, rnd, at, paper, flat, ink, txt, face, head, pup, smiley, pow, spray, confetti, smiles, cloud, moon, sun, tree, hills, stars, cir, ell, box, star, HEART, CLOUD, HATS, PAL,
    get c() { return c; }, get S() { return S; }, ACT };
  const SHOWS = {}; // id → { name, sky:[上,下], set() 布景（只画一次）, play(s) 演出, hard 难度, joy 欢乐, hit 撞击时刻, jaws }
  const layers = { key: '', back: null, front: null };
  function layer(cv, fn) { const k = document.createElement('canvas'); k.width = cv.width; k.height = cv.height; const o = c; c = k.getContext('2d'); c.setTransform(o.getTransform()); fn(); c = o; return k; }
  const blit = k => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(k, 0, 0); c.restore(); };
  // 野兽的上下两排牙。p: 0 张开（看不见）→ 1 咬合
  function jaws(p) {
    if (p <= 0) return; const X = S.vw / 2 + 4, mid = (S.top + S.bot) / 2, half = (S.bot - S.top) / 2 + 24, n = S.land ? 13 : 7, w = 2 * X / n;
    [-1, 1].forEach(k => at(0, mid + k * half * (1 - p), 0, [1, k], () => {
      let g = `M${-X} ${half + 30}V6`, d = ''; for (let i = 0; i < n; i++) { const x = -X + i * w; d += `M${f1(x + .6)} 9Q${f1(x + w * .2)} ${-9 - 3 * (i % 2)} ${f1(x + w / 2)} ${-11 - 3 * (i % 2)}Q${f1(x + w * .8)} ${-9 - 3 * (i % 2)} ${f1(x + w - .6)} 9Z`; g += `Q${f1(x + w / 2)} ${2} ${f1(x + w)} 6`; }
      paper(d, '#fffdf0', .9); paper(g + `V${half + 30}Z`, '#d84f6a', 0); flat(`M${-X} 16Q0 9 ${X} 16V${half + 30}H${-X}Z`, '#5a8f3c');
      for (let i = 0; i < 9; i++) flat(ell((rnd(i) * 2 - 1) * X, 24 + rnd(i * 3) * half, 5, 3.4), '#4a7a30');
    }));
  }
  function draw(cv, id, t, name) {
    const M = SHOWS[id], s = t - ACT0; name = name || M.name;
    c = cv.getContext('2d'); S = measure(cv._w, cv._h); const k = cv.width / cv._w;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(k * S.u, 0, 0, k * S.u, cv.width / 2, S.fy * k);
    if (t < REVEAL) {
      const key = id + cv.width + 'x' + cv.height;
      if (layers.key !== key) {
        layers.key = key;
        layers.back = layer(cv, () => {
          const g = c.createLinearGradient(0, S.top, 0, 0); g.addColorStop(0, M.sky[0]); g.addColorStop(1, M.sky[1]); c.fillStyle = g; c.fillRect(-S.vw / 2, S.top, S.vw, -S.top + 1);
          if (M.set) M.set(); c.fillStyle = M.floor || '#c98f56'; c.fillRect(-S.vw / 2, -7, S.vw, 8); c.fillStyle = 'rgba(70,30,10,.28)'; c.fillRect(-S.vw / 2, -7, S.vw, 1);
        });
        layers.front = layer(cv, apron);
      }
      const hits = (M.hit || []).reduce((a, x) => Math.max(a, s > x ? 1 - (s - x) * 4 : 0), 0);
      c.save(); if (hits) c.translate(Math.sin(t * 90) * 1.6 * hits, Math.cos(t * 77) * 1.6 * hits); // 撞击时台子一震
      blit(layers.back); c.save(); if (S.land) c.scale(.82, .82); else if (M.hard) { c.translate(-5.5, 0); c.scale(.85, .85); } else c.scale(.94, .94); M.play(Math.max(0, s)); c.restore();
      if (M.joy) confetti(s - (M.joyAt || .9), S.land ? 90 : 60);
      if (M.hard) striker(s - .35, M.hard);
      c.restore();
      const g = c.createRadialGradient(0, -50, 30, 0, -50, Math.max(S.vw, -S.top) * .75); g.addColorStop(0, 'rgba(30,5,40,0)'); g.addColorStop(1, 'rgba(30,5,40,.5)'); c.fillStyle = g; c.fillRect(-S.vw / 2, S.top, S.vw, -S.top);
      blit(layers.front); drapes(eio(seg(t, OPEN, .95)), S.top, 3, S.side, t); valance(0);
      sign(name, s - .25, M.hard); crowd(t, seg(s, 1.5, 1.8));
    }
    if (M.jaws) { if (t > SHUT - .5) jaws(t < REVEAL ? ei(seg(t, SHUT - .5, SHUT)) : 1 - eio(seg(t, REVEAL, END))); }
    else if (t >= SHUT) { // 大幕：合上，再拉开露出牌桌
      const o = t < REVEAL ? 1 - eio(seg(t, SHUT, REVEAL - .06)) : eio(seg(t, REVEAL, END));
      drapes(o, S.top - 2, S.bot + 2, -2, t); valance(t < REVEAL ? 0 : -30 * eio(seg(t, REVEAL, END)));
    }
  }
  function size(cv, w, h, dpr) { const k = Math.min(dpr, Math.sqrt(1.5e6 / (w * h))); cv._w = w; cv._h = h; cv.width = Math.round(w * k); cv.height = Math.round(h * k); layers.key = ''; } // 像素封顶，中低端手机也能跑满帧

  // ---------- 播放 ----------
  let cur = null;
  const CSS = '.stage{position:fixed;inset:0;z-index:200;touch-action:none;cursor:pointer;transition:opacity .2s}.stage canvas{display:block;width:100%;height:100%}.stage.go{pointer-events:none}.stage.out{opacity:0;pointer-events:none}.stage i{position:absolute;right:14px;bottom:calc(12px + env(safe-area-inset-bottom));font:13px/1 sans-serif;color:#ffe9b8;opacity:.8;pointer-events:none}.stage.go i{display:none}';
  const showOf = id => { id = String(id || '').replace(/^q_/, ''); return SHOWS[id] ? id : null; };
  // o.fast：再来一局时快放；返回是否真的开演
  function play(gameId, o) {
    const id = showOf(gameId); if (!id) return false; o = o || {};
    if (cur) cur(true);
    if (!document.getElementById('stagecss')) { const st = document.createElement('style'); st.id = 'stagecss'; st.textContent = CSS; document.head.appendChild(st); }
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const box = document.createElement('div'), cv = document.createElement('canvas'), tip = document.createElement('i');
    box.className = 'stage'; box.setAttribute('aria-hidden', 'true'); tip.textContent = '点一下跳过'; box.append(cv, tip); document.body.appendChild(box);
    let t = calm ? ACT0 + 2.2 : 0, last = 0, raf = 0, dead = false, rung = 0; const speed = o.fast ? 1.6 : 1, hit = SHOWS[id].hit || [];
    const stop = now => { if (dead) return; dead = true; cancelAnimationFrame(raf); if (cur === stop) cur = null; if (now) box.remove(); else { box.classList.add('out'); setTimeout(() => box.remove(), 220); } if (o.done) o.done(); };
    cur = stop;
    const step = now => {
      if (dead) return;
      try {
        if (cv._w !== box.clientWidth || cv._h !== box.clientHeight) size(cv, box.clientWidth, box.clientHeight, window.devicePixelRatio || 1); // 转屏、星城大亨整页转90度
        draw(cv, id, t, o.name);
      } catch (e) { console.error(e); return stop(true); } // 特效出错绝不能挡住游戏
      if (calm) { setTimeout(() => stop(), 1200); return; }
      if (last) t += Math.min(.05, (now - last) / 1000) * speed; last = now; // 牌桌加载卡一下也不跳过剧情
      if (hit.length > rung && t - ACT0 > hit[rung]) { rung++; if (navigator.vibrate) try { navigator.vibrate(25); } catch (e) { /* 不支持 */ } }
      if (t > REVEAL + .15) box.classList.add('go'); // 幕布一拉开就能操作
      if (t >= END) return stop(true);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    box.addEventListener('click', e => { e.stopPropagation(); stop(); });
    return true;
  }
  NMC.intro = { play, SHOWS, T, END, showOf, get on() { return !!cur; }, stop: () => { if (cur) cur(true); },
    frame(cv, id, t, w, h, dpr, name) { size(cv, w, h, dpr || 1); draw(cv, id, t, name); } };
})();
