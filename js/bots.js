// 补位机器人：每个机器人有一种隐藏性格，决定它怎么出手、怎么说话。
// 不接任何AI：用规则和台词库。机器人只用自己座位能看到的信息（自己的身份/道具 + 公开信息 + 能看到的聊天）。
// 浏览器里挂在 NMC.bots 上；node 测试里 require 后直接驱动 step()。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const pick = a => (a && a.length ? R.pick(a) : null);
  const chance = p => R.int(1000) < p * 1000;

  // ---------- 性格 ----------
  // aggr 进攻欲 / trust 对别人的信任 / honest 说真话 / talk 话多 / greed 看重收益 / help 乐于助人 / wary 对真人玩家的警惕
  const PERSONAS = {
    aggro: { name: '激进派', desc: '优先发展武力，主动出击、抢地盘，对真人玩家高度警惕。', aggr: 0.9, trust: 0.35, honest: 0.5, talk: 0.75, greed: 0.5, help: 0.15, wary: 0.8 },
    peace: { name: '合作派', desc: '注重结盟和交易，答应的事会做到；除非被直接威胁，否则极少动手。', aggr: 0.1, trust: 0.85, honest: 0.95, talk: 0.8, greed: 0.3, help: 0.8, wary: 0.1 },
    farm: { name: '种田派', desc: '闷声发育、囤资源、攒技能，前期不惹事，后期实力很强。', aggr: 0.25, trust: 0.45, honest: 0.6, talk: 0.35, greed: 0.85, help: 0.3, wary: 0.4 },
    opp: { name: '墙头草', desc: '只看利益：谁强就依附谁，谁落了下风就落井下石。', aggr: 0.55, trust: 0.55, honest: 0.3, talk: 0.65, greed: 0.75, help: 0.35, wary: 0.3 },
  };
  const KEYS = Object.keys(PERSONAS);
  // n 个机器人的性格：先尽量不重复，再随机
  function assign(n) { let out = []; while (out.length < n) out = out.concat(R.shuffle(KEYS)); return R.shuffle(out.slice(0, n)); }
  const newMind = p => ({ p: p || pick(KEYS), mem: {} });

  // ---------- 台词工具 ----------
  const fill = (t, m) => t.replace(/\{(\w+)\}/g, (_, k) => (m[k] !== undefined ? m[k] : ''));
  const lines = (P, tbl) => tbl[P] || tbl.any || [];

  // 通用意图识别（玩家打字很随意，只做关键词）
  const INTENT = [
    ['greet', /^(你好|嗨|hi|hello|哈喽|在吗|在不在|hey)/i],
    ['ally', /结盟|联盟|合作|联手|一伙|队友|同盟|组队|一起|互不|和平|别打我|别吃我|不打|不吃/],
    ['threat', /杀了?你|打你|弄死|干掉|揍|小心点|吃了你|吃你|搞你|等着/],
    ['where', /去哪|去哪儿|去哪里|哪个房间|什么房间|路线|计划|打算/],
    ['vote', /投哪|投谁|投票|毒气|毒哪|放毒/],
    ['avoid', /别去|不要去|别来|不要来|离.*远/],
    ['ident', /身份|你是什么|你是谁|你是[KQJ王]|joker|是狼|是好人|什么牌/i],
    ['trade', /换|交易|给我|要不要|卖|买|借|送我|分我|给点/],
    ['ask', /[?？吗呢]|谁|怎么|有没有/],
  ];
  const intents = t => INTENT.filter(([, re]) => re.test(t)).map(([k]) => k);
  // 选项发言 → 意图
  const ACTI = { ally: ['ally'], where: ['where'], vote: ['vote'], avoid: ['avoid'], trade: ['trade'], blood: ['trade'], card: ['trade'], threat: ['threat'], ident: ['ident'], greet: ['greet'], askvote: ['vote'], claim: [], claimvote: [], claimid: [], good: [], suspect: [] };
  // 选项发言的白名单和参数清洗（房主收到后调用）
  function cleanAct(a) {
    if (!a || typeof a !== 'object' || !ACTI[a.a]) return null;
    const o = { a: a.a };
    ['room', 'floor', 'give', 'want', 'id'].forEach(k => { if (a[k] !== undefined && a[k] !== null) o[k] = String(a[k]).slice(0, 12); });
    ['n', 't'].forEach(k => { if (Number.isInteger(a[k]) && a[k] >= 0 && a[k] < 100) o[k] = a[k]; });
    if (o.a === 'claim' && o.room) o.claim = o.room;
    return o;
  }

  // ---------- 主循环 ----------
  // W：{ g, st, mind(s) -> 机器人心智或 null（真人在操作）, chat: [{id,s,to,text,t,meta}], now, pace, say(s,text,to,meta), act(s,ids)->err, B: {} }
  function step(W) {
    const st = W.st, g = W.g;
    if (!st || st.over) return false;
    const B = W.B || (W.B = { key: '', since: 0, fails: {} });
    let changed = false;
    // 1) 聊天：先听再说（不受出手节奏影响）
    for (let s = 0; s < st.n; s++) { const M = W.mind(s); if (M) chatTick(W, s, M); }
    // 2) 出手：每次局面变化后先停一会儿
    const key = st.phaseId + '|' + (W.ver || 0);
    if (B.key !== key) { B.key = key; B.since = W.now; return changed; }
    // 双人棋类：对手落子后至少停 botMinMs，免得机器人“抢着下”、看起来像拼手速
    if (W.now - B.since < Math.max(W.pace, g.botMinMs || 0)) return changed;
    const ph = st.phase, pid = st.phaseId, act = g.activeSeats(st);
    const together = ph.kind === 'private' && act.length > 1;
    for (let s = 0; s < st.n; s++) {
      const M = W.mind(s); if (!M) continue;
      const v = g.view(st, s), fk = pid + '|' + s;
      const C = ctx(W, s, M, v);
      let ids = v && v.canAct && !v.locked && (B.fails[fk] || 0) < 3 ? decide(C) : null;
      if (ids && ids[0] === '__early') ids = null;
      if (ids) {
        const err = W.act(s, ids);
        if (err) { B.fails[fk] = (B.fails[fk] || 0) + 1; M.mem.q = []; if (W.warn) W.warn(s, err, ids); continue; }
        changed = true;
      } else if (ph.endEarly === 'consensus' && act.includes(s) && !ph.early[s]) {
        if (!readyToEnd(C)) continue;
        if (!W.act(s, ['__early'])) changed = true;
      } else continue;
      if (st.over || st.phaseId !== pid || !together) break;
    }
    return changed;
  }

  function ctx(W, s, M, v) {
    const st = W.st, g = W.g, brain = BR[g.id] || BR.any;
    const mem = M.mem;
    if (mem.pid !== st.phaseId) { mem.pid = st.phaseId; mem.phStart = W.now; mem.phSaid = 0; mem.opened = false; mem.q = []; }
    return { W, st, g, s, v, M, mem, P: PERSONAS[M.p], pk: M.p, brain, now: W.now, talkPhase: isTalk(g, st) };
  }
  const TALK = { forest: ['free'], lockdown: ['free'], land: ['turn'], wolf: ['day'], dual: ['day'], onenight: ['day'], ghost: ['vote'] };
  const isTalk = (g, st) => !!(TALK[g.id] && TALK[g.id].includes(st.phase.key)) && !st.over;

  function decide(C) {
    const B = C.brain, ok = ids => !ids || !B.legal || ids[0] === '__early' || B.legal(C, ids);
    const q = C.mem.q;
    while (q && q.length) { const x = [q.shift()]; if (ok(x)) return x; }
    const r = B.act ? B.act(C) : undefined;
    if (r !== undefined) return ok(r) ? r : (B.fallback ? B.fallback(C) : null);
    return genericChoose(C);
  }
  // 讨论阶段：开场白说完、该回的话回完、真人最近没在打字、并且过了一会儿，才点“结束”
  function readyToEnd(C) {
    if (!C.talkPhase) return true;
    const pf = C.W.pace / 1200;
    if (C.mem.replies && C.mem.replies.length) return false;
    if (C.mem.q && C.mem.q.length) return false;
    if (!C.mem.opened) return false;
    if (C.now - C.mem.phStart < Math.max(12000, (10000 + 10000 * C.P.talk) * pf)) return false;
    const lastHuman = C.W.chat.filter(m => !C.W.mind(m.s)).slice(-1)[0];
    if (lastHuman && C.now - lastHuman.t < 6000 * Math.max(pf, 0.6)) return false;
    return !(C.brain.holdEnd && C.brain.holdEnd(C));
  }

  // 通用：按性格加权随机（进攻型选项 / 保守型选项）
  const AGG = /捕食|攻击|袭击|刺杀|政变|质疑|挑战|出价|加注|开枪|翻开|抢|杀|毒/;
  const PAS = /跳过|不要|放弃|不发动|弃|不开枪|不迁徙|pass|不用/i;
  function genericChoose(C) {
    const v = C.v;
    if (v.text) {
      const w = R.shuffle(WORDS).slice(0, v.text.n).map(x => x.slice(0, v.text.max || 12));
      return ['__txt'].concat(w);
    }
    const ok = (v.options || []).filter(o => !o.disabled);
    const need = v.pick || 1;
    if (!ok.length || ok.length < need) return null;
    if (need > 1) return R.shuffle(ok).slice(0, need).map(o => o.id);
    // 讨论里说过要投谁，就投谁
    const sus = C.mem.suspect;
    if (sus !== undefined && sus !== null && /vote/.test(C.st.phase.key)) { const o = ok.find(o => o.id === 's' + sus); if (o) return [o.id]; }
    const wt = ok.map(o => { const l = String(o.label || ''); return AGG.test(l) ? C.P.aggr + 0.05 : PAS.test(l) ? 1.05 - C.P.aggr : 0.5; });
    return [wpick(ok, wt).id];
  }
  function wpick(arr, wt) {
    const tot = wt.reduce((a, b) => a + b, 0);
    let x = R.int(10000) / 10000 * tot;
    for (let i = 0; i < arr.length; i++) { x -= wt[i]; if (x <= 0) return arr[i]; }
    return arr[arr.length - 1];
  }
  const WORDS = ['苹果', '月亮', '火车', '雨伞', '钢琴', '大海', '咖啡', '书包', '星星', '森林', '电话', '老虎', '蜡烛', '镜子', '风筝', '面包', '手表', '雪人', '沙漠', '灯塔', '饺子', '口罩', '彩虹', '钥匙'];

  // ---------- 聊天 ----------
  function chatTick(W, s, M) {
    const st = W.st, g = W.g;
    const C = ctx(W, s, M, null);
    const mem = M.mem;
    mem.seen = mem.seen || 0;
    mem.replies = mem.replies || [];
    // 听：新消息
    const fresh = W.chat.filter(m => m.id > mem.seen);
    if (fresh.length) mem.seen = fresh[fresh.length - 1].id;
    mem.later = mem.later || [];
    if (!C.talkPhase) {
      // 现在不能交流（比如禁闭逃杀的行动阶段、狼人杀的夜里）：真人对我说的话先记下，到下一个讨论阶段再回
      mem.replies = [];
      for (const m of fresh) if (m.s !== s && !W.mind(m.s) && (m.to === s || refs(C, m.text).includes(s))) mem.later.push(m);
      if (mem.later.length > 6) mem.later = mem.later.slice(-6);
      return;
    }
    // 讨论阶段一开始：先回顾上一轮（谁守约、谁骗人、谁背叛），再补回之前没回的话
    if (!mem.opened && C.brain.review) {
      const pf = W.pace / 1200;
      let at = W.now + (900 + R.int(2500)) * pf;
      (C.brain.review(C) || []).forEach(o => { mem.replies.push(Object.assign({ at }, o)); at += (2200 + R.int(3000)) * pf; });
    }
    if (mem.later.length) { const old = mem.later; mem.later = []; old.forEach(m => hear(C, m, true)); }
    for (const m of fresh) {
      if (m.s === s) continue;
      if (m.to !== null && m.to !== undefined && m.to !== s) continue;
      hear(C, m);
    }
    // 说：到点的回复
    const due = mem.replies.filter(r => r.at <= W.now);
    if (due.length) {
      mem.replies = mem.replies.filter(r => r.at > W.now);
      due.forEach(r => { if (r.fn) r.fn(C); if (r.text) { W.say(s, r.text, r.to, r.meta); mem.phSaid++; } });
    }
    // 开场白
    if (!mem.opened) {
      mem.opened = true;
      const pf = W.pace / 1200;
      const n = C.P.talk >= 0.7 ? 2 : C.P.talk >= 0.5 ? 1 + R.int(2) : R.int(2);
      let at = W.now + (1200 + R.int(4000)) * pf;
      for (let i = 0; i < n; i++) {
        const o = C.brain.opener ? C.brain.opener(C, i) : null;
        if (o) { mem.replies.push(Object.assign({ at }, o)); at += (2500 + R.int(5000)) * pf; }
      }
      if (C.brain.planTalk) C.brain.planTalk(C, at);
    }
  }
  // 安排一句回复（模拟打字时间）
  function reply(C, text, to, meta, extra) {
    const pf = C.W.pace / 1200;
    C.mem.replies.push(Object.assign({ at: C.now + (900 + text.length * 70 + R.int(1800)) * pf, text, to, meta }, extra || {}));
  }

  // 对每个人的记忆：信任、守约/骗人/背叛、欠的人情、问过什么我答过什么
  function rel(C, t) { const R0 = C.mem.rel || (C.mem.rel = {}); return R0[t] || (R0[t] = { trust: 0, told: {}, lied: 0, kept: 0, betrayed: false, owed: 0 }); }
  function hear(C, m, late) {
    const { st, s, mem } = C;
    const fromBot = !!C.W.mind(m.s);
    const priv = m.to === s;
    const tg = refs(C, m.text);
    const mentioned = priv || tg.includes(s);
    // 结构化请求（机器人之间）：交给游戏大脑
    if (m.meta && C.brain.meta && C.brain.meta(C, m)) return;
    // 记录别人在聊天里说的话（用来判断谁指认了谁、谁说要去哪）
    if (C.brain.note) C.brain.note(C, m, tg);
    if (fromBot && !mentioned) return;
    if (fromBot && mem.phSaid > 8) return; // 机器人之间别聊个没完
    // 玩家用“选项”发的话：意图是确定的，不用猜关键词
    const A = m.meta && m.meta.a ? m.meta : null;
    const it = A ? (ACTI[A.a] || []) : intents(m.text);
    if (!mentioned) {
      // 公开的问题：最多两个机器人接话；对“大家”说的结盟/和平，每个机器人都会默默表态（记在心里）
      if (!it.length) return;
      const claim = C.W.claim || (C.W.claim = {});
      const speak = (claim[m.id] || 0) < 3 && chance(C.P.talk * 0.6);
      if (!speak) {
        if (/大家|所有人|你们|各位|全体/.test(m.text) && it.includes('ally') && C.brain.hear) C.brain.hear(C, m, ['ally'], tg, false);
        return;
      }
      claim[m.id] = (claim[m.id] || 0) + 1;
    }
    const r = rel(C, m.s);
    const itKey = it.slice().sort().join('+') + (A ? ':' + JSON.stringify(A) : '');
    // 被背叛/被骗过：不跟他结盟、不跟他交易
    if (!fromBot && (r.betrayed || r.lied >= 2) && (it.includes('ally') || it.includes('trade'))) {
      const why = r.betrayed ? r.betrayWhy || '你背叛过我' : '你骗过我' + r.lied + '次';
      return reply(C, pick(lines(C.pk, { aggro: [why + '，还想谈？滚。'], peace: [why + '，我没法再信你了。'], farm: [why + '。免谈。'], opp: [why + '，除非你先拿出诚意。'] })), priv ? m.s : null);
    }
    // 同一个讨论阶段里问过一样的问题：照上次的回答说（说过的话前后一致）
    const prev = itKey && r.told[itKey];
    if (prev && prev.pid === st.phaseId && !late && !it.includes('trade')) return reply(C, pick(['刚才不是说了吗：', '说过了，', '还是那句：']) + prev.text, priv ? m.s : null);
    const out = C.brain.hear ? C.brain.hear(C, m, it, tg, priv) : null;
    let text = out === null || out === undefined ? (fromBot ? null : genericReply(C, m, it)) : out;
    if (text && late) text = '（刚才你说“' + m.text.slice(0, 14) + (m.text.length > 14 ? '…' : '') + '”）' + text;
    if (text && !fromBot) {
      // 带上关系：老盟友、守约过的人语气不同
      if (r.kept >= 1 && r.trust >= 2 && chance(0.5) && !late) text = pick(['老朋友，', '你上次说到做到，', '信你一次，']) + text;
      if (itKey) r.told[itKey] = { pid: st.phaseId, text };
    }
    if (text) reply(C, text, priv ? m.s : null);
  }
  function genericReply(C, m, it) {
    const P = C.pk, who = C.brain.ref(C.st, m.s);
    if (it.includes('greet')) return pick(lines(P, { aggro: ['嗯。有事说事。', '在，别浪费时间。'], peace: ['你好呀' + who + '！有什么可以帮忙的？', '在的在的~'], farm: ['在。', '嗯？'], opp: ['在！' + who + '有什么指教？', '来了来了'] }));
    if (it.includes('threat')) return pick(lines(P, { aggro: ['来啊，谁怕谁。', '放狠话谁不会？走着瞧。'], peace: ['别冲动嘛，打来打去谁都不好过。', '有话好好说，我真没想和你作对。'], farm: ['我不惹事，你也别来惹我。', '……我记住了。'], opp: ['哎哟大哥饶命，我跟你一边的！', '行行行，你厉害。'] }));
    if (it.includes('ally')) return pick(lines(P, { aggro: ['结盟？我只信我自己的拳头。', '先拿出诚意再说。'], peace: ['好呀，我们一起！说话算话。', '可以，我不会对你出手。'], farm: ['互不打扰就行。', '可以，各自发育。'], opp: ['看情况，谁强我跟谁。', '你先证明你够强。'] }));
    return pick(lines(P, { aggro: ['少废话。', '嗯。', '看我表现就知道了。'], peace: ['好的，我听到了~', '嗯嗯，大家和气点。', '有道理。'], farm: ['嗯。', '……', '再说吧。'], opp: ['有道理有道理。', '你说的对，我都听你的（暂时）。', '嘿嘿。'] }));
  }
  // 文本里提到了哪些座位（N号 / 昵称）
  function refs(C, text) {
    const out = [];
    const re = /(\d{1,2})\s*号/g; let m;
    while ((m = re.exec(text))) { const t = C.brain.seatOfNum(C.st, +m[1]); if (t !== null && t !== undefined && !out.includes(t)) out.push(t); }
    C.st.names.forEach((n, t) => { if (n && n.length >= 2 && text.includes(n) && !out.includes(t)) out.push(t); });
    return out;
  }

  // ---------- 各游戏的大脑 ----------
  const BR = {};
  BR.any = {
    ref: (st, t) => (t + 1) + '号',
    seatOfNum: (st, n) => (n >= 1 && n <= st.n ? n - 1 : null),
  };

  // ===== 讨论类（狼人杀 / 双身份 / 一夜狼人）=====
  const aliveSeats = st => [...Array(st.n).keys()].filter(t => !st.seats ? (st.alive ? st.alive[t] !== false : true) : st.seats[t].alive !== false);
  function talkBrain() {
    return Object.assign({}, BR.any, {
      opener(C, i) {
        const { st, s, mem } = C;
        const others = aliveSeats(st).filter(t => t !== s);
        if (!others.length) return null;
        if (i === 0) {
          const hum = others.filter(t => !C.W.mind(t));
          const t = C.pk === 'aggro' && hum.length && chance(C.P.wary) ? pick(hum) : C.pk === 'opp' && mem.accused ? mem.accused : pick(others);
          if (C.pk !== 'farm' || chance(0.5)) mem.suspect = t;
          const x = (t + 1) + '号';
          return { text: pick(lines(C.pk, { aggro: ['我怀疑' + x + '，今天就投他。', x + '你刚才那表情不对劲，解释一下？'], peace: ['我是好人。大家别急着乱投，' + x + '可以先说说吗？', '我觉得' + x + '有点可疑，但大家再听听。'], farm: ['我先听听。', '我是好人，' + x + '你怎么看？'], opp: ['谁票多我就跟谁，先说好了。', '我站大多数，' + x + '看着有点悬。'] })) };
        }
        return { text: pick(lines(C.pk, { aggro: ['别磨叽了，赶紧投。', '谁跟我投，谁就是好人。'], peace: ['大家冷静，别投错好人。', '我相信大部分人都是好人。'], farm: ['……', '嗯。'], opp: ['我跟票。', '你们说投谁就投谁。'] })) };
      },
      // 新的一天：昨天谁带头怀疑我，今天就盯着他
      review(C) {
        const st = C.st, mem = C.mem, day = st.day || 0;
        if (mem.revDay === day) return [];
        mem.revDay = day;
        const acc = mem.accMe || {}; mem.accMe = {};
        const t = Object.keys(acc).map(Number).sort((a, b) => acc[b] - acc[a])[0];
        if (t === undefined || !aliveSeats(st).includes(t)) return [];
        const r = rel(C, t); r.trust -= 2;
        if (C.pk !== 'peace') mem.suspect = t;
        return C.pk === 'farm' ? [] : [{ text: pick(['昨天' + (t + 1) + '号带头怀疑我，今天我就盯着他。', (t + 1) + '号，昨天你咬我咬得挺狠啊，今天轮到你解释了。']) }];
      },
      note(C, m, tg) {
        if (/投|怀疑|可疑|狼|有问题/.test(m.text) && tg.includes(C.s) && !/不是狼|不怀疑/.test(m.text)) { const a = C.mem.accMe || (C.mem.accMe = {}); a[m.s] = (a[m.s] || 0) + 1; }
        if (/投|怀疑|可疑|狼|有问题/.test(m.text) && tg.length && !tg.includes(C.s)) {
          const cnt = C.mem.acc || (C.mem.acc = {}); cnt[tg[0]] = (cnt[tg[0]] || 0) + 1;
          if (C.pk === 'opp') { const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; C.mem.suspect = +top; C.mem.accused = +top; }
        }
      },
      hear(C, m, it, tg) {
        if (it.includes('ident')) return pick(lines(C.pk, { aggro: ['我当然是好人，怀疑我的才可疑。'], peace: ['我是好人，真的。'], farm: ['好人。'], opp: ['我是好人啊，你们信谁我就信谁。'] }));
        if (it.includes('vote')) { const x = C.mem.suspect; return x !== undefined && x !== null ? '我投' + (x + 1) + '号。' : '还没想好。'; }
        if (tg.includes(C.s) && /狼|可疑|怀疑|投你|有问题/.test(m.text)) {
          if (C.pk === 'aggro' || C.pk === 'opp') C.mem.suspect = m.s;
          return pick(lines(C.pk, { aggro: ['你凭什么说我？我看你才是狼，' + (m.s + 1) + '号。'], peace: ['我真的是好人，你可以先听听别人怎么说。'], farm: ['我不是。'], opp: ['冤枉啊！我跟大家一边的。'] }));
        }
        return null;
      },
    });
  }
  BR.wolf = talkBrain(); BR.dual = talkBrain(); BR.onenight = talkBrain();

  if (typeof module !== 'undefined') module.exports = NMC;
  NMC.bots = { PERSONAS, KEYS, assign, newMind, step, isTalk, cleanAct, ACTI, rel, BR, refs, intents, reply, pick, chance, lines, wpick };
})(typeof window !== 'undefined' ? window : globalThis);
