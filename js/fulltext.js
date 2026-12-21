// 全站通用：被截断的文字长按看全文
// 任何因为空间不够被截断的文字（省略号、限制行数、超出部分被裁掉），按住约0.45秒弹出完整内容，
// 松手后不会再触发点击。已经有自己长按功能的元素（卡牌、道具卡、房间等，带 data-lp）不受影响。
(function () {
  const HOLD = 450, MOVE = 10, MAXTXT = 2000;

  function hasOwnText(el) {
    for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    return false;
  }
  // el 是否把自己的文字裁掉了一部分
  function clipped(el) {
    if (!(el instanceof HTMLElement) || el.matches('input, textarea, select, canvas, .overlay')) return false;
    const cs = getComputedStyle(el);
    const hx = cs.overflowX === 'hidden' || cs.overflowX === 'clip', hy = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
    if (!hx && !hy) return false;
    const clamp = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
    // 只认“文字被截”：带省略号、限制行数、不换行，或者直接装着文字；只装图形/缩略图的容器不算
    if (!(cs.textOverflow === 'ellipsis' || clamp || cs.whiteSpace === 'nowrap' || hasOwnText(el))) return false;
    const txt = full(el);
    if (!txt || txt.length > MAXTXT) return false;
    return (hx && el.scrollWidth > el.clientWidth + 1) || (hy && el.scrollHeight > el.clientHeight + 1);
  }
  function full(el) { return (el.innerText || el.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); }
  // 从手指下的元素往上找最近的被截断文字
  function find(t) {
    for (let el = t, k = 0; el && el !== document.body && k < 8; el = el.parentElement, k++) {
      if (el.dataset && el.dataset.lp) return null;
      if (clipped(el)) return el;
    }
    return null;
  }

  function pop(text) {
    document.querySelectorAll('.fullpop').forEach(e => e.remove());
    const ov = document.createElement('div'); ov.className = 'overlay fullpop';
    const box = document.createElement('div'); box.className = 'fpin';
    const body = document.createElement('div'); body.className = 'fptxt'; body.textContent = text;
    const tip = document.createElement('div'); tip.className = 'dim'; tip.textContent = '点任意处关闭';
    box.append(body, tip); ov.appendChild(box);
    ov.addEventListener('click', () => ov.remove());
    document.body.appendChild(ov);
  }

  let timer = null, x0 = 0, y0 = 0, held = null, fired = false;
  const stop = () => { clearTimeout(timer); timer = null; if (held) { held.classList.remove('ftpress'); held = null; } };
  document.addEventListener('pointerdown', e => {
    stop(); fired = false;
    if (e.button > 0 || !e.target.closest || e.target.closest('[data-lp], .fullpop')) return;
    const el = find(e.target);
    if (!el) return;
    held = el; el.classList.add('ftpress'); x0 = e.clientX; y0 = e.clientY;
    timer = setTimeout(() => {
      timer = null;
      const t = held && held.isConnected ? full(held) : '';
      stop();
      if (!t) return;
      fired = true;
      try { window.getSelection().removeAllRanges(); } catch (x) { /* 不支持就算了 */ }
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* 不支持就算了 */ }
      pop(t);
    }, HOLD);
  }, true);
  document.addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - x0, e.clientY - y0) > MOVE) stop(); }, true);
  ['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, () => { if (timer) stop(); }, true));
  window.addEventListener('scroll', stop, true);
  document.addEventListener('contextmenu', e => { if (held || fired) e.preventDefault(); }, true);
  // 长按弹出后，这一次松手产生的点击不再触发按钮
  document.addEventListener('click', e => { if (fired) { fired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  NMC.fullText = { find, pop };
})();
