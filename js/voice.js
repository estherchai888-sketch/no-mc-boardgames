// 主持人的自然声音：播放网站自带的录音（voice/ 目录）。打开网页就能用，说到哪句下载哪句，每句几 KB。
// 昵称不在录音里，只念座位号。缺某一句或网络太慢时，sound.js 自动改用手机系统自带的朗读。
(function () {
  const NMC = window.NMC;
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

  if (window.caches) caches.delete('nmc-voice-1').catch(() => {}); // 旧版可选语音包已取消，帮下载过的手机腾出 30 MB
  NMC.voice = { clips };
})();
