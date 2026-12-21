// 密码电报（2-8人）：机制参考《截码战》。每队有4个编号的密词，加密员每轮拿到一个三位暗号（如 3-1-4），
// 用三条提示让队友猜出暗号，同时别让对手破译。拦截对手2次获胜，自己失误2次落败。
// 人数自适应：4人以上分两队对抗（开局先自己选队，没选的系统补齐，每队至少2人）；2-3人变成合作模式，全队一起撑过6轮，失误2次就输，而且提示不能和以前重复。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const CODES = [];
  for (let a = 1; a <= 4; a++) for (let b = 1; b <= 4; b++) for (let c = 1; c <= 4; c++) if (a !== b && b !== c && a !== c) CODES.push('' + a + b + c);
  const TN = ['{b:蓝队}', '{r:红队}'];
  const fmt = c => c.split('').join('-');
  const G = { id: 'decode', name: '密码电报', min: 2, max: 8, netOnly: true, desc: '每队4个编号密词。加密员给三条提示，让队友猜出三位暗号，同时别被对手破译。4人起自己选队、两队对抗，2-3人一起合作闯关。约20分钟。' };

  G.setup = function (names) {
    const n = names.length;
    const coop = n < 4;
    const teams = coop ? [[...Array(n).keys()]] : null;
    const pairs = R.shuffle([].concat(...Object.values(NMC.WORDS)));
    const kw = [0, 1].slice(0, coop ? 1 : 2).map(T => pairs.slice(T * 4, T * 4 + 4).map(p => R.pick(p)));
    const st = { game: 'decode', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, coop, teams, kw, int: [0, 0], mis: [0, 0], hist: [0, 1].slice(0, coop ? 1 : 2).map(() => []), round: 0, maxRound: coop ? 6 : 8, rd: null, tp: {} };
    if (coop) { NMC.pub(st, '{y:合作模式}：全队一起撑过6轮。猜错暗号2次就输。提示不能和以前用过的重复。'); newRound(st); }
    else {
      NMC.pub(st, '{y:两队对抗}：先自己选队。选了还能改，大家都点“分好了”就开局。');
      NMC.newPhase(st, 'team', { label: '选队', seconds: 300, hideTimer: true, endEarly: 'consensus' });
    }
    return st;
  };
  const teamOf = (st, s) => (st.teams ? st.teams.findIndex(t => t.includes(s)) : -1);
  const TP = ['t0', 't1', 'tr'];
  const TPL = ['{b:蓝队}', '{r:红队}', '随便'];
  const tpIdx = (st, s) => (st.tp[s] === 0 ? 0 : st.tp[s] === 1 ? 1 : st.tp[s] === 'r' ? 2 : -1);
  // 选队结束：没选和选“随便”的补到人少的队；哪队不足2人，就从另一队随机调人过去
  function makeTeams(st) {
    const t = [[], []], rest = [];
    for (let s = 0; s < st.n; s++) (st.tp[s] === 0 || st.tp[s] === 1 ? t[st.tp[s]] : rest).push(s);
    R.shuffle(rest).forEach(s => t[t[0].length <= t[1].length ? 0 : 1].push(s));
    const moved = [];
    [0, 1].forEach(T => { while (t[T].length < 2) { const s = R.pick(t[1 - T]); t[1 - T].splice(t[1 - T].indexOf(s), 1); t[T].push(s); moved.push([s, T]); } });
    st.teams = t.map(x => x.sort((a, b) => a - b));
    moved.forEach(([s, T]) => NMC.pub(st, TN[T] + '人不够，系统把 ' + NMC.seatShort(s) + ' 调了过去'));
    NMC.pub(st, '{y:分队完成}：' + st.teams.map((x, T) => TN[T] + ' ' + x.map(s => NMC.seatShort(s)).join('、')).join('，') + '。拦截对手2次胜，自己失误2次负。');
  }
  function newRound(st) {
    st.round++;
    const r = st.round;
    st.rd = st.teams.map(t => ({ code: R.pick(CODES), enc: t[(r - 1) % t.length], gss: t[r % t.length], clues: null, icpt: null, dec: null }));
    NMC.pub(st, '—— 第' + r + '轮：加密员 ' + st.rd.map((x, T) => (st.coop ? '' : TN[T]) + NMC.seatShort(x.enc)).join('、') + ' ——');
    NMC.newPhase(st, 'clue', { label: '第' + r + '轮 · 加密员写提示', seconds: 300, hideTimer: true, endEarly: 'all' });
  }
  G.activeSeats = st => {
    const k = st.phase.key;
    if (k === 'clue') return st.rd.map(x => x.enc);
    if (k === 'icpt' || k === 'dec') return st.rd.map(x => x.gss);
    if (k === 'show' || k === 'team') return [...Array(st.n).keys()];
    return [];
  };
  G.board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: st.coop ? [] : !st.teams ? (tpIdx(st, s) >= 0 ? [TPL[tpIdx(st, s)].replace(/[{}a-z:]/g, '')] : []) : [TN[teamOf(st, s)].replace(/[{}a-z:]/g, '')] }));

  const used = (st, T) => [].concat(...st.hist[T].map(h => h.clues));
  G.view = function (st, s) {
    const ph = st.phase, T = teamOf(st, s);
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true };
    if (ph.key === 'team') {
      const mine = tpIdx(st, s), seats = i => [...Array(st.n).keys()].filter(x => tpIdx(st, x) === i).map(x => NMC.seatShort(x) + (x === s ? '（你）' : ''));
      v.info = TPL.map((l, i) => l + '：' + (seats(i).join('、') || '—'));
      const none = seats(-1);
      if (none.length) v.info.push('还没选：' + none.join('、'));
      const c = [0, 1].map(T => seats(T).length);
      if (c[0] + c[1] === st.n && Math.min(c[0], c[1]) < 2) v.info.push('{r:每队至少要2人}，开局时系统会从人多的队随机调人。');
      v.canAct = true; v.locked = false; v.selected = null;
      v.options = TP.map((id, i) => ({ id: i === mine ? 'cur' + i : id, label: i === mine ? '✓ 你在' + TPL[i].replace(/[{}a-z:]/g, '') : i === 2 ? '随便，系统帮我分' : '加入' + TPL[i], disabled: i === mine }));
      v.note = '选了还能改。大家都点“分好了，开局”就开始。';
      v.hint = '和想组队的人商量好，各自选同一队。没选的人和选“随便”的人，开局时补到人少的一队。';
      v.earlyLabel = '分好了，开局';
      return v;
    }
    v.info.push('{y:你们的密词}　' + st.kw[T].map((w, i) => '①②③④'[i] + w).join('　'));
    st.teams.forEach((t, U) => {
      const name = st.coop ? '记录' : TN[U] + (U === T ? '（你们）' : '');
      const cols = [0, 1, 2, 3].map(i => '①②③④'[i] + (st.hist[U].map(h => h.clues[h.code.indexOf(String(i + 1))]).join('、') || '—'));
      v.info.push(name + (st.coop ? '' : ' 拦截' + st.int[U] + ' 失误' + st.mis[U]) + '：' + cols.join('　'));
    });
    if (st.coop) v.info.push('失误 {r:' + st.mis[0] + '}/2　第' + st.round + '/' + st.maxRound + '轮');
    const rd = st.rd;
    if (ph.key !== 'clue') rd.forEach((x, U) => v.info.push('本轮' + (st.coop ? '' : TN[U]) + '提示：{big:' + (x.clues || []).join(' / ') + '}'));
    if (st.over) return v;
    const me = rd[T];
    if (ph.key === 'clue') {
      if (me.enc === s) {
        v.canAct = true;
        v.info.unshift('{y:你是加密员}　本轮暗号 {big:' + fmt(me.code) + '}');
        v.hint = '按暗号顺序写三条提示，分别指向密词 ' + me.code.split('').map(i => '①②③④'[i - 1] + st.kw[T][i - 1]).join('、') + '。别直接写密词，也别和以前的提示重复。';
        v.text = { n: 3, max: 10, ph: me.code.split('').map(i => '提示' + '①②③④'[i - 1]), btn: '发出提示' };
        if (v.locked) v.text = null;
      } else v.hint = '等加密员写提示。';
      return v;
    }
    if (ph.key === 'icpt' || ph.key === 'dec') {
      const target = ph.key === 'icpt' ? 1 - T : T;
      if (me.gss === s) {
        v.canAct = true;
        v.hint = ph.key === 'icpt' ? '{r:拦截}：根据' + TN[target] + '的提示和历史记录，猜他们的暗号。队友可以小声商量。' : '{g:破译}：你们的加密员给的提示是什么暗号？队友可以小声商量。';
        v.grid = true;
        v.options = CODES.map(c => ({ id: 'c' + c, label: fmt(c) }));
      } else v.hint = '由 ' + NMC.seatShort(me.gss) + ' 提交' + (ph.key === 'icpt' ? '拦截' : '破译') + '答案，你可以帮忙小声商量。';
      return v;
    }
    if (ph.key === 'show') { v.earlyLabel = '看完了，下一轮'; v.hint = '全员点“看完了，下一轮”继续。'; }
    return v;
  };
  G.act = function (st, s, ids) {
    const ph = st.phase;
    if (ph.key === 'team') {
      const i = TP.indexOf(ids[0]);
      if (i < 0) return '无效选择';
      const v = i === 2 ? 'r' : i;
      if (st.tp[s] !== v) { st.tp[s] = v; ph.early = {}; } // 有人换队，大家重新确认
      return null;
    }
    const T = teamOf(st, s), me = st.rd[T];
    if (ph.key === 'clue') {
      if (me.enc !== s) return '你不是加密员';
      const cl = ids.slice(1).map(x => String(x).trim());
      const old = used(st, T);
      const kwHit = cl.find(c => st.kw[T].some(w => c.includes(w)));
      if (kwHit) return '提示里不能直接出现密词';
      const rep = cl.find((c, i) => old.includes(c) || cl.indexOf(c) !== i);
      if (rep) return '“' + rep + '”已经用过了，换一个';
      me.clues = cl; ph.acts[s] = ['ok'];
      return null;
    }
    if (ph.key === 'icpt' || ph.key === 'dec') {
      if (me.gss !== s) return '不是你提交';
      if (ph.key === 'icpt') me.icpt = ids[0].slice(1); else me.dec = ids[0].slice(1);
      ph.acts[s] = ids;
      return null;
    }
    ph.acts[s] = ids; return null;
  };
  G.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'team') { makeTeams(st); return newRound(st); }
    if (ph.key === 'clue') {
      st.rd.forEach(x => { if (!x.clues) { x.clues = ['（空）', '（空）', '（空）']; NMC.pub(st, NMC.seatShort(x.enc) + ' 掉线太久，没写提示'); } });
      st.rd.forEach((x, U) => NMC.pub(st, (st.coop ? '' : TN[U]) + '提示：' + x.clues.join(' / ')));
      if (!st.coop && st.round >= 2) return NMC.newPhase(st, 'icpt', { label: '第' + st.round + '轮 · 拦截对手', seconds: 300, hideTimer: true, endEarly: 'all' });
      return NMC.newPhase(st, 'dec', { label: '第' + st.round + '轮 · 破译自己的暗号', seconds: 300, hideTimer: true, endEarly: 'all' });
    }
    if (ph.key === 'icpt') { st.rd.forEach(x => { if (!x.icpt) x.icpt = R.pick(CODES); }); return NMC.newPhase(st, 'dec', { label: '第' + st.round + '轮 · 破译自己的暗号', seconds: 300, hideTimer: true, endEarly: 'all' }); }
    if (ph.key === 'dec') {
      st.rd.forEach((x, U) => {
        if (!x.dec) x.dec = R.pick(CODES);
        const opp = st.rd[1 - U];
        let line = (st.coop ? '' : TN[U]) + '暗号是 {big:' + fmt(x.code) + '}，';
        line += x.dec === x.code ? '{g:破译成功}' : '{r:破译失败}（猜了' + fmt(x.dec) + '）';
        if (x.dec !== x.code) st.mis[U]++;
        if (!st.coop && st.round >= 2 && opp.icpt) { if (opp.icpt === x.code) { st.int[1 - U]++; line += '，{shake:{r:被' + TN[1 - U] + '拦截}}'; } else line += '，对手拦截失败'; }
        NMC.pub(st, line);
        st.hist[U].push({ code: x.code, clues: x.clues });
      });
      return NMC.newPhase(st, 'show', { kind: 'public', label: '第' + st.round + '轮揭晓', seconds: 300, hideTimer: true, endEarly: 'consensus' });
    }
    if (ph.key === 'show') {
      if (st.coop) {
        if (st.mis[0] >= 2) return finish(st, [], '失误2次，电报被截获');
        if (st.round >= st.maxRound) return finish(st, [...Array(st.n).keys()], '撑过' + st.maxRound + '轮，电报安全送达');
        return newRound(st);
      }
      const sc = [0, 1].map(U => (st.int[U] >= 2 ? 1 : 0) - (st.mis[U] >= 2 ? 1 : 0));
      if (sc[0] !== sc[1] && (sc[0] || sc[1])) { const W = sc[0] > sc[1] ? 0 : 1; return finish(st, st.teams[W], TN[W].replace(/[{}a-z:]/g, '') + (st.int[W] >= 2 ? '拦截2次' : '对手失误2次')); }
      if (st.round >= st.maxRound || (sc[0] && sc[0] === sc[1])) {
        const d = [0, 1].map(U => st.int[U] - st.mis[U]);
        if (d[0] === d[1]) return finish(st, [...Array(st.n).keys()], '打成平手');
        const W = d[0] > d[1] ? 0 : 1; return finish(st, st.teams[W], '拦截减失误更多');
      }
      return newRound(st);
    }
  };
  function finish(st, winners, why) {
    st.over = true;
    const lab = st.coop ? (winners.length ? '全队胜利' : '全队失败') : winners.length === st.n ? '平局' : TN[teamOf(st, winners[0])].replace(/[{}a-z:]/g, '') + '胜';
    st.result = { winnerLabel: lab, reason: why, winners, score: [...Array(st.n).keys()].map(s => (winners.includes(s) ? 1 : 0)), lines: st.teams.map((t, U) => (st.coop ? '密词' : TN[U].replace(/[{}a-z:]/g, '')) + '：' + st.kw[U].join('、')) };
    NMC.pub(st, '{glow:' + lab + '}（' + why + '）');
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
  }
  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
