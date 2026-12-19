// 引擎公共部件：阶段管理、默认动作、私密记录
(function (root) {
  const NMC = root.NMC;

  NMC.newPhase = function (state, key, opt) {
    state.phaseId = (state.phaseId || 0) + 1;
    state.phase = Object.assign({
      key,
      kind: 'private',     // private：每人私下操作；public：共享屏幕
      label: '',
      seconds: 20,
      endEarly: null,      // 'all'：全员确认即结束；'consensus'：全员点“提前结束”
      acts: {},            // seat -> [ids]
      early: {},           // seat -> true（提前结束投票）
    }, opt || {});
  };

  NMC.note = function (state, seat, text) {
    (state.priv[seat] = state.priv[seat] || []).push(text);
  };
  NMC.pub = function (state, text) { state.log.push(text); };

  // 通用：处理 act 的入口，含共享屏幕的“提前结束”
  NMC.doAct = function (game, state, seat, ids) {
    if (state.over) return '对局已结束';
    if (!Number.isInteger(seat) || seat < 0 || seat >= state.n) return '无效座位';
    const ph = state.phase;
    const arr = Array.isArray(ids) ? ids : [ids];
    if (arr.length === 1 && arr[0] === '__early') {
      if (ph.endEarly !== 'consensus') return '本阶段不能提前结束';
      if (!game.activeSeats(state).includes(seat)) return '你不能操作';
      ph.early[seat] = true;
      return null;
    }
    const v = game.view(state, seat);
    const err = NMC.validate(v, arr);
    if (err) return err;
    return game.act(state, seat, arr);
  };

  // 是否应提前结束当前阶段
  NMC.shouldEnd = function (game, state) {
    const ph = state.phase;
    const seats = game.activeSeats(state);
    if (ph.endEarly === 'consensus') return seats.length > 0 && seats.every(s => ph.early[s]);
    if (ph.endEarly === 'all') return seats.every(s => ph.acts[s] !== undefined);
    return false;
  };

  if (typeof module !== 'undefined') module.exports = NMC;
})(typeof window !== 'undefined' ? window : globalThis);
