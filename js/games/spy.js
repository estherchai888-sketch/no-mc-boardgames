// 地点间谍：3人版 + 2人“可能没有间谍”版
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const LOCS = ['医院', '学校', '飞机', '潜水艇', '海滩', '银行', '赌场', '马戏团', '寺庙', '警察局', '西餐厅', '超市', '电影院', '太空站', '军营',
    '游轮', '火车', '动物园', '博物馆', '健身房', '婚礼现场', '酒吧', '图书馆', '机场', '游乐园', '理发店', '加油站', '农场', '剧组片场', '温泉'];
  NMC.SPY_LOCS = LOCS;

  function baseView(st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '' };
    v.info.push(st.spy === s ? '你是{r:间谍}！你不知道地点。' : '地点：{y:' + st.loc + '}' + (st.n === 2 ? '（对方可能是间谍，也可能不是）' : '，你是平民'));
    v.cards = [st.spy === s ? { k: 'spy', name: '间谍', sub: '不知道地点' } : { k: 'loc', name: st.loc, sub: '地点' }];
    v.info.push('可能的地点：' + st.locs.join('、'));
    return v;
  }
  function qaPhase(st) {
    NMC.newPhase(st, 'qa', { kind: 'public', label: '第' + (st.q + 1) + '问 · 请 ' + NMC.seatName(st, st.asker) + ' 提问', seconds: 60, speaker: st.asker });
  }
  function finish(st, label, reason, winners, score, extra) {
    st.over = true;
    st.result = {
      winnerLabel: label, reason, winners, score,
      lines: ['地点：' + st.loc, st.spy === null ? '本局没有间谍' : '间谍是 ' + NMC.seatName(st, st.spy)].concat(extra || []),
    };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '{glow:对局结束：' + label + '}');
  }

  // ---------- 3人 ----------
  const S3 = { id: 'spy', name: '地点间谍（3人）', min: 3, max: 3, desc: '2名平民知道地点，1名间谍不知道。互相提问，揪出间谍或让间谍猜中地点。约8分钟。' };
  S3.setup = function (names) {
    const loc = R.pick(LOCS);
    const locs = R.shuffle([loc].concat(R.shuffle(LOCS.filter(x => x !== loc)).slice(0, 19)));
    const st = { game: 'spy', n: 3, names: names.slice(0, 3), log: [], priv: {}, over: false, result: null, loc, locs, spy: R.int(3), asker: R.int(3), q: 0 };
    NMC.newPhase(st, 'deal', { label: '查看身份', seconds: 30, endEarly: 'all' });
    NMC.pub(st, '对局开始：共9问，每3问后所有人秘密表态一次。');
    return st;
  };
  S3.activeSeats = () => [0, 1, 2];
  S3.board = st => [0, 1, 2].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: st.phase.speaker === s ? ['提问中'] : [] }));
  S3.view = function (st, s) {
    const ph = st.phase, v = baseView(st, s);
    if (st.over) return v;
    if (ph.key === 'deal') { v.hint = '记住你的身份。'; v.options = [{ id: 'ok', label: '我记住了' }]; v.canAct = true; return v; }
    if (ph.key === 'qa') {
      v.hint = NMC.seatName(st, st.asker) + ' 选一人当面提问一个关于地点的问题，对方回答后由对方继续提问。';
      v.canAct = s === st.asker;
      v.options = [0, 1, 2].filter(t => t !== s).map(t => ({ id: 's' + t, label: '我问 ' + NMC.seatName(st, t) }));
      if (s !== st.asker) v.options = [];
      return v;
    }
    if (ph.key === 'check') {
      const fin = st.q >= 9;
      v.canAct = true;
      v.hint = fin ? '最后表态：必须指控一人（间谍也可以改为猜地点）。两人指控同一人即翻开他的身份。' : '秘密表态：继续，或指控一人。两人指控同一人即翻开他的身份。间谍可以在这里猜地点。';
      if (!fin) v.options.push({ id: 'cont', label: '继续提问' });
      [0, 1, 2].filter(t => t !== s).forEach(t => v.options.push({ id: 'a' + t, label: '指控 ' + NMC.seatName(st, t) }));
      st.locs.forEach((l, i) => v.options.push({ id: 'g' + i, label: '我是间谍，猜：' + l, disabled: s !== st.spy }));
      return v;
    }
    if (ph.key === 'last') {
      if (s !== st.spy) { v.hint = '间谍被揪出，正在做最后一搏：猜地点。'; return v; }
      v.canAct = true; v.hint = '你被揪出了！猜中地点仍可反败为胜。';
      v.options = st.locs.map((l, i) => ({ id: 'g' + i, label: l }));
      return v;
    }
    return v;
  };
  S3.act = function (st, s, ids) {
    const ph = st.phase;
    if (ph.key === 'qa') { askNext(st, +ids[0].slice(1)); return null; }
    ph.acts[s] = ids; return null;
  };
  function askNext(st, t) {
    NMC.pub(st, '{b:' + NMC.seatShort(st.asker) + '} 问 {b:' + NMC.seatShort(t) + '}');
    st.q++; st.asker = t;
    if (st.q % 3 === 0) NMC.newPhase(st, 'check', { label: '第' + (st.q / 3) + '次秘密表态', seconds: 30, endEarly: 'all' });
    else qaPhase(st);
  }
  S3.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'deal') return qaPhase(st);
    if (ph.key === 'qa') return askNext(st, R.pick([0, 1, 2].filter(t => t !== st.asker)));
    if (ph.key === 'check') {
      const fin = st.q >= 9;
      const choice = [0, 1, 2].map(s => {
        const a = ph.acts[s];
        if (a) return a[0];
        return fin ? 'a' + R.pick([0, 1, 2].filter(t => t !== s)) : 'cont';
      });
      const g = choice[st.spy];
      if (g[0] === 'g') {
        const guess = st.locs[+g.slice(1)];
        NMC.pub(st, '{r:' + NMC.seatName(st, st.spy) + ' 亮明身份：我是间谍！}猜地点是“' + guess + '”。');
        if (guess === st.loc) return finish(st, '间谍胜', '间谍猜中了地点', [st.spy], [0, 1, 2].map(s => (s === st.spy ? 4 : 0)));
        return finish(st, '平民胜', '间谍猜错了地点', [0, 1, 2].filter(s => s !== st.spy), [0, 1, 2].map(s => (s === st.spy ? 0 : 1)));
      }
      const cnt = [0, 0, 0];
      choice.forEach(c => { if (c[0] === 'a') cnt[+c.slice(1)]++; });
      const hit = [0, 1, 2].find(t => cnt[t] >= 2);
      if (hit !== undefined) {
        st.accusers = [0, 1, 2].filter(s => choice[s] === 'a' + hit);
        NMC.pub(st, '两人指控了 {b:' + NMC.seatName(st, hit) + '}，翻开身份……');
        if (hit !== st.spy) return finish(st, '间谍胜', NMC.seatShort(hit) + ' 是平民，指控错了', [st.spy], [0, 1, 2].map(s => (s === st.spy ? 2 : 0)));
        NMC.pub(st, '{shake:{r:他就是间谍！}}间谍还有一次猜地点的机会。');
        NMC.newPhase(st, 'last', { label: '间谍最后一搏', seconds: 30, endEarly: 'all', lapSeats: [st.spy] });
        return;
      }
      if (fin) return finish(st, '间谍胜', '9问结束，间谍没有被揪出', [st.spy], [0, 1, 2].map(s => (s === st.spy ? 2 : 0)));
      NMC.pub(st, '表态结束，没有人被揪出，继续提问。');
      return qaPhase(st);
    }
    if (ph.key === 'last') {
      const a = ph.acts[st.spy];
      const guess = a ? st.locs[+a[0].slice(1)] : null;
      if (guess === st.loc) return finish(st, '间谍胜', '间谍被揪出后猜中了地点', [st.spy], [0, 1, 2].map(s => (s === st.spy ? 4 : 0)));
      return finish(st, '平民胜', '间谍被揪出' + (guess ? '，猜“' + guess + '”猜错了' : ''), [0, 1, 2].filter(s => s !== st.spy),
        [0, 1, 2].map(s => (s === st.spy ? 0 : 1 + (st.accusers.includes(s) ? 1 : 0))));
    }
  };
  S3.activeSeats = st => (st.phase.key === 'last' ? [st.spy] : [0, 1, 2]);
  NMC.register(S3);

  // ---------- 2人：可能没有间谍 ----------
  const S2 = { id: 'spy2', name: '地点间谍（2人）', min: 2, max: 2, desc: '可能你是间谍、可能对方是、也可能根本没有间谍。8个问题后同时作答。约6分钟。' };
  S2.setup = function (names) {
    const loc = R.pick(LOCS);
    const locs = R.shuffle([loc].concat(R.shuffle(LOCS.filter(x => x !== loc)).slice(0, 19)));
    const c = R.int(3);
    const st = { game: 'spy2', n: 2, names: names.slice(0, 2), log: [], priv: {}, over: false, result: null, loc, locs, spy: c === 2 ? null : c, asker: R.int(2), q: 0 };
    NMC.newPhase(st, 'deal', { label: '查看身份', seconds: 30, endEarly: 'all' });
    NMC.pub(st, '对局开始：轮流提问共8问，然后两人同时作答。');
    return st;
  };
  S2.activeSeats = () => [0, 1];
  S2.board = st => [0, 1].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true, tags: st.phase.speaker === s ? ['提问中'] : [] }));
  S2.view = function (st, s) {
    const ph = st.phase, v = baseView(st, s);
    if (st.over) return v;
    if (ph.key === 'deal') { v.hint = '记住你的身份。'; v.options = [{ id: 'ok', label: '我记住了' }]; v.canAct = true; return v; }
    if (ph.key === 'qa') {
      v.hint = NMC.seatName(st, st.asker) + ' 当面问对方一个关于地点的问题，对方回答后点“问完了”。';
      v.canAct = s === st.asker;
      v.options = s === st.asker ? [{ id: 'next', label: '问完了' }] : [];
      return v;
    }
    if (ph.key === 'final') {
      v.canAct = true;
      v.hint = st.spy === s ? '你是间谍：从地点里猜一个。' : '判断：对方是间谍，还是根本没有间谍？';
      v.options = [{ id: 'spy', label: '对方是间谍', disabled: st.spy === s }, { id: 'none', label: '没有间谍', disabled: st.spy === s }]
        .concat(st.locs.map((l, i) => ({ id: 'g' + i, label: '我是间谍，猜：' + l, disabled: st.spy !== s })));
      return v;
    }
    return v;
  };
  S2.act = function (st, s, ids) {
    const ph = st.phase;
    if (ph.key === 'qa') { S2.endPhase(st); return null; }
    ph.acts[s] = ids; return null;
  };
  S2.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'deal') return qaPhase(st);
    if (ph.key === 'qa') {
      NMC.pub(st, '{b:' + NMC.seatShort(st.asker) + '} 提问了第' + (st.q + 1) + '问');
      st.q++; st.asker = 1 - st.asker;
      if (st.q >= 8) { NMC.newPhase(st, 'final', { label: '同时作答', seconds: 40, endEarly: 'all' }); return; }
      return qaPhase(st);
    }
    if (ph.key === 'final') {
      const pts = [0, 0], lines = [];
      [0, 1].forEach(s => {
        const a = ph.acts[s] ? ph.acts[s][0] : null;
        if (st.spy === s) {
          const guess = a && a[0] === 'g' ? st.locs[+a.slice(1)] : null;
          if (guess === st.loc) pts[s] += 3;
          lines.push(NMC.seatName(st, s) + '（间谍）猜：' + (guess || '未作答') + (guess === st.loc ? '，猜中 +3' : '，未猜中'));
        } else {
          const ok = (st.spy === null && a === 'none') || (st.spy !== null && a === 'spy');
          if (ok) pts[s] += 2;
          lines.push(NMC.seatName(st, s) + ' 判断：' + (a === 'spy' ? '对方是间谍' : a === 'none' ? '没有间谍' : '未作答') + (ok ? '，正确 +2' : '，错误'));
        }
      });
      if (st.spy !== null) {
        const other = 1 - st.spy;
        const caught = ph.acts[other] && ph.acts[other][0] === 'spy';
        if (!caught) { pts[st.spy] += 1; lines.push('间谍没有被识破 +1'); }
      }
      const winners = pts[0] === pts[1] ? [0, 1] : [pts[0] > pts[1] ? 0 : 1];
      finish(st, pts[0] === pts[1] ? '平局' : NMC.seatName(st, winners[0]) + ' 胜', st.spy === null ? '本局没有间谍' : '间谍是 ' + NMC.seatShort(st.spy), winners, pts, lines);
    }
  };
  NMC.register(S2);
})(typeof window !== 'undefined' ? window : globalThis);
