// 补位机器人：禁闭逃杀、森林之战的专用大脑（自由阶段会聊天、谈交易/结盟，说过的话会影响之后的行动）
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const BOT = NMC.bots;
  const { pick, chance, lines, reply } = BOT;
  const BR = BOT.BR;

  // =====================================================================
  // 禁闭逃杀
  // =====================================================================
  const LD = Object.assign({}, BR.any);
  const IT_ALIAS = [['shotgun', /霰弹/], ['mask', /面具|防毒/], ['adren', /肾上腺|肾上/], ['rocket', /火箭/], ['bag', /口袋|次元/], ['recycler', /回收装置|循环/],
    ['pill', /药/], ['wine', /酒/], ['gold', /金条|金子/], ['knife', /刀/], ['pistol', /手枪|枪/], ['rope', /绳/], ['water', /水(?!塔)/], ['food', /粮|食物|面包|吃的/], ['trash', /垃圾/]];
  const itemsIn = text => { const out = []; const seen = new Set(); IT_ALIAS.forEach(([k, re]) => { const m = re.exec(text); if (m && !seen.has(k)) { seen.add(k); out.push({ k, at: m.index }); } }); return out.sort((a, b) => a.at - b.at).map(x => x.k); };
  const LG = () => NMC.games.lockdown;
  const IN = k => (LG().IT[k] ? LG().IT[k][0] + LG().IT[k][1] : k);
  const isW = k => k === 'water' || k === 'air3', isF = k => k === 'food' || k === 'air3';
  const RN = r => { const R0 = LG().M.ROOMS[r]; return r + (R0 && R0.name ? '（' + R0.name + '）' : ''); };

  function myLx(C) { const v = C.v || C.g.view(C.st, C.s); return v.lx; }
  // 还要交几轮水粮
  function foodNeed(st) { return Math.max(0, 6 - Math.max(st.round, 1) + (st.round >= 2 ? 1 : 0)); }
  function val(C, k, my) {
    const st = C.st, pk = C.pk;
    my = my || myLx(C).my;
    const nw = my.items.filter(isW).length, nf = my.items.filter(isF).length, need = Math.min(2, foodNeed(st));
    const base = { water: nw < need ? 6 : 2, food: nf < need ? 6 : 2, air3: nw < need || nf < need ? 8 : 4, pill: 3, air6: 3, adren: 3, air5: 3, wine: 2, air2: 3, gold: 3, knife: 3, pistol: 4, air4: 4, shotgun: 5, air1: 4, rope: 2, mask: st.poison.length ? 5 : 3, rocket: 3, bag: 3, recycler: 2, trash: 0 }[k];
    let x = base === undefined ? 1 : base;
    if (pk === 'aggro' && ['knife', 'pistol', 'air4', 'shotgun', 'air1', 'rocket'].includes(k)) x += 3;
    if (pk === 'farm' && ['gold', 'bag', 'recycler', 'pill', 'air6', 'water', 'food'].includes(k)) x += 2;
    if (pk === 'peace' && ['mask', 'pill', 'air6'].includes(k)) x += 1;
    return x;
  }
  const strongest = (st, me) => { const l = st.pubHp.map((h, t) => ({ h, t })).filter(x => x.t !== me && !st.shadow[x.t]); l.sort((a, b) => b.h - a.h); return l.length ? l[0].t : null; };
  const weakest = (st, me) => { const l = st.pubHp.map((h, t) => ({ h, t })).filter(x => x.t !== me && !st.shadow[x.t]); l.sort((a, b) => a.h - b.h); return l.length ? l[0].t : null; };
  LD.ref = (st, t) => (t + 1) + '号';

  // 每轮的计划：去哪个房间、投哪层毒
  function plan(C) {
    const st = C.st, mem = C.mem, M = LG().M, s = C.s;
    mem.plan = mem.plan || {};
    if (mem.plan.round === st.round && mem.plan.room) return mem.plan;
    const lx = myLx(C), my = lx.my;
    const pois = r => r !== '202' && !(st.detox || []).includes(r) && (r === 'B501' ? st.poison.includes('B4') && st.poison.includes('B5') : st.poison.includes(M.ROOMS[r].floor));
    const safe = r => r !== '102' && (!pois(r) || my.items.includes('mask'));
    const nw = my.items.filter(isW).length, nf = my.items.filter(isF).length;
    const claims = mem.claims || {};
    const lead = strongest(st, s), wk = weakest(st, s);
    const human = t => !C.W.mind(t);
    // 我够不够强：有枪或武力≥6 就敢去人多的地方
    const strong = my.gun || my.power >= 6 || (C.pk === 'aggro' && my.power >= 5);
    const busy = ['B501', '101', 'B505', 'B107'];
    const claimed = Object.entries(claims).filter(([t]) => +t !== s && !st.shadow[+t]).map(([t, r]) => ({ t: +t, r }));
    let wish;
    if (my.shadow) {
      // 暗影：去活人最可能在的地方吸血
      wish = (claimed.find(x => x.t === lead) || pick(claimed) || {}).r || pick(busy);
    } else if (st.round >= 2 && (nw < 1 || nf < 1) && C.pk !== 'aggro') wish = nw < 1 ? '101' : 'B505';
    else if (C.pk === 'aggro') {
      if (!strong) wish = 'B107';
      else { const prey = claimed.filter(x => human(x.t) || x.t === lead).concat(claimed); wish = prey.length ? prey[0].r : pick(busy); }
    } else if (C.pk === 'peace') wish = pick(['B301', '202', 'B601', 'B206'].filter(r => !claimed.some(x => x.r === r))) || 'B301';
    else if (C.pk === 'farm') wish = st.round === 1 ? pick(['B501', '201']) : pick(['B206', '201', 'B503', 'B601', 'B301'].filter(r => !claimed.some(x => x.r === r))) || 'B206';
    else { // 墙头草：强就去落井下石，弱就跟着领先的人（但不进同一间）
      const prey = claimed.find(x => x.t === wk);
      wish = strong && prey ? prey.r : pick(['B107', 'B501', '101', 'B505'].filter(r => !claimed.some(x => x.r === r && st.pubHp[x.t] >= st.pubHp[s]))) || 'B107';
    }
    if (!strong && claimed.some(x => x.r === wish && C.pk !== 'aggro')) wish = pick(['B206', 'B601', 'B301', '201', 'B503'].filter(r => !claimed.some(x => x.r === r))) || wish;
    if (mem.avoid && mem.avoid.includes(wish) && C.pk !== 'aggro') wish = pick(['B301', 'B601', 'B206', '201'].filter(r => !mem.avoid.includes(r))) || wish;
    if (!safe(wish)) wish = pick(M.ids.filter(safe).filter(r => M.ROOMS[r].name)) || pick(M.ids.filter(safe)) || wish;
    if (wish === my.pos) wish = pick(M.SIDE[wish].concat(M.LAD[wish]).filter(safe)) || pick(M.SIDE[wish].concat(M.LAD[wish])) || wish;
    // 投毒：不投自己要去的那层
    const myF = M.ROOMS[wish].floor;
    const free = M.FLOORS.filter(f => !st.poison.includes(f) && f !== myF && !(wish === 'B501' && f === 'B4'));
    const fOf = r => M.ROOMS[r] && M.ROOMS[r].floor;
    const w = {}; free.forEach(f => { w[f] = R.int(10) / 100; });
    claimed.forEach(({ t, r }) => {
      const f = fOf(r); if (!free.includes(f)) return;
      if (mem.ally && mem.ally[t] && C.pk !== 'opp') { w[f] -= 3; return; }
      let x = 1;
      const RR = BOT.rel(C, t); x += RR.lied + (RR.betrayed ? 2 : 0) - (RR.kept > 0 && C.pk === 'peace' ? 1 : 0);
      if (t === lead) x += C.pk === 'opp' && st.pubHp[lead] > st.pubHp[s] ? -1 : 2; // 大家都想压领先的人；墙头草不敢
      if (t === wk && C.pk === 'opp') x += 3; // 墙头草落井下石
      if (human(t) && C.pk === 'aggro') x += 2 * BOT.PERSONAS.aggro.wary;
      w[f] += C.pk === 'peace' ? -x : x;
    });
    const vote = free.slice().sort((a, b) => w[b] - w[a])[0];
    mem.plan = { round: st.round, room: wish, vote: vote || pick(free) };
    // 对外说的版本：诚实的说真话，不诚实的编一个（编的通常是人多危险的房间，把人吓走或引过去）
    const fake = pick(M.ids.filter(r => r !== wish && r !== '102' && M.ROOMS[r].name));
    mem.plan.sayRoom = chance(C.P.honest) ? wish : fake;
    mem.plan.sayVote = chance(C.P.honest) ? mem.plan.vote : pick(free.filter(f => f !== mem.plan.vote)) || mem.plan.vote;
    return mem.plan;
  }

  LD.opener = function (C, i) {
    const st = C.st, s = C.s, lx = myLx(C), my = lx.my, pk = C.pk, mem = C.mem;
    if (!lx || !my) return null;
    const p = plan(C);
    const others = [...Array(st.n).keys()].filter(t => t !== s);
    const hum = others.filter(t => !C.W.mind(t));
    if (my.shadow) return i === 0 ? { text: pick(['我变成暗影了……谁跟我待一屋，就别怪我吸你血。', '暗影也能翻盘，你们小心点。']) } : null;
    if (i === 0) {
      const lead = strongest(st, s), wk = weakest(st, s);
      const h = hum.length ? pick(hum) : pick(others);
      return { text: pick(lines(pk, {
        aggro: ['这轮我手痒，谁跟我撞一屋就别怪我。', (h + 1) + '号，我盯着你呢，别耍花样。', '我武力不低，劝你们离我远点。'],
        peace: ['大家先别打，结个盟一起活到第六轮吧？', '有缺水缺粮的说一声，公平交换。', '谁先动手打我，我就投谁那层的毒。'],
        farm: ['我闷声发育，别来烦我。', '有人卖金条或者药吗？', null],
        opp: [lead !== null && st.pubHp[lead] > st.pubHp[s] ? (lead + 1) + '号现在血最多，我跟' + (lead + 1) + '号混了。' : '谁现在最强？我跟谁。', wk !== null && st.pubHp[wk] < 10 ? (wk + 1) + '号只剩' + st.pubHp[wk] + '血了，啧啧。' : '我谁都不得罪，谁给好处我帮谁。'],
      }).filter(Boolean)) };
    }
    // 第二句：这轮要交水粮却缺，就拿真东西去换（不白要）
    const nw = my.items.filter(isW).length, nf = my.items.filter(isF).length;
    const spare = my.items.filter(k => !isW(k) && !isF(k) && val(C, k) <= 4);
    if (st.round >= 2 && (nw < 1 || nf < 1) && !(nw < 1 && nf < 1)) {
      const want = nw < 1 ? 'water' : 'food';
      const give = (want === 'water' ? (nf > 1 ? 'food' : null) : (nw > 1 ? 'water' : null)) || (spare.length ? spare[0] : null);
      if (give) return { text: pick(['谁有多余的' + IN(want) + '？我拿' + IN(give) + '换。', '收' + IN(want) + '，出' + IN(give) + '，私聊。']), meta: { want, give } };
    }
    if (pk === 'peace' || (pk === 'opp' && chance(0.5))) return { text: '我这轮打算去 ' + RN(p.sayRoom) + '。', meta: { claim: p.sayRoom } };
    if (pk === 'aggro' && chance(0.5)) return { text: '毒气我投 ' + p.sayVote + '，在那层的自求多福。' };
    return null;
  };

  // 记录聊天里的公开信息：谁说要去哪
  LD.note = function (C, m, tg) {
    const mem = C.mem; mem.claims = mem.claims || {};
    const M = LG().M;
    const r = (m.meta && m.meta.claim) || (/去|在/.test(m.text) ? (m.text.match(/\b(B?\d{3})\b/i) || [])[1] : null);
    if (r && M.ROOMS[r.toUpperCase()] && !/不去|别去|不要去|没去/.test(m.text)) {
      mem.claims[m.s] = r.toUpperCase();
      const h = mem.claimHist || (mem.claimHist = {}); (h[m.s] = h[m.s] || {})[C.st.round] = r.toUpperCase();
    }
  };
  // 每轮自由阶段开始：拿上一轮的结果对照大家说过的话
  // 同一件事只让一个机器人当众揭穿，其他机器人只记在心里
  const firstCall = (C, key) => { const c = C.W.called || (C.W.called = {}); if (c[key]) return false; c[key] = 1; return true; };
  LD.review = function (C) {
    const st = C.st, s = C.s, mem = C.mem, pk = C.pk;
    if (st.round < 2 || mem.reviewed === st.round) return [];
    mem.reviewed = st.round;
    const lx = myLx(C); if (!lx || !lx.my || lx.my.shadow) return [];
    const prev = st.round - 1, room = lx.my.pos, rep = st.report;
    const fought = !!(rep && rep.round === prev && rep.fights.includes(room));
    const out = [];
    Object.entries(mem.claimHist || {}).forEach(([t0, h]) => {
      const t = +t0; if (t === s || h[prev] !== room) return;
      const r = BOT.rel(C, t);
      if (fought) { r.kept++; r.trust += 1; if (mem.ally && mem.ally[t] && pk === 'peace') out.push({ text: (t + 1) + '号上轮真的来了 ' + room + '，说到做到。', to: t }); return; }
      r.lied++; r.trust -= 2;
      const txt = (t + 1) + '号上轮说去 ' + room + '，我就在 ' + room + '，根本没见到你。';
      if ((pk === 'aggro' || pk === 'opp') && firstCall(C, 'lie' + t + '|' + prev)) out.push({ text: txt + '骗子，大家别信他。' });
      else if (pk === 'peace') out.push({ text: txt + '为什么骗我？', to: t });
      // 种田派不吭声，但记在心里
    });
    Object.entries(mem.rel || {}).forEach(([t0, r]) => { const t = +t0; if (r.owed > 0 && r.owedRound === prev && (pk === 'opp' || pk === 'farm' || pk === 'aggro')) out.push({ text: '上轮送你的' + IN(r.owedItem) + '，这轮该还了吧？', to: t }); });
    return out.slice(0, 2);
  };
  // 机器人之间的结构化请求：求换水粮
  LD.meta = function (C, m) {
    const st = C.st, s = C.s;
    if (!m.meta.want || m.s === s) return;
    const lx = myLx(C); if (!lx || !lx.my || lx.my.shadow || st.shadow[m.s]) return;
    const my = lx.my, k = m.meta.want, need = Math.min(2, foodNeed(st));
    const have = my.items.map((x, i) => ({ x, i })).filter(o => (k === 'water' ? o.x === 'water' : o.x === 'food'));
    const mine = k === 'water' ? my.items.filter(isW).length : my.items.filter(isF).length;
    if (!have.length || mine - 1 < need - (C.pk === 'peace' ? 1 : 0)) return;
    const gv = m.meta.give ? val(C, m.meta.give) : 0;
    const kv = val(C, k);
    const ok = C.pk === 'peace' ? gv >= kv - 1 : C.pk === 'opp' ? gv >= kv : gv >= kv + 1;
    if (!ok || C.W.claimTrade && C.W.claimTrade[m.id]) return;
    (C.W.claimTrade = C.W.claimTrade || {})[m.id] = true;
    const want = m.meta.give ? m.meta.give + '*1' : '';
    reply(C, '我有，' + IN(k) + '给你' + (m.meta.give ? '，' + IN(m.meta.give) + '换过来' : '') + '。发你交易了。', m.s, null, { fn: () => { C.mem.q = (C.mem.q || []).concat(['offer|' + m.s + '|' + have[0].i + '|' + want + '|0']); } });
  };

  LD.hear = function (C, m, it, tg, priv) {
    const st = C.st, s = C.s, pk = C.pk, mem = C.mem;
    const lx = myLx(C); if (!lx || !lx.my) return null;
    const my = lx.my, who = (m.s + 1) + '号', human = !C.W.mind(m.s);
    const p = plan(C);
    const M = LG().M;
    mem.ally = mem.ally || {}; mem.avoid = mem.avoid || [];
    if (my.shadow) return pick(['我现在是暗影，聊这些没意义。', '等我复活再说。']);
    const its = itemsIn(m.text);
    if (it.includes('trade') && its.length) return tradeTalk(C, m, its, human);
    const parts = [];
    if (it.includes('ally')) {
      const lead = strongest(st, s);
      const yes = pk === 'peace' ? true : pk === 'farm' ? chance(0.6) : pk === 'opp' ? (lead === m.s || st.pubHp[m.s] >= st.pubHp[s]) : (human ? chance(1 - C.P.wary) : chance(0.4));
      if (yes) { mem.ally[m.s] = true; parts.push(pick(lines(pk, { aggro: ['行，暂时算你一个。别背后捅刀。'], peace: ['好！我们是盟友了，我不会投你那层的毒。', '一言为定，有事互相照应。'], farm: ['可以，互不打扰，各自发育。'], opp: ['跟你混了！' + who + '大哥带带我。'] }))); }
      else parts.push(pick(lines(pk, { aggro: [human ? '我不跟真人结盟，谁知道你憋什么坏。' : '不需要。'], farm: ['算了，我自己发育。'], opp: ['你？等你血比我多再说。'], peace: ['好呀'] })));
    }
    if (it.includes('where')) {
      if (pk === 'farm' && !mem.ally[m.s]) parts.push('去哪是秘密。');
      else if (pk === 'aggro' && human && !mem.ally[m.s]) parts.push(pick(['想知道？来 ' + RN(p.sayRoom) + ' 找我啊。', '不告诉你。']));
      else parts.push('我打算去 ' + RN(mem.ally[m.s] && pk !== 'opp' ? p.room : p.sayRoom) + '。');
    }
    if (it.includes('vote')) {
      if (pk === 'farm' && !mem.ally[m.s]) parts.push('毒气还没想好。');
      else parts.push('毒气我投 ' + (mem.ally[m.s] && pk !== 'opp' ? p.vote : p.sayVote) + '。');
    }
    if (parts.length) return parts.join('');
    if (it.includes('avoid')) {
      const r = (m.text.match(/\b(B?\d{3})\b/i) || [])[1];
      if (r && M.ROOMS[r.toUpperCase()]) {
        const R0 = r.toUpperCase();
        if (pk === 'aggro') return '你让我别去 ' + R0 + '？那我偏要去。';
        if (pk === 'peace' || mem.ally[m.s] || (pk === 'opp' && st.pubHp[m.s] >= st.pubHp[s])) { mem.avoid.push(R0); if (p.room === R0) mem.plan.room = null; return '好，我不去 ' + R0 + '。'; }
        return '凭什么听你的？';
      }
    }
    if (it.includes('threat')) { mem.hostile = mem.hostile || {}; mem.hostile[m.s] = true; if (pk === 'peace' || pk === 'farm') { mem.avoid.push(mem.claims && mem.claims[m.s]); } return null; }
    return null;
  };
  // 聊天里谈交易：解析“我用A换你的B”“给我B”
  function tradeTalk(C, m, its, human) {
    const st = C.st, s = C.s, pk = C.pk, mem = C.mem;
    const lx = myLx(C), my = lx.my;
    if (st.shadow[m.s]) return '你是暗影，拿不了道具。';
    let give = null, want = null; // 对方给的、对方要的
    const sp = m.text.split(/换/);
    if (sp.length > 1) { const a = itemsIn(sp[0]), b = itemsIn(sp.slice(1).join('换')); if (/我用|拿我|我的|我给/.test(sp[0]) || a.length && b.length) { give = a[0] || null; want = b[0] || null; } else { want = a[0] || b[0]; } }
    else want = its[0];
    if (/给你|送你|我有/.test(m.text) && !/给我/.test(m.text)) { give = its[0]; want = its[1] || null; }
    if (!want) {
      if (give && val(C, give) >= 3) return '你的' + IN(give) + '想换我什么？直接发交易给我吧。';
      return null;
    }
    const idx = my.items.indexOf(want);
    if (idx < 0) return pick(['我没有' + IN(want) + '。', '我手上没' + IN(want) + '，问问别人吧。']);
    const R1 = BOT.rel(C, m.s);
    if (!give && R1.owed > 0) return '上次送你的' + IN(R1.owedItem) + '还没还呢，先还了再说。';
    const cost = val(C, want), gain = give ? val(C, give) : 0;
    const ally = mem.ally && mem.ally[m.s];
    let ok;
    if (pk === 'peace') ok = gain - cost >= (ally ? -1 : 0);
    else if (pk === 'farm') ok = gain - cost >= 2;
    else if (pk === 'opp') ok = gain - cost >= 1 || (strongest(st, s) === m.s && st.pubHp[m.s] > st.pubHp[s] + 2 && gain - cost >= -1);
    else ok = gain - cost >= (human ? 3 : 1);
    if (!ok) return pick(lines(pk, { aggro: [IN(want) + '？想得美。', '拿' + IN(want) + '可以，你出更好的。'], peace: ['这个我也挺缺的，抱歉……'], farm: ['不划算，不换。', '加价。'], opp: ['你给的太少了。', '再加点我就换。'] }));
    const wantStr = give ? give + '*1' : '';
    const enough = !give || true;
    if (!enough) return null;
    if (!give) { R1.owed++; R1.owedItem = want; R1.owedRound = st.round; }
    reply(C, '行，' + IN(want) + (give ? '换你的' + IN(give) : '送你了，记得还我人情') + '，交易发过去了，点接受就行。', m.s, null, { fn: () => { C.mem.q = (C.mem.q || []).concat(['offer|' + m.s + '|' + idx + '|' + wantStr + '|0']); } });
    return '';
  }

  LD.act = function (C) {
    const st = C.st, k = st.phase.key, v = C.v, lx = v.lx, s = C.s;
    if (!lx || !lx.my) return null;
    const my = lx.my, M = LG().M;
    if (k === 'setup') {
      const g = { aggro: [5, 3, 2], peace: [2, 4, 4], farm: [1, 4, 5], opp: [3, 4, 3] }[C.pk] || [3, 4, 3];
      const room = pick(M.ids.filter(r => r !== '102' && r !== '202'));
      return ['setup|' + g.join('|') + '|' + room];
    }
    if (k === 'free') {
      // 收到的交易：按性格判断
      const inc = (lx.offers || []).filter(o => o.to === s);
      for (const o of inc) {
        const wl = []; for (const kk in o.want) for (let i = 0; i < o.want[kk]; i++) wl.push(kk);
        const can = wl.every(kk => my.items.filter(x => x === kk).length >= wl.filter(y => y === kk).length);
        const gain = o.give.reduce((a, x) => a + val(C, x), 0) - wl.reduce((a, x) => a + val(C, x), 0) + (o.swap ? (my.order > 5 ? 2 : my.order <= 3 ? -2 : 0) : 0);
        const human = !C.W.mind(o.from), ally = C.mem.ally && C.mem.ally[o.from];
        const room = my.items.length + o.give.length - wl.length <= my.cap || my.items.includes('bag');
        let th = { aggro: human ? 3 : 1, peace: ally ? -1 : 0, farm: 2, opp: strongest(st, s) === o.from && st.pubHp[o.from] > st.pubHp[s] + 2 ? -1 : 1 }[C.pk];
        const R2 = BOT.rel(C, o.from);
        if (R2.betrayed || R2.lied >= 2) th += 3; // 骗过我的人，交易要更划算才换
        const yes = can && room && gain >= th;
        if (yes && gain > 0 && R2.owed > 0) { R2.owed--; R2.trust++; }
        const who = o.from;
        C.mem.said = C.mem.said || {};
        if (!C.mem.said['o' + o.id]) { C.mem.said['o' + o.id] = 1; C.W.say(s, yes ? pick(['成交！', '可以，换了。', '行，就这么换。']) : !can ? '我没有你要的东西，换不了。' : pick(lines(C.pk, { aggro: ['不换。'], peace: ['这笔我实在亏太多了，抱歉。'], farm: ['不划算。'], opp: ['再加点。'] })), who); }
        return [(yes ? 'acc|' : 'dec|') + o.id];
      }
      // 超重：丢最没用的
      if (my.over && lx.canDrop) { const i = worst(C, my.items); return ['drop|' + i]; }
      return null;
    }
    if (k === 'turn') {
      const t = lx.turn; if (!t) return null;
      if (t.stage === 'move') return moveStep(C, t, my);
      if (t.pend) {
        if (t.pend.type === 'keep2') { const order = t.pend.list.map((x, i) => ({ i, v: val(C, x) })).sort((a, b) => b.v - a.v); return ['keep|' + order.slice(0, 2).map(x => x.i).sort().join(',')]; }
        if (t.pend.type === 'gold') { const best = t.pend.list.slice().sort((a, b) => val(C, b) - val(C, a))[0]; return ['gpick|' + best]; }
      }
      if (my.over) return ['drop|' + worst(C, my.items)];
      const ro = t.room || [];
      const has = id => ro.some(o => o.id === id);
      if (!t.used.fn) {
        if (has('gene')) return ['gene'];
        if (has('ctl|vote') && C.pk !== 'peace') return ['ctl|vote'];
        const detox = ro.find(o => o.id === 'ctl|detox|' + my.pos); if (detox) return [detox.id];
        const draws = ro.filter(o => /^draw\|\d+\|0$/.test(o.id));
        if (draws.length) {
          const room = (my.cap === Infinity ? 99 : my.cap) - my.items.length;
          const ks = draws.map(o => +o.id.split('|')[1]);
          const kk = Math.max(1, Math.min(Math.max(...ks), Math.max(room, 1)));
          const gold = C.pk === 'farm' || C.pk === 'aggro' ? ro.find(o => o.id === 'draw|' + kk + '|1') : null;
          return [gold ? gold.id : 'draw|' + kk + '|0'];
        }
        if (has('air') && t.air && t.air.length) { const bi = t.air.map((x, i) => ({ i, v: val(C, x) })).sort((a, b) => b.v - a.v)[0].i; return ['air|' + bi + '|']; }
      }
      if (has('rocket') && C.pk !== 'peace') { const tgt = C.mem.claims && Object.values(C.mem.claims).find(r => r !== my.pos); return ['rocket|' + (tgt || pick(['B501', '101', 'B505', 'B107']))]; }
      if (has('recycle')) return ['recycle'];
      if (my.shadow) return ['done'];
      const p = C.mem.plan && C.mem.plan.round === st.round ? C.mem.plan : plan(C);
      const fl = t.voteFloors || [];
      const myF = M.ROOMS[my.pos] && M.ROOMS[my.pos].floor;
      let f = fl.includes(p.vote) && p.vote !== myF ? p.vote : pick(fl.filter(x => x !== myF)) || fl[0];
      return f ? ['vote|' + f] : null;
    }
    if (k === 'settle') {
      const S = lx.settle; if (!S) return null;
      const use = S.def.slice();
      const pi = my.items.findIndex(x => x === 'pill' || x === 'air6');
      if (pi >= 0 && my.hp <= 7 && !use.includes(pi)) use.push(pi);
      const ai = my.items.findIndex(x => x === 'adren' || x === 'air5');
      if (ai >= 0 && C.pk === 'aggro' && my.hp <= 5 && !use.includes(ai)) use.push(ai);
      return ['use|' + use.join(',')];
    }
    return null;
  };
  function worst(C, items) { let bi = 0, bv = 99; items.forEach((x, i) => { const v = val(C, x); if (v < bv) { bv = v; bi = i; } }); return bi; }
  // 一步一步走向计划的房间（按地图最短路）
  function moveStep(C, t, my) {
    const M = LG().M;
    const p = plan(C);
    let goal = p.room;
    const cur = t.path[t.path.length - 1];
    if (goal === t.start) goal = M.SIDE[goal][0] || M.LAD[goal][0] || goal;
    const dist = bfs(M, goal, my.shadow || my.items.includes('rope'));
    const canStop = cur !== t.start;
    if ((cur === goal || t.left <= 0 || !t.moves.length) && canStop) return ['stop'];
    let best = null, bd = 1e9;
    for (const m of t.moves) {
      let d = dist[m.to] === undefined ? 50 : dist[m.to];
      if (m.to === '102' && !my.shadow) d += C.pk === 'aggro' ? 1 : 4;
      if (t.path.includes(m.to)) d += 2;
      if (d < bd || (d === bd && chance(0.5))) { bd = d; best = m; }
    }
    if (!best) return canStop ? ['stop'] : null;
    const dc = dist[cur] === undefined ? 50 : dist[cur];
    if (canStop && bd >= dc && dc < 50) return ['stop'];
    return ['mv|' + best.to + '|' + best.via];
  }
  function bfs(M, goal, vert) {
    const d = { [goal]: 0 }, q = [goal];
    while (q.length) {
      const r = q.shift();
      const nb = M.SIDE[r].concat(M.LAD[r], M.BRI[r], vert ? M.VERT[r] : []);
      for (const x of nb) if (d[x] === undefined) { d[x] = d[r] + 1; q.push(x); }
    }
    return d;
  }
  LD.holdEnd = C => { const lx = myLx(C); return !!(lx && lx.offers && lx.offers.some(o => o.to === C.s)); };
  BR.lockdown = LD;

  // =====================================================================
  // 森林之战
  // =====================================================================
  const FO = Object.assign({}, BR.any);
  const FG = () => NMC.games.forest;
  FO.ref = (st, t) => st.pos[t] + '号';
  FO.seatOfNum = (st, n) => { const t = st.pos.indexOf(n); return t >= 0 ? t : null; };
  const fAlive = st => [...Array(st.n).keys()].filter(t => st.alive[t]);
  const hasSk = (st, s, k) => st.alive[s] && st.skills[s].includes(k);
  const fLead = (st, me) => fAlive(st).filter(t => t !== me).sort((a, b) => st.hp[b] - st.hp[a])[0];
  const fWeak = (st, me) => fAlive(st).filter(t => t !== me).sort((a, b) => st.hp[a] - st.hp[b])[0];
  const fnm = (st, t) => st.pos[t] + '号' + st.names[t];
  const SUITN = { S: '水', H: '火', C: '木' };
  const ANIN = { K: '象', Q: '虎', J: '鼠' };
  const idTxt = x => (x === 'JO' ? '狐狸' : SUITN[x[0]] + ANIN[x[1]]);
  const fakeId = real => pick(['SK', 'SQ', 'SJ', 'HK', 'HQ', 'HJ', 'CK', 'CQ', 'CJ'].filter(x => x !== real));

  // 鹰眼看到的身份
  function known(C) { const c = cands(C), out = {}; c.forEach((x, t) => { if (t !== C.s && x.length === 1) out[t] = true; }); return out; }
  // 公开的捕食结果 → 推理每个人可能的身份（约束传播），算出我捕食某人的胜率
  const ALLID = ['SK', 'SQ', 'SJ', 'HK', 'HQ', 'HJ', 'CK', 'CQ', 'CJ', 'JO'];
  const LETI = { K: 0, Q: 1, J: 2 }, SUII = { S: 0, H: 1, C: 2 };
  function beats(x, y) { // x 捕食 y，x 赢？
    if (x === 'JO' || y === 'JO') return true;
    if (x[1] !== y[1]) return (LETI[y[1]] - LETI[x[1]] + 3) % 3 === 1;
    return (SUII[y[0]] - SUII[x[0]] + 3) % 3 === 1;
  }
  const DUEL = /^(.*)\((\d+)号\) 捕食 (.*)\((\d+)号\)：\{g:(.*)\((\d+)号\) 胜\}/;
  function observe(C) {
    const st = C.st, mem = C.mem;
    mem.obs = mem.obs || []; mem.logi = mem.logi || 0;
    const seatOf = (name, pos) => { const i = st.names.indexOf(name); return i >= 0 && st.names.lastIndexOf(name) === i ? i : st.pos.indexOf(+pos); };
    for (; mem.logi < st.log.length; mem.logi++) {
      const m = DUEL.exec(st.log[mem.logi]); if (!m) continue;
      const a = seatOf(m[1], m[2]), d = seatOf(m[3], m[4]), w = seatOf(m[5], m[6]);
      if (a < 0 || d < 0) continue;
      if (hasSk(st, a, 'amphi') || hasSk(st, d, 'amphi')) continue; // 两栖会改结果，不拿来推理
      mem.obs.push({ a, d, aw: w === a });
    }
  }
  function cands(C) {
    const st = C.st, mem = C.mem, me = C.s;
    observe(C);
    const key = mem.obs.length + '|' + (st.eyeNotes[me] || []).length;
    if (mem.cKey === key && mem.cand) return mem.cand;
    const kn = {};
    (st.eyeNotes[me] || []).forEach(line => { const m = line.match(/^(.*)\(\d+号\) 的身份是 (.+)$/); if (!m) return; const t = st.names.indexOf(m[1]); if (t < 0) return; const x = m[2]; const id = /狐狸/.test(x) ? 'JO' : (/水/.test(x) ? 'S' : /火/.test(x) ? 'H' : /木/.test(x) ? 'C' : '') + ({ 象: 'K', 虎: 'Q', 鼠: 'J' }[(x.match(/[象虎鼠]/) || [])[0]] || ''); if (ALLID.includes(id)) kn[t] = id; });
    const cand = [...Array(st.n).keys()].map(t => (t === me ? [st.id[me]] : kn[t] ? [kn[t]] : ALLID.filter(x => x !== st.id[me])));
    for (let it = 0; it < 12; it++) {
      let ch = false;
      for (const o of mem.obs) {
        const A = cand[o.a].filter(x => cand[o.d].some(y => y !== x && beats(x, y) === o.aw));
        const D = cand[o.d].filter(y => cand[o.a].some(x => x !== y && beats(x, y) === o.aw));
        if (A.length && A.length < cand[o.a].length) { cand[o.a] = A; ch = true; }
        if (D.length && D.length < cand[o.d].length) { cand[o.d] = D; ch = true; }
      }
      cand.forEach((c, t) => { if (c.length === 1) cand.forEach((d, u) => { if (u !== t && d.length > 1 && d.includes(c[0])) { cand[u] = d.filter(x => x !== c[0]); ch = true; } }); });
      if (!ch) break;
    }
    mem.cand = cand; mem.cKey = key;
    return cand;
  }
  function winP(C, t) {
    const st = C.st, my = st.id[C.s];
    const c = cands(C)[t];
    const amA = hasSk(st, C.s, 'amphi') && !hasSk(st, t, 'immune'), amD = hasSk(st, t, 'amphi') && !hasSk(st, C.s, 'immune');
    const w = c.filter(x => { if (my === 'JO' || x === 'JO') return true; if (my[1] === x[1]) { if (amA) return true; if (amD) return false; } return beats(my, x); }).length;
    return c.length ? w / c.length : 0.5;
  }
  function winVs(C, t) { const p = winP(C, t); return p >= 0.999 ? true : p <= 0.001 ? false : null; }

  FO.opener = function (C, i) {
    const st = C.st, s = C.s, pk = C.pk, mem = C.mem;
    if (!st.alive[s]) return null;
    const others = fAlive(st).filter(t => t !== s);
    const hum = others.filter(t => !C.W.mind(t));
    mem.pact = mem.pact || {};
    if (i === 0) {
      const lead = fLead(st, s), wk = fWeak(st, s);
      const h = hum.length ? pick(hum) : pick(others);
      if (pk === 'peace') { const t = pick(others.filter(x => !mem.pact[x])) ; if (t !== undefined) return { text: fnm(st, t) + '，我们签个互不捕食协议吧？我先表态：我不会主动吃你。', meta: { pact: t } }; }
      return { text: pick(lines(pk, {
        aggro: ['这轮我谁都敢吃，劝你们别挡道。', fnm(st, h) + '，我盯上你了。', '捕食卡我攒着呢，谁血多我吃谁。'],
        farm: ['我安静攒血，拍卖见。', '别管我，我就是来发育的。'],
        opp: [lead !== undefined && st.hp[lead] > st.hp[s] ? fnm(st, lead) + '现在血最多（' + st.hp[lead] + '），我跟' + st.pos[lead] + '号混了。' : '谁强我跟谁，谁弱我就不客气了。', wk !== undefined && st.hp[wk] < 15 ? fnm(st, wk) + '只剩' + st.hp[wk] + '血，啧啧，危险哦。' : '大家都挺强的嘛，先看看。'],
        peace: ['大家互不捕食怎么样？我不会主动吃人。'],
      })) };
    }
    if (pk === 'peace') return { text: pick(['我不先动手，但谁吃我，我一定吃回来。', '签了协议的我一定守，没签的别怪我。']) };
    if (pk === 'aggro') { const fake = fakeId(st.id[s]); mem.claim = fake; return { text: '告诉你们，我是' + idTxt(chance(C.P.honest) ? st.id[s] : fake) + '，谁敢来？' }; }
    if (pk === 'opp') { const lead = fLead(st, s); if (lead !== undefined && st.hp[lead] > st.hp[s]) return { text: st.pos[lead] + '号大哥，有需要尽管开口，我这轮不碰你。', meta: { pact: lead } }; }
    return null;
  };
  FO.note = function (C, m, tg) {
    // 有人公开说要吃我 → 记仇
    if ((tg.includes(C.s) || m.to === C.s) && /吃|捕食|弄|搞|打/.test(m.text) && !/不吃|别吃|不会/.test(m.text)) { C.mem.hostile = C.mem.hostile || {}; C.mem.hostile[m.s] = true; BOT.rel(C, m.s).threat = C.st.round; }
    // 有人宣称自己的身份 → 记下来，之后对照公开战果
    let id = m.meta && m.meta.a === 'claimid' ? m.meta.id : null;
    if (!id) { const x = m.text.match(/我是\s*(狐狸|[水火木][象虎鼠])/); if (x) id = x[1] === '狐狸' ? 'JO' : { 水: 'S', 火: 'H', 木: 'C' }[x[1][0]] + { 象: 'K', 虎: 'Q', 鼠: 'J' }[x[1][1]]; }
    if (id && ALLID.includes(id)) { const r = BOT.rel(C, m.s); r.claimId = id; r.claimCaught = false; }
  };
  // 每轮自由阶段开始：翻旧账（背约、说到做到、身份谎言）
  FO.review = function (C) {
    const st = C.st, s = C.s, mem = C.mem, pk = C.pk;
    if (st.round < 2 || mem.reviewed === st.round || !st.alive[s]) return [];
    mem.reviewed = st.round;
    observe(C);
    const out = [];
    const from = mem.revObs || 0; mem.revObs = mem.obs.length;
    const hitMe = new Set(mem.obs.slice(from).filter(o => o.d === s).map(o => o.a));
    mem.pact = mem.pact || {};
    hitMe.forEach(t => {
      const r = BOT.rel(C, t);
      if (mem.pact[t] || r.pactEver) {
        r.betrayed = true; r.betrayWhy = '你签了互不捕食还吃我'; r.trust -= 5; mem.pact[t] = false; mem.hostile = mem.hostile || {}; mem.hostile[t] = true;
        const txt = fnm(st, t) + '签了互不捕食，结果吃我！';
        out.push(pk === 'farm' ? { text: txt.replace('！', '。') + '我记住了。', to: t } : { text: txt + '大家别信他。' });
      } else if (r.threat) out.push({ text: pick(['说要吃我，还真动手了是吧，' + fnm(st, t) + '，等着。', fnm(st, t) + '，这笔账我记下了。']) });
    });
    Object.keys(mem.pact).forEach(t0 => { const t = +t0; if (mem.pact[t] && !hitMe.has(t) && st.alive[t]) { const r = BOT.rel(C, t); r.kept++; r.trust++; r.pactEver = true; if (pk === 'peace' && out.length < 2) out.push({ text: fnm(st, t) + '守约了，这轮继续互不捕食。', to: t }); } });
    const c = cands(C);
    Object.entries(mem.rel || {}).forEach(([t0, r]) => { const t = +t0; if (r.claimId && !r.claimCaught && st.alive[t] && !c[t].includes(r.claimId)) { r.claimCaught = true; r.lied++; r.trust -= 2; if (pk !== 'farm' && firstCall(C, 'id' + t + r.claimId)) out.push({ text: fnm(st, t) + '说自己是' + idTxt(r.claimId) + '，打出来根本不是，骗子。' }); } });
    return out.slice(0, 3);
  };
  FO.meta = function (C, m) {
    if (m.meta.pact === C.s) {
      const st = C.st; C.mem.pact = C.mem.pact || {};
      const human = !C.W.mind(m.s);
      const yes = C.pk === 'peace' ? true : C.pk === 'farm' ? chance(0.7) : C.pk === 'opp' ? st.hp[m.s] >= st.hp[C.s] - 2 : (human ? chance(0.2) : chance(0.35));
      if (yes) { C.mem.pact[m.s] = true; BOT.rel(C, m.s).pactEver = true; }
      reply(C, yes ? pick(['可以，互不捕食。', '成交，说话算话。']) : pick(lines(C.pk, { aggro: ['不签，我想吃谁就吃谁。'], farm: ['再说吧。'], opp: ['你太弱了，签了对我没好处。'], peace: ['好'] })), null);
      return true;
    }
  };
  FO.hear = function (C, m, it, tg, priv) {
    const st = C.st, s = C.s, pk = C.pk, mem = C.mem;
    if (!st.alive[s]) return null;
    mem.pact = mem.pact || {};
    const human = !C.W.mind(m.s);
    const parts = [];
    if (it.includes('ally')) {
      const yes = pk === 'peace' ? true : pk === 'farm' ? chance(0.7) : pk === 'opp' ? st.hp[m.s] >= st.hp[s] - 2 : (human ? chance(1 - C.P.wary) : chance(0.35));
      if (yes) { mem.pact[m.s] = true; BOT.rel(C, m.s).pactEver = true; parts.push(pick(lines(pk, { aggro: ['行，暂时不吃你。暂时。'], peace: ['好呀，我们互不捕食，说到做到。'], farm: ['可以，互不打扰。'], opp: ['跟着大哥有肉吃！不吃你。'] }))); }
      else parts.push(pick(lines(pk, { aggro: [human ? '跟真人签协议？我信你个鬼。' : '不签。'], farm: ['再看看吧。'], opp: ['你血太少了，签了对我没好处。'], peace: ['好'] })));
    }
    if (it.includes('ident')) {
      if (pk === 'peace') parts.push('身份不能说，但我保证不先对你动手。');
      else if (pk === 'farm') parts.push('身份是秘密。');
      else { const fake = mem.claim || (mem.claim = fakeId(st.id[s])); parts.push(pick(['我是' + idTxt(chance(C.P.honest) ? st.id[s] : fake) + '，你自己掂量。', '你猜？'])); }
    }
    if (parts.length && !(it.includes('trade') && /血|卡/.test(m.text))) return parts.join('');
    if (parts.length) reply(C, parts.join(''), priv ? m.s : null);
    // 要血 / 要卡
    const nBlood = (m.text.match(/(\d+)\s*血/) || [])[1];
    if (it.includes('trade') && /血/.test(m.text)) {
      const want = Math.max(1, Math.min(5, +(nBlood || 1)));
      const room = Math.min(want, st.hp[s] - 1, 10 - st.recv[m.s]);
      const yes = room > 0 && (pk === 'peace' ? mem.pact[m.s] && st.hp[s] >= 15 && !mem.gaveTo : pk === 'opp' ? fLead(st, s) === m.s && st.hp[m.s] >= st.hp[s] + 6 && !mem.gaveTo : false);
      if (yes) mem.gaveTo = m.s;
      if (!yes) return pick(lines(pk, { aggro: ['血？自己来抢啊。'], peace: ['我自己也不多了，抱歉。'], farm: ['不给。'], opp: ['凭什么给你？'] }));
      const give = Math.min(room, 2);
      reply(C, '给你' + give + '血。', null, null, { fn: () => { mem.q = (mem.q || []).concat(['gh', 'p' + m.s, 'n' + give]); } });
      return '';
    }
    if (it.includes('trade') && /卡/.test(m.text)) {
      const nums = (m.text.match(/(\d+)\s*号/g) || []).map(x => +x.replace(/\D/g, ''));
      const c = nums.find(n => st.cards[s].includes(n) && n !== st.pos[s]);
      if (c === undefined) return '我没有你要的那张卡。';
      if (st.cards[m.s].includes(c)) return '你已经有' + c + '号卡了。';
      const yes = pk === 'peace' ? mem.pact[m.s] && chance(0.5) : pk === 'opp' ? fLead(st, s) === m.s && st.hp[m.s] >= st.hp[s] + 6 : false;
      if (!yes) return pick(['不给。', '卡是我的命根子。']);
      reply(C, c + '号卡给你了。', null, null, { fn: () => { mem.q = (mem.q || []).concat(['gc', 'p' + m.s, 'c' + c]); } });
      return '';
    }
    if (it.includes('threat') || (tg.includes(s) && /吃你|捕食你/.test(m.text))) { mem.hostile = mem.hostile || {}; mem.hostile[m.s] = true; return null; }
    return null;
  };

  const SKV = { blood: 6, giant: 6, natural: 5, cerb: 5, immune: 5, wolf: 5, glutton: 4, dodge: 4, parasite: 4, scav: 4, extinct: 4, mutant: 4, spike: 3, hiber: 3, tail: 3, amphi: 3, poison: 3, eye: 3, scepter: 2, goat: 2 };
  FO.act = function (C) {
    const st = C.st, s = C.s, k = st.phase.key, v = C.v, pk = C.pk, mem = C.mem;
    const ok = (v.options || []).filter(o => !o.disabled);
    const has = id => ok.some(o => o.id === id);
    mem.pact = mem.pact || {}; mem.hostile = mem.hostile || {};
    observe(C);
    // 被谁捕食过就记仇
    mem.obs.forEach(o => { if (o.d === s) mem.hostile[o.a] = true; });
    if (k === 'free') {
      if (st.fstep[s]) return has('back') ? ['back'] : null; // 半截的操作：退回
      if (has('host')) { const t = fLead(st, s); if (t !== undefined) { mem.q = ['p' + t]; return ['host']; } }
      if (has('wolf')) { const pool = fAlive(st).filter(t => t !== s && !hasSk(st, t, 'immune')).sort((a, b) => st.hp[b] - st.hp[a]).slice(0, 2); if (pool.length) { mem.q = pool.map(t => 'p' + t).concat(['ok']); return ['wolf']; } }
      if (has('eye')) { const c = cands(C); const t = fAlive(st).filter(x => x !== s && c[x].length > 1).sort((a, b) => st.hp[b] - st.hp[a])[0]; if (t !== undefined) { mem.q = ['p' + t]; return ['eye']; } }
      if (has('ext') && (pk === 'aggro' || pk === 'opp' || st.round >= 3)) {
        // 物种消亡：挑别人最可能是、而自己不是的属性
        const c = cands(C), my = st.id[s][0], cnt = { S: 0, H: 0, C: 0 };
        fAlive(st).forEach(t => { if (t !== s) c[t].forEach(x => { if (x !== 'JO') cnt[x[0]] += st.hp[t] / c[t].length; }); });
        const x = ['S', 'H', 'C'].filter(z => z !== my).sort((a, b) => cnt[b] - cnt[a])[0];
        mem.q = ['x' + x]; return ['ext'];
      }
      return null;
    }
    if (k === 'turn') {
      if (has('go')) return ['go'];
      if (v.options.some(o => o.id === 'back') && ok.some(o => /^e\d/.test(o.id))) {
        const c = cands(C); const o = ok.filter(o => /^e\d/.test(o.id)).sort((a, b) => c[+b.id.slice(1)].length - c[+a.id.slice(1)].length)[0]; return [o.id];
      }
      const P = st.pred, stake = P.stake;
      const tg = ok.filter(o => /^t\d/.test(o.id)).map(o => +o.id.slice(1));
      // 有鹰眼又拿不准：先看清楚再动手
      if (has('eye') && tg.some(t => winVs(C, t) === null)) return ['eye'];
      const penalty = P.stage === 'again' && !st.predated.includes(s);
      const lead = fLead(st, s);
      const human = t => !C.W.mind(t);
      const honors = t => {
        if (!mem.pact[t]) return false;
        if (pk === 'peace' || pk === 'farm') return true;
        if (pk === 'opp') return st.hp[t] >= st.hp[s]; // 墙头草：对方比我弱了就翻脸
        return !human(t) && chance(0.5); // 激进派：从不守和真人的约
      };
      const evOf = t => {
        const p = winP(C, t);
        const gain = stake + (hasSk(st, s, 'blood') ? 2 : 0) + (hasSk(st, s, 'giant') ? 2 : 0) - (hasSk(st, t, 'giant') ? 2 : 0);
        const loss = Math.max(0, stake + (hasSk(st, t, 'blood') ? 2 : 0) + (hasSk(st, t, 'giant') ? 2 : 0) - (hasSk(st, s, 'giant') ? 2 : 0)) + (hasSk(st, t, 'spike') ? 1 : 0);
        return { p, ev: p * gain - (1 - p) * loss };
      };
      const score = t => {
        const { p, ev } = evOf(t);
        let x = ev;
        if (honors(t)) x -= 100;
        if (mem.hostile[t]) x += stake * 0.4;
        if (t === lead && p >= 0.5) x += stake * 0.3; // 压一压领先的人
        if (st.hp[t] <= stake && p >= 0.5) x += stake * 0.5; // 能直接打出局
        if (pk === 'aggro' && human(t)) x += stake * 0.4 * BOT.PERSONAS.aggro.wary;
        if (pk === 'opp') x += (20 - st.hp[t]) * 0.1 * stake / 4 - (t === lead && st.hp[t] > st.hp[s] + 4 ? stake : 0);
        return { t, x, p, ev };
      };
      const ranked = tg.map(score).sort((a, b) => b.x - a.x);
      const best = ranked[0];
      const need = { aggro: -0.35, opp: 0.05, farm: 0.35, peace: 0.6 }[pk] * stake;
      let go = false;
      if (best) {
        if (P.stage === 'extra') go = best.ev > 0 && best.x > 0;
        else if (penalty) go = best.x > -stake;
        else if (pk === 'peace') go = (mem.hostile[best.t] && best.ev >= 0) || best.x >= need;
        else go = best.x >= need;
      }
      if (go) return ['t' + best.t];
      return has('skip') ? ['skip'] : null;
    }
    if (k === 'react') {
      if (has('dodge')) return ['dodge'];
      if (has('tail')) return ['tail'];
      if (has('goat') && st.pend) { // 替罪羊：我大概率赢捕食者才顶上
        const a = st.pend.a, c = cands(C)[a], my = st.id[s];
        const pw = c.filter(x => !(x === 'JO' || my === 'JO' || beats(x, my))).length / c.length; // 我当防守方赢的概率
        if (pw >= 0.7 && pk !== 'peace') return ['goat'];
      }
      return has('no') ? ['no'] : null;
    }
    if (k === 'auc') {
      const A = st.auc, sk = A.k;
      if (A.leader === s) return null;
      let V = (SKV[sk] || 3) * (5 - st.round) / 3;
      V *= { aggro: ['blood', 'giant', 'natural', 'cerb', 'wolf', 'glutton'].includes(sk) ? 1.4 : 1, peace: ['spike', 'dodge', 'hiber', 'tail', 'immune', 'poison'].includes(sk) ? 1.3 : 0.8, farm: 1.25, opp: 1 }[pk];
      if (hasSk(st, s, 'mutant')) V += 3;
      const lead = fLead(st, s);
      if (A.leader === lead && lead !== undefined) V += 1; // 不让领先的人便宜拿到
      const bids = ok.filter(o => /^b\d/.test(o.id)).map(o => +o.id.slice(1)).sort((a, b) => a - b);
      const p = bids.find(x => x <= V && st.hp[s] - x >= 6);
      if (p !== undefined) return ['b' + p];
      return has('pass') ? ['pass'] : null;
    }
    if (k === 'mig') {
      // 迁徙：拿到更有利的号码——换给一个大家手里没有那张卡的人（简化：换到被捕食卡最少的位置看不到，就和刚打过我的人换号让他的卡作废）
      const foe = fAlive(st).find(t => t !== s && mem.hostile[t] && has('w' + t));
      if (foe !== undefined && pk !== 'peace' && chance(0.6)) return ['w' + foe];
      return has('no') ? ['no'] : null;
    }
    if (k === 'scep') return has('f' + s) ? ['f' + s] : null;
    return undefined;
  };
  const PERSONAS = () => BOT.PERSONAS;
  BR.forest = FO;
  // 密码电报：选队阶段选过一次就不再反复换队，只等大家点“分好了”
  BR.decode = Object.assign({}, BR.any, { act: C => (C.st.phase.key === 'team' && C.st.tp[C.s] !== undefined ? null : undefined) });

  // 技能五子棋：引擎里自带的棋力（只看公开棋盘）
  BR.sgomoku = Object.assign({}, BR.any, { act(C) { const id = C.g.ai && C.g.ai(C.st, C.s); return id ? [id] : undefined; } });

  // =====================================================================
  // 围棋：选9路、按 go.js 里的简单棋力落子、点目时同意
  // =====================================================================
  BR.go = Object.assign({}, BR.any, {
    act(C) {
      const st = C.st, k = st.phase.key;
      if (k === 'size') return ['z9'];
      if (k === 'score') return ['agree'];
      if (k === 'turn') return [C.g.botMove(st, C.s)];
      return undefined;
    },
  });

  // =====================================================================
  // 中国象棋、国际象棋、飞行棋：轮到自己才动，棋类用搜索算一步再拆成几次点击
  // =====================================================================
  function boardBrain() {
    return Object.assign({}, BR.any, {
      act(C) {
        const { st, g, v } = C;
        if (!v.canAct || !g.aiMove) return null;
        if (st.promo) return ['qQ'];
        const m = g.aiMove(st, 3);
        if (!m) return null;
        const clicks = g.aiClicks(st, m);
        C.mem.q = clicks.slice(1);
        return [clicks[0]];
      },
    });
  }
  BR.xiangqi = boardBrain(); BR.chess = boardBrain();
  BR.ludo = Object.assign({}, BR.any, {
    act(C) {
      const { st, g, v, s } = C;
      if (!v.canAct) return null;
      if ((v.options || []).some(o => o.id === 'roll')) return ['roll'];
      const k = g.aiPick(st, s, C.P.aggr);
      return k === null ? null : ['m' + k];
    },
  });

  if (typeof module !== 'undefined') module.exports = NMC;
})(typeof window !== 'undefined' ? window : globalThis);
