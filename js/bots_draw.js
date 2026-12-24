// 团建画画游戏的机器人：会画（照着内置简笔画一笔笔画）、会猜（把看到的画和内置形状模板比对）、会写字、会投票。
// 只看自己座位的 view：看不到答案，只有画、分类、字数这些公开信息。没有接任何AI，认画就是比较笔画的分布。
(function (root) {
  const NMC = root.NMC, B = NMC.bots, R = NMC.rng, Ink = NMC.Ink;
  const { BR, pick, chance } = B;
  const G = 8, O = 4;
  const A64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';

  // ---------- 认画 ----------
  const unit = f => { const n = Math.sqrt(f.reduce((a, v) => a + v * v, 0)) || 1; return f.map(v => v / n); };
  let TPL = null;
  function templates() { return TPL || (TPL = Object.keys(NMC.DOODLES).map(w => ({ w, c: NMC.DOODLES[w].c, t: NMC.DOODLES[w].t.map(s => unit([...s].map(ch => A64.indexOf(ch)))) }))); }
  // 特征：把画缩放到 8×8 格，统计每格里 4 个方向的笔画长度
  function feature(ink) {
    const st = ink.filter(s => s[0] !== 10).map(s => Ink.dec(s[2])).filter(s => s.length > 1);
    if (!st.length) return null;
    const xs = st.flatMap(s => s.map(p => p[0])), ys = st.flatMap(s => s.map(p => p[1]));
    const a = Math.min(...xs), b = Math.min(...ys), w = Math.max(...xs) - a, d = Math.max(...ys) - b, S = Math.max(w, d);
    if (S < 60) return null;
    const ox = (S - w) / 2, oy = (S - d) / 2, f = new Array(G * G * O).fill(0);
    st.forEach(s => { for (let i = 1; i < s.length; i++) {
      const dx = s[i][0] - s[i - 1][0], dy = s[i][1] - s[i - 1][1], L = Math.hypot(dx, dy); if (!L) continue;
      const an = (Math.atan2(dy, dx) + Math.PI) % Math.PI / Math.PI * O, o0 = Math.floor(an) % O, fr = an - Math.floor(an), n = Math.max(1, Math.ceil(L / S * 32));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = (s[i - 1][0] + dx * t - a + ox) / S * (G - 1), y = (s[i - 1][1] + dy * t - b + oy) / S * (G - 1);
        const x0 = Math.min(G - 2, Math.floor(x)), y0 = Math.min(G - 2, Math.floor(y)), u = x - x0, v = y - y0, m = L / n / S;
        [[x0, y0, (1 - u) * (1 - v)], [x0 + 1, y0, u * (1 - v)], [x0, y0 + 1, (1 - u) * v], [x0 + 1, y0 + 1, u * v]].forEach(([xx, yy, q]) => { const j = (yy * G + xx) * O; f[j + o0] += m * q * (1 - fr); f[j + (o0 + 1) % O] += m * q * fr; });
      }
    } });
    return unit(f.map(Math.sqrt));
  }
  // 返回按相似度排好的 [{w, s}]
  function recognize(ink) {
    const f = feature(ink); if (!f) return [];
    return templates().map(T => ({ w: T.w, c: T.c, s: Math.max(...T.t.map(t => t.reduce((a, v, i) => a + v * f[i], 0))) })).sort((x, y) => y.s - x.s);
  }

  // ---------- 会画 ----------
  const doodle = w => { // 先找同一个词，再找同类的（真人写的怪词，机器人只能瞎画）
    const D = NMC.DOODLES, hit = Object.keys(D).find(k => NMC.sameWord(w, { w: k, a: [] }));
    const known = NMC.DRAWWORDS.find(x => x.w === w), same = known ? Object.keys(D).filter(k => D[k].c === known.c) : [];
    return pick(D[hit || pick(same.length ? same : Object.keys(D))].d).split(' ');
  };
  const inkOf = strokes => strokes.map(p => [0, 0, p]);

  // ---------- 你画我猜 ----------
  BR.drawguess = Object.assign({}, BR.any, {
    act(C) {
      const x = C.v.lx, m = C.mem, pf = C.W.pace / 1200;
      if (x.key === 'choose') { const i = x.opts.findIndex(o => NMC.DOODLES[o.w]); return ['w', String(Math.max(0, i))]; }
      if (x.key !== 'draw' && x.key !== 'draw2') return null;
      if (m.turn !== x.turn) { m.turn = x.turn; m.job = null; m.tried = []; m.at = C.now + (9000 + R.int(12000)) * pf; }
      if (x.drawer === C.s) {
        if (!m.job) m.job = { s: doodle(x.word), i: 0, j: 0, at: 0 };
        const J = m.job;
        if (J.i < J.s.length && C.now >= J.at && C.W.ink) { // 每次画几个点，看起来像真的在画
          const chunk = J.s[J.i].slice(J.j, J.j + 20);
          C.W.ink(C.s, J.j ? ['a', chunk] : ['b', 0, 0, chunk]);
          J.j += 20; J.at = C.now + 250 * pf;
          if (J.j >= J.s[J.i].length) { J.i++; J.j = 0; J.at = C.now + 500 * pf; }
        }
        return null;
      }
      if (C.now < m.at || !x.ink.length) return null;
      m.at = C.now + (9000 + R.int(12000)) * pf;
      const said = m.tried.concat(x.feed.filter(f => f.t).map(f => f.t));
      const fits = w => w.length === x.mask.length && x.mask.every((c, i) => !c || c === w[i]) && !said.includes(w);
      const pool = NMC.DRAWWORDS.filter(w => w.c === x.cat && fits(w.w)); if (!pool.length) return null;
      const seen = recognize(x.ink).filter(r => pool.some(w => w.w === r.w));
      // 看着不像任何会认的东西，就在同分类同字数的词里蒙一个
      const g = seen.length && seen[0].s > 0.6 && chance(0.8) ? seen[0].w : pick(pool).w;
      m.tried.push(g);
      return ['g', g];
    },
  });

  // ---------- 提笔忘字 ----------
  BR.forget = Object.assign({}, BR.any, {
    act(C) {
      const x = C.v.lx, m = C.mem, pf = C.W.pace / 1200;
      if (x.key === 'judge') return ['ab']; // 机器人不评真人的字
      if (x.key === 'ear') return ['ok'];
      if (x.key !== 'write') return null;
      if (m.wpid !== x.pid) { m.wpid = x.pid; m.at = C.now + (4000 + R.int(9000)) * pf; }
      if (C.now < m.at) return null;
      const q = NMC.HARDCHARS.find(h => NMC.dictation(h) === x.q.say), ok = [0, 0.85, 0.65, 0.42][x.q.l];
      if (chance(ok)) return ['c', q.ch];
      return q.bad && chance(0.7) ? ['c', q.bad] : ['no'];
    },
  });

  // ---------- 传画接龙 ----------
  BR.relay = Object.assign({}, BR.any, {
    act(C) {
      const x = C.v.lx, m = C.mem, pf = C.W.pace / 1200;
      if (m.wpid !== x.pid) { m.wpid = x.pid; m.liked = false; m.at = C.now + ({ word: 2000, draw: 9000, guess: 5000, album: 1500 }[x.key] + R.int(5000)) * pf; }
      if (C.now < m.at) return x.key === 'album' ? undefined : null;
      if (x.key === 'word') return ['w', String(R.int(2) ? 0 : R.int(3))];
      if (x.key === 'draw') return ['ink', JSON.stringify(inkOf(doodle(x.word)))];
      if (x.key === 'guess') { const r = recognize(x.ink); return ['g', r.length && r[0].s > 0.55 ? (chance(0.85) ? r[0] : pick(r.slice(0, 4))).w : pick(NMC.DRAWWORDS.filter(w => w.l < 3)).w]; }
      if (x.key === 'album' && !m.liked) { m.liked = true; const c = x.book.pages.map((p, i) => i).filter(i => x.book.pages[i].t !== 'word' && x.book.pages[i].s !== C.s && x.book.pages[i].v.length); if (c.length) return ['like', String(pick(c))]; }
      return null;
    },
  });

  // ---------- 画里有鬼 ----------
  BR.ghost = Object.assign({}, BR.any, {
    act(C) {
      const x = C.v.lx, m = C.mem, pf = C.W.pace / 1200;
      if (m.wpid !== x.pid) { m.wpid = x.pid; m.at = C.now + ({ look: 1500, turn: 2500, vote: 9000, last: 5000 }[x.key] + R.int(4000)) * pf; }
      if (C.now < m.at) return null;
      if (x.key === 'look') return ['ok'];
      const inCat = Object.keys(NMC.DOODLES).filter(k => NMC.DOODLES[k].c === x.cat);
      const seen = () => recognize(x.lines.map(l => [0, 0, l.p])).filter(r => r.c === x.cat);
      if (x.key === 'turn') {
        // 知道题目的照题目画一笔；鬼先看前面的人画得像什么，再装模作样添一笔
        const r = x.word ? null : seen(), w = x.word || (r.length ? r[0].w : pick(inCat));
        if (!m.lines) m.lines = doodle(w).slice().sort((a, b) => b.length - a.length);
        const p = m.lines.length ? m.lines.shift() : doodle(w)[0];
        return ['ink', JSON.stringify([[0, 0, p.slice(0, 1600)]])];
      }
      if (x.key === 'vote') { const o = C.st.names.map((_, i) => i).filter(i => i !== C.s); const t = m.suspect !== undefined && m.suspect !== null && m.suspect !== C.s ? m.suspect : pick(o); return ['v', String(t)]; }
      if (x.key === 'last') { const r = seen().filter(k => k.w.length === x.len); const p = NMC.DRAWWORDS.filter(w => w.c === x.cat && w.l < 3 && w.w.length === x.len); return ['g', r.length && r[0].s > 0.5 ? r[0].w : pick(p).w]; }
      return null;
    },
    note(C, m, tg) { if (/鬼|怀疑|可疑|投/.test(m.text) && tg.length && !tg.includes(C.s) && chance(0.4)) C.mem.suspect = tg[0]; },
    hear(C, m, it, tg) {
      if (it.includes('vote')) { const s = C.mem.suspect; return s !== undefined && s !== null ? '我投' + (s + 1) + '号。' : '还在看，谁那一笔最没用？'; }
      if (it.includes('ident') || (tg.includes(C.s) && /鬼|怀疑|可疑/.test(m.text))) { if (tg.includes(C.s) && chance(0.5)) C.mem.suspect = m.s; return pick(['我不是鬼，我那一笔画得很关键好吗。', '我知道画的是什么，只是手笨。', '你怎么不说说你自己那一笔？']); }
      return null;
    },
    opener(C) {
      const o = C.st.names.map((_, i) => i).filter(i => i !== C.s), t = pick(o); if (!chance(C.P.talk)) return null;
      C.mem.suspect = t; return { text: pick([(t + 1) + '号那一笔是什么意思？', '我觉得' + (t + 1) + '号不知道画的是什么。', (t + 1) + '号画得好犹豫啊。']) };
    },
  });

  NMC.recognize = recognize;
  if (typeof module !== 'undefined') module.exports = NMC;
})(typeof window !== 'undefined' ? window : globalThis);
