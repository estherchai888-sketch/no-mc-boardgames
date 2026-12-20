// 密信（2-4人）：机制参考《情书》。手里只有一张牌，每回合摸一张打一张，用牌效淘汰对手，或在牌堆摸完时手牌最大。
// 一个完整出牌动作就是一个选项：p<牌>（无目标）、p<牌>-t<座位>（指定目标）、p<牌>-t<座位>-g<猜的牌>（卫兵）、p<牌>-x（空放）。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const C = {
    1: { n: '卫兵', d: '猜一名对手的手牌（不能猜卫兵），猜中则他出局', t: 'other' },
    2: { n: '神父', d: '偷看一名对手的手牌', t: 'other' },
    3: { n: '男爵', d: '与一名对手私下比手牌，小的出局', t: 'other' },
    4: { n: '侍女', d: '直到你的下回合前，你不会成为目标', t: null },
    5: { n: '王子', d: '让一名玩家（可以是自己）弃掉手牌并重摸', t: 'any' },
    6: { n: '国王', d: '与一名对手交换手牌', t: 'other' },
    7: { n: '伯爵夫人', d: '手里同时有王子或国王时，必须打出伯爵夫人', t: null },
    8: { n: '公主', d: '打出或弃掉公主，你就出局', t: null },
  };
  const DECK = [1, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8];
  const LOCK_MSG = '触发伯爵夫人强制规则：必须先打出 7 伯爵夫人';
  const cn = c => c + ' ' + C[c].n;
  const GOAL = n => (n === 2 ? 6 : n === 3 ? 5 : 4);
  const G = { id: 'letter', name: '密信', min: 2, max: 4, desc: '每人手里只有一张牌，摸一张打一张，用卫兵、男爵、王子等牌的效果淘汰对手。每赢一局得1枚好感印记，先到目标的人胜（2人6枚/3人5枚/4人4枚）。', C, DECK, GOAL, LOCK_MSG };

  G.setup = function (names, opts) {
    const n = names.length;
    const goal = opts && +opts.goal >= 1 && +opts.goal <= 9 ? +opts.goal : GOAL(n);
    const st = { game: 'letter', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, tokens: Array(n).fill(0), goal, round: 0, starter: R.int(n), fxn: 0, fx: null, last: null };
    newRound(st);
    return st;
  };
  function fx(st, kind, text, seats) { st.fx = { id: ++st.fxn, kind, text, seats: seats || [] }; }
  function newRound(st) {
    st.round++;
    st.deck = R.shuffle(DECK); st.burn = st.deck.pop();
    st.faceup = st.n === 2 ? [st.deck.pop(), st.deck.pop(), st.deck.pop()] : [];
    st.hands = Array.from({ length: st.n }, () => [st.deck.pop()]);
    st.disc = Array.from({ length: st.n }, () => []);
    st.out = Array(st.n).fill(false); st.prot = Array(st.n).fill(false);
    st.cur = st.starter; st.last = null;
    NMC.pub(st, '—— 第' + st.round + '局开始 ——' + (st.faceup.length ? '明扣3张：' + st.faceup.map(cn).join('、') : ''));
    fx(st, 'round', '第 ' + st.round + ' 局');
    startTurn(st);
  }
  function startTurn(st) {
    st.prot[st.cur] = false;               // 先清自己的盾，再摸牌
    st.hands[st.cur].push(st.deck.pop());
    NMC.newPhase(st, 'turn', { label: '第' + st.round + '局 · 轮到 ' + NMC.seatName(st, st.cur), seconds: 60, endEarly: 'all', lapSeats: [st.cur] });
  }
  const live = st => [...Array(st.n).keys()].filter(s => !st.out[s]);
  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : [...Array(st.n).keys()]);
  G.board = st => [...Array(st.n).keys()].map(s => ({
    seat: s, name: NMC.seatName(st, s), alive: !st.out[s],
    tags: ['印记' + st.tokens[s]].concat(st.prot[s] ? ['受侍女保护'] : []).concat(st.disc[s].length ? ['弃：' + st.disc[s].map(c => C[c].n).join(' ')] : []),
  }));

  function targets(st, s, card) {
    const t = C[card].t;
    if (!t) return [];
    return live(st).filter(x => (x === s ? t === 'any' : !st.prot[x]));
  }
  const mustCountess = hand => hand.includes(7) && (hand.includes(5) || hand.includes(6));
  // 某张牌所有合法的完整动作
  function moves(st, s, c) {
    if (!C[c].t) return [{ id: 'p' + c, label: '打出 ' + cn(c) + (c === 8 ? '（你会出局）' : '') }];
    const ts = targets(st, s, c);
    if (!ts.length) return [{ id: 'p' + c + '-x', label: '空放 ' + cn(c) + '（没有可选目标）' }];
    const out = [];
    ts.forEach(t => {
      const tn = t === s ? '自己' : NMC.seatName(st, t);
      if (c === 1) for (let g = 2; g <= 8; g++) out.push({ id: 'p1-t' + t + '-g' + g, label: '卫兵：猜 ' + tn + ' 是 ' + cn(g) });
      else out.push({ id: 'p' + c + '-t' + t, label: cn(c) + ' → ' + tn });
    });
    return out;
  }

  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true };
    (st.priv[s] || []).slice(-3).forEach(x => v.info.push(x));
    const hand = st.hands[s] ? st.hands[s].slice() : [];
    const pub = Array(9).fill(0);
    st.faceup.concat(...st.disc).forEach(c => pub[c]++);
    v.lx = {
      round: st.round, goal: st.goal, deck: st.deck.length, burn: st.burn !== null, faceup: st.faceup.slice(), cur: ph.key === 'turn' ? st.cur : null, me: s,
      seats: [...Array(st.n).keys()].map(t => ({ tokens: st.tokens[t], out: st.out[t], prot: st.prot[t], disc: st.disc[t].slice(), hand: st.hands[t].length })),
      hand, pub, lock: ph.key === 'turn' && s === st.cur && mustCountess(hand), fx: st.fx, priv: (st.priv[s] || []).slice(-4), phase: st.over ? 'over' : ph.key, last: st.last, ready: ph.key === 'roundend' ? Object.keys(ph.acts).map(Number) : [],
    };
    v.cards = hand.map(c => ({ k: 'L' + c, name: C[c].n, big: String(c), open: true }));
    if (st.over) return v;
    if (ph.key === 'roundend') {
      v.canAct = true;
      v.hint = '本局结束。全员点“再来一局”开始下一局。';
      v.options = [{ id: 'next', label: '再来一局' }].concat(s === 0 ? [{ id: 'reset', label: '重置整场印记' }] : []);
      return v;
    }
    if (st.out[s]) { v.hint = '你本局已出局。'; return v; }
    if (ph.key !== 'turn') return v;
    if (s !== st.cur) { v.hint = '等待 ' + NMC.seatName(st, st.cur) + ' 出牌。'; return v; }
    v.canAct = true; v.locked = false;
    v.hint = '选一张打出。';
    const lock = mustCountess(hand);
    [...new Set(hand)].forEach(c => {
      moves(st, s, c).forEach(m => v.options.push(lock && c !== 7 ? Object.assign(m, { disabled: true, why: LOCK_MSG }) : m));
    });
    return v;
  };

  G.act = function (st, s, ids) {
    const id = ids[0];
    if (st.phase.key === 'roundend') {
      if (id === 'reset' && s === 0) {
        st.tokens = Array(st.n).fill(0); st.round = 0;
        NMC.pub(st, '{y:房主重置了整场印记，重新开始}');
        newRound(st); return null;
      }
      st.phase.acts[s] = ids; return null;
    }
    if (st.phase.key !== 'turn') return '现在不能操作';
    const m = /^p(\d)(?:-t(\d)(?:-g(\d))?|-(x))?$/.exec(id);
    if (!m) return '无效操作';
    return play(st, s, +m[1], m[2] !== undefined ? +m[2] : null, m[3] !== undefined ? +m[3] : null, !!m[4]);
  };

  function eliminate(st, t, why) {
    st.out[t] = true;
    st.hands[t].forEach(c => st.disc[t].push(c)); st.hands[t] = [];
    NMC.pub(st, '{shake:{r:' + NMC.seatName(st, t) + ' 出局}}' + (why ? '（' + why + '）' : ''));
  }

  function play(st, s, c, t, g, empty) {
    const hand = st.hands[s];
    hand.splice(hand.indexOf(c), 1);
    st.disc[s].push(c);
    st.phase.acts[s] = ['done'];
    const me = NMC.seatShort(s), tn = t === null ? '' : (t === s ? '自己' : NMC.seatShort(t));
    if (empty || (t === null && C[c].t)) {
      const blocked = live(st).some(x => x !== s && st.prot[x]);
      NMC.pub(st, me + ' 空放了 ' + cn(c) + (blocked ? '（对手都被侍女挡住）' : ''));
      if (blocked) fx(st, 'block', '🛡 侍女格挡！' + me + ' 的' + C[c].n + '落空', [s]);
      else fx(st, 'play', me + ' 空放 ' + C[c].n, [s]);
    } else if (c === 1) {
      NMC.pub(st, me + ' 打出{b:卫兵}，猜 ' + tn + ' 是' + cn(g));
      if (st.hands[t][0] === g) { eliminate(st, t, '被卫兵猜中 ' + cn(g)); fx(st, 'hit', '🎯 卫兵命中！' + tn + ' 是 ' + C[g].n, [t]); }
      else { NMC.pub(st, '猜错了'); fx(st, 'miss', '卫兵猜 ' + C[g].n + '，没中', [t]); }
    } else if (c === 2) {
      NMC.pub(st, me + ' 打出{b:神父}，偷看了 ' + tn + ' 的手牌');
      NMC.note(st, s, '第' + st.round + '局：' + NMC.seatShort(t) + ' 的手牌是 ' + cn(st.hands[t][0]));
      fx(st, 'peek', '👁 ' + me + ' 偷看了 ' + tn, [t]);
    } else if (c === 3) {
      const a = hand[0], b = st.hands[t][0];
      NMC.pub(st, me + ' 打出{b:男爵}，与 ' + tn + ' 比手牌');
      NMC.note(st, s, '男爵比牌：你的 ' + cn(a) + ' 对 ' + NMC.seatShort(t) + ' 的 ' + cn(b));
      NMC.note(st, t, '男爵比牌：你的 ' + cn(b) + ' 对 ' + me + ' 的 ' + cn(a));
      if (a > b) { eliminate(st, t, '男爵比牌输了'); fx(st, 'baron', '⚔ 男爵比牌：' + tn + ' 出局', [t]); }
      else if (b > a) { eliminate(st, s, '男爵比牌输了'); fx(st, 'reverse', '🔄 男爵反杀！' + me + ' 自己出局', [s]); }
      else { NMC.pub(st, '平手，无人出局'); fx(st, 'play', '⚔ 男爵比牌：平手', [s, t]); }
    } else if (c === 4) {
      st.prot[s] = true; NMC.pub(st, me + ' 打出{b:侍女}，受保护到下回合');
      fx(st, 'shield', '🛡 ' + me + ' 举起侍女之盾', [s]);
    } else if (c === 5) {
      const old = st.hands[t].shift();
      st.disc[t].push(old);
      NMC.pub(st, me + ' 打出{b:王子}，让 ' + tn + ' 弃掉了 ' + cn(old));
      if (old === 8) { st.out[t] = true; NMC.pub(st, '{shake:{r:' + NMC.seatName(st, t) + ' 弃掉公主，出局}}'); fx(st, 'out', '💀 ' + tn + ' 被迫弃掉公主，出局', [t]); }
      else {
        if (st.deck.length) st.hands[t].push(st.deck.pop());
        else { st.hands[t].push(st.burn); st.burn = null; NMC.pub(st, '牌堆空了，' + tn + ' 拿起暗扣的底牌'); }
        fx(st, 'prince', '👑 王子：' + tn + ' 弃掉 ' + C[old].n + ' 重摸', [t]);
      }
    } else if (c === 6) {
      [st.hands[s], st.hands[t]] = [st.hands[t], st.hands[s]];
      NMC.pub(st, me + ' 打出{b:国王}，与 ' + tn + ' 交换了手牌');
      NMC.note(st, s, '国王换牌：你拿到 ' + cn(st.hands[s][0])); NMC.note(st, t, '国王换牌：你拿到 ' + cn(st.hands[t][0]));
      fx(st, 'king', '🔁 国王换牌：' + me + ' ⇄ ' + tn, [s, t]);
    } else if (c === 7) {
      NMC.pub(st, me + ' 打出{b:伯爵夫人}'); fx(st, 'play', me + ' 打出 伯爵夫人', [s]);
    } else if (c === 8) {
      NMC.pub(st, me + ' 打出了公主'); eliminate(st, s, '打出公主'); fx(st, 'out', '💀 ' + me + ' 打出公主，出局', [s]);
    }
    afterPlay(st);
    return null;
  }

  function afterPlay(st) {
    const l = live(st);
    let winners = null, why = '', reveal = null;
    const sum = x => st.disc[x].reduce((a, b) => a + b, 0);
    if (l.length === 1) { winners = l; why = '只剩一人存活'; }
    else if (!st.deck.length) {
      reveal = {}; l.forEach(x => { reveal[x] = st.hands[x][0]; });
      const best = Math.max(...l.map(x => st.hands[x][0]));
      let top = l.filter(x => st.hands[x][0] === best);
      why = '牌堆摸完，亮牌比大小';
      if (top.length > 1) { const m = Math.max(...top.map(sum)); top = top.filter(x => sum(x) === m); why += '，同点比弃牌总和'; if (top.length > 1) why += '，再平局并列胜出'; }
      winners = top;
      NMC.pub(st, '亮牌：' + l.map(x => NMC.seatShort(x) + ' ' + cn(st.hands[x][0]) + '（弃牌和' + sum(x) + '）').join('，'));
    }
    if (!winners) {
      let n = st.cur;
      do { n = (n + 1) % st.n; } while (st.out[n]);
      st.cur = n; return startTurn(st);
    }
    winners.forEach(w => st.tokens[w]++);
    st.last = { winners, why, reveal };
    NMC.pub(st, '{glow:第' + st.round + '局 ' + winners.map(w => NMC.seatShort(w)).join('、') + ' 获得好感印记}（' + why + '）');
    const prev = st.fx && st.fx.kind !== 'play' ? st.fx.text + '　' : '';
    fx(st, 'win', prev + '💌 ' + winners.map(w => NMC.seatShort(w)).join('、') + ' 赢下第 ' + st.round + ' 局', winners);
    st.starter = winners[0];
    const champ = [...Array(st.n).keys()].filter(x => st.tokens[x] >= st.goal);
    if (champ.length) {
      st.over = true;
      st.result = { winnerLabel: champ.map(w => NMC.seatName(st, w)).join('、') + ' 胜', reason: '先拿到' + st.goal + '枚好感印记', winners: champ, score: st.tokens.map((x, i) => (champ.includes(i) ? 1 : 0)), lines: st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.tokens[i] + '枚印记') };
      NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
      NMC.pub(st, '{glow:整场结束：' + st.result.winnerLabel + '}');
      return;
    }
    NMC.newPhase(st, 'roundend', { kind: 'public', label: '第' + st.round + '局结束', seconds: 45, endEarly: 'all' });
  }

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'roundend') return newRound(st);
    if (ph.key === 'turn') {
      // 超时：自动打出较小且合法的牌，目标与猜测随机
      const s = st.cur, hand = st.hands[s];
      let c = mustCountess(hand) ? 7 : Math.min(...hand);
      if (c === 8) c = Math.max(...hand);
      const ms = moves(st, s, c);
      NMC.pub(st, NMC.seatShort(s) + ' 超时，自动出牌');
      G.act(st, s, [R.pick(ms).id]);
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
