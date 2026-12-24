// 声音：轮到你时“叮咚↗”提示音；主持人公开宣布时用中文女声朗读。
// 念什么由 narrate.js 决定（把记录改写成口语）；怎么念：默认用网站自带的录音（voice.js 的 clips），下载过完整语音包就现场合成，都不行才用系统自带的 speechSynthesis。
// 右上角 🔊 按钮循环切换：🔊 铃声+朗读 → 🔔 只要铃声 → 🔇 全部静音，记在这台手机上。
(function () {
  const NMC = window.NMC;
  const KEY = 'nmc_sound';
  const MODES = ['all', 'bell', 'off'];
  const ICON = { all: '🔊', bell: '🔔', off: '🔇' };
  const TIP = { all: '铃声 + 主持人朗读', bell: '只要铃声，不朗读', off: '全部静音' };
  let mode = 'all';
  try { const m = localStorage.getItem(KEY); if (MODES.includes(m)) mode = m; } catch (e) { /* 隐私模式 */ }

  // ---------- 叮咚↗ ----------
  let ctx = null;
  function audio() {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // 手机浏览器要求先有一次触摸才能出声：第一次点屏幕时顺手解锁声音和朗读
  const unlock = () => {
    audio();
    if (window.speechSynthesis && !unlock.done) { unlock.done = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* 忽略 */ } }
  };
  document.addEventListener('pointerdown', unlock, { passive: true });

  function tone(ac, freq, t0, dur, vol) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    o2.type = 'triangle'; o2.frequency.value = freq * 2; // 一点泛音，听起来像小铃铛
    const g2 = ac.createGain(); g2.gain.value = 0.18;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
  }
  function bell() {
    if (mode === 'off') return;
    const ac = audio(); if (!ac) return;
    const t = ac.currentTime + 0.02;
    tone(ac, 659.25, t, 0.32, 0.32);        // 叮（E5）
    tone(ac, 987.77, t + 0.17, 0.7, 0.36);  // 咚↗（B5，往上扬）
    if (navigator.vibrate) try { navigator.vibrate([30, 60, 30]); } catch (e) { /* 不支持 */ }
  }

  // ---------- 女声朗读 ----------
  let voice = null;
  const FEMALE = /xiaoxiao|xiaoyi|xiaohan|xiaomeng|xiaomo|xiaorui|xiaoshuang|xiaoyan|huihui|yaoyao|tingting|ting-ting|meijia|mei-jia|sinji|lili|lan|female|女/i;
  const MALE = /yunxi|yunyang|yunjian|yunze|kangkang|male(?!.*female)|男/i;
  function pickVoice() {
    if (!window.speechSynthesis) return null;
    const vs = speechSynthesis.getVoices().filter(x => /^zh|cmn/i.test(x.lang));
    if (!vs.length) return null;
    const score = x => (/zh[-_]CN|cmn/i.test(x.lang) ? 4 : /zh[-_]TW/i.test(x.lang) ? 2 : 1) + (FEMALE.test(x.name) ? 6 : 0) - (MALE.test(x.name) ? 8 : 0) + (/natural|neural|online|premium|enhanced/i.test(x.name) ? 3 : 0) + (/google/i.test(x.name) ? 1 : 0);
    return vs.sort((a, b) => score(b) - score(a))[0];
  }
  if (window.speechSynthesis) { voice = pickVoice(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => { voice = pickVoice(); }); }
  // ---------- 说话队列 ----------
  // 一句一句说，句间留气口。来了新消息：正在说的那句说完，再接新的；还没说的旧消息丢掉，不会话说一半被掐断，也不会越积越多。
  let queue = [], busy = false, src = null, gen = 0, timer = null;
  const useVoice = () => NMC.voice && (NMC.voice.state === 'ready' || NMC.voice.state === 'saved' || NMC.voice.state === 'load');
  function stop() {
    gen++; queue = []; busy = false; clearTimeout(timer);
    if (src) { try { src.stop(); } catch (e) { /* 已经停了 */ } src = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  function say(parts) {
    if (!parts.length) return;
    queue = queue.filter(p => /出局|是猎人|恭喜|获胜/.test(p.text)).slice(-3).concat(parts.map(p => Object.assign({}, p))); // 出局、胜负这种大事不丢
    if (!useVoice()) queue.forEach(prep); // 录音文件小，整批一起先下载
    if (!busy) next();
  }
  // 提前合成下一句，句子之间就不会卡顿
  function prep(p) {
    if (!p || p.pcm || !NMC.voice) return p && p.pcm;
    const own = useVoice() ? ready().then(ok => (ok ? NMC.voice.synth(p.text).then(d => ({ data: d, rate: 16000 })) : null)).catch(() => null) : Promise.resolve(null);
    p.pcm = own.then(x => { if (x) return x; const ac = audio(); return ac ? NMC.voice.clips(ac, p.text) : null; }).catch(() => null);
    return p.pcm;
  }
  // 语音包刚打开要几秒启动；最多等 8 秒，等不到这句先用网站自带的录音
  function ready() { return NMC.voice.state === 'ready' ? Promise.resolve(true) : Promise.race([NMC.voice.load(), new Promise(r => setTimeout(() => r(false), 8000))]); }
  async function next() {
    const p = queue.shift(); if (!p) { busy = false; return; }
    busy = true; const g = gen;
    const pcm = await prep(p);
    if (g !== gen) return;
    if (queue[0]) prep(queue[0]);
    const done = () => { if (g !== gen) return; src = null; clearTimeout(timer); timer = setTimeout(() => { if (g === gen) next(); }, p.gap || 300); };
    const ac = pcm && pcm.data.length ? audio() : null;
    if (ac) {
      const buf = ac.createBuffer(1, pcm.data.length, pcm.rate); buf.getChannelData(0).set(pcm.data);
      src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.onended = done; src.start();
      timer = setTimeout(done, buf.duration * 1000 + 1500); // 万一浏览器没有触发 onended
    } else sysSay(p.text, done);
  }
  function sysSay(text, done) {
    if (!window.speechSynthesis) return done();
    try {
      const u = new SpeechSynthesisUtterance(text);
      if (!voice) voice = pickVoice();
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang.replace('_', '-') : 'zh-CN';
      u.rate = 1; u.pitch = 1; u.volume = 1; // 系统声音调高音调会更假，保持原样
      let over = false; const end = () => { if (!over) { over = true; done(); } };
      u.onend = end; u.onerror = end; sysSay.keep = u; // 留个引用，免得被回收后 onend 不触发
      timer = setTimeout(end, 2500 + text.length * 400);
      speechSynthesis.speak(u);
    } catch (e) { done(); }
  }
  const batch = (lines, o) => NMC.narrate.batch(lines, Object.assign({ plain: !useVoice() }, o)); // 录音里没有昵称，只念座位号
  function speak(lines, o) { if (mode === 'all') say(batch(lines, o)); }
  function preview(text) { stop(); say(batch([text])); }

  // ---------- 接到对局画面上 ----------
  // 每次渲染对局时调用：新出现的公开记录朗读出来；轮到你（且不是大家同时操作）时响一声。
  const seen = { key: null, n: 0, bell: null, ph: null };
  function hook(p) {
    if (!p || !p.view) return;
    const total = p.logTotal || (p.log ? p.log.length : 0);
    const key = (p.gameId || '') + '|' + (p.matchKey || '');
    const now = p.phase || {}; // 当前阶段
    const enter = seen.key !== key || total < seen.n;
    const newPhase = enter ? now.phaseId === 1 : seen.ph !== now.phaseId; // 中途进来不补念；刚开局念开场白
    const from = enter ? (newPhase ? 0 : total) : seen.n;
    if (mode === 'all' && enter && useVoice()) NMC.voice.load(); // 一进对局就先把语音启动好
    seen.key = key; seen.n = total; seen.ph = now.phaseId;
    if (total > from || newPhase) {
      const fresh = Math.min(6, total - from, p.log.length);
      const parts = mode === 'all' ? batch(fresh ? p.log.slice(-fresh) : [], { gameId: p.gameId, names: p.names, from: total - fresh, label: newPhase ? now.label : null }) : [];
      say(parts);
    }
    const v = p.view, ph = p.phase || {};
    const nSeats = (p.names || []).length;
    const turnBased = ph.activeCount !== undefined && nSeats > 1 && ph.activeCount < nSeats;
    const myTurn = (v.myTurn !== undefined ? v.myTurn : v.canAct && !v.locked) && turnBased; // 星城大亨谁都能随时交易，canAct 一直为真，用 myTurn 判断
    const bkey = key + '|' + ph.phaseId + '|' + p.mySeat;
    if (myTurn && seen.bell !== bkey) { seen.bell = bkey; bell(); }
    else if (!myTurn && seen.bell === bkey) { /* 同一阶段内不重复响 */ }
  }

  function toggleBtn(cls) {
    const b = document.createElement('button');
    b.className = cls || 'qbtn'; b.textContent = ICON[mode]; b.title = TIP[mode];
    b.addEventListener('click', e => {
      e.stopPropagation();
      mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
      try { localStorage.setItem(KEY, mode); } catch (x) { /* 忽略 */ }
      b.textContent = ICON[mode]; b.title = TIP[mode];
      if (mode !== 'all') stop();
      if (NMC.ui && NMC.ui.toast) NMC.ui.toast(ICON[mode] + ' ' + TIP[mode]);
      if (mode !== 'off') bell();
    });
    return b;
  }

  NMC.sound = { bell, speak, preview, stop, hook, toggleBtn, get mode() { return mode; } };
})();
