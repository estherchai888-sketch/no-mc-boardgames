// 宫廷暗斗（2-6人）：机制参考《政变》。每人两张暗置身份，可以随便声称自己有某身份来行动，别人可以质疑或阻挡。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const K = {
    duke: { n: '公爵', d: '税收+3；阻挡援助' },
    assassin: { n: '刺客', d: '花3金刺杀' },
    captain: { n: '将军', d: '偷别人2金；阻挡偷窃' },
    amb: { n: '使节', d: '摸2张换牌；阻挡偷窃' },
    contessa: { n: '女伯爵', d: '阻挡刺杀' },
  };
  const A = {
    income: { sh: '收入 +1', n: '收入（+1金）', claim: null },
    aid: { sh: '援助 +2', n: '援助（+2金，公爵可阻挡）', claim: null, block: ['duke'], anyBlock: true },
    coup: { sh: '政变 -7', n: '政变（花7金，目标失去一张身份）', claim: null, cost: 7, target: true },
    tax: { sh: '税收 +3', n: '税收（声称公爵，+3金）', claim: 'duke' },
    assassinate: { sh: '刺杀 -3', n: '刺杀（声称刺客，花3金）', claim: 'assassin', cost: 3, target: true, block: ['contessa'] },
    steal: { sh: '偷窃 2金', n: '偷窃（声称将军，拿走对方2金）', claim: 'captain', target: true, block: ['captain', 'amb'] },
    exchange: { sh: '换牌', n: '换牌（声称使节，摸2换2）', claim: 'amb' },
  };
  const kn = c => '{y:' + K[c].n + '}';
  const G = { id: 'coup', name: '宫廷暗斗', min: 2, max: 6, desc: '每人两张暗置身份，行动时可以随便声称自己有某身份。不信就质疑，输的一方翻掉一张身份。两张都翻开就出局，最后留下的人胜。约15分钟。', K, A };

  G.setup = function (names) {
    const n = names.length;
    const deck = R.shuffle(Object.keys(K).flatMap(c => [c, c, c]));
    const st = { game: 'coup', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, deck, cur: R.int(n), q: [], act: null, step: null };
    st.cards = Array.from({ length: n }, () => [{ c: deck.pop(), dead: false }, { c: deck.pop(), dead: false }]);
    st.coins = Array(n).fill(2);
    if (n === 2) st.coins[st.cur] = 1; // 两人局先手少1金，抵消先手优势
    NMC.pub(st, '对局开始，' + NMC.seatShort(st.cur) + ' 先手。');
    turn(st);
    return st;
  };
  const lives = (st, s) => st.cards[s].filter(x => !x.dead).length;
  const alive = st => [...Array(st.n).keys()].filter(s => lives(st, s) > 0);
  const others = (st, s) => alive(st).filter(x => x !== s);
  const has = (st, s, c) => st.cards[s].some(x => !x.dead && x.c === c);

  function turn(st) {
    st.act = null; st.step = null; st.q = []; st.blk = null;
    NMC.newPhase(st, 'act', { label: '轮到 ' + NMC.seatName(st, st.cur), seconds: 60, endEarly: 'all', lapSeats: [st.cur] });
  }
  function nextTurn(st) {
    if (finish(st)) return;
    let s = st.cur;
    do { s = (s + 1) % st.n; } while (lives(st, s) === 0);
    st.cur = s; turn(st);
  }
  function finish(st) {
    const l = alive(st);
    if (l.length > 1) return false;
    const w = l[0];
    st.over = true;
    st.result = { winnerLabel: NMC.seatName(st, w) + ' 胜', reason: '其他人的身份全部翻开', winners: [w], score: st.names.map((_, i) => (i === w ? 1 : 0)), lines: st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.cards[i].map(x => K[x.c].n + (x.dead ? '(翻)' : '')).join('、') + '，' + st.coins[i] + '金') };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '{glow:对局结束：' + st.result.winnerLabel + '}');
    return true;
  }

  G.activeSeats = function (st) {
    const k = st.phase.key;
    if (k === 'act' || k === 'exchange') return [st.cur];
    if (k === 'lose') return [st.loseSeat];
    if (k === 'respond') return others(st, st.cur);
    if (k === 'blockresp') return others(st, st.blk.s);
    return [];
  };
  G.board = st => [...Array(st.n).keys()].map(s => ({
    seat: s, name: NMC.seatName(st, s), alive: lives(st, s) > 0,
    tags: [st.coins[s] + '金', lives(st, s) + '张暗牌'].concat(st.cards[s].filter(x => x.dead).map(x => '已翻：' + K[x.c].n)),
  }));

  function actText(st) {
    const a = st.act;
    return NMC.seatShort(a.s) + ' ' + A[a.k].n.replace(/（.*/, '') + (a.t !== null ? ' → ' + NMC.seatShort(a.t) : '') + (A[a.k].claim ? '（声称' + K[A[a.k].claim].n + '）' : '');
  }

  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.cards = st.cards[s].map(x => ({ k: x.c, name: K[x.c].n, sub: x.dead ? '已翻开' : '暗置', dead: x.dead }));
    v.info.push('你有 {b:' + st.coins[s] + '} 金');
    (st.priv[s] || []).slice(-2).forEach(x => v.info.push(x));
    v.compact = true;
    v.table = [{ parts: [{ label: '牌堆', pile: st.deck.length }, { label: '已翻开', hl: true, group: true, cards: [].concat(...st.cards.map(cs => cs.filter(x => x.dead).map(x => ({ k: x.c, name: K[x.c].n })))) }] }]
      .concat([...Array(st.n).keys()].filter(t => t !== s).map(t => ({ player: t, out: lives(st, t) === 0, cur: st.cur === t, label: st.coins[t] + '金', cards: st.cards[t].map(x => (x.dead ? { k: x.c, name: K[x.c].n, dead: true } : { back: true })) })));
    if (st.act) v.info.push('当前行动：' + actText(st) + (st.blk ? '，' + NMC.seatShort(st.blk.s) + ' 声称' + K[st.blk.as].n + '阻挡' : ''));
    // 第一视角牌桌（js/fpvgames.js）用：别人没翻开的身份只有“有一张”，不给是什么
    v.fp = { phase: ph.key, cur: st.cur, deck: st.deck.length, coins: st.coins.slice(), cards: st.cards.map((cs, t) => cs.map(x => ({ c: x.dead || t === s ? x.c : null, dead: x.dead }))),
      act: st.act ? { s: st.act.s, k: st.act.k, t: st.act.t } : null, blk: st.blk ? { s: st.blk.s, as: st.blk.as } : null, lose: ph.key === 'lose' ? st.loseSeat : null, step: s === st.cur ? st.step || null : null, active: G.activeSeats(st) };
    if (st.over) return v;
    if (lives(st, s) === 0) { v.hint = '你已出局，请旁观。'; return v; }
    const act = G.activeSeats(st).includes(s);
    if (!act) { v.hint = '等待其他人操作。'; return v; }
    v.canAct = true;
    if (ph.key === 'act') {
      v.locked = false;
      if (!st.step) {
        const must = st.coins[s] >= 10;
        v.hint = must ? '你有10金以上，必须政变。' : '选择行动。声称的身份可以是假的。';
        v.options = Object.keys(A).map(k => ({ id: k, label: A[k].sh, disabled: (must && k !== 'coup') || (A[k].cost && st.coins[s] < A[k].cost) || (k === 'steal' && !others(st, s).length) }));
      } else {
        v.hint = A[st.step].n + '：选择目标。';
        v.options = others(st, s).map(t => ({ id: 'tg' + t, label: NMC.seatName(st, t) + ' ' + st.coins[t] + '金' })).concat([{ id: 'back', label: '返回' }]);
      }
    } else if (ph.key === 'respond') {
      const a = A[st.act.k];
      v.hint = '对 ' + actText(st) + ' 的回应：';
      v.options = [{ id: 'pass', label: '放行' }];
      if (a.claim) v.options.push({ id: 'ch', label: '质疑（我不信他有' + K[a.claim].n + '）' });
      if (a.block && (a.anyBlock || st.act.t === s)) a.block.forEach(c => v.options.push({ id: 'b_' + c, label: '声称' + K[c].n + '来阻挡' }));
    } else if (ph.key === 'blockresp') {
      v.hint = NMC.seatShort(st.blk.s) + ' 声称' + K[st.blk.as].n + '阻挡。你信吗？';
      v.options = [{ id: 'pass', label: '接受阻挡' }, { id: 'ch', label: '质疑阻挡' }];
    } else if (ph.key === 'lose') {
      v.locked = false;
      v.hint = '{r:你要翻开一张身份}（' + st.loseWhy + '）。选哪张？';
      v.options = st.cards[s].map((x, i) => ({ id: 'c' + i, label: '翻开 ' + K[x.c].n, disabled: x.dead, card: { k: x.c, name: K[x.c].n, dead: x.dead } }));
      v.cards = null;
      if (st.cards[s][0].c === st.cards[s][1].c && !st.cards[s][0].dead && !st.cards[s][1].dead) v.options[1].disabled = true;
    } else if (ph.key === 'exchange') {
      v.locked = false;
      v.pick = st.exKeep;
      v.hint = '从这几张里留下 ' + st.exKeep + ' 张，其余洗回牌堆。';
      v.options = st.exPool.map((c, i) => ({ id: 'x' + i, label: '留下 ' + K[c].n, card: { k: c, name: K[c].n } }));
      v.cards = null;
    }
    return v;
  };

  G.act = function (st, s, ids) {
    const ph = st.phase, id = ids[0];
    if (ph.key === 'act') {
      if (id === 'back') { st.step = null; return null; }
      if (id.startsWith('tg')) return declare(st, st.step, +id.slice(2));
      if (A[id].target) { st.step = id; return null; }
      return declare(st, id, null);
    }
    if (ph.key === 'lose') { ph.acts[s] = ids; reveal(st, s, +id.slice(1)); return proceed(st); }
    if (ph.key === 'exchange') { ph.acts[s] = ids; doExchange(st, ids.map(x => +x.slice(1))); return proceed(st); }
    ph.acts[s] = ids; // respond / blockresp 等阶段结束统一结算
    return null;
  };

  function declare(st, k, t) {
    const s = st.cur;
    st.phase.acts[s] = [k];
    st.act = { s, k, t };
    if (A[k].cost) st.coins[s] -= A[k].cost;
    NMC.pub(st, actText(st));
    if (k === 'income') { st.q = [{ k: 'resolve' }]; return proceed(st); }
    if (k === 'coup') { st.q = [{ k: 'lose', s: t, why: '被政变' }]; return proceed(st); }
    NMC.newPhase(st, 'respond', { label: actText(st) + ' · 其他人回应', seconds: 25, endEarly: 'all', lapSeats: others(st, s) });
    return null;
  }

  function reveal(st, s, i) {
    st.cards[s][i].dead = true;
    NMC.pub(st, '{shake:{r:' + NMC.seatShort(s) + ' 翻开了' + K[st.cards[s][i].c].n + '}}' + (lives(st, s) === 0 ? ' {r:出局}' : ''));
  }
  // 被质疑但确实有这张牌：亮出后洗回牌堆，重摸一张
  function proveAndRedraw(st, s, c) {
    const x = st.cards[s].find(y => !y.dead && y.c === c);
    st.deck.push(c); st.deck = R.shuffle(st.deck);
    x.c = st.deck.pop();
    NMC.note(st, s, '你亮出' + K[c].n + '后重摸到了 ' + K[x.c].n);
  }
  function firstAfter(st, from, seats) {
    for (let i = 1; i <= st.n; i++) { const t = (from + i) % st.n; if (seats.includes(t)) return t; }
    return null;
  }

  function proceed(st) {
    while (st.q.length) {
      if (alive(st).length <= 1) break;
      const it = st.q.shift();
      if (it.k === 'lose') {
        const n = lives(st, it.s);
        if (n === 0) continue;
        if (n === 1) { reveal(st, it.s, st.cards[it.s].findIndex(x => !x.dead)); continue; }
        st.loseSeat = it.s; st.loseWhy = it.why;
        NMC.newPhase(st, 'lose', { label: NMC.seatName(st, it.s) + ' 选择翻开的身份', seconds: 30, endEarly: 'all', lapSeats: [it.s] });
        return null;
      }
      if (it.k === 'blockcheck') {
        const bl = (st.blockers || []).filter(b => lives(st, b.s) > 0);
        if (!bl.length) { st.q.unshift({ k: 'resolve' }); continue; }
        const first = firstAfter(st, st.cur, bl.map(b => b.s));
        st.blk = bl.find(b => b.s === first);
        NMC.pub(st, NMC.seatShort(st.blk.s) + ' 声称{b:' + K[st.blk.as].n + '}阻挡');
        NMC.newPhase(st, 'blockresp', { label: NMC.seatShort(st.blk.s) + ' 阻挡 · 其他人回应', seconds: 25, endEarly: 'all', lapSeats: others(st, st.blk.s) });
        return null;
      }
      if (it.k === 'resolve') {
        const a = st.act, s = a.s;
        if (lives(st, s) === 0) continue;
        if (a.k === 'income') { st.coins[s] += 1; }
        else if (a.k === 'aid') { st.coins[s] += 2; NMC.pub(st, NMC.seatShort(s) + ' 拿到援助 +2金'); }
        else if (a.k === 'tax') { st.coins[s] += 3; NMC.pub(st, NMC.seatShort(s) + ' 税收 +3金'); }
        else if (a.k === 'steal') { const g = Math.min(2, st.coins[a.t]); st.coins[a.t] -= g; st.coins[s] += g; NMC.pub(st, NMC.seatShort(s) + ' 从 ' + NMC.seatShort(a.t) + ' 偷走 ' + g + '金'); }
        else if (a.k === 'assassinate') { if (lives(st, a.t) > 0) st.q.unshift({ k: 'lose', s: a.t, why: '被刺杀' }); }
        else if (a.k === 'exchange') {
          st.exPool = st.cards[s].filter(x => !x.dead).map(x => x.c).concat([st.deck.pop(), st.deck.pop()]);
          st.exKeep = lives(st, s);
          NMC.newPhase(st, 'exchange', { label: NMC.seatName(st, s) + ' 换牌', seconds: 40, endEarly: 'all', lapSeats: [s] });
          return null;
        }
      }
    }
    nextTurn(st);
    return null;
  }

  function doExchange(st, keepIdx) {
    const s = st.cur;
    const keep = keepIdx.map(i => st.exPool[i]);
    const back = st.exPool.filter((_, i) => !keepIdx.includes(i));
    let j = 0;
    st.cards[s].forEach(x => { if (!x.dead) x.c = keep[j++]; });
    st.deck = R.shuffle(st.deck.concat(back));
    NMC.pub(st, NMC.seatShort(s) + ' 换好了牌');
    NMC.note(st, s, '换牌后你的身份：' + keep.map(c => K[c].n).join('、'));
  }

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'act') {
      const s = st.cur;
      NMC.pub(st, NMC.seatShort(s) + ' 超时');
      if (st.coins[s] >= 10) declare(st, 'coup', R.pick(others(st, s))); else declare(st, 'income', null);
      return;
    }
    if (ph.key === 'lose') { const s = st.loseSeat; reveal(st, s, st.cards[s].findIndex(x => !x.dead)); proceed(st); return; }
    if (ph.key === 'exchange') { doExchange(st, [...Array(st.exKeep).keys()]); proceed(st); return; }
    if (ph.key === 'respond') {
      const a = st.act, A0 = A[a.k];
      const seats = others(st, a.s);
      const chs = seats.filter(x => (ph.acts[x] || [])[0] === 'ch');
      st.blockers = seats.filter(x => /^b_/.test((ph.acts[x] || [''])[0])).map(x => ({ s: x, as: ph.acts[x][0].slice(2) }));
      if (chs.length) {
        const c = firstAfter(st, a.s, chs);
        if (has(st, a.s, A0.claim)) {
          NMC.pub(st, NMC.seatShort(c) + ' 质疑 → {g:' + NMC.seatShort(a.s) + ' 真的有' + K[A0.claim].n + '}，质疑失败');
          proveAndRedraw(st, a.s, A0.claim);
          st.q = [{ k: 'lose', s: c, why: '质疑失败' }, { k: 'blockcheck' }];
        } else {
          NMC.pub(st, NMC.seatShort(c) + ' 质疑 → {r:' + NMC.seatShort(a.s) + ' 没有' + K[A0.claim].n + '}，行动作废');
          st.q = [{ k: 'lose', s: a.s, why: '被质疑成功' }];
        }
      } else {
        if (!st.blockers.length) NMC.pub(st, '无人回应，行动生效');
        st.q = [{ k: 'blockcheck' }];
      }
      proceed(st); return;
    }
    if (ph.key === 'blockresp') {
      const b = st.blk;
      const chs = others(st, b.s).filter(x => (ph.acts[x] || [])[0] === 'ch');
      if (!chs.length) { NMC.pub(st, '阻挡成立，行动作废'); st.q = []; proceed(st); return; }
      const c = firstAfter(st, b.s, chs);
      if (has(st, b.s, b.as)) {
        NMC.pub(st, NMC.seatShort(c) + ' 质疑阻挡 → {g:' + NMC.seatShort(b.s) + ' 真的有' + K[b.as].n + '}，阻挡成立');
        proveAndRedraw(st, b.s, b.as);
        st.q = [{ k: 'lose', s: c, why: '质疑失败' }];
      } else {
        NMC.pub(st, NMC.seatShort(c) + ' 质疑阻挡 → {r:' + NMC.seatShort(b.s) + ' 没有' + K[b.as].n + '}，行动照常');
        st.q = [{ k: 'lose', s: b.s, why: '阻挡被拆穿' }, { k: 'resolve' }];
      }
      proceed(st);
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
