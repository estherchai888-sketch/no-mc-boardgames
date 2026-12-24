// 第一视角牌桌（3D）：手里拿着一把牌坐在桌边，抬手机/左右转手机（或手指拖动）就能看到其他玩家的手、牌背、桌面和弃牌堆。
// 这个文件只管“演”：画面、四指卡通手、镜头、陀螺仪、点牌。各游戏把裁剪后的 view 翻译成一份“桌面清单”交给 T.set()，
// 引擎自动比较前后两份清单，补上摸牌、出牌、翻牌、指人等动作。别人的暗牌从来没有牌面数据，这里也就画不出来。
// 3D 用本地的 three.js（vendor/three-nmc.min.js，MIT），第一次进牌局才加载；加载失败或手机不支持时自动退回原来的平面界面。
(function () {
  const NMC = window.NMC;
  const LIB = 'vendor/three-nmc.min.js?v=20261224b', MODELS = 'vendor/models-cc0.js?v=20261224b'; // 树、帐篷、篝火、宝石、飞船：Kenney / Quaternius 的 CC0 模型
  const CW = 1, CH = 1.42;                 // 一张牌的大小
  const EYE_H = 5.2, EYE_B = 2.4;          // 眼睛：桌面以上、桌沿往后
  const DEG = Math.PI / 180;
  const LOOK0 = { yaw: 0, pitch: -47 * DEG }; // 平时低头看着手牌和桌面
  const SEATC = ['#e5636b', '#f0a64b', '#d8c34a', '#4cc38a', '#4aa8e0', '#9b7bf0', '#e07bb5', '#6fc7c1', '#b0875a', '#8f9bb3'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ---------- 加载 ----------
  let lib = window.NMC3 ? 'ok' : 'none', waiters = [];
  function load(cb) {
    if (lib === 'ok' || lib === 'fail') return cb && cb(lib === 'ok');
    if (cb) waiters.push(cb);
    if (lib === 'loading') return;
    lib = 'loading';
    const done = ok => { if (lib !== 'loading') return; lib = ok ? 'ok' : 'fail'; const w = waiters; waiters = []; w.forEach(f => f(ok)); };
    let need = 2; const ok1 = () => { if (--need === 0) done(!!window.NMC3 && !!NMC.MODELS); };
    [LIB, MODELS].forEach(src => { const s = document.createElement('script'); s.src = src; s.onload = ok1; s.onerror = () => done(false); document.head.appendChild(s); });
    setTimeout(() => done(false), 20000); // 网太慢：先用平面界面
  }

  // ---------- 牌面贴图 ----------
  const TW = 256, TH = Math.round(TW * CH);
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawArt(g, key, x, y, size) { // 和 NMC.art 同一份图形数据，画到 canvas 上
    const a = NMC.ARTDATA[key]; if (!a) return;
    g.save(); g.translate(x, y); g.scale(size / 40, size / 40);
    a.s.forEach(q => {
      if (q[0] === 'c') { g.fillStyle = q[4]; g.beginPath(); g.arc(q[1], q[2], q[3], 0, 7); g.fill(); }
      else if (q[0] === 'r') { g.fillStyle = q[5]; rr(g, q[1], q[2], q[3], q[4], Math.min(q[6] || 0, q[3] / 2, q[4] / 2)); g.fill(); }
      else if (q[0] === 'p') { g.fillStyle = q[2]; g.beginPath(); q[1].trim().split(/\s+/).forEach((pt, i) => { const c = pt.split(','); g[i ? 'lineTo' : 'moveTo'](+c[0], +c[1]); }); g.fill(); }
      else if (q[0] === 'e') { g.fillStyle = q[5]; g.beginPath(); g.ellipse(q[1], q[2], q[3], q[4], 0, 0, 7); g.fill(); }
      else if (q[0] === 't') { g.fillStyle = q[4]; g.font = '700 ' + q[3] + 'px sans-serif'; g.textAlign = 'center'; g.fillText(q[5], q[1], q[2]); }
    });
    g.restore();
  }
  function fitText(g, t, x, y, max, size, weight) { let s = size; do { g.font = (weight || 800) + ' ' + s + 'px system-ui,"PingFang SC","Noto Sans SC",sans-serif'; s -= 2; } while (g.measureText(t).width > max && s > 12); g.fillText(t, x, y); }
  function drawFace(g, c) {
    if (c.paint) return c.paint(g, TW, TH); // 游戏自己画的牌面（宝石卡等）
    const a = (NMC.ARTDATA && NMC.ARTDATA[c.k]) || { bg: '#5b6475', s: [] };
    if (c.tile) { // 数字密码的牌：黑白两色大数字
      const b = c.tile === 'b';
      const gr = g.createLinearGradient(0, 0, 0, TH); gr.addColorStop(0, b ? '#43434f' : '#fffef8'); gr.addColorStop(1, b ? '#121218' : '#ddd3bd');
      g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
      g.fillStyle = b ? '#fff' : '#17171d'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 190px system-ui,sans-serif'; g.fillText(c.big, TW / 2, TH / 2 + 8);
      if (c.big === '6' || c.big === '9') g.fillRect(TW / 2 - 52, TH / 2 + 88, 104, 12);
      return;
    }
    const fg = a.fg || '#fff';
    g.fillStyle = '#fbf6e9'; g.fillRect(0, 0, TW, TH);
    g.fillStyle = a.bg; rr(g, 12, 12, TW - 24, TH - 24, 22); g.fill();
    const sh = g.createLinearGradient(0, 0, 0, TH); sh.addColorStop(0, 'rgba(255,255,255,.2)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = sh; rr(g, 12, 12, TW - 24, TH - 24, 22); g.fill();
    const big = c.big === undefined || c.big === null ? '' : String(c.big), name = String(c.name || '').replace(/\{[a-z]+:|\}/g, '');
    g.textBaseline = 'alphabetic';
    // 左上角角标：牌叠成扇形时只露出这一条，所以数字要大；没有数字的牌竖写名字
    g.fillStyle = fg; g.textAlign = 'center';
    if (big) fitText(g, big, 52, 78, 78, 62, 900);
    else { g.font = '900 40px system-ui,"PingFang SC","Noto Sans SC",sans-serif'; [...name].slice(0, 4).forEach((ch, i) => g.fillText(ch, 42, 62 + i * 44)); }
    if (big && c.mark) { g.font = '34px sans-serif'; g.fillText(c.mark, 48, 124); }
    const has = a.s.length > 0;
    if (has && !(big && a.s.length < 3)) drawArt(g, c.k, big ? 66 : 78, big ? 92 : 84, big ? 150 : 158);
    else if (big) { if (has && c.k !== 'num') drawArt(g, c.k, 28, 30, TW - 40); g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(TW / 2 + 8, TH / 2 + 2, 78, 0, 7); g.fill(); g.fillStyle = fg; g.textBaseline = 'middle'; fitText(g, big, TW / 2 + 8, TH / 2 + 8, 140, 124, 900); g.textBaseline = 'alphabetic'; }
    if (name) { g.fillStyle = 'rgba(0,0,0,.42)'; rr(g, 24, TH - 82, TW - 48, 56, 14); g.fill(); g.fillStyle = '#fff'; fitText(g, name, TW / 2, TH - 42, TW - 64, 40, 800); }
  }
  function drawBack(g, tile) {
    if (tile) {
      const b = tile === 'b', gr = g.createLinearGradient(0, 0, 0, TH); gr.addColorStop(0, b ? '#3c3c48' : '#fffef8'); gr.addColorStop(1, b ? '#14141a' : '#e2d8c2');
      g.fillStyle = gr; g.fillRect(0, 0, TW, TH); g.strokeStyle = b ? '#5c5c6c' : '#c4b99e'; g.lineWidth = 6; rr(g, 34, 34, TW - 68, TH - 68, 26); g.stroke();
      g.fillStyle = g.strokeStyle; g.font = '90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✦', TW / 2, TH / 2); return;
    }
    g.fillStyle = '#f3ead2'; g.fillRect(0, 0, TW, TH);
    const gr = g.createLinearGradient(0, 0, TW, TH); gr.addColorStop(0, '#3a4aa8'); gr.addColorStop(1, '#1d2560');
    g.fillStyle = gr; rr(g, 14, 14, TW - 28, TH - 28, 20); g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(255,214,120,.28)'; g.lineWidth = 3;
    for (let i = -TH; i < TW; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + TH, TH); g.moveTo(i + TH, 0); g.lineTo(i, TH); g.stroke(); }
    g.restore();
    g.fillStyle = '#1d2560'; g.beginPath(); g.arc(TW / 2, TH / 2, 58, 0, 7); g.fill(); g.strokeStyle = '#ffd678'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#ffd678'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 17 : 42, a = i * Math.PI / 5 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](TW / 2 + Math.cos(a) * r, TH / 2 + Math.sin(a) * r); } g.fill();
    g.strokeStyle = '#ffd678'; g.lineWidth = 4; rr(g, 24, 24, TW - 48, TH - 48, 14); g.stroke();
  }

  // ======================================================================
  function build() {
    const X = window.NMC3, V3 = X.Vector3, Q4 = X.Quaternion;
    const root = document.createElement('div'); root.className = 'fpv';
    const cv = document.createElement('canvas'); cv.className = 'fcv';
    const lay = document.createElement('div'); lay.className = 'flay';
    root.append(cv, lay);
    const R = new X.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'default' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    R.shadowMap.enabled = true; R.shadowMap.type = X.PCFShadowMap;
    const scene = new X.Scene(), cam = new X.PerspectiveCamera(60, 1, 0.1, 120);
    cam.rotation.order = 'YXZ';

    // ---------- 工具 ----------
    const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new X.CanvasTexture(c); t.colorSpace = X.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return t; };
    const tone = new X.DataTexture(new Uint8Array([140, 205, 255]), 3, 1, X.RedFormat); tone.minFilter = tone.magFilter = X.NearestFilter; tone.needsUpdate = true;
    const toon = color => new X.MeshToonMaterial({ color, gradientMap: tone });
    const matCache = {};
    const toonOf = color => matCache[color] || (matCache[color] = toon(color));
    const ink = new X.MeshBasicMaterial({ color: '#2a1c22', side: X.BackSide });

    // ---------- 灯、夜空、桌子 ----------
    const hemi = new X.HemisphereLight('#fff4dc', '#6a6390', 2.0); scene.add(hemi);
    let night = 0, nightTo = 0; const cDay = new X.Color('#ffe9c2'), cNight = new X.Color('#8fa8ff'), hDay = new X.Color('#fff4dc'), hNight = new X.Color('#8d9be0');
    const sun = new X.DirectionalLight('#ffe9c2', 2.1); sun.position.set(-3.5, 11, 3); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 24 }); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    scene.add(sun);
    const sky = canvasTex(1024, 512, g => {
      const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#0b1030'); gr.addColorStop(.42, '#26265e'); gr.addColorStop(.53, '#5a3f7c'); gr.addColorStop(.6, '#241c3c'); gr.addColorStop(1, '#120d1e');
      g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
      let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(255,250,225,' + (0.35 + rnd() * 0.65) + ')'; g.beginPath(); g.arc(rnd() * 1024, rnd() * 250, rnd() * 1.4 + 0.3, 0, 7); g.fill(); }
      [['#33285a', 262, 34], ['#1f1a3c', 280, 46]].forEach(([c, y0, a], k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 330); for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y0 - a * (0.5 + 0.5 * Math.sin(x * 2 * Math.PI / 1024 * (3 + k * 2) + k * 2)) * (0.7 + 0.3 * Math.sin(x * 2 * Math.PI / 1024 * 9))); g.lineTo(1024, 330); g.fill(); });
      for (let i = 0; i < 46; i++) { const x = rnd() * 1024, h = 26 + rnd() * 34, y = 300; g.fillStyle = '#171231'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, y - h + k * h * .22); g.lineTo(x - 7 - k * 3, y - h * .45 + k * h * .22); g.lineTo(x + 7 + k * 3, y - h * .45 + k * h * .22); g.fill(); } }
    });
    const dome = new X.Mesh(new X.SphereGeometry(55, 32, 20), new X.MeshBasicMaterial({ map: sky, side: X.BackSide })); dome.position.y = 4; scene.add(dome);
    const glowTex = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(255,236,180,1)'); q.addColorStop(.25, 'rgba(255,205,120,.5)'); q.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
    const glow = (x, y, z, s) => { const m = new X.Sprite(new X.SpriteMaterial({ map: glowTex, blending: X.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(s); scene.add(m); return m; };
    glow(-9, 17, -42, 9); { const moon = new X.Mesh(new X.SphereGeometry(1.9, 20, 14), new X.MeshBasicMaterial({ color: '#fff3cf' })); moon.position.set(-9, 17, -42); scene.add(moon); }
    // 一圈小灯串
    const bulbs = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, y = 8.4 - Math.abs(Math.sin(i * Math.PI / 3)) * 0.9; const b = new X.Mesh(new X.SphereGeometry(0.16, 10, 8), new X.MeshBasicMaterial({ color: ['#ffd98a', '#ff9f8a', '#9fd8ff'][i % 3] })); b.position.set(Math.sin(a) * 13, y, Math.cos(a) * 13); scene.add(b); bulbs.push(glow(b.position.x, y, b.position.z, 1.6)); }
    const table = new X.Group(); scene.add(table);
    const floor = new X.Mesh(new X.CircleGeometry(16, 40), new X.MeshLambertMaterial({ color: '#4a3558' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -4; scene.add(floor);
    let Rt = 4.4; // 桌沿半径
    function makeTable(r) {
      while (table.children.length) { const m = table.children.pop(); m.geometry.dispose(); table.remove(m); }
      const felt = canvasTex(1024, 1024, g => {
        const q = g.createRadialGradient(512, 512, 40, 512, 512, 512); q.addColorStop(0, '#3f8f68'); q.addColorStop(.7, '#2b6f4e'); q.addColorStop(1, '#1c4c36'); g.fillStyle = q; g.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2); }
        g.strokeStyle = 'rgba(255,214,120,.5)'; g.lineWidth = 5; g.beginPath(); g.arc(512, 512, 470, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(512, 512, 456, 0, 7); g.stroke();
      });
      const top = new X.Mesh(new X.CircleGeometry(r + 0.55, 56), new X.MeshLambertMaterial({ map: felt })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
      const rim = new X.Mesh(new X.TorusGeometry(r + 0.6, 0.2, 12, 72), toonOf('#a5663a')); rim.rotation.x = Math.PI / 2; rim.position.y = -0.04; rim.castShadow = false;
      const rimInk = new X.Mesh(new X.TorusGeometry(r + 0.6, 0.235, 10, 72), ink); rimInk.rotation.x = Math.PI / 2; rimInk.position.y = -0.04;
      const leg = new X.Mesh(new X.CylinderGeometry(0.9, 1.6, 4, 20), toonOf('#6d4025')); leg.position.y = -2.1;
      table.add(top, rim, rimInk, leg);
    }

    // ---------- 牌 ----------
    const cardShape = (() => { const s = new X.Shape(), w = CW / 2, h = CH / 2, r = 0.1; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; })();
    function faceGeo(flip, z) { // 贴图铺满整张牌；flip 是背面那一片
      const g = new X.ShapeGeometry(cardShape, 4), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CW + 0.5, p.getY(i) / CH + 0.5);
      if (flip) g.rotateY(Math.PI);
      g.translate(0, 0, z); return g;
    }
    const gFront = faceGeo(false, 0.004), gBack = faceGeo(true, -0.004), TT = 0.2, gTF = faceGeo(false, TT / 2 + 0.002), gTB = faceGeo(true, -TT / 2 - 0.002);
    const gSide = new X.BoxGeometry(CW - 0.04, CH - 0.04, TT);
    const gGlow = (() => { const g = new X.PlaneGeometry(CW * 1.5, CH * 1.36); return g; })();
    const hlTex = canvasTex(192, 256, g => { g.shadowColor = '#ffd84d'; g.shadowBlur = 26; g.fillStyle = '#ffe07a'; rr(g, 32, 34, 128, 188, 16); g.fill(); g.fill(); });
    const faceMats = {};
    function faceMat(c, dim) {
      const key = (c === null ? 'back' : c.back ? 'tback' + c.tile : [c.k, c.big, c.name, c.mark, c.tile, c.pid].join('|')) + (dim ? '#d' : '');
      if (!faceMats[key]) {
        const t = dim ? faceMat(c, false).map : canvasTex(TW, TH, g => (c === null || c.back ? drawBack(g, c && c.tile) : drawFace(g, c)));
        faceMats[key] = new X.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: dim ? 0.05 : 0.3, color: dim ? '#77737c' : '#ffffff' });
      }
      return faceMats[key];
    }
    const cards = new Map(); // key -> 牌
    let lite = false;
    function makeCard(key, sp) {
      const g = new X.Group();
      const tile = !!sp.tile;
      const f = new X.Mesh(tile ? gTF : gFront), b = new X.Mesh(tile ? gTB : gBack);
      if (tile) { const sd = new X.Mesh(gSide, toonOf(sp.tile === 'b' ? '#26262f' : '#efe6d2')); sd.castShadow = !lite; g.add(sd); }
      g.add(f, b); f.castShadow = b.castShadow = !lite && !tile; f.userData.key = b.userData.key = key;
      const c = { key, g, f, b, cp: new V3(), cq: new Q4(), cs: 1, wp: new V3(), wq: new Q4(), fly: null, sp: null, hl: null };
      scene.add(g); return c;
    }
    function dropCard(c) { scene.remove(c.g); cards.delete(c.key); }
    function skin(c, sp) {
      const back = sp.tile ? { back: 1, tile: sp.tile } : null;
      c.f.material = sp.c ? faceMat(sp.c, sp.dim) : faceMat(back, sp.dim); c.b.material = faceMat(back, false);
      if (sp.hl && !c.hl) { c.hl = new X.Mesh(gGlow, new X.MeshBasicMaterial({ map: hlTex, transparent: true, depthWrite: false, side: X.DoubleSide })); c.hl.position.z = sp.tile ? 0 : -0.012; if (sp.tile) c.hl.scale.setScalar(1.22); c.g.add(c.hl); }
      if (c.hl) c.hl.visible = !!sp.hl;
    }

    // ---------- 四指卡通手 ----------
    // 右手坐标：手指朝 +Y，手心朝 +Z，拇指在 +X；左手是镜像。每个姿势的顶点一一对应，用 morph 平滑过渡。
    const POSES = {
      relax: { f: [[14, 14, 20], [0, 16, 22], [-14, 18, 26]], t: [48, 15, 20] },
      hold: { f: [[18, -3, 2], [1, -4, 0], [-17, -3, 2]], t: [16, 82, -66] },
      pinch: { f: [[4, 42, 38], [-1, 48, 44], [-8, 56, 50]], t: [12, 52, 12] },
      point: { f: [[2, 2, 3], [0, 88, 82], [-4, 92, 86]], t: [4, 58, 34] },
      open: { f: [[24, -4, 2], [2, -6, 0], [-22, -4, 2]], t: [62, 4, 6] },
      fist: { f: [[3, 88, 84], [0, 90, 86], [-3, 92, 88]], t: [-6, 62, 30] },
      thumb: { f: [[3, 88, 84], [0, 90, 86], [-3, 92, 88]], t: [16, 2, -6] },
      tap: { f: [[8, 34, 30], [0, 18, 22], [-10, 20, 26]], t: [44, 18, 20] },
    };
    const PN = Object.keys(POSES);
    function poseGeo(pose, inf) { // inf：描边时往外胀一圈
      const pos = [], nor = [], idx = []; let base = 0;
      const put = (geo, m) => { geo.applyMatrix4(m); const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } const ix = geo.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base); base += p.count; geo.dispose(); };
      const m4 = (p, q, s) => new X.Matrix4().compose(p, q || new Q4(), s || new V3(1, 1, 1));
      put(new X.SphereGeometry(1, 18, 14), m4(new V3(0, -0.02, 0), null, new V3(0.43 + inf, 0.45 + inf, 0.235 + inf)));
      put(new X.TorusGeometry(0.27, 0.105 + inf, 10, 20), m4(new V3(0, -0.47, 0), new Q4().setFromEuler(new X.Euler(Math.PI / 2, 0, 0)), new V3(1, 0.86, 1))); // 手套口
      const finger = (p0, spread, b1, b2, r, l1, l2, axisY) => {
        const q = new Q4().setFromEuler(new X.Euler(0, 0, -spread * DEG)); if (axisY) q.multiply(new Q4().setFromEuler(new X.Euler(0, axisY * DEG, 0)));
        const q1 = q.clone().multiply(new Q4().setFromEuler(new X.Euler(b1 * DEG, 0, 0))), q2 = q1.clone().multiply(new Q4().setFromEuler(new X.Euler(b2 * DEG, 0, 0)));
        const p1 = p0.clone().add(new V3(0, l1, 0).applyQuaternion(q1));
        put(new X.CapsuleGeometry(r + inf, l1, 5, 12), m4(p0.clone().add(new V3(0, l1 / 2, 0).applyQuaternion(q1)), q1));
        put(new X.CapsuleGeometry(r + inf, l2, 5, 12), m4(p1.clone().add(new V3(0, l2 / 2, 0).applyQuaternion(q2)), q2));
      };
      [0.27, 0, -0.27].forEach((x, i) => finger(new V3(x, 0.3 - Math.abs(x) * 0.18, 0), pose.f[i][0], pose.f[i][1], pose.f[i][2], 0.145, 0.31, 0.25));
      finger(new V3(0.27, -0.12, 0.04), pose.t[0], pose.t[1], pose.t[2], 0.15, 0.3, 0.24, -20);
      return { pos: new X.Float32BufferAttribute(pos, 3), nor: new X.Float32BufferAttribute(nor, 3), idx };
    }
    function handGeo(inf) {
      const all = PN.map(k => poseGeo(POSES[k], inf)), g = new X.BufferGeometry();
      g.setAttribute('position', all[0].pos); g.setAttribute('normal', all[0].nor); g.setIndex(all[0].idx);
      g.morphAttributes.position = all.map(a => a.pos); g.morphAttributes.normal = all.map(a => a.nor); g.morphTargetsRelative = false;
      return g;
    }
    const gHand = handGeo(0), gHandInk = handGeo(0.026);
    const gSleeve = new X.CylinderGeometry(0.29, 0.4, 1, 18, 1); gSleeve.translate(0, -0.5, 0);
    const gSleeveInk = new X.CylinderGeometry(0.318, 0.43, 1.01, 18, 1); gSleeveInk.translate(0, -0.5, 0);
    function makeHand(left, sleeveColor) {
      const g = new X.Group(); if (left) g.scale.x = -1;
      const m = new X.Mesh(gHand, toonOf('#fffaf0')), k = new X.Mesh(gHandInk, ink), s = new X.Mesh(gSleeve, toonOf(sleeveColor)), sk = new X.Mesh(gSleeveInk, ink);
      [m, k].forEach(o => { o.morphTargetInfluences = PN.map((_, i) => (i ? 0 : 1)); o.frustumCulled = false; });
      m.castShadow = s.castShadow = !lite;
      const out = new X.Group(); out.add(g); g.add(m, k); const arm = new X.Group(); arm.add(s, sk); scene.add(out, arm); // 袖子单独一截：永远从手腕连到自己的肩膀
      return { o: out, arm, m, k, s, sk, left, pose: 'relax', p: new V3(), q: new Q4(), init: false };
    }
    const wr = new V3(), UP = new V3(0, 1, 0);
    function handStep(H, tp, tq, pose, dt, speed, sh) {
      const k = H.init ? 1 - Math.exp(-dt * (speed || 9)) : 1; H.init = true;
      H.p.lerp(tp, k); H.q.slerp(tq, k); H.o.position.copy(H.p); H.o.quaternion.copy(H.q);
      const pi = PN.indexOf(pose), kk = 1 - Math.exp(-dt * 12);
      const a = H.m.morphTargetInfluences; let sum = 0;
      for (let i = 0; i < a.length; i++) { a[i] += ((i === pi ? 1 : 0) - a[i]) * kk; sum += a[i]; }
      for (let i = 0; i < a.length; i++) { a[i] /= sum || 1; H.k.morphTargetInfluences[i] = a[i]; }
      wr.set(0, -0.5, 0).applyQuaternion(H.q).add(H.p); H.arm.position.copy(wr); wr.sub(sh); const L = wr.length(); H.arm.quaternion.setFromUnitVectors(UP, wr.divideScalar(L || 1)); H.arm.scale.set(1, Math.max(0.3, L), 1);
    }
    const bx = new V3(), by = new V3(), bz = new V3(), bm = new X.Matrix4();
    function handQ(dir, palm, out) { by.copy(dir).normalize(); bz.copy(palm).addScaledVector(by, -palm.dot(by)).normalize(); bx.crossVectors(by, bz); bm.makeBasis(bx, by, bz); return out.setFromRotationMatrix(bm); }

    // ---------- 座位 ----------
    const seats = new Map(); let me = 0, order = [], key0 = '', spec = null;
    const angOf = s => { // 我在正下方；下家在左手边，依次绕一圈到右手边
      if (s === me) return 0;
      const i = order.indexOf(s), m = order.length;
      if (m === 1) return Math.PI;
      const half = [0, 0, 62, 92, 104, 112, 118, 122, 126, 128, 130, 132][m] || 132;
      return Math.PI + (half - i * 2 * half / (m - 1)) * DEG;
    };
    function clearAll() {
      [...cards.values()].forEach(dropCard);
      seats.forEach(p => { [p.L.o, p.R.o, p.L.arm, p.R.arm, p.body].forEach(o => o && scene.remove(o)); p.lab && p.lab.remove(); p.coins && scene.remove(p.coins.g); p.bar && scene.remove(p.bar, p.barK); }); seats.clear();
      [...pieces.values()].forEach(o => pieces.delete(o.key)); setBoard(null); deckMesh.visible = false; labels.forEach(l => l.el.remove()); labels.clear(); gests.length = 0;
    }
    function makeSeat(s, info) {
      const a = angOf(s), col = SEATC[s % SEATC.length];
      const rig = new X.Object3D(); rig.position.set(Math.sin(a) * Rt, 0, Math.cos(a) * Rt); rig.rotation.y = a; rig.updateMatrixWorld();
      const fan = new X.Object3D(); rig.add(fan);
      const p = { s, a, rig, fan, col, L: makeHand(true, col), R: makeHand(false, col), t: Math.random() * 9, body: null };
      if (s !== me) {
        const b = p.body = new X.Group(); b.position.copy(rig.localToWorld(new V3(0, 0, 1.75))); b.rotation.y = a + Math.PI; // 小动物身子：圆滚滚的毛衣 + 头像当脑袋
        const g1 = new X.SphereGeometry(1, 20, 16), m1 = new X.Mesh(g1, toonOf(col)); m1.scale.set(1.08, 1.5, 0.8); m1.position.y = 0.6;
        const m2 = new X.Mesh(g1, ink); m2.scale.set(1.12, 1.54, 0.84); m2.position.y = 0.6;
        const hd = p.head = new X.Sprite(new X.SpriteMaterial({ map: canvasTex(160, 160, g => { g.font = '122px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(info.ava || '🙂', 80, 88); }), depthWrite: false, transparent: true })); hd.scale.setScalar(2.1); hd.position.y = 2.75;
        b.add(m1, m2, hd); scene.add(b);
      }
      if (!info.noLabel && s !== me) { p.lab = document.createElement('div'); p.lab.className = 'fseat'; p.lab.dataset.seat = s; p.lab.style.setProperty('--sc', col); p.lab.addEventListener('click', () => { if (p.tap) p.tap(); else if (p.edge) lookAtSeat(s); }); lay.appendChild(p.lab); }
      seats.set(s, p); return p;
    }
    // 扇形手牌：第 i 张在 fan 坐标里的位置
    const E = new X.Euler(), tq1 = new Q4(), tq2 = new Q4();
    function fanAt(i, n, mine, up) {
      let row = 0, k = i, m = n;
      if (mine && n > 7) { const a = Math.ceil(n / 2); if (i < a) { row = 1; m = a; } else { k = i - a; m = n - a; } } // 牌多时分前后两排，角标都看得见
      const RAD = mine ? 5.2 : 2.6, W = mine ? (n > 7 ? 1.7 : 1.8) : 1.3, step = m > 1 ? Math.min((mine ? 0.92 : 0.5), W / (m - 1)) / RAD : 0, a = (k - (m - 1) / 2) * step;
      const lift = up ? 0.34 : 0;
      return { p: [Math.sin(a) * (RAD + lift), Math.cos(a) * (RAD + lift) - RAD + row * 0.74, k * 0.014 - row * 0.2 + (up ? 0.02 : 0)], r: [0, 0, -a] };
    }

    // ---------- 牌堆、金币、桌面文字 ----------
    const deckMesh = (() => { const g = new X.Group(), b = new X.Mesh(new X.BoxGeometry(CW * 0.8, 1, CH * 0.8), new X.MeshLambertMaterial({ color: '#efe6cf' })), t = new X.Mesh(gFront, faceMat(null)); b.castShadow = true; b.receiveShadow = true; t.rotation.x = -Math.PI / 2; t.scale.setScalar(0.8); g.add(b, t); g.visible = false; scene.add(g); return Object.assign(g, { b, t }); })();
    const gCoin = new X.CylinderGeometry(0.17, 0.17, 0.07, 18), mCoin = toonOf('#ffc93d'), gCoinInk = new X.CylinderGeometry(0.19, 0.19, 0.075, 18);
    function setCoins(p, n) {
      if (n === undefined || n === null) return;
      if (!p.coins) { p.coins = { g: new X.Group(), n: -1 }; p.coins.g.position.copy(p.rig.localToWorld(new V3(p.s === me ? -1.9 : 1.35, 0, p.s === me ? -2.5 : -1.9))); scene.add(p.coins.g); }
      if (p.coins.n === n) return;
      p.coins.n = n; const g = p.coins.g; while (g.children.length) g.remove(g.children[0]);
      for (let i = 0; i < Math.min(n, 15); i++) { const st = Math.floor(i / 5), x = st * 0.42 - 0.2, y = 0.04 + (i % 5) * 0.078, m = new X.Mesh(gCoin, mCoin), k = new X.Mesh(gCoinInk, ink); m.position.set(x, y, (i * 7 % 3 - 1) * 0.02); k.position.copy(m.position); m.castShadow = !lite; g.add(m, k); }
    }
    const gBar = new X.BoxGeometry(1, 1, 1);
    const labels = new Map();
    function setLabels(list) {
      const seen = new Set();
      (list || []).forEach(l => { seen.add(l.key); let o = labels.get(l.key); if (!o) { o = { el: document.createElement('div') }; lay.appendChild(o.el); labels.set(l.key, o); } o.p = new V3(...l.p); o.el.className = 'flab ' + (l.cls || ''); if (o.t !== l.t) { o.t = l.t; o.el.replaceChildren(NMC.ui.rt(l.t)); } o.el.onclick = l.tap || null; o.el.style.pointerEvents = l.tap ? 'auto' : 'none'; });
      [...labels].forEach(([k, o]) => { if (!seen.has(k)) { o.el.remove(); labels.delete(k); } });
    }

    // ---------- 开源小模型 ----------
    const MCOL = { leafsDark: '#2c6a5c', leafsGreen: '#4f9a55', woodBark: '#8a5a3c', woodBarkDark: '#6a4632', woodInner: '#e0b98a', colorRed: '#e2574c', _defaultMat: '#fff4e2', grass: '#5fa55a', dirt: '#8b6a55', stone: '#a9a7b8', rock: '#7d7890', rockTrack: '#6b6680', crystal: '#7fe0ff', metal: '#ffffff', metalDark: '#c9ccd8', dark: '#3a3d4a', metalRed: '#ffffff', Atlas: '#ffffff' };
    const unpack = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
    function modelGeo(name, k, over) { // k：放大倍数；over：换某个材质的颜色
      const m = NMC.MODELS[name], p = unpack(m.p, Int16Array), c = unpack(m.c, Uint8Array), ix = unpack(m.i, Uint16Array), cs = m.pal.map(n => new X.Color((over && over[n]) || MCOL[n] || '#cccccc'));
      const pos = new Float32Array(ix.length * 3), col = new Float32Array(ix.length * 3);
      ix.forEach((v, i) => { for (let d = 0; d < 3; d++) pos[i * 3 + d] = p[v * 3 + d] / 30000 * (k || 1); const q = cs[c[v]]; col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b; });
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(pos, 3)); g.setAttribute('color', new X.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
    }
    const mModel = new X.MeshToonMaterial({ gradientMap: tone, vertexColors: true });
    // 桌子外面的小营地：松树、帐篷、木桩、蘑菇（每种模型只画一次）
    (() => {
      let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, dm = new X.Object3D();
      const put = (name, k, list) => { const m = new X.InstancedMesh(modelGeo(name, k), mModel, list.length); list.forEach(([a, r, s], i) => { dm.position.set(Math.sin(a) * r, -4, Math.cos(a) * r); dm.rotation.y = a + Math.PI + (rnd() - .5) * .8; dm.scale.setScalar(s); dm.updateMatrix(); m.setMatrixAt(i, dm.matrix); }); m.frustumCulled = false; scene.add(m); };
      const ring = (n, r0, r1, s0, s1, off) => [...Array(n).keys()].map(i => [off + (i + rnd() * .6) / n * Math.PI * 2, r0 + rnd() * (r1 - r0), s0 + rnd() * (s1 - s0)]);
      put('tree_pine', 7.5, ring(15, 13, 17, 0.8, 1.35, 0.1)); put('tree_pine_tall', 9, ring(13, 14, 18, 0.8, 1.3, 0.35)); put('tree_oak', 6, ring(6, 13.5, 16, 0.8, 1.2, 0.8));
      put('tent', 5, [[2.72, 11.8, 1], [-1.95, 12, 0.9], [1.55, 12.4, 0.95]]); put('stump', 1.3, ring(5, 9.5, 11.5, .8, 1.2, 1.1)); put('log', 2, ring(4, 9.5, 11, .8, 1.1, 2.2));
      put('mushroom_red', 0.9, ring(9, 9, 12, .7, 1.4, 0.5)); put('flower_red', 0.9, ring(10, 9, 12, .7, 1.1, 0.9)); put('rock_large', 2.6, ring(5, 11, 13, .7, 1.1, 1.7)); put('crystal_rock', 1.5, ring(4, 10.5, 12.5, .7, 1.1, 2.9));
    })();
    // 桌子中间的小篝火（围桌推理类游戏）
    const flames = []; let fireGlow;
    const campfire = (() => {
      const g = new X.Group(); const pan = new X.Mesh(new X.CylinderGeometry(0.72, 0.6, 0.12, 24), toonOf('#4a4552')); pan.position.y = 0.06; pan.castShadow = true;
      const base = new X.Mesh(modelGeo('campfire', 1.2), mModel); base.position.y = 0.1; const logs = new X.Mesh(modelGeo('log', 0.62), mModel); logs.position.y = 0.12; const l2 = logs.clone(); l2.rotation.y = 1.4; l2.position.y = 0.2;
      g.add(pan, base, logs, l2);
      [['#ff7a2e', 0.27, 0.8, 0, 0], ['#ffb43a', 0.19, 0.62, 0.08, 0.05], ['#ffe98a', 0.11, 0.4, -0.02, 0.09]].forEach(([c, r, h, x, z]) => { const f = new X.Mesh(new X.LatheGeometry([[0, 0], [r * .8, h * .08], [r, h * .25], [r * .72, h * .55], [r * .25, h * .85], [0, h]].map(q => new X.Vector2(...q)), 9), new X.MeshBasicMaterial({ color: c })); f.position.set(x, 0.24, z); g.add(f); flames.push(f); });
      fireGlow = new X.Sprite(new X.SpriteMaterial({ map: glowTex, blending: X.AdditiveBlending, depthWrite: false })); fireGlow.scale.setScalar(1.9); fireGlow.position.y = 1.02; const pool = new X.Mesh(new X.PlaneGeometry(5.6, 5.6), new X.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: .55, blending: X.AdditiveBlending, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.012; g.add(fireGlow, pool); // 火光：空中一团 + 桌面上一片
      g.position.z = -1.1; g.visible = false; scene.add(g); return g;
    })();

    // ---------- 棋子、骰子、钞票、宝石：同一种一次画完，361 颗围棋子也不卡 ----------
    const lathe = (pts, inf) => { const g = new X.LatheGeometry(pts.map(([r, y]) => new X.Vector2(r <= 0 ? 0 : r + inf, y + (y <= 0 ? -inf : inf * 0.6))), 20); g.computeVertexNormals(); return g; };
    const BASE = [[0, 0], [.34, 0], [.36, .06], [.33, .13], [.24, .17]];
    const CHESS = { // 棋子轮廓（半径, 高度），转一圈就是立体棋子
      P: [...BASE, [.15, .3], [.12, .46], [.2, .5], [.13, .54], [.19, .62], [.2, .7], [.14, .8], [0, .84]],
      R: [...BASE, [.2, .3], [.18, .62], [.27, .68], [.28, .9], [.19, .9], [.19, .82], [0, .82]],
      B: [...BASE, [.17, .32], [.12, .62], [.22, .68], [.13, .73], [.2, .86], [.17, .98], [.06, 1.1], [.07, 1.16], [0, 1.2]],
      Q: [...BASE, [.2, .36], [.14, .8], [.25, .87], [.16, .92], [.27, 1.16], [.19, 1.13], [.1, 1.2], [.1, 1.28], [0, 1.33]],
      K: [...BASE, [.21, .36], [.16, .86], [.27, .93], [.18, .98], [.25, 1.2], [.12, 1.27], [0, 1.28]],
      N: [...BASE, [.27, .24], [0, .26]],
    };
    const HORSE = [[-.2, .2], [.22, .2], [.24, .42], [.2, .72], [.1, .95], [.03, 1.1], [-.03, .98], [-.17, .9], [-.31, .72], [-.33, .6], [-.24, .56], [-.12, .64], [-.08, .56], [-.2, .4]];
    const horseGeo = inf => { const sh = new X.Shape(); HORSE.forEach(([x, y], i) => { const cx = 0, cy = .6, k = 1 + inf * 2.2; sh[i ? 'lineTo' : 'moveTo'](cx + (x - cx) * k, cy + (y - cy) * k); }); const g = new X.ExtrudeGeometry(sh, { depth: .2 + inf * 2, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }); g.translate(0, 0, -.1 - inf); g.rotateY(Math.PI / 2); return g; };
    const crossGeo = inf => { const a = new X.BoxGeometry(.07 + inf * 2, .24 + inf * 2, .07 + inf * 2); a.translate(0, 1.38, 0); return a; }, barGeo = inf => { const a = new X.BoxGeometry(.2 + inf * 2, .07 + inf * 2, .07 + inf * 2); a.translate(0, 1.4, 0); return a; };
    const mTint = toon('#ffffff'), INK = 0.022;
    const flat = (r, h, y, n) => { const g = new X.CylinderGeometry(r, r, h, n || 28); g.translate(0, y, 0); return g; };
    function kindOf(k) { // 每种小件由哪几块组成：geo 形状、mat 材质、tint 跟着这一颗的颜色变
      if (k === 'stone') { const g = new X.SphereGeometry(1, 20, 12); g.scale(.46, .17, .46); g.translate(0, .165, 0); return [{ geo: g, mat: new X.MeshLambertMaterial({ color: '#ffffff' }), tint: 1 }]; }
      if (k === 'disc') return [{ geo: flat(.42, .08, .04), mat: toon('#24242c') }, { geo: flat(.42, .08, -.04), mat: toon('#f8f4ea') }];
      if (k[0] === 'c' && CHESS[k[1]]) {
        const t = k[1], out = [{ geo: lathe(CHESS[t], 0), mat: mTint, tint: 1 }, { geo: lathe(CHESS[t], INK), mat: ink, ns: 1 }];
        if (t === 'N') out.push({ geo: horseGeo(0), mat: mTint, tint: 1 }, { geo: horseGeo(INK), mat: ink, ns: 1 });
        if (t === 'K') out.push({ geo: crossGeo(0), mat: mTint, tint: 1 }, { geo: barGeo(0), mat: mTint, tint: 1 }, { geo: crossGeo(INK), mat: ink, ns: 1 }, { geo: barGeo(INK), mat: ink, ns: 1 });
        return out;
      }
      if (k.startsWith('xq')) { // 象棋：圆木棋子，字刻在上面
        const ch = k[3], red = k[2] === 'r', tex = canvasTex(160, 160, g => { g.fillStyle = '#f3dcae'; g.fillRect(0, 0, 160, 160); g.strokeStyle = g.fillStyle = red ? '#c02f22' : '#1c1c20'; g.lineWidth = 6; g.beginPath(); g.arc(80, 80, 66, 0, 7); g.stroke(); g.font = '800 94px "STKaiti","KaiTi","Kaiti SC","Noto Serif SC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 80, 86); });
        const top = new X.CircleGeometry(.43, 28); top.rotateX(-Math.PI / 2); top.translate(0, .201, 0);
        return [{ geo: flat(.44, .2, .1), mat: toon('#dcb87c') }, { geo: top, mat: new X.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .25 }) }, { geo: flat(.465, .22, .1), mat: ink, ns: 1 }];
      }
      if (k === 'ship') { const g = modelGeo('racer_ship', .95); g.rotateY(Math.PI); return [{ geo: g, mat: mModel, tint: 1 }]; }
      if (k === 'gem') return [{ geo: modelGeo('gem_pink', 1), mat: new X.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .12 }), tint: 1 }];
      if (k === 'rock') return [{ geo: modelGeo('rock_small', .85, { grass: '#8d8a9c', dirt: '#6f6c80' }), mat: mModel }];
      if (k === 'bubble') return [{ geo: new X.SphereGeometry(.5, 16, 12), mat: new X.MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: .32, depthWrite: false }), ns: 1 }];
      if (k === 'dot') return [{ geo: flat(.13, .03, 0, 16), mat: new X.MeshBasicMaterial({ color: '#ffffff' }), tint: 1, ns: 1 }];
      if (k === 'bill') { const tex = canvasTex(128, 72, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 72); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; g.strokeRect(7, 7, 114, 58); g.fillStyle = 'rgba(0,0,0,.55)'; g.font = '900 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¥', 64, 38); }); const g = new X.BoxGeometry(.62, .05, .36); g.translate(0, .025, 0); return [{ geo: g, mat: new X.MeshLambertMaterial({ map: tex }), tint: 1 }]; }
      if (k === 'die') { const PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }; // 六个面：右1 左6 上2 下5 前3 后4
        const face = n => { const t = canvasTex(96, 96, g => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 96, 96); g.strokeStyle = '#cbbfa6'; g.lineWidth = 4; g.strokeRect(2, 2, 92, 92); g.fillStyle = n === 1 || n === 4 ? '#d2332b' : '#22222a'; PIP[n].forEach(i => { g.beginPath(); g.arc(24 + (i % 3) * 24, 24 + Math.floor(i / 3) * 24, n === 1 ? 15 : 9, 0, 7); g.fill(); }); }); return new X.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .25 }); };
        return [{ geo: new X.BoxGeometry(1, 1, 1), mat: [1, 6, 2, 5, 3, 4].map(face) }, { geo: new X.BoxGeometry(1.06, 1.06, 1.06), mat: ink, ns: 1 }]; }
      return [{ geo: new X.SphereGeometry(.3, 12, 8), mat: mTint, tint: 1 }];
    }
    const DIEQ = { 1: [0, 0, Math.PI / 2], 6: [0, 0, -Math.PI / 2], 2: [0, 0, 0], 5: [Math.PI, 0, 0], 3: [-Math.PI / 2, 0, 0], 4: [Math.PI / 2, 0, 0] }; // 把某个面转到朝上
    const kinds = new Map(), pieces = new Map(); let pDirty = true;
    function batch(k, n) {
      let b = kinds.get(k);
      if (!b || b.cap < n) {
        const defs = b ? b.defs : kindOf(k); if (b) b.m.forEach(m => { scene.remove(m); m.dispose(); });
        b = { defs, cap: Math.max(6, Math.ceil(n * 1.6)) }; b.m = defs.map(d => { const m = new X.InstancedMesh(d.geo, d.mat, b.cap); m.frustumCulled = false; m.castShadow = !d.ns; m.receiveShadow = !d.ns; if (d.tint) m.setColorAt(0, new X.Color('#ffffff')); scene.add(m); return m; }); kinds.set(k, b);
      }
      return b;
    }
    // p: {key,k,x,z,y,yaw,s,color,up,face,from:{seat}|{key},carrier,delay,spin,exit,arc}
    function pieceQ(p, q) { if (p.k === 'die') return q.setFromEuler(E.set(0, p.yaw || 0, 0)).multiply(tq1.setFromEuler(E.set(...DIEQ[p.face || 1]))); q.setFromEuler(E.set(0, p.yaw || 0, 0)); if (p.up === false) q.multiply(tq1.setFromEuler(E.set(0, 0, Math.PI))); return q; }
    const PH = { stone: .2, disc: .1, ship: .3, gem: .5, bill: .05, die: .5, cP: .6, cR: .7, cN: .8, cB: .9, cQ: 1, cK: 1.1 };
    function setPieces(list, first) {
      const seen = new Set(); pDirty = true;
      list.forEach(p => {
        seen.add(p.key); let o = pieces.get(p.key); const isNew = !o;
        if (!o) { o = { key: p.key, wp: new V3(), wq: new Q4(), tp: new V3(), tq: new Q4(), cs: 0, color: new X.Color('#ffffff'), fly: null }; pieces.set(p.key, o); }
        const prev = o.sp; o.sp = p; o.gone = false; o.tp.set(p.x, p.y || 0, p.z); pieceQ(p, o.tq); o.color.set(p.color || '#ffffff'); o.ts = p.s || 1; o.ph = (PH[p.k] || .2) * o.ts;
        if (isNew) {
          let ok = false;
          if (!first && p.from && p.from.key && pieces.has(p.from.key)) { const q = pieces.get(p.from.key); o.wp.copy(q.wp); o.wq.copy(q.wq); o.cs = o.ts; ok = true; }
          else if (!first && p.from && seats.has(p.from.seat)) { o.wp.copy(seats.get(p.from.seat).rig.localToWorld(tmpP.set(0.9, 0.9, -0.2))); o.wq.copy(o.tq); o.cs = o.ts; ok = true; }
          if (ok) flyPiece(o, p); else { o.wp.copy(o.tp); o.wq.copy(o.tq); o.cs = first ? o.ts : 0.01; }
        } else if (Math.hypot(prev.x - p.x, prev.z - p.z) > 0.05 || prev.up !== p.up || prev.face !== p.face || prev.roll !== p.roll) flyPiece(o, p);
      });
      pieces.forEach(o => { if (seen.has(o.key) || o.gone) return; o.gone = true; const ex = o.sp.exit; if (ex && seats.has(ex.seat) && !reduced()) { o.tp.copy(seats.get(ex.seat).rig.localToWorld(tmpP.set(-1.5, 0.1, -0.5))); flyPiece(o, { delay: ex.delay === undefined ? 0.45 : ex.delay, dur: 0.6 }); o.fly.end = () => pieces.delete(o.key); o.ts *= 0.6; } else pieces.delete(o.key); });
    }
    const tmpP = new V3(), tmpM = new X.Matrix4(), tmpS = new V3(), tmpQ = new Q4(), SPIN = new V3(0.7, 0.35, 0.62).normalize();
    function flyPiece(o, p) { if (reduced()) { o.fly = null; o.wp.copy(o.tp); o.wq.copy(o.tq); return; } const by = p.carrier === undefined ? null : p.carrier; o.fly = { t: -(p.delay || (by !== null ? 0.18 : 0)), dur: p.dur || (p.spin ? 0.95 : 0.6), p0: o.wp.clone(), q0: o.wq.clone(), s0: o.cs || o.ts, arc: p.arc === undefined ? 0.7 : p.arc, by, spin: p.spin || 0 }; }
    function piecesStep(dt, now) {
      let mv = pDirty; const k = 1 - Math.exp(-dt * 14);
      pieces.forEach(o => {
        const F = o.fly;
        if (F) { mv = true; F.t += dt; if (F.t >= 0) { const u = clamp(F.t / F.dur, 0, 1), e = ease(u); o.wp.lerpVectors(F.p0, o.tp, F.spin ? u * (2 - u) : e); o.wp.y += F.spin ? Math.abs(Math.sin(u * Math.PI * 2.5)) * F.arc * (1 - u) : Math.sin(u * Math.PI) * F.arc; o.wq.slerpQuaternions(F.q0, o.tq, e); if (F.spin) o.wq.premultiply(tmpQ.setFromAxisAngle(SPIN, (1 - u) * (1 - u) * F.spin)); o.cs = F.s0 + (o.ts - F.s0) * e; if (u >= 1) { o.fly = null; pDirty = true; if (F.end) F.end(); return; } } }
        else if (o.wp.distanceToSquared(o.tp) > 1e-6 || Math.abs(o.cs - o.ts) > 1e-3) { o.wp.lerp(o.tp, k); o.cs += (o.ts - o.cs) * k; mv = true; }
        else if (o.sp.float) mv = true;
      });
      if (!mv) return; pDirty = false;
      const by = {}; pieces.forEach(o => { (by[o.sp.k] = by[o.sp.k] || []).push(o); });
      kinds.forEach((b, key) => { if (!by[key]) b.m.forEach(m => { m.count = 0; }); });
      Object.keys(by).forEach(key => {
        const a = by[key], b = batch(key, a.length);
        a.forEach((o, i) => {
          tmpP.copy(o.wp); tmpQ.copy(o.wq);
          if (o.sp.float && !reduced()) { tmpP.y += Math.sin(now * 2 + o.wp.x * 3) * 0.03; tmpQ.premultiply(tq2.setFromAxisAngle(UP, now * 0.9 + o.wp.z)); }
          tmpM.compose(tmpP, tmpQ, tmpS.setScalar(o.cs)); b.m.forEach((m, j) => { m.setMatrixAt(i, tmpM); if (b.defs[j].tint) m.setColorAt(i, o.color); });
        });
        b.m.forEach(m => { m.count = a.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
      });
    }

    // ---------- 棋盘 ----------
    // board: {key, w, h（格数）, cell（一格多大）, pad（边框）, wood, sig, draw(g, W, H, 一格几像素, 边框几像素), onCell(i), hitH（棋子多高，方便点到棋子身上）, solid(i)}
    let bd = null; const BT = 0.22;
    function setBoard(b) {
      if (bd && (!b || bd.sp.key !== b.key)) { scene.remove(bd.g); bd.tex.dispose(); bd.m.geometry.dispose(); bd = null; }
      if (!b) return;
      if (!bd) {
        const w = b.w * b.cell + b.pad * 2, d = b.h * b.cell + b.pad * 2, c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * d / w);
        const tex = new X.CanvasTexture(c); tex.colorSpace = X.SRGBColorSpace; tex.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
        const side = toonOf(b.wood || '#b07a45'), top = new X.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .12 }), g = new X.Group();
        const m = new X.Mesh(new X.BoxGeometry(w, BT, d), [side, side, top, side, side, side]), kk = new X.Mesh(new X.BoxGeometry(w + .06, BT + .04, d + .06), ink); m.position.y = kk.position.y = BT / 2; m.receiveShadow = true; m.castShadow = true;
        g.add(m, kk); scene.add(g); bd = { g, m, tex, c, w, d };
      }
      bd.sp = b;
      if (bd.sig !== b.sig) { bd.sig = b.sig; const g = bd.c.getContext('2d'), u = 1024 / bd.w; g.save(); b.draw(g, bd.c.width, bd.c.height, b.cell * u, b.pad * u); g.restore(); bd.tex.needsUpdate = true; }
    }
    // 第 i 格在桌面上的位置
    const cellPos = (b, i) => ({ x: (i % b.w - (b.w - 1) / 2) * b.cell, z: (Math.floor(i / b.w) - (b.h - 1) / 2) * b.cell, y: BT });
    function boardAt(x, y) { // 点到哪一格：先看有没有点在立着的棋子身上，再看棋盘平面
      if (!bd || !bd.sp.onCell) return null;
      const r = cv.getBoundingClientRect(); nd.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(nd, cam);
      const o = ray.ray.origin, d = ray.ray.direction, b = bd.sp, at = h => { const t = (h - o.y) / d.y; if (t <= 0) return null; const cx = Math.round((o.x + d.x * t) / b.cell + (b.w - 1) / 2), cy = Math.round((o.z + d.z * t) / b.cell + (b.h - 1) / 2); return cx < 0 || cy < 0 || cx >= b.w || cy >= b.h ? null : cy * b.w + cx; };
      if (b.hitH) for (let k = 3; k > 0; k--) { const i = at(BT + b.hitH * k / 3); if (i !== null && b.solid(i, k / 3)) return i; }
      return at(BT);
    }
    function bodyAt(x, y) { const r = cv.getBoundingClientRect(); nd.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(nd, cam); let best = null, bd2 = 1e9; seats.forEach(p => { if (!p.body) return; tmpP.copy(p.body.position); tmpP.y += 1.4; const d = ray.ray.distanceSqToPoint(tmpP); if (d < 1.9 && d < bd2) { bd2 = d; best = p.s; } }); return best; }

    // ---------- 桌面清单 → 画面 ----------
    // 牌的位置：zone 'fan'（手里，座位 seat 的第 i/n 张）或 'table'（桌面世界坐标 x,z，up=牌面朝上）或 'stand'（立在座位面前的牌架上）
    const W0 = new X.Object3D(); // 世界原点
    function place(sp) { // 返回 {anchor,p,q,s}
      const q = new Q4(); let anchor = W0, p;
      if (sp.zone === 'fan') { const f = fanAt(sp.i, sp.n, sp.seat === me, sp.sel); anchor = seats.get(sp.seat).fan; p = new V3(...f.p); q.setFromEuler(E.set(...f.r)); if (sp.hide) q.multiply(tq2.setFromEuler(E.set(0, Math.PI, 0))); return { anchor, p, q, s: sp.s || 1 }; }
      if (sp.zone === 'rack') { // 数字密码：立着的牌，数字朝主人；翻开的牌向外躺倒，全桌都读得到
        anchor = seats.get(sp.seat).rig; const mine = sp.seat === me, w = 0.86 * (sp.s || 1), x = (sp.i - (sp.n - 1) / 2) * w * (mine ? 1 : -1), /* 从我这边看也是从左到右由小到大 */ z = (mine ? -0.3 : -0.75);
        if (sp.up && !mine) { p = new V3(x, 0.16, z - 0.55); q.setFromEuler(E.set(0, Math.PI, 0)).multiply(tq1.setFromEuler(E.set(-68 * DEG, 0, 0))); }
        else if (sp.up) { p = new V3(x, 0.24, z - 0.5); q.setFromEuler(E.set(-80 * DEG, 0, 0)); }
        else { p = new V3(x, 0.68 * (sp.s || 1) + (sp.sel ? 0.4 : 0) + (mine ? 0.34 : 0.04), z); q.setFromEuler(E.set((mine ? -34 : -10) * DEG, 0, 0)); }
        return { anchor, p, q, s: (sp.s || 1) * 0.8 };
      }
      p = new V3(sp.x, (sp.y || 0) + 0.02, sp.z);
      q.setFromEuler(E.set(0, sp.yaw || 0, 0)).multiply(tq1.setFromEuler(E.set(-Math.PI / 2, 0, 0))); if (!sp.up) q.multiply(tq2.setFromEuler(E.set(0, Math.PI, 0)));
      return { anchor, p, q, s: sp.s || 0.8 };
    }
    const worldOf = (pl, op, oq) => { pl.anchor.updateWorldMatrix(true, false); op.copy(pl.p).applyMatrix4(pl.anchor.matrixWorld); pl.anchor.getWorldQuaternion(oq); oq.multiply(pl.q); };
    function source(from, c) { // 新牌从哪里来
      let pl = null;
      if (from === 'deck' && spec && spec.deck) pl = place({ zone: 'table', x: spec.deck.x, z: spec.deck.z, y: 0.02 + spec.deck.n * 0.012, up: false });
      else if (from && from.key && cards.has(from.key)) { const o = cards.get(from.key); c.wp.copy(o.wp); c.wq.copy(o.wq); c.cs = o.cs; return true; }
      else if (from && from.seat !== undefined && seats.has(from.seat)) { const n = from.n || 3; pl = place({ zone: from.rack ? 'rack' : 'fan', seat: from.seat, i: from.i !== undefined ? from.i : Math.floor(n / 2), n }); }
      if (!pl) return false;
      worldOf(pl, c.wp, c.wq); c.cs = pl.s; return true;
    }
    // 换了游戏/座位/人数：整张桌子重摆（一台手机传着玩时，上一位的牌会被完全清掉）
    let fresh = false, introId = '';
    function prepare(sp) {
      const nk = [sp.id, sp.me, sp.n, sp.seats.length, sp.mk || ''].join('|');
      if (nk !== key0) {
        fresh = true; clearAll(); key0 = nk; me = sp.me; order = []; const N = sp.seats.length, at = sp.seats.findIndex(x => x.s === me); for (let i = 1; i < N; i++) order.push(sp.seats[(at + i) % N].s);
        lite = N > 6; Rt = sp.Rt || (N > 10 ? 6.2 : N > 7 ? 5.6 : N > 4 ? 4.9 : 4.4); makeTable(Rt); Object.assign(eye, { h: EYE_H, b: EYE_B, p: LOOK0.pitch }, sp.eye); Object.assign(eyeTo, eye); campfire.visible = !!sp.camp;
        sp.seats.forEach(x => makeSeat(x.s, x));
        look.drag.yaw = look.drag.pitch = 0; look.cur.yaw = 0; const calm = reduced() || introId === sp.id + '|' + sp.n; introId = sp.id + '|' + sp.n; look.cur.pitch = calm ? eye.p : -8 * DEG; look.intro = calm ? 0 : 1.1; // 开局先看一眼对面的人，再低头看牌；传手机换人、连着再来一局时不重放
        gseen = {};
      }
      return fresh;
    }
    function set(sp) {
      const first = prepare(sp);
      fresh = false; spec = sp;
      sp.seats.forEach(x => {
        const p = seats.get(x.s); p.info = x; p.tap = x.tap || null; setCoins(p, x.coins);
        if (x.rack) { // 数字密码的木牌架
          if (!p.bar) { p.bar = new X.Mesh(gBar, toonOf('#a5663a')); p.barK = new X.Mesh(gBar, ink); [p.bar, p.barK].forEach(b => { b.position.copy(p.rig.localToWorld(new V3(0, 0.1, x.s === me ? -0.3 : -0.75))); b.rotation.y = p.a; scene.add(b); }); p.bar.castShadow = p.bar.receiveShadow = true; }
          p.bar.scale.set(x.rackW + 0.3, x.s === me ? 0.42 : 0.2, 0.5); p.barK.scale.set(x.rackW + 0.36, x.s === me ? 0.48 : 0.26, 0.56);
        }
        if (p.lab) { const tx = (x.cur ? '▶ ' : '') + x.name + '\u0001' + (x.tag || ''); if (p.tx !== tx) { p.tx = tx; const b = document.createElement('b'); b.textContent = (x.cur ? '▶ ' : '') + x.name; const i = document.createElement('i'); i.appendChild(NMC.ui.rt(x.tag || '')); const v = document.createElement('u'); v.textContent = x.ava || ''; p.lab.replaceChildren(v, b, i); } p.lab.classList.toggle('cur', !!x.cur); p.lab.classList.toggle('out', !!x.out); p.lab.classList.toggle('tgt', !!x.tap); }
      });
      const dk = sp.deck; deckMesh.visible = !!dk && dk.n > 0; if (deckMesh.visible) { const h = Math.max(0.03, dk.n * 0.013); deckMesh.position.set(dk.x, 0, dk.z); deckMesh.b.scale.y = h; deckMesh.b.position.y = h / 2; deckMesh.t.position.y = h + 0.005; }
      Object.assign(eyeTo, { h: EYE_H, b: EYE_B, p: LOOK0.pitch }, sp.eye); nightTo = sp.night ? 1 : 0; setBoard(sp.board); setPieces(sp.pieces || [], first);
      const seen = new Set();
      sp.cards.forEach((c, order0) => {
        seen.add(c.key);
        const pl = place(c); let o = cards.get(c.key);
        const isNew = !o; if (!o) { o = makeCard(c.key, c); cards.set(c.key, o); }
        const prev = o.sp; o.gone = null;
        if (isNew) {
          const has = !first && c.from && source(c.from, o);
          o.pl = pl; o.cp.copy(pl.p); o.cq.copy(pl.q);
          if (has) startFly(o, c, order0); else { o.cs = pl.s; worldOf(pl, o.wp, o.wq); if (!first) o.pop = 0.01; }
        } else {
          const moved = prev.zone !== c.zone || (c.zone === 'table' && Math.hypot(prev.x - c.x, prev.z - c.z) > 0.9), flipped = (prev.up !== c.up && c.zone !== 'fan') || !!prev.hide !== !!c.hide;
          if (o.pl.anchor !== pl.anchor) { o.cp.copy(pl.p); o.cq.copy(pl.q); }
          o.pl = pl;
          if (moved || flipped) startFly(o, c, order0, !moved);
        }
        o.sp = c; skin(o, c);
      });
      [...cards.values()].forEach(o => { if (seen.has(o.key) || o.gone) return; const ex = o.sp.exit; if (ex && seats.has(ex.seat)) { o.gone = 'exit'; startFly(o, Object.assign({}, o.sp, { delay: ex.delay || 0, carrier: null, dur: 0.7 }), 0); o.pl = { anchor: seats.get(ex.seat).rig, p: new V3((Math.random() - .5) * .4, 0.4, -0.3), q: o.pl.q.clone(), s: 0.45 }; o.fly.end = () => dropCard(o); } else dropCard(o); });
      setLabels(sp.labels);
      (sp.gests || []).forEach(g => gest(g));
    }
    function startFly(o, c, i, inPlace) {
      if (reduced()) { o.fly = null; return; }
      o.fly = { t: -(c.delay || 0), dur: c.dur || (inPlace ? 0.45 : 0.62), p0: o.wp.clone(), q0: o.wq.clone(), s0: o.cs, arc: inPlace ? 0.55 : 0.7, by: c.carrier === undefined || c.carrier === null ? null : c.carrier, flat: c.flipFirst ? place(c).q : null };
      if (o.fly.by !== null && o.fly.t === 0) o.fly.t = -0.16; // 手先伸过来捏住牌
    }

    // ---------- 手势 ----------
    const gests = []; // {s, k:'point'|'thumb'|'open'|'slap', to, t, dur, id}
    let gseen = {};
    function gest(g) { if (g.id && gseen[g.s + g.k] === g.id) return; if (g.id) gseen[g.s + g.k] = g.id; const o = Object.assign({ t: 0, dur: 1.9 }, g); gests.push(o); }
    const tmpA = new V3(), tmpB = new V3(), tmpC = new V3(), tmpD = new V3(), shL = new V3(), tq = new Q4(), DOWN = new V3(0, -1, 0);
    function targetPos(to, out) { // 指向：某张牌、某个座位
      if (to.piece && pieces.has(to.piece)) return out.copy(pieces.get(to.piece).wp);
      if (to.card && cards.has(to.card)) return out.copy(cards.get(to.card).wp);
      if (to.seat !== undefined && seats.has(to.seat)) { seats.get(to.seat).fan.getWorldPosition(out); return out; }
      return null;
    }
    function seatStep(p, dt, now) {
      p.t += dt; const x = p.info || {}, mine = p.s === me, out = x.out, slow = reduced() ? 0 : 1;
      const br = Math.sin(p.t * 1.5) * 0.035 * slow, sw = Math.sin(p.t * 0.8 + p.s) * 0.02 * slow;
      // 牌扇的位置和倾角：自己的牌面正对眼睛；别人的牌立着，我们只看到牌背
      if (mine) { const low = (x.nFan || 0) > 7 ? 0.42 : 0; p.low = (p.low === undefined ? low : p.low + (low - p.low) * Math.min(1, dt * 5)); p.fan.position.set(0.02 + sw, 1.86 + br - p.low * 0.7, 0.42 + p.low); if (x.fan) p.fan.position.set(x.fan[0], x.fan[1] + br, x.fan[2]); p.fan.rotation.set(-56 * DEG, 0, sw * 0.6); }
      else { p.fan.position.set(-0.1 + sw, 1.42 + br, 0.18); p.fan.rotation.set(-17 * DEG + br * 0.4, sw * 2, 0); }
      p.fan.updateMatrixWorld();
      const n = x.nFan || 0;
      const sh = p.rig.localToWorld(tmpC.set(mine ? 1.7 : 0.72, mine ? 1.7 : 1.35, mine ? 2.6 : 1.6)), sl = p.rig.localToWorld(shL.set(mine ? -0.75 : -0.72, mine ? -0.2 : 1.35, mine ? 2.5 : 1.6));
      // 左手：捏着牌扇的下沿；没牌或出局就平放在桌上
      if (n > 0 && !x.rack && !out) { tmpA.set(mine ? -0.12 : -0.3, (mine ? -0.86 : -0.98) * (x.fanS || 1), -0.3).applyMatrix4(p.fan.matrixWorld); p.fan.getWorldQuaternion(tq); tq.multiply(tq1.setFromEuler(E.set(0, 0, mine ? -0.05 : -0.42))); handStep(p.L, tmpA, tq, 'hold', dt, 14, sl); }
      else { tmpA.set(x.rack ? -(x.rackW || 2) / 2 - 0.62 : x.rest ? -x.rest[0] : -1.0, 0.27, x.rack ? -0.35 : x.rest ? x.rest[1] : -0.1); p.rig.localToWorld(tmpA); tmpB.set(0.12, -0.06, -1).applyQuaternion(p.rig.quaternion); handQ(tmpB, DOWN, tq); handStep(p.L, tmpA, tq, out ? 'open' : 'relax', dt, 6, sl); }
      // 右手：拿牌 > 指人 > 手势 > 轮到自己时犹豫 > 休息
      let car = null; for (const o of cards.values()) if (o.fly && o.fly.by === p.s && o.fly.t < o.fly.dur && o.fly.t > -0.5) { car = o; break; }
      if (!car) for (const o of pieces.values()) if ((o.fly && o.fly.by === p.s && o.fly.t < o.fly.dur && o.fly.t > -0.5)) { car = o; break; }
      const gs = gests.find(g => g.s === p.s);
      const aim = gs && gs.k === 'point' ? gs.to : x.aim;
      if (car) { tmpB.copy(car.wp).sub(sh); tmpB.y = Math.min(tmpB.y, -0.3) - 0.5; tmpB.normalize(); handQ(tmpB, DOWN, tq); tmpA.copy(car.wp).addScaledVector(tmpB, -0.62); tmpA.y += 0.14 + (car.ph || 0); handStep(p.R, tmpA, tq, 'pinch', dt, 26, sh); }
      else if (aim && targetPos(aim, tmpA)) {
        tmpD.copy(tmpA); const near = !!aim.card; tmpB.copy(tmpD).sub(sh); const d = tmpB.length(); tmpB.normalize();
        const reach = near ? d - 1.15 : Math.min(d * 0.5, 3.2); tmpA.copy(sh).addScaledVector(tmpB, reach); tmpA.y = Math.max(tmpA.y + (near ? 0.3 : 0.25), 0.4); tmpA.addScaledVector(tmpB, Math.sin(p.t * 5) * 0.07 * slow);
        tmpB.copy(tmpD).sub(tmpA); handQ(tmpB, DOWN, tq); handStep(p.R, tmpA, tq, 'point', dt, 8, sh);
      } else if (gs) {
        const up = gs.k === 'thumb' ? 2.3 : 2.0, wave = Math.sin(gs.t * 9) * (gs.k === 'thumb' ? 0.1 : 0.05) * slow;
        p.rig.localToWorld(tmpA.set(1.25, up + wave, -0.35)); tmpB.set(gs.k === 'thumb' ? -1 : 0, gs.k === 'thumb' ? 0.02 : 1, 0).applyQuaternion(p.rig.quaternion);
        tmpD.set(0, 0, gs.k === 'thumb' ? 1 : -1).applyQuaternion(p.rig.quaternion); handQ(tmpB, tmpD, tq); handStep(p.R, tmpA, tq, gs.k, dt, 8, sh);
      } else if (x.cur && n > 0 && !out && !x.rack && !mine) { // 想出哪张：手在牌上方来回比划
        const w = Math.sin(p.t * 1.7) * 0.5; tmpA.set(w + 0.25, 1.15 + Math.abs(Math.sin(p.t * 3.4)) * 0.06, 0.5).applyMatrix4(p.fan.matrixWorld); tmpB.set(-0.25, -0.95, -0.2).applyQuaternion(p.rig.quaternion); tmpD.set(0, 0.1, -1).applyQuaternion(p.rig.quaternion); handQ(tmpB, tmpD, tq); handStep(p.R, tmpA, tq, 'pinch', dt, 6, sh);
      } else {
        const tapping = x.cur && Math.sin(p.t * 1.1) > 0 && Math.sin(p.t * 11) > 0.2;
        p.rig.localToWorld(tmpA.set(x.rack ? (x.rackW || 2) / 2 + 0.62 : x.rest ? x.rest[0] : mine ? 1.55 : 1.25, 0.27, x.rack ? -0.35 : x.rest ? x.rest[1] : mine ? -0.55 : -0.35)); tmpB.set(-0.14, -0.05, -1).applyQuaternion(p.rig.quaternion); handQ(tmpB, DOWN, tq); handStep(p.R, tmpA, tq, out ? 'open' : tapping ? 'tap' : 'relax', dt, 6, sh);
      }
      if (p.body) { p.body.position.y = br * 0.8; p.head.position.y = 2.75 + br - (out ? 0.5 : 0); p.head.position.x = x.cur ? Math.sin(p.t * 2) * 0.06 * slow : 0; p.head.material.opacity = out ? 0.45 : 1; p.head.material.rotation = out ? 0.35 : sw * 2; }
    }
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const ep = new V3(), eq = new Q4();
    function cardStep(o, dt, now) {
      const k = 1 - Math.exp(-dt * 13), F = o.fly;
      o.cp.lerp(o.pl.p, k); o.cq.slerp(o.pl.q, k);
      const m = o.pl.anchor; ep.copy(o.cp).applyMatrix4(m.matrixWorld); m.getWorldQuaternion(eq); eq.multiply(o.cq);
      if (F) {
        F.t += dt;
        if (F.t < 0) { if (F.flat) { o.wq.slerp(F.flat, 1 - Math.exp(-dt * 9)); F.q0.copy(o.wq); } }
        else {
          const u = clamp(F.t / F.dur, 0, 1), e = ease(u);
          o.wp.lerpVectors(F.p0, ep, e); o.wp.y += Math.sin(u * Math.PI) * F.arc; o.wq.slerpQuaternions(F.q0, eq, e); o.cs = F.s0 + (o.pl.s - F.s0) * e;
          if (u >= 1) { o.fly = null; if (F.end) { F.end(); return; } }
        }
      } else { o.wp.copy(ep); o.wq.copy(eq); o.cs += (o.pl.s - o.cs) * k; }
      if (o.pop) { o.pop = Math.min(1, o.pop + dt * 4); if (o.pop >= 1) o.pop = 0; }
      o.g.position.copy(o.wp); o.g.quaternion.copy(o.wq); o.g.scale.setScalar(o.cs * (o.pop || 1));
      if (o.hl && o.hl.visible) o.hl.material.opacity = 0.55 + 0.4 * Math.sin(now * 4.5);
    }

    // ---------- 镜头 ----------
    const eye = { h: EYE_H, b: EYE_B, p: LOOK0.pitch }; // 每款游戏可以有自己的坐姿：棋盘游戏俯身看棋盘，抬头时回到正常坐高
    const eyeTo = { h: EYE_H, b: EYE_B, p: LOOK0.pitch };
    const look = { cur: { yaw: 0, pitch: LOOK0.pitch }, drag: { yaw: 0, pitch: 0 }, gyro: { yaw: 0, pitch: 0 }, auto: null, intro: 0, on: false, ref: null, q: null };
    const LIM = { y: 88 * DEG, lo: -76 * DEG, hi: 16 * DEG };
    function lookAtSeat(s, temp) { // temp：选目标时临时转过去，这一步做完自动转回来
      const p = seats.get(s); if (!p) return; look.intro = 0; if (temp && !look.back) look.back = { yaw: look.drag.yaw, pitch: look.drag.pitch }; if (!temp) look.back = null;
      const t = p.rig.localToWorld(new V3(0, 1.7, 0.6)).sub(cam.position); look.drag.yaw = Math.atan2(-t.x, -t.z) - look.gyro.yaw; look.drag.pitch = Math.atan2(t.y, Math.hypot(t.x, t.z)) + 4 * DEG - eye.p - look.gyro.pitch; }
    function lookBack() { if (look.back) { look.drag = look.back; look.back = null; } }
    function recenter() { look.back = null; look.drag.yaw = look.drag.pitch = 0; look.ref = look.q ? look.q.clone() : null; look.gyro.yaw = look.gyro.pitch = 0; }
    // 陀螺仪：以“回正”那一刻手机的姿势为准，算出屏幕朝向相对转了多少。只用相对姿势，所以坐着、躺着、平放都能玩
    const Q90 = new Q4(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), QS = new Q4(), ZAX = new V3(0, 0, 1);
    let gyroSeen = false;
    function onOri(e) {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      const so = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * DEG;
      const q = new Q4().setFromEuler(new X.Euler(e.beta * DEG, e.alpha * DEG, -e.gamma * DEG, 'YXZ')).multiply(Q90).multiply(QS.setFromAxisAngle(ZAX, -so));
      look.q = q; gyroSeen = true; if (!look.ref) look.ref = q.clone();
      const f = new V3(0, 0, -1).applyQuaternion(look.ref.clone().invert().multiply(q));
      look.gyro.yaw = clamp(Math.atan2(-f.x, -f.z) * 1.45, -LIM.y, LIM.y); look.gyro.pitch = clamp(Math.asin(clamp(f.y, -1, 1)) * 1.15, -1.4, 1.4);
    }
    function gyroOff() { window.removeEventListener('deviceorientation', onOri); look.on = false; look.ref = null; look.gyro.yaw = look.gyro.pitch = 0; }
    async function gyroOn() { // 必须在手指点击里调用：iPhone 会弹“允许访问动作与方向”
      if (look.on) return 'ok';
      const D = window.DeviceOrientationEvent; if (!D) return 'none';
      try { if (typeof D.requestPermission === 'function') { const r = await D.requestPermission(); if (r !== 'granted') return 'denied'; } } catch (e) { return 'denied'; }
      look.on = true; look.ref = null; gyroSeen = false; window.addEventListener('deviceorientation', onOri);
      await new Promise(r => setTimeout(r, 900));
      if (!gyroSeen) { gyroOff(); return 'none'; }
      return 'ok';
    }

    // ---------- 手指：拖空白处转头，点牌选牌，在手牌上滑动换牌，往上甩出牌 ----------
    const ray = new X.Raycaster(), nd = new X.Vector2();
    function pick(x, y, onlyMine) {
      const r = cv.getBoundingClientRect(); nd.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(nd, cam);
      const list = []; cards.forEach(o => { if (o.gone) return; if (onlyMine && !(o.sp.mine)) return; list.push(o.f, o.b); });
      const hit = ray.intersectObjects(list, false)[0]; return hit ? cards.get(hit.object.userData.key) : null;
    }
    let G = null;
    cv.addEventListener('pointerdown', e => {
      if (e.button > 0) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 旧浏览器 */ }
      const c = pick(e.clientX, e.clientY, true);
      G = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mine: c, mv: false, id: e.pointerId, long: false };
      const any = c || pick(e.clientX, e.clientY); clearTimeout(G.lt);
      const my = G; if (any && any.sp.c) G.lt = setTimeout(() => { if (G === my && !G.mv) { G.long = true; if (NMC.ui.cardPop) { const i = any.sp.info || NMC.ui.cardInfo(any.sp.c); if (i) NMC.ui.cardPop(i); } } }, 450);
    });
    cv.addEventListener('pointermove', e => {
      if (!G || e.pointerId !== G.id) return;
      const dx = e.clientX - G.x, dy = e.clientY - G.y; G.x = e.clientX; G.y = e.clientY;
      if (!G.mv && Math.hypot(e.clientX - G.x0, e.clientY - G.y0) > 9) { G.mv = true; clearTimeout(G.lt); }
      if (!G.mv || G.long) return;
      if (G.mine) { if (Math.abs(e.clientX - G.x0) > Math.abs(e.clientY - G.y0)) { const c = pick(e.clientX, G.y0, true); if (c && c !== G.mine && c.sp.scrub) { G.mine = c; c.sp.scrub(); } } }
      else { look.back = null; const f = cam.fov * DEG / Math.max(300, cv.clientHeight) * 1.25; look.drag.yaw += dx * f; look.drag.pitch += dy * f; look.intro = 0; clampDrag(); }
    });
    const clampDrag = () => { const y = look.gyro.yaw, p = eye.p + look.gyro.pitch; look.drag.yaw = clamp(look.drag.yaw, -LIM.y - y, LIM.y - y); look.drag.pitch = clamp(look.drag.pitch, LIM.lo - p, LIM.hi - p); };
    const end = e => {
      if (!G || e.pointerId !== G.id) return; const g = G; G = null; clearTimeout(g.lt);
      if (g.long || e.type === 'pointercancel') return;
      if (g.mv) { if (g.mine && g.y0 - e.clientY > 55 && Math.abs(g.y0 - e.clientY) > Math.abs(e.clientX - g.x0) && g.mine.sp.flick) g.mine.sp.flick(); return; }
      const c = g.mine || pick(e.clientX, e.clientY);
      const buzz = () => { if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) { /* 不支持 */ } };
      if (c && c.sp.tap) { buzz(); return c.sp.tap(); }
      if (c) return;
      const i = boardAt(e.clientX, e.clientY); if (i !== null) { buzz(); return bd.sp.onCell(i); }
      const s = bodyAt(e.clientX, e.clientY); if (s !== null) { const p = seats.get(s); if (p.tap) { buzz(); p.tap(); } }
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('contextmenu', e => e.preventDefault());

    // ---------- 每帧 ----------
    let W = 0, H = 0, inset = { top: 0, bottom: 0 }, insB = 0, raf = 0, last = 0, slowN = 0, frames = 0, tier = 0;
    function resize() {
      const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return false;
      if (w !== W || h !== H) { W = w; H = h; R.setSize(w, h, false); }
      insB += (inset.bottom - insB) * 0.2; if (Math.abs(inset.bottom - insB) < 1) insB = inset.bottom;
      const vh = Math.max(180, H - insB), asp = W / vh; // 底部操作台盖住的部分不算画面，手牌始终在操作台上方
      cam.fov = clamp(2 * Math.atan(Math.tan(21.5 * DEG) / Math.min(asp, 1.25)) / DEG, 40, 69); cam.aspect = asp; cam.setViewOffset(W, vh, 0, 0, W, H);
      return true;
    }
    const pv = new V3();
    function project(p) { pv.copy(p).project(cam); const vis = pv.z < 1; return { x: (pv.x + 1) / 2 * W, y: (1 - pv.y) / 2 * H, front: vis }; }
    function labelStep() {
      const top = inset.top + 4, bot = H - insB - 10; const L = [], Rr = [];
      seats.forEach(p => {
        if (!p.lab) return;
        p.rig.localToWorld(tmpA.set(0, 4.25, 1.6)); const q = project(tmpA); p.rig.localToWorld(tmpB.set(0, 1.6, 0.2)); const hq = project(tmpB);
        const on = hq.front && hq.x > 8 && hq.x < W - 8 && hq.y > top - 20 && hq.y < bot;
        p.edge = !on; p.lab.classList.toggle('edge', !on);
        if (on) p.lab.style.transform = 'translate(' + clamp(q.x, 58, W - 58) + 'px,' + clamp(q.y, top + 14, bot) + 'px) translate(-50%,-50%)';
        else { // 不在画面里：在屏幕边上留一个小头像，点一下就转头看他
          tmpC.copy(tmpB).sub(cam.position); let y = Math.atan2(-tmpC.x, -tmpC.z) - look.cur.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); (Math.abs(y) < 14 * DEG ? null : y > 0 ? L : Rr);
          if (Math.abs(y) < 15 * DEG) { p.lab.dataset.side = 't'; p.lab.style.transform = 'translate(' + clamp(hq.front ? hq.x : W / 2, 60, W - 60) + 'px,' + (top + 14) + 'px) translate(-50%,-50%)'; }
          else (y > 0 ? L : Rr).push([p, Math.abs(y)]);
        }
      });
      [[L, 'l'], [Rr, 'r']].forEach(([a, sd]) => { a.sort((x, y) => y[1] - x[1]); const st = Math.min(46, (bot - top - 60) * 0.55 / Math.max(1, a.length)); a.forEach(([p], i) => { p.lab.dataset.side = sd; p.lab.style.transform = 'translate(' + (sd === 'l' ? 0 : W) + 'px,' + (top + 56 + i * st) + 'px) translate(' + (sd === 'l' ? '0' : '-100%') + ',-50%)'; }); });
      labels.forEach(o => { const q = project(o.p); const on = q.front && q.y > top && q.y < bot && q.x > -30 && q.x < W + 30; o.el.style.display = on ? '' : 'none'; if (on) o.el.style.transform = 'translate(' + q.x + 'px,' + q.y + 'px) translate(-50%,-50%)'; });
    }
    function step(dt) {
      const now = performance.now() / 1000; if (!resize()) return;
      if (look.intro > 0) look.intro -= dt;
      clampDrag();
      const ty = clamp(look.gyro.yaw + look.drag.yaw, -LIM.y, LIM.y), tp = look.intro > 0 ? -8 * DEG : clamp(eye.p + look.gyro.pitch + look.drag.pitch, LIM.lo, LIM.hi);
      const k = 1 - Math.exp(-dt * (look.intro > -0.8 && look.intro <= 0 && !look.on ? 5 : 11)); look.cur.yaw += (ty - look.cur.yaw) * k; look.cur.pitch += (tp - look.cur.pitch) * k;
      if (look.intro > -1) look.intro -= look.intro <= 0 ? dt : 0;
      ['h', 'b', 'p'].forEach(q => { eye[q] += (eyeTo[q] - eye[q]) * Math.min(1, dt * 6); });
      const up = clamp((look.cur.pitch - eye.p) / (32 * DEG), 0, 1); cam.position.set(Math.sin(-look.cur.yaw) * 0.35, eye.h + (EYE_H - eye.h) * up, Rt + eye.b + (EYE_B - eye.b) * up); cam.rotation.set(look.cur.pitch, look.cur.yaw, 0); cam.updateMatrixWorld();
      for (let i = gests.length - 1; i >= 0; i--) { gests[i].t += dt; if (gests[i].t > gests[i].dur) gests.splice(i, 1); }
      seats.forEach(p => seatStep(p, dt, now)); cards.forEach(o => cardStep(o, dt, now)); piecesStep(dt, now);
      if (night !== nightTo) { night += (nightTo - night) * Math.min(1, dt * 2.2); if (Math.abs(nightTo - night) < 0.01) night = nightTo; hemi.intensity = 2 - night * 0.95; sun.intensity = 2.1 - night * 1.1; sun.color.lerpColors(cDay, cNight, night); hemi.color.lerpColors(hDay, hNight, night); }
      if (campfire.visible) { const fl = reduced() ? 0 : 1; flames.forEach((f, i) => { f.scale.set(1 + Math.sin(now * 9 + i * 2) * 0.12 * fl, 1 + Math.sin(now * 11 + i * 1.7) * 0.22 * fl, 1 + Math.cos(now * 8 + i) * 0.12 * fl); }); fireGlow.material.opacity = 0.55 + night * 0.35 + Math.sin(now * 12) * 0.05 * fl; }
      bulbs.forEach((b, i) => { b.material.opacity = 0.75 + 0.2 * Math.sin(now * 1.3 + i); });
      R.render(scene, cam); labelStep();
    }
    function tick(t) {
      if (!root.isConnected) { raf = 0; last = 0; return; } // 离开牌局就停，不耗电
      raf = requestAnimationFrame(tick);
      const raw = last ? (t - last) / 1000 : 0.016; last = t; step(Math.min(0.05, raw));
      // 手机带不动时逐级降画质：先关阴影，再降分辨率
      if (++frames > 40 && raw < 0.5) { slowN = raw > 0.036 ? slowN + 1 : Math.max(0, slowN - 0.5); if (slowN > 50 && tier < 2) { slowN = 0; tier++; if (tier === 1) { sun.castShadow = false; } else { R.setPixelRatio(1); W = 0; } } }
    }
    function start() { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lib = 'fail'; if (T.onLost) T.onLost(); });
    const T = { BT, cellPos, get pitch0() { return eye.p; }, root, lay, prepare, set, start, recenter, gyroOn, gyroOff, lookAtSeat, lookBack, look, inset, step, gest, angOf, get Rt() { return Rt; }, reset() { key0 = ''; gseen = {}; },
      // 某个座位面前的桌面坐标（d：离桌沿多远，x：往他右手边偏多少）
      front(s, d, x) { const a = angOf(s); return { x: Math.sin(a) * (Rt - d) + Math.cos(a) * (x || 0), z: Math.cos(a) * (Rt - d) - Math.sin(a) * (x || 0) }; }, debug: { cards, pieces, seats, scene, R, get bd() { return bd; }, cam, project, gests } };
    return T;
  }

  let T = null;
  NMC.fpv = {
    load, build() { if (T) return T; try { T = build(); } catch (e) { console.warn('3D 牌桌打不开，改用平面界面：', e); lib = 'fail'; } return T; },
    get state() { return lib; }, get table() { return T; }, fail() { lib = 'fail'; }, SEATC,
  };
})();
