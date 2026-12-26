// 第一视角牌桌：把各款手牌游戏的 view 摆成一张 3D 桌子（js/fpv.js 负责画和动）。
// 支持：密信、宫廷暗斗、抢分牌、别吃牛头、骷髅船长、数字密码。所有操作仍然发送 view.options 里的选项 id，规则、房主校验和机器人都不变。
(function () {
  const NMC = window.NMC, U = NMC.ui, F = NMC.fpv;
  const { h, rt, show, toast, S, LS } = U;
  const plain = U.plain;

  const css = `
  .fpv { position:relative; width:100%; height:100vh; height:100dvh; overflow:hidden; background:#120d1e; color:#f7efdc; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; }
  .fpv .fcv { position:absolute; inset:0; width:100%; height:100%; touch-action:none; display:block; }
  .fpv .flay { position:absolute; inset:0; overflow:hidden; pointer-events:none; }
  .fpv .flay > * { touch-action:none; } /* 桌上的小标签也算牌桌：在上面往上滑不进全屏 */
  .fseat { position:absolute; left:0; top:0; display:flex; align-items:center; flex-wrap:wrap; justify-content:center; column-gap:4px; max-width:132px; padding:2px 9px 3px; border-radius:12px; background:rgba(20,14,34,.78); border:1.5px solid var(--sc); font-size:12px; line-height:1.3; white-space:nowrap; will-change:transform; }
  .fseat b { font-size:12px; max-width:112px; overflow:hidden; text-overflow:ellipsis; } .fseat i { font-style:normal; font-size:11px; opacity:.95; max-width:118px; overflow:hidden; text-overflow:ellipsis; } .fseat i:empty { display:none; } .fseat u { display:none; text-decoration:none; font-size:20px; line-height:1; }
  .fseat.cur { background:rgba(120,78,10,.9); border-color:#ffd166; box-shadow:0 0 14px rgba(255,209,102,.6); } .fseat.out { opacity:.6; }
  .fseat.tgt { pointer-events:auto; cursor:pointer; border-color:#ffd166; animation:fpulse 1.1s ease-in-out infinite; }
  @keyframes fpulse { 50% { box-shadow:0 0 0 4px rgba(255,209,102,.55); } }
  .fseat.edge { pointer-events:auto; cursor:pointer; padding:5px 8px; min-height:26px; } .fseat.edge u { display:inline; }
  .fseat.edge[data-side=l] { border-radius:0 14px 14px 0; border-left:0; } .fseat.edge[data-side=r] { border-radius:14px 0 0 14px; border-right:0; }
  .fseat.edge[data-side=l] b, .fseat.edge[data-side=r] b, .fseat.edge[data-side=l] i, .fseat.edge[data-side=r] i { display:none; }
  .fseat.edge[data-side=l]::before { content:'◀'; font-size:10px; opacity:.8; } .fseat.edge[data-side=r]::after { content:'▶'; font-size:10px; opacity:.8; }
  .fseat.edge[data-side=t] i { display:none; } .fseat.edge[data-side=t]::before { content:'▲'; font-size:10px; opacity:.8; }
  .flab { position:absolute; left:0; top:0; padding:1px 7px; border-radius:9px; font-size:11px; font-weight:700; line-height:1.45; white-space:nowrap; background:rgba(15,10,26,.66); color:#ffe9b8; }
  .flab.say { padding:4px 10px; border-radius:14px; font-size:13px; background:#fffaf0; color:#2a1c22; box-shadow:0 3px 10px rgba(0,0,0,.4); } .flab.say .rt * { color:inherit; }
  .flab.say.chat { max-width:190px; white-space:normal; font-size:12px; line-height:1.35; font-weight:600; border-bottom-left-radius:4px; }
  .flab.warn { background:#b3242f; color:#fff; } .flab.go { background:#ffd166; color:#3a2206; } .flab.tap { cursor:pointer; padding:5px 9px; border:1px solid rgba(255,209,102,.7); }
  .fpv .ftop { position:absolute; left:0; right:0; top:0; padding:calc(6px + env(safe-area-inset-top)) 8px 12px; background:linear-gradient(180deg,rgba(10,7,20,.86) 60%,transparent); pointer-events:none; }
  .fpv .ftop > * { pointer-events:auto; }
  .fpv .fbar { display:flex; align-items:center; gap:5px; } .fpv .fbar b { font-size:15px; color:#ffd166; white-space:nowrap; } .fpv .fbar .sub { flex:1; min-width:0; font-size:12px; opacity:.88; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .fpv .qbtn { flex:none; padding:4px 8px; font-size:13px; min-height:30px; border-radius:9px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.24); color:inherit; white-space:nowrap; }
  .fpv .fnews { margin-top:5px; font-size:12px; line-height:1.4; padding:3px 9px; border-radius:9px; background:rgba(0,0,0,.38); display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; cursor:pointer; }
  .fpv .fnews.new { animation:fnews .8s ease; } @keyframes fnews { from { background:rgba(255,209,102,.5); } }
  .fpv .fdock { position:absolute; left:0; right:0; bottom:0; padding:8px 10px calc(9px + env(safe-area-inset-bottom)); background:linear-gradient(180deg,rgba(20,13,34,.86),rgba(12,8,22,.96)); border-top:1px solid rgba(255,214,120,.28); max-height:46%; overflow-y:auto; }
  .fpv .fprompt { text-align:center; font-size:14px; line-height:1.45; min-height:20px; } .fpv .fpriv { text-align:center; font-size:12px; color:#ffc9e0; margin-bottom:3px; }
  .fpv .fopts { display:grid; grid-template-columns:repeat(var(--c,2),1fr); gap:6px; margin-top:7px; } .fpv .fopts button { padding:9px 6px; font-size:14px; min-height:40px; border-radius:11px; background:rgba(255,255,255,.11); border:1px solid rgba(255,255,255,.26); color:#f7efdc; }
  .fpv .fopts button.sel { background:#ffd166; color:#3a2206; border-color:#fff1c9; font-weight:800; } .fpv .fopts button:disabled { opacity:.36; } .fpv .fopts button.no { opacity:.36; text-decoration:line-through; }
  .fpv .fgo { display:block; width:100%; margin-top:7px; padding:11px; font-size:16px; font-weight:900; border-radius:12px; border:0; background:linear-gradient(180deg,#ffe08a,#e0a83a); color:#3a2206; } .fpv .fgo.danger { background:linear-gradient(180deg,#ff8a7a,#d13b3b); color:#fff; } .fpv .fgo.alt { background:rgba(255,255,255,.12); color:#f7efdc; border:1px solid rgba(255,255,255,.26); } .fpv .fgo:disabled { opacity:.45; }
  .fpv .fonb { position:absolute; left:50%; top:46%; transform:translate(-50%,-50%); width:min(86%,340px); padding:16px 16px 14px; border-radius:18px; background:rgba(28,19,48,.95); border:1.5px solid #ffd166; box-shadow:0 16px 50px rgba(0,0,0,.6); text-align:center; font-size:14px; line-height:1.6; }
  .fpv .fonb h3 { margin:0 0 6px; font-size:18px; color:#ffd166; } .fpv .fonb .ph { font-size:44px; line-height:1.1; display:inline-block; animation:ftilt 3.2s ease-in-out infinite; }
  @keyframes ftilt { 0%,100% { transform:rotate(0); } 25% { transform:rotate(-20deg) translateX(-14px); } 50% { transform:translateY(-10px); } 75% { transform:rotate(20deg) translateX(14px); } }
  .fpill { position:fixed; right:0; top:calc(42% + 90px); z-index:34; padding:6px 8px; border-radius:10px 0 0 10px; font-size:13px; line-height:1.2; min-height:0; white-space:nowrap; }
  .fload { height:100dvh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; font-size:16px; } .fload span { font-size:46px; animation:ftilt 2s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .fseat.tgt, .fpv .fonb .ph, .fload span { animation:none; } }
  `;
  document.head.appendChild(h('style', { text: css }));

  const range = n => [...Array(n).keys()];
  const LC = c => { const C = NMC.games.letter.C; return { k: 'L' + c, big: String(c), name: C[c].n, info: { k: 'L' + c, big: String(c), name: C[c].n, d: C[c].d } }; };
  const BC = c => { const n = NMC.games.bull.heads(c); return { k: 'bull' + n, big: String(c), name: '🐮×' + n }; };
  const NC = c => ({ k: 'num', big: String(c), name: '' });
  const PC = x => ({ k: x >= 0 ? 'plus' : 'minus', big: (x > 0 ? '+' : '') + x, name: x >= 0 ? '正分' : '负分' });
  const KC = c => { const K = NMC.games.coup.K[c]; return { k: c, name: K.n, info: { k: c, name: K.n, d: K.d } }; };

  // ---------- 摆牌小工具 ----------
  // 一排平放的牌（都转向我这边，方便看清），以 (x,z) 为中心
  function row(list, x, z, step, o) { o = o || {}; const m = list.length; return list.map((c, i) => Object.assign({ zone: 'table', up: true, x: x + (i - (m - 1) / 2) * step, z, y: i * 0.008, s: o.s || 0.72, yaw: o.yaw || 0 }, c)); }
  const backs = (s, n, o) => range(n).map(i => Object.assign({ key: 'h' + s + '_' + i, c: null, zone: 'fan', seat: s, i, n }, o || {}));
  // 我的手牌。list: [{key,c,id,dis,why}]；点一下浮起，再点一次/往上甩 = 打出
  function myFan(ctx, list, o) {
    o = o || {};
    return list.map((x, i) => {
      const can = !!x.id && ctx.can, on = can && ctx.sel.includes(x.id);
      const choose = () => { if (x.dis) return toast(x.why || '这张现在不能出'); const need = ctx.need; if (need === 1) ctx.set(on ? [] : [x.id]); else ctx.set(on ? ctx.sel.filter(k => k !== x.id) : ctx.sel.length < need ? ctx.sel.concat(x.id) : ctx.sel); };
      return Object.assign({ zone: 'fan', seat: ctx.me, mine: true, i, n: list.length, s: list.length <= 4 ? 1.1 : list.length > 7 ? 0.88 : 1, sel: on, dim: can && !!x.dis, hl: on,
        tap: can ? () => { if (on && ctx.need === 1 && !o.noTwice) ctx.send([x.id]); else choose(); } : null,
        scrub: can && ctx.need === 1 && !x.dis ? () => ctx.set([x.id]) : null,
        flick: can && ctx.need === 1 && !x.dis && !o.noTwice ? () => ctx.send([x.id]) : null }, x);
    });
  }
  const listOverlay = (title, cards) => { const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov) ov.remove(); } }, h('div', { class: 'ovin' }, h('h2', { text: title }), h('div', { class: 'card' }, h('div', { class: 'hand many' }, cards.map(c => U.cardEl(Object.assign({}, c, { name: c.name || '' }), { mini: true })))), h('button', { class: 'pri', style: 'width:100%', text: '回到牌桌', onclick: () => ov.remove() }))); document.body.appendChild(ov); };

  // ---------- 各游戏 ----------
  const AD = {};

  AD.letter = {
    title: '💌 密信', me: v => v.lx.me, N: v => v.lx.seats.length, manual: () => NMC.letterManual(),
    build(p, v, T, ctx) {
      const X = v.lx, me = X.me, n = X.seats.length, R = X.round, turn = X.phase === 'turn', mine = turn && X.cur === me && ctx.can;
      const ui = ctx.ui; if (ui.flk !== ctx.key) { ui.flk = ctx.key; ui.fl = { c: null, t: null, g: null }; }
      const L = ui.fl, opts = v.options || [], NAME = c => NMC.games.letter.C[c].n;
      const forCard = c => opts.filter(o => o.id === 'p' + c || o.id.startsWith('p' + c + '-'));
      const tg = L.c ? [...new Set(forCard(L.c).map(o => /-t(\d)/.exec(o.id)).filter(Boolean).map(m => +m[1]))] : [];
      const upd = q => { Object.assign(L, q); p.rerender(); };
      const cards = [], labels = [], rev = X.phase === 'roundend' && X.last && X.last.reveal || {};
      X.seats.forEach((st, s) => {
        const f = T.front(s, s === me ? 2.6 : 1.75), m = st.disc.length;
        cards.push(...row(st.disc.map((c, i) => { const mk = s === me ? ui.fplay : null; return { key: 'd' + R + '_' + s + '_' + i, c: LC(c), from: mk && mk.c === c && mk.r === R ? { key: mk.key } : { seat: s, n: 2, i: 1 }, carrier: s }; }), f.x, f.z, Math.min(0.5, 2.1 / Math.max(1, m - 1)), { s: s === me ? 0.62 : 0.7 }));
        if (s !== me && rev[s] !== undefined) cards.push(Object.assign({ key: 'rv' + R + '_' + s, c: LC(rev[s]), from: { seat: s, n: 1, i: 0 }, carrier: s, hl: X.last.winners.includes(s) }, { zone: 'table', up: true, ...(q => ({ x: q.x, z: q.z }))(T.front(s, 0.55)), s: 0.8 }));
        else if (s !== me) cards.push(...backs(s, st.hand, { from: 'deck', carrier: s, n: st.hand, s: 1.25 }));
      });
      const seen = {};
      const hand = X.hand.map(c => { seen[c] = (seen[c] || 0) + 1; const lock = mine && X.lock && (c === 5 || c === 6); return { key: 'm' + R + '_' + c + '_' + seen[c], v: c, c: LC(c), from: 'deck', carrier: me, dis: lock, why: NMC.games.letter.LOCK_MSG, dim: lock }; });
      hand.forEach((x, i) => { const on = mine && L.c === x.v && !x.dis && (hand[0].v !== hand[1]?.v || i === 0); const single = () => { const o = forCard(x.v); return o.length === 1 && !/-t/.test(o[0].id) ? o[0] : null; };
        const go = o => { ui.fplay = { c: x.v, r: R, key: x.key }; ctx.send([o.id]); };
        const tap = () => { if (!mine) return; if (x.dis) return toast(x.why); if (on && single() && x.v !== 8) return go(single()); upd({ c: on ? null : x.v, t: null, g: null }); };
        cards.push(Object.assign(x, { zone: 'fan', seat: me, mine: true, i, n: hand.length, s: 1.12, sel: on, hl: on, tap: mine ? tap : null, scrub: mine && !x.dis ? () => upd({ c: x.v, t: null, g: null }) : null, flick: mine && !x.dis ? () => { if (single()) go(single()); else if (!on) upd({ c: x.v, t: null, g: null }); } : null })); });
      const nmark = X.faceup.length;
      if (X.burn) cards.push({ key: 'burn' + R, c: null, zone: 'table', up: false, x: nmark ? -2.15 : -1.1, z: -0.45, s: 0.66, yaw: 0.5 });
      if (nmark) cards.push(...row(X.faceup.map((c, i) => ({ key: 'fu' + R + '_' + i, c: LC(c) })), 1.05, -0.45, 0.8, { s: 0.66 }));
      const deck = { n: X.deck, x: nmark ? -1.15 : 0.1, z: -0.45 };
      labels.push({ key: 'dk', t: '牌堆 ' + X.deck, p: [deck.x, 0.15, deck.z + 0.75] }); if (X.burn) labels.push({ key: 'bn', t: '底牌', p: [nmark ? -2.15 : -1.1, 0.1, 0.25] }); if (nmark) labels.push({ key: 'fu', t: '明扣 3 张', p: [1.05, 0.1, 0.25] });
      // 动作：指着被点名的人；赢家竖大拇指；侍女张开手挡住
      const gests = [], fx = X.fx;
      if (fx && ui.ffx !== fx.id) {
        const old = ui.ffx; ui.ffx = fx.id; if (old !== undefined && fx.text) ctx.banner(fx.text, 'k-' + fx.kind);
        const a = ui.fcur; if (/hit|miss|peek|baron|prince|king|reverse/.test(fx.kind) && a !== undefined) fx.seats.filter(t => t !== a).slice(0, 1).forEach(t => gests.push({ s: a, k: 'point', to: { seat: t }, id: 'x' + fx.id, t: -0.7 }));
        if (fx.kind === 'shield') fx.seats.forEach(s => gests.push({ s, k: 'open', id: 'x' + fx.id, t: -0.6 }));
        if (fx.kind === 'win') fx.seats.forEach(s => gests.push({ s, k: 'thumb', id: 'x' + fx.id, dur: 4 }));
      }
      if (X.cur !== null) ui.fcur = X.cur;
      const seats = range(n).map(s => { const st = X.seats[s]; const can = mine && tg.includes(s); return { nFan: s === me ? hand.length : rev[s] !== undefined ? 0 : st.hand, cur: X.cur === s, out: st.out, tag: (st.prot ? '🛡' : '') + (st.out ? '💀出局 ' : '') + '💌' + st.tokens + '/' + X.goal, tap: can && s !== me ? () => upd({ t: L.t === s ? null : s, g: null }) : null, aim: s === me && L.t !== null && L.t !== me ? { seat: L.t } : null }; });
      cards.forEach(c => { if (c.zone === 'fan' && c.seat !== me && seats[c.seat].tap) { c.tap = seats[c.seat].tap; c.hl = true; } });
      const D = { prompt: '', opts: [], cols: 4 };
      if (X.priv.length) D.priv = '🤫 ' + X.priv[X.priv.length - 1];
      if (X.phase === 'roundend' && X.last) {
        const ready = X.ready || [], done = ready.includes(me);
        D.prompt = '{glow:' + X.last.winners.map(w => ctx.name(w)).join('、') + ' 赢下第' + R + '局}（' + X.last.why + '）';
        D.go = { t: (done ? '已准备' : '再来一局') + '（' + ready.length + '/' + n + '）', dis: done, on: () => ctx.send(['next']) };
        if (opts.some(o => o.id === 'reset')) D.alt = { t: ui.farm ? '再点一次确认清零' : '重置整场印记', on: () => { if (ui.farm) { ui.farm = false; ctx.send(['reset']); } else { ui.farm = true; p.rerender(); setTimeout(() => { ui.farm = false; }, 4000); } } };
      } else if (X.seats[me].out) D.prompt = '你本局已出局，抬头看看大家怎么打。';
      else if (!mine) D.prompt = X.cur === null ? '' : '等待 ' + ctx.name(X.cur) + ' 出牌…';
      else if (!L.c) D.prompt = X.lock ? '🔒 ' + NMC.games.letter.LOCK_MSG : '点一张手牌让它浮起来（长按看功能）';
      else {
        const fo = forCard(L.c), one = fo.length === 1 && !/-t/.test(fo[0].id) ? fo[0] : null; const card = hand.find(x => x.v === L.c);
        const play = id => { ui.fplay = { c: L.c, r: R, key: card.key }; ctx.send([id]); };
        if (one) { const empty = /-x$/.test(one.id); if (empty) D.prompt = '没有合法目标，只能空放。'; D.go = { t: (empty ? '空放 ' : '打出 ') + L.c + ' ' + NAME(L.c) + (L.c === 8 ? '（你会出局）' : ''), cls: L.c === 8 ? 'danger' : '', on: () => play(one.id) }; }
        else if (L.t === null) { D.prompt = '抬头点一个人的牌，或在这里选目标'; D.opts = tg.map(t => ({ t: t === me ? '自己' : ctx.ava(t) + ' ' + ctx.name(t), on: () => { upd({ t, g: null }); if (t !== me) T.lookAtSeat(t, true); } })); D.cols = Math.min(3, tg.length); }
        else if (L.c === 1) { D.prompt = '猜 ' + ctx.name(L.t) + ' 手里是什么'; D.opts = range(7).map(i => i + 2).map(g => ({ t: g + ' ' + NAME(g), sel: L.g === g, on: () => upd({ g }) })); if (L.g) D.go = { t: '确认：猜 ' + ctx.name(L.t) + ' 是 ' + L.g + ' ' + NAME(L.g), on: () => play('p1-t' + L.t + '-g' + L.g) }; }
        else D.go = { t: '打出 ' + L.c + ' ' + NAME(L.c) + ' → ' + (L.t === me ? '自己' : ctx.name(L.t)), on: () => play('p' + L.c + '-t' + L.t) };
      }
      return { seats, cards, deck, labels, gests, dock: D, sub: '第' + R + '局 · 目标💌' + X.goal, extraBtn: { t: '📊', on: () => NMC.letterDrawer(X, p.log) } };
    },
  };

  AD.coup = {
    title: '👑 宫廷暗斗', me: (v, p) => p.mySeat, N: v => v.fp.cards.length,
    build(p, v, T, ctx) {
      const X = v.fp, me = p.mySeat, G = NMC.games.coup, n = X.cards.length, ui = ctx.ui, opts = v.options || [];
      const cards = [], labels = [], gests = [];
      const cardOpts = opts.filter(o => o.card), tgOpts = opts.filter(o => /^tg\d/.test(o.id));
      X.cards.forEach((cs, s) => {
        const live = cs.map((x, i) => ({ x, i })).filter(q => !q.x.dead), dead = cs.map((x, i) => ({ x, i })).filter(q => q.x.dead), f = T.front(s, s === me ? 2.6 : 1.6);
        cards.push(...row(dead.map(q => ({ key: 'c' + s + '_' + q.i, c: KC(q.x.c), carrier: s })), f.x, f.z, 0.72, { s: s === me ? 0.62 : 0.72 }));
        if (s !== me) live.forEach((q, i) => cards.push({ key: 'c' + s + '_' + q.i, c: null, zone: 'fan', seat: s, i, n: live.length }));
        else if (!cardOpts.length) cards.push(...myFan(ctx, live.map(q => ({ key: 'c' + s + '_' + q.i, c: KC(q.x.c), sel: false }))));
      });
      if (cardOpts.length) cards.push(...myFan(ctx, cardOpts.map((o, i) => ({ key: X.phase === 'lose' || i < X.cards[me].filter(x => !x.dead).length ? 'c' + me + '_' + (X.phase === 'lose' ? i : X.cards[me].map((x, k) => (x.dead ? -1 : k)).filter(k => k >= 0)[i]) : 'ex' + i, c: KC(o.card.k), id: o.id, dis: o.disabled, why: '这张不能选', from: 'deck', carrier: me })).filter(x => !(X.phase === 'lose' && X.cards[me][+x.id.slice(1)].dead)), { noTwice: X.phase === 'lose' || ctx.need > 1 }));
      const live = s => X.cards[s].some(x => !x.dead);
      const seats = range(n).map(s => { const o = tgOpts.find(q => q.id === 'tg' + s); const a = X.act;
        return { nFan: s === me ? cards.filter(c => c.zone === 'fan' && c.seat === me).length : X.cards[s].filter(x => !x.dead).length, cur: X.active.includes(s) && X.active.length < 3 || X.cur === s, out: !live(s), coins: X.coins[s], tag: '🪙' + X.coins[s] + (live(s) ? '' : ' 出局'), tap: o && ctx.can ? () => ctx.set([o.id]) : null,
          aim: a && a.s === s && a.t !== null && X.phase !== 'act' ? { seat: a.t } : s === me && ctx.sel[0] && /^tg/.test(ctx.sel[0]) ? { seat: +ctx.sel[0].slice(2) } : null }; });
      cards.forEach(c => { if (c.zone === 'fan' && c.seat !== me && seats[c.seat].tap) { c.tap = seats[c.seat].tap; c.hl = true; } });
      if (X.act && X.phase !== 'act') { // 声称的身份：说话气泡
        const A = G.A[X.act.k], pos = s => { const q = T.front(s, s === me ? 3.2 : 0.4); return [q.x, s === me ? 0.5 : 2.75, q.z]; };
        labels.push({ key: 'say', cls: 'say', t: (A.claim ? '“我是' + G.K[A.claim].n + '”　' : '') + A.sh, p: pos(X.act.s) });
        if (X.blk && X.blk.s !== X.act.s) labels.push({ key: 'say2', cls: 'say', t: '“我是' + G.K[X.blk.as].n + '”　挡住！', p: pos(X.blk.s) });
        if (X.blk) gests.push({ s: X.blk.s, k: 'open', id: 'b' + p.phase.phaseId, dur: 3 });
      }
      const deck = { n: X.deck, x: 0, z: -0.3 }; labels.push({ key: 'dk', t: '牌堆 ' + X.deck, p: [0, 0.15, 0.5] });
      const D = { prompt: v.hint, opts: [], cols: 2, priv: (v.info || []).filter(x => /重摸到|换牌后/.test(x)).slice(-1)[0] };
      const plainOpts = opts.filter(o => !o.card);
      D.opts = plainOpts.map(o => ({ t: o.label, dis: o.disabled, sel: ctx.sel.includes(o.id), on: () => (o.id === 'back' ? ctx.send([o.id]) : (ctx.set([o.id]), /^tg/.test(o.id) && T.lookAtSeat(+o.id.slice(2), true))) }));
      D.cols = plainOpts.length > 4 ? 4 : plainOpts.every(o => plain(o.label).length < 8) ? Math.min(3, plainOpts.length) : 1;
      ctx.stdGo(D, opts);
      return { seats, cards, deck, labels, gests, dock: D, sub: ctx.label };
    },
  };

  AD.bid = {
    title: '🃏 抢分牌', me: (v, p) => p.mySeat, N: v => v.fp.score.length,
    build(p, v, T, ctx) {
      const X = v.fp, me = p.mySeat, n = X.score.length, cards = [], labels = [], gests = [], isShow = X.phase !== 'play';
      const w = X.pot.length;
      cards.push(...row(X.pot.map((x, i) => ({ key: 'pot' + x, c: PC(x), from: 'deck', hl: !isShow })), 0.55, -0.35, Math.min(0.9, 2.4 / Math.max(1, w)), { s: 1 }));
      const deck = { n: X.deck, x: -1.35, z: -0.35 }; labels.push({ key: 'dk', t: '分数牌 剩' + X.deck, p: [-1.35, 0.15, 0.4] });
      // 这一轮被谁拿走：分数牌飞到他面前
      const few = n <= 4;
      range(n).forEach(s => {
        const f = T.front(s, s === me ? 2.75 : 1.55), rk = 'pl' + X.round + '_', hid = !isShow;
        if (hid && X.acted[s]) cards.push({ key: s === me ? 'm' + X.mine : rk + s, c: s === me ? NC(X.mine) : null, zone: 'table', up: false, x: f.x, z: f.z, s: 0.8, from: { seat: s, n: 9 }, carrier: s });
        if (isShow && X.last) cards.push({ key: s === me ? 'm' + X.last[s] : rk + s, c: NC(X.last[s]), zone: 'table', up: true, x: f.x, z: f.z, s: 0.86, from: { seat: s, n: 9 }, carrier: null });
        // 用过的牌摊在旁边；人多时只露最近几张，点开看全部
        const used = X.used[s].filter(c => !(isShow && X.last && X.last[s] === c)), sh = few ? used : used.slice(-4), g = T.front(s, s === me ? 2.65 : 1.0, s === me ? 1.75 : n <= 3 ? 1.75 : 1.35);
        const all = () => listOverlay(ctx.name(s) + ' 用过的牌', X.used[s].map(NC));
        cards.push(...row(sh.map(c => ({ key: s === me ? 'm' + c : 'u' + s + '_' + c, c: NC(c), tap: all })), g.x, g.z, Math.min(0.24, 1.7 / Math.max(1, sh.length)), { s: 0.46 }));
        if (s !== me) cards.push(...backs(s, X.hands[s]));
      });
      const src = opts => opts.filter(o => o.card).map(o => ({ key: 'm' + o.id.slice(1), c: NC(+o.id.slice(1)), id: o.id, from: { seat: me, n: 9 } }));
      const locked = X.mine !== null;
      cards.push(...myFan(ctx, !isShow && !locked ? src(v.options || []) : X.hand.filter(c => c !== X.mine).map(c => ({ key: 'm' + c, c: NC(c) }))));
      const won = X.won.map(a => a.length); // 看谁新拿到分
      if (ctx.ui.fwon) won.forEach((k, s) => { if (k > ctx.ui.fwon[s] && s < n) { gests.push({ s, k: X.won[s][k - 1] >= 0 ? 'thumb' : 'fist', dur: 3.2, id: 'w' + X.round }); } }); ctx.ui.fwon = won;
      const seats = range(n).map(s => ({ nFan: s === me ? X.hand.length - (locked ? 1 : 0) : X.hands[s], cur: false, tag: '{y:' + X.score[s] + '分}' + (!isShow ? (X.acted[s] ? ' ✓已出' : ' 💭') : '') }));
      const D = { prompt: locked ? '你已出 ' + X.mine + '，等大家出完一起亮牌。' : isShow ? '看看大家出了什么。' : v.hint, opts: [] };
      ctx.stdGo(D, v.options || []);
      return { seats, cards, deck, labels, gests, dock: D, sub: ctx.label + ' · 你' + X.score[me] + '分' };
    },
  };

  AD.bull = {
    title: '🐮 别吃牛头', me: v => v.lx.me, N: v => v.lx.N,
    build(p, v, T, ctx) {
      const X = v.lx, me = X.me, heads = NMC.games.bull.heads, rh = r => r.reduce((a, c) => a + heads(c), 0), ui = ctx.ui;
      const cards = [], labels = [], gests = [], isPlay = X.phase === 'play', locked = X.mine !== null;
      const tails = X.rows.map(r => r[r.length - 1]), land = c => { let b = -1; tails.forEach((t, i) => { if (t < c && (b < 0 || t > tails[b])) b = i; }); return b; };
      const selC = isPlay && ctx.sel[0] ? +ctx.sel[0].slice(1) : null, goRow = selC !== null ? land(selC) : null;
      const zr = i => -2.2 + i * 1.02, xr = j => -1.5 + j * 0.78;
      // 亮牌后按从小到大一张张放：第几个落桌决定延迟；被吃的那排在那一刻飞向吃牛的人
      const base = ui.fev && ui.fev.k === X.deal + '_' + X.round ? ui.fev.done : 0, evs = isPlay ? [] : X.ev, rank = {}, eat = {};
      evs.forEach((e, i) => { rank[e.c] = i; if (e.ate) e.cards.forEach(c => { eat[c] = { seat: e.s, delay: Math.max(0, i - base) * 0.75 + 0.95 }; }); });
      if (!isPlay) ui.fev = { k: X.deal + '_' + X.round, done: evs.length };
      const pickO = (v.options || []).filter(o => /^r\d$/.test(o.id));
      X.rows.forEach((r, i) => {
        r.forEach((c, j) => { const po = pickO.find(o => o.id === 'r' + i); cards.push({ key: 'k' + X.deal + '_' + c, c: BC(c), zone: 'table', up: true, x: xr(j), z: zr(i), s: 0.68, y: 0.004 * j, hl: (goRow === i && j === r.length - 1) || (po && ctx.sel[0] === po.id), from: rank[c] !== undefined ? { seat: evs[rank[c]].s, n: 9 } : null, carrier: rank[c] !== undefined ? evs[rank[c]].s : null, flipFirst: true, delay: rank[c] !== undefined ? 0.9 + Math.max(0, rank[c] - base) * 0.75 : 0, tap: po && ctx.can ? () => ctx.set([po.id]) : null }); });
        labels.push({ key: 'r' + i, cls: r.length === 5 ? 'warn' : '', t: rh(r) + '🐮' + (r.length === 5 ? ' 满' : ''), p: [-2.42, 0.1, zr(i)] });
        if (goRow === i) labels.push({ key: 'go', cls: r.length === 5 ? 'warn' : 'go', t: r.length === 5 ? '会吃 ' + rh(r) + '🐮' : '接这里', p: [xr(Math.min(5, r.length)), 0.1, zr(i)] });
      });
      const E = ui.fex || (ui.fex = {}); Object.assign(E, eat); // 被吃的牌离场时飞向谁
      T.debug.cards.forEach((o, k) => { const m = /^k(\d+)_(\d+)$/.exec(k); if (m && +m[1] === X.deal && o.sp && o.sp.zone === 'table' && eat[+m[2]]) o.sp.exit = eat[+m[2]]; });
      const f = s => T.front(s, s === me ? 2.35 : 0.95, s === me ? 1.9 : 0);
      const inEv = new Set(evs.map(e => e.c));
      range(X.N).forEach(s => {
        const q = f(s), key = c => 'k' + X.deal + '_' + c;
        if (isPlay && (s < X.n ? X.acted[s] : false)) cards.push({ key: s === me ? key(X.mine) : 'pl' + X.deal + '_' + X.round + '_' + s, c: s === me ? BC(X.mine) : null, zone: 'table', up: false, x: q.x, z: q.z, s: 0.7, from: { seat: s, n: 9 }, carrier: s });
        else if (!isPlay && X.played && !inEv.has(X.played[s])) cards.push({ key: key(X.played[s]), c: BC(X.played[s]), zone: 'table', up: true, x: q.x, z: q.z, s: 0.7, from: { seat: s, n: 9 } });
        if (s !== me) { const n = X.hand.length - (isPlay && s < X.n && X.acted[s] ? 1 : 0); cards.push(...backs(s, Math.max(0, n))); }
      });
      const hs = X.hand.filter(c => c !== X.mine);
      cards.push(...myFan(ctx, hs.map(c => ({ key: 'k' + X.deal + '_' + c, c: BC(c), id: isPlay && !locked ? 'c' + c : null }))));
      const ateBy = {}; evs.forEach((e, i) => { if (e.ate && i >= base) { ateBy[e.s] = (ateBy[e.s] || 0) + e.ate; gests.push({ s: e.s, k: 'open', t: -(0.9 + (i - base) * 0.75), dur: 1.6, id: 'a' + X.evn + '_' + i }); } });
      if (ateBy[me]) setTimeout(() => ctx.banner('😱 你吃了 ' + ateBy[me] + ' 头牛', 'k-hit'), 1000 + (evs.length - base) * 500);
      const seats = range(X.N).map(s => ({ nFan: s === me ? hs.length : X.hand.length, cur: X.pick && X.pick.s === s, tag: '{r:' + X.bulls[s] + '🐮}' + (isPlay && s < X.n ? (X.acted[s] ? ' ✓已出' : ' 💭') : '') }));
      const D = { prompt: locked && isPlay ? '你已暗出 ' + X.mine + '，等大家出完。' : isPlay ? (selC === null ? '选一张牌暗出，会接到末尾比它小且最接近的那一排' : goRow < 0 ? '{r:比四排末尾都小：你要选一排吃掉}' : X.rows[goRow].length === 5 ? '{r:现在是第6张，会吃 ' + rh(X.rows[goRow]) + ' 头}（别人先落牌可能会变）' : '现在会接到第' + (goRow + 1) + '排（别人先落牌可能会变）') : v.hint, opts: pickO.map(o => ({ t: o.label, sel: ctx.sel.includes(o.id), on: () => ctx.set([o.id]) })), cols: 2 };
      ctx.stdGo(D, v.options || []);
      return { seats, cards, deck: null, labels, gests, dock: D, sub: '第' + X.deal + '手 ' + X.round + '/10 · 你{r:' + X.bulls[me] + '/' + X.limit + '🐮}' };
    },
  };

  AD.skull = {
    title: '🏴‍☠️ 骷髅船长', me: (v, p) => p.mySeat, N: v => v.fp.N,
    build(p, v, T, ctx) {
      const X = v.fp, me = p.mySeat, cards = [], labels = [], gests = [], ui = ctx.ui, R = X.round, mk = id => 'm' + R + '_' + id;
      const live = X.trick.length > 0, tr = live ? X.trick : X.last && X.phase !== 'bid' ? X.last.trick : [], tn = live ? X.tno : X.tno - 1;
      tr.forEach(t => { const f = T.front(t.s, t.s === me ? 3.1 : 2.2), win = !live && X.last.w === t.s; cards.push({ key: t.s === me ? mk(t.id) : 'tr' + R + '_' + tn + '_' + t.s, c: t.c, info: t.c.info, zone: 'table', up: true, x: f.x * 0.8, z: f.z * 0.8 - 0.3, s: 0.86, hl: win, from: { seat: t.s, n: 5 }, carrier: t.s, exit: !live ? { seat: X.last.w } : null }); });
      if (!live && X.last && tr.length && ui.ftn !== R + '_' + tn) { ui.ftn = R + '_' + tn; gests.push({ s: X.last.w, k: 'thumb', dur: 2, t: -0.6, id: 't' + R + '_' + tn }); }
      range(X.N).forEach(s => {
        const g = T.front(s, s === me ? 2.55 : 0.95, s === me ? -1.85 : -1.45);
        range(X.won[s]).forEach(i => cards.push({ key: 'w' + R + '_' + s + '_' + i, c: null, zone: 'table', up: false, x: g.x + (i % 5) * 0.16 - 0.3, z: g.z + Math.floor(i / 5) * 0.4, y: i * 0.01, s: 0.42, yaw: i % 2 ? 0.25 : -0.15 })); // 赢到的墩
        if (s === me) return;
        if (s >= X.n) { const q = T.front(s, 0.75); cards.push(...row(X.ghostHand.map(x => ({ key: 'g' + R + '_' + x.id, c: x.c, info: x.c.info })), q.x, q.z, Math.min(0.5, 3 / Math.max(1, X.ghostHand.length)), { s: 0.6 })); }
        else cards.push(...backs(s, X.hands[s]));
      });
      const opts = v.options || [], byI = i => (X.phase === 'trick' ? opts.find(o => o.id === 'h' + i) : null);
      if (X.phase !== 'show') cards.push(...myFan(ctx, X.hand.map((x, i) => { const o = byI(i); return { key: mk(x.id) + dup(X.hand, i), c: x.c, info: x.c.info, id: o ? o.id : null, dis: o && o.disabled, why: o && o.why }; })));
      const bidTx = s => (X.phase === 'bid' ? (X.acted[s] ? '✓已叫' : '💭') : X.bids && X.bids[s] !== undefined && X.bids[s] !== null ? '叫' + X.bids[s] + ' 赢' + X.won[s] : '赢' + X.won[s]);
      const seats = range(X.N).map(s => ({ nFan: s >= X.n ? 0 : s === me ? X.hand.length : X.hands[s], cur: X.cur === s, tag: (s < X.n ? '{y:' + X.score[s] + '分} ' : '') + bidTx(s) }));
      if (live && X.led) labels.push({ key: 'led', cls: 'go', t: '跟' + X.led, p: [0, 0.1, -0.3] });
      const D = { prompt: v.hint, opts: X.phase === 'bid' ? opts.map(o => ({ t: o.label, sel: ctx.sel.includes(o.id) || (v.locked && (v.selected || []).includes(o.id)), dis: v.locked, on: () => ctx.set([o.id]) })) : [], cols: 6 };
      if (X.phase === 'bid' && v.locked) D.prompt = '已叫，等其他人…';
      ctx.stdGo(D, opts);
      return { seats, cards, deck: null, labels, gests, dock: D, sub: ctx.label };
    },
  };
  const dup = (hand, i) => { const k = hand.slice(0, i).filter(x => x.id === hand[i].id).length; return k ? '#' + k : ''; };

  AD.coda = {
    title: '🔢 数字密码', me: v => v.lx.me, N: v => v.lx.n,
    build(p, v, T, ctx) {
      const X = v.lx, me = X.me, n = X.n, ui = ctx.ui, step = X.step, my = X.cur === me && ctx.can, cards = [], labels = [], gests = [];
      const TC = t => ({ k: 'coda', tile: t.c, big: String(t.n), name: '数字 ' + t.n });
      const opts = v.options || [], has = id => opts.some(o => o.id === id);
      if (my && ui.fnext && !step && has(ui.fnext)) { const id = ui.fnext; ui.fnext = null; setTimeout(() => ctx.send([id]), 0); } else if (!my) ui.fnext = null;
      if (ui.fck !== ctx.key) { ui.fck = ctx.key; ui.fnum = null; ui.fpen = null; }
      const tapOpp = (t, i) => { const id = 't' + t + '_' + i; if (!step) ctx.send([id]); else if (step.k === 'g') { if (step.t === t && step.i === i) return; ui.fnext = id; ctx.send(['back']); } else if (step.k === 'more') { ui.fnext = id; ctx.send(['again']); } };
      const canTap = my && (!step || step.k === 'g' || step.k === 'more'), W = s => { const m = X.hands[s].length + (X.cur === s && X.drawn && s !== me ? 1 : 0), w = s === me ? 3.7 : n > 2 ? 2.9 : 3.6; return { m, s: Math.min(s === me ? 0.98 : 0.92, w / (0.86 * Math.max(1, m))) }; };
      let aimKey = null;
      X.hands.forEach((hd, s) => { const { m, s: sc } = W(s); let hid = 0;
        hd.forEach((x, i) => {
          const known = x.n !== null, key = known ? 't' + s + '_' + x.c + x.n : 't' + s + '_h' + (hid++), aimed = step && step.k === 'g' && step.t === s && step.i === i; if (aimed) aimKey = key;
          const pen = my && step && step.k === 'pen' && s === me && !x.up, tp = canTap && s !== me && !x.up && !X.out[s];
          cards.push({ key, tile: x.c, c: known ? TC(x) : null, zone: 'rack', seat: s, mine: s === me && pen, i, n: m, s: sc, up: x.up, sel: pen && ui.fpen === i, hl: aimed || tp || (pen && ui.fpen === i), from: s === me ? { key: 'draw' } : x.up ? { seat: s, rack: true, i, n: m } : null, tap: tp ? () => tapOpp(s, i) : pen ? () => { ui.fpen = i; p.rerender(); } : null });
        });
        if (X.cur === s && X.drawn && s !== me) cards.push({ key: 'draw' + s, tile: X.drawn.c, c: null, zone: 'rack', seat: s, i: m - 1 + 0.35, n: m, s: sc, carrier: s, from: { key: 'pool0' } });
      });
      if (X.cur === me && X.drawn) cards.push({ key: 'draw', tile: X.drawn.c, c: X.drawn.n !== null ? TC(X.drawn) : null, zone: 'table', up: X.drawn.n !== null, x: 1.5, z: 1.35, y: 0.1, s: 0.74, hl: true, carrier: me, from: { key: 'pool0' } }), labels.push({ key: 'dr', cls: 'go', t: '刚摸到（猜错就亮出）', p: [1.4, 0.1, 2.15] });
      range(Math.min(3, X.pool)).forEach(k => cards.push({ key: 'pool' + k, tile: k % 2 ? 'w' : 'b', c: null, zone: 'table', up: false, x: -0.5 + k * 0.5, z: -0.25 + (k % 2) * 0.15, y: 0.09 + (k === 1 ? 0.17 : 0), yaw: k * 0.3 - 0.3, s: 0.6 }));
      labels.push({ key: 'pool', t: '牌池 ' + X.pool, p: [0, 0.1, 0.55] });
      const G = X.lg; if (G && ui.flg !== G.id) { const old = ui.flg; ui.flg = G.id; if (old !== undefined) ctx.banner((G.s === me ? '你' : ctx.name(G.s)) + '猜 ' + (G.t === me ? '你' : ctx.name(G.t)) + '：' + G.g + (G.ok ? ' ✓ 猜中' : ' ✗'), G.ok ? 'k-hit' : 'k-miss'); if (G.ok) gests.push({ s: G.s, k: 'thumb', dur: 1.4, id: 'g' + G.id }); }
      const seats = range(n).map(s => ({ nFan: 0, rack: true, rackW: W(s).m * W(s).s * 0.86, cur: X.cur === s && !X.over, out: X.out[s], tag: X.out[s] ? '出局' : X.hands[s].filter(x => !x.up).length + '张暗', aim: X.cur === s && aimKey ? { card: aimKey } : null }));
      const D = { prompt: '', opts: [], cols: 6 };
      const mAim = step && step.k === 'g' && step.t === me ? step.i : -1, who = ctx.name(X.cur);
      if (X.out[me] && !X.over) D.prompt = '你已出局，抬头看大家猜。';
      else if (!my) D.prompt = mAim >= 0 ? '{r:' + who + ' 正指着你从左数第' + (mAim + 1) + '张}，在想数字…' : step && step.k === 'g' ? who + ' 正在猜 ' + ctx.name(step.t) + ' 的第' + (step.i + 1) + '张…' : X.over ? '对局结束' : '等 ' + who + ' 猜牌…';
      else if (!step) { D.prompt = '{y:抬头看对手，点一张发光的牌}，猜它是几'; D.opts = range(n).filter(s => s !== me && !X.out[s]).map(s => ({ t: '👀 看 ' + ctx.ava(s) + ' ' + ctx.name(s), on: () => T.lookAtSeat(s, true) })); D.cols = Math.min(3, D.opts.length); }
      else if (step.k === 'g') { const tx = X.hands[step.t][step.i], ok = NMC.codaPossible(X, step.t, step.i); D.prompt = '猜 ' + ctx.name(step.t) + ' 从左数第' + (step.i + 1) + '张' + (tx.c === 'b' ? '黑牌' : '白牌') + '是几？'; D.opts = range(12).map(k => ({ t: String(k), sel: ui.fnum === k, cls: ok[k] ? '' : 'no', on: () => { ui.fnum = k; p.rerender(); } })); D.alt = { t: '↩ 换一张', on: () => ctx.send(['back']) }; D.go = { t: ui.fnum === null ? '先点一个数字' : '就猜 ' + ui.fnum, dis: ui.fnum === null, on: () => ctx.send(['n' + ui.fnum]) }; }
      else if (step.k === 'more') { D.prompt = '{g:猜中了！}继续猜，还是收手？'; D.alt = { t: '收手，结束回合', on: () => ctx.send(['stop']) }; D.go = { t: '继续猜', on: () => ctx.send(['again']) }; }
      else if (step.k === 'pen') { const x = ui.fpen !== null ? X.hands[me][ui.fpen] : null; D.prompt = '{r:猜错了}，牌池已空：点你自己的一张暗牌翻开'; D.go = { t: x ? '翻开 ' + (x.c === 'b' ? '黑' : '白') + x.n : '先点一张自己的牌', dis: !x, cls: 'danger', on: () => ctx.send(['r' + ui.fpen]) }; }
      return { seats, cards, deck: null, labels, gests, dock: D, sub: (X.cur === me ? '{y:轮到你}' : '轮到 ' + who) + ' · 牌池 ' + X.pool };
    },
  };

  // ---------- 外壳：顶栏、操作台、体感引导 ----------
  let top, news, dock, matchLast = '';
  function shell(T) {
    if (top) return;
    top = h('div', { class: 'fbar' }); news = h('div', { class: 'fnews' }); dock = h('div', { class: 'fdock' });
    T.root.append(h('div', { class: 'ftop' }, top, news), dock);
  }
  function banner(text, cls) { document.querySelectorAll('.lfx').forEach(e => e.remove()); const b = h('div', { class: 'lfx ' + (cls || '') }, h('span', { text: plain(text) })); document.body.appendChild(b); setTimeout(() => b.remove(), 2300); }
  async function motion(T, quiet) { // 打开体感
    const r = await T.gyroOn();
    if (r === 'ok') { LS.set('nmc_gyro', 1); T.recenter(); if (!quiet) toast('体感已打开：抬起、左右转手机看四周'); }
    else { if (r === 'denied') LS.set('nmc_gyro', 0); if (!quiet) toast(r === 'denied' ? '没有允许使用动作传感器，可以用手指拖动看四周' : '这台设备没有陀螺仪，用手指拖动看四周'); }
    if (S.fpvRer) S.fpvRer();
  }
  function onboard(T) {
    if (T.root.querySelector('.fonb')) return;
    const close = () => { LS.set('nmc_fpvseen', 1); el.remove(); };
    const el = h('div', { class: 'fonb' }, h('div', { class: 'ph', text: '📱' }), h('h3', { text: '你坐在牌桌边上' }),
      h('div', { text: '把手机往上抬，能看到对面的人；往左右转，能看到两边玩家的手、牌背和弃牌。放平就回到自己的牌。' }), h('div', { class: 'dim', style: 'margin:4px 0 8px', text: '也可以用手指在空白处拖动，点两边的小头像会直接转过去。' }),
      h('button', { class: 'fgo', text: '打开体感，开始', onclick: () => { close(); motion(T); } }), h('button', { class: 'fgo alt', text: '只用手指拖动', onclick: () => { LS.set('nmc_gyro', 0); close(); } }));
    T.root.appendChild(el);
  }
  // iPhone 每次打开网页都要在点击里重新申请体感权限：上次开过的话，进桌后的第一次点击顺便打开
  document.addEventListener('click', () => { const T = F.table; if (T && T.root.isConnected && !T.look.on && LS.get('nmc_gyro', 0) === 1 && !motion.tried) { motion.tried = true; motion(T, true); } });

  // 聊天气泡：谁说话，话就冒在谁头上，几秒后消失（完整记录还在 💬 里）
  function chatter(p, T, me, N) {
    const C = S.chat, ui = S.ui, out = []; if (!C || !C.all || !C.all.length || S.mode === 'local') return out;
    const seen = ui.fchat || (ui.fchat = { last: C.all[C.all.length - 1].id, on: {} }), now = Date.now();
    C.all.forEach(m => { if (m.id <= seen.last) return; seen.last = m.id; if (m.s !== me && m.s < N) { seen.on[m.s] = { id: m.id, t: now, text: (m.to !== null ? '🔒' : '') + m.text }; setTimeout(() => { if (T.root.isConnected && S.fpvRer) S.fpvRer(); }, 7100); } });
    Object.keys(seen.on).forEach(s => { const m = seen.on[s]; if (now - m.t > 7000) { delete seen.on[s]; return; } const q = T.front(+s, -1.2); out.push({ key: 'chat' + s, cls: 'say chat', t: m.text.replace(/[{}]/g, ''), p: [q.x, 5.3, q.z] }); });
    return out;
  }

  function screen(p, A, v, T) {
    const ui = S.ui, me = A.me(v, p), N = A.N(v);
    S.deadline = p.deadline; S.fpvRer = p.rerender;
    shell(T);
    const nmOf = s => (s >= (p.names || p.board).length ? '幽灵' : (p.names && p.names[s]) || (s + 1) + '号');
    const ava = s => (s >= (p.names || p.board).length ? '👻' : (p.avatars && p.avatars[s]) || U.AVAS[s % U.AVAS.length]);
    const opts = v.options || [], key = p.phase.phaseId + '|' + p.mySeat + '|' + opts.map(o => o.id).join(',');
    if (ui.fkey !== key) { ui.fkey = key; ui.fsel = []; ui.fpend = false; }
    const base = range(N).map(s => ({ s, name: nmOf(s), ava: ava(s) }));
    // 新的一局（公开记录变短）：重新摆桌
    const lt = p.logTotal || p.log.length; if (lt < (ui.flt || 0)) { T.reset(); ['ffx', 'fev', 'fex', 'fwon', 'ftn', 'flg', 'fplay', 'fcur', 'trk', 'fpeek'].forEach(k => { delete ui[k]; }); } ui.flt = lt;
    const env = A.env ? A.env(p, v) : {};
    if (T.prepare(Object.assign({ id: p.gameId, me, n: N, seats: base }, env))) ['ffx', 'fev', 'fwon', 'flg', 'trk'].forEach(k => { delete ui[k]; });
    const send = ids => { if (ui.fpend) return; ui.fpend = true; setTimeout(() => { ui.fpend = false; }, 900); p.onAct(ids); };
    const ctx = { me, ui, key, can: !!v.canAct && !v.locked, need: v.pick || 1, sel: ui.fsel, label: p.phase.label, name: s => nmOf(s), ava, send, banner,
      set: ids => { ui.fsel = ids; p.rerender(); },
      stdGo: (D, os) => { if (!ctx.can || !os.length) return; const need = ctx.need, sel = ctx.sel.map(id => os.find(o => o.id === id)).filter(Boolean); if (sel.length === need) D.go = { t: '确认：' + sel.map(o => plain(o.label)).join('、'), on: () => send(ctx.sel.slice()) }; else if (need > 1) D.go = { t: '还要选 ' + (need - sel.length) + ' 张', dis: true }; } };
    if (!ctx.can) T.lookBack();
    const B = A.build(p, v, T, ctx);
    B.seats.forEach((x, s) => Object.assign(x, base[s]));
    B.labels = (B.labels || []).concat(chatter(p, T, me, N));
    T.set(Object.assign({ id: p.gameId, me, n: N, cards: [], gests: [] }, env, B));

    // 顶栏
    top.replaceChildren(...[U.exitBtn(), h('b', { text: A.title }), h('span', { class: 'sub' }, rt(B.sub || '')), h('span', { class: 'timer', id: 'timer' }),
      B.extraBtn ? h('button', { class: 'qbtn', text: B.extraBtn.t, onclick: B.extraBtn.on }) : null,
      h('button', { class: 'qbtn', text: '🎯', title: '回正：以现在的姿势为正前方，看回自己的牌', onclick: () => T.recenter() }),
      NMC.sound ? NMC.sound.toggleBtn('qbtn') : null,
      h('button', { class: 'qbtn', text: '⋯', title: '更多', onclick: () => menu(p, A, T) })].filter(Boolean));
    const line = p.log.length ? p.log[p.log.length - 1] : ''; news.style.display = line ? '' : 'none';
    if (news._t !== line) { news._t = line; news.replaceChildren(rt(line)); news.classList.remove('new'); void news.offsetWidth; news.classList.add('new'); } news.onclick = () => U.logOverlay(p.log);
    // 操作台
    const D = B.dock, btn = (o, c) => h('button', { class: c, disabled: o.dis, text: o.t, onclick: o.on });
    const early = p.phase.endEarly === 'consensus' && p.onEarly ? h('button', { class: 'fgo', text: (p.phase.earlyMine ? '已同意' : (v.earlyLabel || '继续')) + '（' + p.phase.earlyCount + '/' + p.phase.activeCount + '）', disabled: p.phase.earlyMine, onclick: p.onEarly }) : null;
    dock.replaceChildren(...[D.priv ? h('div', { class: 'fpriv' }, rt(D.priv)) : null, D.prompt ? h('div', { class: 'fprompt' }, rt(D.prompt)) : null,
      D.opts.length ? h('div', { class: 'fopts', style: '--c:' + (D.cols || 2) }, D.opts.map(o => btn(o, (o.sel ? 'sel ' : '') + (o.cls || '')))) : null,
      D.go && D.alt ? h('div', { class: 'fopts', style: '--c:2;margin-top:0' }, h('span', null, btn(D.alt, 'fgo alt')), h('span', null, btn(D.go, 'fgo ' + (D.go.cls || '')))) : D.go ? btn(D.go, 'fgo ' + (D.go.cls || '')) : null, early, p.extra || null].filter(Boolean));
    if (!T.root.isConnected) { show(T.root); if (!LS.get('nmc_fpvseen', 0)) onboard(T); }
    document.body.classList.add('fullgame');
    T.inset.bottom = dock.offsetHeight; T.inset.top = dock.parentNode.querySelector('.ftop').offsetHeight;
    T.start(); U.tickTimer();
  }
  function menu(p, A, T) {
    const close = () => ov.remove(), b = (t, fn) => h('button', { style: 'width:100%;margin:5px 0', text: t, onclick: () => { close(); fn(); } });
    const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov) close(); } }, h('div', { class: 'ovin' }, h('h2', { text: A.title }),
      b('📖 规则', () => (A.manual ? A.manual() : U.rulesOverlay(p.gameId))), b('📜 公开记录', () => U.logOverlay(p.log)),
      T.look.on ? b('📱 关闭体感（只用手指拖动）', () => { T.gyroOff(); LS.set('nmc_gyro', 0); toast('体感已关闭'); }) : b('📱 打开体感（转动手机看四周）', () => motion(T)),
      b('🎯 回正视角', () => T.recenter()), b('▦ 换成平面界面', () => { LS.set('nmc_view', '2d'); T.gyroOff(); p.rerender(); }),
      h('button', { class: 'pri', style: 'width:100%;margin-top:8px', text: '回到牌桌', onclick: close })));
    document.body.appendChild(ov);
  }
  function pill(p) { setTimeout(() => { if (document.querySelector('.fpill') || !document.body.classList.contains('fullgame')) return; document.body.appendChild(h('button', { class: 'fpill', text: '🖐', title: '换回第一视角牌桌', onclick: () => { LS.set('nmc_view', '3d'); document.querySelectorAll('.fpill').forEach(e => e.remove()); (S.fpvRer || p.rerender)(); } })); }, 0); }

  // app.js 的 gameScreen 先问这里：能用第一视角就接管，返回 true；否则照旧用平面界面
  NMC.fpvScreen = function (p) {
    const A = AD[p.gameId], v = p.view; if (!A || !v || p.hideInfo || p.mySeat === null || p.mySeat === undefined || F.state === 'fail') return false;
    if (!v.lx && !v.fp) return false;
    if (LS.get('nmc_view', '3d') === '2d') { S.fpvRer = p.rerender; pill(p); return false; }
    if (F.state !== 'ok') {
      S.fpvRer = p.rerender;
      if (!document.querySelector('.fload')) show(h('div', { class: 'fload' }, h('span', { text: '🖐' }), h('div', { text: '正在摆牌桌…' }), h('button', { text: '不等了，用平面界面', onclick: () => { LS.set('nmc_view', '2d'); S.fpvRer(); } }), U.exitBtn('')));
      F.load(() => { if (document.querySelector('.fload') && S.fpvRer) S.fpvRer(); });
      return true;
    }
    const T = F.build(); if (!T) return false;
    T.onLost = () => { if (S.fpvRer) S.fpvRer(); };
    try { screen(p, A, v, T); } catch (e) { console.error('第一视角牌桌出错，改用平面界面：', e); F.fail(); return false; }
    return true;
  };
  NMC.fpvGames = AD;
  NMC.fpvKit = { range, row, backs, myFan, listOverlay, plain };
})();
