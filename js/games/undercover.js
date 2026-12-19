// 谁是卧底：3人标准版 + 2人“同词还是异词”
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;

  function describePhase(st) {
    const sp = st.order[st.speakerIdx];
    NMC.newPhase(st, 'describe', {
      kind: 'public', label: '第' + st.round + '轮描述 · 请 ' + NMC.seatName(st, sp) + ' 发言', seconds: 30, speaker: sp,
    });
  }
  function startRound(st) {
    const al = st.order0.filter(s => st.alive[s]);
    st.order = al; st.speakerIdx = 0;
    describePhase(st);
  }
  function nextSpeaker(st) {
    st.speakerIdx++;
    if (st.speakerIdx < st.order.length) return describePhase(st), true;
    return false;
  }
  function describeView(st, s, v) {
    v.hint = '轮到 ' + NMC.seatName(st, st.phase.speaker) + ' 用一句话描述自己的词，不能直接说出词。';
    v.options = [{ id: 'next', label: '说完了，下一位' }];
    v.canAct = s === st.phase.speaker; v.locked = false;
  }

  // ---------- 3人标准版 ----------
  const U = {
    id: 'undercover', name: '谁是卧底（3人）', min: 3, max: 3,
    desc: '1名卧底拿到不同的词，每个人都不知道自己是不是卧底。约5-10分钟。',
  };
  U.setup = function (names, opt) {
    const p = NMC.drawPair(opt && opt.usedWords);
    const under = R.int(3);
    const st = {
      game: 'undercover', n: 3, names: names.slice(0, 3), log: [], priv: {}, over: false, result: null,
      pair: p, under, words: [0, 1, 2].map(s => (s === under ? p.b : p.a)), alive: [true, true, true],
      round: 1, order0: R.shuffle([0, 1, 2]),
    };
    NMC.newPhase(st, 'deal', { label: '查看词语', seconds: 30, endEarly: 'all' });
    NMC.pub(st, '对局开始：1名卧底，2名平民。第2轮描述后开始投票。');
    return st;
  };
  U.activeSeats = st => [0, 1, 2].filter(s => st.alive[s]);
  U.board = st => [0, 1, 2].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: st.alive[s], tags: st.alive[s] ? [] : ['已出局'] }));
  U.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: ['你的词：' + st.words[s]], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.cards = [{ k: 'word', name: st.words[s], sub: '你的词' }];
    if (st.over) return v;
    if (ph.key === 'deal') { v.hint = '记住你的词。你不知道自己是不是卧底。'; v.options = [{ id: 'ok', label: '我记住了' }]; v.canAct = true; return v; }
    if (!st.alive[s] && ph.key !== 'counter') { v.hint = '你已出局，请安静旁观。'; return v; }
    if (ph.key === 'describe') { describeView(st, s, v); return v; }
    if (ph.key === 'vote') {
      v.canAct = true; v.hint = '投出你认为的卧底，或弃票。得票唯一最多者出局；平票则再描述一轮。';
      v.options = U.activeSeats(st).filter(t => t !== s).map(t => ({ id: 's' + t, label: NMC.seatName(st, t) })).concat([{ id: 'none', label: '弃票' }]);
      return v;
    }
    if (ph.key === 'counter') {
      if (s !== st.under) { v.hint = '卧底正在猜平民的词，请等待。'; return v; }
      v.canAct = true; v.hint = '你是卧底！从下面6个词里猜出平民的词，猜中即反败为胜。';
      v.options = st.choices.map((w, i) => ({ id: 'w' + i, label: w }));
      return v;
    }
    return v;
  };
  U.act = function (st, s, ids) {
    if (st.phase.key === 'describe') { U.endPhase(st); return null; }
    st.phase.acts[s] = ids; return null;
  };
  function endU(st, underWin, reason) {
    st.over = true;
    const winners = underWin ? [st.under] : [0, 1, 2].filter(s => s !== st.under);
    st.result = {
      winnerLabel: underWin ? '卧底胜' : '平民胜', reason, winners,
      lines: ['平民词：' + st.pair.a + '，卧底词：' + st.pair.b, '卧底是 ' + NMC.seatName(st, st.under)],
      score: [0, 1, 2].map(s => (winners.includes(s) ? (underWin ? 3 : 1) : 0)),
      usedWord: st.pair.a + '|' + st.pair.b,
    };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '对局结束：' + st.result.winnerLabel + '。' + reason);
  }
  U.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'deal') return startRound(st);
    if (ph.key === 'describe') {
      if (nextSpeaker(st)) return;
      if (st.round >= 2) { NMC.newPhase(st, 'vote', { label: '第' + st.round + '轮投票', seconds: 30, endEarly: 'all' }); return; }
      st.round++; return startRound(st);
    }
    if (ph.key === 'vote') {
      const tally = {}; const parts = [];
      U.activeSeats(st).forEach(s => {
        const a = ph.acts[s]; const t = a && a[0] !== 'none' ? +a[0].slice(1) : null;
        parts.push(NMC.seatShort(s) + '→' + (t === null ? '弃票' : NMC.seatShort(t)));
        if (t !== null) tally[t] = (tally[t] || 0) + 1;
      });
      NMC.pub(st, '投票：' + parts.join('，'));
      const max = Math.max(0, ...Object.values(tally));
      const top = Object.keys(tally).filter(k => tally[k] === max);
      if (max > 0 && top.length === 1) {
        const out = +top[0]; st.alive[out] = false;
        if (out === st.under) {
          NMC.pub(st, NMC.seatName(st, out) + ' 出局，他是卧底！卧底获得一次猜词反击机会。');
          st.choices = NMC.wordChoices(st.pair.cat, [st.pair.a, st.pair.b]);
          NMC.newPhase(st, 'counter', { label: '卧底反击', seconds: 30, endEarly: 'all' });
          return;
        }
        NMC.pub(st, NMC.seatName(st, out) + ' 出局，他是平民。');
        return endU(st, true, '平民被投出，只剩1名平民和卧底。');
      }
      NMC.pub(st, '平票或全员弃票，无人出局。');
      if (st.round >= 4) return endU(st, true, '第4轮后仍未投出卧底，卧底成功潜伏。');
      st.round++; return startRound(st);
    }
    if (ph.key === 'counter') {
      const a = ph.acts[st.under];
      const guess = a ? st.choices[+a[0].slice(1)] : null;
      if (guess === st.pair.a) return endU(st, true, '卧底猜中了平民词“' + guess + '”，反败为胜。');
      return endU(st, false, '卧底' + (guess ? '猜了“' + guess + '”，猜错了' : '超时未猜') + '。');
    }
  };
  NMC.register(U);

  // ---------- 2人：同词还是异词 ----------
  const D = {
    id: 'samediff', name: '同词还是异词（2人）', min: 2, max: 2,
    desc: '50%拿同一个词，50%拿一对相近词。三轮描述，越早判断对得分越高。',
  };
  D.setup = function (names, opt) {
    const p = NMC.drawPair(opt && opt.usedWords);
    const same = R.int(2) === 0;
    const st = {
      game: 'samediff', n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null,
      pair: p, same, words: same ? [p.a, p.a] : R.shuffle([p.a, p.b]), alive: [true, true],
      round: 1, order0: R.shuffle([0, 1]), lock: [null, null], guess: [null, null],
    };
    st.choices = [0, 1].map(s => NMC.wordChoices(p.cat, [st.words[1 - s], st.words[s]]));
    NMC.newPhase(st, 'deal', { label: '查看词语', seconds: 30, endEarly: 'all' });
    NMC.pub(st, '对局开始：你们的词可能相同，也可能不同。');
    return st;
  };
  D.activeSeats = () => [0, 1];
  D.board = st => [0, 1].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: [] }));
  D.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: ['你的词：' + st.words[s]], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.cards = [{ k: 'word', name: st.words[s], sub: '你的词' }];
    if (st.lock[s]) v.info.push('你已在第' + st.lock[s].round + '轮锁定：' + (st.lock[s].same ? '同词' : '异词'));
    if (st.over) return v;
    if (ph.key === 'deal') { v.hint = '记住你的词。'; v.options = [{ id: 'ok', label: '我记住了' }]; v.canAct = true; return v; }
    if (ph.key === 'describe') { describeView(st, s, v); return v; }
    if (ph.key === 'lock') {
      v.canAct = true;
      if (st.lock[s]) { v.hint = '你已锁定，点“继续”保持操作一致。'; v.options = [{ id: 'ok', label: '继续' }]; return v; }
      v.hint = '第' + st.round + '轮结束。现在锁定判断：第1轮对+3，第2轮对+2，第3轮对+1，错0分。' + (st.round >= 3 ? '这是最后机会。' : '');
      v.options = [{ id: 'same', label: '同词' }, { id: 'diff', label: '异词' }];
      if (st.round < 3) v.options.push({ id: 'wait', label: '暂不锁定' });
      return v;
    }
    if (ph.key === 'guess') {
      v.canAct = true;
      if (!(st.lock[s] && !st.lock[s].same)) { v.hint = '你判断的是同词，无需猜词，点“继续”。'; v.options = [{ id: 'ok', label: '继续' }]; return v; }
      v.hint = '你判断异词：猜猜对方的词，猜中再+2。';
      v.options = st.choices[s].map((w, i) => ({ id: 'w' + i, label: w }));
      return v;
    }
    return v;
  };
  D.act = function (st, s, ids) {
    if (st.phase.key === 'describe') { D.endPhase(st); return null; }
    st.phase.acts[s] = ids; return null;
  };
  D.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'deal') return startRound(st);
    if (ph.key === 'describe') {
      if (nextSpeaker(st)) return;
      NMC.newPhase(st, 'lock', { label: '第' + st.round + '轮 · 锁定判断', seconds: 25, endEarly: 'all' });
      return;
    }
    if (ph.key === 'lock') {
      [0, 1].forEach(s => {
        if (st.lock[s]) return;
        const a = ph.acts[s];
        if (a && (a[0] === 'same' || a[0] === 'diff')) st.lock[s] = { round: st.round, same: a[0] === 'same' };
        else if (st.round >= 3) st.lock[s] = { round: 3, same: null }; // 超时视为答错
      });
      if (st.round < 3) { st.round++; return startRound(st); }
      NMC.newPhase(st, 'guess', { label: '猜对方的词', seconds: 30, endEarly: 'all' });
      return;
    }
    if (ph.key === 'guess') {
      const pts = [0, 1].map(s => {
        const L = st.lock[s]; let p = 0;
        if (L.same !== null && L.same === st.same) p += 4 - L.round;
        const a = ph.acts[s];
        if (!st.same && L.same === false && a && a[0][0] === 'w' && st.choices[s][+a[0].slice(1)] === st.words[1 - s]) p += 2;
        if (a && a[0][0] === 'w') st.guess[s] = st.choices[s][+a[0].slice(1)];
        return p;
      });
      st.over = true;
      const winners = pts[0] === pts[1] ? [0, 1] : [pts[0] > pts[1] ? 0 : 1];
      st.result = {
        winnerLabel: pts[0] === pts[1] ? '平局' : NMC.seatName(st, winners[0]) + ' 胜', reason: '本局是' + (st.same ? '同词' : '异词'), winners,
        lines: [0, 1].map(s => NMC.seatName(st, s) + '：词“' + st.words[s] + '”，' + (st.lock[s].same === null ? '未判断' : '第' + st.lock[s].round + '轮判断' + (st.lock[s].same ? '同词' : '异词')) +
          (st.guess[s] ? '，猜对方是“' + st.guess[s] + '”' : '') + '，得 ' + pts[s] + ' 分'),
        score: pts, usedWord: st.pair.a + '|' + st.pair.b,
      };
      NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
      NMC.pub(st, '对局结束：' + st.result.reason + '。');
    }
  };
  NMC.register(D);
})(typeof window !== 'undefined' ? window : globalThis);
