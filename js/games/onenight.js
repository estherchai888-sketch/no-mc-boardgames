// 一夜狼人（3人）
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const CN = { wolf: '狼人', seer: '预言家', robber: '强盗', trouble: '捣蛋鬼', vil: '村民' };
  const DECK = ['wolf', 'wolf', 'seer', 'robber', 'trouble', 'vil'];
  const G = {
    id: 'onenight', name: '一夜狼人', min: 3, max: 3,
    desc: '只有一个夜晚、一次投票。6张牌，每人1张，中央3张，可能场上没有狼。约5-8分钟。',
  };

  G.setup = function (names) {
    const cards = R.shuffle(DECK);
    const st = {
      game: 'onenight', n: 3, names: names.slice(0, 3), log: [], priv: {}, over: false, result: null,
      orig: cards.slice(0, 3), center: cards.slice(3), cur: cards.slice(0, 3), curCenter: cards.slice(3),
    };
    NMC.newPhase(st, 'deal', { label: '查看身份', seconds: 30, endEarly: 'all' });
    NMC.pub(st, '对局开始。牌：狼人×2、预言家、强盗、捣蛋鬼、村民；每人1张，中央3张。');
    return st;
  };

  G.activeSeats = () => [0, 1, 2];
  G.board = st => [0, 1, 2].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [] }));
  const others = s => [0, 1, 2].filter(t => t !== s);

  G.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: ['你的初始牌：' + CN[st.orig[s]]], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.fp = { k: ph.key, alive: [true, true, true], votes: null };
    v.cards = [{ k: st.orig[s], name: CN[st.orig[s]], sub: '初始牌' }];
    (st.priv[s] || []).forEach(x => v.info.push(x));
    v.table = [{ label: '中央3张', cards: [0, 1, 2].map(() => ({ back: true })) }].concat([0, 1, 2].map(t => ({ player: t, label: '', cards: [{ back: true }] })));
    if (st.over) return v;
    if (ph.key === 'deal') { v.hint = '记住你的初始牌。夜里牌可能被换走，你不一定知道。'; v.options = [{ id: 'ok', label: '我记住了' }]; v.canAct = true; return v; }
    if (ph.key === 'night') {
      v.canAct = true;
      const c = st.orig[s];
      if (c === 'wolf') {
        const mates = others(s).filter(t => st.orig[t] === 'wolf');
        if (mates.length) {
          v.hint = '【狼人】你的同伴是 ' + mates.map(t => NMC.seatName(st, t)).join('、') + '。确认即可。';
          v.options = [{ id: 'ok', label: '我知道了' }];
        } else {
          v.hint = '【狼人】你是独狼，可以查看一张中央牌。';
          v.options = [0, 1, 2].map(i => ({ id: 'c' + i, label: '看中央第' + (i + 1) + '张', card: { back: true } })).concat([{ id: 'none', label: '不看' }]);
        }
      } else if (c === 'seer') {
        v.hint = '【预言家】查看一名其他玩家的牌，或两张中央牌。';
        v.options = others(s).map(t => ({ id: 's' + t, label: '看 ' + NMC.seatName(st, t) }))
          .concat([['01', '1+2'], ['02', '1+3'], ['12', '2+3']].map(([k, l]) => ({ id: 'c' + k, label: '看中央第' + l + '张' })))
          .concat([{ id: 'none', label: '不看' }]);
      } else if (c === 'robber') {
        v.hint = '【强盗】可与一名玩家交换牌，并查看换来的牌。';
        v.options = others(s).map(t => ({ id: 's' + t, label: '与 ' + NMC.seatName(st, t) + ' 交换' })).concat([{ id: 'none', label: '不换' }]);
      } else if (c === 'trouble') {
        const o = others(s);
        v.hint = '【捣蛋鬼】可交换另外两名玩家的牌（你看不到牌面）。';
        v.options = [{ id: 'swap', label: '交换 ' + o.map(t => NMC.seatShort(t)).join(' 和 ') }, { id: 'none', label: '不换' }];
      } else {
        v.hint = '【村民】你今晚没有行动。点“确认”即可。';
        v.options = [{ id: 'ok', label: '我知道了' }];
      }
      return v;
    }
    if (ph.key === 'day') { v.hint = '讨论谁是狼。全员点“提前结束”可跳过剩余时间。'; return v; }
    if (ph.key === 'vote') {
      v.canAct = true;
      v.hint = '必须投一名其他玩家。得到2票的人死亡；1-1-1则无人死亡。';
      v.options = others(s).map(t => ({ id: 's' + t, label: NMC.seatName(st, t) }));
      return v;
    }
    return v;
  };

  // 夜里的查看类操作在确认时立即给出结果（只依赖初始牌，与顺序无关）
  G.act = function (st, s, ids) {
    const ph = st.phase; ph.acts[s] = ids;
    if (ph.key !== 'night') return null;
    const id = ids[0], c = st.orig[s];
    if (c === 'wolf' && id[0] === 'c') NMC.note(st, s, '中央第' + (+id[1] + 1) + '张是：' + CN[st.center[+id[1]]]);
    if (c === 'seer' && id[0] === 's') NMC.note(st, s, NMC.seatShort(+id.slice(1)) + ' 的牌是：' + CN[st.orig[+id.slice(1)]]);
    if (c === 'seer' && id[0] === 'c') NMC.note(st, s, '中央第' + (+id[1] + 1) + '张是' + CN[st.center[+id[1]]] + '，第' + (+id[2] + 1) + '张是' + CN[st.center[+id[2]]]);
    if (c === 'trouble' && id === 'swap') NMC.note(st, s, '你交换了 ' + others(s).map(t => NMC.seatShort(t)).join(' 和 ') + ' 的牌');
    if (c === 'robber' && id[0] === 's') NMC.note(st, s, '你换来的牌是：' + CN[st.orig[+id.slice(1)]] + '（你现在是它）');
    return null;
  };

  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'deal') { NMC.newPhase(st, 'night', { label: '夜晚', seconds: 30 }); return; }
    if (ph.key === 'night') {
      // 按角色顺序结算换牌：强盗 → 捣蛋鬼
      const by = role => [0, 1, 2].find(s => st.orig[s] === role);
      const r = by('robber');
      if (r !== undefined) { const a = ph.acts[r]; if (a && a[0][0] === 's') { const t = +a[0].slice(1); [st.cur[r], st.cur[t]] = [st.cur[t], st.cur[r]]; } }
      const tm = by('trouble');
      if (tm !== undefined) { const a = ph.acts[tm]; if (a && a[0] === 'swap') { const [x, y] = others(tm); [st.cur[x], st.cur[y]] = [st.cur[y], st.cur[x]]; } }
      NMC.pub(st, '—— 天亮了 ——');
      NMC.newPhase(st, 'day', { kind: 'public', label: '讨论', seconds: 300, endEarly: 'consensus' });
      return;
    }
    if (ph.key === 'day') { NMC.newPhase(st, 'vote', { label: '投票', seconds: 30, endEarly: 'all' }); return; }
    if (ph.key === 'vote') {
      const votes = [0, 1, 2].map(s => {
        const a = ph.acts[s];
        return a ? +a[0].slice(1) : R.pick(others(s)); // 超时随机投
      });
      NMC.pub(st, '投票：' + votes.map((t, s) => NMC.seatShort(s) + '→' + NMC.seatShort(t)).join('，'));
      const tally = [0, 0, 0]; votes.forEach(t => tally[t]++);
      const dead = [0, 1, 2].filter(s => tally[s] >= 2);
      const wolves = [0, 1, 2].filter(s => st.cur[s] === 'wolf');
      let winners, label;
      if (wolves.length) {
        if (dead.some(s => st.cur[s] === 'wolf')) { label = '好人阵营胜：有狼被投出'; winners = [0, 1, 2].filter(s => st.cur[s] !== 'wolf'); }
        else { label = '狼人阵营胜：没有狼被投出'; winners = wolves; }
      } else if (dead.length === 0) { label = '场上没有狼且无人死亡：所有人胜'; winners = [0, 1, 2]; }
      else { label = '场上没有狼却有人被投出：所有人负'; winners = []; }
      st.over = true;
      st.result = {
        winnerLabel: label, reason: dead.length ? NMC.seatShort(dead[0]) + ' 被投出' : '无人被投出',
        winners,
        lines: [0, 1, 2].map(s => NMC.seatName(st, s) + '：初始' + CN[st.orig[s]] + ' → 最终' + CN[st.cur[s]] + (winners.includes(s) ? '，胜' : '，负'))
          .concat(['中央牌：' + st.curCenter.map(c => CN[c]).join('、')])
          .concat(nightLog(st)),
        score: [0, 1, 2].map(s => (winners.includes(s) ? 1 : 0)),
      };
      NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
      NMC.pub(st, '对局结束：' + label + '。');
    }
  };

  function nightLog(st) {
    return ['夜间记录：'].concat([0, 1, 2].map(s => NMC.seatShort(s) + '（' + CN[st.orig[s]] + '）：' + ((st.priv[s] || []).join('；') || '无查看')));
  }

  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
