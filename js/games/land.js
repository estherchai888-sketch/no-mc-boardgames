// 星城大亨（2-6人）：原创的环城买地经营游戏，横屏棋盘。掷骰子绕城走，买地、凑齐整个街区后盖楼收租；
// 随时可以和任何人谈交易（地契、现金、免租券打包互换），机会卡里有举报、顺手牵羊、强拆、强制换地这些互坑牌。
// 回合数按人数定，到点身家（现金 + 地价 + 楼）最高的人胜；中途只剩一人没破产也直接结束。
// 地名、卡牌和棋盘都是自己编的：一座叫“星城”的城市，从老街一路买到天际线。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const START_CASH = 1500, PASS_GO = 200, TAX = 100, BAIL = 50;
  const ROUNDS = { 2: 14, 3: 12, 4: 10, 5: 9, 6: 8 };
  const TURN_SEC = 150;
  // 街区：名字、颜色、盖楼价
  const DIST = [
    { name: '老街', col: '#9a6b4a', house: 50 },
    { name: '河畔', col: '#4fb3d9', house: 50 },
    { name: '夜市', col: '#e0679b', house: 100 },
    { name: '大学城', col: '#f0a64b', house: 100 },
    { name: '商业街', col: '#e5483f', house: 150 },
    { name: '天际线', col: '#8c6be8', house: 150 },
  ];
  // 棋盘28格：0 左上角起点，顺时针。t: go 起点 / lot 地 / st 地铁站 / ch 机会 / tax 物业费 / park 公园 / jail 拘留所 / cop 违章
  const SQ = [
    { t: 'go', name: '起点' },
    { t: 'lot', d: 0, name: '糖水铺', p: 60 },
    { t: 'ch', name: '机会' },
    { t: 'lot', d: 0, name: '修车铺', p: 60 },
    { t: 'lot', d: 0, name: '旧书摊', p: 80 },
    { t: 'st', name: '地铁北站', p: 150 },
    { t: 'lot', d: 1, name: '渡口', p: 100 },
    { t: 'lot', d: 1, name: '钓鱼台', p: 100 },
    { t: 'lot', d: 1, name: '柳岸茶馆', p: 120 },
    { t: 'park', name: '公园' },
    { t: 'lot', d: 2, name: '烤串摊', p: 140 },
    { t: 'ch', name: '机会' },
    { t: 'lot', d: 2, name: '奶茶店', p: 140 },
    { t: 'lot', d: 2, name: '娃娃机厅', p: 160 },
    { t: 'jail', name: '拘留所' },
    { t: 'lot', d: 3, name: '自习室', p: 180 },
    { t: 'lot', d: 3, name: '网咖', p: 180 },
    { t: 'tax', name: '物业费' },
    { t: 'lot', d: 3, name: '猫咖', p: 200 },
    { t: 'st', name: '地铁南站', p: 150 },
    { t: 'lot', d: 4, name: '电影院', p: 220 },
    { t: 'ch', name: '机会' },
    { t: 'lot', d: 4, name: '火锅城', p: 220 },
    { t: 'cop', name: '违章停车' },
    { t: 'lot', d: 4, name: '潮牌店', p: 240 },
    { t: 'lot', d: 5, name: '观景塔', p: 260 },
    { t: 'lot', d: 5, name: '游艇会', p: 280 },
    { t: 'lot', d: 5, name: '云顶酒店', p: 320 },
  ];
  const NSQ = SQ.length, JAIL = 14, COP = 23;
  SQ.forEach((q, i) => {
    q.i = i;
    if (q.t === 'lot') { q.r0 = Math.max(10, Math.round(q.p * 0.15 / 5) * 5); q.h = DIST[q.d].house; }
  });
  const LOTS = SQ.filter(q => q.t === 'lot' || q.t === 'st').map(q => q.i);
  const inDist = d => SQ.filter(q => q.t === 'lot' && q.d === d).map(q => q.i);
  const HMUL = [1, 4, 10, 20]; // 盖了 k 栋楼时的租金倍数（0栋时整街区再×2）
  const ST_RENT = [0, 25, 60];
  // 机会卡
  const CARDS = {
    lottery: { name: '刮刮乐中奖', d: '从银行拿 100。' },
    treat: { name: '请全场喝奶茶', d: '给每位还在场的玩家 30。' },
    bday: { name: '今天你生日', d: '每位玩家给你 30 份子钱。' },
    taxi: { name: '打车回起点', d: '直接去起点，领 200。' },
    metro: { name: '坐地铁', d: '前进到最近的地铁站。没人买可以买；有主的话付双倍租金。' },
    cop: { name: '违章停车被抓', d: '直接去拘留所，不经过起点。' },
    repair: { name: '房屋大修', d: '你每有一栋楼，付银行 25。' },
    refund: { name: '退税', d: '从银行拿 60。' },
    lost: { name: '迷路了', d: '后退 3 格，在那一格照常结算。' },
    hot: { name: '打卡网红奶茶店', d: '前进到夜市·奶茶店，经过起点照领 200。' },
    report: { name: '匿名举报', d: '选一位玩家，罚他 100 交给银行。' },
    steal: { name: '顺手牵羊', d: '选一位玩家，从他那拿 50。' },
    demolish: { name: '强拆通知', d: '选别人的一栋楼拆掉，银行按半价赔给楼主。' },
    ticket: { name: '免租券', d: '收好。下次该交租时自动免掉一次。也可以拿去交易。' },
    swap: { name: '强制换地', d: '用你一块没盖楼的地，换别人一块没盖楼的地，对方不能拒绝。' },
    robin: { name: '劫富济贫', d: '现金最多的人付 150 给现金最少的人（可能就是你自己）。' },
  };
  const DECK = ['lottery', 'treat', 'bday', 'taxi', 'metro', 'cop', 'repair', 'refund', 'lost', 'hot', 'report', 'steal', 'demolish', 'ticket', 'swap', 'robin'];

  const G = { id: 'land', name: '星城大亨', min: 2, max: 6, netOnly: true, SQ, DIST, CARDS, LOTS, HMUL, ST_RENT, START_CASH, ROUNDS,
    desc: '横屏玩的环城买地游戏。掷骰子绕星城走，买地、凑齐街区盖楼收租。随时能跟任何人谈交易：地契、现金、免租券打包互换，还能求情借钱。机会卡里有举报、顺手牵羊、强拆、强制换地。回合到点身家最高的人胜。约30分钟。' };
  G.variant = n => n >= 2 && n <= 6 ? n + '人：每人起始 ' + START_CASH + '，共 ' + ROUNDS[n] + ' 轮。' : '';
  const nm = (st, s) => NMC.seatName(st, s);
  const sh = s => NMC.seatShort(s);
  const alive = st => [...Array(st.n).keys()].filter(s => !st.out[s]);
  const lotName = i => (SQ[i].t === 'lot' ? DIST[SQ[i].d].name + '·' : '') + SQ[i].name;
  G.lotName = lotName;

  G.setup = function (names) {
    const n = names.length;
    const st = { game: 'land', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null,
      cash: Array(n).fill(START_CASH), pos: Array(n).fill(0), jail: Array(n).fill(0), out: Array(n).fill(false), tickets: Array(n).fill(0),
      own: Array(NSQ).fill(null), hs: Array(NSQ).fill(0), mort: Array(NSQ).fill(false),
      deck: R.shuffle(DECK), cur: R.int(n), first: 0, round: 1, maxRound: ROUNDS[n] || 10, step: null, after: null, dice: null, card: null, debtTo: null,
      offers: [], offerSeq: 0, ev: null, evn: 0, turnLog: [], lastTurn: [], fx: null, turnNo: 0 };
    st.first = st.cur;
    NMC.pub(st, '欢迎来到星城！每人起始现金 ' + START_CASH + '，共 ' + st.maxRound + ' 轮。' + sh(st.cur) + ' 先走。');
    startTurn(st);
    return st;
  };

  // ---------- 金钱与结算 ----------
  function fxBegin(st) { st.fx = { money: Array(st.n).fill(0), mvs: [], dice: null, card: null, text: null }; }
  function fxEnd(st) {
    const f = st.fx; st.fx = null;
    if (!f) return;
    if (f.mvs.length || f.card || f.text || f.money.some(x => x)) st.ev = Object.assign({ id: ++st.evn }, f);
  }
  function add(st, s, amt) { st.cash[s] += amt; if (st.fx) st.fx.money[s] += amt; }
  // 付钱：to 为 null 是付给银行。当前玩家不够钱进入“还债”步骤；其他人不够时网页自动抵押，再不够就破产。
  function pay(st, from, to, amt, why) {
    if (amt <= 0) return;
    add(st, from, -amt); if (to !== null) add(st, to, amt);
    st.turnLog.push({ k: 'pay', from, to, amt, why });
    if (st.cash[from] >= 0) return;
    if (from === st.cur && !st.over) { st.debtTo = to; if (st.step !== 'debt') { st.after = st.step === 'pick' ? 'end' : (st.step || 'end'); st.step = 'debt'; } return; }
    autoRaise(st, from);
    if (st.cash[from] < 0) bankrupt(st, from, to);
  }
  const houseCount = (st, s) => SQ.reduce((a, q) => a + (st.own[q.i] === s ? st.hs[q.i] : 0), 0);
  const fullDist = (st, s, d) => inDist(d).every(i => st.own[i] === s);
  const distBuilt = (st, d) => inDist(d).some(i => st.hs[i] > 0);
  const tradable = (st, i) => SQ[i].t === 'st' || !distBuilt(st, SQ[i].d);
  G.tradable = tradable;
  function rentOf(st, i) {
    const q = SQ[i], o = st.own[i];
    if (o === null || st.mort[i]) return 0;
    if (q.t === 'st') return ST_RENT[SQ.filter(x => x.t === 'st' && st.own[x.i] === o && !st.mort[x.i]).length];
    const k = st.hs[i];
    return q.r0 * (k ? HMUL[k] : fullDist(st, o, q.d) ? 2 : 1);
  }
  G.rentOf = rentOf;
  // 自动筹钱：先卖楼（半价），再抵押最便宜的地
  function autoRaise(st, s) {
    let guard = 0;
    while (st.cash[s] < 0 && guard++ < 100) {
      const h = SQ.filter(q => st.own[q.i] === s && st.hs[q.i] > 0).sort((a, b) => a.h - b.h)[0];
      if (h) { st.hs[h.i]--; add(st, s, h.h / 2); continue; }
      const m = SQ.filter(q => st.own[q.i] === s && !st.mort[q.i] && (q.t === 'st' || !distBuilt(st, q.d))).sort((a, b) => a.p - b.p)[0];
      if (m) { st.mort[m.i] = true; add(st, s, m.p / 2); NMC.pub(st, sh(s) + ' 抵押了 ' + lotName(m.i) + ' 还债'); continue; }
      break;
    }
  }
  function bankrupt(st, s, to) {
    if (st.out[s]) return;
    // 卖掉所有楼（半价）先抵债
    SQ.forEach(q => { if (st.own[q.i] === s && st.hs[q.i]) { add(st, s, st.hs[q.i] * q.h / 2); st.hs[q.i] = 0; } });
    const left = st.cash[s];
    if (to !== null) {
      add(st, to, left); // 剩下的现金归债主；是负数说明他付不起，债主只拿到他付得起的部分
      SQ.forEach(q => { if (st.own[q.i] === s) st.own[q.i] = to; });
      st.tickets[to] += st.tickets[s];
      NMC.pub(st, '{r:' + nm(st, s) + ' 破产了！}全部地产和现金归 ' + sh(to) + '。');
    } else {
      SQ.forEach(q => { if (st.own[q.i] === s) { st.own[q.i] = null; st.mort[q.i] = false; } });
      NMC.pub(st, '{r:' + nm(st, s) + ' 破产了！}地产收回银行。');
    }
    if (st.fx) st.fx.money[s] -= st.cash[s];
    st.cash[s] = 0; st.tickets[s] = 0; st.out[s] = true; st.jail[s] = 0;
    st.offers = st.offers.filter(o => o.from !== s && o.to !== s);
    if (s === st.first) { let f = s, g = 0; do { f = (f + 1) % st.n; } while (st.out[f] && g++ < 20); st.first = f; }
    st.turnLog.push({ k: 'bust', s, to });
    if (st.fx) st.fx.text = '💥 ' + sh(s) + ' 破产';
    if (alive(st).length <= 1) finish(st, '只剩一位没破产');
    else if (s === st.cur) { st.step = null; nextTurn(st); }
  }

  // ---------- 回合 ----------
  function startTurn(st) {
    st.step = st.jail[st.cur] ? 'jail' : 'roll'; st.after = null; st.swapA = null; st.dice = null; st.card = null; st.debtTo = null;
    st.turnNo++;
    NMC.newPhase(st, 'turn', { label: '第' + st.round + '/' + st.maxRound + '轮 · ' + nm(st, st.cur), seconds: TURN_SEC, endEarly: null });
  }
  function nextTurn(st) {
    if (st.over) return;
    st.lastTurn = st.turnLog; st.turnLog = [];
    let guard = 0;
    do {
      st.cur = (st.cur + 1) % st.n;
      if (st.cur === st.first) {
        st.round++;
        if (st.round > st.maxRound) return finish(st, st.maxRound + ' 轮结束');
        NMC.pub(st, '—— 第 ' + st.round + '/' + st.maxRound + ' 轮 ——' + (st.round === st.maxRound ? '{r: 最后一轮！}' : ''));
      }
    } while (st.out[st.cur] && guard++ < 20);
    startTurn(st);
  }
  function worth(st, s) {
    if (st.out[s]) return 0;
    return st.cash[s] + SQ.reduce((a, q) => a + (st.own[q.i] === s ? (st.mort[q.i] ? q.p / 2 : q.p) + st.hs[q.i] * (q.h || 0) : 0), 0);
  }
  G.worth = worth;
  function finish(st, why) {
    if (st.over) return;
    const W = [...Array(st.n).keys()].map(s => worth(st, s));
    const best = Math.max(...W);
    const w = [...Array(st.n).keys()].filter(s => !st.out[s] && W[s] === best);
    st.over = true; st.step = null; st.offers = [];
    st.result = { winnerLabel: w.map(x => nm(st, x)).join('、') + ' 胜', reason: why + '，身家最高（' + best + '）', winners: w,
      score: W.map(x => Math.round(x / 100)),
      lines: st.names.map((x, i) => (i + 1) + '号 ' + x + '：' + (st.out[i] ? '破产' : '身家 ' + W[i] + '（现金 ' + st.cash[i] + '，地 ' + SQ.filter(q => st.own[q.i] === i).length + ' 块，楼 ' + houseCount(st, i) + ' 栋）')) };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
  }

  function moveTo(st, s, to, passGo) {
    const from = st.pos[s];
    if (passGo && to < from) { add(st, s, PASS_GO); NMC.pub(st, sh(s) + ' 经过起点，领 ' + PASS_GO); }
    st.pos[s] = to;
    if (st.fx) st.fx.mvs.push({ s, from, to, fw: !!passGo, back: !passGo && to !== JAIL });
  }
  function land(st, s, mult) {
    const i = st.pos[s], q = SQ[i];
    if (q.t === 'lot' || q.t === 'st') {
      const o = st.own[i];
      if (o === null) { st.step = 'buy'; return; }
      if (o !== s && !st.mort[i]) {
        const rent = rentOf(st, i) * (mult || 1);
        if (st.tickets[s] > 0) { st.tickets[s]--; NMC.pub(st, sh(s) + ' 走到 ' + sh(o) + ' 的' + lotName(i) + '，{g:用免租券免掉了 ' + rent + ' 租金}'); st.turnLog.push({ k: 'ticket', from: s, to: o, amt: rent }); if (st.fx) st.fx.text = '🎟️ 免租券！'; }
        else { NMC.pub(st, sh(s) + ' 走到 ' + sh(o) + ' 的' + lotName(i) + '，交租 {r:' + rent + '}'); st.step = 'end'; pay(st, s, o, rent, 'rent'); if (st.fx && rent >= 150) st.fx.text = '💸 交租 ' + rent; return; }
      } else if (o !== s) NMC.pub(st, sh(s) + ' 走到 ' + lotName(i) + '（已抵押，不收租）');
      st.step = 'end'; return;
    }
    if (q.t === 'tax') { NMC.pub(st, sh(s) + ' 交物业费 ' + TAX); st.step = 'end'; pay(st, s, null, TAX, 'tax'); return; }
    if (q.t === 'cop') { goJail(st, s); return; }
    if (q.t === 'ch') return drawCard(st, s);
    st.step = 'end';
  }
  function goJail(st, s) {
    moveTo(st, s, JAIL, false);
    st.jail[s] = 1;
    NMC.pub(st, '{r:' + sh(s) + ' 违章停车，被带去拘留所}');
    if (st.fx) st.fx.text = '🚓 去拘留所';
    st.step = 'end';
  }
  function drawCard(st, s) {
    if (!st.deck.length) st.deck = R.shuffle(DECK.filter(k => k !== 'ticket' || true));
    const k = st.deck.pop();
    st.card = k;
    if (st.fx) st.fx.card = k;
    NMC.pub(st, sh(s) + ' 抽到机会卡【' + CARDS[k].name + '】');
    st.step = 'end';
    const others = alive(st).filter(t => t !== s);
    if (k === 'lottery') add(st, s, 100);
    else if (k === 'refund') add(st, s, 60);
    else if (k === 'treat') others.forEach(t => pay(st, s, t, 30, 'card'));
    else if (k === 'bday') others.forEach(t => { if (!st.out[t]) pay(st, t, s, 30, 'card'); });
    else if (k === 'taxi') moveTo(st, s, 0, true);
    else if (k === 'metro') { let j = st.pos[s], g = 0; do { j = (j + 1) % NSQ; } while (SQ[j].t !== 'st' && g++ < NSQ); moveTo(st, s, j, true); land(st, s, 2); }
    else if (k === 'cop') goJail(st, s);
    else if (k === 'repair') pay(st, s, null, 25 * houseCount(st, s), 'card');
    else if (k === 'lost') { moveTo(st, s, (st.pos[s] + NSQ - 3) % NSQ, false); land(st, s); }
    else if (k === 'hot') { moveTo(st, s, 12, true); land(st, s); }
    else if (k === 'ticket') { st.tickets[s]++; }
    else if (k === 'robin') {
      const live = alive(st); const mx = Math.max(...live.map(t => st.cash[t])), mn = Math.min(...live.map(t => st.cash[t]));
      const rich = live.find(t => st.cash[t] === mx), poor = live.find(t => st.cash[t] === mn);
      if (rich !== poor) { NMC.pub(st, sh(rich) + ' 付 150 给 ' + sh(poor)); pay(st, rich, poor, 150, 'card'); }
    }
    else if (k === 'report' || k === 'steal') { if (others.length) st.step = 'pick'; }
    else if (k === 'demolish') { if (SQ.some(q => st.own[q.i] !== null && st.own[q.i] !== s && st.hs[q.i] > 0)) st.step = 'pick'; else NMC.pub(st, '没有别人的楼可拆。'); }
    else if (k === 'swap') { if (swapMine(st, s).length && swapTheirs(st, s).length) st.step = 'pick'; else NMC.pub(st, '没有能换的地。'); }
  }
  const swapMine = (st, s) => LOTS.filter(i => st.own[i] === s && tradable(st, i));
  const swapTheirs = (st, s) => LOTS.filter(i => st.own[i] !== null && st.own[i] !== s && !st.out[st.own[i]] && tradable(st, i));

  // ---------- 视图 ----------
  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : []);
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: nm(st, s), alive: !st.out[s], tags: [st.out[s] ? '破产' : '¥' + st.cash[s]] }));
  function canBuild(st, s, i) { const q = SQ[i]; return q.t === 'lot' && st.own[i] === s && fullDist(st, s, q.d) && inDist(q.d).every(j => !st.mort[j]) && st.hs[i] < 3 && st.cash[s] >= q.h; }
  function manageOpts(st, s) {
    const o = [];
    SQ.forEach(q => {
      const i = q.i; if (st.own[i] !== s) return;
      if (canBuild(st, s, i)) o.push({ id: 'build|' + i, label: '盖楼：' + lotName(i) + '（' + q.h + '）' });
      if (st.hs[i] > 0) o.push({ id: 'sell|' + i, label: '卖楼：' + lotName(i) + '（+' + q.h / 2 + '）' });
      if (!st.mort[i] && (q.t === 'st' || !distBuilt(st, q.d))) o.push({ id: 'mort|' + i, label: '抵押：' + lotName(i) + '（+' + q.p / 2 + '）' });
      if (st.mort[i] && st.cash[s] >= Math.ceil(q.p * 0.55)) o.push({ id: 'redeem|' + i, label: '赎回：' + lotName(i) + '（' + Math.ceil(q.p * 0.55) + '）' });
    });
    return o;
  }
  G.view = function (st, s) {
    const ph = st.phase, my = !st.over && ph.key === 'turn' && s === st.cur;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: !st.over && !st.out[s], myTurn: my, locked: false, selected: null, hint: '', compact: true, free: true };
    v.lx = { me: s, n: st.n, cur: st.cur, step: st.over ? null : st.step, round: st.round, maxRound: st.maxRound, dice: st.dice, card: st.card,
      cash: st.cash.slice(), pos: st.pos.slice(), jail: st.jail.slice(), out: st.out.slice(), tickets: st.tickets.slice(),
      own: st.own.slice(), hs: st.hs.slice(), mort: st.mort.slice(), worth: [...Array(st.n).keys()].map(t => worth(st, t)),
      offers: st.offers.filter(o => o.from === s || o.to === s).map(o => JSON.parse(JSON.stringify(o))), ev: st.ev, over: st.over, debtTo: st.debtTo };
    if (st.over) return v;
    v.table = [...Array(st.n).keys()].map(t => ({ player: t, cur: st.cur === t, label: st.out[t] ? '破产' : '¥' + st.cash[t] + ' · ' + SQ.filter(q => st.own[q.i] === t).length + '块地' }));
    if (!my) { v.hint = st.out[s] ? '你已破产，可以看着大家继续玩。' : '等待 ' + nm(st, st.cur) + '。随时可以发起交易。'; return v; }
    const step = st.step, q = SQ[st.pos[s]];
    if (step === 'jail') {
      v.hint = '你在拘留所。交 ' + BAIL + ' 保释后照常掷骰，或者蹲一回合（这回合不走）。';
      v.options = [{ id: 'bail', label: '交 ' + BAIL + ' 保释并掷骰', disabled: st.cash[s] < BAIL }, { id: 'wait', label: '蹲一回合' }];
    } else if (step === 'roll') {
      v.hint = '掷骰子前后都可以盖楼、抵押或谈交易。';
      v.options = [{ id: 'roll', label: '🎲 掷骰子' }].concat(manageOpts(st, s));
    } else if (step === 'buy') {
      v.hint = '这块地没人买。';
      v.options = [{ id: 'buy', label: '买下 ' + lotName(q.i) + '（' + q.p + '）', disabled: st.cash[s] < q.p }, { id: 'skip', label: '不买' }].concat(manageOpts(st, s).filter(o => !o.id.startsWith('build')));
    } else if (step === 'pick') {
      const k = st.card, others = alive(st).filter(t => t !== s);
      if (k === 'report' || k === 'steal') { v.hint = CARDS[k].d; v.options = others.map(t => ({ id: 't|' + t, label: nm(st, t) + '（¥' + st.cash[t] + '）' })); }
      else if (k === 'demolish') { v.hint = CARDS[k].d; v.options = SQ.filter(x => st.own[x.i] !== null && st.own[x.i] !== s && st.hs[x.i] > 0).map(x => ({ id: 'h|' + x.i, label: lotName(x.i) + '（' + sh(st.own[x.i]) + '，' + st.hs[x.i] + '栋）' })); }
      else if (k === 'swap' && st.swapA === null) { v.hint = '强制换地：先选你拿出去的一块地。'; v.options = swapMine(st, s).map(i => ({ id: 'm|' + i, label: '我的 ' + lotName(i) })); }
      else if (k === 'swap') { v.hint = '再选你要换走的别人的一块地（拿出：' + lotName(st.swapA) + '）。'; v.options = swapTheirs(st, s).map(i => ({ id: 'o|' + i, label: sh(st.own[i]) + '的 ' + lotName(i) })).concat([{ id: 'back', label: '↩ 重选我的地' }]); }
    } else if (step === 'debt') {
      v.hint = '{r:现金不够（' + st.cash[s] + '）}：卖楼、抵押地或者找人交易，把现金凑回 0 以上；实在不行只能宣布破产。';
      v.options = manageOpts(st, s).filter(o => /^(sell|mort)/.test(o.id)).concat([{ id: 'bankrupt', label: '宣布破产' }]);
    } else if (step === 'end') {
      v.hint = '可以盖楼、抵押、谈交易，好了就结束回合。';
      v.options = [{ id: 'end', label: '✅ 结束回合' }].concat(manageOpts(st, s));
    }
    return v;
  };

  // ---------- 操作 ----------
  G.act = function (st, s, ids) {
    fxBegin(st);
    let err;
    try { err = act0(st, s, ids); } finally { fxEnd(st); }
    return err;
  };
  function act0(st, s, ids) {
    if (st.over) return '对局已结束';
    if (st.out[s]) return '你已经破产了';
    const a = String(ids[0] || '').split('|');
    const id = a[0];
    if (id === 'offer' || id === 'acc' || id === 'dec' || id === 'cancel') return tradeAct(st, s, a, ids.length);
    if (ids.length > 1) return '一次只能做一件事';
    if (st.phase.key !== 'turn' || s !== st.cur) return '还没轮到你';
    const step = st.step;
    if (id === 'build' || id === 'sell' || id === 'mort' || id === 'redeem') {
      if (step === 'pick' || step === 'jail') return '先处理完这一步';
      const i = +a[1], q = SQ[i];
      if (!Number.isInteger(i) || !q || st.own[i] !== s) return '这不是你的地';
      if (id === 'build') {
        if (step === 'debt' || step === 'buy') return '现在不能盖楼';
        if (!canBuild(st, s, i)) return q.t !== 'lot' ? '地铁站不能盖楼' : !fullDist(st, s, q.d) ? '要先凑齐整个' + DIST[q.d].name + '街区' : st.hs[i] >= 3 ? '最多3栋' : st.cash[s] < q.h ? '钱不够' : '街区里有抵押的地，先赎回';
        st.hs[i]++; add(st, s, -q.h); NMC.pub(st, sh(s) + ' 在' + lotName(i) + '盖了第 ' + st.hs[i] + ' 栋楼'); if (st.fx) st.fx.text = '🏗️ ' + lotName(i) + ' 盖楼';
      } else if (id === 'sell') {
        if (!st.hs[i]) return '这里没有楼';
        st.hs[i]--; add(st, s, q.h / 2); NMC.pub(st, sh(s) + ' 卖掉了' + lotName(i) + '的一栋楼');
      } else if (id === 'mort') {
        if (st.mort[i]) return '已经抵押了';
        if (q.t === 'lot' && distBuilt(st, q.d)) return '街区里还有楼，先卖楼';
        st.mort[i] = true; add(st, s, q.p / 2); NMC.pub(st, sh(s) + ' 抵押了' + lotName(i));
      } else {
        if (!st.mort[i]) return '没有抵押';
        const c = Math.ceil(q.p * 0.55); if (st.cash[s] < c) return '钱不够';
        st.mort[i] = false; add(st, s, -c); NMC.pub(st, sh(s) + ' 赎回了' + lotName(i));
      }
      afterMoney(st);
      return null;
    }
    if (step === 'jail') {
      if (id === 'wait') { st.jail[s] = 0; NMC.pub(st, sh(s) + ' 在拘留所蹲了一回合'); return endTurn(st); }
      if (id !== 'bail') return '无效操作';
      if (st.cash[s] < BAIL) return '钱不够保释';
      add(st, s, -BAIL); st.jail[s] = 0; NMC.pub(st, sh(s) + ' 交了 ' + BAIL + ' 保释');
      return roll(st, s, a[1]);
    }
    if (step === 'roll') { if (id !== 'roll') return '先掷骰子'; return roll(st, s, a[1]); }
    if (step === 'buy') {
      const q = SQ[st.pos[s]];
      if (id === 'skip') { NMC.pub(st, sh(s) + ' 没买' + lotName(q.i)); st.step = 'end'; return null; }
      if (id !== 'buy') return '无效操作';
      if (st.own[q.i] !== null) { st.step = 'end'; return '这块地已经有主了'; }
      if (st.cash[s] < q.p) return '钱不够';
      add(st, s, -q.p); st.own[q.i] = s; st.step = 'end';
      NMC.pub(st, sh(s) + ' 买下了 ' + lotName(q.i) + (q.t === 'lot' && fullDist(st, s, q.d) ? '，{y:凑齐了' + DIST[q.d].name + '！}' : ''));
      st.turnLog.push({ k: 'buy', s, i: q.i });
      if (st.fx) st.fx.text = q.t === 'lot' && fullDist(st, s, q.d) ? '🏙️ 凑齐' + DIST[q.d].name + '！租金翻倍' : '🏠 买下' + q.name;
      return null;
    }
    if (step === 'pick') return pickAct(st, s, ids);
    if (step === 'debt') {
      if (id !== 'bankrupt') return '先把现金凑回 0 以上';
      bankrupt(st, s, st.debtTo);
      return null;
    }
    if (step === 'end') { if (id !== 'end') return '无效操作'; return endTurn(st); }
    return '无效操作';
  }
  function afterMoney(st) {
    if (st.step === 'debt' && st.cash[st.cur] >= 0) { st.step = st.after || 'end'; st.after = null; st.debtTo = null; }
  }
  function endTurn(st) {
    if (st.cash[st.cur] < 0) return '现金是负数，先还债';
    nextTurn(st);
    return null;
  }
  // 甩手机的力度和方向（6个数：起点左右、方向、力度、三个旋转），只影响3D骰子怎么滚；点数永远由房主的随机数决定
  function throwOf(str) {
    const raw = String(str || '').split(',').map(Number);
    const rnd = () => (R.int(2001) - 1000) / 1000;
    const out = [0, 1, 2, 3, 4, 5].map(k => { const x = raw[k]; return Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : rnd(); });
    out[2] = Number.isFinite(raw[2]) ? Math.max(0.3, Math.min(1, raw[2])) : 0.55 + R.int(400) / 1000;
    return out.map(x => Math.round(x * 1000) / 1000);
  }
  G.throwOf = throwOf;
  function roll(st, s, thr) {
    const d = [1 + R.int(6), 1 + R.int(6)];
    if (st.fx) st.fx.thr = throwOf(thr);
    st.dice = d;
    NMC.pub(st, sh(s) + ' 掷出 ' + d[0] + '+' + d[1] + '=' + (d[0] + d[1]));
    const to = (st.pos[s] + d[0] + d[1]) % NSQ;
    moveTo(st, s, to, true);
    if (st.fx) st.fx.dice = d;
    land(st, s);
    return null;
  }
  function pickAct(st, s, ids) {
    const k = st.card;
    if (k === 'report' || k === 'steal') {
      const a = String(ids[0]).split('|'), t = +a[1];
      if (a[0] !== 't' || !Number.isInteger(t) || t === s || t < 0 || t >= st.n || st.out[t]) return '选一位别的玩家';
      st.step = 'end';
      if (k === 'report') { NMC.pub(st, '{r:' + sh(s) + ' 举报了 ' + sh(t) + '}，罚款 100'); st.turnLog.push({ k: 'report', s, t }); pay(st, t, null, 100, 'card'); }
      else { NMC.pub(st, '{r:' + sh(s) + ' 顺走了 ' + sh(t) + ' 的 50}'); st.turnLog.push({ k: 'steal', s, t }); pay(st, t, s, 50, 'card'); }
      return null;
    }
    if (k === 'demolish') {
      const a = String(ids[0]).split('|'), i = +a[1];
      if (a[0] !== 'h' || !SQ[i] || st.own[i] === null || st.own[i] === s || !st.hs[i]) return '选别人的一栋楼';
      const o = st.own[i]; st.hs[i]--; add(st, o, SQ[i].h / 2); st.step = 'end';
      NMC.pub(st, '{r:' + sh(s) + ' 强拆了 ' + sh(o) + ' 在' + lotName(i) + '的一栋楼}');
      st.turnLog.push({ k: 'demolish', s, t: o, i });
      return null;
    }
    if (k === 'swap') {
      const a = String(ids[0]).split('|');
      if (st.swapA === null) { const i = +a[1]; if (a[0] !== 'm' || !swapMine(st, s).includes(i)) return '先选你自己的一块没盖楼的地'; st.swapA = i; return null; }
      if (a[0] === 'back') { st.swapA = null; return null; }
      const i = st.swapA, j = +a[1];
      if (a[0] !== 'o' || !swapMine(st, s).includes(i) || !swapTheirs(st, s).includes(j)) return '这两块地不能换';
      const t = st.own[j];
      st.own[i] = t; st.own[j] = s; st.step = 'end';
      NMC.pub(st, '{r:' + sh(s) + ' 强行用' + lotName(i) + '换走了 ' + sh(t) + ' 的' + lotName(j) + '}');
      st.turnLog.push({ k: 'swap', s, t, i, j });
      dropBadOffers(st);
      return null;
    }
    return '无效操作';
  }

  // ---------- 交易：任何时候、任何两人之间 ----------
  // offer|对方|我给的地(逗号)|我给的现金|我给的免租券|我要的地|我要的现金|我要的免租券
  const parseLots = x => (x ? String(x).split(',').filter(Boolean).map(Number) : []);
  function validOffer(st, o) {
    if (st.out[o.from] || st.out[o.to]) return '有人已经破产';
    for (const i of o.gl) if (st.own[i] !== o.from || !tradable(st, i)) return lotName(i) + ' 现在不能交易';
    for (const i of o.wl) if (st.own[i] !== o.to || !tradable(st, i)) return lotName(i) + ' 现在不能交易';
    if (st.cash[o.from] < o.gc) return sh(o.from) + ' 现金不够';
    if (st.cash[o.to] < o.wc) return sh(o.to) + ' 现金不够';
    if (st.tickets[o.from] < o.gt || st.tickets[o.to] < o.wt) return '免租券不够';
    return null;
  }
  G.validOffer = validOffer; G.BAIL = BAIL;
  function dropBadOffers(st) { st.offers = st.offers.filter(o => !validOffer(st, o)); }
  function tradeAct(st, s, a, nids) {
    if (nids !== 1) return '无效操作';
    if (a[0] === 'offer') {
      const to = +a[1];
      if (!Number.isInteger(to) || to < 0 || to >= st.n || to === s) return '选一个交易对象';
      const num = x => { const v = Number(x || 0); return Number.isInteger(v) && v >= 0 && v <= 99999 ? v : NaN; };
      const o = { from: s, to, gl: parseLots(a[2]), gc: num(a[3]), gt: num(a[4]), wl: parseLots(a[5]), wc: num(a[6]), wt: num(a[7]) };
      if ([o.gc, o.gt, o.wc, o.wt].some(x => Number.isNaN(x))) return '数字不对';
      if ([...o.gl, ...o.wl].some(i => !Number.isInteger(i) || !LOTS.includes(i))) return '地契不对';
      if (new Set(o.gl).size !== o.gl.length || new Set(o.wl).size !== o.wl.length) return '地契重复了';
      if (!o.gl.length && !o.wl.length && !o.gc && !o.wc && !o.gt && !o.wt) return '交易是空的';
      if (o.gc && o.wc) { const d = o.gc - o.wc; if (d > 0) { o.gc = d; o.wc = 0; } else { o.wc = -d; o.gc = 0; } }
      const e = validOffer(st, o); if (e) return e;
      st.offers = st.offers.filter(x => !(x.from === s && x.to === to));
      if (st.offers.filter(x => x.from === s).length >= 4) return '你同时发出的交易太多了，先撤回一些';
      o.id = ++st.offerSeq; o.round = st.round;
      st.offers.push(o);
      NMC.pub(st, sh(s) + ' 向 ' + sh(to) + ' 提出了一笔交易');
      return null;
    }
    const oid = +a[1], o = st.offers.find(x => x.id === oid);
    if (!o) return '这笔交易已经没了';
    if (a[0] === 'cancel') { if (o.from !== s) return '不是你发出的'; st.offers = st.offers.filter(x => x !== o); return null; }
    if (o.to !== s) return '不是发给你的';
    if (a[0] === 'dec') { st.offers = st.offers.filter(x => x !== o); NMC.pub(st, sh(s) + ' 拒绝了 ' + sh(o.from) + ' 的交易'); st.turnLog.push({ k: 'decline', s, t: o.from }); return null; }
    const e = validOffer(st, o);
    if (e) { st.offers = st.offers.filter(x => x !== o); return e + '，交易作废'; }
    o.gl.forEach(i => { st.own[i] = o.to; }); o.wl.forEach(i => { st.own[i] = o.from; });
    if (o.gc) { add(st, o.from, -o.gc); add(st, o.to, o.gc); }
    if (o.wc) { add(st, o.to, -o.wc); add(st, o.from, o.wc); }
    st.tickets[o.from] += o.wt - o.gt; st.tickets[o.to] += o.gt - o.wt;
    st.offers = st.offers.filter(x => x !== o);
    const desc = (l, c, t) => [].concat(l.map(lotName), c ? ['¥' + c] : [], t ? ['免租券×' + t] : []).join('、') || '什么都不给';
    NMC.pub(st, '{y:🤝 成交}：' + sh(o.from) + ' 给 ' + desc(o.gl, o.gc, o.gt) + '，换 ' + sh(o.to) + ' 的 ' + desc(o.wl, o.wc, o.wt));
    st.turnLog.push({ k: 'trade', from: o.from, to: o.to });
    if (st.fx) st.fx.text = '🤝 ' + sh(o.from) + ' 和 ' + sh(o.to) + ' 成交';
    dropBadOffers(st);
    afterMoney(st);
    return null;
  }

  // ---------- 超时 ----------
  G.endPhase = function (st) {
    if (st.over || st.phase.key !== 'turn') return;
    const pid = st.phaseId, s = st.cur;
    NMC.pub(st, sh(s) + ' 超时，星光替他走完这回合');
    fxBegin(st);
    try {
      for (let k = 0; k < 40 && st.phaseId === pid && !st.over; k++) {
        const step = st.step;
        if (step === 'jail') act0(st, s, ['wait']);
        else if (step === 'roll') act0(st, s, ['roll']);
        else if (step === 'buy') act0(st, s, ['skip']);
        else if (step === 'pick') { const v = G.view(st, s); const ok = v.options.filter(o => o.id !== 'back'); const e = ok.length ? act0(st, s, [R.pick(ok).id]) : '没得选'; if (e) st.step = 'end'; }
        else if (step === 'debt') { autoRaise(st, s); if (st.cash[s] < 0) bankrupt(st, s, st.debtTo); else afterMoney(st); }
        else { if (st.cash[s] < 0) { st.step = 'debt'; continue; } nextTurn(st); }
      }
    } finally { fxEnd(st); }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
