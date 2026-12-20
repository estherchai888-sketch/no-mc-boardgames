// 星探马戏（2-5人）：机制参考《马戏星探》。每张牌上下两个数字，手牌顺序不能改。
// 轮到你：出牌（打出手里相邻的一组同数字或连续数字，压过场上的牌，赢走场上的牌计分），
// 或者侦察（从场上那组牌的两端拿一张插进自己手里任意位置，被拿的人得1分）。每轮还可以用一次“侦察再出牌”。
// 人数自适应：2-3人去掉含10的牌，4人去掉9/10那张，5人用全部45张；每人手牌 2人11张、3人12张、4人11张、5人9张。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const HAND = { 2: 11, 3: 12, 4: 11, 5: 9 };
  const G = { id: 'scout', name: '星探马戏', min: 2, max: 5, desc: '手牌顺序不能动，每张牌有上下两个数字。出一组相邻的同数字或连续数字压过场上的牌，或者从场上挖一张演员到自己手里。手牌越先出完越好。约20分钟。' };
  const fmt = c => c[0] + '/' + c[1];
  function deck(n) {
    const out = [];
    for (let a = 1; a <= 10; a++) for (let b = a + 1; b <= 10; b++) {
      if (n <= 3 && b === 10) continue;
      if (n === 4 && a === 9 && b === 10) continue;
      out.push([a, b]);
    }
    return out;
  }
  G.setup = function (names) {
    const n = names.length;
    const st = { game: 'scout', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, round: 0, rounds: n === 2 ? 2 : n, score: Array(n).fill(0), start: R.int(n) };
    newRound(st);
    return st;
  };
  function newRound(st) {
    st.round++;
    const d = R.shuffle(deck(st.n)).map(c => (R.int(2) ? c : [c[1], c[0]]));
    st.hands = [...Array(st.n).keys()].map(() => d.splice(0, HAND[st.n]));
    st.won = Array(st.n).fill(0); st.chips = Array(st.n).fill(0); st.used = Array(st.n).fill(false); st.flipped = Array(st.n).fill(null);
    st.show = null; st.owner = null; st.cur = (st.start + st.round - 1) % st.n; st.streak = 0; st.step = null;
    NMC.pub(st, '—— 第' + st.round + '/' + st.rounds + '轮 —— 每人先决定要不要把整手牌上下翻转。');
    NMC.newPhase(st, 'flip', { label: '第' + st.round + '轮 · 决定手牌朝向', seconds: 300, hideTimer: true, endEarly: 'all' });
  }
  // 判断一组牌（只看上面的数字）是否合法：同数字组或连续数字
  function kind(nums) {
    if (nums.length === 1) return 'set';
    if (nums.every(x => x === nums[0])) return 'set';
    const up = nums.every((x, i) => i === 0 || x === nums[i - 1] + 1), dn = nums.every((x, i) => i === 0 || x === nums[i - 1] - 1);
    return up || dn ? 'run' : null;
  }
  function beats(nums, show) {
    const k = kind(nums);
    if (!k) return false;
    if (!show) return true;
    const sn = show.map(c => c[0]), sk = kind(sn);
    if (nums.length !== sn.length) return nums.length > sn.length;
    if (k !== sk) return k === 'set';
    return Math.min(...nums) > Math.min(...sn);
  }
  G.activeSeats = st => (st.phase.key === 'flip' ? [...Array(st.n).keys()] : st.phase.key === 'turn' ? [st.cur] : st.phase.key === 'show' ? [...Array(st.n).keys()] : []);
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [st.score[s] + '分'] }));
  const cv = c => ({ k: 'scout', big: String(c[0]), name: '下' + c[1], info: { k: 'scout', big: String(c[0]), name: '演员牌 ' + fmt(c), d: '上面的数字 ' + c[0] + ' 有效，下面的 ' + c[1] + ' 是翻转后才用的。侦察拿到这张时，可以选择翻过来用 ' + c[1] + '。' } });

  G.view = function (st, s) {
    const ph = st.phase, step = st.step;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true };
    v.table = [{ label: '场上' + (st.owner !== null ? '（' + NMC.seatShort(st.owner) + '出的）' : ''), big: true, cards: (st.show || []).map(cv) }]
      .concat([...Array(st.n).keys()].map(t => ({ player: t, cur: ph.key === 'turn' && st.cur === t, label: '{y:' + st.score[t] + '分} 手' + st.hands[t].length + ' 赢' + st.won[t] + ' ★' + st.chips[t] + (st.used[t] ? '' : '🎪') })));
    const hand = st.hands[s] || [];
    v.cards = hand.map(c => Object.assign(cv(c), { open: true }));
    if (st.over) return v;
    if (ph.key === 'flip') {
      v.canAct = true;
      v.hint = '整手牌可以上下翻转一次（每张换成下面的数字）。手牌顺序不能改。🎪=本轮还能侦察再出牌。';
      v.options = [{ id: 'keep', label: '保持现在的朝向' }, { id: 'flip', label: '整手翻转：' + hand.map(c => c[1]).join(' ') }];
      return v;
    }
    if (ph.key === 'show') { v.earlyLabel = '看完了，下一轮'; v.hint = '本轮结束。全员点“看完了，下一轮”。'; return v; }
    if (ph.key !== 'turn') return v;
    if (s !== st.cur) { v.hint = '等待 ' + NMC.seatName(st, st.cur) + '。'; return v; }
    v.canAct = true;
    const showOpts = () => {
      const res = [];
      for (let i = 0; i < hand.length; i++) for (let j = i; j < hand.length; j++) {
        const nums = hand.slice(i, j + 1).map(c => c[0]);
        if (!kind(nums)) break;
        if (beats(nums, st.show)) res.push({ id: 's' + i + '_' + j, label: nums.join(' ') + (nums.length > 1 ? (kind(nums) === 'set' ? '（同数）' : '（连号）') : '') });
      }
      return res.sort((a, b) => b.label.length - a.label.length);
    };
    if (!step) {
      v.hint = st.show ? '压过场上的牌（张数更多；同张数时同数组压连号；再比最小数字），或者侦察挖一张。' : '场上空着，随便出一组。';
      const so = showOpts();
      v.options = [{ id: 'show', label: '出牌', disabled: !so.length }]
        .concat(st.show && st.owner !== s ? [{ id: 'scout', label: '侦察（挖一张）' }] : [])
        .concat(st.show && st.owner !== s && !st.used[s] ? [{ id: 'combo', label: '🎪 侦察再出牌' }] : []);
      if (v.options.every(o => o.disabled)) v.options.push({ id: 'scout', label: '侦察（挖一张）' });
    } else if (step.k === 'show') {
      v.hint = '选一组相邻的牌打出（只列出能压过场上的）。';
      v.options = showOpts().concat(step.combo ? [] : [{ id: 'back', label: '↩ 返回' }]);
      if (step.combo && v.options.length === 0) v.options = [{ id: 'skip', label: '没有能出的，结束回合' }];
    } else if (step.k === 'take') {
      v.hint = '从场上两端拿一张，可以翻过来用另一个数字。';
      const L = st.show[0], Rt = st.show[st.show.length - 1];
      v.options = [{ id: 'tL0', label: '拿左端 ' + L[0] }, { id: 'tL1', label: '拿左端翻成 ' + L[1] }];
      if (st.show.length > 1) v.options.push({ id: 'tR0', label: '拿右端 ' + Rt[0] }, { id: 'tR1', label: '拿右端翻成 ' + Rt[1] });
      if (!step.combo) v.options.push({ id: 'back', label: '↩ 返回' });
    } else if (step.k === 'ins') {
      v.hint = '把拿到的 ' + step.c[0] + ' 插到手里哪里？';
      v.grid = true;
      v.options = [...Array(hand.length + 1).keys()].map(i => ({ id: 'i' + i, label: i === 0 ? '最左' : i === hand.length ? '最右' : hand[i - 1][0] + '|' + hand[i][0] }));
    }
    return v;
  };
  function next(st) {
    st.step = null;
    st.phase.acts[st.cur] = ['done'];
    st.cur = (st.cur + 1) % st.n;
    if (st.owner !== null && st.cur === st.owner) { NMC.pub(st, '所有人都没能压过 ' + NMC.seatShort(st.owner) + '，本轮结束'); return endRound(st, st.owner); }
    NMC.newPhase(st, 'turn', { label: '第' + st.round + '轮 · 轮到 ' + NMC.seatName(st, st.cur), seconds: 300, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] });
    return null;
  }
  function endRound(st, ender) {
    const delta = [...Array(st.n).keys()].map(s => st.won[s] + st.chips[s] - (s === ender ? 0 : st.hands[s].length));
    delta.forEach((d, s) => { st.score[s] += d; });
    NMC.pub(st, '第' + st.round + '轮得分：' + delta.map((d, s) => NMC.seatShort(s) + (d >= 0 ? '+' : '') + d).join('，') + '（赢的牌+星星−手里剩的牌' + (ender !== null ? '，' + NMC.seatShort(ender) + '不扣' : '') + '）');
    if (st.round >= st.rounds) return finish(st);
    NMC.newPhase(st, 'show', { kind: 'public', label: '第' + st.round + '轮结束', seconds: 300, hideTimer: true, endEarly: 'consensus' });
    return null;
  }
  function finish(st) {
    const best = Math.max(...st.score), w = [...Array(st.n).keys()].filter(s => st.score[s] === best);
    st.over = true;
    st.result = { winnerLabel: w.map(x => NMC.seatName(st, x)).join('、') + ' 胜', reason: '总分最高（' + best + '分）', winners: w, score: st.score.slice(), lines: st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.score[i] + '分') };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }
  G.act = function (st, s, ids) {
    const ph = st.phase, id = ids[0];
    if (ph.key === 'flip') { ph.acts[s] = ids; if (id === 'flip') st.flipped[s] = true; return null; }
    if (ph.key === 'show') { ph.acts[s] = ids; return null; }
    if (ph.key !== 'turn' || s !== st.cur) return '现在不能操作';
    const step = st.step;
    if (id === 'back') { st.step = null; return null; }
    if (!step) {
      if (id === 'show') st.step = { k: 'show' };
      else if (id === 'scout') st.step = { k: 'take' };
      else if (id === 'combo') { st.used[s] = true; st.step = { k: 'take', combo: true }; NMC.pub(st, NMC.seatShort(s) + ' 用了 🎪 侦察再出牌'); }
      return null;
    }
    if (step.k === 'show') {
      if (id === 'skip') return next(st);
      const [i, j] = id.slice(1).split('_').map(Number);
      const cards = st.hands[s].splice(i, j - i + 1);
      if (st.show) { st.won[s] += st.show.length; }
      NMC.pub(st, NMC.seatShort(s) + ' 出牌 {b:' + cards.map(c => c[0]).join(' ') + '}' + (st.show ? '，赢走场上 ' + st.show.length + ' 张' : ''));
      st.show = cards; st.owner = s;
      if (!st.hands[s].length) { NMC.pub(st, '{glow:' + NMC.seatShort(s) + ' 出完了手牌}'); return endRound(st, s); }
      return next(st);
    }
    if (step.k === 'take') {
      const left = id[1] === 'L', fl = id[2] === '1';
      let c = left ? st.show.shift() : st.show.pop();
      if (fl) c = [c[1], c[0]];
      st.chips[st.owner]++;
      NMC.pub(st, NMC.seatShort(s) + ' 侦察挖走一张 ' + c[0] + '，' + NMC.seatShort(st.owner) + ' 得1颗星');
      if (!st.show.length) { st.show = null; }
      st.step = { k: 'ins', c, combo: step.combo };
      return null;
    }
    if (step.k === 'ins') {
      st.hands[s].splice(+id.slice(1), 0, step.c);
      if (step.combo) { st.step = { k: 'show', combo: true }; return null; }
      return next(st);
    }
    return '无效操作';
  };
  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'flip') {
      [...Array(st.n).keys()].forEach(s => { if (st.flipped[s]) st.hands[s] = st.hands[s].map(c => [c[1], c[0]]); });
      NMC.newPhase(st, 'turn', { label: '第' + st.round + '轮 · 轮到 ' + NMC.seatName(st, st.cur), seconds: 300, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] });
      return;
    }
    if (ph.key === 'show') return newRound(st);
    if (ph.key === 'turn') {
      const pid = st.phaseId;
      for (let k = 0; k < 8 && st.phaseId === pid && !st.over; k++) {
        const v = G.view(st, st.cur);
        const ok = v.options.filter(o => !o.disabled && o.id !== 'back' && o.id !== 'combo');
        if (!ok.length) { next(st); break; }
        G.act(st, st.cur, [ok[0].id]);
      }
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
