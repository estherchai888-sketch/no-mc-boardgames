// 禁闭逃杀（9人原版）：网页当主持人。两栋楼里秘密移动、抢物资、打架、投毒气，6轮后生命最高者胜。
// 规则原文没写清的地方按“默认理解”处理（见 README 和线程里的 20 条清单），关键几条：
// 同层相贴的房间互通；B6 层两栋楼相通；激光室每进一次 -1；滑道/传送/直升机路过时花1步，之后还能接着走；
// 有枪打没枪：没枪的人扣“在场持枪者里最高武力”的血；暗影复活血量 = 累计吸到的血（2~10）；新投出的毒气层当轮就扣血。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const M = NMC.lockMap || (typeof require !== 'undefined' ? require('./lockdown_map.js') : null);
  const { ROOMS, FLOORS } = M;

  // ---------- 道具 ----------
  const IT = {
    water: ['💧', '水', '消耗品。第2轮起，结算阶段公开上交，抵抗饥饿（每轮要交1水1粮）。'],
    food: ['🍞', '粮', '消耗品。第2轮起，结算阶段公开上交，抵抗饥饿（每轮要交1水1粮）。'],
    pill: ['💊', '药片', '消耗品。结算阶段公开使用：生命 +2（不超过10）。'],
    adren: ['💉', '肾上腺素', '消耗品。结算阶段公开使用：下一轮速度变为10；从使用起到下一轮结算结束，无论受多少伤害，生命最多扣到1点，不会死。'],
    wine: ['🍷', '酒', '消耗品。结算阶段公开使用：掷一次骰子。1 丢弃所有道具卡，2 无事发生，3 武力永久+1，4 速度永久+1，5 负重永久+1，6 生命+2。'],
    gold: ['🪙', '金条', '抽卡时使用：查看房间里当前所有道具卡，额外挑一张拿走（不能挑金条）。垃圾场不能用。游戏结束时 1 金条换 1 生命（不超过10）。'],
    knife: ['🔪', '刀', '持有时武力 +2。'],
    pistol: ['🔫', '手枪', '持有时武力 +2。交战时对方没枪，就不比武力：对方直接扣掉和你武力一样多的生命；对方也有枪就按普通战斗算。'],
    shotgun: ['💥', '霰弹枪', '持有时武力 +4。交战时对方没枪，就不比武力：对方直接扣掉和你武力一样多的生命；对方也有枪就按普通战斗算。'],
    rope: ['🪢', '绳索', '持有时可以不走楼梯，直接上下楼到正上方或正下方的房间，每层也要1步。'],
    mask: ['😷', '防毒面具', '持有时不受毒气伤害。'],
    rocket: ['🚀', '火箭筒', '持有时每轮行动阶段可以选一个房间发动袭击，结算时该房间里每个人生命 -4。'],
    bag: ['🎒', '次元口袋', '持有时负重无上限。'],
    recycler: ['♻️', '循环回收装置', '每轮行动阶段，可以从全场已经用掉的道具卡里随机拿一张（不能超过负重）。'],
    trash: ['🗑️', '垃圾', '没有任何效果。'],
    air1: ['📦', '空投·双刀', '视为2把刀（武力 +4），只占1点负重。'],
    air2: ['📦', '空投·双酒', '视为2瓶酒，使用时掷两次骰子，只占1点负重。'],
    air3: ['📦', '空投·水粮', '视为1水1粮，上交时同时抵掉水和粮，只占1点负重。'],
    air4: ['📦', '空投·手枪', '视为1把手枪。'],
    air5: ['📦', '空投·肾上腺素', '视为1支肾上腺素。'],
    air6: ['📦', '空投·药片', '视为1片药片。'],
  };
  const POW = { knife: 2, pistol: 2, shotgun: 4, air1: 4, air4: 2 };
  const GUN = ['pistol', 'shotgun', 'air4'];
  const IS = {
    water: k => k === 'water' || k === 'air3', food: k => k === 'food' || k === 'air3',
    pill: k => k === 'pill' || k === 'air6', adren: k => k === 'adren' || k === 'air5', wine: k => k === 'wine' || k === 'air2',
  };
  const USE_SETTLE = k => IS.water(k) || IS.food(k) || IS.pill(k) || IS.adren(k) || IS.wine(k);
  const itName = k => IT[k][0] + IT[k][1];

  // ---------- 房间 ----------
  const STOCK0 = {
    '101': { water: 10 }, B107: { knife: 5, pistol: 2, shotgun: 1 }, B206: { gold: 4 }, B301: { pill: 3, adren: 3 },
    B501: { water: 5, food: 5, knife: 3, wine: 2, pill: 2, adren: 2, pistol: 1, gold: 1, shotgun: 1 },
    B503: { trash: 20, rope: 1, mask: 1, rocket: 1, bag: 1, recycler: 1 }, B505: { food: 10 }, B601: { wine: 6 }, B701: {},
  };
  const DRAW = { '101': 4, B107: 2, B206: 2, B301: 2, B501: 3, B503: 5, B505: 4, B601: 2, B701: 3 };
  const CAN_DROP = r => DRAW[r] !== undefined || r === '202';
  const ROOMFN = {
    '201': '基因室：三项属性各永久 +1，并立即查看所有玩家当前的基因面板。',
    '202': '停机坪：不受毒气伤害；下一轮可以花1步坐直升机去 B101、101、B103、201、B105；每轮空投一次物资（会累积），进来的人从中任选一个，先到先得；这里还有别人丢下的道具卡，可以额外任意拿（不超过负重）。',
    '101': '水塔：抽取最多4张道具卡。初始库存：10水。',
    '102': '激光室：经过或停留都会立即 -1 生命。',
    B101: '控制室：二选一：①本轮毒气投票里你的1票算10票；②选一个已中毒的房间永久解毒（立即生效、不公示，当轮起停留在这里的人不受毒气伤害）。',
    B105: '回收站：经过的人可以花1步，顺着垃圾管道单向滑到 B503 垃圾场。',
    B107: '武器库：抽取最多2张道具卡。初始库存：5刀、2手枪、1霰弹枪。',
    B202: '手术室：只有1人无事；正好2人就做手术，结算时每人生命 +4；超过2人不做手术，直接乱斗。',
    B204: '餐厅：本轮结算阶段不用上交水粮。',
    B206: '金库：抽取最多2张道具卡。初始库存：4金条。',
    B301: '药房：抽取最多2张道具卡。初始库存：3药片、3肾上腺素。',
    B304: '操作室：可以立即重新分配自己的基因点数（总数不变）。',
    B403: '传送室：经过时可以花1步，把自己传送到任意一个普通房间（没有名字的房间）。',
    B501: '大仓库：抽取最多3张道具卡。初始库存：5水、5粮、3刀、2酒、2药片、2肾上腺素、1手枪、1金条、1霰弹枪。B4 和 B5 都成为毒气层时，这里才算毒气区域。',
    B503: '垃圾场：抽取最多5张道具卡，不能用金条；一次抽到2张以上非垃圾卡，只能从中挑最多2张。初始库存：20垃圾、绳索、防毒面具、火箭筒、次元口袋、循环回收装置各1。',
    B505: '粮仓：抽取最多4张道具卡。初始库存：10粮。',
    B601: '酒窖：抽取最多2张道具卡。初始库存：6酒。',
    B701: '停尸间：抽取最多3张道具卡。库存是本轮之前所有“死亡”玩家的道具卡。暗影从这里出发。',
  };
  const POISON = [0, 1, 2, 2, 3, 3, 4];
  const ROUNDS = 6;

  const G = { id: 'lockdown', name: '禁闭逃杀', min: 9, max: 9, netOnly: true, IT, ROOMFN, DRAW, M,
    desc: '9人。分配基因（武力/速度/负重），在两栋楼52个房间里秘密移动、抢物资、打架、投毒气；死了变暗影还能吸血复活。6轮后生命最高者胜。网页当主持人。约90分钟。' };

  const all = st => [...Array(st.n).keys()];
  const living = st => all(st).filter(s => !st.shadow[s]);
  const nm = (st, s) => (s + 1) + '号' + st.names[s];
  const cap = (st, s) => (st.items[s].includes('bag') ? Infinity : st.gene[s].cap);
  const over = (st, s) => !st.shadow[s] && st.items[s].length > cap(st, s);
  const power = (st, s) => st.gene[s].atk + st.items[s].reduce((a, k) => a + (POW[k] || 0), 0);
  const hasGun = (st, s) => st.items[s].some(k => GUN.includes(k));
  const speed = (st, s) => (st.boost[s] === st.round ? 10 : st.gene[s].spd);
  const protectedNow = (st, s) => st.protect[s] >= st.round;
  const fmtGene = g => '⚔️' + g.atk + ' 🏃' + g.spd + ' 🎒' + g.cap;

  function roomPoisoned(st, r) {
    if (r === '202' || st.detox.includes(r)) return false;
    if (r === 'B501') return st.poison.includes('B4') && st.poison.includes('B5');
    return st.poison.includes(ROOMS[r].floor);
  }

  G.setup = function (names) {
    const n = names.length;
    const st = { game: 'lockdown', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null,
      round: 0, hp: Array(n).fill(10), pubHp: Array(n).fill(10), lastHp: Array(n).fill(10), gene: all({ n }).map(() => ({ atk: 3, spd: 4, cap: 3 })),
      items: all({ n }).map(() => []), shadow: Array(n).fill(false), drained: Array(n).fill(0), pos: Array(n).fill(null), start: Array(n).fill(null),
      order: Array(n).fill(0), protect: Array(n).fill(-1), boost: Array(n).fill(-1), reviveImm: Array(n).fill(0), seenGenes: all({ n }).map(() => null),
      stock: {}, air: [], consumed: [], poison: [], detox: [], votes: {}, vote10: [], rockets: [], surgery: false,
      morguePend: [], offers: [], offerSeq: 0, acted: [], T: null, setup: {}, settle: null, report: null, fx: null, fxId: 0, notes: all({ n }).map(() => []) };
    M.ids.forEach(r => { st.stock[r] = []; });
    for (const r in STOCK0) for (const k in STOCK0[r]) for (let i = 0; i < STOCK0[r][k]; i++) st.stock[r].push(k);
    NMC.pub(st, '{b:禁闭逃杀} 开始：每人 10 生命、10 点基因。先秘密分配基因、选出生房间。');
    NMC.newPhase(st, 'setup', { label: '分配基因 · 选出生房间', seconds: 600, hideTimer: true, endEarly: 'all' });
    return st;
  };
  const note = (st, s, t) => { st.notes[s].push(t); if (st.notes[s].length > 40) st.notes[s].shift(); };
  const fx = (st, kind, text, rooms, seat) => { st.fx = { id: ++st.fxId, kind, text, rooms: rooms || [], seat }; }; // seat：只给这个人看的特效（如激光）

  // ---------- 生命 ----------
  function hurt(st, s, x) {
    if (st.shadow[s] || x <= 0) return 0;
    const before = st.hp[s];
    st.hp[s] = protectedNow(st, s) ? Math.max(1, st.hp[s] - x) : st.hp[s] - x;
    if (st.hp[s] < 0) st.hp[s] = 0;
    return before - st.hp[s];
  }
  const heal = (st, s, x) => { st.hp[s] = Math.min(10, st.hp[s] + x); };
  function deaths(st) {
    const d = living(st).filter(s => st.hp[s] <= 0);
    d.forEach(s => {
      st.shadow[s] = true; st.drained[s] = 0; st.hp[s] = 0;
      st.morguePend.push(...st.items[s]); st.items[s] = [];
      NMC.pub(st, '{shake:{r:' + nm(st, s) + ' 生命归0，成为暗影}}，道具卡全部进入停尸间。');
      note(st, s, '你成为了暗影：没有负重和武力，只保留速度，不用楼梯也能上下楼。和活人同处一室会吸他1点血，累计吸到2点就能复活。');
    });
    return d;
  }

  // ---------- 轮次 ----------
  function startRound(st) {
    st.round++;
    const ord = R.shuffle(all(st).map(i => i + 1));
    all(st).forEach(s => { st.order[s] = ord[s]; st.start[s] = st.pos[s]; });
    st.air.push('air' + st.round);
    st.wasLiving = all(st).map(s => !st.shadow[s]);
    st.offers = []; st.acted = []; st.votes = {}; st.vote10 = []; st.rockets = []; st.surgery = false; st.T = null;
    NMC.pub(st, '—— 第' + st.round + '/' + ROUNDS + ' 轮 · 毒气每层 -' + POISON[st.round] + (st.round >= 2 ? ' · 结算要交1水1粮' : '') + ' ——');
    NMC.pub(st, '停机坪空投了新物资。每人抽到一张顺位卡，可以在自由阶段交易顺位卡和道具卡。');
    NMC.newPhase(st, 'free', { label: '第' + st.round + '轮 · 自由阶段', seconds: 1800, hideTimer: true, endEarly: 'consensus' });
  }
  function endFree(st) {
    for (const s of living(st)) {
      while (over(st, s)) {
        const i = R.int(st.items[s].length); const k = st.items[s].splice(i, 1)[0];
        st.stock[st.pos[s]].push(k);
        note(st, s, '自由阶段结束时超出负重，系统随机丢掉了 ' + itName(k) + '（留在 ' + st.pos[s] + '）。');
      }
    }
    st.offers = [];
    st.queue = all(st).sort((a, b) => st.order[a] - st.order[b]);
    st.qi = 0;
    NMC.pub(st, '—— 行动阶段：按顺位依次进入行动室。行动完的人进入会议室，{y:不要和还没行动的人交流} ——');
    nextTurn(st);
  }
  function nextTurn(st) {
    if (st.qi >= st.queue.length) return settleA(st);
    const s = st.queue[st.qi++];
    st.T = { s, path: [st.pos[s]], via: [null], stage: 'move', used: {}, pend: null, heli: st.start[s] === '202' && !st.shadow[s] };
    NMC.newPhase(st, 'turn', { label: '第' + st.round + '轮 · 行动 · 顺位' + st.order[s] + ' ' + nm(st, s), seconds: 900, hideTimer: true, endEarly: null });
  }

  // ---------- 移动 ----------
  function moves(st) {
    const T = st.T, s = T.s, cur = T.path[T.path.length - 1];
    const spent = T.path.length - 1;
    if (T.stage !== 'move' || spent >= speed(st, s)) return [];
    const out = [], seen = new Set();
    const add = (to, via) => { const k = to + via; if (!seen.has(k) && to !== cur) { seen.add(k); out.push({ to, via }); } };
    M.SIDE[cur].forEach(r => add(r, 'walk'));
    M.LAD[cur].forEach(r => add(r, 'ladder'));
    M.BRI[cur].forEach(r => add(r, 'bridge'));
    const sh = st.shadow[s];
    if (sh || st.items[s].includes('rope')) M.VERT[cur].filter(r => !M.LAD[cur].includes(r)).forEach(r => add(r, sh ? 'float' : 'rope'));
    if (!sh) {
      if (cur === '202' && T.heli) M.HELI.forEach(r => add(r, 'heli'));
      if (cur === 'B105') add('B503', 'slide');
      if (cur === 'B403') M.PLAIN.forEach(r => add(r, 'tele'));
    }
    return out;
  }
  const VIA = { walk: '走过去', ladder: '走楼梯', bridge: '过廊桥', float: '飘过去', rope: '用绳索', heli: '坐直升机', slide: '滑下垃圾管道', tele: '传送' };
  function commitMove(st) {
    const T = st.T, s = T.s;
    const end = T.path[T.path.length - 1];
    st.pos[s] = end;
    if (!st.shadow[s]) {
      const laser = T.path.slice(1).filter(r => r === '102').length;
      if (laser) {
        let lost = 0; for (let i = 0; i < laser; i++) lost += hurt(st, s, 1);
        note(st, s, '你穿过激光室 ' + laser + ' 次，生命 -' + lost + '（现在 ' + st.hp[s] + '）。');
        fx(st, 'laser', '激光 -' + lost, ['102'], s);
        if (deaths(st).includes(s)) { T.stage = 'done'; return; }
      }
    }
    T.stage = 'room';
  }

  // ---------- 房间行动 ----------
  function roomOpts(st, s) { // 返回本房间可用的功能（只给当前行动者）
    const T = st.T, r = st.pos[s], o = [];
    if (st.shadow[s] || T.stage !== 'room' || T.pend) return o;
    if (!T.used.fn) {
      if (r === '201') o.push({ id: 'gene', label: '🧬 基因强化：三项各+1，并查看所有人基因' });
      if (r === 'B101') {
        o.push({ id: 'ctl|vote', label: '🎛 本轮我的毒气票算10票' });
        M.ids.filter(x => roomPoisoned(st, x)).forEach(x => o.push({ id: 'ctl|detox|' + x, label: '🎛 永久解毒 ' + x }));
      }
      if (r === 'B304') o.push({ id: 'realloc', label: '🧪 重新分配基因', form: true });
      if (DRAW[r] !== undefined && st.stock[r].length) {
        const mx = Math.min(DRAW[r], st.stock[r].length);
        for (let k = 1; k <= mx; k++) o.push({ id: 'draw|' + k + '|0', label: '抽 ' + k + ' 张' });
        if (r !== 'B503' && st.items[s].includes('gold')) for (let k = 1; k <= mx; k++) o.push({ id: 'draw|' + k + '|1', label: '抽 ' + k + ' 张 + 用金条挑1张' });
      }
      if (r === '202' && (st.air.length || st.stock['202'].length)) o.push({ id: 'air', label: '📦 领空投 / 拿地上的卡', form: true });
    }
    if (st.items[s].includes('rocket') && !T.used.rocket) o.push({ id: 'rocket', label: '🚀 发动火箭筒', form: true });
    if (st.items[s].includes('recycler') && !T.used.recycle && st.consumed.length && st.items[s].length < cap(st, s)) o.push({ id: 'recycle', label: '♻️ 循环回收：随机拿1张用过的卡' });
    return o;
  }
  function doDraw(st, s, k, gold) {
    const r = st.pos[s], T = st.T;
    const got = R.shuffle(st.stock[r]).slice(0, k);
    got.forEach(x => st.stock[r].splice(st.stock[r].indexOf(x), 1));
    T.used.fn = true;
    if (r === 'B503') {
      const good = got.filter(x => x !== 'trash'), bad = got.filter(x => x === 'trash');
      st.items[s].push(...bad);
      if (good.length > 2) { T.pend = { type: 'keep2', list: good }; note(st, s, '垃圾场抽到 ' + got.map(itName).join('、') + '，非垃圾卡超过2张，只能挑2张。'); return; }
      st.items[s].push(...good);
      note(st, s, '你在垃圾场抽到：' + (got.length ? got.map(itName).join('、') : '没有卡') + '。');
      return;
    }
    st.items[s].push(...got);
    note(st, s, '你在 ' + r + ' 抽到：' + got.map(itName).join('、') + '。');
    if (gold) {
      st.items[s].splice(st.items[s].indexOf('gold'), 1); st.consumed.push('gold');
      const opts = [...new Set(st.stock[r].filter(x => x !== 'gold'))];
      if (opts.length) T.pend = { type: 'gold', list: opts, all: st.stock[r].slice() };
      else note(st, s, '金条用掉了，但房间里没有可以挑的卡了。');
    }
  }
  function endTurn(st) {
    const T = st.T, s = T.s;
    st.acted.push(s);
    st.T = null;
    nextTurn(st);
  }

  // ---------- 结算 ----------
  function settleA(st) {
    st.T = null;
    const rep = { round: st.round, lines: [], fights: [], rocket: [], poisonNew: [], surgery: false };
    st.report = rep;
    const P = line => { rep.lines.push(line); NMC.pub(st, line); };
    NMC.pub(st, '—— 第' + st.round + '轮 · 结算阶段 ——');
    const by = {};
    all(st).forEach(s => { (by[st.pos[s]] = by[st.pos[s]] || { L: [], S: [] })[st.shadow[s] ? 'S' : 'L'].push(s); });
    // 1 手术
    const op = by.B202 && by.B202.L.length === 2 ? by.B202.L : null;
    if (op) { op.forEach(s => heal(st, s, 4)); rep.surgery = true; op.forEach(s => note(st, s, '手术成功，生命 +4（现在 ' + st.hp[s] + '）。')); }
    P('① 手术室' + (op ? '{g:进行了手术}' : '没有进行手术') + '。');
    // 2 战斗 / 乱斗 / 暗影相遇
    const ev = [];
    for (const r of M.ids) {
      const g = by[r]; if (!g) continue;
      const fight = g.L.length >= 2 && !(r === 'B202' && g.L.length === 2);
      if (fight) {
        const L = g.L, Gn = L.filter(s => hasGun(st, s)), Nn = L.filter(s => !hasGun(st, s));
        const pw = s => power(st, s);
        const dmg = {};
        if (Gn.length && Nn.length) {
          const mg = Math.max(...Gn.map(pw));
          Gn.forEach(s => { dmg[s] = mg - pw(s); });
          Nn.forEach(s => { dmg[s] = mg; });
        } else { const mx = Math.max(...L.map(pw)); L.forEach(s => { dmg[s] = mx - pw(s); }); }
        L.forEach(s => { const lost = hurt(st, s, dmg[s]); note(st, s, r + (L.length > 2 ? ' 乱斗' : ' 战斗') + '：你的武力 ' + pw(s) + (hasGun(st, s) ? '（有枪）' : '') + '，生命 -' + lost + '（现在 ' + st.hp[s] + '）。'); });
        ev.push(r + (L.length > 2 ? ' {r:乱斗}' : ' {r:战斗}')); rep.fights.push(r);
      }
      if (g.S.length && g.L.length) {
        g.L.forEach(s => { const lost = hurt(st, s, g.S.length); note(st, s, r + ' 有暗影，你被吸走 ' + lost + ' 点生命（现在 ' + st.hp[s] + '）。'); });
        g.S.forEach(s => { st.drained[s] += g.L.length; note(st, s, '你在 ' + r + ' 吸到 ' + g.L.length + ' 点生命，累计 ' + st.drained[s] + '。'); });
        ev.push(r + ' {b:暗影与人相遇}'); if (!rep.fights.includes(r)) rep.fights.push(r);
      }
    }
    P('② ' + (ev.length ? ev.join('，') : '没有房间发生战斗') + '。');
    if (rep.fights.length) fx(st, 'fight', '⚔️ ' + rep.fights.join(' '), rep.fights);
    deaths(st);
    // 3 毒气
    const tally = {};
    for (const s in st.votes) tally[st.votes[s]] = (tally[st.votes[s]] || 0) + (st.vote10.includes(+s) ? 10 : 1);
    const top = Math.max(0, ...Object.values(tally));
    const newF = top > 0 ? FLOORS.filter(f => tally[f] === top) : [];
    newF.forEach(f => { if (!st.poison.includes(f)) st.poison.push(f); });
    rep.poisonNew = newF;
    P('③ ' + (newF.length ? '{g:' + newF.join('、') + ' 成为毒气楼层}' : '没有人投票，没有新的毒气楼层') + '。当前毒气层：' + (st.poison.length ? st.poison.join('、') : '无') + '。');
    for (const s of living(st)) {
      if (!roomPoisoned(st, st.pos[s])) continue;
      if (st.items[s].includes('mask')) { note(st, s, '你在毒气区，防毒面具挡住了毒气。'); continue; }
      if (st.reviveImm[s] === st.round) { note(st, s, '你刚复活，本轮不受毒气伤害。'); continue; }
      const lost = hurt(st, s, POISON[st.round]); note(st, s, '你在毒气区 ' + st.pos[s] + '，生命 -' + lost + '（现在 ' + st.hp[s] + '）。');
    }
    deaths(st);
    if (st.rockets.length) P('⑤ 预告：火箭筒袭击了 {r:' + st.rockets.map(x => x.room).join('、') + '}（结算第⑤步扣血）。');
    rep.rocket = st.rockets.map(x => x.room);
    st.settle = { picks: {} };
    if (!living(st).length) return settleB(st);
    NMC.newPhase(st, 'settle', { label: '第' + st.round + '轮 · 结算：交水粮、用药', seconds: 300, endEarly: 'all' });
  }
  const needFood = (st, s) => st.round >= 2 && st.pos[s] !== 'B204' && st.reviveImm[s] !== st.round;
  function defaultPicks(st, s) { // 默认：有就交水和粮
    const it = st.items[s], out = [];
    if (!needFood(st, s)) return out;
    const w = it.findIndex(k => k === 'water'), f = it.findIndex(k => k === 'food');
    if (w >= 0) out.push(w); if (f >= 0) out.push(f);
    if ((w < 0 || f < 0)) { const a = it.findIndex(k => k === 'air3'); if (a >= 0) { if (w >= 0) out.splice(out.indexOf(w), 1); if (f >= 0) out.splice(out.indexOf(f), 1); out.push(a); } }
    return out;
  }
  function settleB(st) {
    const rep = st.report;
    const P = line => { rep.lines.push(line); NMC.pub(st, line); };
    const picks = {};
    living(st).forEach(s => { picks[s] = st.settle.picks[s] !== undefined ? st.settle.picks[s] : defaultPicks(st, s); });
    const used = {}; // s -> keys
    living(st).forEach(s => {
      const idx = [...new Set(picks[s])].filter(i => i >= 0 && i < st.items[s].length && USE_SETTLE(st.items[s][i])).sort((a, b) => b - a);
      used[s] = idx.map(i => st.items[s].splice(i, 1)[0]);
      st.consumed.push(...used[s]);
    });
    // 4 饥饿
    if (st.round >= 2) {
      const parts = [];
      for (const s of living(st)) {
        if (!needFood(st, s)) { parts.push(nm(st, s) + (st.pos[s] === 'B204' ? ' 在餐厅免交' : ' 刚复活免交')); continue; }
        const u = used[s];
        const w = u.some(IS.water), f = u.some(IS.food);
        const miss = (w ? 0 : 1) + (f ? 0 : 1);
        const lost = hurt(st, s, miss);
        parts.push(nm(st, s) + (w && f ? ' 交了水和粮' : w ? ' {y:只交了水}' : f ? ' {y:只交了粮}' : ' {r:什么都没交}'));
        if (miss) note(st, s, '饥饿：少交 ' + miss + ' 样，生命 -' + lost + '（现在 ' + st.hp[s] + '）。');
      }
      P('④ 上交水粮：' + (parts.length ? parts.join('；') : '无人需要上交') + '。');
      deaths(st);
    } else P('④ 第1轮不用上交水粮。');
    // 5 火箭筒
    if (st.rockets.length) {
      for (const x of st.rockets) for (const s of living(st)) if (st.pos[s] === x.room) { const lost = hurt(st, s, 4); note(st, s, '火箭筒袭击了你所在的 ' + x.room + '，生命 -' + lost + '（现在 ' + st.hp[s] + '）。'); }
      P('⑤ 火箭筒袭击了 {r:' + st.rockets.map(x => x.room).join('、') + '}。');
      fx(st, 'rocket', '🚀 ' + st.rockets.map(x => x.room).join(' '), st.rockets.map(x => x.room));
      deaths(st);
    } else P('⑤ 本轮没有火箭筒袭击。');
    // 6 药片、酒、肾上腺素
    const six = [];
    for (const s of living(st)) {
      const u = used[s];
      const bits = [];
      u.filter(IS.pill).forEach(() => { heal(st, s, 2); bits.push('💊药片'); });
      u.filter(IS.adren).forEach(() => { st.protect[s] = st.round + 1; st.boost[s] = st.round + 1; bits.push('💉肾上腺素'); });
      let rolls = 0; u.filter(IS.wine).forEach(k => { rolls += k === 'air2' ? 2 : 1; });
      const dice = [];
      for (let i = 0; i < rolls; i++) {
        const d = R.int(6) + 1; dice.push(d);
        if (d === 1) { const lostItems = st.items[s].splice(0); st.stock[st.pos[s]].push(...lostItems); note(st, s, '酒骰到 1：所有道具卡丢在了 ' + st.pos[s] + '。'); }
        if (d === 3) st.gene[s].atk++;
        if (d === 4) st.gene[s].spd++;
        if (d === 5) st.gene[s].cap++;
        if (d === 6) heal(st, s, 2);
      }
      if (rolls) bits.push('🍷酒（骰到 ' + dice.join('、') + '）');
      if (bits.length) six.push(nm(st, s) + ' 使用了 ' + bits.join('、'));
    }
    P('⑥ ' + (six.length ? six.join('；') : '没有人使用药片、酒、肾上腺素') + '。');
    deaths(st);
    // 7 暗影复活
    const rev = all(st).filter(s => st.shadow[s] && st.drained[s] >= 2);
    rev.forEach(s => { st.shadow[s] = false; st.hp[s] = Math.min(10, st.drained[s]); st.drained[s] = 0; st.reviveImm[s] = st.round + 1; note(st, s, '你复活了！生命 ' + st.hp[s] + '，基因面板恢复，下一轮从 ' + st.pos[s] + ' 出发，下一轮不受毒气伤害、不用交水粮。'); });
    P('⑦ ' + (rev.length ? '{glow:' + rev.map(s => nm(st, s)).join('、') + ' 复活}' : '没有暗影复活') + '。');
    // 死亡者的道具进停尸间；暗影下一轮从停尸间出发
    st.stock.B701.push(...st.morguePend); st.morguePend = [];
    all(st).forEach(s => { if (st.shadow[s] && st.wasLiving[s]) st.pos[s] = 'B701'; });
    st.lastHp = st.pubHp.slice();
    st.pubHp = st.hp.slice();
    P('当前生命：' + all(st).map(s => nm(st, s) + ' ' + (st.shadow[s] ? '👻暗影' : st.hp[s])).join('，'));
    st.settle = null;
    const al = living(st);
    if (al.length === 1) return finish(st, '只剩 ' + nm(st, al[0]) + ' 存活');
    if (al.length === 0) return finish(st, '所有人都成为了暗影');
    if (st.round >= ROUNDS) return finish(st, '6轮结束');
    startRound(st);
  }

  function finish(st, why) {
    if (st.over) return;
    const allShadow = !living(st).length;
    const gold = {};
    if (!allShadow && why === '6轮结束') {
      for (const s of living(st)) { const g = st.items[s].filter(k => k === 'gold').length; if (g) { gold[s] = g; heal(st, s, g); } }
      if (Object.keys(gold).length) NMC.pub(st, '金条兑换：' + Object.keys(gold).map(s => nm(st, +s) + ' ' + gold[s] + '根').join('，') + '（每根 +1 生命，不超过10）。');
    }
    const key = s => {
      if (allShadow) return [0, st.lastHp[s], st.gene[s].atk];
      return st.shadow[s] ? [0, 0, st.gene[s].atk] : [1, st.hp[s], st.gene[s].atk];
    };
    const cmp = (a, b) => { const A = key(a), B = key(b); for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return B[i] - A[i]; return 0; };
    const rank = all(st).sort(cmp);
    const single = living(st).length === 1 && why !== '6轮结束';
    const w = single ? living(st) : rank.filter(s => cmp(s, rank[0]) === 0);
    st.over = true;
    const score = Array(st.n).fill(0); rank.forEach((s, i) => { score[s] = st.n - i; });
    st.result = { winnerLabel: w.map(s => st.names[s]).join('、') + ' 胜', reason: why + (allShadow ? '，按生前一轮的生命排名' : ''), winners: w, score,
      lines: rank.map((s, i) => '第' + (i + 1) + '名 ' + nm(st, s) + ' · ' + (st.shadow[s] ? '👻暗影' : st.hp[s] + '生命') + ' · ' + fmtGene(st.gene[s]) + ' · 金魔方 ' + (st.n - i)) };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}（' + st.result.reason + '）');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
  }

  // ---------- 视图 ----------
  G.activeSeats = function (st) {
    const k = st.phase.key;
    if (k === 'setup') return all(st);
    if (k === 'free') return all(st);
    if (k === 'turn') return st.T ? [st.T.s] : [];
    if (k === 'settle') return living(st);
    return [];
  };
  G.board = st => all(st).map(s => ({ seat: s, name: (s + 1) + '号（' + st.names[s] + '）', alive: !st.shadow[s], tags: [st.shadow[s] ? '暗影' : st.pubHp[s] + '血'] }));

  function geneOpts() { const o = []; for (let s = 1; s <= 10; s++) for (let a = 0; a <= 10 - s; a++) o.push({ id: 'setup|' + a + '|' + s + '|' + (10 - s - a), label: '⚔️' + a + ' 🏃' + s + ' 🎒' + (10 - s - a) }); return o; }

  G.view = function (st, s) {
    const ph = st.phase, k = ph.key;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: false, hint: '', compact: true, free: true };
    const me = s >= 0 && s < st.n ? s : -1;
    const T = st.T;
    const lx = { me, round: st.round, rounds: ROUNDS, phase: k, poison: st.poison.slice(), poisonDmg: POISON[Math.min(ROUNDS, Math.max(1, st.round))], report: st.report, fx: st.fx && (st.fx.seat === undefined || st.fx.seat === s) ? st.fx : null,
      players: all(st).map(t => ({ name: st.names[t], hp: st.pubHp[t], shadow: st.shadow[t], acted: st.acted.includes(t), cur: !!(T && T.s === t), order: k === 'turn' && (st.acted.includes(t) || (T && T.s === t)) ? st.order[t] : null })),
      queueLeft: k === 'turn' ? st.queue.length - st.qi : 0, airCount: st.air.length };
    v.lx = lx;
    if (me < 0) return v;
    lx.my = { hp: st.hp[me], gene: Object.assign({}, st.gene[me]), items: st.items[me].slice(), cap: cap(st, me), pos: st.pos[me], order: st.order[me], shadow: st.shadow[me], drained: st.drained[me],
      power: power(st, me), gun: hasGun(st, me), speed: st.round ? speed(st, me) : st.gene[me].spd, protect: protectedNow(st, me), boost: st.boost[me] === st.round, reviveImm: st.reviveImm[me] === st.round,
      notes: st.notes[me].slice(-12), seen: st.seenGenes[me], detox: st.detox.slice(), over: over(st, me), myPoisoned: st.pos[me] ? roomPoisoned(st, st.pos[me]) : false };
    if (st.over) return v;
    if (k === 'setup') {
      const done = st.setup[me];
      lx.setup = done || null;
      if (done) { v.locked = true; v.hint = '已确认：' + fmtGene(done.gene) + '，出生在 ' + done.room + '。等其他人。'; return v; }
      v.canAct = true; v.hint = '把10点基因分给武力、速度、负重（速度至少1），再选一个出生房间。';
      v.options = geneOpts().slice(0, 3).map(o => ({ id: o.id + '|B102', label: o.label + ' · B102' }));
      return v;
    }
    if (k === 'free') {
      v.canAct = true;
      lx.offers = st.offers.filter(o => o.from === me || o.to === me).map(o => Object.assign({}, o));
      lx.canDrop = !st.shadow[me] && (over(st, me) || CAN_DROP(st.pos[me]));
      v.earlyLabel = over(st, me) ? '先丢到负重以内' : '自由阶段结束';
      v.hint = '自由交流、交易顺位卡和道具卡。' + (over(st, me) ? '{r:你的道具超出负重，阶段结束前要丢掉多出的卡，否则系统随机丢。}' : '');
      v.options = [];
      return v;
    }
    if (k === 'turn') {
      if (!T || T.s !== me) { v.hint = st.acted.includes(me) ? '你已行动完，在会议室等候。不要和还没行动的人交流。' : '等待 ' + (T ? '顺位' + st.order[T.s] + ' ' + nm(st, T.s) : '') + ' 行动…'; return v; }
      v.canAct = true;
      lx.turn = { stage: T.stage, path: T.path.slice(), via: T.via.slice(), start: T.path[0], left: speed(st, me) - (T.path.length - 1), moves: moves(st), pend: T.pend ? Object.assign({}, T.pend) : null,
        room: roomOpts(st, me), canDrop: !st.shadow[me] && T.stage === 'room' && (CAN_DROP(st.pos[me]) || over(st, me)), voteFloors: FLOORS.filter(f => !st.poison.includes(f)), vote10: st.vote10.includes(me),
        used: Object.assign({}, T.used), air: st.pos[me] === '202' ? st.air.slice() : null, ground: st.pos[me] === '202' ? st.stock['202'].slice() : null };
      if (T.stage === 'move') {
        v.options = lx.turn.moves.map(m => ({ id: 'mv|' + m.to + '|' + m.via, label: m.to }));
        if (T.path.length > 1) v.options.push({ id: 'undo', label: '撤回一步' });
        if (T.path[T.path.length - 1] !== T.path[0]) v.options.push({ id: 'stop', label: '就停在这里' });
        v.hint = '剩余 ' + lx.turn.left + ' 步。点地图上亮起的房间一步一步走，最后点“就停在这里”。';
      } else if (T.pend) {
        if (T.pend.type === 'keep2') v.options = T.pend.list.map((x, i) => ({ id: 'keep|' + i, label: itName(x) })).concat(T.pend.list.length > 1 ? [{ id: 'keep|0,1', label: '前两张' }] : []);
        if (T.pend.type === 'gold') v.options = T.pend.list.map(x => ({ id: 'gpick|' + x, label: itName(x) }));
      } else {
        if (over(st, me)) { v.options = st.items[me].map((x, i) => ({ id: 'drop|' + i, label: '丢 ' + itName(x) })); v.hint = '{r:超出负重}，先丢掉多出的卡（会留在这个房间）。'; return v; }
        v.options = lx.turn.room.filter(o => !o.form).map(o => ({ id: o.id, label: o.label }));
        if (lx.turn.room.some(o => o.id === 'rocket')) M.ids.slice(0, 3).forEach(r => v.options.push({ id: 'rocket|' + r, label: '袭击 ' + r }));
        if (st.shadow[me]) v.options.push({ id: 'done', label: '结束行动' });
        else lx.turn.voteFloors.forEach(f => v.options.push({ id: 'vote|' + f, label: '投毒气 ' + f }));
        v.hint = st.shadow[me] ? '暗影不能用房间功能、不能投票。' : '可以使用房间功能、道具；最后投一个毒气楼层，行动就结束。';
      }
      return v;
    }
    if (k === 'settle') {
      if (st.shadow[me]) { v.hint = '暗影不用交水粮。等其他人。'; return v; }
      const done = st.settle.picks[me];
      lx.settle = { need: needFood(st, me), def: defaultPicks(st, me), done: done || null, rocket: st.rockets.map(x => x.room) };
      if (done !== undefined) { v.locked = true; v.hint = '已确认。'; return v; }
      v.canAct = true; v.options = [{ id: 'use|' + defaultPicks(st, me).join(','), label: '按默认' }];
      return v;
    }
    return v;
  };

  // ---------- 操作 ----------
  const parseIdx = (txt, n) => { if (txt === '' || txt === undefined) return []; const a = String(txt).split(',').map(Number); if (a.some(x => !Number.isInteger(x) || x < 0 || x >= n)) return null; if (new Set(a).size !== a.length) return null; return a; };
  function geneOk(a, sp, c, total) { return [a, sp, c].every(x => Number.isInteger(x) && x >= 0) && sp >= 1 && a + sp + c === total; }

  G.act = function (st, s, ids) {
    const ph = st.phase, k = ph.key;
    if (ids.length !== 1) return '一次只能做一件事';
    const raw = String(ids[0]); const a = raw.split('|'); const id = a[0];
    if (k === 'setup') {
      if (st.setup[s]) return '已确认';
      if (id !== 'setup') return '无效操作';
      const [at, sp, cp] = [+a[1], +a[2], +a[3]]; const room = a[4];
      if (!geneOk(at, sp, cp, 10)) return '10点基因要全部分完，速度至少1';
      if (!ROOMS[room]) return '请选出生房间';
      st.setup[s] = { gene: { atk: at, spd: sp, cap: cp }, room };
      ph.acts[s] = [raw];
      return null;
    }
    if (k === 'free') return freeAct(st, s, a);
    if (k === 'turn') {
      const T = st.T;
      if (!T || T.s !== s) return '还没轮到你';
      return turnAct(st, s, a);
    }
    if (k === 'settle') {
      if (st.shadow[s]) return '暗影不用操作';
      if (st.settle.picks[s] !== undefined) return '已确认';
      if (id !== 'use') return '无效操作';
      const idx = parseIdx(a[1], st.items[s].length);
      if (!idx) return '选择无效';
      if (idx.some(i => !USE_SETTLE(st.items[s][i]))) return '只有水、粮、药片、酒、肾上腺素能在结算阶段使用';
      st.settle.picks[s] = idx; ph.acts[s] = [raw];
      return null;
    }
    return '现在不能操作';
  };

  function freeAct(st, s, a) {
    const id = a[0];
    if (id === 'offer') {
      const to = +a[1];
      if (!Number.isInteger(to) || to < 0 || to >= st.n || to === s) return '对象无效';
      const gi = parseIdx(a[2] || '', st.items[s].length); if (!gi) return '给出的卡无效';
      const give = gi.map(i => st.items[s][i]);
      const want = {}; let wn = 0;
      if (a[3]) for (const p of a[3].split(',')) { const [kk, c] = p.split('*'); const c2 = +c; if (!IT[kk] || !Number.isInteger(c2) || c2 < 1 || c2 > 20) return '索要的卡无效'; want[kk] = (want[kk] || 0) + c2; wn += c2; }
      const swap = a[4] === '1';
      if (!give.length && !wn && !swap) return '交易是空的';
      if ((st.shadow[to] && give.length) || (st.shadow[s] && wn)) return '暗影不能持有道具卡';
      if (st.offers.filter(o => o.from === s).length >= 6) return '你发出的交易太多了，先撤回一些';
      st.offers.push({ id: ++st.offerSeq, from: s, to, give, want, swap });
      return null;
    }
    if (id === 'acc' || id === 'dec' || id === 'cancel') {
      const oid = +a[1]; const o = st.offers.find(x => x.id === oid);
      if (!o) return '这笔交易已经不在了';
      if (id === 'cancel') { if (o.from !== s) return '不是你的交易'; st.offers = st.offers.filter(x => x !== o); return null; }
      if (o.to !== s) return '不是给你的交易';
      if (id === 'dec') { st.offers = st.offers.filter(x => x !== o); note(st, o.from, nm(st, s) + ' 拒绝了你的交易。'); return null; }
      const hasAll = (arr, list) => { const c = arr.slice(); for (const x of list) { const i = c.indexOf(x); if (i < 0) return false; c.splice(i, 1); } return true; };
      const wantList = []; for (const kk in o.want) for (let i = 0; i < o.want[kk]; i++) wantList.push(kk);
      if (!hasAll(st.items[o.from], o.give)) { st.offers = st.offers.filter(x => x !== o); return '对方已经没有这些卡了，交易作废'; }
      if (!hasAll(st.items[s], wantList)) return '你没有对方要的这些卡';
      o.give.forEach(x => st.items[o.from].splice(st.items[o.from].indexOf(x), 1));
      wantList.forEach(x => st.items[s].splice(st.items[s].indexOf(x), 1));
      st.items[s].push(...o.give); st.items[o.from].push(...wantList);
      if (o.swap) { const t = st.order[s]; st.order[s] = st.order[o.from]; st.order[o.from] = t; }
      st.offers = st.offers.filter(x => x !== o);
      const desc = (o.give.length ? o.give.map(itName).join('、') : '') + (o.swap ? (o.give.length ? ' + ' : '') + '顺位卡' : '');
      const back = (wantList.length ? wantList.map(itName).join('、') : '') + (o.swap ? (wantList.length ? ' + ' : '') + '顺位卡' : '');
      note(st, o.from, '交易成交：你给 ' + nm(st, s) + ' ' + (desc || '无') + '，换回 ' + (back || '无') + '。');
      note(st, s, '交易成交：你从 ' + nm(st, o.from) + ' 拿到 ' + (desc || '无') + '，给出 ' + (back || '无') + '。');
      NMC.pub(st, nm(st, o.from) + ' 和 ' + nm(st, s) + ' 完成了一笔交易。');
      return null;
    }
    if (id === 'drop') {
      if (st.shadow[s]) return '暗影没有道具';
      if (!over(st, s) && !CAN_DROP(st.pos[s])) return '只能在可以抽卡的房间丢卡';
      const idx = parseIdx(a[1], st.items[s].length); if (!idx || !idx.length) return '选要丢的卡';
      idx.sort((x, y) => y - x).forEach(i => st.stock[st.pos[s]].push(st.items[s].splice(i, 1)[0]));
      return null;
    }
    return '无效操作';
  }

  function turnAct(st, s, a) {
    const T = st.T, id = a[0];
    if (T.stage === 'move') {
      if (id === 'mv') {
        const m = moves(st).find(x => x.to === a[1] && x.via === a[2]);
        if (!m) return '走不到那里';
        T.path.push(m.to); T.via.push(m.via);
        if (m.via === 'heli') T.heli = false;
        return null;
      }
      if (id === 'undo') { if (T.path.length < 2) return '还没走'; T.path.pop(); const v = T.via.pop(); if (v === 'heli') T.heli = true; return null; }
      if (id === 'stop') {
        if (T.path[T.path.length - 1] === T.path[0]) return '每轮必须移动到别的房间';
        commitMove(st);
        if (T.stage === 'done') { endTurn(st); }
        return null;
      }
      return '先移动';
    }
    if (T.pend) {
      const P = T.pend;
      if (P.type === 'keep2' && id === 'keep') {
        const idx = parseIdx(a[1], P.list.length); if (!idx || !idx.length || idx.length > 2) return '最多挑2张';
        const keep = idx.map(i => P.list[i]);
        P.list.forEach((x, i) => { if (!idx.includes(i)) st.stock[st.pos[s]].push(x); });
        st.items[s].push(...keep); T.pend = null;
        note(st, s, '你从垃圾场留下了 ' + keep.map(itName).join('、') + '。');
        return null;
      }
      if (P.type === 'gold' && id === 'gpick') {
        const x = a[1]; if (!P.list.includes(x)) return '只能挑房间里有的卡';
        const r = st.pos[s]; st.stock[r].splice(st.stock[r].indexOf(x), 1); st.items[s].push(x); T.pend = null;
        note(st, s, '你用金条在 ' + r + ' 挑走了 ' + itName(x) + '。');
        return null;
      }
      return '先完成当前选择';
    }
    if (id === 'drop') {
      if (st.shadow[s]) return '暗影没有道具';
      if (!over(st, s) && !CAN_DROP(st.pos[s])) return '只能在可以抽卡的房间丢卡';
      const idx = parseIdx(a[1], st.items[s].length); if (!idx || !idx.length) return '选要丢的卡';
      idx.sort((x, y) => y - x).forEach(i => st.stock[st.pos[s]].push(st.items[s].splice(i, 1)[0]));
      return null;
    }
    if (over(st, s)) return '先丢到负重以内';
    const ro = roomOpts(st, s);
    const allowed = x => ro.some(o => o.id === x);
    if (id === 'gene' && allowed('gene')) {
      T.used.fn = true; st.gene[s].atk++; st.gene[s].spd++; st.gene[s].cap++;
      st.seenGenes[s] = { round: st.round, list: all(st).map(t => ({ g: Object.assign({}, st.gene[t]), shadow: st.shadow[t] })) };
      note(st, s, '基因强化：你的基因现在 ' + fmtGene(st.gene[s]) + '。所有人的基因面板：' + all(st).map(t => nm(st, t) + ' ' + fmtGene(st.gene[t])).join('；'));
      return null;
    }
    if (id === 'ctl') {
      if (a[1] === 'vote' && allowed('ctl|vote')) { T.used.fn = true; st.vote10.push(s); note(st, s, '控制室：本轮你的毒气票算10票。'); return null; }
      if (a[1] === 'detox' && allowed('ctl|detox|' + a[2])) { T.used.fn = true; st.detox.push(a[2]); note(st, s, '控制室：' + a[2] + ' 已永久解毒（不会公示）。'); return null; }
      return '控制室功能不可用';
    }
    if (id === 'realloc') {
      if (!allowed('realloc')) return '这里不能重新分配';
      const g = st.gene[s], tot = g.atk + g.spd + g.cap;
      const [at, sp, cp] = [+a[1], +a[2], +a[3]];
      if (!geneOk(at, sp, cp, tot)) return '总点数要保持 ' + tot + '，速度至少1';
      T.used.fn = true; st.gene[s] = { atk: at, spd: sp, cap: cp };
      note(st, s, '操作室：基因重新分配为 ' + fmtGene(st.gene[s]) + '。');
      return null;
    }
    if (id === 'draw') {
      if (!allowed(a.join('|'))) return '不能这样抽';
      doDraw(st, s, +a[1], a[2] === '1');
      return null;
    }
    if (id === 'air') {
      if (!allowed('air')) return '这里不能领空投';
      const ai = a[1] === '' || a[1] === undefined ? -1 : +a[1];
      if (ai !== -1 && (!Number.isInteger(ai) || ai < 0 || ai >= st.air.length)) return '空投选择无效';
      const gi = parseIdx(a[2] || '', st.stock['202'].length); if (!gi) return '地上的卡选择无效';
      const add = (ai >= 0 ? 1 : 0) + gi.length;
      if (!add) return '什么都没选';
      if (gi.length && st.items[s].length + add > cap(st, s)) return '额外拿地上的卡不能超过负重';
      const got = [];
      if (ai >= 0) got.push(st.air.splice(ai, 1)[0]);
      gi.sort((x, y) => y - x).forEach(i => got.push(st.stock['202'].splice(i, 1)[0]));
      st.items[s].push(...got); T.used.fn = true;
      note(st, s, '停机坪：你拿到 ' + got.map(itName).join('、') + '。');
      return null;
    }
    if (id === 'rocket') {
      if (!allowed('rocket')) return '不能发动火箭筒';
      if (!ROOMS[a[1]]) return '选一个房间';
      T.used.rocket = true; st.rockets.push({ by: s, room: a[1] });
      note(st, s, '你用火箭筒瞄准了 ' + a[1] + '，结算时该房间每人 -4。');
      return null;
    }
    if (id === 'recycle') {
      if (!allowed('recycle')) return '不能回收';
      const i = R.int(st.consumed.length); const x = st.consumed.splice(i, 1)[0];
      st.items[s].push(x); T.used.recycle = true;
      note(st, s, '循环回收装置：你拿到了 ' + itName(x) + '。');
      return null;
    }
    if (id === 'vote') {
      if (st.shadow[s]) return '暗影不能投票';
      if (!FLOORS.includes(a[1]) || st.poison.includes(a[1])) return '这层不能投';
      st.votes[s] = a[1];
      endTurn(st);
      return null;
    }
    if (id === 'done') { if (!st.shadow[s]) return '活着的玩家要投毒气票'; endTurn(st); return null; }
    return '这里不能这样做';
  }

  G.endPhase = function (st) {
    const ph = st.phase, k = ph.key;
    if (st.over) return;
    if (k === 'setup') {
      for (const s of all(st)) {
        const d = st.setup[s] || { gene: { atk: 3, spd: 4, cap: 3 }, room: R.pick(M.ids) };
        if (!st.setup[s]) note(st, s, '你没有及时选择，系统给了 ⚔️3 🏃4 🎒3，出生在 ' + d.room + '。');
        st.gene[s] = Object.assign({}, d.gene); st.pos[s] = d.room;
      }
      return startRound(st);
    }
    if (k === 'free') return endFree(st);
    if (k === 'turn') {
      const T = st.T; if (!T) return nextTurn(st);
      const s = T.s;
      NMC.pub(st, nm(st, s) + ' 行动超时，系统替他完成。');
      if (T.stage === 'move') {
        if (T.path[T.path.length - 1] === T.path[0]) {
          T.path = [T.path[0]]; T.via = [null];
          const m = moves(st).filter(x => ['walk', 'ladder', 'bridge', 'float'].includes(x.via));
          const pick = R.pick(m.length ? m : moves(st));
          if (pick) { T.path.push(pick.to); T.via.push(pick.via); }
        }
        if (T.path.length > 1) commitMove(st);
      }
      if (T.pend && T.pend.type === 'keep2') { st.items[s].push(...T.pend.list.slice(0, 2)); st.stock[st.pos[s]].push(...T.pend.list.slice(2)); }
      T.pend = null;
      while (over(st, s)) st.stock[st.pos[s]].push(st.items[s].pop());
      return endTurn(st);
    }
    if (k === 'settle') return settleB(st);
  };

  G._t = { power, hasGun, roomPoisoned, moves, cap };
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
