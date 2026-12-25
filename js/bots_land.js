// 星城大亨的补位机器人大脑：买地、盖楼、还债、挑互坑目标、谈交易、聊天。
// 星城大亨没有隐藏信息（地契、现金都是公开的），机器人直接读公开局面。性格决定留多少现金、交易多贪、坑谁。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const BOT = NMC.bots;
  const { pick, chance, lines, reply } = BOT;
  const LG = () => NMC.games.land;
  const RESERVE = { aggro: 80, peace: 220, farm: 140, opp: 150 };
  const BUYMUL = { aggro: 1.3, peace: 1.5, farm: 1.7, opp: 1.4 };   // 想买别人的地时，愿意出到地价的几倍
  const NEEDGAIN = { aggro: 40, peace: -20, farm: 20, opp: 10 };      // 收到交易时，至少要赚多少才接受
  const RISK = { aggro: 1.0, peace: 0.3, farm: 0.7, opp: 0.5 };       // 多怕“把地给出去让对方凑齐街区”

  const sh = t => (t + 1) + '号';
  const nameOf = i => LG().lotName(i);
  const SQ = () => LG().SQ;
  const distLots = d => SQ().filter(q => q.t === 'lot' && q.d === d).map(q => q.i);
  const alive = st => [...Array(st.n).keys()].filter(t => !st.out[t]);
  const leader = st => alive(st).sort((a, b) => LG().worth(st, b) - LG().worth(st, a))[0];
  // 一块地对 s 的价值：凑齐街区的那一块最值钱；也算上“挡住别人凑齐”的价值
  function val(st, s, i, losing) {
    const q = SQ()[i];
    if (q.t === 'st') { const other = SQ().filter(x => x.t === 'st' && x.i !== i).some(x => st.own[x.i] === s); return q.p * (other ? 1.5 : 1.1); }
    const ds = distLots(q.d), mine = ds.filter(j => j !== i && st.own[j] === s).length;
    let m = 1;
    if (mine === ds.length - 1) m = losing ? 2.8 + st.hs[i] * 0.5 : 2.3;
    else if (mine > 0) m = losing ? 1.25 : 1.4;
    const others = {}; ds.forEach(j => { const o = st.own[j]; if (j !== i && o !== null && o !== s) others[o] = (others[o] || 0) + 1; });
    if (Object.values(others).some(c => c === ds.length - 1)) m += 0.6; // 不让对手凑齐
    return Math.round(q.p * m * (st.mort[i] ? 0.6 : 1));
  }
  // 交易对 s 来说赚多少（s 是 to 一方时 side='to'）
  function gainOf(st, s, o, side, P) {
    const getL = side === 'to' ? o.gl : o.wl, giveL = side === 'to' ? o.wl : o.gl;
    const getC = side === 'to' ? o.gc - o.wc : o.wc - o.gc;
    const getT = side === 'to' ? o.gt - o.wt : o.wt - o.gt;
    const other = side === 'to' ? o.from : o.to;
    let g = getL.reduce((a, i) => a + val(st, s, i), 0) - giveL.reduce((a, i) => a + val(st, s, i, true), 0) + getC + getT * 70;
    // 给出去的地会让对方凑齐街区：额外的风险
    giveL.forEach(i => { const q = SQ()[i]; if (q.t === 'lot') { const ds = distLots(q.d); if (ds.every(j => j === i || st.own[j] === other)) g -= q.p * (RISK[P] === undefined ? 0.8 : RISK[P]); } });
    return Math.round(g);
  }
  const offerStr = (to, gl, gc, gt, wl, wc, wt) => ['offer', to, gl.join(','), gc || 0, gt || 0, wl.join(','), wc || 0, wt || 0].join('|');
  const round10 = x => Math.max(10, Math.round(x / 10) * 10);
  const mem0 = C => { const m = C.mem; m.ally = m.ally || {}; m.grudge = m.grudge || {}; m.tried = m.tried || {}; m.loan = m.loan || {}; m.answered = m.answered || {}; return m; };
  // mem 里 q / replies 每个阶段会清空，长期记忆放在 M.mem 的其他键上（ctx 不会清）

  const LA = Object.assign({}, BOT.BR.any);

  // ---------- 出手 ----------
  LA.act = function (C) {
    const st = C.st, s = C.s, v = C.v, mem = mem0(C), P = C.pk;
    if (st.out[s]) return null;
    // 1) 回应发给我的交易
    const inc = st.offers.find(o => o.to === s && !mem.answered[o.id]);
    if (inc) {
      mem.answered[inc.id] = true;
      const g = gainOf(st, s, inc, 'to', P);
      let need = NEEDGAIN[P];
      if (mem.ally[inc.from]) need -= 40;
      if (mem.grudge[inc.from]) need += 60 * mem.grudge[inc.from];
      if (P === 'aggro' && !C.W.mind(inc.from) && chance(C.P.wary)) need += 40;
      if (P === 'opp' && inc.from === leader(st)) need -= 40; // 墙头草：巴结领先的人
      if (P === 'opp' && LG().worth(st, inc.from) < LG().worth(st, s) * 0.6) need += 40; // 落井下石
      const cashAfter = st.cash[s] - inc.wc + inc.gc;
      const human = !C.W.mind(inc.from);
      if (g >= need && cashAfter >= 0) {
        say(C, inc.from, pick(lines(P, { aggro: ['行，这笔我接了。', '成交。别后悔。'], peace: ['可以，合作愉快！', '没问题，成交~'], farm: ['嗯，收了。', '可以。'], opp: ['成交成交！跟着你有肉吃。', '好说好说，接了。'] })), human);
        return ['acc|' + inc.id];
      }
      // 不划算：拒绝，差得不多就还个价
      const short = need - g;
      say(C, inc.from, pick(lines(P, { aggro: ['就这？不换。', '想得美。'], peace: ['这个我有点亏，不好意思~', '再加一点我就答应。'], farm: ['不换。', '不划算。'], opp: ['这价……再想想吧。', '不行不行，你也太会算了。'] })), human);
      mem.lastCounter = mem.lastCounter || {};
      const recent = mem.lastCounter[inc.from] !== undefined && st.turnNo - mem.lastCounter[inc.from] < 6;
      if (short > 0 && short < 400 && !st.out[inc.from] && !recent && chance(0.7)) {
        mem.lastCounter[inc.from] = st.turnNo;
        const add = round10(short + 20);
        const o = Object.assign({}, inc);
        // 我是收方：让对方多给钱，或少要我的钱
        let wc = o.wc, gc = o.gc;
        if (gc + add <= st.cash[o.from]) gc += add; else wc = Math.max(0, wc - add);
        const counter = offerStr(o.from, o.wl, wc, o.wt, o.gl, gc, o.gt);
        if (LG().validOffer(st, { from: s, to: o.from, gl: o.wl, gc: wc, gt: o.wt, wl: o.gl, wc: gc, wt: o.gt }) === null && (o.wl.length || o.gl.length)) {
          (C.mem.q = C.mem.q || []).push(counter);
          say(C, o.from, '这样吧，' + (gc > o.gc ? '你再加 ' + (gc - o.gc) : '我少给 ' + (o.wc - wc)) + '，我发个交易给你。', human);
        }
      }
      return ['dec|' + inc.id];
    }
    // 2) 不是我的回合：偶尔主动谈交易
    if (!v.myTurn) return propose(C) || null;
    // 等骰子滚完、棋子走完再动手（3D 骰子大约要两三秒）
    if (st.ev && st.ev.dice && st.ev.id !== mem.evSeen) { mem.evSeen = st.ev.id; mem.waitUntil = C.now + 3200; }
    if (mem.waitUntil && C.now < mem.waitUntil) return null;
    const step = st.step, cash = st.cash[s], res = RESERVE[P];
    if (step === 'jail') return [cash >= LG().BAIL && (cash > 300 + res || st.round >= st.maxRound - 1) ? 'bail' : 'wait'];
    if (step === 'roll' || step === 'end') {
      const m = manage(C); if (m) return m;
      if (step === 'end') { const p = propose(C); if (p) return p; }
      return [step];
    }
    if (step === 'buy') {
      const q = SQ()[st.pos[s]], vv = val(st, s, q.i);
      const keep = vv > q.p * 1.5 ? 0 : P === 'farm' ? res * 0.6 : res;
      return [cash - q.p >= keep ? 'buy' : 'skip'];
    }
    if (step === 'pick') return [pickTarget(C)];
    if (step === 'debt') {
      const h = SQ().filter(q => st.own[q.i] === s && st.hs[q.i] > 0).sort((a, b) => a.h - b.h)[0];
      if (h) return ['sell|' + h.i];
      const ms = (v.options || []).filter(o => o.id.startsWith('mort|')).map(o => +o.id.split('|')[1]).sort((a, b) => val(st, s, a, true) - val(st, s, b, true));
      if (ms.length) return ['mort|' + ms[0]];
      return ['bankrupt'];
    }
    return null;
  };
  // 保险：发出去之前先自己验一遍，不合法的操作不发（免得被游戏拒绝、卡一下）
  LA.legal = function (C, ids) {
    const st = C.st, s = C.s, v = C.v;
    if (!ids || ids.length !== 1 || st.over || st.out[s]) return false;
    const a = String(ids[0]).split('|'), id = a[0];
    if (id === 'offer') {
      const L = x => (x ? String(x).split(',').filter(Boolean).map(Number) : []);
      const o = { from: s, to: +a[1], gl: L(a[2]), gc: +a[3] || 0, gt: +a[4] || 0, wl: L(a[5]), wc: +a[6] || 0, wt: +a[7] || 0 };
      if (!(o.to >= 0 && o.to < st.n) || o.to === s) return false;
      if (o.gc && o.wc) { const d = o.gc - o.wc; if (d > 0) { o.gc = d; o.wc = 0; } else { o.wc = -d; o.gc = 0; } }
      if (!o.gl.length && !o.wl.length && !o.gc && !o.wc && !o.gt && !o.wt) return false;
      if (LG().validOffer(st, o)) return false;
      return st.offers.filter(x => x.from === s && x.to !== o.to).length < 4;
    }
    if (id === 'acc' || id === 'dec' || id === 'cancel') {
      const o = st.offers.find(x => x.id === +a[1]);
      if (!o) return false;
      if (id === 'cancel') return o.from === s;
      if (o.to !== s) return false;
      return id === 'dec' || !LG().validOffer(st, o);
    }
    if (!v.myTurn) return false;
    return (v.options || []).some(o => o.id === ids[0] && !o.disabled);
  };
  // 自己的回合里万一想做的事不合法，就退回一个一定合法的选项
  LA.fallback = function (C) {
    const opts = (C.v.options || []).filter(o => !o.disabled).map(o => o.id);
    if (!C.v.myTurn || !opts.length) return null;
    for (const id of ['wait', 'skip', 'end', 'roll', 'back']) if (opts.includes(id)) return [id];
    return C.st.step === 'debt' ? [opts.find(x => /^(sell|mort)/.test(x)) || 'bankrupt'] : [opts[0]];
  };
  // 盖楼、赎回
  function manage(C) {
    const st = C.st, s = C.s, res = RESERVE[C.pk], cash = st.cash[s];
    const opts = (C.v.options || []).map(o => o.id);
    const builds = opts.filter(x => x.startsWith('build|')).map(x => +x.split('|')[1]).sort((a, b) => SQ()[b].r0 - SQ()[a].r0 || st.hs[a] - st.hs[b]);
    if (builds.length && cash - SQ()[builds[0]].h >= res * (C.pk === 'farm' ? 0.7 : 1)) return ['build|' + builds[0]];
    const red = opts.filter(x => x.startsWith('redeem|')).map(x => +x.split('|')[1]).sort((a, b) => val(st, s, b) - val(st, s, a));
    if (red.length && cash - SQ()[red[0]].p * 0.55 >= res * 2) return ['redeem|' + red[0]];
    return null;
  }
  function pickTarget(C) {
    const st = C.st, s = C.s, v = C.v, mem = mem0(C), P = C.pk;
    const ok = (v.options || []).filter(o => o.id !== 'back');
    if (!ok.length) return 'back';
    const score = t => {
      let x = LG().worth(st, t) / 100;
      if (mem.grudge[t]) x += 30 * mem.grudge[t];
      if (mem.ally[t]) x -= 40;
      if (P === 'aggro' && !C.W.mind(t)) x += 15 * C.P.wary;
      if (P === 'opp') x = t === leader(st) ? -20 : 40 - LG().worth(st, t) / 100; // 墙头草：不惹老大，专坑弱的
      return x;
    };
    const k = st.card;
    if (k === 'report' || k === 'steal') return ok.slice().sort((a, b) => score(+b.id.split('|')[1]) - score(+a.id.split('|')[1]))[0].id;
    if (k === 'demolish') return ok.slice().sort((a, b) => { const i = +a.id.split('|')[1], j = +b.id.split('|')[1]; return score(st.own[j]) * 10 + SQ()[j].r0 - score(st.own[i]) * 10 - SQ()[i].r0; })[0].id;
    if (k === 'swap') {
      if (st.swapA === null) return ok.slice().sort((a, b) => val(st, s, +a.id.split('|')[1], true) - val(st, s, +b.id.split('|')[1], true))[0].id;
      return ok.slice().sort((a, b) => val(st, s, +b.id.split('|')[1]) - val(st, s, +a.id.split('|')[1]))[0].id;
    }
    return pick(ok).id;
  }
  // 主动发交易：差一块凑齐街区时去买；买不起就拿对方想要的地来换
  function propose(C) {
    const st = C.st, s = C.s, mem = mem0(C), P = C.pk;
    if (C.mem.q && C.mem.q.length) return [C.mem.q.shift()];
    if (st.offers.some(o => o.from === s)) return null;
    if (mem.nextProp && st.turnNo < mem.nextProp) return null;
    mem.nextProp = st.turnNo + 2 + R.int(3);
    if (!chance(0.35 + 0.4 * C.P.greed)) return null;
    const cands = [];
    for (let d = 0; d < LG().DIST.length; d++) {
      const ds = distLots(d), mine = ds.filter(j => st.own[j] === s);
      if (mine.length !== ds.length - 1) continue;
      const i = ds.find(j => st.own[j] !== s), t = st.own[i];
      if (t === null || st.out[t] || !LG().tradable(st, i)) continue;
      cands.push({ i, t });
    }
    // 没有差一块的，就收一块“同街区、对方手里只有这一块”的地，慢慢凑
    if (!cands.length) for (let d = 0; d < LG().DIST.length; d++) {
      const ds = distLots(d);
      if (!ds.some(j => st.own[j] === s)) continue;
      ds.forEach(j => { const t = st.own[j]; if (t !== null && t !== s && !st.out[t] && LG().tradable(st, j) && ds.filter(k => st.own[k] === t).length === 1) cands.push({ i: j, t, slow: true }); });
    }
    const st2 = SQ().filter(q => q.t === 'st');
    if (st2.some(q => st.own[q.i] === s)) st2.forEach(q => { const t = st.own[q.i]; if (t !== null && t !== s && !st.out[t]) cands.push({ i: q.i, t }); });
    if (!cands.length) return null;
    const { i, t, slow } = pick(cands);
    const key = i + '|' + t, tries = mem.tried[key] || 0;
    if (tries >= 4) return null;
    mem.tried[key] = tries + 1;
    const q = SQ()[i], human = !C.W.mind(t);
    let price = round10(q.p * (BUYMUL[P] - (slow ? 0.15 : 0) + 0.2 * tries));
    let off;
    // 对方也差我手里的一块就凑齐：直接互换，差价补现金
    const mutual = LG().LOTS.filter(j => st.own[j] === s && LG().tradable(st, j) && SQ()[j].t === 'lot' && distLots(SQ()[j].d).every(k => k === j || st.own[k] === t));
    if (mutual.length && chance(0.75)) {
      const j = mutual[0], diff = round10(Math.max(0, SQ()[i].p - SQ()[j].p));
      off = offerStr(t, [j], diff > 10 ? Math.min(diff, st.cash[s]) : 0, 0, [i], 0, 0);
      say(C, t, pick(lines(P, { aggro: ['你缺' + nameOf(j) + '，我缺' + nameOf(i) + '，换不换？'], peace: ['我们都差一块：我的' + nameOf(j) + '换你的' + nameOf(i) + '，一起凑齐吧~'], farm: [nameOf(j) + '换' + nameOf(i) + '，两边都凑齐。'], opp: ['双赢！' + nameOf(j) + '换' + nameOf(i) + '，交易发你了。'] })), human || chance(0.5));
      return [off];
    }
    if (st.cash[s] - price >= RESERVE[P] * 0.5) off = offerStr(t, [], price, 0, [i], 0, 0);
    else {
      // 钱不够：找一块对方更想要的地换
      const mine = LG().LOTS.filter(j => st.own[j] === s && LG().tradable(st, j)).sort((a, b) => (val(st, t, b) - val(st, s, b, true)) - (val(st, t, a) - val(st, s, a, true)));
      if (!mine.length) return null;
      const j = mine[0];
      const diff = Math.max(0, round10(SQ()[i].p - SQ()[j].p));
      off = offerStr(t, [j], Math.min(diff, Math.max(0, st.cash[s] - 50)), 0, [i], 0, 0);
      price = null;
      say(C, t, pick(lines(P, { aggro: ['我拿' + nameOf(j) + '换你的' + nameOf(i) + '，痛快点。'], peace: ['商量个事：我的' + nameOf(j) + '换你的' + nameOf(i) + '好不好？交易发你了~'], farm: ['' + nameOf(j) + '换' + nameOf(i) + '，看看。'], opp: ['好兄弟，' + nameOf(j) + '换' + nameOf(i) + '，咱俩都不亏！'] })), human);
      return [off];
    }
    say(C, t, pick(lines(P, { aggro: [nameOf(i) + '，¥' + price + '，卖不卖？', '你那块' + nameOf(i) + '我要了，¥' + price + '。'], peace: ['你好呀，' + nameOf(i) + '能卖我吗？出 ¥' + price + '，交易发你了~', '我差' + nameOf(i) + '就凑齐了，¥' + price + ' 行吗？'], farm: [nameOf(i) + '，¥' + price + '。', '出 ¥' + price + ' 收' + nameOf(i) + '。'], opp: ['大佬，' + nameOf(i) + '让给我呗，¥' + price + '！', '¥' + price + ' 买' + nameOf(i) + '，够意思吧？'] })), human || chance(0.5));
    return [off];
  }
  // 说话：对真人私聊，对机器人公开（让真人看热闹）
  function say(C, t, text, priv) {
    if (!C.talkPhase || !text) return;
    if (!C.mem.replies) C.mem.replies = [];
    reply(C, (priv ? '' : sh(t) + '，') + text, priv ? t : null);
  }

  // ---------- 聊天 ----------
  LA.opener = function (C, i) {
    if (i > 0) return null;
    const st = C.st, s = C.s, P = C.pk, mem = mem0(C);
    if (st.out[s]) return null;
    const L = st.lastTurn || [];
    for (const e of L) {
      if ((e.k === 'report' || e.k === 'steal' || e.k === 'demolish' || e.k === 'swap') && e.t === s) {
        mem.grudge[e.s] = (mem.grudge[e.s] || 0) + 1;
        return { text: sh(e.s) + pick(lines(P, { aggro: ['，你给我等着，这仇我记下了。', '，敢坑我？下回让你好看。'], peace: ['……你怎么专挑我呀，下次手下留情。', '，好吧，我记住了哦。'], farm: ['，行。', '，记住了。'], opp: ['，坑我？你也小心点，大家都看着呢。', '！大家看到没，' + sh(e.s) + '最会坑人。'] })) };
      }
      if (e.k === 'pay' && e.why === 'rent' && e.to === s && e.amt >= 60 && chance(0.5 + C.P.talk * 0.4)) return { text: pick(lines(P, { aggro: ['¥' + e.amt + '，谢了。', '下次再来送钱。'], peace: ['谢谢' + sh(e.from) + '光临~', '不好意思啦' + sh(e.from) + '，收了 ¥' + e.amt + '。'], farm: ['收租 ¥' + e.amt + '。', '嗯，进账。'], opp: ['多谢惠顾！' + sh(e.from) + '常来啊~', '¥' + e.amt + ' 到手，舒服。'] })) };
      if (e.k === 'pay' && e.why === 'rent' && e.from === s && e.amt >= 80 && chance(0.4 + C.P.talk * 0.4)) return { text: pick(lines(P, { aggro: [sh(e.to) + '你等着，迟早收回来。', '¥' + e.amt + '？抢钱啊。'], peace: ['心疼……¥' + e.amt + ' 没了。', sh(e.to) + '能不能打个折呀~'], farm: ['……', '亏了。'], opp: ['交就交，' + sh(e.to) + '大佬罩着我点。', '¥' + e.amt + '……谁来借我点钱。'] })) };
      if (e.k === 'decline' && e.t === s && chance(0.5)) return { text: pick(lines(P, { aggro: [sh(e.s) + '真小气。'], peace: ['没关系，下次再谈~'], farm: ['算了。'], opp: [sh(e.s) + '，你会后悔的。'] })) };
    }
    const ld = leader(st);
    if (ld !== s && st.round >= 3 && chance(0.05 * C.P.talk) && !(C.W.ldTalk >= st.turnNo - 3)) {
      C.W.ldTalk = st.turnNo;
      return { text: pick(lines(P, { aggro: [sh(ld) + '钱太多了，大家别跟他交易！'], peace: [sh(ld) + '领先好多，大家注意一下~'], farm: ['别光盯着我，' + sh(ld) + '才是最有钱的。'], opp: [sh(ld) + '大佬，有什么好事带上我！'] })) };
    }
    const debtor = Object.keys(mem.loan).find(t => mem.loan[t] > 0 && !st.out[t]);
    if (debtor !== undefined && chance(0.15)) return { text: sh(+debtor) + '，借你的 ¥' + mem.loan[debtor] + ' 记得还我啊。', to: C.W.mind(+debtor) ? null : +debtor };
    return null;
  };
  LA.note = function () {};
  // 选项发言里的交易请求（a: trade，want=想买的地，give=想卖的地，n=价钱/10；只有 n 就是借钱）
  LA.meta = function (C, m) {
    const A = m.meta; if (!A || A.a !== 'trade') return false;
    const st = C.st, s = C.s, P = C.pk, mem = mem0(C);
    if (st.out[s] || m.s === s) return true;
    const want = A.want !== undefined ? +A.want : null, give = A.give !== undefined ? +A.give : null;
    const price = Number.isInteger(A.n) ? A.n * 10 : 0;
    const priv = m.to === s;
    const human = !C.W.mind(m.s);
    const lots = LG().LOTS;
    const okLot = i => i !== null && lots.includes(i);
    const claim = C.W.claim || (C.W.claim = {});
    const go = (text, off) => reply(C, text, priv ? m.s : null, null, off ? { fn: () => { if (!st.over && LA.legal(Object.assign({}, C, { v: C.g.view(st, s) }), [off])) C.W.act(s, [off]); } } : null);
    if (okLot(want)) {
      if (st.own[want] !== s) { if (priv) reply(C, nameOf(want) + '不是我的' + (st.own[want] !== null ? '，是' + sh(st.own[want]) + '的' : '') + '。', m.s); return true; }
      if (!LG().tradable(st, want)) { go('那块盖着楼呢，不卖。'); return true; }
      const myGive = okLot(give) && st.own[give] === m.s ? [give] : [];
      const o = { from: m.s, to: s, gl: myGive, gc: price, gt: 0, wl: [want], wc: 0, wt: 0 };
      let g = gainOf(st, s, o, 'to', P), need = NEEDGAIN[P] + (mem.grudge[m.s] ? 80 : 0) - (mem.ally[m.s] ? 30 : 0);
      if (g >= need) { go(pick(lines(P, { aggro: ['行，卖你。交易发过去了。'], peace: ['可以呀，交易发你了，点接受就行~'], farm: ['可以，发你了。'], opp: ['成交！交易已经发你了。'] })), offerStr(m.s, [want], 0, 0, myGive, price, 0)); return true; }
      const ask = round10(price + (need - g) + 20);
      if (!myGive.length && ask <= st.cash[m.s] + 200 && ask < SQ()[want].p * 4) { go(pick(lines(P, { aggro: ['¥' + price + '？少说也得 ¥' + ask + '。我按这个价发你了。'], peace: ['¥' + price + ' 有点低，¥' + ask + ' 的话可以，我发你交易~'], farm: ['¥' + ask + '。发你了。'], opp: ['¥' + ask + '，不还价，交易发你了。'] })), offerStr(m.s, [want], 0, 0, [], ask, 0)); return true; }
      go(pick(lines(P, { aggro: ['不卖。'], peace: ['这块对我很重要，不好意思~'], farm: ['不卖。'], opp: ['现在不卖，等我想想。'] })));
      return true;
    }
    if (okLot(give)) {
      if (st.own[give] !== m.s) return true;
      if (!priv && (claim[m.id] || 0) >= 1) return true;
      const o = { from: m.s, to: s, gl: [give], gc: 0, gt: 0, wl: [], wc: price, wt: 0 };
      const g = gainOf(st, s, o, 'to', P), need = NEEDGAIN[P] - (mem.ally[m.s] ? 30 : 0);
      if (!priv && g < need) return true;
      claim[m.id] = (claim[m.id] || 0) + 1;
      if (g >= need && st.cash[s] - price >= 0) { go(pick(lines(P, { aggro: ['我要了，交易发你了。'], peace: ['我要！交易发你了~'], farm: ['收了，发你了。'], opp: ['我收！发你了。'] })), offerStr(m.s, [], price, 0, [give], 0, 0)); return true; }
      const bid = round10(Math.min(st.cash[s] - RESERVE[P] * 0.5, price - (need - g)));
      if (bid >= SQ()[give].p * 0.5) { go('¥' + price + ' 贵了，¥' + bid + ' 我就要，交易发你了。', offerStr(m.s, [], bid, 0, [give], 0, 0)); return true; }
      go(pick(lines(P, { aggro: ['不要。'], peace: ['谢谢，不过我不太需要~'], farm: ['不要。'], opp: ['太贵了，不要。'] })));
      return true;
    }
    if (price > 0 && !okLot(give) && !okLot(want)) { // 借钱
      if (!priv) { if ((claim[m.id] || 0) >= 1 || C.P.help < 0.5) return true; claim[m.id] = 1; }
      const yes = st.cash[s] - price >= RESERVE[P] && (chance(C.P.help) || mem.ally[m.s]) && !mem.grudge[m.s];
      if (yes) { mem.loan[m.s] = (mem.loan[m.s] || 0) + price; go(pick(lines(P, { aggro: ['借你 ¥' + price + '，记得还。'], peace: ['好，¥' + price + ' 借你，交易发你了，不急着还~'], farm: ['……借你，要还的。'], opp: ['借！以后发达了别忘了我。'] })), offerStr(m.s, [], price, 0, [], 0, 0)); return true; }
      go(pick(lines(P, { aggro: ['自己想办法。'], peace: ['我手头也紧，不好意思呀~'], farm: ['没钱。'], opp: ['借钱？等你翻身了再说。'] })));
      return true;
    }
    return true;
  };
  LA.hear = function (C, m, it, tg, priv) {
    const st = C.st, s = C.s, P = C.pk, mem = mem0(C);
    if (C.W.mind(m.s)) return null; // 机器人之间靠真正的交易来回，不在聊天里没完没了
    if (it.includes('ally')) {
      const yes = P === 'peace' || (P === 'opp' && m.s === leader(st)) || (P === 'farm' && chance(0.6)) || (P === 'aggro' && chance(0.2));
      if (yes) mem.ally[m.s] = true;
      return yes ? pick(lines(P, { aggro: ['行，暂时不坑你。'], peace: ['好呀，我们互相照应，交易给你算便宜点~'], farm: ['可以，互不打扰。'], opp: ['跟着大佬混！'] })) : pick(lines(P, { aggro: ['结盟？我只信现金。'], farm: ['各玩各的吧。'], opp: ['看你表现。'], peace: ['好呀~'] }));
    }
    if (it.includes('threat')) { mem.grudge[m.s] = (mem.grudge[m.s] || 0) + 1; return null; }
    if (it.includes('where') || it.includes('ident')) {
      const want = [];
      for (let d = 0; d < LG().DIST.length; d++) { const ds = distLots(d); if (ds.filter(j => st.own[j] === s).length >= 1) ds.forEach(j => { if (st.own[j] !== s && st.own[j] !== null) want.push(j); }); }
      if (!want.length) return pick(lines(P, { aggro: ['不告诉你。'], peace: ['我现在还没特别想要的~'], farm: ['没有。'], opp: ['有好地我都要！'] }));
      const j = pick(want);
      return P === 'aggro' && chance(0.5) ? '不告诉你。' : '我想要' + nameOf(j) + '（' + sh(st.own[j]) + '的），谁卖我？';
    }
    if (it.includes('trade')) return pick(lines(P, { aggro: ['想换什么直接发交易，别磨叽。'], peace: ['可以呀，点「交易」发给我，我看看~'], farm: ['发交易来看看。'], opp: ['有好处就谈，发交易吧。'] }));
    return null;
  };
  LA.holdEnd = () => false;
  BOT.BR.land = LA;
})(typeof window !== 'undefined' ? window : globalThis);
