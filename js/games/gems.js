// 宝石商会（2-4人）：机制参考《璀璨宝石》。拿宝石、买发展卡，卡会永久给你一颗某色宝石的折扣，凑够折扣还能吸引贵客。先到15分后打完这一圈，分最高的人胜。
// 卡牌由程序按规则随机生成（不照搬原版卡面）。人数自适应：每色宝石 2人4颗、3人5颗、4人7颗；贵客 人数+1 位。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const COL = ['w', 'u', 'g', 'r', 'k'];
  const CN = { w: '白', u: '蓝', g: '绿', r: '红', k: '黑', y: '金' };
  const EM = { w: '⚪', u: '🔵', g: '🟢', r: '🔴', k: '⚫', y: '🟡' };
  // 界面叫法：钱是有名字的纸钞，卡是明码标价的宝石，贵客是 VIP 卡
  const BILL = { w: '白钞', u: '蓝钞', g: '绿钞', r: '红钞', k: '黑钞', y: '金钞' };
  const GEMN = { w: '钻石', u: '蓝宝石', g: '祖母绿', r: '红宝石', k: '黑曜石' };
  const TOK = { 2: 4, 3: 5, 4: 7 };
  const GOAL = 15;
  const G = { id: 'gems', name: '宝石商会', min: 2, max: 4, desc: '拿钞票、买宝石。每收藏一颗宝石，以后买东西就少付一张同色钞票，越买越便宜；收藏凑齐了还有 VIP 贵宾到访。先到15分的那一圈打完，分最高的人胜。约25分钟。', CN, EM, BILL, GEMN };

  function genCards() {
    const out = [];
    const make = (lv, bonus, cost, pts) => out.push({ id: out.length, lv, b: bonus, cost, p: pts });
    const spread = (sum, parts, exclude) => { // 把 sum 随机分到 parts 种颜色（不含 exclude）
      const cs = R.shuffle(COL.filter(c => c !== exclude)).slice(0, parts);
      const cost = {}; cs.forEach(c => { cost[c] = 1; }); let left = sum - parts;
      while (left > 0) { const c = R.pick(cs); if (cost[c] < 7) { cost[c]++; left--; } }
      return cost;
    };
    COL.forEach(b => {
      for (let i = 0; i < 8; i++) { const sum = [3, 3, 4, 4, 4, 5, 5, 4][i]; make(1, b, spread(sum, Math.min(sum, [3, 2, 4, 2, 3, 3, 4, 1][i]), b), i === 7 ? 1 : 0); }
      for (let i = 0; i < 6; i++) { const pts = [1, 1, 2, 2, 2, 3][i]; make(2, b, spread([6, 7, 6, 7, 8, 6][i], [3, 2, 2, 3, 2, 1][i], i % 2 ? null : b), pts); }
      for (let i = 0; i < 4; i++) { const pts = [3, 4, 4, 5][i]; make(3, b, spread([12, 7, 12, 10][i], [4, 1, 3, 2][i], null), pts); }
    });
    return out;
  }
  function genNobles(k) {
    const out = [];
    for (let i = 0; i < k; i++) {
      const two = R.int(2) === 0, cs = R.shuffle(COL).slice(0, two ? 2 : 3), need = {};
      cs.forEach(c => { need[c] = two ? 4 : 3; });
      out.push({ id: i, need, p: 3 });
    }
    return out;
  }
  G.setup = function (names) {
    const n = names.length;
    const cards = R.shuffle(genCards());
    const st = { game: 'gems', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null,
      bank: Object.assign(Object.fromEntries(COL.map(c => [c, TOK[n]])), { y: 5 }),
      decks: [1, 2, 3].map(lv => cards.filter(c => c.lv === lv)), market: [[], [], []], nobles: genNobles(n + 1),
      tok: [...Array(n).keys()].map(() => ({ w: 0, u: 0, g: 0, r: 0, k: 0, y: 0 })), bon: [...Array(n).keys()].map(() => ({ w: 0, u: 0, g: 0, r: 0, k: 0 })),
      pts: Array(n).fill(0), owned: Array(n).fill(0), res: [...Array(n).keys()].map(() => []), cur: 0, step: null, last: false, ev: null, evn: 0, round: 0, order: [], oi: 0, scep: null };
    [0, 1, 2].forEach(l => { for (let i = 0; i < 4; i++) st.market[l].push(st.decks[l].pop()); });
    NMC.pub(st, '银行每种钞票 ' + TOK[n] + ' 张，万能金钞 5 张，VIP 贵宾 ' + (n + 1) + ' 位。第1圈顺序随机，之后每圈由分最少的人拿{y:顺位权杖}，安排这一圈的行动顺序。');
    startRound(st);
    return st;
  }
  // 最近一次行动，给界面播动画：{ id, s, kind:'take'|'buy'|'res'|'noble'|'drop', g:{颜色:数量}, card, noble, from:'m'|'r'|'d', at:[级,位] }
  function ev(st, o) { st.ev = Object.assign({ id: ++st.evn }, o); }
  // 顺位权杖：每圈开始，分最少的人安排这一圈所有人的行动顺序。
  // 同分看收藏的宝石最少；还一样，就给上一圈行动最晚的人。第一圈没人拿权杖，顺序随机。
  function scepHolder(st) {
    const all = [...Array(st.n).keys()];
    let best = all;
    const m1 = Math.min(...best.map(t => st.pts[t])); best = best.filter(t => st.pts[t] === m1);
    const m2 = Math.min(...best.map(t => st.owned[t])); best = best.filter(t => st.owned[t] === m2);
    if (best.length === 1) return best[0];
    return best.slice().sort((a, b) => st.order.indexOf(b) - st.order.indexOf(a))[0];
  }
  function startRound(st) {
    if (st.last) return finish(st);
    st.round++; st.step = null;
    if (st.round === 1) { st.scep = null; NMC.pub(st, '—— 第1圈 —— 顺序随机，第2圈起由分最少的人拿顺位权杖'); setOrder(st, R.shuffle([...Array(st.n).keys()])); return null; }
    const h = scepHolder(st);
    st.scep = h; st.cur = h; st.order = []; st.oi = 0;
    NMC.pub(st, '—— 第' + st.round + '圈 —— ' + NMC.seatShort(h) + ' 分最少，拿到{y:顺位权杖}');
    NMC.newPhase(st, 'scep', { label: '顺位权杖：' + NMC.seatName(st, h) + ' 排顺序', seconds: 120, hideTimer: true, endEarly: 'all', lapSeats: [h] });
    return null;
  }
  function setOrder(st, order) {
    st.order = order; st.oi = 0; st.cur = order[0];
    NMC.pub(st, '第' + st.round + '圈顺序：' + order.map(t => NMC.seatShort(t)).join(' → '));
    startTurn(st);
  }
  function startTurn(st) { st.step = null; NMC.newPhase(st, 'turn', { label: '轮到 ' + NMC.seatName(st, st.cur), seconds: 300, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] }); }
  const total = t => Object.values(t).reduce((a, b) => a + b, 0);
  const costStr = c => COL.filter(x => c[x]).map(x => EM[x] + c[x]).join('');
  const need = (st, s, card) => { let gold = 0; const pay = {}; COL.forEach(c => { const n = Math.max(0, (card.cost[c] || 0) - st.bon[s][c]); const use = Math.min(n, st.tok[s][c]); pay[c] = use; gold += n - use; }); pay.y = gold; return pay; };
  const canBuy = (st, s, card) => need(st, s, card).y <= st.tok[s].y;
  const cardView = (c, extra) => Object.assign({ k: 'gem' + c.b, big: c.p ? String(c.p) : '', name: costStr(c.cost), info: { k: 'gem' + c.b, big: c.p ? String(c.p) : '', name: CN[c.b] + '宝石卡', d: '价格：' + COL.filter(x => c.cost[x]).map(x => CN[x] + c.cost[x]).join('、') + '。买下后永久给你 1 颗' + CN[c.b] + '宝石折扣' + (c.p ? '，并得 ' + c.p + ' 分' : '') + '。' } }, extra || {});
  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : st.phase.key === 'scep' ? [st.scep] : []);
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [st.pts[s] + '分'] }));

  G.view = function (st, s) {
    const ph = st.phase, step = st.step, my = s === st.cur && ph.key === 'turn' && !st.over;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: false, selected: null, hint: '', compact: true, pgrid: true };
    v.table = [{ label: '贵客', cards: st.nobles.map(nb => ({ k: 'noble', big: '3', name: COL.filter(c => nb.need[c]).map(c => EM[c] + nb.need[c]).join(''), info: { k: 'noble', big: '3', name: '贵客', d: '你买的卡里，' + COL.filter(c => nb.need[c]).map(c => CN[c] + '卡' + nb.need[c] + '张').join('、') + '时，他会自动来访，加3分。' } })) }]
      .concat([2, 1, 0].map(l => ({ label: ['Ⅰ', 'Ⅱ', 'Ⅲ'][l] + '级 余' + st.decks[l].length, cards: st.market[l].map(c => cardView(c)) })))
      .concat([{ label: '宝石库', cards: COL.concat(['y']).map(c => ({ k: 'tok' + c, big: String(st.bank[c]), name: CN[c] })) }])
      .concat([...Array(st.n).keys()].map(t => ({ player: t, cur: st.cur === t && ph.key === 'turn', label: '{y:' + st.pts[t] + '分} 卡' + (COL.filter(c => st.bon[t][c]).map(c => EM[c] + st.bon[t][c]).join('') || '0') + ' 币' + (COL.concat(['y']).filter(c => st.tok[t][c]).map(c => EM[c] + st.tok[t][c]).join('') || '0') + (st.res[t].length ? ' 留' + st.res[t].length : '') })));
    // 可点的市场卡：表格第1+级行
    const rowOf = l => 1 + (2 - l);
    if (st.res[s] && st.res[s].length) v.cards = st.res[s].map(c => Object.assign(cardView(c), { open: true }));
    const pub = c => ({ id: c.id, lv: c.lv, b: c.b, cost: c.cost, p: c.p });
    v.lx = { me: s, n: st.n, cur: st.cur, round: st.round, scep: st.scep, order: st.order.slice(), oi: st.oi, step: my ? step : null, last: st.last, goal: GOAL, phase: st.over ? 'over' : ph.key,
      bank: Object.assign({}, st.bank), decks: st.decks.map(d => d.length), market: st.market.map(r => r.map(pub)), nobles: st.nobles.map(nb => ({ id: nb.id, need: nb.need, p: nb.p })),
      seats: [...Array(st.n).keys()].map(t => ({ tok: Object.assign({}, st.tok[t]), bon: Object.assign({}, st.bon[t]), pts: st.pts[t], owned: st.owned[t], res: st.res[t].length })),
      myRes: (st.res[s] || []).map(pub), ev: st.ev, over: st.over };
    if (st.over) return v;
    if (ph.key === 'scep') {
      if (s !== st.scep) { v.hint = '等 ' + NMC.seatName(st, st.scep) + ' 用顺位权杖安排这一圈的顺序。'; return v; }
      v.canAct = true; v.pick = st.n;
      v.hint = '你分最少，拿到顺位权杖：按顺序点所有玩家，排出这一圈谁先谁后。';
      v.options = [...Array(st.n).keys()].map(t => ({ id: 'o' + t, label: NMC.seatName(st, t) + '（' + st.pts[t] + '分）' }));
      return v;
    }
    if (!my) { v.hint = '等待 ' + NMC.seatName(st, st.cur) + '。'; return v; }
    v.canAct = true;
    if (!step) {
      v.hint = '选一个行动。' + (st.last ? '{r:最后一圈！}' : '');
      const avail = COL.filter(c => st.bank[c] > 0);
      v.options = [
        { id: 'take3', label: '拿3色宝石', disabled: !avail.length },
        { id: 'take2', label: '拿2颗同色', disabled: !COL.some(c => st.bank[c] >= 4) },
        { id: 'buy', label: '买一张卡', disabled: ![].concat(...st.market, st.res[s]).some(c => canBuy(st, s, c)) },
        { id: 'res', label: '预留一张（+1金）', disabled: st.res[s].length >= 3 },
      ];
      if (v.options.every(o => o.disabled)) v.options.push({ id: 'pass', label: '没事可做，跳过' });
    } else if (step === 'take3') {
      const avail = COL.filter(c => st.bank[c] > 0);
      v.pick = Math.min(3, avail.length);
      v.hint = '选 ' + v.pick + ' 种不同颜色，各拿1颗。';
      v.options = avail.map(c => ({ id: 'g' + c, label: EM[c] + CN[c] + st.bank[c] })).concat([]);
    } else if (step === 'take2') {
      v.hint = '选一种颜色拿2颗（这种颜色库里至少要有4颗）。';
      v.options = COL.filter(c => st.bank[c] >= 4).map(c => ({ id: 'd' + c, label: EM[c] + CN[c] + '×2' })).concat([{ id: 'back', label: '↩ 返回' }]);
    } else if (step === 'buy') {
      v.hint = '点牌桌上发光的卡买下' + (st.res[s].length ? '，或从下方你的预留卡里买' : '') + '。';
      [0, 1, 2].forEach(l => st.market[l].forEach((c, i) => { if (canBuy(st, s, c)) v.options.push({ id: 'bm' + l + '_' + i, at: rowOf(l) + '_' + i, label: '买 ' + CN[c.b] + '卡（' + costStr(c.cost) + '）' }); }));
      st.res[s].forEach((c, i) => { if (canBuy(st, s, c)) v.options.push({ id: 'br' + i, label: '买预留的 ' + CN[c.b] + '卡（' + costStr(c.cost) + '）', card: cardView(c) }); });
      v.cards = null;
      v.options.push({ id: 'back', label: '↩ 返回' });
    } else if (step === 'res') {
      v.hint = '点牌桌上发光的卡预留，或盲抽一张牌堆顶的卡。' + (st.bank.y ? '同时拿1颗金色宝石。' : '');
      [0, 1, 2].forEach(l => st.market[l].forEach((c, i) => v.options.push({ id: 'rm' + l + '_' + i, at: rowOf(l) + '_' + i, label: '预留 ' + CN[c.b] + '卡' })));
      [0, 1, 2].forEach(l => { if (st.decks[l].length) v.options.push({ id: 'rd' + l, label: '盲抽' + ['Ⅰ', 'Ⅱ', 'Ⅲ'][l] + '级' }); });
      v.options.push({ id: 'back', label: '↩ 返回' });
    } else if (step === 'drop') {
      const over = total(st.tok[s]) - 10;
      v.hint = '你手上超过10颗宝石，还要还回 ' + over + ' 颗。一次选一颗。';
      COL.concat(['y']).forEach(c => { if (st.tok[s][c]) v.options.push({ id: 'x' + c, label: EM[c] + CN[c] + st.tok[s][c] }); });
    }
    return v;
  };
  function refill(st, l, i) { if (st.decks[l].length) st.market[l][i] = st.decks[l].pop(); else st.market[l].splice(i, 1); }
  function endTurn(st) {
    const s = st.cur;
    if (total(st.tok[s]) > 10) { st.step = 'drop'; return null; }
    const nb = st.nobles.find(x => COL.every(c => st.bon[s][c] >= (x.need[c] || 0)));
    if (nb) { st.nobles.splice(st.nobles.indexOf(nb), 1); st.pts[s] += 3; NMC.pub(st, '{glow:VIP 贵宾到访} ' + NMC.seatShort(s) + ' +3分'); st.ev = Object.assign({}, st.ev || { id: ++st.evn, s }, { noble: nb.id }); }
    st.phase.acts[s] = ['done'];
    if (st.pts[s] >= GOAL && !st.last) { st.last = true; NMC.pub(st, '{y:' + NMC.seatShort(s) + ' 达到15分}，打完这一圈结束。'); }
    st.oi++;
    if (st.oi >= st.order.length) return startRound(st);
    st.cur = st.order[st.oi];
    startTurn(st); return null;
  }
  function finish(st) {
    const best = Math.max(...st.pts);
    let w = [...Array(st.n).keys()].filter(s => st.pts[s] === best);
    const fewest = Math.min(...w.map(s => st.owned[s])); w = w.filter(s => st.owned[s] === fewest);
    st.over = true;
    st.result = { winnerLabel: w.map(x => NMC.seatName(st, x)).join('、') + ' 胜', reason: '分数最高' + (w.length ? '（' + best + '分）' : ''), winners: w, score: st.pts.slice(), lines: st.names.map((nm, i) => (i + 1) + '号 ' + nm + '：' + st.pts[i] + '分，' + st.owned[i] + '张卡') };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }
  function buy(st, s, card) {
    const pay = need(st, s, card);
    COL.concat(['y']).forEach(c => { st.tok[s][c] -= pay[c] || 0; st.bank[c] += pay[c] || 0; });
    st.bon[s][card.b]++; st.pts[s] += card.p; st.owned[s]++;
    NMC.pub(st, NMC.seatShort(s) + ' 买下' + GEMN[card.b] + (card.p ? '（+' + card.p + '分）' : ''));
    const paid = {}; COL.concat(['y']).forEach(c => { if (pay[c]) paid[c] = pay[c]; });
    return paid;
  }
  G.act = function (st, s, ids) {
    if (st.phase.key === 'scep') {
      if (s !== st.scep) return '你没有顺位权杖';
      const order = ids.map(x => +String(x).slice(1));
      if (order.length !== st.n || new Set(order).size !== st.n || order.some(t => !(t >= 0 && t < st.n))) return '要把所有玩家都排进去';
      setOrder(st, order); return null;
    }
    if (st.phase.key !== 'turn' || s !== st.cur) return '现在不能操作';
    const id = ids[0];
    if (id === 'back') { st.step = null; return null; }
    if (!st.step) { if (id === 'pass') { NMC.pub(st, NMC.seatShort(s) + ' 跳过'); return endTurn(st); } st.step = id; return null; }
    if (st.step === 'take3') { const g = {}; ids.forEach(x => { const c = x.slice(1); st.bank[c]--; st.tok[s][c]++; g[c] = 1; }); ev(st, { s, kind: 'take', g }); NMC.pub(st, NMC.seatShort(s) + ' 拿了 ' + ids.map(x => BILL[x.slice(1)]).join('、')); st.step = null; return endTurn(st); }
    if (st.step === 'take2') { const c = id.slice(1); st.bank[c] -= 2; st.tok[s][c] += 2; ev(st, { s, kind: 'take', g: { [c]: 2 } }); NMC.pub(st, NMC.seatShort(s) + ' 拿了 2 张' + BILL[c]); st.step = null; return endTurn(st); }
    if (st.step === 'buy') {
      if (id.startsWith('bm')) { const [l, i] = id.slice(2).split('_').map(Number); const c = st.market[l][i]; const paid = buy(st, s, c); refill(st, l, i); ev(st, { s, kind: 'buy', card: { b: c.b, p: c.p, lv: c.lv }, paid, from: 'm', at: [l, i] }); }
      else { const i = +id.slice(2); const c = st.res[s].splice(i, 1)[0]; const paid = buy(st, s, c); ev(st, { s, kind: 'buy', card: { b: c.b, p: c.p, lv: c.lv }, paid, from: 'r' }); }
      st.step = null; return endTurn(st);
    }
    if (st.step === 'res') {
      let c;
      if (id.startsWith('rm')) { const [l, i] = id.slice(2).split('_').map(Number); c = st.market[l][i]; refill(st, l, i); }
      else c = st.decks[+id.slice(2)].pop();
      st.res[s].push(c);
      const gold = st.bank.y > 0;
      if (gold) { st.bank.y--; st.tok[s].y++; }
      ev(st, { s, kind: 'res', g: gold ? { y: 1 } : {}, from: id.startsWith('rm') ? 'm' : 'd', at: id.startsWith('rm') ? id.slice(2).split('_').map(Number) : [+id.slice(2), -1], card: id.startsWith('rm') ? { b: c.b, p: c.p, lv: c.lv } : { lv: c.lv } });
      NMC.pub(st, NMC.seatShort(s) + ' 预留了一颗' + (id.startsWith('rd') ? '盲抽的宝石' : GEMN[c.b]));
      st.step = null; return endTurn(st);
    }
    if (st.step === 'drop') { const c = ids[0][1]; st.tok[s][c]--; st.bank[c]++; ev(st, { s, kind: 'drop', g: { [c]: 1 } }); if (total(st.tok[s]) > 10) return null; st.step = null; return endTurn(st); }
    return '无效操作';
  };
  G.endPhase = function (st) {
    if (st.over) return;
    if (st.phase.key === 'scep') { // 超时：分少的先走
      NMC.pub(st, NMC.seatShort(st.scep) + ' 没排顺序，按分数从少到多排');
      return setOrder(st, [...Array(st.n).keys()].sort((a, b) => st.pts[a] - st.pts[b] || a - b));
    }
    if (st.phase.key !== 'turn') return;
    const pid = st.phaseId;
    NMC.pub(st, NMC.seatShort(st.cur) + ' 超时，星光替他操作');
    for (let k = 0; k < 8 && st.phaseId === pid && !st.over; k++) {
      const v = G.view(st, st.cur);
      const ok = v.options.filter(o => !o.disabled && o.id !== 'back');
      if (!ok.length) { st.step = null; endTurn(st); break; }
      const pref = ok.find(o => o.id === 'buy') || ok.find(o => o.id === 'take3') || ok[0];
      const pick = st.step ? R.shuffle(ok).slice(0, v.pick || 1).map(o => o.id) : [pref.id];
      G.act(st, st.cur, pick);
    }
  };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
