// 技能五子棋：15×15 五子棋，每下一颗子攒 1 点能量（⚡，最多6），落子前可以花能量放一个技能。
// 一回合最多用一个技能；除了“策反”，用完技能还要照常落子。规则全在引擎里校验，界面只显示 view 给的选项。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const N = 15, MAXE = 6;
  const SK = {
    rock: { e: '🪨', n: '落石', c: 3, d: '在一个空位放一块石头，谁都不能再下在那里（护盾不怕，震天雷能炸掉）。然后照常落子。' },
    shield: { e: '🛡', n: '护盾', c: 1, d: '给自己的一颗棋子套上护盾，狂风、悔棋令、策反、震天雷都动不了它。然后照常落子。' },
    undo: { e: '↩️', n: '悔棋令', c: 3, d: '把对手刚下的那一颗子拿掉（有护盾的不行）。然后照常落子。' },
    freeze: { e: '❄️', n: '冰封', c: 3, d: '对手下一回合不能用技能，也不涨能量。然后照常落子。' },
    wind: { e: '🌪', n: '狂风', c: 4, d: '吹走对手任意一颗没有护盾的棋子。然后照常落子。' },
    double: { e: '⏩', n: '连下', c: 5, d: '这回合落两颗子。第二颗不能直接连成五。' },
    turn: { e: '🔀', n: '策反', c: 5, d: '把对手一颗没有护盾的棋子变成你的颜色，但变完不能直接连成五。用了这回合就不再落子。' },
    bomb: { e: '💣', n: '震天雷', c: 6, d: '炸掉一个3×3范围里所有没有护盾的棋子和石头（自己的也炸）。然后照常落子。' },
  };
  const KEYS = Object.keys(SK);
  const TARGETED = { rock: 1, shield: 1, wind: 1, turn: 1, bomb: 1 };
  const STONE_T = { shield: 1, wind: 1, turn: 1 }; // 目标是棋子的技能：棋盘上给能选的子描边
  const xy = i => '(' + (i % N + 1) + ',' + (Math.floor(i / N) + 1) + ')';
  const CE = { 1: '⚫', 2: '⚪' };
  const G = { id: 'sgomoku', name: '技能五子棋', min: 2, max: 2, openInfo: true, SK, desc: '五子棋加技能：每下一颗子攒1点能量，攒够了能落石挡路、吹走对手的子、策反、连下两子、扔震天雷……先连成五颗的人胜。约15分钟。' };

  const col = (st, s) => (s === st.black ? 1 : 2);
  const sname = k => SK[k].e + SK[k].n;
  const turnPhase = st => NMC.newPhase(st, 'turn', { label: '轮到 ' + NMC.seatName(st, st.cur) + ' ' + CE[col(st, st.cur)] + (st.dbl === 2 ? ' · 连下第2颗' : ''), seconds: 600, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] });

  G.setup = function (names) {
    const st = { game: 'sgomoku', n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null,
      bd: Array(N * N).fill(0), sh: Array(N * N).fill(0), black: R.int(2), last: -1, lastSeat: -1, moves: 0, line: [], fx: [],
      en: [0, 0], used: null, arm: null, dbl: 0, frozen: -1 };
    st.en[1 - st.black] = 1; // 后手先送1点能量
    st.cur = st.black;
    NMC.pub(st, NMC.seatShort(st.black) + ' 执{b:⚫黑}先走，' + NMC.seatShort(1 - st.black) + ' 执⚪白（后手先送 1⚡）。');
    turnPhase(st);
    return st;
  };

  function lineAt(bd, i) {
    const c = bd[i]; if (c !== 1 && c !== 2) return null;
    const x = i % N, y = Math.floor(i / N);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const ln = [i];
      for (const sg of [1, -1]) { let a = x + dx * sg, b = y + dy * sg; while (a >= 0 && a < N && b >= 0 && b < N && bd[b * N + a] === c) { ln.push(b * N + a); a += dx * sg; b += dy * sg; } }
      if (ln.length >= 5) return ln;
    }
    return null;
  }
  // 在 i 落 c 色能不能直接连成五
  function makesFive(bd, i, c) { if (bd[i]) return false; bd[i] = c; const r = !!lineAt(bd, i); bd[i] = 0; return r; }
  function convFive(bd, i, c) { const o = bd[i]; bd[i] = c; const r = !!lineAt(bd, i); bd[i] = o; return r; }
  const area = i => { const x = i % N, y = Math.floor(i / N), out = []; for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (a >= 0 && a < N && b >= 0 && b < N) out.push(b * N + a); return out; };
  const empties = st => st.bd.map((c, i) => (c ? -1 : i)).filter(i => i >= 0);

  // 技能的合法目标（不需要目标的返回 null，没有可用目标返回 []）
  function targets(st, s, k) {
    const me = col(st, s), op = 3 - me;
    if (k === 'rock') return empties(st);
    if (k === 'shield') return st.bd.map((c, i) => (c === me && !st.sh[i] ? i : -1)).filter(i => i >= 0);
    if (k === 'wind') return st.bd.map((c, i) => (c === op && !st.sh[i] ? i : -1)).filter(i => i >= 0);
    if (k === 'turn') return st.bd.map((c, i) => (c === op && !st.sh[i] && !convFive(st.bd, i, me) ? i : -1)).filter(i => i >= 0);
    if (k === 'bomb') return st.bd.map((_, i) => i).filter(i => area(i).some(j => st.bd[j] && !st.sh[j]));
    if (k === 'undo') return st.lastSeat === 1 - s && st.last >= 0 && st.bd[st.last] === op && !st.sh[st.last] ? [st.last] : [];
    return null;
  }
  function skillWhy(st, s, k) {
    if (st.used) return '这回合已经用过技能了';
    if (st.dbl) return '连下时不能再用技能';
    if (st.frozen === s) return '被冰封了，这回合不能用技能';
    if (st.en[s] < SK[k].c) return '能量不够（要 ' + SK[k].c + '⚡）';
    const t = targets(st, s, k);
    if (t && !t.length) return k === 'undo' ? '对手刚才没有落下能拿掉的子' : '没有可以用的目标';
    if (k === 'double' && empties(st).length < 2) return '空位不够';
    return null;
  }

  G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : []);
  G.board = st => [0, 1].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [CE[col(st, s)], '⚡' + st.en[s] + (st.frozen === s ? '❄️' : '')] }));

  G.view = function (st, s) {
    const ph = st.phase, my = ph.key === 'turn' && s === st.cur && !st.over;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: my, locked: false, selected: null, hint: '', compact: true };
    const bl = st.black, wh = 1 - st.black;
    const arm = my ? st.arm : null, tg = arm ? targets(st, s, arm) : [];
    v.fp = { side: [bl, wh], cur: st.cur, last: st.last, en: [st.en[bl], st.en[wh]], frozen: st.frozen };
    v.boards = [{ label: CE[1] + NMC.seatShort(bl) + ' ⚡{b:' + st.en[bl] + '}' + (st.frozen === bl ? '❄️' : '') + '　' + CE[2] + NMC.seatShort(wh) + ' ⚡{b:' + st.en[wh] + '}' + (st.frozen === wh ? '❄️' : '') + '　· 第' + (st.moves + 1) + '手', w: N, h: N, style: 'go sg',
      cells: st.bd.map((c, i) => (c === 1 ? 'b' : c === 2 ? 'w' : c === 3 ? 'rk' : '') + (st.sh[i] ? ' sh' : '') + (i === st.last ? ' last' : '') + (st.line.includes(i) ? ' win' : '') + (st.fx.includes(i) ? ' fx' : '') + (arm && STONE_T[arm] && tg.includes(i) ? ' tgt' : '')) }];
    if (st.over) return v;
    if (!my) { v.hint = '等 ' + NMC.seatName(st, st.cur) + (st.arm ? ' 选' + sname(st.arm) + '的目标。' : ' 落子。'); return v; }
    const me = col(st, s);
    if (arm) {
      v.info.push('{b:' + sname(arm) + '}（' + SK[arm].c + '⚡）：' + SK[arm].d);
      v.hint = { rock: '点一个空位放石头', shield: '点自己的一颗棋子套护盾', wind: '点对手一颗没有护盾的棋子吹走', turn: '点对手一颗没有护盾的棋子策反', bomb: '点一格，炸它和周围8格' }[arm] + '（点一下选中，再点一次确认）。';
      tg.forEach(i => v.options.push({ id: 't' + i, at: 'bd0_' + i, label: sname(arm) + ' ' + xy(i) }));
      v.options.push({ id: 'cancel', label: '↩不用了' });
      return v;
    }
    if (st.dbl === 2) {
      v.hint = '⏩连下第2颗：这颗不能直接连成五。';
      empties(st).forEach(i => { if (!makesFive(st.bd, i, me)) v.options.push({ id: 'm' + i, at: 'bd0_' + i, label: '落子 ' + xy(i) }); });
      if (!v.options.length) v.options.push({ id: 'skip2', label: '没地方下，结束回合' });
      return v;
    }
    v.hint = '你执' + CE[me] + ' ⚡' + st.en[s] + '：' + (st.used ? '已用' + sname(st.used) + '，现在落子。' : st.frozen === s ? '{c:被冰封，不能用技能}，直接落子。' : '可先用一个技能，再落子。');
    empties(st).forEach(i => v.options.push({ id: 'm' + i, at: 'bd0_' + i, label: '落子 ' + xy(i) }));
    if (!st.used && !st.dbl) KEYS.forEach(k => { const why = skillWhy(st, s, k); v.options.push({ id: 'k' + k, label: SK[k].e + SK[k].n + ' ' + SK[k].c + '⚡', disabled: !!why, why: why || '' }); });
    return v;
  };

  function endTurn(st, s, placed) {
    if (placed && st.frozen !== s) st.en[s] = Math.min(MAXE, st.en[s] + 1);
    if (st.frozen === s) st.frozen = -1;
    st.used = null; st.arm = null; st.dbl = 0;
    if (!empties(st).length) return finish(st, [], '棋盘下满');
    st.cur = 1 - s;
    turnPhase(st);
    return null;
  }
  function finish(st, winners, reason) {
    st.over = true; st.arm = null;
    st.result = { winnerLabel: winners.length === 1 ? NMC.seatName(st, winners[0]) + ' 胜' : '平局', reason, winners, score: [0, 1].map(s => (winners.includes(s) ? 1 : 0)), lines: [] };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}' + (reason ? '（' + reason + '）' : ''));
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }
  const who = (st, s) => NMC.seatShort(s) + CE[col(st, s)];

  function useSkill(st, s, k, t) {
    const me = col(st, s), op = 3 - me;
    st.en[s] -= SK[k].c; st.used = k; st.arm = null; st.fx = [];
    const tag = '{b:' + sname(k) + '}';
    if (k === 'rock') { st.bd[t] = 3; st.fx = [t]; NMC.pub(st, who(st, s) + ' 用' + tag + '，在 ' + xy(t) + ' 放了一块石头'); }
    else if (k === 'shield') { st.sh[t] = 1; st.fx = [t]; NMC.pub(st, who(st, s) + ' 用' + tag + '，给 ' + xy(t) + ' 的棋子套上护盾'); }
    else if (k === 'undo') { const i = st.last; st.bd[i] = 0; st.fx = [i]; st.last = -1; st.lastSeat = -1; NMC.pub(st, who(st, s) + ' 用' + tag + '，{y:拿掉了对手刚下的 ' + xy(i) + '}'); }
    else if (k === 'freeze') { st.frozen = 1 - s; NMC.pub(st, who(st, s) + ' 用' + tag + '，{c:' + NMC.seatShort(1 - s) + ' 下回合不能用技能、不涨能量}'); }
    else if (k === 'wind') { st.bd[t] = 0; st.fx = [t]; if (st.last === t) st.last = -1; NMC.pub(st, who(st, s) + ' 用' + tag + '，{y:吹走了 ' + xy(t) + ' 的' + CE[op] + '}'); }
    else if (k === 'double') { st.dbl = 1; NMC.pub(st, who(st, s) + ' 用' + tag + '，这回合落两颗子'); }
    else if (k === 'turn') {
      st.bd[t] = me; st.fx = [t]; st.last = t; st.lastSeat = s;
      NMC.pub(st, who(st, s) + ' 用' + tag + '，{r:把 ' + xy(t) + ' 的' + CE[op] + '变成了' + CE[me] + '}');
      return endTurn(st, s, false);
    } else if (k === 'bomb') {
      const hit = area(t).filter(j => st.bd[j] && !st.sh[j]);
      hit.forEach(j => { st.bd[j] = 0; if (st.last === j) st.last = -1; });
      st.fx = area(t);
      NMC.pub(st, who(st, s) + ' 用' + tag + '，{shake:{r:轰！}}' + xy(t) + ' 一带炸掉了 ' + hit.length + ' 颗');
    }
    return null;
  }

  G.act = function (st, s, ids) {
    if (st.phase.key !== 'turn' || s !== st.cur) return '还没轮到你';
    const id = String(ids[0]);
    if (id === 'resign') { NMC.pub(st, NMC.seatShort(s) + ' 认输'); return finish(st, [1 - s], '对手认输'); }
    if (id === 'cancel') { if (!st.arm) return '没有在选目标'; st.arm = null; return null; }
    if (id === 'skip2') { if (st.dbl !== 2) return '无效操作'; return endTurn(st, s, true); }
    if (id[0] === 'k') {
      const k = id.slice(1);
      if (!SK[k]) return '没有这个技能';
      if (st.arm) return '先选目标或取消';
      const why = skillWhy(st, s, k);
      if (why) return why;
      if (TARGETED[k]) { st.arm = k; return null; }
      return useSkill(st, s, k, targets(st, s, k) ? targets(st, s, k)[0] : -1);
    }
    if (id[0] === 't') {
      const k = st.arm, t = +id.slice(1);
      if (!k) return '先选技能';
      if (!targets(st, s, k).includes(t)) return '这里不能用' + SK[k].n;
      if (st.en[s] < SK[k].c) return '能量不够';
      return useSkill(st, s, k, t);
    }
    if (id[0] === 'm') {
      if (st.arm) return '先选技能目标或取消';
      const i = +id.slice(1), me = col(st, s);
      if (!(i >= 0 && i < N * N) || st.bd[i]) return '这里不能下';
      if (st.dbl === 2 && makesFive(st.bd, i, me)) return '连下的第2颗不能直接连成五';
      st.bd[i] = me; st.last = i; st.lastSeat = s; st.moves++;
      if (st.dbl !== 2) st.fx = st.used ? st.fx : [];
      const ln = lineAt(st.bd, i);
      if (ln) { st.line = ln; return finish(st, [s], '五子连珠'); }
      if (st.dbl === 1) {
        st.dbl = 2;
        if (!empties(st).length) return finish(st, [], '棋盘下满');
        turnPhase(st);
        return null;
      }
      return endTurn(st, s, true);
    }
    return '无效操作';
  };

  G.endPhase = function (st) {
    if (st.over || st.phase.key !== 'turn') return;
    st.arm = null;
    const s = st.cur, me = col(st, s);
    let empt = empties(st);
    if (st.dbl === 2) empt = empt.filter(i => !makesFive(st.bd, i, me));
    if (!empt.length) { endTurn(st, s, true); return; }
    const near = empt.filter(i => st.last >= 0 && Math.abs(i % N - st.last % N) <= 1 && Math.abs(Math.floor(i / N) - Math.floor(st.last / N)) <= 1);
    NMC.pub(st, NMC.seatShort(s) + ' 掉线太久，替他随机落子');
    G.act(st, s, ['m' + R.pick(near.length ? near : empt)]);
  };

  // ---------------- 补位机器人用的简单棋力：只看棋盘上公开的东西 ----------------
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  // 在 i 落 c 色后的形状分：连子数和两头是否空着
  function shapeScore(bd, i, c) {
    const x = i % N, y = Math.floor(i / N);
    let sc = 0;
    for (const [dx, dy] of DIRS) {
      let cnt = 1, open = 0;
      for (const sg of [1, -1]) {
        let a = x + dx * sg, b = y + dy * sg;
        while (a >= 0 && a < N && b >= 0 && b < N && bd[b * N + a] === c) { cnt++; a += dx * sg; b += dy * sg; }
        if (a >= 0 && a < N && b >= 0 && b < N && bd[b * N + a] === 0) open++;
      }
      if (cnt >= 5) sc += 1e6;
      else if (cnt === 4) sc += open === 2 ? 5e4 : open ? 6000 : 0;
      else if (cnt === 3) sc += open === 2 ? 4000 : open ? 400 : 0;
      else if (cnt === 2) sc += open === 2 ? 300 : open ? 40 : 0;
      else sc += open * 4;
    }
    return sc;
  }
  function bestCells(bd, me, allow) {
    const op = 3 - me;
    let any = false; for (const c of bd) if (c === 1 || c === 2) { any = true; break; }
    const list = [];
    for (let i = 0; i < N * N; i++) {
      if (bd[i] || (allow && !allow(i))) continue;
      if (!any) { list.push({ i, v: -Math.abs(i % N - 7) - Math.abs(Math.floor(i / N) - 7) }); continue; }
      const sc = shapeScore(bd, i, me) * 1.1 + shapeScore(bd, i, op) + R.int(8);
      list.push({ i, v: sc });
    }
    return list.sort((a, b) => b.v - a.v);
  }
  const winCells = (bd, c) => { const out = []; for (let i = 0; i < N * N; i++) if (makesFive(bd, i, c)) out.push(i); return out; };
  // 一颗对手棋子在不在对手的“连五威胁”线上（拿掉它能拆掉多少威胁）
  function threatStones(bd, op) {
    const w = winCells(bd, op), cnt = {};
    w.forEach(e => { bd[e] = op; const ln = lineAt(bd, e) || []; bd[e] = 0; ln.forEach(j => { if (j !== e) cnt[j] = (cnt[j] || 0) + 1; }); });
    return Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a]);
  }
  G.ai = function (st, s) {
    const v = G.view(st, s);
    const ok = (v.options || []).filter(o => !o.disabled), has = id => ok.some(o => o.id === id);
    if (!ok.length) return null;
    const me = col(st, s), op = 3 - me;
    const can = k => has('k' + k);
    if (st.arm) {
      const tg = targets(st, s, st.arm);
      if (st.arm === 'rock') { const w = winCells(st.bd, op); const t = w.find(i => tg.includes(i)); return 't' + (t !== undefined ? t : bestCells(st.bd, op)[0].i); }
      if (st.arm === 'wind' || st.arm === 'turn') {
        const ts = threatStones(st.bd, op).filter(i => tg.includes(i));
        if (ts.length) return 't' + ts[0];
        // 没有连五威胁时，挑对手周围同色子最多的那颗
        const nb = i => area(i).filter(j => st.bd[j] === op).length;
        return 't' + tg.slice().sort((a, b) => nb(b) - nb(a))[0];
      }
      if (st.arm === 'shield') { const nb = i => area(i).filter(j => st.bd[j] === me).length; return 't' + tg.slice().sort((a, b) => nb(b) - nb(a))[0]; }
      if (st.arm === 'bomb') { let b = tg[0], bv = -1e9; tg.forEach(i => { const a = area(i); const v2 = a.filter(j => st.bd[j] === op && !st.sh[j]).length * 2 - a.filter(j => st.bd[j] === me && !st.sh[j]).length * 3; if (v2 > bv) { bv = v2; b = i; } }); return 't' + b; }
      return 'cancel';
    }
    const place = allow => { const b = bestCells(st.bd, me, allow); return b.length ? 'm' + b[0].i : ok[0].id; };
    if (st.dbl === 2) return place(i => !makesFive(st.bd, i, me));
    const mine = winCells(st.bd, me);
    if (mine.length) return 'm' + mine[0];
    const threats = winCells(st.bd, op);
    if (threats.length >= 2) {
      if (threats.length === 2 && can('rock')) return 'krock';
      if (can('undo')) { st.bd[st.last] = 0; const left = winCells(st.bd, op).length; st.bd[st.last] = op; if (left <= 1) return 'kundo'; }
      if (can('wind')) return 'kwind';
      if (can('turn')) return 'kturn';
      if (can('bomb')) return 'kbomb';
    }
    if (threats.length) return 'm' + threats[0];
    // 有活三时连下：两颗子把它变成冲不掉的局面
    const best = bestCells(st.bd, me);
    // 要摆出活四时先冰封，让对手没法用技能两头一起堵
    const atk = best.length ? shapeScore(st.bd, best[0].i, me) : 0;
    if (can('double') && atk >= 4000 && R.int(2) === 0) return 'kdouble';
    if (can('freeze') && atk >= 4000 && st.en[1 - s] >= SK.rock.c) return 'kfreeze';
    if (can('shield') && st.en[s] >= MAXE && R.int(2) === 0) return 'kshield';
    // 能量攒满了：炸一片、策反或吹走对手最要紧的一颗
    if (can('bomb') && R.int(3) === 0) { const v2 = Math.max(...targets(st, s, 'bomb').map(i => { const a = area(i); return a.filter(j => st.bd[j] === op && !st.sh[j]).length * 2 - a.filter(j => st.bd[j] === me && !st.sh[j]).length * 3; })); if (v2 >= 6) return 'kbomb'; }
    if (can('turn') && R.int(3) === 0) return 'kturn';
    // 能量攒满了：吹走对手最要紧的一颗
    if (can('wind') && st.en[s] >= MAXE - 1 && R.int(2) === 0) return 'kwind';
    return best.length ? 'm' + best[0].i : ok[0].id;
  };

  NMC.register(G);
})(typeof window !== 'undefined' ? window : globalThis);
