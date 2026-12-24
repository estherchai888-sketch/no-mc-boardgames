// 狼人杀（3-12人，一个入口）：3人自动用「三人双身份」规则（dual.js）；4-12人用标准狼人杀。
// 星光当主持人。为了一台手机传着玩时不暴露谁有身份，夜里分两个阶段，每个人都要拿手机操作：
//   夜·一：狼人投刀、守卫守人、预言家查验；没能力的人选“最怀疑的人”（只作笔记）。
//   夜·二：女巫看刀口决定救/毒；其他人再点一次怀疑对象。
// 白天：公布昨夜出局 → 猎人开枪（如果有）→ 讨论 → 同时投票放逐（平票无人出局）→ 猎人开枪 → 入夜。
// 胜负：狼全部出局好人胜；8人及以上“屠边”（村民全灭或神职全灭）狼胜；7人及以下狼人数 ≥ 好人数时狼胜。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const CN = { wolf: '狼人', seer: '预言家', witch: '女巫', hunter: '猎人', guard: '守卫', vil: '村民' };
  const SETUP = {
    4: ['wolf', 'seer', 'vil', 'vil'],
    5: ['wolf', 'seer', 'witch', 'vil', 'vil'],
    6: ['wolf', 'wolf', 'seer', 'witch', 'vil', 'vil'],
    7: ['wolf', 'wolf', 'seer', 'witch', 'hunter', 'vil', 'vil'],
    8: ['wolf', 'wolf', 'seer', 'witch', 'hunter', 'guard', 'vil', 'vil'],
    9: ['wolf', 'wolf', 'wolf', 'seer', 'witch', 'hunter', 'vil', 'vil', 'vil'],
    10: ['wolf', 'wolf', 'wolf', 'seer', 'witch', 'hunter', 'guard', 'vil', 'vil', 'vil'],
    11: ['wolf', 'wolf', 'wolf', 'seer', 'witch', 'hunter', 'guard', 'vil', 'vil', 'vil', 'vil'],
    12: ['wolf', 'wolf', 'wolf', 'wolf', 'seer', 'witch', 'hunter', 'guard', 'vil', 'vil', 'vil', 'vil'],
  };
  const MAX_DAY = 12;
  const setupText = n => { const c = {}; SETUP[n].forEach(r => { c[r] = (c[r] || 0) + 1; }); return Object.keys(c).map(r => CN[r] + (c[r] > 1 ? '×' + c[r] : '')).join('、'); };
  const G = { id: 'wolf', name: '狼人杀', min: 3, max: 12, CN, SETUP,
    desc: '3人自动用「三人双身份」规则；4-12人是标准狼人杀（狼人、预言家、女巫、猎人、守卫、村民，按人数配）。星光当主持人，夜里每个人都要拿手机操作，看不出谁有身份。约20-40分钟。',
    variant: n => (n === 3 ? '3人：自动使用「三人双身份狼人杀」规则' : SETUP[n] ? n + '人配置：' + setupText(n) + (n >= 8 ? '（屠边）' : '') : '') };
  const D = () => NMC.games.dual;
  const isDual = st => st.game === 'dual';

  G.setup = function (names, opt) {
    const n = names.length;
    if (n === 3) { const st = D().setup(names, opt); NMC.pub(st, '3人局：使用「三人双身份狼人杀」规则。'); return st; }
    const roles = R.shuffle(SETUP[n].slice());
    const st = { game: 'wolf', n, names: names.slice(0, n), log: [], priv: {}, over: false, result: null, role: roles, alive: Array(n).fill(true),
      day: 1, antidote: true, poison: true, guardLast: null, notes: [...Array(n).keys()].map(() => []), night: null, hunterQ: [], lastDead: [] };
    NMC.pub(st, n + '人局：' + setupText(n) + '。' + (n >= 8 ? '狼人“屠边”：村民全部出局或神职全部出局，狼人就赢。' : '狼人数量追平好人时狼人赢。'));
    NMC.newPhase(st, 'deal', { label: '查看身份', seconds: 60, endEarly: 'all' });
    return st;
  };

  const alive = st => [...Array(st.n).keys()].filter(s => st.alive[s]);
  const roleOf = (st, s) => st.role[s];
  const nm = (st, s) => NMC.seatName(st, s);
  const seatOpts = (st, bad, none) => alive(st).map(t => ({ id: 's' + t, label: nm(st, t), disabled: !!bad(t) })).concat(none ? [{ id: 'none', label: none }] : []);

  G.activeSeats = function (st) {
    if (isDual(st)) return D().activeSeats(st);
    const k = st.phase.key;
    if (k === 'deal') return [...Array(st.n).keys()];
    if (k === 'hunter') return [st.hunterQ[0]];
    return alive(st);
  };
  G.board = function (st) {
    if (isDual(st)) return D().board(st);
    return [...Array(st.n).keys()].map(s => ({ seat: s, name: nm(st, s), alive: st.alive[s], tags: st.alive[s] ? [] : ['出局'] }));
  };
  G.publicInfo = function (st) {
    if (isDual(st)) return D().publicInfo ? D().publicInfo(st) : [st.phase.label];
    if (st.phase.key === 'day') return ['{big:第' + st.day + '天}', st.lastDead.length ? '昨夜出局：{r:' + st.lastDead.map(s => nm(st, s)).join('、') + '}' : '{g:昨夜是平安夜}', '大家讨论（出局的人可以先说遗言），讨论完点下面的按钮去投票。'];
    return [st.phase.label];
  };

  G.view = function (st, s) {
    if (isDual(st)) return D().view(st, s);
    const ph = st.phase, k = ph.key;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', compact: true };
    v.table = [...Array(st.n).keys()].map(t => ({ player: t, out: !st.alive[t], label: st.alive[t] ? (k === 'vote' || k === 'n1' || k === 'n2' ? (ph.acts[t] ? '{g:✓}' : '…') : '') : '{r:出局}' }));
    v.fp = { k, alive: st.alive.slice(), votes: st.vt || null };
    if (s < 0 || s >= st.n) return v;
    const r = roleOf(st, s);
    v.cards = [{ k: r, name: CN[r], open: false }];
    if (r === 'wolf') v.info.push('狼队友：' + (alive(st).concat([...Array(st.n).keys()].filter(t => !st.alive[t])).filter(t => t !== s && st.role[t] === 'wolf').map(t => nm(st, t) + (st.alive[t] ? '' : '（出局）')).join('、') || '没有，你是独狼'));
    if (r === 'witch') v.info.push('解药：' + (st.antidote ? '{g:还在}' : '已用') + '　毒药：' + (st.poison ? '{g:还在}' : '已用'));
    st.notes[s].slice(-4).forEach(x => v.info.push(x));
    if (st.over) return v;
    if (k === 'deal') { v.canAct = true; v.hint = '点“你的牌”翻开看身份，记住后确认。'; v.options = [{ id: 'ok', label: '我记住了' }]; return v; }
    if (!st.alive[s]) { v.hint = '你已出局，不能再发言或投票（遗言除外）。'; return v; }
    if (k === 'n1') {
      v.canAct = true;
      if (r === 'wolf') {
        const mates = alive(st).filter(t => t !== s && st.role[t] === 'wolf' && ph.acts[t]);
        v.hint = '【狼人】选今晚要刀的人。狼人们投票，票多的人被刀（平票随机）。' + (mates.length ? '队友已选：' + mates.map(t => nm(st, t) + '→' + (ph.acts[t][0] === 'none' ? '空刀' : NMC.seatShort(+ph.acts[t][0].slice(1)))).join('，') : '');
        v.options = seatOpts(st, () => false, '空刀');
      } else if (r === 'guard') { v.hint = '【守卫】选今晚守护的人（可以守自己，不能连续两晚守同一人）。'; v.options = seatOpts(st, t => t === st.guardLast, '不守'); }
      else if (r === 'seer') { v.hint = '【预言家】选一个人查验，下一个阶段告诉你结果。'; v.options = seatOpts(st, t => t === s); }
      else { v.hint = '你今晚没有行动。选一个你最怀疑的人（只是给自己记笔记，不影响结果）。'; v.options = seatOpts(st, t => t === s); }
      return v;
    }
    if (k === 'n2') {
      v.canAct = true;
      if (r === 'witch') {
        const vic = st.night.victim;
        v.hint = '【女巫】' + (st.antidote ? (vic !== null ? '今晚被刀的是 {r:' + nm(st, vic) + '}。' : '今晚没有人被刀。') : '解药已用，看不到刀口。') + '每晚最多用一瓶药。';
        if (st.antidote && vic !== null && vic !== s) v.options.push({ id: 'save', label: '用解药救 ' + nm(st, vic) });
        if (st.poison) alive(st).filter(t => t !== s).forEach(t => v.options.push({ id: 'p' + t, label: '毒 ' + nm(st, t) }));
        v.options.push({ id: 'none', label: '不用药' });
      } else { v.hint = '再选一次你怀疑的人（所有人这一步都一样，免得被看出谁有身份）。'; v.options = seatOpts(st, t => t === s); }
      return v;
    }
    if (k === 'day') { v.hint = '讨论，讨论完全员点按钮去投票。'; v.earlyLabel = '讨论完了，去投票'; return v; }
    if (k === 'vote') { v.canAct = true; v.hint = '投票放逐一人，或弃票。票数唯一最多的人出局，平票没人出局。'; v.options = seatOpts(st, t => t === s, '弃票'); return v; }
    if (k === 'hunter') {
      if (st.hunterQ[0] !== s) { v.hint = '等猎人决定要不要开枪。'; return v; }
      v.canAct = true; v.locked = false; v.hint = '【猎人】你出局了，可以开枪带走一个人。'; v.options = seatOpts(st, t => t === s, '不开枪'); return v;
    }
    return v;
  };

  G.act = function (st, s, ids) {
    if (isDual(st)) return D().act(st, s, ids);
    const k = st.phase.key;
    if (k === 'hunter') { if (st.hunterQ[0] !== s) return '不是你'; return shoot(st, ids[0]); }
    st.phase.acts[s] = ids;
    return null;
  };

  function kill(st, s, why) {
    if (!st.alive[s]) return;
    st.alive[s] = false;
    if (why) NMC.pub(st, nm(st, s) + ' ' + why);
  }
  function checkWin(st) {
    const al = alive(st);
    const w = al.filter(s => st.role[s] === 'wolf').length, good = al.length - w;
    if (w === 0) return finish(st, 'good', '狼人全部出局。');
    if (st.n >= 8) {
      if (!al.some(s => st.role[s] === 'vil')) return finish(st, 'wolf', '村民全部出局（屠边）。');
      if (!al.some(s => ['seer', 'witch', 'hunter', 'guard'].includes(st.role[s]))) return finish(st, 'wolf', '神职全部出局（屠边）。');
    } else if (w >= good) return finish(st, 'wolf', '狼人数量追平了好人。');
    if (st.day > MAX_DAY) return finish(st, 'draw', '打满' + MAX_DAY + '天还没分出胜负。');
    return false;
  }
  function finish(st, side, reason) {
    st.over = true;
    const win = s => (side === 'draw' ? true : (st.role[s] === 'wolf') === (side === 'wolf'));
    st.result = { winnerLabel: side === 'good' ? '好人阵营胜' : side === 'wolf' ? '狼人阵营胜' : '平局', reason, winners: [...Array(st.n).keys()].filter(win),
      score: [...Array(st.n).keys()].map(s => (win(s) ? 1 : 0)), lines: [...Array(st.n).keys()].map(s => nm(st, s) + '：' + CN[st.role[s]] + (st.alive[s] ? '' : '（出局）')) };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}　' + reason);
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return true;
  }
  function nightStart(st) {
    st.night = { victim: null, guard: null, seer: null };
    NMC.newPhase(st, 'n1', { label: '第' + st.day + '夜 · 阶段一', seconds: 60, endEarly: 'all' });
  }
  // 猎人开枪队列；结束后接着走 then
  function hunterOr(st, dead, then) {
    st.afterHunt = then;
    st.hunterQ = dead.filter(s => st.role[s] === 'hunter' && !(st.night && st.night.poisoned === s));
    if (st.hunterQ.length) { NMC.newPhase(st, 'hunter', { kind: 'private', label: '猎人开枪', seconds: 60, hideTimer: true, endEarly: 'all', lapSeats: [st.hunterQ[0]] }); return; }
    then();
  }
  function shoot(st, id) {
    const h = st.hunterQ.shift();
    if (id && id !== 'none') { const t = +id.slice(1); NMC.pub(st, '{shake:{r:' + nm(st, h) + ' 是猎人，开枪带走了 ' + nm(st, t) + '}}'); kill(st, t, null); if (st.role[t] === 'hunter') st.hunterQ.push(t); }
    else NMC.pub(st, nm(st, h) + ' 没有开枪。');
    if (checkWin(st)) return null;
    if (st.hunterQ.length) { NMC.newPhase(st, 'hunter', { kind: 'private', label: '猎人开枪', seconds: 60, hideTimer: true, endEarly: 'all', lapSeats: [st.hunterQ[0]] }); return null; }
    st.afterHunt();
    return null;
  }
  const toDay = st => () => NMC.newPhase(st, 'day', { kind: 'public', label: '第' + st.day + '天 · 讨论', seconds: 600, hideTimer: true, endEarly: 'consensus' });
  const toNight = st => () => { st.day++; if (checkWin(st)) return; nightStart(st); };

  G.endPhase = function (st) {
    if (isDual(st)) return D().endPhase(st);
    const ph = st.phase, k = ph.key;
    if (st.over) return;
    const pick = s => (ph.acts[s] ? ph.acts[s][0] : null);
    if (k === 'deal') return nightStart(st);
    if (k === 'n1') {
      const wolves = alive(st).filter(s => st.role[s] === 'wolf');
      const tally = {};
      wolves.forEach(w => { const p = pick(w); const t = p && p !== 'none' ? +p.slice(1) : null; if (t !== null && st.alive[t]) tally[t] = (tally[t] || 0) + 1; });
      const ks = Object.keys(tally).map(Number);
      if (ks.length) { const mx = Math.max(...ks.map(t => tally[t])); st.night.victim = R.pick(ks.filter(t => tally[t] === mx)); }
      else if (wolves.some(w => !ph.acts[w])) st.night.victim = R.pick(alive(st).filter(t => st.role[t] !== 'wolf')); // 狼人掉线：网页替他随机刀一个好人
      alive(st).forEach(s => {
        const p = pick(s), t = p && p !== 'none' ? +p.slice(1) : null;
        if (st.role[s] === 'guard') { st.night.guard = t; st.guardLast = t; }
        if (st.role[s] === 'seer' && t !== null) st.notes[s].push('🔮 第' + st.day + '夜查验：' + nm(st, t) + ' 是 ' + (st.role[t] === 'wolf' ? '{r:狼人}' : '{g:好人}'));
      });
      NMC.newPhase(st, 'n2', { label: '第' + st.day + '夜 · 阶段二', seconds: 60, endEarly: 'all' });
      return;
    }
    if (k === 'n2') {
      const N = st.night;
      let saved = false;
      alive(st).forEach(s => {
        if (st.role[s] !== 'witch') return;
        const p = pick(s);
        if (p === 'save' && st.antidote && N.victim !== null) { st.antidote = false; saved = true; }
        else if (p && p[0] === 'p' && st.poison) { st.poison = false; N.poisoned = +p.slice(1); }
      });
      const dead = [];
      if (N.victim !== null && !saved && N.guard !== N.victim) dead.push(N.victim);
      if (N.poisoned !== undefined && !dead.includes(N.poisoned)) dead.push(N.poisoned);
      dead.forEach(s => kill(st, s, null));
      st.lastDead = dead;
      NMC.pub(st, '天亮了。' + (dead.length ? '昨夜出局：{r:' + dead.map(s => nm(st, s)).join('、') + '}' : '{g:昨夜是平安夜}'));
      if (checkWin(st)) return;
      return hunterOr(st, dead, toDay(st));
    }
    if (k === 'day') return NMC.newPhase(st, 'vote', { label: '第' + st.day + '天 · 投票', seconds: 60, endEarly: 'all' });
    if (k === 'vote') {
      st.vt = { id: st.phaseId, v: [...Array(st.n).keys()].map(s => (st.alive[s] && pick(s) && pick(s) !== 'none' ? +pick(s).slice(1) : null)) };
      const tally = {};
      alive(st).forEach(s => { const p = pick(s); if (p && p !== 'none') { const t = +p.slice(1); tally[t] = (tally[t] || 0) + 1; } });
      NMC.pub(st, '投票：' + alive(st).map(s => NMC.seatShort(s) + '→' + (pick(s) && pick(s) !== 'none' ? NMC.seatShort(+pick(s).slice(1)) : '弃')).join('　'));
      const ks = Object.keys(tally).map(Number);
      const mx = ks.length ? Math.max(...ks.map(t => tally[t])) : 0;
      const top = ks.filter(t => tally[t] === mx);
      if (top.length === 1) {
        const t = top[0];
        kill(st, t, '被投票放逐出局。');
        if (checkWin(st)) return;
        st.night = null;
        return hunterOr(st, [t], toNight(st));
      }
      NMC.pub(st, '{y:平票或没人投票，今天没人出局}');
      return toNight(st)();
    }
    if (k === 'hunter') return shoot(st, 'none');
  };

  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
