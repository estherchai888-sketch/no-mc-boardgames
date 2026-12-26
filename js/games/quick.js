// 只发身份模式：网页只负责公平地发身份/词语，之后大家放下手机口头玩，结束时一键揭晓并记录胜负。
// 适合“主持人不重要、玩家之间说清楚就行”的游戏。每款游戏只需提供 deal()。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;

  const DEALS = {
    undercover: {
      name: '谁是卧底', min: 3, max: 8, minutes: 0, blurb: '卧底拿到的词和别人不一样，但谁都不知道自己是不是卧底。星光发词，之后大家口头描述、投票。',
      talk: '按顺序每人用一句话描述自己的词，几轮后大家口头投票，被投出的人亮明身份。卧底被投出前没被发现就算卧底赢。',
      deal(n, opt) {
        const p = NMC.drawPair(opt && opt.usedWords);
        const k = n >= 7 ? 2 : 1;
        const unders = R.shuffle([...Array(n).keys()]).slice(0, k);
        return {
          secret: s => ({ cards: [{ k: 'word', name: unders.includes(s) ? p.b : p.a, sub: '你的词' }], lines: ['你不知道自己是不是卧底。'] }),
          reveal: ['平民词：' + p.a, '卧底词：{r:' + p.b + '}', '卧底：' + unders.map(s => (s + 1) + '号').join('、')],
          outcomes: [{ id: 'civ', label: '平民胜（卧底全被投出）', win: s => !unders.includes(s) }, { id: 'und', label: '卧底胜', win: s => unders.includes(s) }],
          usedWord: p.a + '|' + p.b, ref: [], order: R.shuffle([...Array(n).keys()]),
          note: n >= 7 ? '本局有2名卧底。' : '本局有1名卧底。',
        };
      },
    },
    samediff: {
      name: '同词还是异词', min: 2, max: 2, minutes: 0, blurb: '两人的词可能一样也可能不一样，轮流描述，看谁先判断对。',
      talk: '轮流用一句话描述自己的词，有把握就喊“同词”或“异词”，每人只能喊一次。喊对你赢，喊错对方赢。每人说完三句还没人喊，就数“三二一”同时喊。',
      deal(n, opt) {
        const p = NMC.drawPair(opt && opt.usedWords);
        const same = R.int(2) === 0;
        const w = same ? [p.a, p.a] : R.shuffle([p.a, p.b]);
        return {
          secret: s => ({ cards: [{ k: 'word', name: w[s], sub: '你的词' }], lines: ['对方的词可能和你一样，也可能不一样。'] }),
          reveal: [same ? '{g:同词}：两人都是“' + p.a + '”' : '{y:异词}：1号“' + w[0] + '”，2号“' + w[1] + '”'],
          outcomes: [{ id: 'p0', label: '1号胜', win: s => s === 0 }, { id: 'p1', label: '2号胜', win: s => s === 1 }, { id: 'tie', label: '平局', win: () => true }],
          usedWord: p.a + '|' + p.b, ref: [], order: R.shuffle([0, 1]),
        };
      },
    },
    spy: {
      name: '地点间谍', min: 3, max: 8, minutes: 8, blurb: '大家都知道地点，只有间谍不知道。互相提问，揪出间谍，或者让间谍猜中地点。',
      talk: '从起始玩家开始，问任意一人一个关于地点的问题，被问的人回答后接着问别人。任何时候都可以喊停投票指控；间谍也可以随时亮身份猜地点。',
      deal(n) {
        const L = NMC.SPY_LOCS, loc = R.pick(L);
        const locs = R.shuffle([loc].concat(R.shuffle(L.filter(x => x !== loc)).slice(0, 19)));
        const spy = R.int(n);
        return {
          secret: s => (s === spy ? { cards: [{ k: 'spy', name: '间谍', sub: '不知道地点' }], lines: ['你要假装知道地点，同时从别人的话里猜出来。'] }
            : { cards: [{ k: 'loc', name: loc, sub: '地点' }], lines: ['你是平民，找出那个不知道地点的人。'] }),
          reveal: ['地点：{y:' + loc + '}', '间谍：{r:' + (spy + 1) + '号}'],
          outcomes: [{ id: 'civ', label: '平民胜（揪出间谍）', win: s => s !== spy }, { id: 'spy', label: '间谍胜（没被揪出或猜中地点）', win: s => s === spy }],
          ref: ['可能的地点：' + locs.join('、')], order: R.shuffle([...Array(n).keys()]),
        };
      },
    },
    spy2: {
      name: '地点间谍·两人版', min: 2, max: 2, minutes: 6, blurb: '可能你是间谍，可能对方是，也可能根本没有间谍。问答后同时说出判断。',
      talk: '两人轮流提问。最后同时说出判断：平民说“对方是间谍”或“没有间谍”，间谍说出猜的地点。',
      deal() {
        const L = NMC.SPY_LOCS, loc = R.pick(L);
        const locs = R.shuffle([loc].concat(R.shuffle(L.filter(x => x !== loc)).slice(0, 19)));
        const c = R.int(3), spy = c === 2 ? null : c;
        return {
          secret: s => (s === spy ? { cards: [{ k: 'spy', name: '间谍', sub: '不知道地点' }], lines: ['从对方的回答里猜出地点。'] }
            : { cards: [{ k: 'loc', name: loc, sub: '地点' }], lines: ['对方可能是间谍，也可能不是。'] }),
          reveal: ['地点：{y:' + loc + '}', spy === null ? '{g:本局没有间谍}' : '间谍：{r:' + (spy + 1) + '号}'],
          outcomes: [{ id: 'p0', label: '1号胜', win: s => s === 0 }, { id: 'p1', label: '2号胜', win: s => s === 1 }, { id: 'tie', label: '平局', win: () => true }],
          ref: ['可能的地点：' + locs.join('、')], order: R.shuffle([0, 1]),
        };
      },
    },
  };
  // 同一款游戏只留一个入口：人数少时自动换成小人数版规则
  function merge(main, small) {
    const M = DEALS[main], Sm = DEALS[small], md = M.deal, big = M.min;
    const talk = M.talk, mins = M.minutes;
    M.min = Sm.min;
    M.variant = n => (n < big ? n + '人：自动使用「' + Sm.name + '」规则' : '');
    M.deal = (n, opt) => { const d = n < big ? Sm.deal(n, opt) : md(n, opt); d.talk = n < big ? Sm.talk : talk; d.minutes = n < big ? Sm.minutes : mins; d.rule = n < big ? Sm.name : M.name; return d; };
  }
  merge('undercover', 'samediff');
  merge('spy', 'spy2');
  NMC.QUICK = DEALS;

  Object.keys(DEALS).forEach(base => {
    const D = DEALS[base];
    const G = { id: 'q_' + base, base, name: D.name + ' · 只发身份', min: D.min, max: D.max, quick: true, desc: D.talk, variant: D.variant };
    G.setup = function (names, opt) {
      const n = names.length;
      const d = D.deal(n, opt);
      const st = { game: G.id, n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, d, sec: [...Array(n).keys()].map(s => d.secret(s)) };
      NMC.pub(st, '身份已发好。' + (d.rule && d.rule !== D.name ? n + '人局，使用「' + d.rule + '」规则。' : '') + (d.note || ''));
      NMC.newPhase(st, 'deal', { label: '查看身份', seconds: 60, endEarly: 'all' });
      return st;
    };
    G.publicInfo = st => (st.phase.key === 'play' ? ['{big:放下手机，开始聊！}', (st.d.talk || D.talk), '由 {y:' + NMC.seatName(st, st.d.order[0]) + '} 先开始。'].concat(st.d.ref) : [ph0(st)]);
    const ph0 = st => st.phase.label;
    G.activeSeats = st => [...Array(st.n).keys()];
    G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: st.phase.key === 'play' && st.d.order[0] === s ? ['先开始'] : [] }));
    G.view = function (st, s) {
      const ph = st.phase;
      const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
      v.cards = st.sec[s].cards;
      v.info = st.sec[s].lines.concat(st.d.ref);
      if (st.over) return v;
      if (ph.key === 'deal') { v.canAct = true; v.hint = '记住你的身份。所有人看完后，手机就可以放下了。'; v.options = [{ id: 'ok', label: '我记住了' }]; }
      else if (ph.key === 'play') { v.earlyLabel = '玩完了，揭晓答案'; v.hint = '{big:放下手机，开始聊！}\n' + (st.d.talk || D.talk) + ' 由 ' + NMC.seatShort(st.d.order[0]) + ' 先开始。玩完后点“玩完了，揭晓答案”。'; }
      else if (ph.key === 'end') {
        v.hint = '谁赢了？由 ' + NMC.seatName(st, 0) + ' 选择，用于记录战绩。';
        v.canAct = s === 0; v.locked = false;
        v.options = s === 0 ? st.d.outcomes.map(o => ({ id: o.id, label: o.label })).concat([{ id: 'skip', label: '不记录胜负' }]) : [];
      }
      return v;
    };
    G.act = function (st, s, ids) {
      const ph = st.phase;
      ph.acts[s] = ids;
      if (ph.key === 'end') finish(st, ids[0]);
      return null;
    };
    G.endPhase = function (st) {
      const ph = st.phase;
      if (st.over) return;
      if (ph.key === 'deal') {
        NMC.pub(st, '{y:手机可以放下了}。' + NMC.seatShort(st.d.order[0]) + ' 先开始。');
        const mins = st.d.minutes !== undefined ? st.d.minutes : D.minutes;
        NMC.newPhase(st, 'play', { kind: 'public', label: mins ? '口头进行 · 限时' + mins + '分钟' : '口头进行中', seconds: mins * 60, endEarly: 'consensus' });
        return;
      }
      if (ph.key === 'play') {
        NMC.pub(st, '{glow:揭晓}：' + st.d.reveal.join('；'));
        NMC.newPhase(st, 'end', { kind: 'public', label: '揭晓答案', seconds: 0, speaker: 0 });
        return;
      }
      if (ph.key === 'end') finish(st, 'skip');
    };
    function finish(st, oid) {
      const o = st.d.outcomes.find(x => x.id === oid);
      const winners = o ? [...Array(st.n).keys()].filter(o.win) : [];
      st.over = true;
      st.result = { winnerLabel: o ? o.label.replace(/（.*/, '') : '本局不计胜负', reason: '只发身份模式，结果由玩家确认', winners, score: [...Array(st.n).keys()].map(s => (winners.includes(s) ? 1 : 0)),
        lines: st.d.reveal.concat(st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.sec[i].cards.map(c => c.name).join('、'))), usedWord: st.d.usedWord };
      NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    }
    NMC.register(G);
  });
})(typeof window !== 'undefined' ? window : globalThis);
