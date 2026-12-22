// 声音：轮到你时“叮咚↗”提示音；主持人公开宣布时用中文女声朗读。
// 全部用浏览器自带能力（Web Audio 合成音、speechSynthesis 朗读），不下载任何音频文件。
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
  // 去掉文字效果标记和表情，数字座位读得自然一点
  function clean(t) {
    return String(t || '').replace(/\{[a-z]+:/g, '').replace(/[{}]/g, '').replace(/【|】/g, '')
      .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/——/g, '，').replace(/[·•]/g, '，').replace(/\s+/g, ' ').trim();
  }
  function speak(lines) {
    if (mode !== 'all' || !window.speechSynthesis) return;
    const text = lines.map(clean).filter(Boolean).join('。');
    if (!text) return;
    try {
      speechSynthesis.cancel(); // 新的宣布直接接上，不排长队
      const u = new SpeechSynthesisUtterance(text.length > 120 ? text.slice(0, 118) + '…' : text);
      if (!voice) voice = pickVoice();
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : 'zh-CN';
      u.rate = 0.95; u.pitch = 1.12; u.volume = 1;
      speechSynthesis.speak(u);
    } catch (e) { /* 不支持就算了 */ }
  }

  // ---------- 接到对局画面上 ----------
  // 每次渲染对局时调用：新出现的公开记录朗读出来；轮到你（且不是大家同时操作）时响一声。
  const seen = { key: null, n: 0, bell: null };
  function hook(p) {
    if (!p || !p.view) return;
    const total = p.logTotal || (p.log ? p.log.length : 0);
    const key = (p.gameId || '') + '|' + (p.matchKey || '');
    if (seen.key !== key || total < seen.n) { seen.key = key; seen.n = total; }
    else if (total > seen.n) {
      const fresh = Math.min(2, total - seen.n, p.log.length);
      seen.n = total;
      speak(p.log.slice(-fresh));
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
      if (mode !== 'all' && window.speechSynthesis) speechSynthesis.cancel();
      if (NMC.ui && NMC.ui.toast) NMC.ui.toast(ICON[mode] + ' ' + TIP[mode]);
      if (mode !== 'off') bell();
    });
    return b;
  }

  NMC.sound = { bell, speak, hook, toggleBtn, clean, get mode() { return mode; } };
})();
