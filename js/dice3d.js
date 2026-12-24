// 3D 物理骰子：甩手机（或在屏幕上划一下）把两颗骰子掷到棋盘上，真刚体物理碰撞、弹墙、互撞、滚停。
// 物理用开源的 cannon-es（MIT，vendor/cannon-nmc.min.js），画面用仓库里已有的 three.js（vendor/three-nmc.min.js）。
// 公平：点数永远由房主的加密随机数决定。手机只上传“怎么甩的”（力度、方向、旋转），每台手机用同一组参数各自跑同一段物理，
// 骰子停稳后看哪一面朝上，再把骰子的贴图整体转一下（正方体的24种摆法之一），让朝上那面正好是房主给的点数。
// 贴图是一开始就转好的，所以整段滚动里点数前后一致，看起来就是真骰子滚出来的。
(function () {
  const NMC = window.NMC;
  const LIBS = [['NMC3', 'vendor/three-nmc.min.js?v=20261224b'], ['NMCPHYS', 'vendor/cannon-nmc.min.js?v=20261224d']];
  const AW = 10, AD = 4.6, HALF = 0.36, FPS = 60, MAXF = 7 * FPS;
  const LABEL = [1, 6, 2, 5, 3, 4]; // 面的顺序：+x -x +y -y +z -z（和 three.js 的 BoxGeometry 材质顺序一致），对面加起来是7
  const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

  // ---------- 加载 ----------
  let state = 'none', waiters = [];
  function preload(cb) {
    if (state === 'ok' || state === 'fail') { if (cb) cb(state === 'ok'); return; }
    if (cb) waiters.push(cb);
    if (state === 'loading') return;
    state = 'loading';
    const done = ok => { if (state !== 'loading') return; state = ok ? 'ok' : 'fail'; const w = waiters; waiters = []; w.forEach(f => f(ok)); };
    let left = LIBS.length;
    LIBS.forEach(([g, src]) => {
      if (window[g]) { if (--left === 0) done(webgl()); return; }
      const s = document.createElement('script'); s.src = src;
      s.onload = () => { if (--left === 0) done(!!(window.NMC3 && window.NMCPHYS) && webgl()); };
      s.onerror = () => done(false);
      document.head.appendChild(s);
    });
    setTimeout(() => done(false), 20000);
  }
  function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  const ok = () => state === 'ok';

  // ---------- 物理：同一组参数，每台手机跑出同一段动画 ----------
  function simulate(thr) {
    const P = window.NMCPHYS;
    const w = new P.World({ gravity: new P.Vec3(0, -38, 0) });
    w.allowSleep = true;
    const mDie = new P.Material('die'), mFloor = new P.Material('floor'), mWall = new P.Material('wall');
    w.addContactMaterial(new P.ContactMaterial(mDie, mFloor, { friction: 0.28, restitution: 0.38 }));
    w.addContactMaterial(new P.ContactMaterial(mDie, mWall, { friction: 0.1, restitution: 0.55 }));
    w.addContactMaterial(new P.ContactMaterial(mDie, mDie, { friction: 0.2, restitution: 0.45 }));
    const plane = (mat, pos, ex, ey, ez) => { const b = new P.Body({ mass: 0, material: mat, shape: new P.Plane() }); b.position.set(pos[0], pos[1], pos[2]); b.quaternion.setFromEuler(ex, ey, ez); w.addBody(b); };
    plane(mFloor, [0, 0, 0], -Math.PI / 2, 0, 0);
    plane(mWall, [-AW / 2, 0, 0], 0, Math.PI / 2, 0); plane(mWall, [AW / 2, 0, 0], 0, -Math.PI / 2, 0);
    plane(mWall, [0, 0, -AD / 2], 0, 0, 0); plane(mWall, [0, 0, AD / 2], 0, Math.PI, 0);
    const [x0, vx, pw, s1, s2, s3] = thr;
    const dice = [0, 1].map(i => {
      const b = new P.Body({ mass: 1, material: mDie, shape: new P.Box(new P.Vec3(HALF, HALF, HALF)), linearDamping: 0.08, angularDamping: 0.12, allowSleep: true, sleepSpeedLimit: 0.18, sleepTimeLimit: 0.35 });
      const sg = i ? 1 : -1;
      b.position.set(x0 * 3 + sg * 0.5, 1.5 + i * 0.35, AD / 2 - 0.7);
      b.quaternion.setFromEuler(s1 * 3 + i, s2 * 3 - i, s3 * 3 + i * 0.5);
      b.velocity.set(vx * 4.5 * pw + sg * 0.45, 1.5 + 2.5 * pw, -(5 + 10 * pw));
      b.angularVelocity.set(s1 * 22 + sg * 6, s2 * 22 + i * 4, s3 * 22 - sg * 3);
      w.addBody(b);
      return b;
    });
    const frames = [], hits = [];
    let f = 0;
    dice.forEach(b => b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.2) hits.push([f, Math.min(1, v / 12)]); }));
    for (; f < MAXF; f++) {
      w.step(1 / FPS);
      frames.push(dice.map(b => [b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]));
      if (f > 20 && dice.every(b => b.sleepState === P.Body.SLEEPING)) break;
    }
    // 停稳后哪一面朝上（物体自己的坐标轴）
    const top = dice.map(b => { let best = 0, by = -2; AX.forEach((a, k) => { const v = b.quaternion.vmult(new P.Vec3(a[0], a[1], a[2])); if (v.y > by) { by = v.y; best = k; } }); return best; });
    return { frames, hits, top };
  }
  // 需要的点数 val 那一面转到 top 轴上
  function remap(top, val) {
    const T = window.NMC3, n = AX[LABEL.indexOf(val)], t = AX[top];
    return new T.Quaternion().setFromUnitVectors(new T.Vector3(n[0], n[1], n[2]), new T.Vector3(t[0], t[1], t[2]));
  }
  function plan(thr, vals) {
    if (!ok() || !thr || !vals) return null;
    try {
      const sim = simulate(thr);
      return { sim, rot: vals.map((v, i) => remap(sim.top[i], v)), vals, dur: Math.round(sim.frames.length * 1000 / FPS) };
    } catch (e) { console.warn('骰子物理失败', e); return null; }
  }

  // ---------- 画面 ----------
  let R = null; // { el, canvas, renderer, scene, camera, dice:[mesh], shadows:[mesh], raf, mode, ... }
  function faceTex(n) {
    const T = window.NMC3, S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(S * 0.35, S * 0.3, 10, S / 2, S / 2, S * 0.75); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e9dfc6');
    g.fillStyle = '#cbbd98'; g.fillRect(0, 0, S, S);
    g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(4, 4, S - 8, S - 8, 22) : g.rect(4, 4, S - 8, S - 8); g.fill();
    const P = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] }[n];
    P.forEach(([x, y]) => { g.fillStyle = n === 1 ? '#c8312a' : '#1d1a24'; g.beginPath(); g.arc(x * S / 4, y * S / 4, n === 1 ? 17 : 12, 0, 7); g.fill(); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function ensure() {
    if (R) { if (!R.el.isConnected) document.body.appendChild(R.el); return R; }
    const T = window.NMC3;
    const el = document.createElement('div'); el.className = 'dice3d';
    el.style.cssText = 'position:fixed;left:0;right:0;top:30px;bottom:0;z-index:40;pointer-events:none;opacity:0;transition:opacity .35s;';
    const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;';
    el.appendChild(canvas);
    const band = document.createElement('div'); band.className = 'd3band';
    band.style.cssText = 'position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:none;align-items:center;gap:8px;padding:6px 10px;border-radius:14px;background:rgba(10,14,28,.82);color:#f1ead8;font-size:13px;white-space:nowrap;box-shadow:0 6px 24px rgba(0,0,0,.5);pointer-events:auto;';
    el.appendChild(band);
    document.body.appendChild(el);
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x445066, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-3, 9, 5); scene.add(sun);
    const camera = new T.PerspectiveCamera(34, 2, 0.1, 100);
    const geo = new T.BoxGeometry(HALF * 2, HALF * 2, HALF * 2);
    const mats = LABEL.map(n => new T.MeshLambertMaterial({ map: faceTex(n) }));
    const dice = [0, 1].map(() => { const m = new T.Mesh(geo, mats); scene.add(m); return m; });
    const shGeo = new T.CircleGeometry(HALF * 1.25, 24);
    const shadows = [0, 1].map(() => { const m = new T.Mesh(shGeo, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; scene.add(m); return m; });
    R = { el, canvas, band, renderer, scene, camera, dice, shadows, raf: 0, mode: null, T };
    return R;
  }
  function fit() {
    const w = R.el.clientWidth || 1, h = R.el.clientHeight || 1;
    if (R.w === w && R.h === h) return;
    R.w = w; R.h = h;
    R.renderer.setSize(w, h, false);
    const a = w / h, tan = Math.tan(R.camera.fov * Math.PI / 360);
    const dist = Math.max((AD / 2 + 0.3), (AW / 2 + 0.3) / a) / tan;
    R.camera.aspect = a; R.camera.position.set(0, dist, dist * 0.18); R.camera.lookAt(0, 0, 0.15); R.camera.updateProjectionMatrix();
  }
  function setDie(i, x, y, z, q) {
    const d = R.dice[i]; d.position.set(x, y, z); d.quaternion.copy(q);
    const s = R.shadows[i]; s.position.x = x; s.position.z = z; const k = Math.max(0.25, 1 - y / 4); s.scale.set(k, k, k); s.material.opacity = 0.35 * k;
  }
  function show(on) { if (!R) return; R.el.style.opacity = on ? '1' : '0'; }
  function stopLoop() { if (R && R.raf) cancelAnimationFrame(R.raf); if (R) R.raf = 0; }
  function hide() { stopLoop(); stopMotion(); if (!R) return; R.mode = null; R.band.style.display = 'none'; R.el.style.pointerEvents = 'none'; show(false); }

  // ---------- 声音、震动 ----------
  let ac = null, noise = null;
  function clack(v) {
    if (NMC.sound && NMC.sound.mode === 'off') return;
    try {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); }
      if (ac.state === 'suspended') ac.resume();
      if (!noise) { noise = ac.createBuffer(1, Math.round(ac.sampleRate * 0.05), ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
      const src = ac.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.8 + Math.random() * 0.5;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 1600; bp.Q.value = 1.6;
      const g = ac.createGain(); g.gain.value = 0.15 + 0.6 * v;
      src.connect(bp); bp.connect(g); g.connect(ac.destination); src.start();
    } catch (e) { /* 不出声就算了 */ }
  }

  // ---------- 播放一次掷骰 ----------
  function play(pl, mine, onDone) {
    if (!pl || !ok()) return false;
    ensure(); fit(); stopLoop(); stopMotion();
    R.mode = 'play'; R.band.style.display = 'none'; R.el.style.pointerEvents = 'none';
    const T = R.T, q = new T.Quaternion(), fr = pl.sim.frames, hits = pl.sim.hits.slice();
    const t0 = performance.now(), last = fr.length - 1;
    show(true);
    const tick = () => {
      fit();
      const k = Math.min(last, Math.floor((performance.now() - t0) * FPS / 1000));
      while (hits.length && hits[0][0] <= k) { const v = hits.shift()[1]; clack(v); if (mine && v > 0.35 && navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* 忽略 */ } }
      fr[k].forEach((d, i) => { q.set(d[3], d[4], d[5], d[6]).multiply(pl.rot[i]); setDie(i, d[0], d[1], d[2], q); });
      R.renderer.render(R.scene, R.camera);
      if (k < last || performance.now() - t0 < pl.dur + 1500) { R.raf = requestAnimationFrame(tick); return; }
      R.raf = 0; show(false); R.mode = null; if (onDone) onDone();
    };
    R.raf = requestAnimationFrame(tick);
    return true;
  }

  // ---------- 摇手机 ----------
  // 打开后两颗骰子在手里哗啦啦晃；用力一甩（或摇一阵再停下）就掷出去。没有体感的设备在屏幕上快速划一下，或者点“直接掷”。
  let mot = null;
  function stopMotion() { if (mot) { window.removeEventListener('devicemotion', mot.fn); clearTimeout(mot.tmo); mot = null; } }
  async function askMotion() {
    const D = window.DeviceMotionEvent;
    if (!D) return false;
    if (typeof D.requestPermission === 'function') { try { return (await D.requestPermission()) === 'granted'; } catch (e) { return false; } }
    return true;
  }
  function shake(o) {
    if (!ok()) return false;
    ensure(); fit(); stopLoop(); stopMotion();
    R.mode = 'shake';
    const T = R.T;
    let fired = false, energy = 0, peak = 0, calmSince = 0, intensity = 0.15, lastT = performance.now(), swipe = null;
    const base = [new T.Quaternion(), new T.Quaternion()];
    const fire = thr => {
      if (fired) return; fired = true; stopMotion();
      R.band.style.display = 'none'; R.el.style.pointerEvents = 'none';
      o.onThrow(thr.map(x => Math.round(x * 1000) / 1000));
      setTimeout(() => { if (R && R.mode === 'shake') hide(); }, 6000); // 房主没回应：别一直挂着
    };
    const rnd = () => Math.random() * 2 - 1;
    const throwWith = (pw, dir) => fire([rnd() * 0.6, Math.max(-1, Math.min(1, dir)), Math.max(0.3, Math.min(1, pw)), rnd(), rnd(), rnd()]);
    // 提示条
    const b = R.band; b.replaceChildren();
    const tx = document.createElement('span'); tx.textContent = '📳 摇一摇手机，用力一甩掷出去 · 也可以在屏幕上快速划一下';
    const go = document.createElement('button'); go.textContent = '直接掷'; go.style.cssText = 'min-height:0;padding:4px 10px;border-radius:9px;font-size:13px;font-weight:800;background:linear-gradient(180deg,#ffe18a,#d79b2b);color:#3a2206;border:0;';
    go.onclick = e => { e.stopPropagation(); throwWith(0.5 + Math.random() * 0.4, rnd()); };
    const no = document.createElement('button'); no.textContent = '✕'; no.style.cssText = 'min-height:0;padding:4px 8px;border-radius:9px;font-size:13px;background:rgba(255,255,255,.12);color:#f1ead8;border:1px solid rgba(255,255,255,.25);';
    no.onclick = e => { e.stopPropagation(); hide(); if (o.onCancel) o.onCancel(); };
    b.append(tx, go, no); b.style.display = 'flex';
    R.el.style.pointerEvents = 'auto';
    // 划屏
    R.el.onpointerdown = e => { if (e.target !== R.canvas) return; swipe = { x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0, lx: e.clientX, ly: e.clientY, lt: performance.now() }; };
    R.el.onpointermove = e => { if (!swipe) return; const t = performance.now(), dt = Math.max(1, t - swipe.lt); swipe.vx = (e.clientX - swipe.lx) / dt; swipe.vy = (e.clientY - swipe.ly) / dt; swipe.lx = e.clientX; swipe.ly = e.clientY; swipe.lt = t; intensity = Math.min(1, Math.hypot(swipe.vx, swipe.vy)); };
    R.el.onpointerup = e => { if (!swipe) return; const s = swipe; swipe = null; const d = Math.hypot(e.clientX - s.x, e.clientY - s.y), sp = Math.hypot(s.vx, s.vy); if (d > 40 || sp > 0.6) throwWith(0.35 + sp / 3, (e.clientX - s.x) / Math.max(1, d)); };
    // 体感
    mot = { fn: e => {
      const t = performance.now(), dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
      const la = e.acceleration, g = e.accelerationIncludingGravity;
      let lin = 0, dx = 0;
      if (la && la.x !== null) { lin = Math.hypot(la.x, la.y, la.z); dx = la.x; } else if (g && g.x !== null) { lin = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81); dx = g.x; }
      intensity = Math.min(1, lin / 20);
      if (lin > 6) { energy += lin * dt; peak = Math.max(peak, lin); calmSince = 0; } else if (energy > 0 && !calmSince) calmSince = t;
      if (lin > 30) return throwWith(lin / 40, dx / Math.max(1, lin));                         // 一甩
      if (energy > 4 && calmSince && t - calmSince > 220) return throwWith(peak / 35, rnd());   // 摇一阵停下
    }, tmo: null };
    window.addEventListener('devicemotion', mot.fn);
    // 在手里晃
    show(true);
    const tick = () => {
      if (!R || R.mode !== 'shake') return;
      fit();
      const t = performance.now() / 1000, k = 0.15 + intensity * 0.85;
      [0, 1].forEach(i => {
        const e = new T.Euler(rnd() * 0.25 * k, rnd() * 0.25 * k, rnd() * 0.25 * k);
        base[i].multiply(new T.Quaternion().setFromEuler(e));
        setDie(i, (i ? 0.55 : -0.55) + Math.sin(t * 17 + i) * 0.18 * k, 1.4 + Math.abs(Math.sin(t * 23 + i * 2)) * 0.5 * k, AD / 2 - 0.9 + Math.cos(t * 19 + i) * 0.15 * k, base[i]);
      });
      intensity *= 0.94;
      R.renderer.render(R.scene, R.camera);
      R.raf = requestAnimationFrame(tick);
    };
    R.raf = requestAnimationFrame(tick);
    return true;
  }

  NMC.dice3d = { preload, ok, plan, play, shake, hide, askMotion, simulate, get shaking() { return !!(R && R.mode === 'shake'); }, get playing() { return !!(R && R.mode === 'play'); } };
})();
