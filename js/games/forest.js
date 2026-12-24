// 森林之战（9-10人，原版）：星光当主持人。身份保密，捕食比大小，竞拍进化技能，迁徙换号码。4轮后血量最高的人胜。
// 规则里写得不清楚的地方按“默认理解”处理，见 GUIDE 和文档：属性循环克制；跳过捕食罚本轮捕食血量；
// 进化卡每轮随机出5张（4轮共20张）；交易净收入上限10；拍卖起价1、每次至少加1、出价后至少剩1血；迁徙不需对方同意；冬眠持续到本轮结束；断尾随机丢2张卡。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const IDS = ['SK', 'SQ', 'SJ', 'HK', 'HQ', 'HJ', 'CK', 'CQ', 'CJ', 'JO'];
  const SUIT = { S: '💧水', H: '🔥火', C: '🌳木' }; // 原版属性 ♠>♥>♣>♠ 换成更好记的 水灭火、火烧木、木吸水
  // 牌面上的 K/Q/J/Joker 换成具体的动物：🐘象 踩 🐯虎，🐯虎 吃 🐭鼠，🐭鼠 钻象鼻（K>Q>J>K）；Joker 是 🦊狐狸，偷袭必胜、被抓必败
  const ANI = { K: ['象', '🐘'], Q: ['虎', '🐯'], J: ['鼠', '🐭'] };
  const idName = x => (x === 'JO' ? '🦊狐狸' : SUIT[x[0]] + '·' + ANI[x[1]][1] + ANI[x[1]][0]);
  const idShort = x => (x === 'JO' ? '狐狸' : SUIT[x[0]].slice(-1) + ANI[x[1]][0]); // 卡面下方的短名：火虎、水象…
  const ID_DESC = {
    K: '🐘大象：捕食🐯老虎必胜，被🐭老鼠捕食必败（老鼠钻象鼻）。',
    Q: '🐯老虎：捕食🐭老鼠必胜，被🐘大象捕食必败。',
    J: '🐭老鼠：捕食🐘大象必胜（钻象鼻），被🐯老虎捕食必败。',
  };
  const idDesc = x => (x === 'JO' ? '🦊狐狸（原版的 Joker）：全场只有一只。你去捕食别人必胜，别人捕食你必败。' :
    ID_DESC[x[1]] + '遇到同种动物比属性：💧水灭🔥火，🔥火烧🌳木，🌳木吸💧水。你是' + SUIT[x[0]] + '。');
  const STAKES = [null, [2], [3], [4, 5], [6, 7]];
  const SK = {
    eye: ['鹰眼', '任意时候用一次：秘密得知一名玩家的身份，全场会知道鹰眼被用了。'],
    spike: ['尖刺', '你在捕食阶段被捕食时，捕食方要先掉1血。'],
    immune: ['百毒不侵', '不受其他任何技能影响；拥有后不能再拍其他技能。'],
    mutant: ['基因突变', '之后每次拍到技能少付3血（至少付1血）。'],
    blood: ['嗜血', '捕食阶段胜利时，额外从败方拿2血。'],
    poison: ['剧毒', '你被打到出局时，击杀者和你一起出局。'],
    amphi: ['两栖', '捕食时遇到同字母不同属性的人，无视属性，算你赢（对百毒不侵无效）。'],
    parasite: ['寄生', '自由阶段指定一名宿主（公开），宿主在捕食中得血时你也得同样的血，宿主永久不变。'],
    glutton: ['大胃王', '每个捕食阶段结束后，你可以额外捕食一次；对象有百毒不侵或闪避则作废。'],
    dodge: ['闪避', '被捕食时，可以把目标改成你的下一顺位玩家，每个捕食阶段一次。'],
    extinct: ['物种消亡', '自由阶段用一次：指定一种属性，该属性的玩家号码被公布，各掉5血。'],
    tail: ['断尾', '被捕食输了时，可以丢掉2张捕食卡代替掉血（对方照样得血）。'],
    scepter: ['森林权杖', '之后每个捕食阶段开始时，由你代替骰子决定谁先手。'],
    giant: ['巨大化', '捕食输了少付2血，赢了多拿2血。'],
    scav: ['食腐', '拥有后，每有一人出局你得5血。'],
    cerb: ['三头犬', '捕食时可以同时选最多3个目标（包括百毒不侵的人），分别结算。'],
    wolf: ['狼王号召', '自由阶段指定最多2名小狼（公开，之后不变）。你捕食时，小狼也各自对同一目标捕食一次；小狼赢了要分你3血。'],
    goat: ['替罪羊', '别人捕食别人时可以发动：把目标改成你自己。每轮一次。'],
    hiber: ['冬眠', '捕食成功后进入冬眠，本轮其他人不能再捕食你。'],
    natural: ['天敌血统', '捕食时不用消耗捕食卡。'],
  };
  const PER_ROUND = 5; // 进化卡出现的轮次和种类都随机：20张洗乱，每轮拍5张
  const G = { id: 'forest', name: '森林之战', min: 9, max: 10, netOnly: true, SK, ANI, idName, idDesc, desc: '每人一张秘密动物身份（🐘象、🐯虎、🐭鼠互相克制，还有一只🦊狐狸），互相捕食抢血，竞拍进化技能，迁徙换号码。4轮后血量最高的人胜。星光当主持人。约60分钟。' };

  const has = (st, s, k) => st.alive[s] && st.skills[s].includes(k);
  const nm = (st, s) => st.names[s] + '(' + st.pos[s] + '号)';
  const alive = st => [...Array(st.n).keys()].filter(s => st.alive[s]);
  const byPos = (st, list) => list.slice().sort((a, b) => st.pos[a] - st.pos[b]);

  G.setup = function (names) {
    const n = names.length;
    const ids = R.shuffle(IDS.slice()).slice(0, n);
    const st = { game: 'forest', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null,
      id: ids, hp: Array(n).fill(20), alive: Array(n).fill(true), pos: [...Array(n).keys()].map(i => i + 1),
      cards: [...Array(n).keys()].map(() => [...Array(n).keys()].map(i => i + 1)), skills: [...Array(n).keys()].map(() => []),
      recv: Array(n).fill(0), eyeNotes: [...Array(n).keys()].map(() => []), used: {}, host: {}, wolves: {},
      round: 0, pool: R.shuffle(Object.keys(SK).filter(k => !(k === 'eye' || k === 'extinct') || n >= 9)), fstep: {}, pred: null, pend: null, auc: null, mig: null };
    NMC.pub(st, '{b:森林之战} 开始：每人 20 血，身份保密。' + (n === 9 ? '9人局：10张身份里随机抽掉1张，没人知道是哪张。' : ''));
    startRound(st);
    return st;
  };

  // ---------- 比大小 ----------
  const LET = { K: 0, Q: 1, J: 2 }, SUI = { S: 0, H: 1, C: 2 };
  function attackerWins(st, a, d) {
    const A = st.id[a], D = st.id[d];
    if (A === 'JO' || D === 'JO') return true;
    if (A[1] !== D[1]) return (LET[D[1]] - LET[A[1]] + 3) % 3 === 1; // K>Q>J>K：象>虎>鼠>象
    const amA = has(st, a, 'amphi') && !has(st, d, 'immune'), amD = has(st, d, 'amphi') && !has(st, a, 'immune');
    if (amA) return true;
    if (amD) return false;
    return (SUI[D[0]] - SUI[A[0]] + 3) % 3 === 1; // 水>火>木>水
  }

  // ---------- 轮次 ----------
  function startRound(st) {
    st.round++;
    st.protect = []; st.hib = []; st.predated = []; st.goatUsed = [];
    NMC.pub(st, '—— 第' + st.round + '/4 轮 · 捕食血量 ' + STAKES[st.round].join(' 和 ') + ' ——');
    st.fstep = {};
    NMC.newPhase(st, 'free', { kind: 'private', label: '第' + st.round + '轮 · 自由阶段', seconds: 1200, hideTimer: true, endEarly: 'consensus' });
  }
  function startPred(st, k) {
    st.pred = { k, stake: STAKES[st.round][k], order: [], idx: 0, stage: 'main', skipped: [], again: [], extra: [], dodgeUsed: [] };
    NMC.pub(st, '捕食阶段' + (STAKES[st.round].length > 1 ? (k + 1) : '') + ' 开始，本阶段输赢 {r:' + st.pred.stake + ' 血}。');
    const sc = alive(st).find(s => has(st, s, 'scepter'));
    if (sc !== undefined) { NMC.newPhase(st, 'scep', { label: '森林权杖：选先手', seconds: 120, hideTimer: true, endEarly: 'all', lapSeats: [sc] }); st.pred.scep = sc; return; }
    const first = R.pick(alive(st));
    NMC.pub(st, '🎲 骰子决定 ' + nm(st, first) + ' 先手。');
    setOrder(st, first);
    nextTurn(st);
  }
  function setOrder(st, first) {
    const ord = byPos(st, alive(st));
    const i = ord.indexOf(first);
    st.pred.order = ord.slice(i).concat(ord.slice(0, i));
  }
  function nextTurn(st) {
    const P = st.pred;
    if (st.over) return;
    if (P.stage === 'main') {
      while (P.idx < P.order.length && !st.alive[P.order[P.idx]]) P.idx++;
      if (P.idx < P.order.length) { P.cur = P.order[P.idx++]; return turnPhase(st); }
      P.stage = 'again'; P.again = P.skipped.filter(s => st.alive[s]); P.idx = 0;
    }
    if (P.stage === 'again') {
      while (P.idx < P.again.length && !st.alive[P.again[P.idx]]) P.idx++;
      if (P.idx < P.again.length) { P.cur = P.again[P.idx++]; return turnPhase(st); }
      P.stage = 'extra'; P.extra = byPos(st, alive(st).filter(s => has(st, s, 'glutton'))); P.idx = 0;
    }
    if (P.stage === 'extra') {
      while (P.idx < P.extra.length && !st.alive[P.extra[P.idx]]) P.idx++;
      if (P.idx < P.extra.length) { P.cur = P.extra[P.idx++]; NMC.pub(st, nm(st, P.cur) + ' 的{b:大胃王}：额外捕食一次'); return turnPhase(st); }
    }
    endPred(st);
  }
  function turnPhase(st) {
    const P = st.pred;
    P.sel = []; P.eyeStep = false;
    const lab = P.stage === 'again' ? '再问一次' : P.stage === 'extra' ? '大胃王额外捕食' : '捕食';
    NMC.newPhase(st, 'turn', { label: '第' + st.round + '轮 · ' + lab + ' · ' + nm(st, P.cur), seconds: 300, hideTimer: true, endEarly: 'all', lapSeats: [P.cur] });
  }
  function endPred(st) {
    if (st.pred.k + 1 < STAKES[st.round].length) return startPred(st, st.pred.k + 1);
    st.lots = st.pool.splice(0, PER_ROUND);
    if (st.lots.length) { NMC.pub(st, '—— 进化阶段：本轮随机出现 ' + st.lots.length + ' 个技能，公开竞拍：' + st.lots.map(k => SK[k][0]).join('、') + ' ——'); return nextLot(st); }
    afterEvo(st);
  }
  function afterEvo(st) {
    if (st.round >= 4) return finish(st);
    startMig(st);
  }
  function aliveCheck(st) {
    if (alive(st).length <= 1) { finish(st); return true; }
    return false;
  }

  // ---------- 捕食 ----------
  function canTarget(st, a, t, extra) {
    if (t === a || !st.alive[t]) return false;
    if (st.round <= 2 && st.protect.includes(t)) return false;
    if (st.hib.includes(t)) return false;
    if (st.wolves[a] && st.wolves[a].includes(t)) return false;
    if (!has(st, a, 'natural') && !st.cards[a].includes(st.pos[t])) return false;
    return true;
  }
  function declare(st, a, targets) {
    const P = st.pred;
    targets.forEach(t => { if (!has(st, a, 'natural')) st.cards[a].splice(st.cards[a].indexOf(st.pos[t]), 1); });
    NMC.pub(st, nm(st, a) + ' 发起捕食 → ' + targets.map(t => nm(st, t)).join('、'));
    if (P.stage === 'extra') {
      const bad = targets.filter(t => has(st, t, 'immune') || has(st, t, 'dodge'));
      if (bad.length) { NMC.pub(st, '{y:对象拥有百毒不侵或闪避，大胃王的额外捕食作废}'); return nextTurn(st); }
    }
    const live = [];
    for (const t of targets) {
      if (has(st, t, 'spike') && !has(st, a, 'immune')) { st.hp[a] -= 1; NMC.pub(st, nm(st, t) + ' 身上有{b:尖刺}，' + nm(st, a) + ' 先掉1血'); }
      live.push(t);
    }
    if (st.hp[a] <= 0) { eliminate(st, a, null); if (aliveCheck(st)) return; return nextTurn(st); }
    st.pend = { a, targets: live, tail: [], react: {} };
    NMC.newPhase(st, 'react', { label: '技能响应：' + nm(st, a) + ' 捕食 ' + live.map(t => nm(st, t)).join('、'), seconds: 30, endEarly: 'all' });
  }
  function reactOpts(st, s) {
    const p = st.pend, P = st.pred, o = [];
    if (!p) return o;
    if (p.targets.includes(s) && has(st, s, 'dodge') && !P.dodgeUsed.includes(s)) o.push({ id: 'dodge', label: '发动闪避：目标改成我的下一顺位' });
    if (p.targets.includes(s) && has(st, s, 'tail') && st.cards[s].length >= 2) o.push({ id: 'tail', label: '如果我输了，用断尾丢2张卡代替掉血' });
    if (s !== p.a && !p.targets.includes(s) && has(st, s, 'goat') && !st.goatUsed.includes(s)) o.push({ id: 'goat', label: '发动替罪羊：目标改成我' });
    return o;
  }
  function nextInOrder(st, t, a) {
    const ord = byPos(st, alive(st));
    let i = ord.indexOf(t);
    for (let k = 0; k < ord.length; k++) { i = (i + 1) % ord.length; if (ord[i] !== a && ord[i] !== t) return ord[i]; }
    return t;
  }
  function resolveReact(st) {
    const p = st.pend, P = st.pred, ph = st.phase;
    const pick = s => (ph.acts[s] ? ph.acts[s][0] : 'no');
    let targets = p.targets.slice();
    const goat = byPos(st, alive(st)).find(s => pick(s) === 'goat' && reactOpts(st, s).some(o => o.id === 'goat'));
    if (goat !== undefined) {
      st.goatUsed.push(goat);
      NMC.pub(st, '{b:' + nm(st, goat) + ' 发动替罪羊}，捕食目标改成他');
      targets = [goat];
    } else {
      targets = targets.map(t => {
        if (pick(t) === 'dodge' && has(st, t, 'dodge') && !P.dodgeUsed.includes(t)) { P.dodgeUsed.push(t); const nx = nextInOrder(st, t, p.a); NMC.pub(st, '{b:' + nm(st, t) + ' 发动闪避}，目标改成 ' + nm(st, nx)); return nx; }
        return t;
      });
      targets = targets.filter((t, i) => targets.indexOf(t) === i);
    }
    const tails = alive(st).filter(s => pick(s) === 'tail');
    st.pend = null;
    for (const t of targets) {
      if (!st.alive[p.a]) break;
      duel(st, p.a, t, { tail: tails.includes(t) });
      if (st.over) return;
      // 狼王号召：小狼也对同一目标各捕食一次
      if (st.wolves[p.a] && st.alive[p.a]) for (const w of st.wolves[p.a]) if (st.alive[w] && st.alive[t] && w !== t) { NMC.pub(st, '小狼 ' + nm(st, w) + ' 跟着狼王捕食 ' + nm(st, t)); duel(st, w, t, { tail: tails.includes(t), king: p.a }); if (st.over) return; }
    }
    nextTurn(st);
  }
  function duel(st, a, d, o) {
    if (!st.alive[a] || !st.alive[d]) return;
    const stake = st.pred.stake;
    st.predated.push(d);
    const aw = attackerWins(st, a, d);
    const w = aw ? a : d, l = aw ? d : a;
    let amt = stake;
    if (has(st, w, 'blood') && !has(st, l, 'immune')) amt += 2;
    if (has(st, w, 'giant') && !has(st, l, 'immune')) amt += 2;
    if (has(st, l, 'giant') && !has(st, w, 'immune')) amt -= 2;
    amt = Math.max(0, amt);
    let txt = nm(st, a) + ' 捕食 ' + nm(st, d) + '：{g:' + nm(st, w) + ' 胜}，';
    if (l === d && o.tail && has(st, d, 'tail') && st.cards[d].length >= 2) {
      R.shuffle(st.cards[d]).slice(0, 2).forEach(c => st.cards[d].splice(st.cards[d].indexOf(c), 1));
      txt += nm(st, l) + ' {b:断尾}丢掉2张捕食卡，';
    } else { st.hp[l] -= amt; txt += nm(st, l) + ' {r:-' + amt + '}，'; }
    st.hp[w] += amt; txt += nm(st, w) + ' {g:+' + amt + '}';
    if (o.king !== undefined && w === a && st.alive[o.king]) { const g = Math.min(3, amt); st.hp[w] -= g; st.hp[o.king] += g; txt += '（分给狼王 ' + g + ' 血）'; }
    NMC.pub(st, txt);
    for (const s of alive(st)) if (st.host[s] === w && s !== w && !has(st, w, 'immune')) { st.hp[s] += amt; NMC.pub(st, nm(st, s) + ' {b:寄生}在 ' + nm(st, w) + ' 身上，也 +' + amt); }
    if (st.round <= 2 && !st.protect.includes(l)) st.protect.push(l);
    if (w === a && has(st, a, 'hiber') && !st.hib.includes(a)) { st.hib.push(a); NMC.pub(st, nm(st, a) + ' 进入{b:冬眠}，本轮不能再被捕食'); }
    for (const s of [l, w]) if (st.alive[s] && st.hp[s] <= 0) eliminate(st, s, s === l ? w : null);
    aliveCheck(st);
  }
  function eliminate(st, d, killer) {
    if (!st.alive[d]) return;
    const poison = has(st, d, 'poison');
    st.alive[d] = false; st.hp[d] = Math.min(st.hp[d], 0);
    NMC.pub(st, '{shake:{r:' + nm(st, d) + ' 出局}}');
    const cards = st.cards[d]; st.cards[d] = [];
    st.skills[d] = [];
    if (killer !== null && st.alive[killer]) {
      if (poison && !has(st, killer, 'immune')) { NMC.pub(st, nm(st, d) + ' 有{b:剧毒}，击杀者 ' + nm(st, killer) + ' 一起出局'); eliminate(st, killer, null); }
      else { st.hp[killer] += 3; cards.forEach(c => { if (!st.cards[killer].includes(c)) st.cards[killer].push(c); }); st.cards[killer].sort((x, y) => x - y); NMC.pub(st, nm(st, killer) + ' 击杀奖励 +3 血，并拿走他的捕食卡'); }
    }
    for (const s of alive(st)) if (has(st, s, 'scav')) { st.hp[s] += 5; NMC.pub(st, nm(st, s) + ' {b:食腐} +5'); }
  }

  // ---------- 拍卖 ----------
  function nextLot(st) {
    if (st.over) return;
    const k = st.lots.shift();
    if (!k) return afterEvo(st);
    st.auc = { k, price: 0, leader: null, passed: [] };
    if (!eligible(st).length) { NMC.pub(st, SK[k][0] + ' 没人能拍，流拍'); return nextLot(st); }
    aucPhase(st);
  }
  const eligible = st => alive(st).filter(s => !has(st, s, 'immune'));
  function aucPhase(st) {
    const A = st.auc;
    NMC.newPhase(st, 'auc', { label: '竞拍「' + SK[A.k][0] + '」' + (A.leader !== null ? ' · ' + A.price + '血' : ''), seconds: 20, endEarly: null });
  }
  function aucDone(st) {
    const A = st.auc;
    const rest = eligible(st).filter(s => s !== A.leader && !A.passed.includes(s));
    return rest.length === 0;
  }
  function aucResolve(st) {
    const A = st.auc;
    st.auc = null;
    if (A.leader === null || !st.alive[A.leader]) { NMC.pub(st, '「' + SK[A.k][0] + '」没人出价，流拍'); return nextLot(st); }
    const s = A.leader;
    const pay = has(st, s, 'mutant') ? Math.max(1, A.price - 3) : A.price;
    st.hp[s] -= pay; st.skills[s].push(A.k);
    NMC.pub(st, '{glow:' + nm(st, s) + ' 拍下「' + SK[A.k][0] + '」}，付 ' + pay + ' 血' + (pay !== A.price ? '（基因突变少付）' : ''));
    nextLot(st);
  }

  // ---------- 迁徙 ----------
  function startMig(st) {
    const al = alive(st);
    const elig = al.filter(s => al.filter(t => st.hp[t] === st.hp[s]).length === 1).sort((a, b) => st.hp[b] - st.hp[a]);
    st.mig = { q: elig, i: 0 };
    NMC.pub(st, '—— 迁徙阶段：按血量从高到低，可以和任意一人互换号码 ——' + (al.length > elig.length ? '（血量和别人相同的人没有资格）' : ''));
    nextMig(st);
  }
  function nextMig(st) {
    const M = st.mig;
    while (M.i < M.q.length && !st.alive[M.q[M.i]]) M.i++;
    if (M.i >= M.q.length) { st.mig = null; return startRound(st); }
    M.cur = M.q[M.i++];
    NMC.newPhase(st, 'mig', { label: '迁徙 · ' + nm(st, M.cur), seconds: 120, hideTimer: true, endEarly: 'all', lapSeats: [M.cur] });
  }

  function finish(st) {
    if (st.over) return;
    const sc = s => (st.alive[s] ? st.hp[s] * 100 + st.skills[s].length : -1000 + st.hp[s]);
    const best = Math.max(...[...Array(st.n).keys()].map(sc));
    const w = [...Array(st.n).keys()].filter(s => sc(s) === best);
    st.over = true;
    st.result = { winnerLabel: w.map(s => st.names[s]).join('、') + ' 胜', reason: '血量最高（' + st.hp[w[0]] + '血）', winners: w, score: st.hp.slice(),
      lines: byPos(st, [...Array(st.n).keys()]).map(s => st.pos[s] + '号 ' + st.names[s] + ' · ' + idName(st.id[s]) + ' · ' + (st.alive[s] ? st.hp[s] + '血' : '出局') + (st.skills[s].length ? ' · ' + st.skills[s].map(k => SK[k][0]).join('、') : '')) };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
  }

  // ---------- 视图 ----------
  G.activeSeats = function (st) {
    const k = st.phase.key;
    if (k === 'free' || k === 'react') return alive(st);
    if (k === 'auc') return eligible(st).filter(s => s !== st.auc.leader && !st.auc.passed.includes(s));
    if (k === 'turn') return [st.pred.cur];
    if (k === 'scep') return [st.pred.scep];
    if (k === 'mig') return [st.mig.cur];
    return [];
  };
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: st.pos[s] + '号（' + st.names[s] + '）', alive: st.alive[s], tags: [st.alive[s] ? st.hp[s] + '血' : '出局'] }));
  const skShort = ks => ks.map(k => SK[k][0].slice(0, 2)).join('·');
  G.view = function (st, s) {
    const ph = st.phase, k = ph.key;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true, pgrid: true };
    v.table = byPos(st, [...Array(st.n).keys()]).map(t => ({ player: t, out: !st.alive[t], cur: (k === 'turn' && st.pred.cur === t) || (k === 'mig' && st.mig.cur === t),
      badge: st.pos[t], label: (st.alive[t] ? '{y:' + st.hp[t] + '血}' : '{r:出局}') + (st.protect && st.protect.includes(t) && st.round <= 2 ? '🛡' : '') + (st.hib && st.hib.includes(t) ? '💤' : '') + (st.skills[t].length ? ' ' + skShort(st.skills[t]) : '') }));
    v.fp = { k, alive: st.alive.slice(), votes: null, pos: st.pos.slice(), hp: st.hp.slice(), skills: st.skills.map(a => a.map(x => SK[x][0])), prot: st.round <= 2 ? (st.protect || []).slice() : [], hib: (st.hib || []).slice(),
      cur: k === 'turn' ? st.pred.cur : k === 'mig' ? st.mig.cur : k === 'scep' ? st.pred.scep : null, hunt: st.pend ? { a: st.pend.a, t: st.pend.targets.slice(), id: st.phaseId } : null, auc: st.auc ? { n: SK[st.auc.k][0], d: SK[st.auc.k][1], price: st.auc.price, leader: st.auc.leader } : null };
    if (s < 0 || s >= st.n) return v;
    v.fp.mine = st.cards[s].slice();
    const myId = st.id[s];
    v.cards = [{ k: 'fo_' + myId, name: idShort(myId), info: { k: 'fo_' + myId, name: idName(myId), d: idDesc(myId) } }];
    v.info.push('捕食卡：' + (st.cards[s].length ? st.cards[s].join(' ') : '无'));
    if (st.skills[s].length) v.info.push('你的技能：' + st.skills[s].map(x => SK[x][0]).join('、'));
    st.eyeNotes[s].forEach(x => v.info.push('🦅 ' + x));
    if (st.over || !st.alive[s]) { if (!st.alive[s]) v.hint = '你已出局，可以继续看。'; return v; }
    if (k === 'free') return freeView(st, s, v);
    if (k === 'turn' || k === 'scep' || k === 'mig') {
      const me = (k === 'turn' && st.pred.cur === s) || (k === 'scep' && st.pred.scep === s) || (k === 'mig' && st.mig.cur === s);
      if (!me) { v.hint = '等 ' + (k === 'turn' ? nm(st, st.pred.cur) + ' 决定是否捕食' : k === 'scep' ? '森林权杖持有者选先手' : nm(st, st.mig.cur) + ' 决定是否迁徙') + '。'; return v; }
      v.canAct = true; v.locked = false;
      if (k === 'scep') { v.hint = '你有森林权杖：选本捕食阶段的先手玩家。'; v.options = byPos(st, alive(st)).map(t => ({ id: 'f' + t, label: nm(st, t) })); return v; }
      if (k === 'mig') { v.hint = '可以和任意一人互换号码（别人手里的捕食卡认号码不认人）。'; v.options = [{ id: 'no', label: '不迁徙' }].concat(byPos(st, alive(st).filter(t => t !== s)).map(t => ({ id: 'w' + t, label: '和' + nm(st, t) + '换' }))); return v; }
      const P = st.pred;
      if (P.eyeStep) { v.hint = '鹰眼：秘密查看谁的身份？'; v.options = byPos(st, alive(st).filter(t => t !== s)).map(t => ({ id: 'e' + t, label: nm(st, t) })).concat([{ id: 'back', label: '↩ 返回' }]); return v; }
      const tg = byPos(st, alive(st)).filter(t => canTarget(st, s, t) && !P.sel.includes(t));
      const penalty = P.stage === 'again' && !st.predated.includes(s);
      if (P.sel.length) {
        v.hint = '三头犬：已选 ' + P.sel.map(t => nm(st, t)).join('、') + '，还可以再加' + (3 - P.sel.length) + '个。';
        v.options = [{ id: 'go', label: '就这些，开始捕食' }].concat(P.sel.length < 3 ? tg.map(t => ({ id: 't' + t, label: '再加 ' + nm(st, t) })) : []);
        return v;
      }
      v.hint = (P.stage === 'again' ? '再问一次：' : '') + '选一个捕食对象（消耗对应号码的捕食卡），输赢 ' + P.stake + ' 血。' + (penalty ? '{r:这次再跳过且本轮没被捕食过，要扣 ' + P.stake + ' 血。}' : '');
      v.options = tg.map(t => ({ id: 't' + t, label: '捕食 ' + nm(st, t) })).concat([{ id: 'skip', label: P.stage === 'extra' ? '不用了' : penalty ? '跳过（扣' + P.stake + '血）' : '跳过' }]);
      if (has(st, s, 'eye') && !st.used['eye' + s]) v.options.push({ id: 'eye', label: '🦅 用鹰眼' });
      return v;
    }
    if (k === 'react') {
      v.canAct = true;
      v.hint = '每个人都要点一下，这样谁也看不出谁有技能。';
      v.options = [{ id: 'no', label: '不发动，继续' }].concat(reactOpts(st, s));
      return v;
    }
    if (k === 'auc') {
      const A = st.auc;
      v.info.unshift('「' + SK[A.k][0] + '」' + SK[A.k][1]);
      v.hint = A.leader === null ? '还没人出价。20秒内没人加价就成交。' : '现价 {y:' + A.price + '血}，领先：' + nm(st, A.leader) + '。20秒内没人加价就成交。';
      if (has(st, s, 'immune')) { v.hint += '（你有百毒不侵，不能再拍技能）'; return v; }
      if (A.leader === s) { v.hint += ' 你在领先。'; return v; }
      if (A.passed.includes(s)) { v.hint += ' 你已放弃这件。'; return v; }
      v.canAct = true; v.locked = false; v.grid = true;
      [1, 2, 5].forEach(d => { const p = A.price + d; v.options.push({ id: 'b' + p, label: p + '血', disabled: st.hp[s] - p < 1, why: '出价后至少要剩1血' }); });
      v.options.push({ id: 'pass', label: '不要' });
      return v;
    }
    return v;
  };
  function freeView(st, s, v) {
    const f = st.fstep[s];
    v.canAct = true; v.locked = false;
    const others = byPos(st, alive(st).filter(t => t !== s));
    if (!f) {
      v.hint = '自由交流：可以随意聊天、交易血量和捕食卡（技能不能交易）。大家都点“自由阶段结束”就进入捕食。';
      v.options = [{ id: 'gh', label: '转血给别人', disabled: st.hp[s] <= 1 }, { id: 'gc', label: '转捕食卡给别人', disabled: !st.cards[s].length }];
      if (has(st, s, 'parasite') && st.host[s] === undefined) v.options.push({ id: 'host', label: '寄生：指定宿主' });
      if (has(st, s, 'wolf') && !st.wolves[s]) v.options.push({ id: 'wolf', label: '狼王：指定小狼' });
      if (has(st, s, 'extinct') && !st.used['ext' + s]) v.options.push({ id: 'ext', label: '物种消亡' });
      if (has(st, s, 'eye') && !st.used['eye' + s]) v.options.push({ id: 'eye', label: '🦅 用鹰眼' });
      v.earlyLabel = '自由阶段结束';
      return v;
    }
    const back = { id: 'back', label: '↩ 返回' };
    if (f.k === 'gh' && f.t === undefined) { v.hint = '转血给谁？（每人整局最多收别人 10 血）'; v.options = others.map(t => ({ id: 'p' + t, label: nm(st, t), disabled: st.recv[t] >= 10, why: '他已经收满10血' })).concat([back]); }
    else if (f.k === 'gh') { const mx = Math.min(st.hp[s] - 1, 10 - st.recv[f.t]); v.hint = '转几血给 ' + nm(st, f.t) + '？'; v.grid = true; v.options = [...Array(Math.max(0, mx)).keys()].map(i => ({ id: 'n' + (i + 1), label: String(i + 1) })).concat([back]); }
    else if (f.k === 'gc' && f.t === undefined) { v.hint = '把捕食卡转给谁？'; v.options = others.map(t => ({ id: 'p' + t, label: nm(st, t) })).concat([back]); }
    else if (f.k === 'gc') { v.hint = '转哪张捕食卡给 ' + nm(st, f.t) + '？'; v.grid = true; v.options = st.cards[s].map(c => ({ id: 'c' + c, label: c + '号', disabled: st.cards[f.t].includes(c), why: '他已经有这张' })).concat([back]); }
    else if (f.k === 'host') { v.hint = '寄生：选一位宿主（会公开，之后不能换）。'; v.options = others.map(t => ({ id: 'p' + t, label: nm(st, t) })).concat([back]); }
    else if (f.k === 'wolf') { v.hint = '狼王号召：选小狼（最多2名，会公开，之后不能换）' + (f.sel.length ? '，已选 ' + f.sel.map(t => nm(st, t)).join('、') : '') + '。'; v.options = (f.sel.length ? [{ id: 'ok', label: '就这些' }] : []).concat(f.sel.length < 2 ? others.filter(t => !f.sel.includes(t) && !has(st, t, 'immune')).map(t => ({ id: 'p' + t, label: nm(st, t) })) : []).concat([back]); }
    else if (f.k === 'ext') { v.hint = '物种消亡：选一种属性，该属性的玩家各掉5血（号码会公布）。'; v.options = ['S', 'H', 'C'].map(x => ({ id: 'x' + x, label: SUIT[x] })).concat([back]); }
    else if (f.k === 'eye') { v.hint = '鹰眼：秘密查看谁的身份？'; v.options = others.map(t => ({ id: 'p' + t, label: nm(st, t) })).concat([back]); }
    return v;
  }
  function useEye(st, s, t) {
    st.used['eye' + s] = true;
    st.eyeNotes[s].push(nm(st, t) + ' 的身份是 ' + (has(st, t, 'immune') ? '？（他有百毒不侵，看不到）' : idName(st.id[t])));
    NMC.pub(st, '{b:有人用了鹰眼}');
  }

  G.act = function (st, s, ids) {
    const ph = st.phase, k = ph.key, id = ids[0];
    if (!st.alive[s]) return '你已出局';
    if (k === 'free') {
      const f = st.fstep[s];
      if (id === 'back') { st.fstep[s] = null; return null; }
      if (!f) { if (id === 'wolf') st.fstep[s] = { k: id, sel: [] }; else st.fstep[s] = { k: id }; return null; }
      const t = id[0] === 'p' ? +id.slice(1) : undefined;
      if (f.k === 'gh' || f.k === 'gc') {
        if (f.t === undefined) { f.t = t; return null; }
        if (f.k === 'gh') { const x = +id.slice(1); st.hp[s] -= x; st.hp[f.t] += x; st.recv[f.t] += x; NMC.pub(st, nm(st, s) + ' 转给 ' + nm(st, f.t) + ' {y:' + x + ' 血}'); }
        else { const c = +id.slice(1); st.cards[s].splice(st.cards[s].indexOf(c), 1); st.cards[f.t].push(c); st.cards[f.t].sort((a, b) => a - b); NMC.pub(st, nm(st, s) + ' 转给 ' + nm(st, f.t) + ' 一张捕食卡'); }
        st.fstep[s] = null; return null;
      }
      if (f.k === 'host') { st.host[s] = t; NMC.pub(st, '{b:' + nm(st, s) + ' 寄生在 ' + nm(st, t) + ' 身上}'); st.fstep[s] = null; return null; }
      if (f.k === 'wolf') { if (id === 'ok') { st.wolves[s] = f.sel.slice(); NMC.pub(st, '{b:' + nm(st, s) + ' 狼王号召}：小狼是 ' + f.sel.map(x => nm(st, x)).join('、')); st.fstep[s] = null; } else f.sel.push(t); return null; }
      if (f.k === 'ext') {
        st.used['ext' + s] = true;
        const hit = byPos(st, alive(st).filter(x => st.id[x][0] === id[1] && st.id[x] !== 'JO' && !has(st, x, 'immune')));
        NMC.pub(st, '{shake:{r:物种消亡 ' + SUIT[id[1]] + '}}：' + (hit.length ? hit.map(x => st.pos[x] + '号').join('、') + ' 各掉5血' : '场上没有这种属性的人'));
        hit.forEach(x => { st.hp[x] -= 5; });
        hit.forEach(x => { if (st.alive[x] && st.hp[x] <= 0) eliminate(st, x, null); });
        st.fstep[s] = null; aliveCheck(st); return null;
      }
      if (f.k === 'eye') { useEye(st, s, t); st.fstep[s] = null; return null; }
      return '无效操作';
    }
    if (k === 'scep') { if (s !== st.pred.scep) return '不是你'; const f = +id.slice(1); NMC.pub(st, '森林权杖：' + nm(st, f) + ' 先手'); setOrder(st, f); nextTurn(st); return null; }
    if (k === 'mig') {
      if (s !== st.mig.cur) return '不是你';
      if (id !== 'no') { const t = +id.slice(1); const p = st.pos[s]; st.pos[s] = st.pos[t]; st.pos[t] = p; NMC.pub(st, st.names[s] + ' 和 ' + st.names[t] + ' {b:互换号码}：现在 ' + nm(st, s) + '，' + nm(st, t)); }
      nextMig(st); return null;
    }
    if (k === 'react') { ph.acts[s] = ids; return null; }
    if (k === 'auc') {
      const A = st.auc;
      if (id === 'pass') { A.passed.push(s); if (aucDone(st)) aucResolve(st); return null; }
      const p = +id.slice(1);
      if (p <= A.price || st.hp[s] - p < 1) return '出价无效';
      A.price = p; A.leader = s; A.passed = A.passed.filter(x => x !== s);
      NMC.pub(st, nm(st, s) + ' 出价 ' + p + ' 血拍「' + SK[A.k][0] + '」');
      if (aucDone(st)) aucResolve(st); else aucPhase(st);
      return null;
    }
    if (k === 'turn') {
      const P = st.pred;
      if (s !== P.cur) return '不是你';
      if (id === 'eye') { P.eyeStep = true; return null; }
      if (id === 'back') { P.eyeStep = false; return null; }
      if (P.eyeStep && id[0] === 'e') { P.eyeStep = false; useEye(st, s, +id.slice(1)); return null; }
      if (id === 'skip') {
        if (P.stage === 'main') { P.skipped.push(s); NMC.pub(st, nm(st, s) + ' 跳过'); }
        else if (P.stage === 'again') {
          if (!st.predated.includes(s)) { st.hp[s] -= P.stake; NMC.pub(st, nm(st, s) + ' 再次跳过，本轮没被捕食过，{r:扣 ' + P.stake + ' 血}'); if (st.hp[s] <= 0) { eliminate(st, s, null); if (aliveCheck(st)) return null; } }
          else NMC.pub(st, nm(st, s) + ' 再次跳过');
        }
        nextTurn(st); return null;
      }
      if (id === 'go') { const sel = P.sel.slice(); P.sel = []; declare(st, s, sel); return null; }
      const t = +id.slice(1);
      if (has(st, s, 'cerb') && P.sel.length < 2 && byPos(st, alive(st)).some(x => x !== t && canTarget(st, s, x) && !P.sel.includes(x))) { P.sel.push(t); return null; }
      if (P.sel.length) { P.sel.push(t); const sel = P.sel.slice(); P.sel = []; declare(st, s, sel); return null; }
      declare(st, s, [t]); return null;
    }
    return '现在不能操作';
  };
  G.endPhase = function (st) {
    const ph = st.phase, k = ph.key;
    if (st.over) return;
    if (k === 'free') { st.fstep = {}; return startPred(st, 0); }
    if (k === 'scep') { const f = R.pick(alive(st)); setOrder(st, f); return nextTurn(st); }
    if (k === 'turn') { NMC.pub(st, nm(st, st.pred.cur) + ' 超时，视为跳过'); st.pred.sel = []; return G.act(st, st.pred.cur, ['skip']); }
    if (k === 'react') return resolveReact(st);
    if (k === 'auc') return aucResolve(st);
    if (k === 'mig') return nextMig(st);
  };
  G._aw = attackerWins; // 供规则测试
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
