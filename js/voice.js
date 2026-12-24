// 主持人的自然声音，两种来源，同一个人的声音：
// 1) 网站自带的录音（voice/ 目录）：打开网页就能用，说到哪句下载哪句，每句几 KB。昵称不在录音里，只念座位号。
// 2) 可选的完整语音包：能念昵称和任何文字。开源中文女声（Matcha-TTS），下载一次后存在手机里，在本机合成，不联网、不用账号、不上传任何内容。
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

  // ---------- 网站自带的录音 ----------
  const CLIPS = 'nmc-clips-1', mem = new Map(); // 文件名 -> Promise<AudioBuffer|null>
  function clip(ac, c) {
    const name = NMC.narrate.clipName(c);
    if (!mem.has(name)) mem.set(name, fetchClip(ac, 'voice/' + name).catch(() => { mem.delete(name); return null; })); // 网络断了下次再试
    return mem.get(name);
  }
  async function fetchClip(ac, u) {
    const store = window.caches ? await caches.open(CLIPS).catch(() => null) : null;
    let r = store && await store.match(u);
    if (!r) {
      r = await fetch(u); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status);
      if (store) store.put(u, r.clone()).catch(() => {});
    }
    const b = await r.arrayBuffer();
    return new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); });
  }
  // 一句话 -> 拼好的波形；有一段没录过或 5 秒还没下完，返回 null，由 sound.js 改用系统朗读
  async function clips(ac, text) {
    const all = Promise.all(NMC.narrate.clauses(text).map(c => clip(ac, c)));
    const bs = await Promise.race([all, new Promise(r => setTimeout(() => r(null), 5000))]);
    if (!bs || !bs.length || bs.some(b => !b)) return null;
    const out = new Float32Array(bs.reduce((a, b) => a + b.length, 0)); let p = 0;
    bs.forEach(b => { out.set(b.getChannelData(0), p); p += b.length; });
    return { data: out, rate: bs[0].sampleRate };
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
        worker = new Worker('js/voice_worker.js?v=20261224v');
        await new Promise((ok2, no) => {
          const t = setTimeout(() => no(new Error('启动太久')), 60000);
          worker.onmessage = e => { clearTimeout(t); if (e.data.t === 'ready') ok2(); else no(new Error(e.data.msg)); };
          worker.onerror = e => { clearTimeout(t); no(new Error(e.message || '线程出错')); };
          worker.postMessage({ t: 'init', files, ortUrl: URL.createObjectURL(new Blob([js], { type: 'text/javascript' })), g2pUrl: new URL('js/voice_g2p.js?v=20261224v', document.baseURI).href }, Object.values(files));
        });
        worker.onmessage = e => {
          const w = wait.get(e.data.id); if (!w) return; wait.delete(e.data.id);
          if (e.data.t !== 'pcm') return w.no(new Error(e.data.msg));
          const sec = e.data.pcm.length / 16000; // 连续几句都合成得比说话还慢：这台手机带不动，换回系统朗读
          slow = sec > 1 && e.data.ms > sec * 1500 ? slow + 1 : 0;
          w.ok(e.data.pcm);
          if (slow >= 3) fail('这台手机带不动完整语音包，已换回网站自带的声音');
        };
        worker.onerror = () => fail('完整语音包出错，已换回网站自带的声音');
        set('ready'); return true;
      } catch (e) { fail('这台手机用不了完整语音包，会继续用网站自带的声音（' + String(e.message || e).slice(0, 60) + '）'); return false; }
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
  const SAMPLES = NMC.narrate.SAMPLES;
  let si = 0;
  function panel() {
    const el = (t, a, ...k) => { const x = document.createElement(t); Object.assign(x, a || {}); x.append(...k.filter(Boolean)); return x; };
    const ov = el('div', { className: 'overlay voiceov' }), box = el('div', { className: 'card voicebox' });
    const draw = () => {
      const s = V.state, btn = (text, on, pri) => el('button', { textContent: text, className: pri ? 'pri' : '', onclick: on });
      const say = { check: '正在检查…', none: '自然女声已经可以直接用，不需要下载。', down: '正在下载 ' + V.pct + '%，请先别关页面。', saved: '完整语音包已下载，主持人会念出昵称。', load: '正在启动完整语音包…', ready: '完整语音包已启用，主持人会念出昵称。', bad: V.err || '自然女声已经可以直接用，不需要下载。' }[s];
      box.replaceChildren(...[
        el('h3', { textContent: '🎙️ 主持人声音' }), el('div', { textContent: say }),
        s === 'down' ? el('div', { className: 'voicebar' }, el('i', { style: 'width:' + V.pct + '%' })) : null,
        s === 'none' ? el('div', { className: 'dim', textContent: '可选：想让主持人连玩家的中文昵称一起念，可以下载完整语音包（约 ' + MB + ' MB，只下载一次，建议连 Wi-Fi）。' }) : null,
        s === 'none' && V.err ? el('div', { className: 'voiceerr', textContent: V.err }) : null,
        el('div', { className: 'row' },
          s === 'none' ? btn('下载完整语音包', download) : null,
          s !== 'down' && s !== 'load' ? btn('试听', () => { NMC.sound.preview(SAMPLES[si++ % SAMPLES.length]); }, true) : null,
          s === 'ready' || s === 'saved' ? btn('删除语音包', remove) : null,
          btn('关闭', () => { subs.delete(draw); ov.remove(); }))].filter(Boolean));
    };
    ov.onclick = e => { if (e.target === ov) { subs.delete(draw); ov.remove(); } };
    subs.add(draw); draw(); ov.append(box); document.body.append(ov); check();
  }
  function homeBtn() { const b = document.createElement('button'); b.className = 'qbtn'; b.textContent = '🎙️ 声音'; b.onclick = panel; return b; }

  NMC.voice = { get state() { return V.state; }, check, load, download, synth, clips, panel, homeBtn };
  check();
})();
