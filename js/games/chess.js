// 中国象棋、国际象棋：严格回合制，只有轮到的人能走，房主端用完整规则校验每一步。
// 走法：先点自己的一颗棋子（立刻选中，能去的位置亮出小点），再点目标格选中、点第二次（或按确认）走子。
// 机器人用 alpha-beta 搜索（3层 + 吃子延伸），只看棋盘本身，不作弊。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;

  function finish(st, winners, reason) {
    st.over = true;
    st.result = { winnerLabel: winners.length === 1 ? NMC.seatName(st, winners[0]) + ' 胜' : '和棋', reason, winners, score: [0, 1].map(s => (winners.includes(s) ? 1 : 0)), lines: [] };
    NMC.pub(st, '{glow:' + st.result.winnerLabel + '}' + (reason ? '（' + reason + '）' : ''));
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    return null;
  }

  // 座位 -> 颜色（0 = 红/白，先走）
  const colorOf = (st, s) => (s === st.first ? 0 : 1);

  // ---------------- 通用搜索（负极大值 + alpha-beta + 吃子延伸） ----------------
  const MATE = 100000;
  const BUDGET = {};
  function search(api, pos, depth, alpha, beta, ply, stats) {
    if (++stats.n > stats.max) throw BUDGET;
    const ms = api.legal(pos);
    if (!ms.length) return api.noMoves(pos, ply);
    if (depth <= 0) return qsearch(api, pos, alpha, beta, 4, stats);
    ms.sort((a, b) => b.ord - a.ord);
    for (const m of ms) {
      const v = -search(api, api.make(pos, m), depth - 1, -beta, -alpha, ply + 1, stats);
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function qsearch(api, pos, alpha, beta, qd, stats) {
    if (++stats.n > stats.max) throw BUDGET;
    const stand = api.evaluate(pos);
    if (stand >= beta || qd <= 0) return stand;
    if (stand > alpha) alpha = stand;
    const caps = api.pseudo(pos.bd, pos.side, pos).filter(m => m.cap).sort((a, b) => b.ord - a.ord);
    for (const m of caps) {
      const np = api.make(pos, m);
      if (api.inCheck(np.bd, pos.side)) continue;
      const v = -qsearch(api, np, -beta, -alpha, qd - 1, stats);
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  // 根节点：逐个算分，在“和最好的差不多”的走法里随机挑一个，避免每局一模一样
  // 逐层加深：先算浅的保底，深一层算不完（超过计算量上限，免得手机卡住）就用浅一层的结果
  function bestMove(api, pos, depth, slack, max) {
    let best = null;
    for (let d = 1; d <= depth; d++) {
      try { best = rootSearch(api, pos, d, slack, d === 1 ? Infinity : (max || 12000)); } catch (e) { if (e !== BUDGET) throw e; break; }
    }
    return best;
  }
  function rootSearch(api, pos, depth, slack, max) {
    const ms = api.legal(pos);
    if (!ms.length) return null;
    ms.sort((a, b) => b.ord - a.ord);
    const stats = { n: 0, max };
    const scored = [];
    let best = -Infinity;
    for (const m of ms) {
      const v = -search(api, api.make(pos, m), depth - 1, -MATE * 2, -(best - (slack || 0)) + 1, 1, stats);
      scored.push([m, v]);
      if (v > best) best = v;
    }
    const top = scored.filter(x => x[1] >= best - (slack || 0)).map(x => x[0]);
    return R.pick(top);
  }

  // ======================================================================
  // 中国象棋
  // ======================================================================
  const XQ = (function () {
    const W = 9, H = 10;
    const sd = p => (p ? (p[0] === 'r' ? 0 : 1) : -1);
    const inPal = (x, y, s) => x >= 3 && x <= 5 && (s === 0 ? y >= 7 && y <= 9 : y >= 0 && y <= 2);
    const ownHalf = (y, s) => (s === 0 ? y >= 5 : y <= 4);
    const fwd = s => (s === 0 ? -1 : 1);
    const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    const KN = [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [-2, 1], [2, -1], [-2, -1]];
    const VAL = { K: 0, A: 200, B: 200, N: 400, R: 900, C: 450, P: 100 };
    function init() {
      const bd = Array(W * H).fill(null);
      const back = 'RNBAKABNR';
      for (let x = 0; x < 9; x++) { bd[x] = 'b' + back[x]; bd[9 * W + x] = 'r' + back[x]; }
      bd[2 * W + 1] = 'bC'; bd[2 * W + 7] = 'bC'; bd[7 * W + 1] = 'rC'; bd[7 * W + 7] = 'rC';
      for (let x = 0; x < 9; x += 2) { bd[3 * W + x] = 'bP'; bd[6 * W + x] = 'rP'; }
      return { bd, side: 0 };
    }
    const ok = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
    function pseudo(bd, s) {
      const out = [];
      const add = (f, t) => { const c = bd[t]; if (c && sd(c) === s) return; out.push({ f, t, cap: !!c, ord: c ? VAL[c[1]] * 10 - VAL[bd[f][1]] / 10 + 1 : 0 }); };
      for (let i = 0; i < W * H; i++) {
        const p = bd[i]; if (!p || sd(p) !== s) continue;
        const x = i % W, y = (i / W) | 0, k = p[1];
        if (k === 'K') { for (const [dx, dy] of ORTH) { const a = x + dx, b = y + dy; if (inPal(a, b, s)) add(i, b * W + a); } }
        else if (k === 'A') { for (const [dx, dy] of DIAG) { const a = x + dx, b = y + dy; if (inPal(a, b, s)) add(i, b * W + a); } }
        else if (k === 'B') { for (const [dx, dy] of DIAG) { const a = x + 2 * dx, b = y + 2 * dy; if (ok(a, b) && ownHalf(b, s) && !bd[(y + dy) * W + x + dx]) add(i, b * W + a); } }
        else if (k === 'N') {
          for (const [dx, dy] of KN) {
            const a = x + dx, b = y + dy; if (!ok(a, b)) continue;
            const leg = Math.abs(dx) === 2 ? y * W + x + dx / 2 : (y + dy / 2) * W + x;
            if (!bd[leg]) add(i, b * W + a);
          }
        } else if (k === 'R' || k === 'C') {
          for (const [dx, dy] of ORTH) {
            let a = x + dx, b = y + dy, screen = false;
            while (ok(a, b)) {
              const t = b * W + a;
              if (!screen) { if (!bd[t]) add(i, t); else { if (k === 'R') { add(i, t); break; } screen = true; } }
              else if (bd[t]) { if (sd(bd[t]) !== s) add(i, t); break; }
              a += dx; b += dy;
            }
          }
        } else if (k === 'P') {
          const b = y + fwd(s); if (ok(x, b)) add(i, b * W + x);
          if (!ownHalf(y, s)) { if (x > 0) add(i, i - 1); if (x < W - 1) add(i, i + 1); }
        }
      }
      return out;
    }
    const kingSq = (bd, s) => bd.indexOf(s === 0 ? 'rK' : 'bK');
    // by 方是否在攻击 sq（只用于判断将帅是否被将军，含“将帅照面”）
    function attacked(bd, sq, by) {
      const x = sq % W, y = (sq / W) | 0;
      for (const [dx, dy] of ORTH) {
        let a = x + dx, b = y + dy, n = 0;
        while (ok(a, b)) {
          const p = bd[b * W + a];
          if (p) {
            if (n === 0) { if (sd(p) === by && (p[1] === 'R' || (p[1] === 'K' && dx === 0))) return true; n = 1; }
            else { if (sd(p) === by && p[1] === 'C') return true; break; }
          }
          a += dx; b += dy;
        }
      }
      for (const [dx, dy] of KN) { // 马在 (x-dx, y-dy)，跳到 sq
        const a = x - dx, b = y - dy; if (!ok(a, b)) continue;
        const p = bd[b * W + a]; if (p !== (by === 0 ? 'rN' : 'bN')) continue;
        const leg = Math.abs(dx) === 2 ? b * W + a + dx / 2 : (b + dy / 2) * W + a;
        if (!bd[leg]) return true;
      }
      const pw = by === 0 ? 'rP' : 'bP';
      const by_ = y - fwd(by); // 兵从后面一格往前吃
      if (ok(x, by_) && bd[by_ * W + x] === pw) return true;
      for (const a of [x - 1, x + 1]) if (ok(a, y) && bd[y * W + a] === pw && !ownHalf(y, by)) return true;
      return false;
    }
    const inCheck = (bd, s) => attacked(bd, kingSq(bd, s), 1 - s);
    function make(pos, m) { const bd = pos.bd.slice(); bd[m.t] = bd[m.f]; bd[m.f] = null; return { bd, side: 1 - pos.side }; }
    function legal(pos) { return pseudo(pos.bd, pos.side).filter(m => !inCheck(make(pos, m).bd, pos.side)); }
    // 估值：子力 + 位置（马炮占中、兵过河）
    function evaluate(pos) {
      let sc = 0;
      const bd = pos.bd;
      for (let i = 0; i < W * H; i++) {
        const p = bd[i]; if (!p) continue;
        const s = sd(p), x = i % W, y = (i / W) | 0, k = p[1];
        let v = VAL[k];
        const adv = s === 0 ? 9 - y : y; // 前进了多少行
        if (k === 'P') { if (adv >= 5) v += 80 + (x >= 2 && x <= 6 ? 30 : 0) - (adv === 9 ? 60 : 0); }
        else if (k === 'N') v += (4 - Math.abs(x - 4)) * 8 + Math.min(adv, 6) * 6;
        else if (k === 'C') v += (x === 4 ? 25 : 0) + (adv <= 3 ? 0 : 5);
        else if (k === 'R') v += Math.min(adv, 6) * 5 + (x === 0 || x === 8 ? 0 : 10);
        sc += s === 0 ? v : -v;
      }
      return pos.side === 0 ? sc : -sc;
    }
    const noMoves = (pos, ply) => -MATE + ply; // 象棋：无子可走（将死或困毙）都判负
    // 中文记谱：炮二平五、马8进7、前车进一……
    const NM = [{ K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵' }, { K: '将', A: '士', B: '象', N: '马', R: '车', C: '炮', P: '卒' }];
    const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const fileOf = (x, s) => (s === 0 ? 9 - x : x + 1);
    const num = (n, s) => (s === 0 ? CN[n - 1] : String(n));
    function notation(bd, m) {
      const p = bd[m.f], s = sd(p), k = p[1];
      const fx = m.f % W, fy = (m.f / W) | 0, tx = m.t % W, ty = (m.t / W) | 0;
      const dy = ty - fy;
      let act;
      if (dy === 0) act = '平' + num(fileOf(tx, s), s);
      else {
        const forward = s === 0 ? dy < 0 : dy > 0;
        act = (forward ? '进' : '退') + num('NBA'.includes(k) ? fileOf(tx, s) : Math.abs(dy), s);
      }
      const same = [];
      for (let y = 0; y < H; y++) if (bd[y * W + fx] === p) same.push(y);
      if (same.length >= 2 && same.length <= 3) {
        same.sort((a, b) => (s === 0 ? a - b : b - a)); // 前面的在前
        const idx = same.indexOf(fy);
        const tag = same.length === 2 ? ['前', '后'][idx] : ['前', '中', '后'][idx];
        return tag + NM[s][k] + act;
      }
      return NM[s][k] + num(fileOf(fx, s), s) + act;
    }
    const key = pos => pos.bd.map(p => p || '.').join('') + pos.side;
    return { W, H, sd, init, pseudo, legal, make, inCheck, evaluate, noMoves, notation, key, kingSq, NM, VAL };
  })();

  // ======================================================================
  // 国际象棋
  // ======================================================================
  const CH = (function () {
    const W = 8, H = 8;
    const sd = p => (p ? (p[0] === 'w' ? 0 : 1) : -1);
    const ok = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
    const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    const KN = [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [-2, 1], [2, -1], [-2, -1]];
    const VAL = { K: 0, Q: 900, R: 500, B: 330, N: 320, P: 100 };
    function init() {
      const bd = Array(64).fill(null);
      const back = 'RNBQKBNR';
      for (let x = 0; x < 8; x++) { bd[x] = 'b' + back[x]; bd[8 + x] = 'bP'; bd[48 + x] = 'wP'; bd[56 + x] = 'w' + back[x]; }
      return { bd, side: 0, cr: 'KQkq', ep: -1, hm: 0 };
    }
    function attacked(bd, sq, by) {
      const x = sq % 8, y = (sq / 8) | 0;
      const P = by === 0 ? 'w' : 'b';
      const py = by === 0 ? y + 1 : y - 1; // 白兵从下往上吃
      for (const a of [x - 1, x + 1]) if (ok(a, py) && bd[py * 8 + a] === P + 'P') return true;
      for (const [dx, dy] of KN) { const a = x + dx, b = y + dy; if (ok(a, b) && bd[b * 8 + a] === P + 'N') return true; }
      for (const [dx, dy] of ORTH.concat(DIAG)) { const a = x + dx, b = y + dy; if (ok(a, b) && bd[b * 8 + a] === P + 'K') return true; }
      for (const [dirs, kinds] of [[ORTH, 'RQ'], [DIAG, 'BQ']]) {
        for (const [dx, dy] of dirs) {
          let a = x + dx, b = y + dy;
          while (ok(a, b)) { const p = bd[b * 8 + a]; if (p) { if (p[0] === P && kinds.includes(p[1])) return true; break; } a += dx; b += dy; }
        }
      }
      return false;
    }
    const kingSq = (bd, s) => bd.indexOf(s === 0 ? 'wK' : 'bK');
    const inCheck = (bd, s) => attacked(bd, kingSq(bd, s), 1 - s);
    function pseudo(bd, s, pos) {
      const out = [];
      const add = (f, t, extra) => {
        const c = bd[t]; if (c && sd(c) === s) return false;
        const m = Object.assign({ f, t, cap: !!c, ord: c ? VAL[c[1]] * 10 - VAL[bd[f][1]] / 10 + 1 : 0 }, extra || {});
        out.push(m); return !c;
      };
      for (let i = 0; i < 64; i++) {
        const p = bd[i]; if (!p || sd(p) !== s) continue;
        const x = i % 8, y = (i / 8) | 0, k = p[1];
        if (k === 'P') {
          const dy = s === 0 ? -1 : 1, start = s === 0 ? 6 : 1, last = s === 0 ? 0 : 7;
          const promo = (f, t, cap) => { for (const q of 'QRBN') out.push({ f, t, cap, pr: q, ord: (q === 'Q' ? 8000 : 0) + (cap ? VAL[bd[t][1]] * 10 : 0) }); };
          const t1 = (y + dy) * 8 + x;
          if (ok(x, y + dy) && !bd[t1]) {
            if (y + dy === last) promo(i, t1, false); else out.push({ f: i, t: t1, cap: false, ord: 0 });
            const t2 = (y + 2 * dy) * 8 + x;
            if (y === start && !bd[t2]) out.push({ f: i, t: t2, cap: false, ord: 0, dbl: true });
          }
          for (const a of [x - 1, x + 1]) {
            if (!ok(a, y + dy)) continue;
            const t = (y + dy) * 8 + a, c = bd[t];
            if (c && sd(c) !== s) { if (y + dy === last) promo(i, t, true); else out.push({ f: i, t, cap: true, ord: VAL[c[1]] * 10 - 10 + 1 }); }
            else if (!c && pos && t === pos.ep) out.push({ f: i, t, cap: true, ep: true, ord: 990 });
          }
        } else if (k === 'N' || k === 'K') {
          for (const [dx, dy] of (k === 'N' ? KN : ORTH.concat(DIAG))) { const a = x + dx, b = y + dy; if (ok(a, b)) add(i, b * 8 + a); }
          if (k === 'K' && pos) { // 王车易位
            const row = s === 0 ? 7 : 0, cr = pos.cr;
            if (i === row * 8 + 4 && !attacked(bd, i, 1 - s)) {
              const P = s === 0 ? 'w' : 'b';
              if (cr.includes(s === 0 ? 'K' : 'k') && bd[row * 8 + 7] === P + 'R' && !bd[row * 8 + 5] && !bd[row * 8 + 6] && !attacked(bd, row * 8 + 5, 1 - s) && !attacked(bd, row * 8 + 6, 1 - s)) out.push({ f: i, t: row * 8 + 6, cap: false, castle: 'K', ord: 50 });
              if (cr.includes(s === 0 ? 'Q' : 'q') && bd[row * 8] === P + 'R' && !bd[row * 8 + 1] && !bd[row * 8 + 2] && !bd[row * 8 + 3] && !attacked(bd, row * 8 + 3, 1 - s) && !attacked(bd, row * 8 + 2, 1 - s)) out.push({ f: i, t: row * 8 + 2, cap: false, castle: 'Q', ord: 40 });
            }
          }
        } else {
          const dirs = k === 'R' ? ORTH : k === 'B' ? DIAG : ORTH.concat(DIAG);
          for (const [dx, dy] of dirs) { let a = x + dx, b = y + dy; while (ok(a, b) && add(i, b * 8 + a)) { a += dx; b += dy; } }
        }
      }
      return out;
    }
    function make(pos, m) {
      const bd = pos.bd.slice(), p = bd[m.f], s = sd(p);
      let cr = pos.cr;
      const capt = bd[m.t] || m.ep;
      bd[m.t] = m.pr ? p[0] + m.pr : p; bd[m.f] = null;
      if (m.ep) bd[m.t + (s === 0 ? 8 : -8)] = null;
      if (m.castle) { const row = s === 0 ? 56 : 0; if (m.castle === 'K') { bd[row + 5] = bd[row + 7]; bd[row + 7] = null; } else { bd[row + 3] = bd[row]; bd[row] = null; } }
      const strip = c => { cr = cr.replace(c, ''); };
      if (p[1] === 'K') { if (s === 0) { strip('K'); strip('Q'); } else { strip('k'); strip('q'); } }
      for (const [sq, c] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === sq || m.t === sq) strip(c);
      return { bd, side: 1 - s, cr, ep: m.dbl ? (m.f + m.t) / 2 : -1, hm: p[1] === 'P' || capt ? 0 : pos.hm + 1 };
    }
    function legal(pos) { return pseudo(pos.bd, pos.side, pos).filter(m => !inCheck(make(pos, m).bd, pos.side)); }
    const CENTER = i => { const x = i % 8, y = (i / 8) | 0; return 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)); };
    function evaluate(pos) {
      let sc = 0, mat = 0;
      const bd = pos.bd;
      for (let i = 0; i < 64; i++) { const p = bd[i]; if (p && p[1] !== 'K' && p[1] !== 'P') mat += VAL[p[1]]; }
      const endgame = mat < 2600;
      for (let i = 0; i < 64; i++) {
        const p = bd[i]; if (!p) continue;
        const s = sd(p), y = (i / 8) | 0, k = p[1];
        let v = VAL[k];
        const adv = s === 0 ? 6 - y : y - 1;
        if (k === 'P') v += adv * (endgame ? 20 : 6) + (CENTER(i) >= 2.5 ? 15 : 0);
        else if (k === 'N' || k === 'B') v += CENTER(i) * 10 - ((s === 0 ? y === 7 : y === 0) ? 15 : 0);
        else if (k === 'Q') v += CENTER(i) * 2;
        else if (k === 'K') v += endgame ? CENTER(i) * 12 : ((s === 0 ? y === 7 : y === 0) ? 15 : -20) + (i % 8 === 6 || i % 8 === 2 || i % 8 === 1 ? 15 : 0);
        sc += s === 0 ? v : -v;
      }
      return pos.side === 0 ? sc : -sc;
    }
    const noMoves = (pos, ply) => (inCheck(pos.bd, pos.side) ? -MATE + ply : 0);
    const FILES = 'abcdefgh';
    const sqn = i => FILES[i % 8] + (8 - ((i / 8) | 0));
    const ZH = { K: '王', Q: '后', R: '车', B: '象', N: '马', P: '' };
    function notation(pos, m) {
      const p = pos.bd[m.f], k = p[1];
      let t;
      if (m.castle) t = m.castle === 'K' ? 'O-O（短易位）' : 'O-O-O（长易位）';
      else {
        let dis = '';
        if (k !== 'P') {
          const rivals = legal(pos).filter(o => o.t === m.t && o.f !== m.f && pos.bd[o.f] === p);
          if (rivals.length) {
            if (!rivals.some(o => o.f % 8 === m.f % 8)) dis = FILES[m.f % 8];
            else if (!rivals.some(o => ((o.f / 8) | 0) === ((m.f / 8) | 0))) dis = String(8 - ((m.f / 8) | 0));
            else dis = sqn(m.f);
          }
        } else if (m.cap) dis = FILES[m.f % 8];
        t = ZH[k] + dis + (m.cap ? 'x' : '') + sqn(m.t) + (m.pr ? '=' + ZH[m.pr] : '') + (m.ep ? '（吃过路兵）' : '');
      }
      const np = make(pos, m);
      if (inCheck(np.bd, np.side)) t += legal(np).length ? '+' : '#';
      return t;
    }
    const key = pos => pos.bd.map(p => p || '.').join('') + pos.side + pos.cr + (pos.ep >= 0 && legal(pos).some(m => m.ep) ? pos.ep : '');
    // 子力不足以将死：王对王、王+单象/单马对王、王象对王象且象同色
    function insufficient(bd) {
      const ps = []; bd.forEach((p, i) => { if (p && p[1] !== 'K') ps.push([p, i]); });
      if (!ps.length) return true;
      if (ps.length === 1 && 'BN'.includes(ps[0][0][1])) return true;
      if (ps.every(([p]) => p[1] === 'B')) { const col = ps.map(([, i]) => ((i % 8) + ((i / 8) | 0)) % 2); return col.every(c => c === col[0]); }
      return false;
    }
    return { W, H, sd, init, pseudo, legal, make, inCheck, evaluate, noMoves, notation, key, insufficient, kingSq, sqn, ZH, VAL };
  })();

  // ======================================================================
  // 共用的对局外壳
  // ======================================================================
  function makeGame(cfg) {
    const A = cfg.api, N = A.W * A.H;
    const G = { id: cfg.id, name: cfg.name, min: 2, max: 2, openInfo: true, desc: cfg.desc };
    const turnPhase = st => NMC.newPhase(st, 'turn', { label: '轮到 ' + NMC.seatName(st, st.cur) + ' ' + cfg.sideName[colorOf(st, st.cur)].replace(/\{\w+:|\}/g, ''), seconds: 900, hideTimer: true, endEarly: 'all', lapSeats: [st.cur] });
    G.setup = function (names) {
      const st = { game: cfg.id, n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null, first: R.int(2), pos: A.init(), pick: null, promo: null, last: null, hist: [], plies: 0, caps: [[], []] };
      st.cur = st.first;
      NMC.pub(st, NMC.seatShort(st.first) + ' 执' + cfg.sideName[0] + '先走，' + NMC.seatShort(1 - st.first) + ' 执' + cfg.sideName[1] + '。');
      st.hist.push({ key: A.key(st.pos), chk: false, by: 1, cap: false });
      turnPhase(st);
      return st;
    };
    // 座位 -> 颜色（0 = 红/白 先走）
    G.activeSeats = st => (st.phase.key === 'turn' ? [st.cur] : []);
    G.board = st => [0, 1].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [cfg.sideName[colorOf(st, s)].replace(/\{\w+:|\}/g, '')] }));
    function legalFrom(st, f) { return A.legal(st.pos).filter(m => m.f === f); }
    G.view = function (st, s) {
      const ph = st.phase, my = ph.key === 'turn' && s === st.cur && !st.over;
      const v = { title: ph.label, info: [], options: [], pick: 1, canAct: my, locked: false, selected: null, hint: '', compact: true };
      const mine = s === 0 || s === 1 ? colorOf(st, s) : 0;
      v.fp = { side: [st.first, 1 - st.first], cur: st.cur, caps: [st.caps[0].map(cfg.glyph), st.caps[1].map(cfg.glyph)] };
      const flip = mine === 1; // 自己的一方永远在下面
      const d2b = d => (flip ? N - 1 - d : d);
      const b2d = b => (flip ? N - 1 - b : b);
      const P = st.pos;
      const all = my ? A.legal(P) : [];
      const pick = my ? st.pick : null;
      const tgt = pick !== null ? all.filter(m => m.f === pick) : [];
      const chkK = !st.over && A.inCheck(P.bd, P.side) ? A.kingSq(P.bd, P.side) : -1;
      const cells = [], text = [];
      for (let d = 0; d < N; d++) {
        const b = d2b(d), p = P.bd[b];
        const cls = [cfg.cellClass(d)]; // 棋盘线条按显示位置画（棋盘旋转180°后形状不变）
        if (p) cls.push(cfg.pieceClass(p));
        if (st.last && (st.last.f === b || st.last.t === b)) cls.push(st.last.f === b ? 'lf' : 'lt');
        if (b === pick) cls.push('pk');
        if (b === chkK) cls.push('chk');
        const tm = tgt.find(m => m.t === b);
        if (tm) cls.push(p || tm.ep ? 'cap' : 'dst');
        cells.push(cls.join(' '));
        text.push(p ? cfg.glyph(p) : '');
      }
      const capLine = c => st.caps[c].map(p => cfg.glyph(p)).join('');
      v.boards = [{ label: cfg.label(st, s, mine, capLine), w: A.W, h: A.H, style: cfg.style, cells, text }];
      if (st.over) return v;
      if (!my) { v.hint = s === 0 || s === 1 ? '等 ' + NMC.seatName(st, st.cur) + ' 走棋。' + (chkK >= 0 ? '{r:对方被将军}' : '') : '观战中。'; return v; }
      if (st.promo) {
        v.hint = '兵到底线了，选择升变成什么：';
        for (const q of 'QRBN') v.options.push({ id: 'q' + q, label: cfg.glyph(P.bd[st.promo.f][0] + q) + ' ' + A.ZH[q], now: true });
        v.options.push({ id: 'x', label: '↩ 换一步', now: true });
        return v;
      }
      const movable = [...new Set(all.map(m => m.f))];
      if (pick === null) {
        v.hint = (chkK >= 0 ? '{r:你被将军了！}' : '') + '点一颗你的棋子，能走的位置会亮出小点。';
      } else {
        v.hint = (chkK >= 0 ? '{r:你被将军了！}' : '') + '点亮点的位置选中，再点一次走子。也可以换一颗棋子。';
        const seen = new Set();
        tgt.forEach(m => { if (seen.has(m.t)) return; seen.add(m.t); v.options.push({ id: 't' + m.t, at: 'bd0_' + b2d(m.t), label: cfg.moveLabel(st, m) }); });
      }
      movable.forEach(f => { if (f !== pick) v.options.push({ id: 'p' + f, at: 'bd0_' + b2d(f), label: '选中 ' + cfg.glyph(P.bd[f]), now: true }); });
      if (pick !== null) v.options.push({ id: 'x', at: 'bd0_' + b2d(pick), label: '放下', now: true });
      v.options.push({ id: 'resign', label: '🏳 认输' });
      return v;
    };
    function doMove(st, s, m) {
      const P = st.pos;
      const txt = cfg.notation(P, m);
      const victim = m.ep ? P.bd[m.t + (P.side === 0 ? 8 : -8)] : P.bd[m.t];
      if (victim) st.caps[P.side].push(victim);
      st.pos = A.make(P, m);
      st.last = { f: m.f, t: m.t };
      st.pick = null; st.promo = null; st.plies++;
      const np = st.pos, chk = A.inCheck(np.bd, np.side);
      NMC.pub(st, NMC.seatShort(s) + ' ' + cfg.sideName[P.side] + ' ' + txt + (chk ? ' {r:将军！}' : ''));
      st.hist.push({ key: A.key(np), chk, by: P.side, cap: !!victim });
      const o = 1 - s;
      if (!A.legal(np).length) return cfg.noMoves(st, s, o, chk);
      const r = cfg.drawCheck(st, s, o);
      if (r) return r;
      st.cur = o;
      turnPhase(st);
      return null;
    }
    G.act = function (st, s, ids) {
      if (st.phase.key !== 'turn' || s !== st.cur) return '还没轮到你';
      const id = ids[0];
      if (id === 'resign') { NMC.pub(st, NMC.seatShort(s) + ' 认输'); return finish(st, [1 - s], '对手认输'); }
      if (id === 'x') { st.pick = null; st.promo = null; return null; }
      if (st.promo && id[0] === 'q') {
        const m = A.legal(st.pos).find(x => x.f === st.promo.f && x.t === st.promo.t && x.pr === id[1]);
        if (!m) return '不能这样升变';
        return doMove(st, s, m);
      }
      const n = +id.slice(1);
      if (!Number.isInteger(n) || n < 0 || n >= N) return '无效位置';
      if (id[0] === 'p') { if (!legalFrom(st, n).length) return '这颗棋子现在走不了'; st.pick = n; st.promo = null; return null; }
      if (id[0] === 't') {
        if (st.pick === null) return '先选一颗棋子';
        const ms = legalFrom(st, st.pick).filter(m => m.t === n);
        if (!ms.length) return '不能走到这里';
        if (ms[0].pr) { st.promo = { f: st.pick, t: n }; return null; }
        return doMove(st, s, ms[0]);
      }
      return '无效操作';
    };
    // 掉线太久：替他走一步（选一个看起来不坏的走法）
    G.endPhase = function (st) {
      if (st.over || st.phase.key !== 'turn') return;
      NMC.pub(st, NMC.seatShort(st.cur) + ' 太久没走，替他走一步');
      const m = bestMove(A, st.pos, 1, 30);
      st.pick = null; st.promo = null;
      doMove(st, st.cur, m);
    };
    // 机器人：算出一步，拆成“选子 → 选目标 →（升变）”几个点击
    G.aiMove = function (st, depth) { return bestMove(A, st.pos, depth || 3, 12); };
    G.aiClicks = function (st, m) { const out = []; if (st.pick !== m.f) out.push('p' + m.f); out.push('t' + m.t); if (m.pr) out.push('q' + m.pr); return out; };
    G.api = A;
    NMC.register(G);
    return G;
  }

  // ---------------- 中国象棋外壳 ----------------
  makeGame({
    id: 'xiangqi', name: '中国象棋', api: XQ, style: 'xq',
    desc: '红黑双方轮流走子，将死或困毙对方的将（帅）就赢。马走日、象走田、车走直线、炮隔子打。约20分钟。',
    sideName: ['{r:红方}', '黑方'],
    cellClass(b) {
      const x = b % 9, y = (b / 9) | 0, c = [];
      if (x === 0) c.push('el'); if (x === 8) c.push('er');
      if (y === 0 || (y === 5 && x > 0 && x < 8)) c.push('et');
      if (y === 9 || (y === 4 && x > 0 && x < 8)) c.push('eb');
      const pal = { '3,0': 'dbr', '5,0': 'dbl', '4,1': 'dx', '3,2': 'dtr', '5,2': 'dtl', '3,7': 'dbr', '5,7': 'dbl', '4,8': 'dx', '3,9': 'dtr', '5,9': 'dtl' }[x + ',' + y];
      if (pal) c.push(pal);
      return c.join(' ');
    },
    pieceClass: p => (p[0] === 'r' ? 'xr' : 'xb'),
    glyph: p => XQ.NM[p[0] === 'r' ? 0 : 1][p[1]],
    moveLabel(st, m) { return '走 ' + XQ.notation(st.pos.bd, m) + (st.pos.bd[m.t] ? '，吃掉' + XQ.NM[1 - st.pos.side][st.pos.bd[m.t][1]] : ''); },
    notation: (P, m) => XQ.notation(P.bd, m),
    label(st, s, mine, capLine) {
      const r = NMC.seatShort(st.first), b = NMC.seatShort(1 - st.first);
      return '{r:红}' + r + ' 对 黑' + b + ' · 第' + (Math.floor(st.plies / 2) + 1) + '回合' + (st.caps[0].length || st.caps[1].length ? '　红吃:' + (capLine(0) || '—') + ' 黑吃:' + (capLine(1) || '—') : '');
    },
    noMoves(st, s, o, chk) { return finish(st, [s], chk ? '绝杀' : '困毙（对方无子可走）'); },
    drawCheck(st, s, o) {
      const H = st.hist, k = H[H.length - 1].key;
      const occ = H.map((h, i) => (h.key === k ? i : -1)).filter(i => i >= 0);
      if (occ.length >= 3) {
        // 重复局面：从第一次出现以来，一方步步将军（长将）判负；双方都没有长将就判和
        const seg = H.slice(occ[0] + 1);
        const always = c => seg.filter(h => h.by === c).every(h => h.chk);
        const cs = colorOf(st, s), co = 1 - cs;
        if (always(cs) && !always(co)) return finish(st, [o], NMC.seatShort(s) + ' 长将，判负');
        if (always(co) && !always(cs)) return finish(st, [s], NMC.seatShort(o) + ' 长将，判负');
        return finish(st, [], '同一局面重复三次');
      }
      // 自然限着：双方 60 回合没有吃子
      let quiet = 0;
      for (let i = H.length - 1; i > 0 && !H[i].cap; i--) quiet++;
      if (quiet >= 120) return finish(st, [], '60回合没有吃子');
      // 双方都只剩不能过河的子
      if (!st.pos.bd.some(p => p && 'RNCP'.includes(p[1]))) return finish(st, [], '双方都没有进攻子力');
      return null;
    },
  });

  // ---------------- 国际象棋外壳 ----------------
  const CG = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
  makeGame({
    id: 'chess', name: '国际象棋', api: CH, style: 'ch',
    desc: '白黑双方轮流走子，将死对方的王就赢。含王车易位、吃过路兵、兵升变，逼和、三次重复、50步无吃子、子力不足都判和。约25分钟。',
    sideName: ['⚪白方', '⚫黑方'],
    cellClass(b) { return ((b % 8) + ((b / 8) | 0)) % 2 ? 'D' : 'L'; },
    pieceClass: p => (p[0] === 'w' ? 'cw' : 'cb'),
    glyph: p => CG[p[1]] + '\uFE0E',
    moveLabel(st, m) { return '走 ' + CH.notation(st.pos, m); },
    notation: (P, m) => CH.notation(P, m),
    label(st, s, mine, capLine) {
      const w = NMC.seatShort(st.first), b = NMC.seatShort(1 - st.first);
      return '⚪' + w + ' 对 ⚫' + b + ' · 第' + (Math.floor(st.plies / 2) + 1) + '回合' + (st.caps[0].length || st.caps[1].length ? '　白吃:' + (capLine(0) || '—') + ' 黑吃:' + (capLine(1) || '—') : '');
    },
    noMoves(st, s, o, chk) { return chk ? finish(st, [s], '将死') : finish(st, [], '逼和（对方没有合法走法，但没被将军）'); },
    drawCheck(st) {
      const H = st.hist, k = H[H.length - 1].key;
      if (H.filter(h => h.key === k).length >= 3) return finish(st, [], '同一局面重复三次');
      if (st.pos.hm >= 100) return finish(st, [], '50回合没有吃子或动兵');
      if (CH.insufficient(st.pos.bd)) return finish(st, [], '双方子力都不足以将死');
      return null;
    },
  });

  NMC.boardAI = { XQ, CH, bestMove, search };
})(typeof window !== 'undefined' ? window : globalThis);
