// 上滑进全屏：在页面上往上拖一下，就隐藏浏览器的标题栏、状态栏和底部白边。
// 不抢别的手势：自己处理拖动的元素（画布、可拖的手牌，touch-action 为 none）、输入框、还能往下滚的列表都不算。
// 星城大亨竖着拿时整页转了90度，“往上”跟着画面走。退出用系统的返回手势。
(function () {
  const NMC = window.NMC;
  const { h, toast } = NMC.ui;
  const de = document.documentElement;
  const SLOP = 6, NEED = 56; // 超过 SLOP 才判断方向；松手时要往上拖够 NEED 像素
  const enter = de.requestFullscreen || de.webkitRequestFullscreen;
  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  // 已经没有浏览器边框（从主屏幕图标打开）时不需要这个功能
  const bare = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;

  // 全屏后画面铺到摄像头挖孔区，内容用安全边距让开；整页转90度时四边跟着换位
  const BOX = '.gx, .lx, .dx, .ld, .sx, .cx, .mx';
  document.head.appendChild(h('style', { text: `
  html.nmcfs { --it:env(safe-area-inset-top, 0px); --ir:env(safe-area-inset-right, 0px); --ib:env(safe-area-inset-bottom, 0px); --il:env(safe-area-inset-left, 0px); }
  html.nmcfs.mxrot { --it:env(safe-area-inset-right, 0px); --ir:env(safe-area-inset-bottom, 0px); --ib:env(safe-area-inset-left, 0px); --il:env(safe-area-inset-top, 0px); }
  html.nmcfs :is(${BOX}) { padding-top:var(--it); padding-left:var(--il); padding-right:var(--ir); }
  html.nmcfs .gx { padding-left:max(10px, var(--il)); padding-right:max(10px, var(--ir)); }
  html.nmcfs .mx { padding-bottom:var(--ib); }
  html.nmcfs body:not(.fullgame) #app { padding-top:calc(14px + var(--it)); }
  html.nmcfs .gdin { padding-top:calc(16px + var(--it)); padding-right:calc(16px + var(--ir)); }
  .fstip { position:fixed; left:50%; bottom:calc(205px + env(safe-area-inset-bottom)); transform:translateX(-50%); z-index:65; pointer-events:none; display:flex; flex-direction:column; align-items:center; padding:10px 24px 12px; border-radius:22px; font-size:17px; font-weight:700; letter-spacing:1px; white-space:nowrap; color:#fff; background:rgba(8,12,28,.74); border:1px solid rgba(255,255,255,.28); text-shadow:0 1px 3px #000; animation:fstip 3s ease both; }
  .fstip svg { display:block; width:44px; height:44px; margin-bottom:2px; animation:fsup .6s cubic-bezier(.3,0,.4,1) infinite alternate; }
  @media (orientation:landscape) and (max-height:520px) { .fstip { left:auto; right:calc(10px + env(safe-area-inset-right)); bottom:24px; transform:none; padding:8px 12px 9px; font-size:14px; } } /* 横屏靠右，竖屏抬高：不和星光的问候气泡叠在一起 */
  @keyframes fstip { 0% { opacity:0; } 8%, 88% { opacity:.88; } 100% { opacity:0; } }
  @keyframes fsup { from { transform:translateY(5px); } to { transform:translateY(-9px); } }
  @media (prefers-reduced-motion: reduce) { .fstip svg { animation:none; } }
  ` }));

  function onChange() {
    const on = isFs();
    de.classList.toggle('nmcfs', on);
    if (on) document.querySelectorAll('.fstip').forEach(e => e.remove());
    const m = document.querySelector('meta[name=viewport]');
    m.content = m.content.replace(/, viewport-fit=cover/, '') + (on ? ', viewport-fit=cover' : '');
    window.dispatchEvent(new Event('resize')); // 让各界面按新的安全边距重新排版
  }
  document.addEventListener('fullscreenchange', onChange);
  document.addEventListener('webkitfullscreenchange', onChange);

  function go() {
    const fail = () => toast('这里不能全屏：点右上角菜单，用手机浏览器打开再试');
    if (!enter) return fail();
    try {
      const p = enter.call(de, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(fail);
    } catch (e) { fail(); }
  }

  // 从 el 往外找：有元素自己管拖动，或者还能往下滚，就不算全屏手势
  function taken(el) {
    if (el.closest('input, textarea, select, canvas')) return true;
    for (let n = el; n && n !== document.body && n !== de; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.touchAction === 'none') return true;
      if (/auto|scroll/.test(cs.overflowY) && n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
    }
    const s = document.scrollingElement;
    return !document.body.classList.contains('fullgame') && !document.querySelector('.mx') && s.scrollTop + s.clientHeight < s.scrollHeight - 1;
  }

  let st = null;
  document.addEventListener('touchstart', e => {
    st = null;
    if (e.touches.length !== 1 || isFs() || bare() || !e.target.closest || taken(e.target)) return;
    st = { x: e.touches[0].clientX, y: e.touches[0].clientY, up: 0, on: false };
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', e => {
    if (!st) return;
    if (e.touches.length !== 1) { st = null; return; }
    const dx = e.touches[0].clientX - st.x, dy = e.touches[0].clientY - st.y;
    const rot = de.classList.contains('mxrot');
    const up = rot ? dx : -dy, side = Math.abs(rot ? dy : dx);
    if (!st.on) {
      if (Math.hypot(dx, dy) < SLOP) return;
      if (up < side * 1.3) { st = null; return; }
      st.on = true;
    }
    st.up = up > side ? up : 0;
    if (e.cancelable) e.preventDefault(); // 不让浏览器当成滚动，否则松手时不算“用户操作”，全屏会被拒绝
  }, { passive: false, capture: true });
  document.addEventListener('touchend', () => {
    const s = st; st = null;
    if (s && s.on && s.up >= NEED) go();
  }, { capture: true });
  document.addEventListener('touchcancel', () => { st = null; }, { capture: true });

  // 半透明提示，停留3秒：每次打开网页、每次进星城大亨时，只要还没全屏就出现
  function tip() {
    if (!enter || isFs() || bare() || !matchMedia('(pointer: coarse)').matches) return false;
    document.querySelectorAll('.fstip').forEach(e => e.remove());
    const t = h('div', { class: 'fstip' });
    t.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11l7-7 7 7M5 19l7-7 7 7"/></svg><span>上滑进入全屏</span>';
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
    return true;
  }
  setTimeout(tip, 600);
  let land = false;
  new MutationObserver(() => { const on = de.classList.contains('mxon'); if (on && !land) tip(); land = on; }).observe(de, { attributes: true, attributeFilter: ['class'] });
})();
