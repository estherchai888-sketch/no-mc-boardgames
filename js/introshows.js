// 开场小剧场的剧本：每款游戏一出。剧场工具在 intro.js。
// 坐标：x 以舞台正中为 0（两边约 ±46），y 以台口地板为 0、往上是负数（演到 -88 左右，再上面是招牌）。
// 单位约等于屏宽的百分之一。play(s) 的 s 是开演后的秒数，演到 2.85 秒收场。
(function () {
  const { SHOWS, T } = NMC.intro;
  const { cl, seg, mix, eo, ei, eio, back, el, bnc, hop, rnd, at, paper, flat, ink, txt, face, head, pup, pow, spray, smiles, cloud, moon, sun, tree, hills, stars, cir, ell, box, star, HEART, HATS, PAL } = T;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI;
  const show = (id, name, sky, o) => { SHOWS[id] = Object.assign({ name, sky }, o); };
  const DAY = ['#5cc3f2', '#d4f1fb'], NIGHT = ['#171b4d', '#4a4a94'], ROOM = ['#f7c873', '#fde9bf'];
  const word = (s, x, y, size, col, p) => { if (p > 0) txt(s, x, y, size * el(p), col); };
  // 说话泡泡：p 0→1 弹出
  const bubble = (x, y, w, p, fn, tail) => { if (p > 0) at(x, y, 0, back(p), () => { paper(box(-w / 2, -9, w, 16, 7) + `M${tail === -1 ? -5 : 1} 6L${tail === -1 ? -9 : 9} 13L${tail === -1 ? 1 : -3} 6Z`, '#fff', .8); fn(); }); };
  const light = (x, w, col) => flat(`M${x * .3} -170L${x - w} -2H${x + w}Z`, col || 'rgba(255,245,180,.28)');
  const spin = (i, n, r, a) => [r * cos(a + i / n * 2 * PI), r * sin(a + i / n * 2 * PI)];
  // 会翻面的牌：a 角度；front/back 画在 -w/2..w/2
  const flip = (x, y, w, h, a, f, b, cf, cb) => at(x, y, 0, [cos(a) || .01, 1], () => { const on = cos(a) >= 0; paper(box(-w / 2, -h / 2, w, h, 2.5), on ? cf : cb); if (!on) T.c.scale(-1, 1); (on ? f : b)(); });
  const stone = (x, y, r, blk, mood, s, rot) => at(x, y, rot || 0, r / 10, () => { paper(cir(0, 0, 10), blk ? '#34343f' : '#fdfbf4'); flat(ell(-3, -6, 3.4, 1.8), blk ? '#666675' : '#fff'); if (mood) { if (blk) flat(ell(0, 1, 7.6, 6.2), '#f4d9bb'); face(0, 0, .95, mood, s); } });

  // ==================== 策略 ====================
  show('land', '星城大亨', ['#ff9a6b', '#ffe3a1'], { hit: [.55, .95, 1.5], joy: 1, joyAt: 1.7,
    set() { sun(26, -64, 9, 'laugh', 0); cloud(-34, -84, .9); cloud(30, -92, .7); hills(['#f4b183', '#8cc07a', '#62a65b'], -26, 14); },
    play(s) { // 高楼平地起：一栋接一栋从地里弹出来，最后主楼冲上天
      const B = [[-39, 15, 40, '#4fc3f7', .3], [36, 16, 46, '#ba68c8', .45], [-24, 15, 58, '#ff8a65', .6], [21, 15, 62, '#4db6ac', .8], [-42, 11, 24, '#fff176', .95], [42, 11, 20, '#f06292', 1.05], [-1, 24, 82, '#ffca28', 1.35]];
      B.forEach(([x, w, h, col, t0], i) => {
        const p = s - t0; if (p <= 0) return; const k = el(p * .95), H = h * k;
        at(x, -3, sin(s * 9 + i) * .012, [1 + (1 - k) * .35, k], () => {
          paper(box(-w / 2, -h, w, h, 1.6), col);
          if (i === 6) { paper(`M${-w / 2 - 2} ${-h}L0 ${-h - 13}L${w / 2 + 2} ${-h}Z`, '#ef5350'); } else paper(box(-w / 2 - 1.5, -h - 2.5, w + 3, 4, 1.5), PAL[i], .7);
          const cols = w > 18 ? 4 : 2, gap = w / cols;
          for (let r = 0; r * 8 < h - 26; r++) for (let q = 0; q < cols; q++) flat(box(-w / 2 + gap * q + gap * .22, -h + 24 + r * 8, gap * .56, 4.6, .6), rnd(i * 9 + r * 5 + q) < seg(s, t0 + .3, t0 + 1.1) ? '#fffde1' : 'rgba(50,30,80,.35)');
          flat(box(-2.6, -6, 5.2, 6, 1.4), 'rgba(60,30,50,.6)');
        });
        face(x, -3 - H + 12 * k, w > 18 ? 1.15 : .72, p < .5 ? 'wow' : 'laugh', s + i);
        if (p < .6) for (let j = 0; j < 6; j++) at(x + (j - 2.5) * w * .3 * (1 + p), -4 - 5 * hop(p / .6), 0, (1 - p / .6) * .42, () => paper(T.CLOUD, '#f3e3c8', .6));
      });
      const p = s - 1.75; if (p > 0) at(-1, -100, s * 2, el(p) * 1, () => paper(star(5, 8, 3.8), '#fff176'));
      for (let i = 0; i < 9; i++) { const q = seg(s, 1.5 + i * .08, 2.3 + i * .08), x = (rnd(i + 2) - .5) * 86; if (q > 0 && q < 1) at(x, -100 + 96 * bnc(q), 0, [cos(s * 9 + i), 1], () => { paper(cir(0, 0, 4), '#ffd23f', .7); txt('★', 0, 0, 4.6, '#e08e00', { line: 0 }); }); }
    } });

  show('bid', '抢分牌', ['#7b3fa0', '#e58fb5'], { hit: [1.05, 1.5],
    set() { for (let i = -5; i < 6; i++) flat(`M0 -50L${i * 34 - 8} -190H${i * 34 + 8}Z`, 'rgba(255,255,255,.12)'); },
    play(s) { // 拍卖会：大家举牌抢，木槌一敲成交
      const n = [7, 12, 15, 9, 3];
      n.forEach((k, i) => { const x = (i - 2) * 19, p = s - .15 - i * .13, up = back(p * 2) * 30 + (k === 15 ? 12 * eo((s - .85) * 3) : -8 * eo((s - 1.1) * 3)); at(x, 32 - up - 6, sin(s * 10 + i) * .1, 1, () => { flat(box(-1.3, 0, 2.6, 40), '#c89b62'); paper(cir(0, -8, 9.4), k === 15 ? '#ffca28' : PAL[(i + 2) % 6]); txt(k, 0, -8, 10, '#fff', { line: '#3b2a3f', w: 7 }); }); });
      const y = -62 + sin(s * 4) * 2;
      at(-18, y, 0, el(s - .1), () => { paper(box(-13, -17, 26, 34, 3), '#fff'); ink(box(-10.5, -14.5, 21, 29, 2), '#43a047', 1); txt('+10', 0, -4, 12, '#2e7d32'); face(0, 8, .7, s > 1.05 ? 'laugh' : 'wow', s); });
      const a = s < .8 ? -.9 * eo((s - .3) * 3) : s < 1.05 ? mix(-.9, .35, ei((s - .8) / .25)) : s < 1.3 ? mix(.35, -.7, eo((s - 1.05) / .25)) : mix(-.7, .35, ei((s - 1.3) / .2));
      at(20, -34, 0, 1, () => { paper(box(-13, 0, 26, 5, 2), '#6d4426'); paper(box(-9, -4, 18, 5, 2), '#8a5a34'); });
      at(46, -44, a, 1, () => { paper(box(-32, -2, 34, 4, 2), '#c89b62'); paper(box(-37, -10, 13, 20, 3), '#a9713f'); flat(box(-37, -6, 13, 2.4) + box(-37, 4, 13, 2.4), '#ffcf5c'); face(-30.5, 0, .55, 'angry', s); });
      pow(17, -42, 10, seg(s, 1.05, 1.4), '#ff8a65'); pow(17, -42, 17, seg(s, 1.5, 2.1), '#ffca28', '成交！'); spray(17, -42, 20, seg(s, 1.5, 2.4), 40);
    } });

  show('bull', '别吃牛头', ['#9adf8f', '#eaf8c8'], { hit: [1.42],
    set() { sun(30, -84, 8, 'laugh', 0); hills(['#a5d66f', '#79b84f'], -20, 10); for (let x = -90; x < 95; x += 15) { paper(box(x, -19, 3.4, 16, 1), '#fff', .3); } flat(box(-100, -15, 200, 2.2), '#fff'); },
    play(s) { // 前五张排好队，第六张一落下，牛冲过来一口吃光
      const eat = seg(s, 1.4, 1.75), run = eio(seg(s, .8, 1.4));
      for (let i = 0; i < 6; i++) { const p = i < 5 ? s - .05 - i * .09 : s - .8, x = -30 + i * 11.5, y = i < 5 ? -13 : -13 - 60 * (1 - bnc(p * 2.2)); if (p <= 0 || (eat > 0 && x < mix(-40, 40, eat))) continue; at(x, y, sin(s * 8 + i) * .06, i < 5 ? back(p * 3) : 1, () => { paper(box(-5.2, -8, 10.4, 16, 1.6), i < 5 ? '#fff' : '#ff8a80', .8); txt([8, 21, 33, 47, 55, 66][i], 0, -2, 6, '#5d4037', { line: 0 }); at(0, 4.4, 0, .22, () => head(0, 0, 10, 'bull', i < 5 ? 'smile' : 'wow', s)); }); }
      const x = eat > 0 ? mix(-34, 6, eo(eat)) : mix(-100, -34, run), big = 1 + .35 * eo((s - 1.75) * 3), dy = eat ? 0 : abs(sin(s * 18)) * 5;
      if (s > .8 && s < 1.7) for (let i = 0; i < 5; i++) at(x - 24 - i * 8, -6 - rnd(i) * 6, 0, .35 + .12 * sin(s * 20 + i), () => paper(T.CLOUD, '#e8d9b0', .6));
      at(x, -30 - dy, eat && eat < 1 ? sin(s * 40) * .05 : 0, [1.75 * big, 1.75 / Math.sqrt(big)], () => { paper(ell(-4, 8, 15, 11), '#8d5a3b', .7); head(0, 0, 10, 'bull', s < 1.4 ? 'angry' : s < 1.8 ? 'wow' : 'laugh', s); });
      pow(x + 4, -26, 18, seg(s, 1.42, 1.95), '#ffca28', '啊呜'); bubble(26, -70, 26, s - 2.05, () => txt('嗝～', 0, -1, 9, '#6d4426', { line: 0 }), -1);
    } });

  show('coup', '宫廷暗斗', ['#6a1b4d', '#c2557a'], { hit: [1.25],
    set() { for (const x of [-38, 38]) { paper(box(x - 5, -96, 10, 92, 1), '#e8d3b0'); paper(box(x - 8, -99, 16, 6, 1) + box(x - 8, -8, 16, 6, 1), '#ffcf5c'); } paper('M-18 -3V-62Q0 -84 18 -62V-3Z', '#ffcf5c'); paper('M-13 -3V-58Q0 -74 13 -58V-3Z', '#a4173c', 0); },
    play(s) { // 大臣们假装乖巧，台边伸出钩子把国王拽走，皇冠归了小猫
      const yank = ei((s - 1.25) / .5), kx = mix(0, 95, yank);
      const hk = mix(80, 9, eio(seg(s, .75, 1.2))) + (yank ? kx : 0);
      if (kx < 90) pup(kx, -14, { kind: 'bear', body: '#c62828', hat: s < 1.25 ? 'crown' : null, mood: s < 1.2 ? 'sleep' : 'wow', t: s, r: yank * .7, s: 1.25 });
      if (s > .7 && hk < 100) at(hk, -34, 0, 1, () => { ink('M80 0H4Q-6 0 -6 -8Q-6 -14 1 -13', '#fffaf0', 5.4); ink('M80 0H4Q-6 0 -6 -8Q-6 -14 1 -13', '#8a5a34', 3); });
      [[-30, 'fox', '#ef6c00'], [30, 'wolf', '#3949ab']].forEach(([x, k, b], i) => { const m = s < .9 ? 'smile' : s < 1.8 ? 'smirk' : 'wow'; pup(x + (x < 0 ? 1 : -1) * 5 * hop((s - .3 - i * .2) * 2), 0, { kind: k, body: b, mood: m, t: s, arm: seg(s, 1.7, 1.9) }); });
      if (s > .15 && s < 1.7) { bubble(-24, -52, 20, s - .3, () => txt('忠心', 0, -1, 7, '#c62828', { line: 0 }), -1); bubble(27, -58, 20, s - .5, () => txt('不是我', 0, -1, 5.6, '#3949ab', { line: 0 }), 1); }
      if (s > 1.5) pup(0, 34 - 34 * back((s - 1.5) * 3), { kind: 'cat', body: '#8e44ad', mood: s < 2 ? 'smile' : 'laugh', t: s, arm: seg(s, 2.05, 2.2) });
      if (s > 1.25) { const p = seg(s, 1.25, 2.02); at(0, mix(-46, -24, p) - 44 * hop(p), p * 12.566, 1.05, HATS.crown); if (s > 2.02) spray(0, -34, 18, seg(s, 2.02, 2.8), 36, ['#ffcf5c', '#fff']); }
    } });

  const GEM = 'M-7 -8H7L11 -2L0 11L-11 -2Z';
  show('gems', '宝石商会', ['#1c6e7d', '#7fd3c5'], { hit: [.6], joy: 1, joyAt: 1.5,
    set() { for (let y = -92; y < -30; y += 24) { paper(box(-42, y + 16, 84, 3, 1), '#a9713f'); for (let i = 0; i < 6; i++) at(-34 + i * 13.6, y + 9, 0, .5, () => paper(i % 2 ? GEM : cir(0, 2, 9), ['#ff8a80', '#b2ebf2', '#ffe082', '#c5e1a5', '#d1c4e9'][(i + abs(y)) % 5], .8)); } },
    play(s) { // 宝箱一开，宝石一颗颗蹦出来排队，猫掌柜数到眼睛发光
      const op = back((s - .5) * 2.4), G = ['#ef5350', '#42a5f5', '#66bb6a', '#ffca28', '#ab47bc'];
      pup(-32, 0, { kind: 'cat', body: '#26706a', hat: 'cap', mood: s < .6 ? 'smile' : s < 1.4 ? 'wow' : 'laugh', t: s, arm: seg(s, 1.4, 1.6) }); pup(33, 0, { kind: 'mouse', body: '#ad1457', mood: s < .6 ? 'smile' : 'laugh', t: s + 1, arm: seg(s, 1.6, 1.8) });
      if (s > .5) for (let i = 0; i < 8; i++) at(0, -20, i * PI / 4 + s * .5, 1, () => flat('M-3 0L-9 -80H9L3 0Z', 'rgba(255,244,170,.22)'));
      at(0, -22, 0, [1, s > .5 ? -1.1 * op + 1 : 1], () => paper('M-19 0V-6Q-18 -15 0 -15Q18 -15 19 -6V0Z', '#a4552a'));
      G.forEach((k, i) => { const p = seg(s, .6 + i * .13, 1.3 + i * .13); if (p <= 0) return; const tx = (i - 2) * 17, ty = -54 - (2 - abs(i - 2)) * 7; at(mix(0, tx, p), mix(-20, ty, eo(p)) - 26 * hop(p) + sin(s * 5 + i) * 1.5, (1 - p) * 9, .3 + .62 * p, () => { paper(GEM, k); flat('M-7 -8H7L4 -2H-4Z', 'rgba(255,255,255,.5)'); flat('M-4 -2H4L0 11Z', 'rgba(255,255,255,.18)'); face(0, 0, .75, p < 1 ? 'wow' : 'laugh', s + i); }); if (p >= 1) at(tx + 7, ty - 9, s * 3, .5 * abs(sin(s * 6 + i)), () => flat(star(4, 9, 2.2), '#fff')); });
      paper(box(-19, -22, 38, 21, 2), '#c0683a'); flat(box(-19, -15, 38, 2.4) + box(-13, -22, 3, 21) + box(10, -22, 3, 21), '#ffcf5c'); paper(box(-4, -18, 8, 9, 2), '#ffcf5c', .6); face(0, -6, .8, s < .5 ? 'sleep' : 'laugh', s);
    } });

  const wave = (y, col, s, k, a) => { const X = T.S.vw / 2 + 24, d = ((s * k * 14) % 24 + 24) % 24; let p = `M${-X - 24 + d} 8V${y}`; for (let x = -X - 24; x < X; x += 24) p += `q6 ${-a} 12 0t12 0`; paper(p + 'V8Z', col, .7); };
  show('skull', '骷髅船长', ['#232b52', '#5b6fa0'], { hard: 4, hit: [.9, 1.75],
    set() { stars(14); },
    play(s) { // 暴风雨里开来海盗船，骷髅船长从甲板蹦出来
      const fl = (s > .9 && s < 1) || (s > 1.75 && s < 1.86); if (fl) flat(box(-200, -200, 400, 200), 'rgba(255,255,230,.55)');
      const roll = sin(s * 3.4) * .13, x = mix(-90, -4, eo(s * 1.1)), y = -16 + sin(s * 3.4 + 1) * 3;
      wave(-22, '#2f5d8c', s, -1, 7);
      at(x, y, roll, 1, () => {
        flat(box(-1.4, -62, 2.8, 60), '#6d4426'); paper('M3 -60Q28 -44 24 -22L3 -20Z', '#f5ead2'); paper('M-3 -56Q-22 -42 -19 -22L-3 -20Z', '#e8d8b4'); paper('M0 -62H-15L-11 -66.5L-15 -71H0Z', '#2b2b38', .7); flat(cir(-6, -66.5, 2), '#fff');
        const j = s - 1.05; if (j > 0) at(6, -8 - 20 * back(j * 2.4), sin(s * 12) * .08, 1.2, () => { paper('M-6 14V6H6V14Z', '#c62828', .7); at(7, 6, -1 + sin(s * 14) * .5, 1, () => { paper('M-1 0Q5 -12 1 -24Q-5 -12 -3 0Z', '#dfe6ee', .7); flat(box(-4, -1, 6, 2.4, 1), '#ffcf5c'); }); paper('M-9 0Q-10 -10 0 -10Q10 -10 9 0Q8 5 5 5V8H-5V5Q-8 5 -9 0Z', '#fffdf2'); flat(ell(-3.8, -1.6, 2.6, 3) + ell(3.8, -1.6, 2.6, 3) + 'M0 1.6L-1.2 4H1.2Z', '#2b2b38'); flat(cir(-3.4, -1.8, .9) + cir(4.2, -1.8, .9), '#ff5252'); ink('M-3 6V7.6M0 6V7.6M3 6V7.6', '#2b2b38', .7); HATS.pirate(); });
        paper('M-28 -10H30L36 -18Q34 10 18 12H-16Q-28 10 -28 -10Z', '#a4632f'); flat('M-27 -5H33L32 -2.6H-26.6Z', '#ffcf5c'); [-14, 0, 14].forEach(k => paper(cir(k, 3.4, 3.2), '#42281a', .5));
      });
      wave(-13, '#3f7db5', s, 1.4, 8); const f = mix(60, -70, seg(s, .3, 2.8)); at(f, -11 + sin(s * 6) * 1.5, 0, 1, () => paper('M-7 5Q-2 -10 5 -10Q3 -2 8 5Z', '#6b7a99')); wave(-6, '#62a8dd', s, -2, 6);
      [[-30, -88, 1.4], [16, -92, 1.7], [44, -84, 1.2]].forEach(([cx, cy, k], i) => { cloud(cx + sin(s * 2 + i) * 3, cy, k, '#6f7899'); face(cx + sin(s * 2 + i) * 3, cy, k * .62, 'angry', s + i); });
      if (s > .85 && s < 1.15) paper('M-32 -80L-40 -60H-33L-38 -42L-24 -64H-31L-26 -80Z', '#ffe94d'); if (s > 1.7 && s < 2.05) paper('M20 -84L12 -64H19L14 -46L28 -68H21L26 -84Z', '#ffe94d');
    } });

  // ==================== 身份 ====================
  show('wolf', '狼人杀', NIGHT, { hard: 4, hit: [1.35],
    set() { stars(20); hills(['#3b3f80', '#2c3068'], -24, 16); [-44, -36, 34, 45].forEach((x, i) => tree(x, -6, .9 + .15 * (i % 2), '#25406b')); },
    play(s) { // 四只“羊”排队回家，有一只羊毛掉了：嗷呜！
      moon(0, mix(-20, -76, eo(s * 1.2)), 13, s < 1.35 ? 'sleep' : 'wow', s);
      const rev = s > 1.35, W = [-32, -14, 6, 25];
      if (rev) at(6, -34, 0, 1, () => { for (let i = 0; i < 3; i++) { const p = ((s - 1.35) * 1.5 + i / 3) % 1; T.c.globalAlpha = 1 - p; ink(cir(0, 0, 8 + 26 * p), '#ffe9a3', 1.4); } T.c.globalAlpha = 1; });
      W.forEach((x, i) => {
        const in0 = mix(-90, 0, eo(s * 1.1 - i * .06)), wolf = i === 2, run = !wolf && rev ? eo((s - 1.45) * 1.4) * (i < 2 ? -13 : 9) : 0, y = -abs(sin(s * 9 + i)) * 3 * (s < 1.1 || (rev && !wolf) ? 1 : 0);
        if (wolf && rev) { pup(x, y, { kind: 'wolf', body: '#4a4f73', mood: 'laugh', t: s, arm: 1, s: 1 + .32 * back((s - 1.35) * 3) }); word('嗷呜～', x - 2, -58, 12, '#ff5252', s - 1.5); }
        else pup(x + in0 + run, y, { kind: 'sheep', body: '#fff', mood: rev ? 'wow' : i === 2 ? 'smirk' : 'smile', t: s + i, arm: rev ? 1 : 0, s: .92 });
        if (wolf && !rev) paper('M' + (x + in0 + 7) + ' -5q9 -1 9 -11q3 9 -7 15Z', '#7d86a6', .7); // 露出来的狼尾巴
      });
      spray(6, -26, 22, seg(s, 1.35, 2.2), 44, '#fff', cir(0, 0, 2.6));
    } });

  show('dual', '三人双身份狼人杀', NIGHT, { hard: 4, hit: [1.6],
    set() { stars(22); hills(['#3b3f80', '#2c3068'], -20, 12); },
    play(s) { // 三个人各举一张双面脸谱，转个不停，停下来谁是狼？
      moon(0, -84, 9, 'smirk', s);
      [-27, 0, 27].forEach((x, i) => {
        const stop = 1.2 + i * .2, a = s < stop ? s * 11 + i : (i === 1 ? PI : 0) + (stop * 11 + i - (i === 1 ? PI : 0)) % (2 * PI) * (1 - eo((s - stop) * 4)) * .2;
        const y = back(s * 2 - i * .2) * 40 - 40, up = i === 1 && s > 1.6;
        pup(x, -y * .8 - (up ? 0 : 0), { kind: 'kid', skin: ['#ffd9b3', '#f3c39a', '#ffe3c8'][i], body: ['#ef5350', '#42a5f5', '#66bb6a'][i], mood: s > 1.6 ? 'wow' : 'smile', t: s, arm: 1, hat: 'night', s: .9 });
        flip(x, -58 - y * .8 + sin(s * 4 + i) * 1.5, 22, 26, a, () => { head(0, -2, 7.6, 'kid', 'smile', s, '#ffd9b3'); txt('好人', 0, 9.4, 5, '#2e7d32', { line: 0 }); }, () => { head(0, -1, 7.4, 'wolf', 'laugh', s); txt('狼', 0, 9.4, 5.4, '#c62828', { line: 0 }); }, '#fff8df', '#d7c8ee');
      });
      pow(0, -58, 20, seg(s, 1.6, 2.1), '#ff7043'); word('？', -27, -84, 13, '#ffd23f', s - 1.9); word('？', 27, -84, 13, '#ffd23f', s - 2);
    } });

  show('onenight', '一夜狼人', NIGHT, { hit: [1.95],
    play(s) { // 一夜就这么长：月亮滚下去，太阳蹦上来，床底下露馅
      const d = seg(s, 1.55, 2.05); if (d) { T.c.globalAlpha = d; flat(box(-300, -260, 600, 262), '#ffd08a'); T.c.globalAlpha = 1; } if (d < 1) { T.c.globalAlpha = 1 - d; stars(22); T.c.globalAlpha = 1; }
      const a = eio(seg(s, .1, 1.75)); moon(-40 + 82 * a, -52 - 34 * sin(a * PI) + 60 * ei(seg(s, 1.45, 1.8)), 9, 'sleep', s); if (s > 1.6) sun(-26, 6 - 78 * back((s - 1.6) * 1.7), 11, 'laugh', s);
      hills(d > .5 ? ['#a5d66f'] : ['#33377a'], -20, 10); flat(box(-300, -7, 600, 9), '#c98f56');
      at(22, -66, sin(s * 30) * .03 * (s > 1.9 ? 1 : 0), 1, () => { paper(cir(-9, -11, 4) + cir(9, -11, 4), '#ef5350'); paper(cir(0, 0, 13), '#fff8df'); for (let i = 0; i < 12; i++) flat(cir(...spin(i, 12, 10, 0), .8), '#5d4037'); at(0, 0, eio(seg(s, .1, 1.9)) * 18.85, 1, () => flat(box(-.9, -9, 1.8, 10, .9), '#e53935')); at(0, 0, eio(seg(s, .1, 1.9)) * 3.6, 1, () => flat(box(-1.1, -6, 2.2, 7, 1), '#33213a')); });
      at(-4, 0, 0, 1, () => { // 床
        const w = s > .7 && s < 1.5 ? back((s - .7) * 4) : 1 - eo((s - 1.5) * 5), up = s > 1.95; if (!up && w > 0 && s > .7) at(20 + 12 * w, -12, .2, .78, () => head(0, 0, 10, 'wolf', 'smirk', s));
        if (up) pup(27, 0, { kind: 'wolf', body: '#4a4f73', mood: 'wow', t: s, arm: 1, s: .95 });
        paper(box(-36, -34, 5, 32, 2), '#8a5a34'); paper(box(20, -24, 5, 22, 2), '#8a5a34'); paper(box(-34, -16, 56, 8, 2), '#a9713f'); paper(box(-31, -24, 17, 9, 4), '#fff');
        at(-20, up ? -36 : -27, up ? 0 : -.15, .86, () => { head(0, 0, 10, 'bunny', up ? 'wow' : 'sleep', s); HATS.night(); }); paper(`M-14 -14Q-10 ${-29 + sin(s * 4) * 1.5} 4 -26Q22 -25 21 -10H-14Z`, '#ef7f9d'); [-6, 4, 14].forEach((x, i) => at(x, -18 + i % 2 * 3, 0, .22, () => flat(star(5, 9, 4), '#ffe082')));
      });
      if (s < 1.6) for (let i = 0; i < 3; i++) { const p = (s * .8 + i / 3) % 1; T.c.globalAlpha = 1 - p; txt('Z', -12 + p * 12, -46 - p * 24, 5 + p * 6, '#cfe0ff', { line: 0 }); T.c.globalAlpha = 1; } else word('天亮啦', 2, -48, 11, '#e65100', s - 2.05);
    } });

  show('letter', '密信', ['#f58fa9', '#ffe0d4'], { hit: [1.15], joy: 1, joyAt: 1.6,
    set() { cloud(-30, -88, 1); cloud(34, -76, .8); [[-26, 34], [26, 34], [0, 52]].forEach(([x, h]) => { paper(box(x - 9, -h - 4, 18, h, 1), '#fbe3ea'); paper(`M${x - 11} ${-h - 4}L${x} ${-h - 22}L${x + 11} ${-h - 4}Z`, '#8e6bbf'); flat(`M${x - 3} ${-h + 12}V${-h + 6}Q${x} ${-h + 1} ${x + 3} ${-h + 6}V${-h + 12}Z`, '#7a4a86'); }); hills(['#8ccf8a'], -10, 5); },
    play(s) { // 长翅膀的信躲过卫兵飞进来，打开是一颗大爱心
      const p = eio(s / 1.1), x = mix(-70, 0, p), y = -42 - 26 * sin(p * PI * 1.5) + sin(s * 5) * 1.5, op = back((s - 1.2) * 2.4);
      [[-34, '#c62828'], [34, '#1565c0']].forEach(([gx, b], i) => pup(gx, 0, { kind: i ? 'bear' : 'mouse', body: b, hat: 'helmet', mood: s < 1.2 ? 'wow' : 'laugh', t: s + i, arm: s < 1.2 ? .8 : 0, r: s < 1.1 ? (x - gx) * .004 : 0 }));
      at(x, y, (1 - p) * sin(s * 9) * .3, 1.15, () => {
        const w = sin(s * 24) * .5; [-1, 1].forEach(k => at(15 * k, -5, k * w, [k, 1], () => paper('M0 0Q8 -14 20 -12Q17 -7 18 -5Q14 -2 13 1Q6 5 0 4Z', '#fff', .7)));
        paper(box(-18, -11, 36, 24, 2), '#fbe6c0'); if (op > 0) { paper('M-18 -10L0 -27L18 -10Z', '#efc98d'); at(0, -8 - 26 * op, sin(s * 6) * .08, op * 1.55, () => { paper(HEART, '#ef3f61'); face(0, -3, .75, 'laugh', s); }); }
        paper('M-18 13V-10L0 4L18 -10V13Z', '#fff3d6', .6); if (op <= 0) { paper('M-18 -11H18L0 5Z', '#f3d29c', .6); } at(0, 5, 0, .42, () => { paper(cir(0, 0, 10), '#c62828'); at(0, 0, 0, .7, () => flat(HEART, '#ff8a80')); });
      });
      for (let i = 0; i < 10; i++) { const q = seg(s, 1.3 + i * .05, 2.6 + i * .05); if (q > 0 && q < 1) at((rnd(i) - .5) * 84 * eo(q * 2), -56 - 50 * q * rnd(i + 5) + 10 * q, sin(s * 6 + i) * .4, .3 + .25 * rnd(i * 3), () => paper(HEART, ['#ef3f61', '#ff8a80', '#fff'][i % 3], .8)); }
    } });

  // 森林之战：走进猛兽之嘴
  show('forest', '森林之战', ['#0f3b2e', '#2f7a4a'], { hard: 5, jaws: 1, hit: [1.0, 2.35], floor: '#5b7a3a',
    set() { hills(['#1f5a3d', '#174a33'], -40, 18); [-46, -30, 28, 46].forEach((x, i) => tree(x, -8, 1.5 + .3 * (i % 2), ['#1c5b3f', '#236b45'][i % 2])); },
    play(s) { // 草丛里亮起一双眼，巨兽张嘴，小动物排队走进去，镜头跟着冲进喉咙
      const zoom = 1 + 5.2 * ei(seg(s, 1.75, 2.8)), op = back((s - 1) * 1.8) * (s > 1 ? 1 : 0);
      T.c.save(); T.c.translate(0, -30); T.c.scale(zoom, zoom); T.c.translate(0, 30 + 6 * seg(s, 1.8, 2.5));
      const up = eo((s - .55) * 1.8), hy = mix(24, -48, up);
      if (s < .75) { const b = s > .2 && !(s > .36 && s < .42); if (b) [[-9], [9]].forEach(([x]) => { flat(ell(x, -26, 5, 3.4), '#ffe94d'); flat(ell(x, -26, 1.2, 3.2), '#22301c'); }); }
      if (up > 0) at(0, hy, sin(s * 30) * .02 * (s < 1.6 ? 1 : 0), 1, () => {
        paper('M-34 -14L-40 -46L-14 -32ZM34 -14L40 -46L14 -32Z', '#b8482f'); flat('M-32 -18L-36 -38L-20 -30ZM32 -18L36 -38L20 -30Z', '#7a2a25');
        for (let i = 0; i < 14; i++) { const [x, y] = spin(i, 14, 37, 0); at(x, y, i / 14 * 2 * PI + PI / 2, 1, () => paper('M-10 6L0 -11L10 6Z', '#8f3423', .8)); }
        paper(ell(0, 0, 38, 34), '#d9603b'); ink('M-6 -31V-22M0 -33V-22M6 -31V-22M-36 -6L-28 -5M36 -6L28 -5', '#7a2a25', 2.4);
        [-1, 1].forEach(k => { paper(ell(15 * k, -15, 8, 7.4), '#ffe94d', .8); flat(ell(15 * k - k * 1.5, -13.6, 2, 5.6), '#22301c'); paper(`M${5 * k} ${-19}L${26 * k} ${-27}L${25 * k} ${-21}L${7 * k} ${-14}Z`, '#7a2a25', 0); }); flat(ell(0, -4, 5, 3), '#4a1a1a'); flat(cir(-2, -5, 1), '#fff');
        const h = mix(2, 19, op), w = mix(20, 25, op); paper(ell(0, 13, w, h), '#4a0f1f', .8); if (op > .05) {
          T.c.save(); T.c.clip(new Path2D(ell(0, 13, w, h))); flat(ell(0, 13, w * .66, h * .74), '#2a0712'); flat(ell(0, 13, w * .36, h * .44), '#0d0208'); flat(`M-14 40Q-13 ${17 + sin(s * 8)} 0 18Q13 17 14 40Z`, '#ff6f86'); flat('M-1 40Q-.4 26 0 22Q.4 26 1 40Z', '#d84f6a');
          let u = '', d = ''; for (let i = -3; i <= 3; i++) { const e = 13 - h * Math.sqrt(1 - i * i / 13), f = 13 + h * Math.sqrt(1 - i * i / 13), z = abs(i) === 2 ? 12 : 7; u += `M${i * 6.6 - 3.4} ${e - 2}L${i * 6.6} ${e + z * op}L${i * 6.6 + 3.4} ${e - 2}Z`; if (abs(i) > 1) d += `M${i * 6.6 - 3} ${f + 2}L${i * 6.6} ${f - 7 * op}L${i * 6.6 + 3} ${f + 2}Z`; } paper(u + d, '#fffdf0', .4); T.c.restore();
        }
      });
      T.c.restore();
      const go = eio(seg(s, 1.25, 2.3)); // 小动物提着灯笼往嘴里走
      [['elephant', '#5c6bc0'], ['tiger', '#ef5350'], ['mouse', '#ffca28']].forEach(([k, b], i) => { const g = cl(go * 1.25 - i * .1), z = 1 - .72 * g; if (g < 1) pup(mix((i - 1) * 27, (i - 1) * 4, g), mix(4, -26, g) - abs(sin(s * 12 + i)) * 2 * z + (1 - eo(s * 3)) * 40, { kind: k, body: b, mood: s < .7 ? 'smile' : 'wow', t: s + i, s: .82 * z }); });
      const bx = eo((s - .1) * 1.6) * 26; [-1, 1].forEach(k => at(k * (34 + bx * (zoom > 1 ? zoom : 1)), 2, 0, [k, 1], () => { paper('M-24 6Q-26 -22 -12 -26Q-10 -44 6 -38Q18 -52 30 -34L46 6Z', '#2f8a4c'); paper('M-14 6Q-12 -14 2 -12Q12 -26 24 -12L34 6Z', '#4caf60', .7); }));
      if (s > 1 && s < 1.9) word('嗷！', 0, -92, 17, '#ff5252', s - 1);
    } });

  show('lockdown', '禁闭逃杀', ['#3b4256', '#7b8399'], { hard: 5, hit: [.75, 1.45], floor: '#6b7280',
    set() { for (let r = 0; r < 14; r++) for (let q = -9; q < 9; q++) if (rnd(r * 31 + q) > .72) flat(box(q * 14 + (r % 2) * 7, -r * 11 - 14, 12, 8, 1), 'rgba(255,255,255,.09)'); },
    play(s) { // 警报一响，铁栏杆砸下来，大锁一扣；毒气爬过来，钥匙自己长腿跑了
      const al = s > .35, g = eo((s - 1.1) * .9);
      if (al) [0, PI].forEach(a => at(0, -92, s * 5 + a, 1, () => flat('M0 0L-150 -46V46Z', 'rgba(255,60,60,.26)')));
      [[-26, 'fox', '#fb8c00'], [0, 'bunny', '#ec407a'], [26, 'bear', '#7e57c2']].forEach(([x, k, b], i) => pup(x + (al ? sin(s * 34 + i) * .8 : 0), -2, { kind: k, body: b, mark: i + 1, mood: s < .4 ? 'smile' : s < 1.5 ? 'wow' : 'sad', t: s + i, arm: al && s < 1.5 ? 1 : 0, s: 1.05 }));
      const by = -92 * (1 - bnc((s - .5) * 2.4)) * (s > .5 ? 1 : 1.2); if (s > .5) at(0, by, 0, 1, () => { for (let x = -45; x <= 45; x += 12.8) paper(box(x - 1.7, -82, 3.4, 80, 1.6), '#c3cad8', .7); paper(box(-49, -84, 98, 6, 2) + box(-49, -46, 98, 4, 2) + box(-49, -8, 98, 6, 2), '#99a2b6', .8); });
      at(0, -92, 0, 1, () => { paper('M-8 6V-2Q-7 -10 0 -10Q7 -10 8 -2V6Z', al && sin(s * 20) > 0 ? '#ff5252' : '#c62828'); face(0, -1, .55, al ? 'angry' : 'sleep', s); paper(box(-11, 5, 22, 4, 1.5), '#4b5268', .6); });
      if (s > 1.2) { const p = seg(s, 1.2, 1.45); at(0, mix(-120, -42, ei(p)), 0, [1.5, 1.5 + .4 * hop((s - 1.45) * 5)], () => { ink('M-6 -6V-12Q-6 -19 0 -19Q6 -19 6 -12V-6', '#fffaf0', 5.4); ink('M-6 -6V-12Q-6 -19 0 -19Q6 -19 6 -12V-6', '#8f98ad', 3.2); paper(box(-11, -8, 22, 19, 4), '#ffb300'); face(0, 1, .95, 'smirk', s); }); pow(0, -42, 24, seg(s, 1.45, 1.8), '#ff7043'); }
      if (s > 1.1) for (let i = 0; i < 8; i++) { const k = i % 2 ? 1 : -1, x = k * mix(80, 30 + 14 * (i >> 1) - 6, g), y = -8 - (i >> 1) * 10; cloud(x + sin(s * 3 + i) * 2, y, 1 - .08 * i, '#9bd65e'); if (i < 4) face(x + sin(s * 3 + i) * 2, y, .62, 'smirk', s + i); }
      if (s > 1.6) { const x = mix(4, 74, ei((s - 1.7) / 1.1)); at(x, -6 - abs(sin(s * 20)) * 3, .1, 1, () => { ink(`M-2 4L${-4 + sin(s * 30) * 3} 8M2 4L${4 - sin(s * 30) * 3} 8`, '#33213a', 1); paper(cir(0, -3, 6.5) + box(5, -5, 13, 3.4, 1) + box(13, -3, 2.4, 5) + box(16, -3, 2, 4), '#ffe082', .7); face(0, -3, .6, 'laugh', s); }); }
    } });

  // ==================== 推理 ====================
  show('coda', '数字密码', ['#3a4a9f', '#a9b9f2'], { hit: [1.75],
    set() { for (let i = 0; i < 26; i++) txt(Math.floor(rnd(i) * 12), (rnd(i * 3) - .5) * T.S.vw, T.S.top * rnd(i * 5 + 1), 8 + 8 * rnd(i * 7), 'rgba(255,255,255,.13)', { line: 0, r: rnd(i) - .5 }); },
    play(s) { // 黑白数字牌按大小站队，中间那张死活不肯说，放大镜一照就现形
      const N = [2, 4, '?', 9, 11];
      N.forEach((k, i) => { const x = (i - 2) * 17.6, p = seg(s, .05 + i * .12, .6 + i * .12), q = i === 2, a = q ? eio(seg(s, 1.5, 1.8)) : 0, jump = q ? hop((s - 1.75) * 2.2) * 8 : hop((s - 1.85 - abs(i - 2) * .08) * 2.4) * 9, blk = i % 2 === 0, y = -18 - jump - 50 * (1 - bnc(p));
        if (p > 0) at(x, y, q && s < 1.5 ? sin(s * 26) * .05 : 0, [cos(a * PI * 2), q ? 1.18 : 1], () => { paper(box(-7.4, -15, 14.8, 30, 3), blk ? '#2c2c3a' : '#fffdf5'); txt(q && a > .5 ? 7 : q && s > .7 && s < 1.5 ? Math.floor(s * 22) % 12 : k, 0, -5, 11, blk ? '#ffd23f' : '#3a4a9f', { line: 0 }); if (blk) flat(ell(0, 7, 6, 4.6), '#f4d9bb'); face(0, 7, .62, q ? (s < 1.5 ? 'smirk' : s < 1.8 ? 'wow' : 'laugh') : s > 1.8 ? 'laugh' : 'smile', s + i); }); });
      const m = eio(seg(s, .5, 1.1)), mx = mix(70, 0, m) + (s < 1.5 && m === 1 ? sin(s * 7) * 4 : 0), out = ei(seg(s, 1.9, 2.3)); at(mx + out * 34, -46 - out * 24, -.4, 1, () => { flat(box(-2, 12, 4, 22, 2), '#fffaf0'); paper(box(-1.8, 13, 3.6, 21, 1.8), '#a9713f', .5); ink(cir(0, 0, 13), '#fffaf0', 5); ink(cir(0, 0, 13), '#e0a12e', 3); flat(cir(0, 0, 11.5), 'rgba(200,240,255,.35)'); face(0, 0, 1, 'smile', s); });
      pow(0, -52, 16, seg(s, 1.75, 2.15), '#ffca28'); word('猜中！', 0, -66, 13, '#ff5252', s - 1.9); spray(0, -40, 22, seg(s, 1.8, 2.7), 46);
    } });

  const robot = (x, col, s, mood, k) => at(x, 0, sin(s * 9 + x) * .04, 1, () => { flat(box(-.8, -4, 1.6, 40), '#c89b62'); ink('M0 -40V-48', '#6b7280', 1.4); paper(cir(0, -49, 2.6), sin(s * 22) > 0 ? '#ff5252' : '#ffca28', .6); paper(box(-9, -20, 18, 19, 3), col); flat(box(-5.6, -16, 11.2, 8, 1.4), '#fff8df'); for (let i = 0; i < 3; i++) flat(cir(-3.4 + i * 3.4, -12, 1), PAL[(i + Math.floor(s * 8)) % 6]); paper(box(-11, -40, 22, 18, 4), '#dfe6ee'); paper(box(-13.4, -34, 3, 7, 1) + box(10.4, -34, 3, 7, 1), col, .5); face(0, -31, 1, mood, s); at(k * 9, -15, k * (.3 + .5 * abs(sin(s * 14))), 1, () => paper(box(k > 0 ? 0 : -11, -1.6, 11, 3.2, 1.6), '#dfe6ee', .6)); });
  show('decode', '密码电报', ['#223a5e', '#6fa3b8'], { hard: 4, hit: [1.7],
    set() { stars(8); for (const x of [-46, 46]) { paper(box(x - 1.4, -84, 2.8, 80), '#7a5230', .6); paper(box(x - 8, -78, 16, 2.6, 1), '#7a5230', .6); } ink('M-46 -78Q0 -62 46 -78M-46 -76Q0 -56 46 -76', '#1a2338', .7); },
    play(s) { // 两个机器人嘀嘀嗒嗒发报，三位密码滚啊滚，咔哒对上
      robot(-31, '#ef6c4d', s, s < 1.7 ? 'smile' : 'laugh', 1); robot(24, '#3d8bd4', s + .4, s < 1.7 ? 'wow' : 'laugh', -1);
      for (let i = 0; i < 9; i++) { const p = (s * .9 + i / 9) % 1, x = mix(-20, 14, p); if (s > .25) { const y = -28 - 12 * sin(p * PI); i % 3 ? flat(cir(x, y, 1.5), '#ffe082') : flat(box(x - 3, y - 1.3, 6, 2.6, 1.3), '#ffe082'); } }
      at(-3, -70, 0, back((s - .3) * 2), () => { paper(box(-27, -13, 54, 25, 5), '#5d4037'); [3, 1, 4].forEach((k, i) => { const st = .95 + i * .37, ok = s > st, r = (s * 13 + i * 3) % 4; at((i - 1) * 16.4, 0, 0, ok ? 1 + .25 * hop((s - st) * 4) : 1, () => { paper(box(-7, -10, 14, 19, 2), ok ? '#fff176' : '#fff', .6); T.c.save(); T.c.clip(new Path2D(box(-7, -10, 14, 19, 2))); if (ok) txt(k, 0, 0, 14, '#d32f2f', { line: 0 }); else [0, 1].forEach(j => txt(1 + (Math.floor(r) + j) % 4, 0, (j - r % 1) * 18, 13, '#5d4037', { line: 0 })); T.c.restore(); }); }); });
      if (s > 1.7) { word('破译！', -3, -46, 11, '#ffd23f', s - 1.75); spray(-3, -70, 24, seg(s, 1.7, 2.6), 46); }
    } });

  show('undercover', '谁是卧底', ['#4b2f7f', '#b48be0'], { hit: [1.55],
    set() { stars(12, '#e8d4ff'); },
    play(s) { // 一排小鸡，聚光灯扫来扫去，有一只尾巴不太对
      const rev = s > 1.55, lx = rev ? 11 : 34 * sin(s * 3.4 + 2.2); light(lx, 15);
      [-33, -11, 11, 33].forEach((x, i) => { const bad = i === 2, y = 34 * (1 - back((s - i * .08) * 2.4)), nerv = bad && !rev ? sin(s * 40) * .6 * seg(s, .7, 1.4) : 0;
        if (bad) paper(`M${x + 6} ${y - 4}Q${x + 20} ${y - 6} ${x + 15} ${y - 24}Q${x + 11} ${y - 14} ${x + 5} ${y - 11}Z`, '#f4733a', .8);
        if (bad && rev) { pup(x, y, { kind: 'fox', body: '#ffb300', mood: s < 2 ? 'wow' : 'laugh', t: s, arm: 1, s: 1 + .2 * back((s - 1.55) * 3) }); const p = s - 1.55; at(x + 26 * p, -28 - 70 * p + 120 * p * p, p * 7, .96, () => { paper('M-10 0Q-10 -10 0 -10Q10 -10 10 0Z', '#ffd54f'); paper('M-3 -2L0 2.6L3 -2Q0 -4 -3 -2Z', '#ff8f00', .5); }); }
        else pup(x + nerv + (rev ? (i < 2 ? -5 : 5) * eo((s - 1.6) * 3) : 0), y - (rev ? abs(sin(s * 12 + i)) * 4 : 0), { kind: 'chick', body: '#ffb300', mood: rev ? 'wow' : bad ? 'flat' : 'smile', t: s + i, arm: rev ? 1 : 0 });
        if (!rev) word('？', x, -48 - abs(sin(s * 5 + i)) * 4, 9, ['#ffd23f', '#81d4fa', '#ff8a80', '#aed581'][i], s - .5 - i * .1); });
      pow(11, -28, 24, seg(s, 1.55, 1.95), '#ff7043'); word('就是它！', 0, -68, 14, '#ffd23f', s - 1.8);
    } });

  const fruit = k => { if (k) { paper('M0 -10Q5 -10 5 -4Q12 2 8 8Q0 15 -8 8Q-12 2 -5 -4Q-5 -10 0 -10Z', '#c6d94a'); } else paper('M0 -7Q6 -11 10 -5Q13 3 6 10Q3 12 0 10Q-3 12 -6 10Q-13 3 -10 -5Q-6 -11 0 -7Z', '#ef5350'); ink('M0 -8Q0 -13 3 -15', '#6d4426', 1.4); flat('M1 -11Q6 -17 10 -13Q6 -9 1 -11Z', '#66bb6a'); };
  show('samediff', '同词还是异词', ['#ffb14a', '#fff0b8'], { hit: [1.2], joy: 1, joyAt: 1.6,
    set() { for (let i = 0; i < 16; i++) flat(cir((rnd(i) - .5) * T.S.vw, T.S.top * rnd(i * 5), 4 + 4 * rnd(i * 3)), 'rgba(255,255,255,.3)'); },
    play(s) { // 两个礼盒同时打开，乍看一样，再看……不一样！
      const op = back((s - 1) * 2.2) * (s > 1 ? 1 : 0), E = s < 1.5;
      [[-25, '#42a5f5', '#fff176', 'cat'], [25, '#ec407a', '#aed581', 'bunny']].forEach(([x, c1, c2, k], i) => {
        const sh = s < 1 ? sin(s * 34 + i) * .05 * seg(s, .3, 1) : 0, y = -70 * (1 - bnc(s * 1.8 - i * .15));
        if (op) at(x, -20 - 27 * op, sin(s * 5 + i * 2) * .12, 1.05, () => { fruit(i); face(0, 2, .85, E ? 'smile' : i ? 'laugh' : 'wow', s + i); });
        at(x, y, sh, 1, () => { paper(box(-15, -23, 30, 22, 2), c1); flat(box(-3, -23, 6, 22), c2); face(0, -11, .8, s < 1 ? 'smile' : 'laugh', s + i); at(op * 17 * (i ? 1 : -1), -24 - op * 5, op * (i ? 1 : -1) * 1, 1, () => { paper(box(-17, -5, 34, 7, 2), c1); flat(box(-3, -5, 6, 7), c2); paper('M0 -5Q-12 -16 -11 -7Q-9 -3 0 -5Q9 -3 11 -7Q12 -16 0 -5Z', c2, .7); }); });
      });
      if (s > 1.1) at(0, -48, 0, el((s - 1.1) * 1.4) * (1 + .5 * hop((s - 1.5) * 3)), () => { paper(cir(0, 0, 9.5), E ? '#66bb6a' : '#ef5350'); flat(box(-5.4, -3.8, 10.8, 2.6, 1) + box(-5.4, 1.2, 10.8, 2.6, 1), '#fff'); if (!E) ink('M4 -7L-4 7', '#fff', 2.2); });
      word('同？', -27, -74, 14, '#2e7d32', s - .35); word('异？', 27, -74, 14, '#d32f2f', s - .55);
    } });

  const bush = (x, y, s, mood, legs, t) => at(x, y, 0, s, () => { if (legs) ink(`M-6 -4L${-7 + sin(t * 18) * 4} 5M6 -4L${7 - sin(t * 18) * 4} 5`, '#5b4636', 3); paper('M-20 0Q-25 -13 -13 -15Q-12 -27 0 -24Q13 -28 13 -15Q25 -13 20 0Z', '#4caf60'); [[-11, -7], [7, -17], [13, -6]].forEach(([a, b]) => flat(cir(a, b, 1.7), '#ef5350')); flat(ell(0, -10, 9.6, 5.4), '#1f5a3d'); face(0, -9.6, .82, mood, t); });
  const spy = two => ({ hit: [1.75],
    set() { cloud(-28, -90, .9); hills(['#9ccf7d'], -14, 6); paper('M-44 -8L-26 -44L-8 -8Z', '#e8c46a'); paper('M-26 -44L-8 -8H-20Z', '#cfa548', 0); paper(box(30, -56, 10, 48, 1), '#fff'); flat(box(30, -48, 10, 7) + box(30, -32, 10, 7) + box(30, -16, 10, 7), '#ef5350'); paper('M28 -56H42L35 -67Z', '#ef5350'); at(6, -30, 0, 1, () => paper('M-3 -24L-4 -4L-12 23H-6Q0 6 6 23H12L4 -4L3 -24L0 -34Z', '#8d8fb0')); },
    play(s) { // 间谍踮着脚溜进来，草丛长了腿，跟着他走
      const x = s < 1.2 ? mix(-62, 6, eio(s / 1.2)) : 6, seen = s > 1.75, bx = two ? 36 : mix(-88, -26, eio((s - .35) / 1.2));
      const fx = mix(50, 6, eio(seg(s, 1, 1.7))) + (seen ? 0 : sin(s * 5) * 14); light(fx, 13, 'rgba(255,250,200,.4)');
      pup(x, -abs(sin(s * 11)) * 3 * (s < 1.2 ? 1 : 0), { kind: 'cat', body: '#6b5444', hat: 'fedora', mood: seen ? 'wow' : 'smirk', t: s, arm: seen ? 1 : 0, r: s < 1.2 ? .12 : 0, s: 1.12 });
      bush(bx, -abs(sin(s * 11 + 1)) * 3 * (!two && s > .35 && s < 1.5 ? 1 : 0), 1, seen ? 'laugh' : 'smirk', !two && s > .35 && s < 1.55, s); if (two) bush(-34, 0, 1, s % 1 < .5 ? 'smirk' : 'smile', false, s + 1);
      if (!seen) ['？', '？', '？'].forEach((k, i) => word(k, -22 + i * 22, -76 - abs(sin(s * 4 + i)) * 5, 11, PAL[i], s - .4 - i * .15)); else { word('！', x, -54, 16, '#ff3d3d', s - 1.75); word('你在哪儿？', 0, -78, 12, '#3949ab', s - 1.9); }
    } });
  show('spy', '地点间谍', DAY, spy(false)); show('spy2', '地点间谍·两人版', DAY, spy(true));

  show('moqi', '默契大考验', ['#ff9fb5', '#ffe9c7'], { hit: [1.6], joy: 1, joyAt: 1.65,
    set() { for (let i = 0; i < 14; i++) at((rnd(i) - .5) * T.S.vw, T.S.top * rnd(i * 5 + 2), rnd(i) - .5, .5 + .4 * rnd(i * 3), () => flat(HEART, 'rgba(255,255,255,.35)')); },
    play(s) { // 两个人脑袋里同时冒出同一样东西，啪！击掌
      const I = [() => at(0, 0, 0, .55, () => paper(star(5, 11, 5), '#ffca28', .8)), () => at(0, 0, 0, .5, () => fruit(0)), () => at(0, 0, 0, .55, () => paper(HEART, '#ef3f61', .8)), () => at(0, 0, 0, .5, () => head(0, 0, 10, 'chick', 'smile', 0))];
      const clap = eio(seg(s, 1.35, 1.6)), same = s > 1.1, pick = o => same ? 2 : Math.floor(s * 9 + o) % 4;
      if (s > 1.8) smiles(s - 1.8, 5);
      [[-1, 'bear', '#42a5f5', 0], [1, 'bunny', '#66bb6a', 2]].forEach(([k, kd, b, o]) => { const x = k * mix(28, 11, clap); pup(x, 34 * (1 - back(s * 2.4)) - 10 * hop((s - 1.35) * 2), { kind: kd, body: b, mood: s < 1.1 ? 'smile' : 'laugh', t: s + k, arm: clap, s: 1.1 }); if (s < 1.6) { flat(cir(k * 25, -44, 1.5) + cir(k * 25.5, -48, 2.2), '#fff'); at(k * 26, -65, 0, back((s - .3) * 3) * (1 + .2 * hop((s - 1.1) * 5)), () => { paper(T.CLOUD + cir(0, 0, 11), '#fff'); I[pick(o)](); }); } });
      if (s > 1.6) at(0, -72, sin(s * 6) * .07, el((s - 1.6) * 1.2) * 2, () => { paper(HEART, '#ef3f61'); face(0, -3, .75, 'laugh', s); });
      pow(0, -30, 20, seg(s, 1.6, 2), '#ffca28', '啪');
    } });

  const duck = (x, y, k, n, mood, s, gold) => at(x, y, 0, k, () => { paper('M-14 -8Q-13 4 0 4Q14 4 15 -9Q8 -5 3 -9Z', gold ? '#ffca28' : '#9fb7d1'); head(5, -15, 7, 'chick', mood, s, gold ? '#ffe082' : '#c2d3e6'); txt(n, -3, -2.6, 8, '#fff', { line: '#33506e', w: 7 }); });
  show('unique', '独一无二', ['#1fa3a3', '#bff0dd'], { hit: [.95], joy: 1, joyAt: 1.75,
    set() { cloud(-32, -86, .9); cloud(30, -96, .8); hills(['#7fd1a4'], -14, 6); },
    play(s) { // 都抢10的撞成一团，偷偷选7的小鸭戴上皇冠
      const hit = .95;
      [-1, 1, -1, 1].forEach((k, i) => { const p = s < hit ? ei(s / hit) : 1, q = s - hit, x0 = k * (60 + i * 6), x = s < hit ? mix(x0, k * (7 + i * 4), p) : k * (7 + i * 4 + 46 * q * (1 + i * .15)), y = s < hit ? -4 - abs(sin(s * 14 + i)) * 4 : -4 - 90 * q + 105 * q * q; if (y < 30) at(x, y, s < hit ? 0 : q * 7 * k, [k < 0 ? 1 : -1, 1], () => { paper('M-14 -8Q-13 4 0 4Q14 4 15 -9Q8 -5 3 -9Z', '#9fb7d1'); head(5, -15, 7, 'chick', s < hit ? 'angry' : 'dizzy', s, '#c2d3e6'); T.c.scale(k < 0 ? 1 : -1, 1); txt(10, k < 0 ? -3 : 3, -2.6, 8, '#fff', { line: '#33506e', w: 7 }); }); });
      pow(0, -18, 26, seg(s, hit, hit + .5), '#ff7043', '撞了');
      if (s > 1.35) { const y = -6 + 40 * (1 - back((s - 1.35) * 2)); light(0, 20, 'rgba(255,245,160,.45)'); duck(-6, y, 1.9, 7, s < 1.8 ? 'smile' : 'laugh', s, true); at(3.5, mix(-120, y - 34, bnc((s - 1.6) * 1.8)), 0, 1.15, HATS.crown); word('只有我！', 0, -74, 13, '#ff5252', s - 1.95); }
    } });

  // ==================== 棋类 ====================
  const board = (y, w, h, n, col, line) => { paper(`M${-w} ${y}L${-w * .8} ${y - h}H${w * .8}L${w} ${y}V${y + 5}H${-w}Z`, col); for (let i = 1; i < n; i++) { const p = i / n; ink(`M${mix(-w, w, p)} ${y}L${mix(-w * .8, w * .8, p)} ${y - h}`, line, .6); const k = mix(w, w * .8, p); ink(`M${-k} ${y - h * p}H${k}`, line, .6); } };
  const bamboo = (x, h, r) => at(x, -4, r, 1, () => { for (let i = 0; i < h; i++) paper(box(-2, -14 * (i + 1), 4, 13.4, 1.4), i % 2 ? '#7cb55b' : '#8fc56b', .5); for (let i = 2; i < h; i += 2) flat(`M2 ${-14 * i}q9 -9 16 -5q-6 7 -16 5ZM-2 ${-14 * i - 5}q-9 -8 -15 -3q6 7 15 3Z`, '#5a9a45'); });
  show('go', '围棋', ['#a8cfc4', '#f3efdc'], { hard: 5, hit: [.85, 1.35],
    set() { sun(24, -86, 8, 'smile', 0); hills(['#8fb8b0', '#6f9f98'], -34, 24); bamboo(-44, 7, .04); bamboo(-37, 5, -.03); bamboo(46, 6, -.05); },
    play(s) { // 熊猫师父请两位棋子上座，一黑一白互相鞠躬，星星点点落满棋盘
      pup(0, -22 + 30 * (1 - back(s * 2)), { kind: 'panda', body: '#6d8f5a', mood: s < 1.4 ? 'sleep' : 'laugh', t: s, arm: seg(s, 1.35, 1.5), s: 1.2 });
      board(-4, 42, 24, 8, '#e3b566', '#8a5a2b');
      for (let i = 0; i < 18; i++) { const p = seg(s, 1.45 + i * .05, 1.75 + i * .05), gx = 1 + Math.floor(rnd(i * 3 + 4) * 7), gy = 1 + Math.floor(rnd(i * 7 + 2) * 7), k = mix(42, 33.6, gy / 8); if (p > 0) at((gx / 4 - 1) * k, -4 - 3 * gy - 70 * (1 - ei(p)), 0, [.3, .19], () => stone(0, 0, 10, i % 2, null)); }
      [[-1, 1, .35], [1, 0, .85]].forEach(([k, b, t0]) => { const p = seg(s, t0 - .3, t0 + .15), bow = hop((s - 1.35) * 1.6); stone(k * mix(76, 26, eo(p)), -17 - 24 * hop(p) - (s > 2.1 ? abs(sin(s * 11)) * 5 : 0), 13, b, s < 1.3 ? 'angry' : 'laugh', s, k * (1 - p) * 6 - k * bow * .5); });
      word('请', -26, -48, 11, '#33213a', s - 1.35); word('请', 26, -48, 11, '#33213a', s - 1.5);
    } });

  const general = (x, y, ch, col, s, mood, r) => at(x, y, r || 0, 1, () => { [-1, 1].forEach(k => [0, 1].forEach(j => at(k * 8, -8, k * (.5 + j * .45) + sin(s * 8 + j) * .06, 1, () => { flat(box(-.6, -26, 1.2, 26), '#6d4426'); paper(`M0 -26L${11 * k} -21L0 -15Z`, j ? '#ffca28' : col, .6); }))); paper(cir(0, 0, 16), '#f3d9a4', 1.3); ink(cir(0, 0, 13.4), col, 1.1); txt(ch, 0, -4.4, 12, col, { line: 0 }); face(0, 6.4, .82, mood, s); });
  show('xiangqi', '中国象棋', ['#c0392b', '#f5b26b'], { hard: 4, hit: [1.15, 1.75],
    set() { for (let i = 0; i < 5; i++) cloud(-40 + i * 21, -88 + (i % 2) * 8, .8, '#ffd9a0'); hills(['#a8442f', '#7f2f28'], -26, 16); },
    play(s) { // 楚河汉界，将帅披旗对冲，咣！
      const hit = 1.15, h2 = 1.75, d = s < hit ? mix(70, 15.5, ei(s / hit)) : s < h2 ? 15.5 + 14 * hop((s - hit) / (h2 - hit)) : 15.5 + 4 * eo((s - h2) * 4), b = s < hit ? abs(sin(s * 13)) * 5 : 0;
      at(0, -7, 0, back(s * 2), () => { paper(box(-44, -7, 88, 13, 2), '#fff1c9'); txt('楚河', -27, 0, 8, '#c0392b', { line: 0 }); txt('汉界', 27, 0, 8, '#33213a', { line: 0 }); flat('M-10 -5q5 3 10 0t10 0V4q-5 3 -10 0t-10 0Z', '#64b5f6'); });
      ['兵', '兵', '卒', '卒'].forEach((k, i) => { const x = [-40, -30, 30, 40][i]; at(x, -20 - abs(sin(s * 11 + i)) * 4, 0, back(s * 2.2 - i * .1) * .5, () => { paper(cir(0, 0, 10), '#f3d9a4'); txt(k, 0, 0, 12, i < 2 ? '#c0392b' : '#33213a', { line: 0 }); }); });
      general(-d, -40 - b, '帅', '#c0392b', s, s < h2 ? 'angry' : 'laugh', s < hit ? .16 : 0); general(d, -40 - b, '将', '#2b2b38', s + 1, s < h2 ? 'angry' : 'laugh', s < hit ? -.16 : 0);
      pow(0, -40, 14, seg(s, hit, hit + .35), '#ffca28'); pow(0, -42, 25, seg(s, h2, h2 + .6), '#ffca28', '将军！'); spray(0, -40, 24, seg(s, h2, 2.7), 50, ['#ffca28', '#ff7043', '#fff']);
    } });

  const chessP = (x, y, k, kind, col, mood, s, r) => at(x, y, r || 0, k, () => {
    const D = { pawn: 'M-9 0Q-8 -5 -4 -7L-3 -16H3L4 -7Q8 -5 9 0Z', rook: 'M-10 0L-7 -6L-6 -26H-9V-36H-5V-32H-2V-36H2V-32H5V-36H9V-26H6L7 -6L10 0Z', king: 'M-11 0Q-10 -6 -6 -8L-5 -24H5L6 -8Q10 -6 11 0Z' }[kind];
    if (kind === 'king') { paper('M-1.6 -52H1.6V-48.6H5V-45.4H1.6V-40H-1.6V-45.4H-5V-48.6H-1.6Z', '#ffca28', .7); paper('M-8 -24L-11 -39Q0 -45 11 -39L8 -24Z', col); } if (kind === 'queen') { paper('M-8 -24L-13 -42L-6 -35L0 -46L6 -35L13 -42L8 -24Z', col); flat(cir(-13, -43, 2) + cir(0, -47, 2.2) + cir(13, -43, 2), '#ffca28'); paper('M-11 0Q-10 -6 -6 -8L-5 -24H5L6 -8Q10 -6 11 0Z', col); }
    if (D) paper(D, col); if (kind === 'pawn') paper(cir(0, -21, 8), col); const fy = { pawn: -20, rook: -19, king: -31, queen: -30 }[kind]; if (col === '#33333f') flat(ell(0, fy + .6, 7, 5.6), '#f4d9bb'); face(0, fy, .78, mood, s); });
  show('chess', '国际象棋', ['#3d6c8f', '#c9e2ee'], { hard: 4, hit: [1.45], floor: '#eed9b6',
    set() { cloud(-30, -88, 1); cloud(34, -80, .8); paper('M-52 -7V-46H-46V-40H-40V-46H-34V-40H-28V-46H-22V-7ZM52 -7V-46H46V-40H40V-46H34V-40H28V-46H22V-7Z', '#a9c4d6'); for (let i = -14; i < 14; i++) flat(`M${i * 14} 1L${i * 11} -7H${i * 11 + 5.5}L${i * 14 + 7} 1Z`, '#a8794f'); },
    play(s) { // 小兵列队，木马骑士一跃，黑王晕倒
      const hit = 1.45;
      [-38, 38].forEach((x, i) => chessP(x, 46 * (1 - back(s * 2 - i * .2)) - 4, .95, 'rook', i ? '#33333f' : '#fffdf5', s < hit ? 'smile' : i ? 'wow' : 'laugh', s + i));
      chessP(-24, 50 * (1 - back(s * 2 - .3)) - 3, 1.05, 'queen', '#fffdf5', s < hit ? 'smile' : 'laugh', s);
      const f = s > hit ? bnc((s - hit) * 1.5) : 0; chessP(17 + 4 * f, 50 * (1 - back(s * 2 - .45)) - 3 - 4 * f, 1.15, 'king', '#33333f', s < .9 ? 'smirk' : s < hit ? 'wow' : 'dizzy', s, f * 1.35);
      const p = seg(s, .85, hit), nx = mix(-70, 2, p), ny = -5 - 44 * hop(p) - (s > hit ? 26 * hop((s - hit) * 2) : 0); if (s > .8) at(nx, ny, mix(-.4, .25, p) * (s < hit ? 1 : 0), 1.2, () => { paper('M-11 0Q-10 -6 -7 -8Q-10 -24 -3 -33L-4 -40L2 -36Q12 -32 14 -21L9 -17L3 -21Q8 -12 7 -8Q10 -6 11 0Z', '#fffdf5'); ink('M-6 -30Q-11 -20 -8 -11', '#ef5350', 3); face(3, -26, .55, 'laugh', s); });
      [-10, 0, 10].forEach((x, i) => chessP(x * 1.3 - 4, 30 * (1 - back(s * 2.4 - .5 - i * .15)) + 2 - (s > hit ? abs(sin(s * 12 + i)) * 4 : 0), .55, 'pawn', '#fffdf5', s < hit ? 'angry' : 'laugh', s + i));
      pow(16, -40, 20, seg(s, hit, hit + .45), '#ffca28'); word('将死！', 0, -76, 13, '#d32f2f', s - 1.65); if (s > 1.7) for (let i = 0; i < 3; i++) { const [a, b] = spin(i, 3, 1, s * 5); at(-10 + a * 11, -30 + b * 3, 0, .3, () => flat(star(5, 9, 4), '#ffca28')); }
    } });

  show('gomoku', '五子棋', ['#f0a868', '#ffe8bf'], { hit: [1.6],
    set() { cloud(-28, -86, .9); cloud(32, -94, .8); hills(['#e39a5c'], -22, 10); },
    play(s) { // 四颗黑棋手拉手，差一颗！第五颗狂奔赶到，连成一线
      board(-3, 46, 16, 10, '#e3b566', '#8a5a2b'); const ok = s > 1.6;
      for (let i = 0; i < 5; i++) { const last = i === 4, p = last ? seg(s, .95, 1.6) : seg(s, i * .13, .4 + i * .13), x = (i - 2) * 18; if (p <= 0) continue; stone(last ? mix(90, x, p) : x, -21 - (last ? 14 * abs(sin(p * 9.4)) : 50 * (1 - bnc(p))) - (ok ? abs(sin((s - 1.6) * 9 - i * .5)) * 11 : 0), 9.6, 1, ok ? 'laugh' : last ? 'wow' : s > .8 ? 'sad' : 'smile', s + i, last ? (1 - p) * 8 : 0); }
      if (!ok && s > .7) { ink(cir(36, -21, 9), '#fff', 1); word('还差一个…', -4, -52, 10, '#8a4b1f', s - .7); }
      if (ok) { const p = eo((s - 1.6) * 2.4); flat(box(-48, -23, 96 * p, 3, 1.5), '#ff5252'); word('五连！', 0, -64, 19, '#e53935', s - 1.7); spray(0, -36, 30, seg(s, 1.65, 2.7), 56); }
      pup(-40, 12, { kind: 'fox', body: '#8e44ad', mood: ok ? 'laugh' : 'wow', t: s, arm: ok ? 1 : 0, s: .7 }); pup(41, 12, { kind: 'bear', body: '#26a69a', mood: ok ? 'laugh' : 'smile', t: s, arm: ok ? 1 : 0, s: .7 });
    } });

  show('sgomoku', '技能五子棋', ['#3c1d73', '#a65fd0'], { hit: [.95, 1.5, 2],
    set() { stars(18, '#e8d4ff'); },
    play(s) { // 棋子戴上魔法帽：落石！雷击！龙卷风！
      board(-3, 46, 18, 10, '#c99a55', '#6b3f1d'); const cast = [.75, 1.3, 1.8].reduce((a, k) => Math.max(a, hop((s - k) * 4)), 0);
      const wind = seg(s, 1.8, 2.7); [-6, 14, 34].forEach((x, i) => { const p = s - .1 - i * .1, blow = i === 1 && s > 1.8, hitT = [.95, 9, 1.5][i], m = s > hitT ? 'dizzy' : blow ? 'wow' : s > .8 ? 'wow' : 'smile'; if (p > 0) stone(x + (blow ? 9 * sin(s * 16) * wind + 14 * wind : 0), -17 - 40 * (1 - bnc(p * 2)) - (blow ? 60 * ei(wind) : 0), i === 0 && s > .95 ? 8 : 9, 0, m, s + i, blow ? wind * 16 : 0); });
      if (s > .7) at(-6, mix(-120, -33, ei(seg(s, .7, .95))) + (s > .95 ? 3 : 0), .1, 1, () => { paper('M-11 5L-13 -4L-5 -12L6 -11L12 -3L10 6Z', '#8c8f9c'); face(0, -2, .8, 'angry', s); });
      if (s > 1.42 && s < 1.8) { paper('M36 -110L24 -72H33L27 -28L46 -80H37L43 -110Z', '#ffe94d'); } pow(34, -22, 15, seg(s, 1.5, 1.9), '#ffe94d');
      if (s > 1.8) at(mix(60, 16, eo(wind * 2)), -8, 0, 1, () => { for (let i = 0; i < 8; i++) paper(ell(sin(s * 14 + i * .7) * 3, -i * 7.5, 4 + i * 2.4, 5), i % 2 ? '#b3e5fc' : '#e1f5fe', .5); face(sin(s * 14 + 4.9) * 3, -52, .8, 'laugh', s); });
      at(-33, -22 - cast * 7 + 40 * (1 - back(s * 2.4)), 0, 1.45, () => { stone(0, 0, 10, 1, s < .7 ? 'smirk' : 'laugh', s); HATS.wizard(); at(11, 1, -.3 - cast * .9, 1, () => { paper(box(-1, -17, 2, 18, 1), '#a9713f', .5); at(0, -19, s * 4, .5 + .35 * cast, () => paper(star(5, 10, 4.6), '#ffe94d', .9)); }); });
      pow(-6, -28, 15, seg(s, .95, 1.3), '#ff8a65'); word(s < 1.3 ? '落石！' : s < 1.8 ? '雷击！' : '龙卷风！', 0, -74, 15, '#ffe94d', s < 1.3 ? s - .8 : s < 1.8 ? s - 1.35 : s - 1.85);
    } });

  show('reversi', '黑白棋', ['#1f7a5a', '#a9e0b4'], { hit: [1.35],
    set() { for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) flat(box((i - 4.5) * 24, -j * 18 - 24, 24, 18), 'rgba(255,255,255,.08)'); },
    play(s) { // 白棋一脚落下，一整片黑棋噼里啪啦全翻白
      paper(box(-45, -82, 90, 74, 3), '#176046'); ink(box(-43, -80, 86, 70, 2), '#8fd3a8', .8);
      for (let r = 0; r < 4; r++) for (let q = 0; q < 5; q++) { const x = (q - 2) * 17, y = -20 - r * 16.6, d = q + r, first = !d, a = first ? 0 : PI * eio(seg(s, 1.35 + d * .1, 1.7 + d * .1)), up = first ? s > 1.1 : s > .05 + rnd(r * 5 + q) * .5; if (!up) continue; const w = first ? 1 - ei(seg(s, 1.1, 1.35)) : 0, blk = !first && a < PI / 2; at(x, y - 46 * w - 5 * sin(a), sin(s * 6 + d) * .05, [Math.max(.06, abs(cos(a))) * (1 + w), 1 + w], () => stone(0, 0, 7.3, blk, blk ? (s > 1.3 ? 'wow' : 'smirk') : 'laugh', s + d)); }
      pow(-34, -20, 14, seg(s, 1.35, 1.75), '#ffca28'); word('全翻啦！', 0, -46, 19, '#e53935', s - 2.2);
    } });

  // ==================== 休闲 ====================
  const plane = (x, y, r, k, col, mood, s) => at(x, y, r, k, () => { paper('M-4 -3L-12 -16H-6L6 -4Z', col, .8); paper('M-15 -3L-21 -13H-16L-8 -3Z', col, .8); paper('M-19 -4Q0 -11 15 -5Q20 0 14 4Q0 8 -14 4Z', '#fff', .9); flat('M-19 -4Q0 -11 15 -5L16 -2Q0 -4 -17 0Z', col); paper('M-3 2L-13 14H-6L7 3Z', col, .8); flat(box(18, -7 * abs(cos(s * 40)) - 1, 1.6, 14 * abs(cos(s * 40)) + 2, .8), '#6b7280'); face(7, -1, .62, mood, s); });
  const DOTS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  show('ludo', '飞行棋', DAY, { hit: [1.3], joy: 1, joyAt: 1.3,
    set() { sun(30, -88, 8, 'laugh', 0); cloud(-32, -80, 1.1); cloud(6, -94, .7); hills(['#a5d66f', '#79b84f'], -16, 8); },
    play(s) { // 大骰子滚出个6，四架小飞机欢呼着起飞，笑脸冒出来
      const six = s > 1.3, p = seg(s, 0, 1.3), x = mix(-78, 0, eo(p)), r = (1 - eo(p)) * -11, y = -19 - 34 * abs(sin(p * PI * 2.6)) * (1 - p);
      if (six) smiles(s - 1.55, 5);
      at(x, y - (six ? abs(sin(s * 11)) * 4 : 0), r, six ? 1 + .3 * hop((s - 1.3) * 3) : 1, () => { paper(box(-15, -15, 30, 30, 6), '#fff', 1.4); const n = six ? 6 : 1 + Math.floor(s * 11) % 5; let d = ''; DOTS[n].forEach(([a, b]) => { d += cir(a * 7.6, b * 7.6, 2.9); }); flat(d, n === 1 || n === 4 ? '#e53935' : '#3949ab'); if (six) face(0, 0, .95, 'laugh', s); });
      ['#e5484d', '#f2c94c', '#3b82f6', '#2fb36b'].forEach((col, i) => { const t0 = 1.35 + i * .13, f = eio((s - t0) / 1.1), k = i % 2 ? -1 : 1, a = f * PI * 1.6; const px = (i - 1.5) * 25 + k * sin(a) * 15, py = -10 - 64 * f - (i % 2) * 8 * f; if (f > 0) for (let j = 1; j < 6; j++) { const g = Math.max(0, f - j * .05), b = g * PI * 1.6; flat(cir((i - 1.5) * 25 + k * sin(b) * 15, -10 - 64 * g - (i % 2) * 8 * g + 3, 2.6 - j * .35), 'rgba(255,255,255,.85)'); } at(px, py, 0, [k, 1], () => plane(0, 0, f > 0 && f < 1 ? -.5 + sin(a) * .3 : sin(s * 5 + i) * .05, .62, col, f > 0 ? 'laugh' : 'smile', s + i)); });
      word('6！', 0, -56, 18, '#e53935', s - 1.4);
    } });

  show('planes', '炸飞机', ['#3f8fd0', '#bfe6fa'], { hit: [1.35], joy: 1, joyAt: 1.9,
    set() { cloud(-34, -92, 1); cloud(28, -80, 1.2); cloud(0, -100, .7); },
    play(s) { // 得意的飞机绕圈，小船“咻”一炮正中机头，驾驶员撑伞飘下来
      const hit = 1.35, p = eio(s / hit), fall = s - hit, bx = -22 + sin(s * 2) * 3;
      if (fall <= 0) plane(mix(-80, 20, p), -66 + 10 * sin(p * 9), .25 * cos(p * 9), 1.3, '#ef5350', s > 1.1 ? 'wow' : 'smirk', s); else if (fall < 1.1) { const x = 20 + 22 * fall, y = -66 + 70 * fall * fall; for (let i = 0; i < 6; i++) at(20 + 22 * fall * (1 - i * .12), -66 + 70 * Math.pow(fall * (1 - i * .12), 2) - 4, 0, .5 - i * .05, () => paper(T.CLOUD, '#5b6475', .5)); plane(x, y, fall * 6, 1.2, '#ef5350', 'dizzy', s); }
      if (s > .95 && fall < 0) { const q = seg(s, .95, hit); at(mix(bx + 9, 20, q), mix(-24, -64, q), 0, 1, () => { paper(cir(0, 0, 4), '#33333f', .8); face(0, 0, .35, 'laugh', s); }); }
      wave(-14, '#2f7fc0', s, -1, 5);
      at(bx, -10 + sin(s * 4) * 1.5, sin(s * 4) * .06 - .12 * hop((s - .95) * 4), 1, () => { at(5, -14, .7, 1, () => paper(box(-3.4, -17 + 5 * hop((s - .95) * 5), 6.8, 18, 2), '#5b6475')); at(-7, -20, 0, .9, () => { head(0, 0, 10, 'chick', s < hit ? 'angry' : 'laugh', s); HATS.cap(); }); paper('M-22 -8H22L15 8H-15Z', '#fff'); flat('M-20.6 -4H20.6L18.8 0H-19Z', '#ef5350'); });
      pow(mix(bx + 14, bx + 14, 1), -30, 9, seg(s, .95, 1.25), '#fff'); wave(-6, '#5fb0e8', s, 1.5, 5);
      pow(20, -66, 26, seg(s, hit, hit + .55), '#ff7043', '轰！'); spray(20, -66, 26, seg(s, hit, hit + 1), 46);
      if (fall > .25) { const y = mix(-66, -34, seg(fall, .25, 1.6)); at(24 + sin(s * 3) * 5, y, sin(s * 3) * .2, back((fall - .25) * 3), () => { ink('M-13 -21L0 -2L13 -21M0 -21V-2', '#fff', .7); paper('M-15 -20Q-14 -36 0 -36Q14 -36 15 -20Q10 -24 5 -20Q0 -24 -5 -20Q-10 -24 -15 -20Z', '#ffca28'); head(0, 4, 7, 'mouse', 'laugh', s); }); }
      if (s > 2.4) spray(46, -8, 12, seg(s, 2.4, 2.85), 20, '#e3f5ff', cir(0, 0, 1.8));
    } });

  // ==================== 团建 ====================
  const easel = (x, y, w, h) => { ink(`M${x - w * .3} ${y - h}L${x - w * .5} -2M${x + w * .3} ${y - h}L${x + w * .5} -2`, '#8a5a34', 3); paper(box(x - w / 2, y - h, w, h, 2), '#fff'); };
  const crayon = (x, y, r, col, mood, s, k) => at(x, y, r, k || 1, () => { paper('M-5 -9L-2.4 -1L0 1.6L2.4 -1L5 -9Z', '#ffe0b2', .7); flat('M-2 -2L0 1.6L2 -2Z', col); paper(box(-5.4, -36, 10.8, 28, 1.6), col, .9); flat(box(-5.4, -33, 10.8, 1.6) + box(-5.4, -12.5, 10.8, 1.6), 'rgba(0,0,0,.25)'); face(0, -23, .7, mood, s); });
  // 一笔一笔画出来：len 是大概的总长
  const trace = (d, p, len, col, w) => { if (p <= 0) return; T.c.save(); T.c.setLineDash([len * cl(p), len * 2]); ink(d, col, w || 1.8); T.c.restore(); };
  show('drawguess', '你画我猜', ROOM, { hit: [1.75], joy: 1, joyAt: 1.75,
    set() { for (let i = -6; i < 7; i++) flat(box(i * 18, -200, 9, 200), 'rgba(255,255,255,.22)'); },
    play(s) { // 蜡笔唰唰画，大家瞎猜：土豆？拖鞋？……是猫！
      easel(0, -16, 50, 52); const D = [['M-14 -36Q-16 -52 0 -53Q16 -52 14 -36Q12 -25 0 -25Q-12 -25 -14 -36', 92, .15, .75], ['M-13 -45L-13 -61L-5 -52', 32, .75, .95], ['M13 -45L13 -61L5 -52', 32, .95, 1.15], ['M-6 -41V-38M6 -41V-38M0 -35L-3 -31M0 -35L3 -31M-22 -37L-12 -35M-22 -32L-12 -32M22 -37L12 -35M22 -32L12 -32', 60, 1.15, 1.65]];
      const ok = s > 1.75; if (ok) { T.c.globalAlpha = eo((s - 1.75) * 3); flat('M-14 -36Q-16 -50 -13 -48L-13 -61L-5 -52H5L13 -61V-48Q16 -46 14 -36Q12 -25 0 -25Q-12 -25 -14 -36Z', '#ffb74d'); flat(ell(-9, -33, 2.6, 1.6) + ell(9, -33, 2.6, 1.6), '#ff8a80'); T.c.globalAlpha = 1; }
      D.forEach(([d, l, a, b]) => trace(d, seg(s, a, b), l, '#33213a', 2));
      const q = seg(s, .15, 1.7), cx = s < .75 ? 15 * cos(PI + q * 18) : s < 1.65 ? 12 * sin(s * 14) : 32, cy = s < .75 ? -39 + 13 * sin(PI + q * 18) : s < 1.65 ? -44 + 10 * cos(s * 11) : -22 - abs(sin(s * 11)) * 6; crayon(cx, cy, ok ? 0 : .5, '#1e88e5', ok ? 'laugh' : 'smile', s, .95);
      pup(-37, 2, { kind: 'bunny', body: '#66bb6a', mood: ok ? 'laugh' : 'smile', t: s, arm: ok ? 1 : 0, s: .8 }); pup(38, 2, { kind: 'bear', body: '#ef5350', mood: ok ? 'laugh' : 'wow', t: s, arm: ok ? 1 : 0, s: .8 });
      if (!ok) { bubble(-30, -44, 22, s - .55, () => txt('土豆？', 0, -1, 6.4, '#5d4037', { line: 0 }), -1); bubble(33, -52, 22, s - 1, () => txt('拖鞋？', 0, -1, 6.4, '#5d4037', { line: 0 }), 1); } else { word('是猫！', 0, -80, 17, '#e53935', s - 1.75); }
    } });

  show('forget', '提笔忘字', ['#7cc4a4', '#e4f5d3'], { hit: [1.5], joy: 1, joyAt: 2,
    set() { paper(box(-45, -82, 90, 62, 3), '#a9713f'); flat(box(-41, -78, 82, 54, 1), '#2f5b4a'); for (const x of [-20.5, 20.5]) { const o = box(x - 18, -70, 36, 36); ink(o, 'rgba(255,255,255,.5)', .7); ink(`M${x} -70V-34M${x - 18} -52H${x + 18}`, 'rgba(255,255,255,.28)', .6); } },
    play(s) { // “打喷嚏”的嚏……铅笔写到一半，脑子里的字全飞了
      txt('喷', -20.5, -52, 30 * back(s * 3 - .2), '#fff', { line: 0 }); const gone = s > 1.5;
      if (s > .55 && !gone) { T.c.save(); T.c.beginPath(); T.c.rect(2, -72, 38, 5 + 24 * eo((s - .55) * 2.2)); T.c.clip(); txt('嚏', 20.5, -52, 30, '#fff', { line: 0 }); T.c.restore(); }
      if (gone) at(20.5, -52, sin(s * 9) * .12, el((s - 1.5) * 1.3), () => txt('？', 0, 0, 34, '#ffd23f'));
      const wr = s > .5 && s < 1.05; crayon(wr ? 20 + sin(s * 32) * 10 : 22 + (gone ? 0 : sin(s * 40) * .8), wr ? -58 + (s - .5) * 22 : gone ? -4 - abs(sin(s * 10)) * 3 : -44, .3, '#ffb300', s < 1.05 ? 'smile' : gone ? 'cry' : 'wow', s, 1.05); if (s > 1.05) for (let i = 0; i < 3; i++) { const p = ((s * 1.6 + i / 3) % 1); at((gone ? 40 : 38) + p * 7, (gone ? -34 : -72) - 8 * hop(p) + 8 * p, 0, .6, () => flat('M0 -4Q4 1 0 3Q-4 1 0 -4Z', '#81d4fa')); }
      if (s > 1.9) smiles(s - 1.9, 5);
      pup(-26, 0, { kind: 'mouse', body: '#ec407a', mood: gone ? 'laugh' : 'smile', t: s, arm: gone ? 1 : 0, s: .85 });
      if (gone) { ['口', '十', '目', '疋', '亠', '田', '冖', '丿'].forEach((k, i) => { const p = seg(s, 1.5, 2.7), a = i / 8 * 6.28; if (p < 1) txt(k, 20 + cos(a) * 60 * eo(p), -52 + sin(a) * 44 * eo(p) + 26 * p * p, 9, PAL[i % 6], { r: p * 5 * (i % 2 ? 1 : -1) }); }); word('咋写来着？', -4, -88, 12, '#e53935', s - 1.7); }
    } });

  show('relay', '传画接龙', ['#5bb8e8', '#fff0c2'], { hit: [1.95], joy: 1, joyAt: 1.95,
    set() { cloud(-30, -92, 1); cloud(32, -84, .9); hills(['#a5d66f'], -14, 6); },
    play(s) { // 一幅画传过去越传越歪：苹果→气球→灯泡→外星人
      const D = [() => fruit(0), () => { paper('M0 -12Q11 -12 10 -1Q8 7 0 9Q-8 7 -10 -1Q-11 -12 0 -12Z', '#ef5350'); ink('M0 9Q4 12 0 15', '#33213a', .8); }, () => { paper('M0 -12Q10 -12 9 -2Q8 3 4 6V9H-4V6Q-8 3 -9 -2Q-10 -12 0 -12Z', '#ffe94d'); paper(box(-3.6, 8, 7.2, 5, 1), '#90a4ae', .4); }, () => { ink('M-4 -10L-7 -16M4 -10L7 -16', '#43a047', 1.4); flat(cir(-7, -16, 2) + cir(7, -16, 2), '#43a047'); paper('M0 -12Q12 -12 10 -1Q7 9 0 12Q-7 9 -10 -1Q-12 -12 0 -12Z', '#81c784'); flat(ell(-4, -3, 2.6, 4) + ell(4, -3, 2.6, 4), '#1b3a1f'); ink('M-2 6Q0 7.6 2 6', '#1b3a1f', .9); }];
      const K = ['bear', 'bunny', 'fox', 'chick'], end = s > 1.95;
      K.forEach((k, i) => { const x = (i - 1.5) * 24, t0 = .25 + i * .45, on = s > t0, p = back((s - t0) * 3.4); pup(x, 36 * (1 - back(s * 2.4 - i * .12)) - (end ? abs(sin(s * 12 + i)) * 5 : 0), { kind: k, body: PAL[i], mood: end ? 'laugh' : on ? (i ? 'wow' : 'smile') : 'smile', t: s + i, arm: on ? 1 : 0, s: .88 }); if (on) { const l = i ? eo((s - t0) * 4) : 1; at(mix(x - 24, x, l), -50 - 14 * hop(l) - (i % 2) * 5, (i % 2 ? .07 : -.07) + sin(s * 6 + i) * .03, p, () => { paper(box(-11, -12, 22, 24, 1.6), '#fff'); at(0, 0, 0, .66, D[i]); }); } });
      if (end) { word('啥？！', 14, -80, 17, '#e53935', s - 1.95); }
    } });

  show('ghost', '画里有鬼', ['#5a4a8a', '#d8b4d8'], { hit: [1.45], joy: 1, joyAt: 2.1,
    set() { for (let i = -7; i < 8; i++) for (let j = 0; j < 10; j++) at(i * 17 + (j % 2) * 8, -j * 17 - 18, 0, .2, () => flat(star(4, 9, 3), 'rgba(255,255,255,.2)')); },
    play(s) { // 大家你一笔我一笔画小屋，画布突然鼓起来，钻出个鬼：嘻嘻
      const out = s > 1.45, p = back((s - 1.45) * 1.6), sh = s > 1.1 && !out ? sin(s * 50) * .025 : 0;
      at(0, -44, sh, 1, () => { paper(box(-33, -30, 66, 58, 3), '#e0a12e'); paper(box(-28, -25, 56, 48, 1), '#fffdf5', 0); flat(box(-28, 10, 56, 13), seg(s, .1, .3) ? '#aed581' : '#fffdf5');
        trace('M-12 12V-6H12V12Z', seg(s, .1, .4), 90, '#8e44ad', 2); trace('M-16 -5L0 -19L16 -5', seg(s, .35, .6), 46, '#e53935', 2.4); trace('M-3 12V3H3V12', seg(s, .55, .75), 26, '#1e88e5', 1.6); trace('M20 -15a4 4 0 1 0 .1 0', seg(s, .7, .95), 30, '#ffb300', 2.4); trace('M-24 10Q-22 0 -20 10M-22 10V16', seg(s, .8, 1.05), 28, '#43a047', 1.6); });
      [['#1e88e5', -1, 0], ['#e53935', 1, 1]].forEach(([k, d, i]) => { const run = out ? eo((s - 1.5) * 1.6) * 34 : 0; crayon(d * (30 + run) + (out ? 0 : sin(s * 13 + i) * 5 - d * 8), out ? -6 - abs(sin(s * 16)) * 6 : -34 + cos(s * 11 + i * 2) * 8, d * (out ? -.2 : .5), k, out ? 'cry' : 'smile', s + i, .85); });
      if (out) { at(sin(s * 4) * 4 * p, -46 - 6 * p, sin(s * 5) * .08, .4 + 1.5 * p, () => { const w = sin(s * 9) * 1.5; paper(`M-12 14Q-13 -14 0 -15Q13 -14 12 14Q9 ${18 + w} 6 14Q3 ${10 - w} 0 14Q-3 ${18 + w} -6 14Q-9 ${10 - w} -12 14Z`, '#f7f4ff', .8); [-1, 1].forEach(k => at(k * 11, 0, k * (-.6 + sin(s * 12) * .3), 1, () => paper(ell(k * 3, 0, 4.6, 2.6), '#f7f4ff', .6))); face(0, -3, 1.15, s < 1.9 ? 'wow' : 'laugh', s); }); word('嘻嘻～', 0, -92, 15, '#ffd23f', s - 1.8); }
      pow(0, -46, 30, seg(s, 1.45, 1.8), '#ce93d8'); if (s > 2) smiles(s - 2.05, 3);
    } });
})();
