// 三人双身份狼人杀（规则见规则书）
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const CN = { wolf: '狼人', seer: '预言家', guard: '守卫', witch: '女巫', vil: '村民' };
  const DECK = ['wolf', 'wolf', 'seer', 'guard', 'witch', 'vil', 'vil', 'vil'];
  const MAX_DAY = 5;
  const faction = c => (c === 'wolf' ? 'wolf' : 'good');

  const G = {
    id: 'dual', name: '三人双身份狼人杀', min: 3, max: 3,
    desc: '每人两张身份牌=两条命，另有2张埋牌，场上可能1狼也可能2狼。约15-20分钟。',
    CN,
  };

  G.setup = function (names) {
    let cards;
    do { cards = R.shuffle(DECK); } while (!cards.slice(0, 6).includes('wolf')); // 两狼都埋则重洗
    const st = {
      game: 'dual', n: 3, names: names.slice(0, 3), log: [], priv: {}, over: false, result: null,
      seats: [0, 1, 2].map(i => ({ cards: [cards[2 * i], cards[2 * i + 1]], idx: 0, alive: true, revealed: [] })),
      buried: cards.slice(6), day: 1, witch: { save: true, poison: true },
      guardLast: null, attack: null, intuition: [0, 0, 0],
    };
    NMC.newPhase(st, 'deal', { label: '查看身份', seconds: 40, endEarly: 'all' });
    NMC.pub(st, '对局开始。8张牌：狼人×2、预言家、守卫、女巫、村民×3，每人2张，埋2张。');
    return st;
  };

  const active = (st, s) => st.seats[s].cards[st.seats[s].idx];
  const alive = st => [0, 1, 2].filter(s => st.seats[s].alive);
  G.activeSeats = function (st) {
    if (st.phase.key === 'deal') return [0, 1, 2];
    return alive(st);
  };

  function seatOpts(st, disabledFn, labelFn) {
    const o = alive(st).map(s => ({ id: 's' + s, label: labelFn ? labelFn(s) : NMC.seatName(st, s), disabled: !!disabledFn(s) }));
    o.push({ id: 'none', label: '不选' });
    return o;
  }

  G.board = function (st) {
    return st.seats.map((p, s) => ({
      seat: s, name: NMC.seatName(st, s), alive: p.alive,
      tags: p.revealed.map(c => '已翻：' + CN[c]),
    }));
  };

  G.view = function (st, s) {
    const ph = st.phase, me = st.seats[s];
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.cards = me.cards.map((c, i) => ({ k: c, name: CN[c], sub: i < me.idx ? '已翻' : i === me.idx ? '当前' : '备用', dead: i < me.idx }));
    v.info.push('你的牌：' + me.cards.map((c, i) => (i < me.idx ? '[已翻]' : i === me.idx ? '[当前]' : '[备用]') + CN[c]).join('  '));
    if (st.over) return v;
    if (ph.key === 'deal') {
      v.hint = '记住你的两张牌。当前身份决定阵营和能力，失去一命后备用身份接替。';
      v.options = [{ id: 'ok', label: '我记住了' }];
      v.canAct = true; return v;
    }
    if (!me.alive) { v.hint = '你已出局，请安静旁观。'; return v; }
    const c = active(st, s);
    if (ph.key === 'n1') {
      v.canAct = true;
      if (c === 'guard') {
        v.hint = '【守卫】选择今晚守护的人（可守自己，不能连续两夜守同一人）。';
        v.options = seatOpts(st, t => t === st.guardLast);
      } else if (c === 'wolf') {
        const mates = alive(st).filter(t => t !== s && active(st, t) === 'wolf');
        v.hint = '【狼人】选择袭击目标（可选自己或同伴，“不选”=空刀）。' + (mates.length ? '' : '你是唯一醒着的狼。');
        mates.forEach(t => {
          const a = ph.acts[t];
          v.info.push('同伴：' + NMC.seatName(st, t) + '，' + (a ? '已选 ' + (a[0] === 'none' ? '空刀' : NMC.seatShort(+a[0].slice(1))) : '尚未确认'));
        });
        v.options = seatOpts(st, () => false);
      } else if (c === 'seer') {
        v.hint = '【预言家】选择查验对象，结果在下一阶段显示。';
        v.options = seatOpts(st, t => t === s);
      } else {
        v.hint = '你今晚没有行动。请选出你最怀疑的人（猜中狼计入直觉分）。';
        v.options = seatOpts(st, t => t === s);
      }
      return v;
    }
    if (ph.key === 'n2') {
      v.canAct = true;
      if (c === 'witch') {
        const t = st.attack, w = st.witch;
        v.hint = '【女巫】' + (w.save ? (t === null ? '今晚无人被袭击。' : '今晚被袭击的是 ' + NMC.seatShort(t) + '。点他=用解药救他；') : '解药已用完。') +
          (w.poison ? '点其他人=用毒药。' : '毒药已用完。') + '不能对自己使用，同一夜只能用一瓶。';
        v.options = seatOpts(st, x => x === s || (x === t ? !w.save : !w.poison));
      } else {
        if (c === 'seer' && st.seerResult) v.info.push('查验结果：' + st.seerResult);
        v.hint = '请再选一次你怀疑的人（本阶段仅为保持所有人操作一致）。';
        v.options = seatOpts(st, x => x === s);
      }
      return v;
    }
    if (ph.key === 'day') { v.hint = '自由讨论。全员点“提前结束”可跳过剩余时间。'; return v; }
    if (ph.key === 'vote') {
      v.canAct = true;
      v.hint = '投票放逐一人，或弃票。得票唯一最多者失去一命，平票无人失命。';
      v.options = alive(st).filter(t => t !== s).map(t => ({ id: 's' + t, label: NMC.seatName(st, t) }));
      v.options.push({ id: 'none', label: '弃票' });
      return v;
    }
    return v;
  };

  G.act = function (st, s, ids) { st.phase.acts[s] = ids; return null; };

  function loseLife(st, s) {
    const p = st.seats[s];
    if (!p.alive) return;
    const c = p.cards[p.idx];
    p.revealed.push(c); p.idx++;
    if (p.idx >= 2) { p.alive = false; NMC.pub(st, NMC.seatName(st, s) + ' 失去一命，翻开【' + CN[c] + '】，两张牌都已翻开，出局。'); }
    else NMC.pub(st, NMC.seatName(st, s) + ' 失去一命，翻开【' + CN[c] + '】，备用身份接替。');
  }

  function checkWin(st) {
    let dealt = 0, shown = 0;
    st.seats.forEach(p => { p.cards.forEach(c => { if (c === 'wolf') dealt++; }); p.revealed.forEach(c => { if (c === 'wolf') shown++; }); });
    if (shown === dealt) return finish(st, 'good', '玩家手中的狼牌已全部翻开。');
    const al = alive(st);
    if (al.length && al.every(s => active(st, s) === 'wolf')) return finish(st, 'wolf', '所有存活玩家的当前身份都是狼。');
    return false;
  }

  function finish(st, winner, reason) {
    st.over = true;
    const per = st.seats.map((p, s) => {
      const fin = p.alive ? p.cards[p.idx] : p.cards[1];
      return { seat: s, final: CN[fin], win: faction(fin) === winner, cards: p.cards.map(c => CN[c]) };
    });
    st.result = {
      winnerLabel: winner === 'good' ? '好人阵营胜' : '狼人阵营胜', reason,
      winners: per.filter(x => x.win).map(x => x.seat),
      lines: per.map(x => NMC.seatName(st, x.seat) + '：' + x.cards.join(' → ') + '，最终身份' + x.final + (x.win ? '，胜' : '，负') + '，直觉分 ' + st.intuition[x.seat])
        .concat(['埋牌：' + st.buried.map(c => CN[c]).join('、')]),
      score: per.map(x => (x.win ? 1 : 0)),
    };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '对局结束：' + st.result.winnerLabel + '。' + reason);
    return true;
  }

  const pickOf = (st, s) => { const a = st.phase.acts[s]; return a && a[0] !== 'none' ? +a[0].slice(1) : null; };

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'deal') {
      NMC.newPhase(st, 'n1', { label: '第' + st.day + '夜 · 阶段一', seconds: 25 });
      return;
    }
    if (ph.key === 'n1') {
      const al = alive(st);
      st.guardTonight = null; st.attack = null; st.seerResult = null;
      const wolfPicks = [];
      al.forEach(s => {
        const c = active(st, s), t = pickOf(st, s);
        if (c === 'guard') st.guardTonight = t;
        else if (c === 'wolf') { if (t !== null) wolfPicks.push(t); }
        else if (c === 'seer') {
          if (t !== null) {
            st.seerResult = NMC.seatShort(t) + ' 当前是' + (active(st, t) === 'wolf' ? '【狼人】' : '【好人】');
            NMC.note(st, s, '第' + st.day + '夜查验：' + st.seerResult);
          }
        } else if (t !== null && active(st, t) === 'wolf') st.intuition[s]++;
      });
      const uniq = [...new Set(wolfPicks)];
      st.attack = uniq.length ? (uniq.length === 1 ? uniq[0] : R.pick(uniq)) : null;
      NMC.newPhase(st, 'n2', { label: '第' + st.day + '夜 · 阶段二', seconds: 20 });
      return;
    }
    if (ph.key === 'n2') {
      let saved = false, poison = null;
      alive(st).forEach(s => {
        if (active(st, s) !== 'witch') return;
        const t = pickOf(st, s);
        if (t === null) return;
        if (t === st.attack && st.witch.save) { saved = true; st.witch.save = false; NMC.note(st, s, '第' + st.day + '夜：对' + NMC.seatShort(t) + '使用了解药'); }
        else if (st.witch.poison) { poison = t; st.witch.poison = false; NMC.note(st, s, '第' + st.day + '夜：对' + NMC.seatShort(t) + '使用了毒药'); }
      });
      NMC.pub(st, '—— 第' + st.day + '天天亮 ——');
      const before = st.log.length;
      if (st.attack !== null) {
        const guarded = st.guardTonight === st.attack;
        if (guarded === saved) loseLife(st, st.attack); // 都没有，或同守同救
      }
      if (poison !== null) loseLife(st, poison);
      st.guardLast = st.guardTonight;
      if (st.log.length === before) NMC.pub(st, '昨夜是平安夜。');
      if (checkWin(st)) return;
      NMC.newPhase(st, 'day', { kind: 'public', label: '第' + st.day + '天 · 讨论', seconds: 180, endEarly: 'consensus' });
      return;
    }
    if (ph.key === 'day') {
      NMC.newPhase(st, 'vote', { label: '第' + st.day + '天 · 投票', seconds: 30, endEarly: 'all' });
      return;
    }
    if (ph.key === 'vote') {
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
      if (checkWin(st)) return;
      if (st.day >= MAX_DAY) { finish(st, 'wolf', '第' + MAX_DAY + '天结束仍有狼牌未翻开。'); return; }
      st.day++;
      NMC.newPhase(st, 'n1', { label: '第' + st.day + '夜 · 阶段一', seconds: 25 });
    }
  };

  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
