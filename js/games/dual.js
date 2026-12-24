// 三人双身份狼人杀：8张牌（狼人、守卫、预言家、捣蛋鬼、酒鬼、村民×3），每人2张，埋2张，只有1只狼。
// 捣蛋鬼和酒鬼会让牌在夜里换手：网页记两份牌，真实的牌（cards）和本人以为的牌（know）。
// 夜里的能力按“你以为的当前身份”使用；阵营、查验、翻牌都按真实的牌。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const CN = { wolf: '狼人', seer: '预言家', guard: '守卫', trouble: '捣蛋鬼', drunk: '酒鬼', vil: '村民', '?': '不知道' };
  const DECK = ['wolf', 'guard', 'seer', 'trouble', 'drunk', 'vil', 'vil', 'vil'];
  const MAX_DAY = 5;

  const G = {
    id: 'dual', name: '三人双身份狼人杀', min: 3, max: 3,
    desc: '8张牌只有1只狼，每人两张身份=两条命，埋2张。自己决定哪张在上面。捣蛋鬼和酒鬼会在夜里偷偷换牌，你未必还是原来的阵营。约15分钟。',
    CN,
  };

  G.setup = function (names) {
    let cards;
    do { cards = R.shuffle(DECK); } while (!cards.slice(0, 6).includes('wolf')); // 发牌时狼不会被埋
    const st = {
      game: 'dual', n: 3, names: names.slice(0, 3), log: [], priv: {}, over: false, result: null,
      seats: [0, 1, 2].map(i => ({ cards: [cards[2 * i], cards[2 * i + 1]], know: [cards[2 * i], cards[2 * i + 1]], idx: 0, alive: true, revealed: [] })),
      buried: cards.slice(6), day: 1, guardLast: null, attack: null, intuition: [0, 0, 0],
    };
    NMC.newPhase(st, 'deal', { label: '查看身份', seconds: 40, endEarly: 'all' });
    NMC.pub(st, '对局开始。8张牌：狼人、守卫、预言家、捣蛋鬼、酒鬼、村民×3，每人2张，埋2张。');
    return st;
  };

  const real = (st, s) => st.seats[s].cards[st.seats[s].idx];
  const believed = (st, s) => st.seats[s].know[st.seats[s].idx];
  const alive = st => [0, 1, 2].filter(s => st.seats[s].alive);
  const holdsWolf = (st, s) => st.seats[s].cards.includes('wolf');
  G.activeSeats = st => (st.phase.key === 'deal' ? [0, 1, 2] : alive(st));

  function seatOpts(st, disabledFn) {
    const o = alive(st).map(s => ({ id: 's' + s, label: NMC.seatName(st, s), disabled: !!disabledFn(s) }));
    o.push({ id: 'none', label: '不选' });
    return o;
  }
  G.board = st => st.seats.map((p, s) => ({ seat: s, name: NMC.seatName(st, s), alive: p.alive, tags: p.revealed.map(c => '已翻：' + CN[c]) }));

  G.view = function (st, s) {
    const ph = st.phase, me = st.seats[s];
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.cards = me.know.map((c, i) => ({ k: c === '?' ? 'unknown' : c, name: CN[c], big: c === '?' ? '?' : undefined, sub: ph.key === 'deal' ? '你的牌' : i < me.idx ? '已翻' : i === me.idx ? '当前' : '备用', dead: i < me.idx }));
    v.table = [{ parts: [{ label: '已翻开', hl: true, group: true, cards: [].concat(...st.seats.map(p => p.revealed.map(c => ({ k: c, name: CN[c] })))) }, { label: '底牌', cards: [{ back: true }, { back: true }] }] }].concat([0, 1, 2].filter(t => t !== s).map(t => ({ player: t, out: !st.seats[t].alive, label: st.seats[t].alive ? '' : '出局', cards: st.seats[t].cards.map((c, i) => (i < st.seats[t].idx ? { k: st.seats[t].revealed[i], name: CN[st.seats[t].revealed[i]], dead: true } : { back: true })) }))
      );
    v.fp = { k: ph.key, alive: st.seats.map(p => p.alive), votes: st.vt || null };
    if (st.over) return v;
    if (ph.key === 'deal') {
      const [a, b] = me.cards;
      v.hint = '选择身份顺序：上面那张是当前身份，失去一命后下面那张接替。' + (me.cards.includes('wolf') ? '狼牌放上面今晚就能袭击；放下面就先当“沉睡的狼”。' : '');
      v.options = a === b ? [{ id: 'k0', label: '当前：' + CN[a] + '，备用：' + CN[b] }]
        : [{ id: 'k0', label: '当前：' + CN[a] + '，备用：' + CN[b] }, { id: 'k1', label: '当前：' + CN[b] + '，备用：' + CN[a] }];
      v.canAct = true; return v;
    }
    v.info.push('提醒：捣蛋鬼和酒鬼可能换过牌，你看到的是你{y:以为}的身份。');
    if (!me.alive) { v.hint = '你已出局，请安静旁观。'; return v; }
    const c = believed(st, s);
    if (ph.key === 'n1') {
      v.canAct = true;
      if (c === 'guard') { v.hint = '【守卫】选择今晚守护的人（可守自己，不能连续两夜守同一人）。'; v.options = seatOpts(st, t => t === st.guardLast); }
      else if (c === 'wolf') { v.hint = '【狼人】选择今晚袭击的人（不能选自己，“不选”=空刀）。'; v.options = seatOpts(st, t => t === s); }
      else if (c === 'seer') { v.hint = '【预言家】选择查验对象，结果在下一阶段显示。'; v.options = seatOpts(st, t => t === s); }
      else if (c === 'trouble') {
        const o = alive(st).filter(t => t !== s);
        v.hint = '【捣蛋鬼】可以偷偷交换另外两人的当前身份牌，他们不会知道。';
        v.options = (o.length === 2 ? [{ id: 'swap', label: '交换 ' + NMC.seatShort(o[0]) + ' 和 ' + NMC.seatShort(o[1]) + ' 的当前牌' }] : []).concat([{ id: 'none', label: '不换' }]);
      } else if (c === 'drunk') {
        v.hint = '【酒鬼】必须用自己的一张牌和一张底牌交换，换来的牌你看不到。';
        [me.idx, 1].filter((x, i, a) => a.indexOf(x) === i && x >= me.idx).forEach(pos => [0, 1].forEach(b => v.options.push({ id: 'd' + pos + b, label: '用' + (pos === me.idx ? '当前' : '备用') + '牌换第' + (b + 1) + '张底牌' })));
      } else { v.hint = '你今晚没有行动。请选出你最怀疑的人（猜中狼计入直觉分）。'; v.options = seatOpts(st, t => t === s); }
      return v;
    }
    if (ph.key === 'n2') {
      v.canAct = true;
      if (st.seerResult && st.seerResult[s]) v.info.push('查验结果：' + st.seerResult[s]);
      v.hint = '请再选一次你怀疑的人（所有人本阶段操作相同）。';
      v.options = seatOpts(st, x => x === s);
      return v;
    }
    if (ph.key === 'day') { v.hint = '自由讨论。全员点“提前结束”可跳过剩余时间。'; return v; }
    if (ph.key === 'vote') {
      v.canAct = true;
      v.hint = '投票放逐一人，或弃票。得票唯一最多者失去一命，平票无人失命。';
      v.options = alive(st).filter(t => t !== s).map(t => ({ id: 's' + t, label: NMC.seatName(st, t) })).concat([{ id: 'none', label: '弃票' }]);
    }
    return v;
  };

  G.act = function (st, s, ids) { st.phase.acts[s] = ids; return null; };

  function loseLife(st, s) {
    const p = st.seats[s];
    if (!p.alive) return;
    const c = p.cards[p.idx];
    p.know[p.idx] = c;
    p.revealed.push(c); p.idx++;
    if (p.idx >= 2) { p.alive = false; NMC.pub(st, NMC.seatName(st, s) + ' 失去一命，翻开【' + CN[c] + '】，两张牌都已翻开，出局。'); }
    else NMC.pub(st, NMC.seatName(st, s) + ' 失去一命，翻开【' + CN[c] + '】，备用身份接替。');
  }

  function checkWin(st, timeUp) {
    if (st.seats.some(p => p.revealed.includes('wolf'))) return finish(st, 'good', '狼人牌被翻开了。');
    const al = alive(st);
    if (al.length && al.every(s => holdsWolf(st, s))) return finish(st, 'wolf', '只剩狼人阵营的玩家。');
    if (timeUp) {
      if (al.some(s => holdsWolf(st, s))) return finish(st, 'wolf', '第' + MAX_DAY + '天结束，狼人牌仍未翻开。');
      return finish(st, 'good', '第' + MAX_DAY + '天结束，狼人牌被酒鬼换进了底牌，场上没有狼。');
    }
    return false;
  }

  function finish(st, winner, reason) {
    st.over = true;
    const per = st.seats.map((p, s) => {
      const w = holdsWolf(st, s);
      return { seat: s, camp: w ? '狼人阵营' : '好人阵营', win: (w ? 'wolf' : 'good') === winner, cards: p.cards.map(c => CN[c]) };
    });
    st.result = {
      winnerLabel: winner === 'good' ? '好人阵营胜' : '狼人阵营胜', reason,
      winners: per.filter(x => x.win).map(x => x.seat),
      lines: per.map(x => NMC.seatName(st, x.seat) + '：最终的牌 ' + x.cards.join('、') + '，' + x.camp + (x.win ? '，胜' : '，负') + '，直觉分 ' + st.intuition[x.seat])
        .concat(['埋牌：' + st.buried.map(c => CN[c]).join('、')]),
      score: per.map(x => (x.win ? 1 : 0)),
    };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '对局结束：' + st.result.winnerLabel + '。' + reason);
    return true;
  }

  const pickOf = (st, s) => { const a = st.phase.acts[s]; return a && a[0][0] === 's' ? +a[0].slice(1) : null; };

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'deal') {
      st.seats.forEach((p, s) => { const a = ph.acts[s]; if (a && a[0] === 'k1') { p.cards.reverse(); p.know.reverse(); } });
      NMC.newPhase(st, 'n1', { label: '第' + st.day + '夜 · 阶段一', seconds: 25 });
      return;
    }
    if (ph.key === 'n1') {
      const al = alive(st);
      st.guardTonight = null; st.attack = null; st.seerResult = {};
      const wolfPicks = [];
      let trouble = null, drunk = [];
      // 先结算看信息的能力（看到的是换牌之前的样子），再结算换牌
      al.forEach(s => {
        const c = believed(st, s), t = pickOf(st, s), a = ph.acts[s] ? ph.acts[s][0] : null;
        if (c === 'guard') st.guardTonight = t;
        else if (c === 'wolf') { if (t !== null && t !== s) wolfPicks.push(t); }
        else if (c === 'seer') {
          if (t !== null) { st.seerResult[s] = NMC.seatShort(t) + ' 当前是' + (real(st, t) === 'wolf' ? '【狼人】' : '【好人】'); NMC.note(st, s, '第' + st.day + '夜查验：' + st.seerResult[s]); }
        } else if (c === 'trouble') { if (a === 'swap') trouble = s; }
        else if (c === 'drunk') {
          const p = st.seats[s];
          let pos, b;
          if (a && a[0] === 'd') { pos = +a[1]; b = +a[2]; } else { pos = p.idx; b = R.int(2); } // 酒鬼必须换，超时随机
          drunk.push([s, pos, b]);
        } else if (t !== null && holdsWolf(st, t)) st.intuition[s]++;
      });
      st.attack = wolfPicks.length ? R.pick(wolfPicks) : null;
      if (trouble !== null) {
        const [x, y] = al.filter(t => t !== trouble);
        if (y !== undefined) { const px = st.seats[x], py = st.seats[y]; [px.cards[px.idx], py.cards[py.idx]] = [py.cards[py.idx], px.cards[px.idx]]; NMC.note(st, trouble, '第' + st.day + '夜：你交换了' + NMC.seatShort(x) + '和' + NMC.seatShort(y) + '的当前牌'); }
      }
      drunk.forEach(([s, pos, b]) => {
        const p = st.seats[s];
        [p.cards[pos], st.buried[b]] = [st.buried[b], p.cards[pos]];
        p.know[pos] = '?';
        NMC.note(st, s, '第' + st.day + '夜：你用' + (pos === p.idx ? '当前' : '备用') + '牌换了一张底牌，不知道换来了什么');
      });
      NMC.newPhase(st, 'n2', { label: '第' + st.day + '夜 · 阶段二', seconds: 20 });
      return;
    }
    if (ph.key === 'n2') {
      NMC.pub(st, '—— 第' + st.day + '天天亮 ——');
      const before = st.log.length;
      if (st.attack !== null && st.guardTonight !== st.attack) loseLife(st, st.attack);
      st.guardLast = st.guardTonight;
      if (st.log.length === before) NMC.pub(st, '昨夜是平安夜。');
      if (checkWin(st)) return;
      NMC.newPhase(st, 'day', { kind: 'public', label: '第' + st.day + '天 · 讨论', seconds: 180, endEarly: 'consensus' });
      return;
    }
    if (ph.key === 'day') { NMC.newPhase(st, 'vote', { label: '第' + st.day + '天 · 投票', seconds: 30, endEarly: 'all' }); return; }
    if (ph.key === 'vote') {
      st.vt = { id: st.phaseId, v: [0, 1, 2].map(s => (st.seats[s].alive ? pickOf(st, s) : null)) };
      const tally = {}; const parts = [];
      alive(st).forEach(s => {
        const t = pickOf(st, s);
        parts.push(NMC.seatShort(s) + '→' + (t === null ? '弃票' : NMC.seatShort(t)));
        if (t !== null) tally[t] = (tally[t] || 0) + 1;
      });
      NMC.pub(st, '投票：' + parts.join('，'));
      const max = Math.max(0, ...Object.values(tally));
      const top = Object.keys(tally).filter(k => tally[k] === max);
      if (max > 0 && top.length === 1) loseLife(st, +top[0]);
      else NMC.pub(st, '平票或全员弃票，无人失命。');
      if (checkWin(st, st.day >= MAX_DAY)) return;
      st.day++;
      NMC.newPhase(st, 'n1', { label: '第' + st.day + '夜 · 阶段一', seconds: 25 });
    }
  };

  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
