// 通用工具与游戏注册表。浏览器里挂在 window.NMC 上，node 测试里用 require。
(function (root) {
  const NMC = root.NMC || (root.NMC = {});
  NMC.games = NMC.games || {};

  // 安全随机数：浏览器和 node 都用加密随机源
  function randInt(n) {
    const c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto
      : require('crypto').webcrypto;
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / n) * n;
    let x;
    do { c.getRandomValues(buf); x = buf[0]; } while (x >= limit);
    return x % n;
  }
  NMC.rng = {
    int: randInt,
    pick(arr) { return arr[randInt(arr.length)]; },
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
  };

  NMC.seatName = function (state, s) { return (s + 1) + '号' + (state.names && state.names[s] ? '（' + state.names[s] + '）' : ''); };
  NMC.seatShort = function (s) { return (s + 1) + '号'; };

  NMC.register = function (game) { NMC.games[game.id] = game; };

  // 统一的动作校验：choice 必须是当前 view 里列出的、未置灰的选项 id
  NMC.validate = function (view, choice) {
    if (!view || !view.canAct) return '现在不能操作';
    if (view.locked) return '已确认，不能更改';
    if (view.free) return null; // 自由格式：由游戏自己的 act 完整校验（禁闭逃杀的路线、交易等）
    const ids = Array.isArray(choice) ? choice : [choice];
    if (view.text) { // 文字输入：['__txt', 文本1, 文本2, ...]
      if (ids[0] !== '__txt' || ids.length !== view.text.n + 1) return '请填写全部 ' + view.text.n + ' 项';
      for (const t of ids.slice(1)) { const x = String(t).trim(); if (!x || x.length > (view.text.max || 12)) return '每项要写1到' + (view.text.max || 12) + '个字'; }
      return null;
    }
    const need = view.pick || 1;
    if (ids.length !== need) return '需要选择 ' + need + ' 项';
    if (new Set(ids).size !== ids.length) return '不能重复选择';
    for (const id of ids) {
      const o = (view.options || []).find(o => o.id === id);
      if (!o) return '无效选项';
      if (o.disabled) return o.why || '该选项不可选';
    }
    return null;
  };

  if (typeof module !== 'undefined') module.exports = NMC;
})(typeof window !== 'undefined' ? window : globalThis);
