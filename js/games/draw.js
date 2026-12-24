// 团建画画游戏（每人一台手机）：你画我猜、提笔忘字、传画接龙、画里有鬼。
// 画的数据叫 ink：[[颜色, 粗细, 点], ...]，点是一串 64 进制字符，每 4 个字符一个点（x、y 各 2 位，画布 1000×1000）。
// 实时笔画走 game.ink(st, 座位, op)（不推进流程、不重画整页），交稿和猜词走普通的 act。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const seats = st => [...Array(st.n).keys()];
  const SH = NMC.seatShort;

  // ---------- 画的编码与校验 ----------
  const A64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const IDX = {}; [...A64].forEach((c, i) => { IDX[c] = i; });
  const MAXPTS = 6000, MAXSTR = 500, COLORS = 11, WIDTHS = 4;
  const okPts = p => typeof p === 'string' && p.length >= 4 && p.length % 4 === 0 && /^[0-9A-Za-z\-_]+$/.test(p);
  const total = ink => ink.reduce((a, s) => a + s[2].length / 4, 0);
  const okStroke = s => Array.isArray(s) && Number.isInteger(s[0]) && s[0] >= 0 && s[0] < COLORS && Number.isInteger(s[1]) && s[1] >= 0 && s[1] < WIDTHS && okPts(s[2]);
  const Ink = NMC.Ink = {
    enc(x, y) { const f = v => { const n = Math.max(0, Math.min(1000, Math.round(v))); return A64[n >> 6] + A64[n & 63]; }; return f(x) + f(y); },
    dec(p) { const o = []; for (let i = 0; i + 3 < p.length; i += 4) o.push([IDX[p[i]] * 64 + IDX[p[i + 1]], IDX[p[i + 2]] * 64 + IDX[p[i + 3]]]); return o; },
    // 清洗别的手机发来的画；不合法返回 null
    clean(v) {
      if (typeof v === 'string') { if (v.length > 60000) return null; try { v = JSON.parse(v); } catch (e) { return null; } }
      if (!Array.isArray(v) || v.length > MAXSTR || !v.every(okStroke)) return null;
      const out = v.map(s => [s[0], s[1], s[2]]);
      return total(out) > MAXPTS ? null : out;
    },
    // 实时操作：['b',颜色,粗细,点] 新的一笔 / ['a',点] 接着画 / ['u'] 撤销 / ['x'] 清空。合法才改并返回干净的 op
    apply(ink, op) {
      if (!Array.isArray(op)) return null;
      if (op[0] === 'u') { if (!ink.length) return null; ink.pop(); return ['u']; }
      if (op[0] === 'x') { ink.length = 0; return ['x']; }
      const full = p => total(ink) + p.length / 4 > MAXPTS;
      if (op[0] === 'b') { const s = [op[1], op[2], op[3]]; if (!okStroke(s) || ink.length >= MAXSTR || full(s[2])) return null; ink.push(s); return ['b'].concat(s); }
      if (op[0] === 'a') { if (!ink.length || !okPts(op[1]) || full(op[1])) return null; ink[ink.length - 1][2] += op[1]; return ['a', op[1]]; }
      return null;
    },
  };

  // ---------- 猜词比对 ----------
  const strip = t => String(t || '').toLowerCase().replace(/[\s，。！？、,.!?~～“”"'·（）()：:;；]/g, '').replace(/^(这|那)?是/, '').replace(/^一?[个只把条辆朵座架艘头匹棵颗根台双副](?=.)/, '');
  const core = t => { t = strip(t); return t.length > 1 ? t.replace(/[子儿]$/, '') : t; };
  const same = NMC.sameWord = (g, w) => { const x = strip(g); if (!x) return false; return [w.w].concat(w.a || []).some(k => x === strip(k) || core(x) === core(k) || x === '小' + k || x === '大' + k); };
  const near = (g, w) => { const x = [...new Set(strip(g))], k = strip(w.w); return k.length > 1 && x.filter(c => k.includes(c)).length >= Math.max(1, Math.ceil(k.length / 2)); };
  const say = (t, max) => String(t || '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  const findWord = w => NMC.DRAWWORDS.find(x => x.w === w) || { w, c: '', l: 1, a: [] };

  function base(id, names) { return { game: id, n: names.length, names: names.slice(), log: [], priv: {}, over: false, result: null, score: Array(names.length).fill(0), draft: {} }; }
  function finish(st, winners, label, reason, lines) {
    st.over = true;
    st.result = { winnerLabel: label, reason, winners, score: seats(st).map(i => (winners.includes(i) ? 1 : 0)), lines };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '{glow:对局结束：' + label + '}');
  }
  function byScore(st, reason, extra) {
    const best = Math.max(...st.score), w = seats(st).filter(s => st.score[s] === best);
    finish(st, w, w.length === st.n ? '平局' : w.map(s => NMC.seatName(st, s)).join('、') + ' 胜', reason,
      seats(st).sort((a, b) => st.score[b] - st.score[a]).map(i => SH(i) + ' ' + st.names[i] + '：' + st.score[i] + '分').concat(extra || []));
  }
  const board = tag => st => seats(st).map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: tag(st, s) }));
  const view = (st, s, lx, o) => Object.assign({ title: st.phase.label, info: [], options: [], pick: 1, canAct: false, locked: false, selected: null, hint: '', free: true, open: true, myTurn: false,
    lx: Object.assign({ key: st.phase.key, pid: st.phaseId, score: st.score.slice(), done: seats(st).filter(x => st.phase.acts[x] !== undefined) }, lx) }, o);
  // 草稿：没点“交稿”就超时，用最后一次自动保存的画
  function draftOp(st, s, op, can) {
    if (!Array.isArray(op) || op[0] !== 'd' || op[1] !== st.phaseId || !can) return null;
    const ink = Ink.clean(op[2]); if (ink) st.draft[s] = ink;
    return null;
  }
  // 三个难度各抽一个词，尽量不重复
  function drawThree(st) {
    st.used = st.used || [];
    return [1, 2, 3].map(l => { const all = NMC.DRAWWORDS.filter(x => x.l === l), p = all.filter(x => !st.used.includes(x.w)); const w = R.pick(p.length ? p : all); st.used.push(w.w); return w; });
  }
  const show3 = o => o.map(x => ({ w: x.w, c: x.c, l: x.l }));

  // ==================== 你画我猜 ====================
  const D = { id: 'drawguess', name: '你画我猜', min: 2, max: 10, netOnly: true,
    desc: '轮流当画家：从三个词里挑一个画，其他人看着你一笔一笔画出来，抢着打字猜。猜得越早分越高。2个人就是合作闯关。',
    variant: n => (n === 2 ? '2人合作：每人画3次，6个词猜中4个就算过关。' : n + '人：每人画' + (n === 3 ? 3 : n <= 5 ? 2 : 1) + '次，总分最高的人胜。') };
  const DRAW1 = 50, DRAW2 = 35;
  D.setup = names => {
    const st = base('drawguess', names), n = st.n;
    const per = n <= 3 ? 3 : n <= 5 ? 2 : 1, first = R.int(n);
    st.order = [...Array(per * n).keys()].map(i => (first + i) % n);
    st.turn = -1; st.coop = n === 2; st.hits = 0;
    NMC.pub(st, st.coop ? '两人合作：一共6个词，猜中4个就过关。' : '你画我猜开始：每人画' + per + '次，越早猜中分越高。');
    nextTurn(st);
    return st;
  };
  function nextTurn(st) {
    st.turn++;
    if (st.turn >= st.order.length) {
      if (!st.coop) return byScore(st, '所有人都画完了');
      const ok = st.hits >= 4;
      return finish(st, ok ? [0, 1] : [], ok ? (st.hits === 6 ? '全部猜中，心有灵犀！' : '默契过关！') : '差一点点，再练练默契', '6个词猜中了' + st.hits + '个', ['目标是猜中4个。']);
    }
    st.drawer = st.order[st.turn]; st.opts = drawThree(st); st.word = null; st.ink = []; st.feed = []; st.got = []; st.shown = []; st.skip = false; st.gain = {};
    NMC.newPhase(st, 'choose', { label: '第' + (st.turn + 1) + '/' + st.order.length + '幅 · ' + NMC.seatName(st, st.drawer) + ' 选词', seconds: 15 });
  }
  const isDraw = st => st.phase.key === 'draw' || st.phase.key === 'draw2';
  D.activeSeats = st => (st.phase.key === 'choose' ? [st.drawer] : isDraw(st) ? seats(st).filter(s => s !== st.drawer) : seats(st));
  D.board = board((st, s) => [st.score[s] + '分'].concat(s === st.drawer ? ['✏️画家'] : st.got.includes(s) ? ['✓猜中'] : []));
  const mask = st => [...st.word.w].map((c, i) => (st.shown.includes(i) ? c : null));
  D.view = (st, s) => {
    const k = st.phase.key, dr = s === st.drawer, know = st.word && (dr || k === 'show' || st.got.includes(s));
    const lx = { turn: st.turn, turns: st.order.length, drawer: st.drawer, coop: st.coop, hits: st.hits, got: st.got.slice(), ink: st.ink,
      word: know ? st.word.w : null, cat: st.word ? st.word.c : null, lv: st.word ? st.word.l : null, mask: st.word ? mask(st) : null,
      opts: k === 'choose' && dr ? show3(st.opts) : null, gain: k === 'show' ? st.gain : null,
      feed: st.feed.slice(-40).map(f => ({ s: f.s, t: f.ok ? null : f.t, near: f.near && f.s === s })) };
    const can = k === 'choose' ? dr : isDraw(st) ? dr || !st.got.includes(s) : false;
    return view(st, s, lx, { canAct: can, myTurn: dr && (k === 'choose' || isDraw(st)), earlyLabel: '下一幅' });
  };
  function startDraw(st, w) {
    st.word = w;
    NMC.pub(st, SH(st.drawer) + '开始画了，提示：' + w.c + '，' + w.w.length + '个字');
    NMC.newPhase(st, 'draw', { label: '第' + (st.turn + 1) + '/' + st.order.length + '幅 · ' + NMC.seatName(st, st.drawer) + ' 在画', seconds: DRAW1, endEarly: 'all' });
  }
  D.act = (st, s, ids) => {
    const k = st.phase.key;
    if (k === 'choose') { const w = ids[0] === 'w' && st.opts[+ids[1]]; if (!w) return '请选一个词'; startDraw(st, w); return null; }
    if (s === st.drawer) { if (ids[0] !== 'skip') return '画家不能猜'; st.skip = true; D.activeSeats(st).forEach(x => { st.phase.acts[x] = ['skip']; }); return null; }
    if (ids[0] !== 'g') return '无效操作';
    const t = say(ids[1], 12); if (!t) return '先打几个字';
    if (same(t, st.word)) {
      const g = Math.max(1, [5, 4, 3][st.got.length] || 2) - (k === 'draw2' ? 1 : 0) + st.word.l - 1;
      st.got.push(s); st.gain[s] = g; st.feed.push({ s, t, ok: true }); st.phase.acts[s] = ['ok'];
      NMC.pub(st, SH(s) + '{g:猜中了！}');
    } else st.feed.push({ s, t, near: near(t, st.word) });
    if (st.feed.length > 200) st.feed.shift();
    return null;
  };
  D.ink = (st, s, op) => (isDraw(st) && s === st.drawer ? Ink.apply(st.ink, op) : null);
  D.endPhase = st => {
    const k = st.phase.key;
    if (st.over) return;
    if (k === 'choose') return startDraw(st, st.opts[0]);
    if (k === 'draw' && !st.skip && st.got.length < st.n - 1) {
      const L = st.word.w.length, acts = st.phase.acts;
      st.shown = L === 1 ? [] : R.shuffle([...Array(L).keys()]).slice(0, L >= 4 ? Math.floor(L / 3) + (L < 6 ? 1 : 0) : 1);
      if (st.shown.length) NMC.pub(st, '给个提示：' + st.shown.slice().sort((a, b) => a - b).map(i => '第' + (i + 1) + '个字是“' + st.word.w[i] + '”').join('，'));
      NMC.newPhase(st, 'draw2', { label: st.phase.label, seconds: DRAW2, endEarly: 'all' });
      st.phase.acts = acts;
      return;
    }
    if (k === 'show') return nextTurn(st);
    const m = st.got.length;
    if (m) { st.hits++; st.gain[st.drawer] = Math.min(8, m * 2) + st.word.l - 1; }
    Object.keys(st.gain).forEach(s => { st.score[s] += st.gain[s]; });
    NMC.pub(st, '答案是{y:「' + st.word.w + '」}，' + (m ? m + '人猜中' : st.skip ? '画家跳过了这幅' : '没有人猜中'));
    NMC.newPhase(st, 'show', { kind: 'public', label: '第' + (st.turn + 1) + '/' + st.order.length + '幅 · 揭晓', seconds: 12, endEarly: 'consensus' });
  };
  NMC.register(D);

  // ==================== 提笔忘字 ====================
  const F = { id: 'forget', name: '提笔忘字', min: 2, max: 10, netOnly: true,
    desc: '听主持人念词，用手指把那个字写出来。屏幕上不给字也不给拼音，全靠耳朵和记性。不管笔顺和笔画，写成那个字就算对，网页自动判。' };
  const FR = 8;
  F.setup = names => {
    const st = base('forget', names);
    const pick = (l, k) => R.shuffle(NMC.HARDCHARS.filter(x => x.l === l)).slice(0, k);
    st.qs = pick(1, 2).concat(pick(2, 3), pick(3, 3)); st.round = -1; st.right = Array(st.n).fill(0);
    NMC.pub(st, '提笔忘字开始：一共' + FR + '个字，越往后越难，分也越高。不许查手机！');
    NMC.newPhase(st, 'ear', { label: '试声音', seconds: 45, endEarly: 'all' }); // 全靠听，所以先让每个人确认听得到；最多等45秒
    return st;
  };
  const lbl = st => '第' + (st.round + 1) + '/' + FR + '字';
  function nextQ(st) {
    st.round++;
    if (st.round >= FR) return byScore(st, FR + '个字写完了，分高者胜', ['这局的字：' + st.qs.map(q => q.full).join('、')]);
    st.q = st.qs[st.round]; st.works = Array(st.n).fill(null); st.draft = {}; st.bad = null; st.saw = {}; st.appeal = null;
    NMC.newPhase(st, 'write', { label: lbl(st) + ' · 听写', seconds: 42, endEarly: 'all' });
  }
  F.activeSeats = seats;
  F.board = board((st, s) => [st.score[s] + '分'].concat(st.phase.key === 'write' ? [st.phase.acts[s] ? '已交' : '在写'] : []));
  F.view = (st, s) => {
    const k = st.phase.key, w = k === 'write';
    if (k === 'ear') return view(st, s, { round: 0, rounds: FR }, { canAct: st.phase.acts[s] === undefined, locked: st.phase.acts[s] !== undefined });
    const lx = { round: st.round, rounds: FR, nochat: w, // 听写时关掉聊天框：防止用输入法查字、互相报答案
      q: w ? { l: st.q.l, len: st.q.q.length, at: st.q.q.indexOf('□'), say: NMC.dictation(st.q) } : { q: st.q.q, py: st.q.py, l: st.q.l, full: st.q.full, ch: st.q.ch }, works: w ? null : st.works, bad: st.bad, saw: w ? {} : st.saw, appeal: k === 'judge' ? st.appeal : null, asked: k === 'show' ? Object.keys(st.phase.acts).map(Number) : [], canAsk: k === 'show' && canAsk(st, s), right: st.right.slice(), mine: w ? st.works[s] : null, judged: k === 'judge' ? st.phase.acts[s] || null : null };
    return view(st, s, lx, { canAct: (w || k === 'judge' || (k === 'show' && canAsk(st, s))) && st.phase.acts[s] === undefined, locked: st.phase.acts[s] !== undefined, earlyLabel: '下一个字' });
  };
  F.act = (st, s, ids) => {
    if (st.phase.key === 'ear') { if (ids[0] !== 'ok') return '无效操作'; st.phase.acts[s] = ['ok']; return null; }
    if (st.phase.key === 'write') {
      if (ids[0] === 'no') st.works[s] = null;
      else if (ids[0] === 'c' && [...String(ids[1])].length === 1) st.works[s] = { c: ids[1] }; // 机器人：直接交一个字
      else { const ink = ids[0] === 'ink' ? Ink.clean(ids[1]) : null; if (!ink) return '这幅字没传好，再交一次'; st.works[s] = ink.length ? { ink } : null; }
      st.phase.acts[s] = [ids[0]];
      return null;
    }
    if (st.phase.key === 'show') { if (ids[0] !== 'ask' || !canAsk(st, s)) return '无效操作'; st.phase.acts[s] = ['ask']; return null; }
    if (st.phase.key !== 'judge') return '无效操作';
    if (ids[0] === 'ab') { st.phase.acts[s] = ['ab']; return null; }
    if (ids[0] !== 'j') return '无效操作';
    const t = [...new Set(String(ids[1] || '').split(',').filter(x => x !== '').map(Number))];
    if (!t.every(x => Number.isInteger(x) && x >= 0 && x < st.n && toJudge(st, x))) return '这个字不用你们评';
    st.phase.acts[s] = ['j', t.join(',')];
    return null;
  };
  F.noChat = st => st.phase.key === 'write';
  F.ink = (st, s, op) => draftOp(st, s, op, st.phase.key === 'write' && st.phase.acts[s] === undefined);

  // 判定：空着的错；机器人交的字直接比对；手写的先由网页自动认字（房主手机上跑，见 js/hanzi.js）。
  // 被判错的人可以申诉，由其他人看；模型用不了时，整题都由大家挑错。
  const hand = st => seats(st).filter(s => st.works[s] && st.works[s].ink);
  const canAsk = (st, s) => !!(st.auto && st.bad && st.bad[s] && st.works[s] && st.works[s].ink);
  const toJudge = (st, s) => (st.appeal ? st.appeal.includes(s) : !!(st.works[s] && st.works[s].ink));
  F.prep = () => { if (NMC.hanzi) NMC.hanzi.warm(); };
  F.job = st => (st.phase.key === 'grade' && NMC.hanzi ? () => NMC.hanzi.grade(hand(st).map(s => ({ s, ink: st.works[s].ink })), st.q.ch, st.q.bad) : null);
  F.jobDone = (st, r) => {
    if (st.phase.key !== 'grade') return;
    if (!r || !hand(st).every(s => r[s])) return NMC.newPhase(st, 'judge', { label: lbl(st) + ' · 挑错字', seconds: 40, endEarly: 'all' });
    hand(st).forEach(s => { if (!r[s].ok && r[s].saw) st.saw[s] = r[s].saw; });
    st.auto = true;
    settle(st, s => r[s].ok);
  };
  // 其他人的意见：至少一半说错才算错；没人说话就算对
  function voted(st, t) {
    const acts = st.phase.acts, v = seats(st).filter(s => acts[s] && acts[s][0] === 'j'), says = s => acts[s][1].split(',').includes(String(t));
    if (!st.appeal && v.includes(t) && says(t)) return false;
    const j = v.filter(s => s !== t), x = j.filter(says).length;
    return !(x > 0 && x * 2 >= j.length);
  }
  const give = (st, who) => who.forEach(s => { st.score[s] += st.q.l; st.right[s]++; });
  const show = st => NMC.newPhase(st, 'show', { kind: 'public', label: lbl(st) + ' · 结果', seconds: 14, endEarly: 'consensus' });
  function settle(st, okInk) {
    st.bad = seats(st).map(s => { const w = st.works[s]; return !w || (w.c ? w.c !== st.q.ch : !okInk(s)); });
    const good = seats(st).filter(s => !st.bad[s]);
    give(st, good);
    NMC.pub(st, '「' + st.q.full + '」：' + (good.length === st.n ? '{g:全员写对！}' : good.length ? good.map(SH).join('、') + '写对了，各得' + st.q.l + '分' : '{shake:全军覆没，没人写对}'));
    show(st);
  }
  F.endPhase = st => {
    const k = st.phase.key, acts = st.phase.acts;
    if (st.over) return;
    if (k === 'ear') return nextQ(st);
    if (k === 'write') {
      seats(st).forEach(s => { if (acts[s] === undefined && st.draft[s] && st.draft[s].length) st.works[s] = { ink: st.draft[s] }; });
      st.auto = false;
      if (hand(st).length) return NMC.newPhase(st, 'grade', { label: lbl(st) + ' · 判字中', seconds: 20 });
      return settle(st);
    }
    if (k === 'grade') return F.jobDone(st, null); // 等太久还没判出来
    if (k === 'show') {
      const ask = seats(st).filter(s => acts[s]);
      if (!ask.length) return nextQ(st);
      st.appeal = ask;
      NMC.newPhase(st, 'judge', { label: lbl(st) + ' · 申诉', seconds: 25, endEarly: 'all' });
      if (ask.length === 1) st.phase.acts[ask[0]] = ['ab']; // 自己的字自己不评
      return;
    }
    if (!st.appeal) return settle(st, s => voted(st, s));
    const win = st.appeal.filter(s => voted(st, s));
    win.forEach(s => { st.bad[s] = false; delete st.saw[s]; });
    give(st, win);
    NMC.pub(st, win.length ? win.map(SH).join('、') + '申诉成功，补' + st.q.l + '分' : '申诉没通过，维持原判');
    st.auto = false; st.appeal = null; // 每个字只申诉一轮
    show(st);
  };
  NMC.register(F);

  // ==================== 传画接龙 ====================
  const T = { id: 'relay', name: '传画接龙', min: 3, max: 8, netOnly: true,
    desc: '每人写一个词，下一个人把它画出来，再下一个人看图猜词，再下一个人照着猜的词画……传完一圈，看看原来的词歪到哪里去了。' };
  T.setup = names => {
    const st = base('relay', names), n = st.n;
    st.last = n % 2 ? n - 1 : n; st.step = 0;
    st.opts = seats(st).map(() => drawThree(st));
    st.books = seats(st).map(s => ({ owner: s, word: null, pages: [], likes: {} })); st.at = -1;
    NMC.pub(st, '传画接龙开始：先每人写一个词，不要让别人看见。');
    NMC.newPhase(st, 'word', { label: '写下你的词', seconds: 40, endEarly: 'all' });
    return st;
  };
  // 第 k 步时，座位 s 手里是哪一本（人数为双时，第1步先画自己的词，最后一步正好轮到猜）
  const bookOf = (st, s) => ((s - st.step + (st.n % 2 ? 0 : 1)) % st.n + st.n) % st.n;
  const lastText = b => { for (let i = b.pages.length - 1; i >= 0; i--) if (b.pages[i].t !== 'draw' && b.pages[i].v) return b.pages[i].v; return b.word; };
  function nextStep(st) {
    st.step++; st.draft = {};
    if (st.step > st.last) { NMC.pub(st, '全部传完了，翻开画册看看！'); return nextBook(st); }
    const dr = st.step % 2 === 1;
    NMC.newPhase(st, dr ? 'draw' : 'guess', { label: '第' + st.step + '/' + st.last + '棒 · ' + (dr ? '把词画出来' : '看图猜词'), seconds: dr ? 80 : 45, endEarly: 'all' });
  }
  function nextBook(st) {
    st.at++;
    if (st.at >= st.n) return byScore(st, '画册全部看完了');
    const b = st.books[st.at], w = findWord(b.word), g = {};
    b.pages.forEach((p, i) => { p.ok = p.t === 'guess' && !!p.v && same(p.v, w); if (p.ok) [p.s, b.pages[i - 1].s].forEach(s => { g[s] = (g[s] || 0) + 2; }); });
    Object.keys(g).forEach(s => { st.score[s] += g[s]; });
    b.gain = g;
    NMC.newPhase(st, 'album', { kind: 'public', label: '画册 ' + (st.at + 1) + '/' + st.n + ' · ' + NMC.seatName(st, b.owner) + '的词', seconds: 60, endEarly: 'consensus' });
  }
  T.activeSeats = seats;
  T.board = board((st, s) => [st.score[s] + '分'].concat(['word', 'draw', 'guess'].includes(st.phase.key) ? [st.phase.acts[s] ? '已交' : '进行中'] : []));
  T.view = (st, s) => {
    const k = st.phase.key, ph = st.phase, lx = { step: st.step, steps: st.last, at: st.at, books: st.n }, lock = ph.acts[s] !== undefined;
    if (k === 'word') { lx.opts = show3(st.opts[s]); lx.mine = st.books[s].word; }
    if (k === 'draw' || k === 'guess') { const b = st.books[bookOf(st, s)], p = b.pages[b.pages.length - 1]; if (k === 'draw') lx.word = lastText(b); else lx.ink = p.v; lx.prev = p.s; }
    if (k === 'album') { const b = st.books[st.at]; lx.book = { owner: b.owner, word: b.word, pages: b.pages, gain: b.gain, likes: b.pages.map((_, i) => Object.values(b.likes).filter(x => x === i).length) }; lx.like = b.likes[s] === undefined ? null : b.likes[s]; }
    return view(st, s, lx, { canAct: k === 'album' || (k !== 'over' && !lock), locked: k !== 'album' && lock, earlyLabel: st.at + 1 < st.n ? '下一本' : '看结果' });
  };
  T.act = (st, s, ids) => {
    const k = st.phase.key;
    if (k === 'word') {
      const o = ids[0] === 'w' ? st.opts[s][+ids[1]] : null, t = o ? o.w : ids[0] === 'c' ? say(ids[1], 10) : '';
      if (!t) return '写一个词，或者从推荐里选';
      st.books[s].word = t; st.phase.acts[s] = ['ok']; return null;
    }
    if (k === 'album') {
      const b = st.books[st.at], i = +ids[1];
      if (ids[0] !== 'like' || !b.pages[i] || b.pages[i].t === 'word') return '无效操作';
      if (b.pages[i].s === s) return '不能给自己点赞';
      if (b.likes[s] === i) delete b.likes[s]; else b.likes[s] = i;
      return null;
    }
    const b = st.books[bookOf(st, s)];
    if (k === 'draw') { const ink = ids[0] === 'ink' ? Ink.clean(ids[1]) : null; if (!ink) return '画没传好，再交一次'; if (!ink.length) return '先画点什么'; b.next = { s, t: 'draw', v: ink }; }
    else { const t = ids[0] === 'g' ? say(ids[1], 12) : ''; if (!t) return '猜一个词'; b.next = { s, t: 'guess', v: t }; }
    st.phase.acts[s] = ['ok'];
    return null;
  };
  T.ink = (st, s, op) => draftOp(st, s, op, st.phase.key === 'draw' && st.phase.acts[s] === undefined);
  T.endPhase = st => {
    const k = st.phase.key;
    if (st.over) return;
    if (k === 'word') { st.books.forEach((b, s) => { if (!b.word) b.word = st.opts[s][0].w; b.pages.push({ s, t: 'word', v: b.word }); }); return nextStep(st); }
    if (k === 'album') { const b = st.books[st.at]; Object.values(b.likes).forEach(i => { st.score[b.pages[i].s]++; }); return nextBook(st); }
    seats(st).forEach(s => { const b = st.books[bookOf(st, s)]; b.pages.push(b.next || { s, t: k, v: k === 'draw' ? st.draft[s] || [] : '' }); delete b.next; });
    nextStep(st);
  };
  NMC.register(T);

  // ==================== 画里有鬼 ====================
  const G = { id: 'ghost', name: '画里有鬼', min: 3, max: 10, netOnly: true,
    desc: '大家合画一幅画，每次每人只画一笔。所有人都知道画的是什么，只有一个“鬼”不知道，要装作知道。画完投票抓鬼。',
    variant: n => '每人画' + (n <= 4 ? 3 : 2) + '笔，' + (n === 3 ? '3人也能玩，5人以上更有意思。' : '画完投票抓鬼。') };
  G.setup = names => {
    const st = base('ghost', names), n = st.n;
    { const lv = R.int(10) < 7 ? 1 : 2; st.word = R.pick(NMC.DRAWWORDS.filter(x => x.l === lv && !/成语|动作|职业/.test(x.c))); } st.ghost = R.int(n);
    const f = R.int(n); st.order = [...Array(n * (n <= 4 ? 3 : 2)).keys()].map(i => (f + i) % n); st.turn = -1;
    st.lines = []; st.votes = null; st.guess = null; st.caught = false;
    NMC.pub(st, '题目分类是{y:' + st.word.c + '}。你们当中有一个{r:鬼}不知道画的是什么。每次每人只画一笔！');
    NMC.newPhase(st, 'look', { label: '看清你的身份', seconds: 20, endEarly: 'all' });
    return st;
  };
  function gTurn(st) {
    st.turn++; st.draft = {};
    if (st.turn >= st.order.length) { NMC.pub(st, '画完了！看看谁那一笔最可疑，讨论一下再投票。'); return NMC.newPhase(st, 'vote', { label: '投票抓鬼', seconds: 90, endEarly: 'all' }); }
    st.cur = st.order[st.turn];
    NMC.newPhase(st, 'turn', { label: '第' + (st.turn + 1) + '/' + st.order.length + '笔 · ' + NMC.seatName(st, st.cur), seconds: 30, endEarly: 'all' });
  }
  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : st.phase.key === 'last' ? [st.ghost] : seats(st));
  G.board = board((st, s) => (st.phase.key === 'turn' && s === st.cur ? ['✏️'] : []));
  G.view = (st, s) => {
    const k = st.phase.key, end = k === 'end' || st.over, gh = s === st.ghost, ph = st.phase;
    const lx = { cat: st.word.c, ghostMe: gh, word: gh && !end ? null : st.word.w, len: st.word.w.length, lines: st.lines, turn: st.turn, turns: st.order.length, cur: k === 'turn' ? st.cur : null, next: k === 'turn' ? st.order[st.turn + 1] : null,
      ghost: end || k === 'last' ? st.ghost : null, votes: end || k === 'last' ? st.votes : null, myVote: k === 'vote' && ph.acts[s] ? +ph.acts[s][1] : null, guess: end ? st.guess : null, caught: end ? st.caught : null, win: end ? st.win : null };
    const act = G.activeSeats(st).includes(s) && k !== 'end' && !st.over && ph.acts[s] === undefined;
    return view(st, s, lx, { canAct: act, locked: ph.acts[s] !== undefined, myTurn: act && (k === 'turn' || k === 'last'), earlyLabel: '看结果' });
  };
  const oneLine = v => { const ink = Ink.clean(v); return ink && ink.length === 1 && ink[0][2].length <= 1600 ? ink[0][2] : null; };
  G.act = (st, s, ids) => {
    const k = st.phase.key;
    if (k === 'look') { if (ids[0] !== 'ok') return '无效操作'; st.phase.acts[s] = ['ok']; return null; }
    if (k === 'turn') { const p = ids[0] === 'ink' ? oneLine(ids[1]) : null; if (!p) return '画一笔再交'; st.lines.push({ s, p }); st.phase.acts[s] = ['ok']; return null; }
    if (k === 'vote') { const t = +ids[1]; if (ids[0] !== 'v' || !Number.isInteger(t) || t < 0 || t >= st.n || ids[1] === '') return '请选一个人'; if (t === s) return '不能投自己'; st.phase.acts[s] = ['v', String(t)]; return null; }
    const t = ids[0] === 'g' ? say(ids[1], 12) : ''; if (!t) return '猜一个词';
    st.guess = t; st.phase.acts[s] = ['ok']; return null;
  };
  G.ink = (st, s, op) => draftOp(st, s, op, st.phase.key === 'turn' && s === st.cur && st.phase.acts[s] === undefined);
  G.endPhase = st => {
    const k = st.phase.key, g = st.ghost;
    if (st.over) return;
    if (k === 'look') return gTurn(st);
    if (k === 'turn') {
      if (!st.phase.acts[st.cur]) { const p = st.draft[st.cur] && oneLine(st.draft[st.cur].slice(0, 1)); if (p) st.lines.push({ s: st.cur, p }); else NMC.pub(st, SH(st.cur) + '超时，没有画'); }
      return gTurn(st);
    }
    if (k === 'vote') {
      st.votes = seats(st).map(s => (st.phase.acts[s] ? +st.phase.acts[s][1] : null));
      const cnt = seats(st).map(t => st.votes.filter(v => v === t).length), top = Math.max(...cnt), w = seats(st).filter(t => cnt[t] === top);
      st.caught = top > 0 && w.length === 1 && w[0] === g;
      NMC.pub(st, '投票结果：' + (seats(st).filter(t => cnt[t]).map(t => SH(t) + cnt[t] + '票').join('，') || '没有人投票'));
      if (st.caught) { NMC.pub(st, '{r:' + NMC.seatName(st, g) + ' 就是鬼！}不过鬼还有一次机会：猜中题目就能翻盘。'); return NMC.newPhase(st, 'last', { label: '鬼的最后机会', seconds: 45, endEarly: 'all' }); }
    }
    if (k === 'end') {
      const wins = st.win === 'ghost' ? [g] : seats(st).filter(s => s !== g);
      return finish(st, wins, st.win === 'ghost' ? '鬼胜（' + NMC.seatName(st, g) + '）' : '画家们胜', st.why, ['画的是「' + st.word.w + '」', '鬼是 ' + NMC.seatName(st, g)]);
    }
    const hit = !!st.guess && same(st.guess, st.word);
    st.win = !st.caught || hit ? 'ghost' : 'artists';
    st.why = !st.caught ? '票没有集中到鬼身上，鬼逃掉了' : hit ? '鬼被抓住，但猜中了题目，翻盘！' : '鬼被抓住，' + (st.guess ? '猜的是「' + st.guess + '」，没猜中' : '也没猜出题目');
    NMC.pub(st, '画的是{y:「' + st.word.w + '」}，鬼是{r:' + NMC.seatName(st, g) + '}。' + st.why);
    NMC.newPhase(st, 'end', { kind: 'public', label: '真相大白', seconds: 30, endEarly: 'consensus' });
  };
  NMC.register(G);

  if (typeof module !== 'undefined') module.exports = NMC;
})(typeof window !== 'undefined' ? window : globalThis);
