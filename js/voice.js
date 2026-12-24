// 主持人自然语音包：开源中文女声（Matcha-TTS），下载一次后存在手机里，在本机合成，不联网、不用账号、不上传任何内容。
// 没下载、手机太旧或跑不动时，sound.js 自动改用手机系统自带的朗读。
(function () {
  const NMC = window.NMC;
  const VER = '1', CACHE = 'nmc-voice-' + VER, BASE = new URL('vendor/voice/', document.baseURI).href;
  const FILES = [ // [文件, 解压后叫什么, 压缩后大小（算进度用）]
    ['dict.json.gz', 'dict.json', 581732], ['ort.wasm.gz', 'ort.wasm', 2873487], ['encoder.onnx.gz', 'encoder.onnx', 6702657],
    ['estimator.onnx.gz', 'estimator.onnx', 9187762], ['vocoder.onnx.gz', 'vocoder.onnx', 11795426], ['ort.wasm.min.js', null, 145070],
  ];
  const TOTAL = FILES.reduce((a, f) => a + f[2], 0), MB = Math.round(TOTAL / 1048576);
  const supported = !!(window.Worker && window.caches && window.DecompressionStream && window.WebAssembly && window.isSecureContext);
  // state: none 没下载 / down 下载中 / saved 已下载未启动 / load 启动中 / ready 可用 / bad 这台手机用不了
  const V = { state: supported ? 'check' : 'bad', pct: 0, err: '' };
  const subs = new Set(), emit = () => subs.forEach(f => f());
  const set = (s, err) => { V.state = s; V.err = err || ''; emit(); };
  const url = f => BASE + f[0] + '?v=' + VER;

  let checking = null;
  function check() {
    if (!supported) return Promise.resolve(false);
    return checking || (checking = caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.match(url(f))))).then(a => a.every(Boolean)).catch(() => false)
      .then(ok => { if (V.state === 'check') set(ok ? 'saved' : 'none'); return ok; }));
  }

  async function download() {
    if (V.state !== 'none') return;
    V.pct = 0; set('down');
    try {
      const c = await caches.open(CACHE); let got = 0;
      for (const f of FILES) {
        if (await c.match(url(f))) { got += f[2]; continue; } // 断了再点，从没下完的文件继续
        const r = await fetch(url(f)); if (!r.ok) throw new Error('HTTP ' + r.status);
        const rd = r.body.getReader(), parts = []; let n = 0;
        for (;;) { const x = await rd.read(); if (x.done) break; parts.push(x.value); n += x.value.length; const p = Math.min(99, Math.floor(((got + Math.min(n, f[2])) / TOTAL) * 100)); if (p !== V.pct) { V.pct = p; emit(); } }
        await c.put(url(f), new Response(new Blob(parts)));
        got += f[2];
      }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      checking = null; set('saved');
      return load();
    } catch (e) { set('none', '下载没完成，请检查网络或手机空间后再点一次'); }
  }

  async function read(c, f) {
    const b = await (await c.match(url(f))).blob();
    const h = new Uint8Array(await b.slice(0, 2).arrayBuffer());
    if (h[0] !== 0x1f || h[1] !== 0x8b) return b.arrayBuffer(); // 有的服务器会自动解压
    return new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }

  let worker = null, loading = null, seq = 0, slow = 0;
  const wait = new Map();
  function fail(msg) {
    if (worker) worker.terminate(); worker = null; loading = null;
    wait.forEach(w => w.no(new Error(msg))); wait.clear();
    set('bad', msg);
  }
  function load() {
    if (loading) return loading;
    return (loading = check().then(async ok => {
      if (!ok || V.state === 'bad') { loading = null; return false; }
      set('load');
      try {
        const c = await caches.open(CACHE), files = {}, js = await (await c.match(url(FILES[5]))).blob();
        for (const f of FILES) if (f[1]) files[f[1]] = await read(c, f);
        worker = new Worker('js/voice_worker.js?v=20261222v');
        await new Promise((ok2, no) => {
          const t = setTimeout(() => no(new Error('启动太久')), 60000);
          worker.onmessage = e => { clearTimeout(t); if (e.data.t === 'ready') ok2(); else no(new Error(e.data.msg)); };
          worker.onerror = e => { clearTimeout(t); no(new Error(e.message || '线程出错')); };
          worker.postMessage({ t: 'init', files, ortUrl: URL.createObjectURL(new Blob([js], { type: 'text/javascript' })), g2pUrl: new URL('js/voice_g2p.js?v=20261222v', document.baseURI).href }, Object.values(files));
        });
        worker.onmessage = e => {
          const w = wait.get(e.data.id); if (!w) return; wait.delete(e.data.id);
          if (e.data.t !== 'pcm') return w.no(new Error(e.data.msg));
          const sec = e.data.pcm.length / 16000; // 连续几句都合成得比说话还慢：这台手机带不动，换回系统朗读
          slow = sec > 1 && e.data.ms > sec * 1500 ? slow + 1 : 0;
          w.ok(e.data.pcm);
          if (slow >= 3) fail('这台手机合成得太慢，已换回系统朗读');
        };
        worker.onerror = () => fail('语音线程出错，已换回系统朗读');
        set('ready'); return true;
      } catch (e) { fail('这台手机启动不了自然语音（' + String(e.message || e).slice(0, 60) + '）'); return false; }
    }));
  }
  function synth(text) {
    if (!worker || V.state !== 'ready') return Promise.reject(new Error('没准备好'));
    return new Promise((ok, no) => { const id = ++seq; wait.set(id, { ok, no }); worker.postMessage({ t: 'say', id, text }); });
  }
  async function remove() {
    if (worker) worker.terminate(); worker = null; loading = null; checking = null; wait.clear();
    await caches.delete(CACHE).catch(() => {}); set('none');
  }

  // ---------- 设置面板 ----------
  const SAMPLES = ['天亮了。昨晚是个平安夜，没有人出局。', '等一下，三号是猎人！三号开枪，带走了五号。', '游戏结束。这一局的赢家是，二号，恭喜！'];
  let si = 0;
  function panel() {
    const el = (t, a, ...k) => { const x = document.createElement(t); Object.assign(x, a || {}); x.append(...k.filter(Boolean)); return x; };
    const ov = el('div', { className: 'overlay voiceov' }), box = el('div', { className: 'card voicebox' });
    const draw = () => {
      const s = V.state, btn = (text, on, pri) => el('button', { textContent: text, className: pri ? 'pri' : '', onclick: on });
      const say = { check: '正在检查…', none: '现在用的是手机系统自带的朗读，声音偏机械。下载自然语音包后，主持人会换成更像真人的女声。', down: '正在下载 ' + V.pct + '%，请先别关页面。', saved: '自然语音已下载。', load: '正在启动自然语音…', ready: '自然语音已启用。', bad: V.err || '这个浏览器不支持自然语音，会继续用系统朗读。请用新版 Chrome 打开。' }[s];
      box.replaceChildren(...[
        el('h3', { textContent: '🎙️ 主持人声音' }), el('div', { textContent: say }),
        s === 'down' ? el('div', { className: 'voicebar' }, el('i', { style: 'width:' + V.pct + '%' })) : null,
        s === 'none' ? el('div', { className: 'dim', textContent: '约 ' + MB + ' MB，只下载一次，建议连 Wi-Fi。免费，不用账号，之后在手机本地发声。' }) : null,
        s === 'none' && V.err ? el('div', { className: 'voiceerr', textContent: V.err }) : null,
        el('div', { className: 'row' },
          s === 'none' ? btn('下载自然语音', download, true) : null,
          s !== 'down' && s !== 'load' ? btn('试听', () => { NMC.sound.preview(SAMPLES[si++ % SAMPLES.length]); }, s === 'ready' || s === 'saved') : null,
          s === 'ready' || s === 'saved' ? btn('删除语音包', remove) : null,
          btn('关闭', () => { subs.delete(draw); ov.remove(); }))].filter(Boolean));
    };
    ov.onclick = e => { if (e.target === ov) { subs.delete(draw); ov.remove(); } };
    subs.add(draw); draw(); ov.append(box); document.body.append(ov); check();
  }
  function homeBtn() { const b = document.createElement('button'); b.className = 'qbtn'; b.textContent = '🎙️ 声音'; b.onclick = panel; return b; }

  NMC.voice = { get state() { return V.state; }, check, load, download, synth, panel, homeBtn };
  check();
})();
