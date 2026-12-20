// 密信（2-4人）：机制参考《情书》。手里只有一张牌，每回合摸一张打一张，用牌效淘汰对手，或在牌堆摸完时手牌最大。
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
  const cn = c => C[c].n + '(' + c + ')';
  const G = { id: 'letter', name: '密信', min: 2, max: 4, desc: '每人手里只有一张牌，摸一张打一张，用卫兵、男爵、王子等牌的效果淘汰对手。先拿到指定数量信物的人胜。约15分钟。', C };

  G.setup = function (names) {
    const n = names.length;
    const st = { game: 'letter', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, tokens: Array(n).fill(0), goal: n === 2 ? 4 : 3, round: 0, starter: R.int(n) };
    newRound(st);
    return st;
  };
  function newRound(st) {
    st.round++;
    st.deck = R.shuffle(DECK); st.burn = st.deck.pop();
    st.faceup = st.n === 2 ? [st.deck.pop(), st.deck.pop(), st.deck.pop()] : [];
    st.hands = Array.from({ length: st.n }, () => [st.deck.pop()]);
    st.disc = Array.from({ length: st.n }, () => []);
    st.out = Array(st.n).fill(false); st.prot = Array(st.n).fill(false);
    st.cur = st.starter;
    NMC.pub(st, '—— 第' + st.round + '局开始 ——' + (st.faceup.length ? '公开移除：' + st.faceup.map(cn).join('、') : ''));
    startTurn(st);
  }
  function startTurn(st) {
    st.prot[st.cur] = false;
    st.hands[st.cur].push(st.deck.pop());
    st.step = null;
    NMC.newPhase(st, 'turn', { label: '第' + st.round + '局 · 轮到 ' + NMC.seatName(st, st.cur), seconds: 60, endEarly: 'all', lapSeats: [st.cur] });
  }
  const live = st => [...Array(st.n).keys()].filter(s => !st.out[s]);
  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : (st.phase.key === 'roundend' ? [...Array(st.n).keys()] : live(st)));
  G.board = st => [...Array(st.n).keys()].map(s => ({
    seat: s, name: NMC.seatName(st, s), alive: !st.out[s],
    tags: ['信物' + st.tokens[s]].concat(st.prot[s] ? ['受侍女保护'] : []).concat(st.disc[s].length ? ['弃：' + st.disc[s].map(c => C[c].n).join(' ')] : []),
  }));

  function targets(st, s, card) {
    const t = C[card].t;
    if (!t) return [];
    return live(st).filter(x => (x === s ? t === 'any' : !st.prot[x]));
  }
  function mustCountess(hand) { return hand.includes(7) && (hand.includes(5) || hand.includes(6)); }

  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.cards = (st.hands[s] || []).map(c => ({ k: 'L' + c, name: C[c].n, big: String(c) }));
    (st.priv[s] || []).slice(-3).forEach(x => v.info.push(x));
    v.info.push('目标：先得' + st.goal + '枚信物。');
    const lc = c => ({ k: 'L' + c, name: C[c].n, big: String(c) });
    const seen = st.faceup.concat(...st.disc);
    const unseen = DECK.slice(); seen.forEach(c => unseen.splice(unseen.indexOf(c), 1));
    (st.hands[s] || []).forEach(c => { const i = unseen.indexOf(c); if (i >= 0) unseen.splice(i, 1); });
    v.compact = true;
    v.table = [{ parts: [{ label: '牌堆', pile: st.deck ? st.deck.length : 0 }, { label: '弃牌堆', hl: true, group: true, cards: [].concat(...st.disc).sort((a, b) => a - b).map(lc) }] }]
      .concat(st.faceup.length ? [{ label: '公开移除', cards: st.faceup.map(lc) }] : [])
      .concat([...Array(st.n).keys()].map(t => ({ player: t, out: st.out[t], cur: st.phase.key === 'turn' && st.cur === t, label: '信物' + st.tokens[t] + (st.out[t] ? ' · 出局' : st.prot[t] ? ' · 受保护' : ''), cards: st.disc[t].map(lc) })))
      .concat([{ label: '还没现身', group: true, cards: unseen.sort((a, b) => a - b).map(lc) }]);
    if (st.over) return v;
    if (ph.key === 'roundend') { v.hint = '本局结束。全员点“提前结束”开始下一局。'; return v; }
    if (st.out[s]) { v.hint = '你本局已出局。'; return v; }
    if (ph.key !== 'turn') return v;
    if (s !== st.cur) { v.hint = '等待 ' + NMC.seatName(st, st.cur) + ' 出牌。'; return v; }
    v.canAct = true; v.locked = false;
    const hand = st.hands[s], step = st.step;
    if (step) v.cards = hand.map(c => ({ k: 'L' + c, name: C[c].n, big: String(c), open: true }));
    if (!step) {
      v.hint = '选一张打出：';
      v.options = hand.map((c, i) => ({ id: 'p' + i, label: '打出 ' + cn(c) + '：' + C[c].d, card: { k: 'L' + c, name: C[c].n, big: String(c) }, disabled: mustCountess(hand) && c !== 7 }));
      v.cards = null; // 轮到你时，手牌直接摆在出牌区（选目标时手牌正面朝上显示）
      if (hand[0] === hand[1]) v.options[1].disabled = true;
    } else if (step.k === 't') {
      const ts = targets(st, s, step.c);
      v.hint = cn(step.c) + '：选择目标。';
      v.options = ts.map(t => ({ id: 's' + t, label: t === s ? '自己' : NMC.seatName(st, t) }));
      if (!ts.length) v.options.push({ id: 'none', label: '没有可选目标，直接弃掉' });
      v.options.push({ id: 'back', label: '返回' });
    } else {
      v.hint = '猜 ' + NMC.seatName(st, step.t) + ' 的手牌：';
      v.options = [2, 3, 4, 5, 6, 7, 8].map(c => ({ id: 'g' + c, label: '猜他是 ' + cn(c), card: { k: 'L' + c, name: C[c].n, big: String(c) } })).concat([{ id: 'back', label: '返回' }]);
    }
    return v;
  };

  G.act = function (st, s, ids) {
    const id = ids[0];
    if (st.phase.key !== 'turn') { st.phase.acts[s] = ids; return null; }
    if (id === 'back') { st.step = null; return null; }
    if (id[0] === 'p') {
      const c = st.hands[s][+id.slice(1)];
      if (!C[c].t) return play(st, s, c, null, null);
      st.step = { k: 't', c }; return null;
    }
    if (id === 'none') return play(st, s, st.step.c, null, null);
    if (id[0] === 's') {
      const t = +id.slice(1);
      if (st.step.c === 1) { st.step = { k: 'g', c: 1, t }; return null; }
      return play(st, s, st.step.c, t, null);
    }
    if (id[0] === 'g') return play(st, s, 1, st.step.t, +id.slice(1));
    return '无效操作';
  };

  function eliminate(st, t, why) {
    st.out[t] = true;
    st.hands[t].forEach(c => st.disc[t].push(c)); st.hands[t] = [];
    NMC.pub(st, '{shake:{r:' + NMC.seatName(st, t) + ' 出局}}' + (why ? '（' + why + '）' : ''));
  }

  function play(st, s, c, t, g) {
    const hand = st.hands[s];
    hand.splice(hand.indexOf(c), 1);
    st.disc[s].push(c);
    st.phase.acts[s] = ['done'];
    const tn = t === null ? '' : (t === s ? '自己' : NMC.seatShort(t));
    if (c === 1) {
      if (t === null) NMC.pub(st, NMC.seatShort(s) + ' 打出卫兵，没有目标');
      else {
        NMC.pub(st, NMC.seatShort(s) + ' 打出{b:卫兵}，猜 ' + tn + ' 是' + C[g].n);
        if (st.hands[t][0] === g) eliminate(st, t, '被猜中' + C[g].n); else NMC.pub(st, '猜错了');
      }
    } else if (c === 2) {
      NMC.pub(st, NMC.seatShort(s) + ' 打出{b:神父}' + (t === null ? '，没有目标' : '，偷看了 ' + tn + ' 的手牌'));
      if (t !== null) NMC.note(st, s, '第' + st.round + '局：' + NMC.seatShort(t) + ' 的手牌是 ' + cn(st.hands[t][0]));
    } else if (c === 3) {
      if (t === null) NMC.pub(st, NMC.seatShort(s) + ' 打出男爵，没有目标');
      else {
        const a = hand[0], b = st.hands[t][0];
        NMC.pub(st, NMC.seatShort(s) + ' 打出{b:男爵}，与 ' + tn + ' 比手牌');
        NMC.note(st, s, '男爵比牌：你的' + cn(a) + ' 对 ' + NMC.seatShort(t) + '的' + cn(b));
        NMC.note(st, t, '男爵比牌：你的' + cn(b) + ' 对 ' + NMC.seatShort(s) + '的' + cn(a));
        if (a > b) eliminate(st, t, '男爵比牌输了'); else if (b > a) eliminate(st, s, '男爵比牌输了'); else NMC.pub(st, '平手，无人出局');
      }
    } else if (c === 4) {
      st.prot[s] = true; NMC.pub(st, NMC.seatShort(s) + ' 打出{b:侍女}，受保护到下回合');
    } else if (c === 5) {
      const tt = t === null ? s : t;
      const old = st.hands[tt].shift();
      st.disc[tt].push(old);
      NMC.pub(st, NMC.seatShort(s) + ' 打出{b:王子}，让 ' + (tt === s ? '自己' : NMC.seatShort(tt)) + ' 弃掉了 ' + cn(old));
      if (old === 8) { st.out[tt] = true; NMC.pub(st, '{shake:{r:' + NMC.seatName(st, tt) + ' 弃掉公主，出局}}'); }
      else if (st.deck.length) st.hands[tt].push(st.deck.pop());
      else { st.hands[tt].push(st.burn); st.burn = null; } // 牌堆空了就拿最开始盖掉的那张
    } else if (c === 6) {
      if (t === null) NMC.pub(st, NMC.seatShort(s) + ' 打出国王，没有目标');
      else {
        [st.hands[s], st.hands[t]] = [st.hands[t], st.hands[s]];
        NMC.pub(st, NMC.seatShort(s) + ' 打出{b:国王}，与 ' + tn + ' 交换了手牌');
        NMC.note(st, s, '交换后你拿到 ' + cn(st.hands[s][0])); NMC.note(st, t, '国王交换后你拿到 ' + cn(st.hands[t][0]));
      }
    } else if (c === 7) {
      NMC.pub(st, NMC.seatShort(s) + ' 打出{b:伯爵夫人}');
    } else if (c === 8) {
      NMC.pub(st, NMC.seatShort(s) + ' 打出了公主'); eliminate(st, s, '打出公主');
    }
    afterPlay(st);
    return null;
  }

  function afterPlay(st) {
    const l = live(st);
    let winners = null, why = '';
    if (l.length === 1) { winners = l; why = '只剩他一人'; }
    else if (!st.deck.length) {
      const best = Math.max(...l.map(x => st.hands[x][0]));
      let top = l.filter(x => st.hands[x][0] === best);
      if (top.length > 1) { const sum = x => st.disc[x].reduce((a, b) => a + b, 0); const m = Math.max(...top.map(sum)); top = top.filter(x => sum(x) === m); }
      winners = top; why = '牌堆摸完，亮牌：' + l.map(x => NMC.seatShort(x) + cn(st.hands[x][0])).join('，');
    }
    if (!winners) {
      let n = st.cur;
      do { n = (n + 1) % st.n; } while (st.out[n]);
      st.cur = n; return startTurn(st);
    }
    winners.forEach(w => st.tokens[w]++);
    NMC.pub(st, '{glow:第' + st.round + '局 ' + winners.map(w => NMC.seatShort(w)).join('、') + ' 获得信物}（' + why + '）');
    st.starter = winners[0];
    const champ = [...Array(st.n).keys()].filter(x => st.tokens[x] >= st.goal);
    if (champ.length) {
      st.over = true;
      st.result = { winnerLabel: champ.map(w => NMC.seatName(st, w)).join('、') + ' 胜', reason: '先拿到' + st.goal + '枚信物', winners: champ, score: st.tokens.map((x, i) => (champ.includes(i) ? 1 : 0)), lines: st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.tokens[i] + '枚信物') };
      NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
      NMC.pub(st, '{glow:对局结束：' + st.result.winnerLabel + '}');
      return;
    }
    NMC.newPhase(st, 'roundend', { kind: 'public', label: '第' + st.round + '局结束', seconds: 20, endEarly: 'consensus' });
  }

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'roundend') return newRound(st);
    if (ph.key === 'turn') {
      // 超时：自动打出较小且合法的牌，目标与猜测随机
      const s = st.cur, hand = st.hands[s];
      let c = mustCountess(hand) ? 7 : Math.min(...hand);
      if (c === 8) c = Math.max(...hand.filter(x => x !== 8).concat([8]));
      const ts = targets(st, s, c);
      const t = ts.length ? R.pick(ts) : null;
      NMC.pub(st, NMC.seatShort(s) + ' 超时，自动出牌');
      play(st, s, c, C[c].t === 'any' && t === null ? s : t, c === 1 && t !== null ? R.pick([2, 3, 4, 5, 6, 7, 8]) : null);
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
