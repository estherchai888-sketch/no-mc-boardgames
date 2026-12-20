// 密信专属一屏界面：顶部对手席位 · 中间绒布牌桌 · 底部手牌台。所有数据来自房主裁剪后的 view.lx，只含自己的手牌。
(function () {
  const NMC = window.NMC;
  const U = NMC.ui;
  const { h, rt, show, toast, S } = U;
  const G = NMC.games.letter;
  const C = G.C;
  const NAME = c => C[c].n;
  const SHORT = { 1: '猜对手手牌，猜中他出局', 2: '偷看一名对手的手牌', 3: '和对手比大小，小的出局', 4: '到你下回合前不能被选为目标', 5: '让一人弃牌重摸（可选自己）', 6: '和一名对手交换手牌', 7: '手里有5或6时必须先打她', 8: '打出或被弃掉就出局' };

  // 大牌：数字和牌名加粗加大
  function bigCard(c, o) {
    o = o || {};
    const el = h('div', { class: 'lcard' + (o.sel ? ' sel' : '') + (o.lock ? ' locked' : '') + (o.anim ? ' a-' + o.anim : '') + (c === 8 ? ' princess' : '') },
      h('div', { class: 'lnum', text: String(c) }),
      NMC.art('L' + c, o.small ? 40 : 58, String(c)),
      h('div', { class: 'lname', text: NAME(c) }),
      o.small ? null : h('div', { class: 'ldesc', text: SHORT[c] }),
      o.lock ? h('div', { class: 'lockov' }, h('span', { text: '🔒' }), h('small', { text: '先打7' })) : null);
    if (o.onTap) el.addEventListener('click', o.onTap);
    return el;
  }
  const thumb = (c, onTap) => { const el = h('div', { class: 'lthumb', text: String(c) }); el.title = NAME(c); el.dataset.c = c; if (onTap) el.addEventListener('click', e => { e.stopPropagation(); onTap(c); }); return el; };
  function cardZoom(c) {
    const ov = h('div', { class: 'overlay lzoom', onclick: () => ov.remove() }, h('div', { class: 'lzin' }, bigCard(c), h('div', { class: 'lzd', text: C[c].d }), h('div', { class: 'dim', text: '这种牌一共 ' + G.DECK.filter(x => x === c).length + ' 张。点任意处关闭。' })));
    document.body.appendChild(ov);
  }
  function backs(n) { return h('span', { class: 'lbacks' }, Array.from({ length: n }, () => h('span', { class: 'lback' }))); }
  function deckEl(n, burn) {
    const layers = Math.min(6, Math.ceil(n / 2));
    return h('div', { class: 'ldeck' },
      h('div', { class: 'lstack', style: '--k:' + layers }, Array.from({ length: Math.max(1, layers) }, (_, i) => { const b = h('span', { class: 'lback big' + (n ? '' : ' empty') }); b.style.transform = 'translate(' + (-i * 1.5) + 'px,' + (-i * 2) + 'px)'; return b; }), h('b', { class: 'lcount', text: String(n) })),
      h('div', { class: 'lcap', text: '牌堆' }),
      burn ? h('div', { class: 'lburn' }, h('span', { class: 'lback' }), h('small', { text: '底牌' })) : h('div', { class: 'lburn' }, h('small', { class: 'dim', text: '底牌已被拿走' })));
  }

  // ---------- 规则手册 ----------
  function manual() {
    const n = G.DECK.reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {});
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin lman' },
      h('h2', { text: '📖 游戏规则 · 密信' }),
      h('div', { class: 'goal' }, h('b', { text: '一句话核心　' }), '每人手里永远只留 1 张牌；抽 1 张（变 2 张）、打 1 张，活到最后或手里数字最大者赢。'),
      h('div', { class: 'card' }, h('h3', { text: '回合 3 步' }),
        ['摸：轮到你时，你的侍女保护先消失，然后从牌堆摸 1 张，手里变 2 张。', '选：点一张牌让它浮起来。要选人的牌，合法目标的头像会跳动，点头像选定。卫兵还要在 2~8 里猜一个数字。', '打：点底部大按钮，牌公开放进你的弃牌区，效果立刻结算。'].map((t, i) => h('div', { class: 'step' }, h('span', { class: 'num', text: String(i + 1) }), h('div', { text: t })))),
      h('div', { class: 'card' }, h('h3', { text: '8 张牌速查（共 16 张）' }),
        Object.keys(C).map(Number).map(c => h('div', { class: 'role' }, h('span', { class: 'lthumb big', text: String(c) }), h('div', null, h('b', { text: NAME(c) + '　×' + n[c] }), h('div', { class: 'dim', text: C[c].d }))))),
      h('div', { class: 'card' }, h('h3', { text: '人数差异' }),
        h('div', { text: '2 人：洗牌后暗扣 1 张底牌，再明扣 3 张公开牌（大家都能看到，这局不用），目标 6 枚好感印记。' }),
        h('div', { text: '3 人：只暗扣 1 张底牌，目标 5 枚。' }),
        h('div', { text: '4 人：只暗扣 1 张底牌，目标 4 枚。房主可以在开局前改目标。' })),
      h('div', { class: 'card' }, h('h3', { text: '一局怎么结束' }),
        h('div', { text: '只剩 1 人存活，他赢。牌堆摸完时，存活的人亮牌比数字，大的赢；同点比各自弃牌数字总和；还一样就并列胜出，都拿印记。赢的人下一局先手。' })),
      h('div', { class: 'card' }, h('h3', { text: '「空放」是什么' }),
        h('div', { text: '要选目标的牌（卫兵、神父、男爵、国王），如果其他人都出局或都被侍女保护，就没有合法目标。这时主按钮会变成「空放」：牌照样打出去，但什么都不发生。王子永远可以选自己，所以王子不会空放。' })),
      h('div', { class: 'card' }, h('h3', { text: '「防呆锁」是什么' }),
        h('div', { text: '规则规定：手里同时有 7 伯爵夫人和 5 王子（或 6 国王）时，必须打出伯爵夫人。这时 5 和 6 会盖上 🔒，点了会提示“' + G.LOCK_MSG + '”，房主那边也会拒收。' })),
      h('div', { class: 'example' }, h('b', { text: '30 秒实战例子（3 人局）' }),
        h('div', { text: '你手里是 3 男爵，摸到 1 卫兵。弃牌区已经出了 3 张卫兵、2 张神父，你猜小红手里大概率是大牌。你打卫兵，点小红头像，再点“5 王子”。没中，但大家都看见你猜了 5。下一轮小蓝打神父偷看你，发现你是男爵。轮到你时你摸到 4 侍女，先打侍女保护自己。牌堆摸完，你手里男爵 3，小红亮出 2 神父，你赢下这局，拿到 1 枚好感印记。' })),
      h('div', { class: 'card dim', text: '隐私：每台手机只收到自己的手牌。神父偷看、男爵比牌、国王换牌的结果只发给相关的人。底牌和别人手牌永远不会出现在你的屏幕上。' }),
      h('button', { class: 'pri', style: 'width:100%', text: '看懂了，回到牌桌', onclick: () => ov.remove() })));
    document.body.appendChild(ov);
  }

  // ---------- 算牌条与战报 ----------
  function drawer(lx, log) {
    const total = G.DECK.reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {});
    const mine = lx.hand.reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {});
    const ov = h('div', { class: 'overlay' }, h('div', { class: 'ovin' },
      h('h2', { text: '📊 算牌条与战报' }),
      h('div', { class: 'card' }, h('h3', { text: '已公开的牌（弃牌区' + (lx.faceup.length ? ' + 明扣3张' : '') + '）' }),
        h('div', { class: 'dim', text: '亮色格 = 已经公开，暗格 = 还没现身（在别人手里、牌堆里或底牌里）。你自己手里的用金框标出。' }),
        Object.keys(total).map(Number).map(c => h('div', { class: 'lcount-row' },
          h('span', { class: 'lthumb', text: String(c) }), h('b', { class: 'lcn', text: NAME(c) }),
          h('span', { class: 'lcells' }, Array.from({ length: total[c] }, (_, i) => h('span', { class: 'lcell' + (i < lx.pub[c] ? ' seen' : i < lx.pub[c] + (mine[c] || 0) ? ' mine' : '') }))),
          h('span', { class: 'dim', text: '未现身 ' + Math.max(0, total[c] - lx.pub[c] - (mine[c] || 0)) })))),
      lx.priv.length ? h('div', { class: 'card' }, h('h3', { text: '只有你知道的' }), lx.priv.map(x => h('div', { class: 'priv', style: 'margin:4px 0' }, rt(x)))) : null,
      h('div', { class: 'card' }, h('h3', { text: '战报' }), h('div', { class: 'log', style: 'max-height:none' }, log.slice().reverse().map(x => h('div', null, rt(x))))),
      h('button', { class: 'pri', style: 'width:100%', text: '回到牌桌', onclick: () => ov.remove() })));
    document.body.appendChild(ov);
  }

  // ---------- 主画面 ----------
  function screen(p) {
    const ui = S.ui;
    const v = p.view, lx = v.lx, me = lx.me, n = lx.seats.length;
    const name = s => (p.names && p.names[s]) || (s + 1) + '号';
    const ava = s => (p.avatars && p.avatars[s]) || U.AVAS[s % U.AVAS.length];
    const online = s => !p.online || p.online[s] !== false;
    const optKey = p.phase.phaseId + '|' + (v.options || []).map(o => o.id).join(',');
    if (ui.lxKey !== optKey) { ui.lxKey = optKey; ui.lsel = { c: null, t: null, g: null }; ui.lpending = false; }
    const sel = ui.lsel;
    const myTurn = lx.phase === 'turn' && lx.cur === me && v.canAct;
    S.deadline = p.deadline;
    const opts = (v.options || []);
    const forCard = c => opts.filter(o => o.id === 'p' + c || o.id.startsWith('p' + c + '-'));
    const tgtOf = id => { const m = /-t(\d)/.exec(id); return m ? +m[1] : null; };
    const legalT = sel.c ? [...new Set(forCard(sel.c).map(o => tgtOf(o.id)).filter(x => x !== null))] : [];
    const send = id => { if (ui.lpending) return; ui.lpending = true; p.onAct([id]); setTimeout(() => { ui.lpending = false; }, 1500); };
    const pickT = t => { if (!legalT.includes(t)) return; sel.t = sel.t === t ? null : t; sel.g = null; p.rerender(); };

    // 特效：新事件只播一次
    let fxEl = null;
    const f = lx.fx;
    const fxNew = f && ui.lfx !== f.id;
    if (fxNew) {
      ui.lfx = f.id;
      document.querySelectorAll('.lfx').forEach(e => e.remove());
      fxEl = h('div', { class: 'lfx k-' + f.kind }, h('span', { text: f.text }));
      const fe = fxEl; setTimeout(() => fe.remove(), 2400);
      if (navigator.vibrate && /hit|out|reverse/.test(f.kind)) try { navigator.vibrate([60, 40, 90]); } catch (e) { /* 忽略 */ }
    }
    const hitSeats = fxNew ? f.seats : [];

    function seatTile(s) {
      const st = lx.seats[s];
      const isT = myTurn && legalT.includes(s), chosen = sel.t === s;
      const el = h('div', { class: 'lseat' + (lx.cur === s ? ' cur' : '') + (st.out ? ' out' : '') + (isT ? ' tgt' : '') + (chosen ? ' chosen' : '') + (hitSeats.includes(s) ? ' hit k-' + f.kind : '') + (lx.last && lx.last.winners.includes(s) && lx.phase !== 'turn' ? ' won' : ''), onclick: isT ? () => pickT(s) : null },
        h('div', { class: 'lav' }, h('span', { text: ava(s) }), st.prot ? h('i', { class: 'b-sh', text: '🛡' }) : null, st.out ? h('i', { class: 'b-sk', text: '💀' }) : null, !online(s) ? h('i', { class: 'b-off', text: '📴' }) : null),
        h('div', { class: 'lnm' }, h('b', { text: (s + 1) + '号' }), ' ', name(s)),
        h('div', { class: 'lst' }, st.out ? h('span', { class: 'dim', text: '出局' }) : [backs(st.hand), h('small', { text: '×' + st.hand })], h('span', { class: 'ltok', text: '💌' + st.tokens + '/' + lx.goal })),
        h('div', { class: 'ldisc' }, st.disc.length ? st.disc.map(c => thumb(c, cardZoom)) : h('small', { class: 'dim', text: '还没出牌' })),
        lx.phase === 'roundend' && lx.last && lx.last.reveal && lx.last.reveal[s] !== undefined ? h('div', { class: 'lreveal' }, '亮牌 ', thumb(lx.last.reveal[s], cardZoom)) : null);
      return el;
    }

    const opps = [...Array(n).keys()].filter(s => s !== me);
    const top = h('div', { class: 'lopp c' + opps.length }, opps.map(seatTile));

    // 牌桌
    const lastLog = p.log.length ? p.log[p.log.length - 1] : '';
    let center;
    if (lx.phase === 'roundend' && lx.last) {
      const L = lx.last, ready = lx.ready || [];
      const iReady = ready.includes(me);
      center = h('div', { class: 'lround' },
        h('div', { class: 'lrt' }, rt('{glow:' + L.winners.map(w => (w + 1) + '号 ' + name(w)).join('、') + ' 赢下第' + lx.round + '局}')),
        h('div', { class: 'dim', text: L.why + '，各得 1 枚好感印记' }),
        h('div', { class: 'ltoks' }, [...Array(n).keys()].map(s => h('span', { class: L.winners.includes(s) ? 'up' : '' }, ava(s) + ' ' + lx.seats[s].tokens + '/' + lx.goal))),
        p.localNext ? h('button', { class: 'pri lgo', text: '开始下一局', onclick: p.localNext })
          : v.canAct ? h('div', { class: 'row', style: 'justify-content:center' },
            h('button', { class: 'pri lgo', disabled: iReady, text: (iReady ? '已准备' : '再来一局') + '（' + ready.length + '/' + n + '）', onclick: () => send('next') }),
            opts.some(o => o.id === 'reset') ? h('button', { class: 'lreset', text: ui.lresetArm ? '再点一次确认清零' : '重置整场印记', onclick: () => { if (ui.lresetArm) { ui.lresetArm = false; send('reset'); } else { ui.lresetArm = true; p.rerender(); setTimeout(() => { ui.lresetArm = false; }, 4000); } } }) : null) : null);
    } else {
      center = h('div', { class: 'lmid' },
        deckEl(lx.deck, lx.burn),
        lx.faceup.length ? h('div', { class: 'lface' }, h('div', { class: 'lcap', text: '明扣3张（2人局）' }), h('div', { class: 'row', style: 'gap:4px;justify-content:center' }, lx.faceup.map(c => thumb(c, cardZoom)))) : null,
        h('div', { class: 'lnews' + (fxNew ? ' new' : '') }, rt(lastLog)));
    }
    const table = h('div', { class: 'ltable' }, center);

    // 我自己
    const mySt = me >= 0 ? lx.seats[me] : null;
    const meRow = mySt ? h('div', { class: 'lme' + (lx.cur === me ? ' cur' : '') + (mySt.out ? ' out' : '') + (myTurn && legalT.includes(me) ? ' tgt' : '') + (sel.t === me ? ' chosen' : '') + (hitSeats.includes(me) ? ' hit k-' + f.kind : ''), onclick: myTurn && legalT.includes(me) ? () => pickT(me) : null },
      h('div', { class: 'lav sm' }, h('span', { text: ava(me) }), mySt.prot ? h('i', { class: 'b-sh', text: '🛡' }) : null, mySt.out ? h('i', { class: 'b-sk', text: '💀' }) : null),
      h('div', { class: 'lmeinfo' }, h('div', null, h('b', { text: '你 · ' + (me + 1) + '号' }), h('span', { class: 'ltok', text: ' 💌' + mySt.tokens + '/' + lx.goal })),
        h('div', { class: 'ldisc' }, mySt.disc.length ? mySt.disc.map(c => thumb(c, cardZoom)) : h('small', { class: 'dim', text: '你的弃牌区' }))),
      myTurn && legalT.includes(me) ? h('span', { class: 'lselfchip', text: '点这里选自己' }) : null) : null;

    // 手牌台
    let dock;
    if (me < 0) dock = h('div', { class: 'ldock' }, h('div', { class: 'lprompt', text: '本局结束，把手机交给任意一人点“开始下一局”。' }));
    else {
      const hand = lx.hand;
      const sig = hand.join(','), prev = ui.lhandPrev;
      let anim = [];
      if (prev !== undefined && prev !== sig) { const pa = prev ? prev.split(',') : []; anim = hand.map((c, i) => (i >= pa.length ? 'drawn' : String(c) !== pa[i] ? 'swap' : null)); }
      ui.lhandPrev = sig;
      const cards = hand.map((c, i) => {
        const locked = myTurn && lx.lock && (c === 5 || c === 6);
        return bigCard(c, { sel: myTurn && sel.c === c && !locked, lock: locked, anim: anim[i], onTap: !myTurn ? () => cardZoom(c) : () => {
          if (locked) { toast(G.LOCK_MSG); return; }
          sel.c = sel.c === c ? null : c; sel.t = null; sel.g = null; p.rerender();
        } });
      });
      let prompt = '', action = null, grid = null;
      if (lx.phase === 'over') prompt = '整场结束';
      else if (mySt.out) prompt = '你本局已出局，看看大家怎么打。';
      else if (lx.phase === 'roundend') prompt = '本局结束';
      else if (!myTurn) prompt = '等待 ' + (lx.cur + 1) + '号 ' + name(lx.cur) + ' 出牌…';
      else if (!sel.c) prompt = lx.lock ? '🔒 ' + G.LOCK_MSG : '点一张牌，让它浮起来';
      else {
        const fo = forCard(sel.c);
        const single = fo.length === 1 && !/-t/.test(fo[0].id) ? fo[0] : null;
        if (single) {
          const empty = /-x$/.test(single.id);
          prompt = empty ? '没有合法目标（都出局或被侍女保护），只能空放。' : NAME(sel.c) + '：' + C[sel.c].d;
          action = h('button', { class: 'pri lgo' + (sel.c === 8 ? ' danger' : ''), text: empty ? '空放 ' + sel.c + ' ' + NAME(sel.c) : sel.c === 8 ? '确认打出 8 公主（你会出局）' : '打出 ' + sel.c + ' ' + NAME(sel.c), onclick: () => send(single.id) });
        } else if (sel.t === null) {
          prompt = '点一个跳动的头像选目标' + (legalT.includes(me) ? '（王子可以选自己）' : '');
        } else if (sel.c === 1) {
          prompt = '猜 ' + (sel.t + 1) + '号 手里是什么（不能猜卫兵）';
          grid = h('div', { class: 'lguess' }, [2, 3, 4, 5, 6, 7, 8].map(g => h('button', { class: sel.g === g ? 'sel' : '', onclick: () => { sel.g = g; p.rerender(); } }, h('b', { text: String(g) }), h('small', { text: NAME(g) }))));
          if (sel.g) action = h('button', { class: 'pri lgo', text: '确认：猜 ' + (sel.t + 1) + '号 是 ' + sel.g + ' ' + NAME(sel.g), onclick: () => send('p1-t' + sel.t + '-g' + sel.g) });
        } else {
          prompt = NAME(sel.c) + '：' + C[sel.c].d;
          action = h('button', { class: 'pri lgo', text: '打出 ' + sel.c + ' ' + NAME(sel.c) + ' → ' + (sel.t === me ? '自己' : (sel.t + 1) + '号'), onclick: () => send('p' + sel.c + '-t' + sel.t) });
        }
      }
      const privLine = lx.priv.length ? h('div', { class: 'lpriv' }, '🤫 ', rt(lx.priv[lx.priv.length - 1])) : null;
      dock = h('div', { class: 'ldock' + (myTurn ? ' myturn' : '') + (grid ? ' slim' : '') }, privLine, h('div', { class: 'lhand' }, cards), h('div', { class: 'lprompt' }, rt(prompt)), grid, action);
    }

    const bar = h('div', { class: 'lbar' },
      h('b', { text: '第' + lx.round + '局' }), h('span', { class: 'dim', text: '目标 💌' + lx.goal }),
      h('span', { class: 'timer', id: 'timer' }),
      h('button', { class: 'qbtn', text: '📊', title: '算牌条与战报', onclick: () => drawer(lx, p.log) }),
      h('button', { class: 'qbtn', text: '📖 规则', onclick: manual }));

    show(h('div', { class: 'lx' }, bar, top, table, meRow, dock));
    document.body.classList.add('fullgame');
    if (fxEl) document.body.appendChild(fxEl);
    U.tickTimer();
  }

  NMC.screens = NMC.screens || {};
  NMC.screens.letter = screen;
  NMC.letterManual = manual;
})();
