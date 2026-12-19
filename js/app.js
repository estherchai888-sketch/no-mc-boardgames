// 界面与联机。三种模式：local（一台手机传着用）、host（开房的手机）、client（加入的手机）
(function () {
  const NMC = window.NMC;
  const $app = document.getElementById('app');
  const PEER_PREFIX = 'nmc-zt-';
  const PASS_MIN_SEC = 12;          // 传手机模式每人最少持机秒数（所有人一致）
  const GAME_ORDER = ['dual', 'onenight', 'undercover', 'samediff', 'spy', 'spy2', 'dice', 'letter', 'coup'];

  // ---------- 小工具 ----------
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存储满或禁用 */ } },
  };
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'disabled') el.disabled = !!v;
      else el.setAttribute(k, v);
    }
    kids.flat(9).forEach(c => { if (c === null || c === undefined || c === false) return; el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function show(...nodes) { $app.replaceChildren(...nodes.flat(9).filter(x => x !== null && x !== undefined && x !== false)); }
  // ---------- 文字效果 ----------
  // 引擎文本里可以写 {r:红字} {g:绿} {y:金} {b:蓝} {d:暗淡删除} {big:大字} {shake:抖动} {glow:发光} {wave:波浪}，可嵌套。
  // 只生成文本节点和 span，不用 innerHTML，玩家昵称里写什么都不会变成代码。
  const FX = { r: 1, g: 1, y: 1, b: 1, d: 1, big: 1, shake: 1, glow: 1, wave: 1 };
  const KW = /(【[^】]{1,20}】|狼人|狼|间谍|卧底|好人|平民|预言家|女巫|守卫|出局|胜)/g;
  const KWC = { 狼人: 'r', 狼: 'r', 间谍: 'r', 卧底: 'r', 出局: 'r', 好人: 'g', 平民: 'g', 预言家: 'b', 女巫: 'b', 守卫: 'b', 胜: 'y' };
  function rtText(parent, text, chars) {
    let last = 0, m;
    KW.lastIndex = 0;
    const put = (t, cls) => {
      if (!t) return;
      if (chars) { for (const ch of t) { const sp = h('span', { class: 'ch' + (cls ? ' fx-' + cls : '') , text: ch }); sp.style.setProperty('--i', chars.i++); parent.appendChild(sp); } return; }
      parent.appendChild(cls ? h('span', { class: 'fx-' + cls, text: t }) : document.createTextNode(t));
    };
    while ((m = KW.exec(text))) {
      put(text.slice(last, m.index));
      put(m[0], m[0][0] === '【' ? 'key' : KWC[m[0]]);
      last = m.index + m[0].length;
    }
    put(text.slice(last));
  }
  function rt(str, anim) {
    const root = h('span', { class: 'rt' + (anim ? ' typing' : '') });
    const stack = [root];
    const chars = anim ? { i: 0 } : null;
    const s = String(str == null ? '' : str);
    let buf = '';
    const flush = () => { if (buf) { const top = stack[stack.length - 1]; rtText(top, buf, top.classList.contains('fx-wave') ? (top._c || (top._c = { i: 0 })) : chars); buf = ''; } };
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '{') {
        const m = /^\{([a-z]+):/.exec(s.slice(i, i + 8));
        if (m && FX[m[1]]) { flush(); const sp = h('span', { class: 'fx-' + m[1] }); stack[stack.length - 1].appendChild(sp); stack.push(sp); i += m[0].length - 1; continue; }
      }
      if (c === '}' && stack.length > 1) { flush(); stack.pop(); continue; }
      buf += c;
    }
    flush();
    return root;
  }
  const plain = str => String(str == null ? '' : str).replace(/\{[a-z]+:/g, '').replace(/\}/g, '');

  let toastTimer;
  function toast(msg) {
    document.querySelectorAll('.toast').forEach(e => e.remove());
    const t = h('div', { class: 'toast', text: msg }); document.body.appendChild(t);
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2600);
  }
  function rid(len) { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < len; i++) s += a[NMC.rng.int(a.length)]; return s; }
  const myToken = LS.get('nmc_token', null) || (() => { const t = rid(16); LS.set('nmc_token', t); return t; })();
  const myName = () => LS.get('nmc_name', '');

  let wake = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* 不支持就算了 */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.mode) keepAwake(); });

  const RULES = {
    dual: ['8张牌：狼人×2、预言家、守卫、女巫、村民×3。每人2张（当前+备用），埋2张。',
      '失去一命：当前牌公开翻开，备用牌接替。两张都翻开即出局。',
      '夜晚分两段，所有人都要操作。没有技能的人选“最怀疑的人”，猜中狼计直觉分。',
      '守卫不能连续两夜守同一人；同守同救仍会失命。女巫不能对自己用药，一夜只能用一瓶。',
      '白天讨论后密投，得票唯一最多者失去一命。',
      '玩家手中的狼牌全部翻开=好人胜；存活者当前身份全是狼=狼胜；第5天结束仍未分胜负=狼胜。',
      '个人胜负看最终身份：存活者看当前牌，出局者看最后翻开的牌。'],
    onenight: ['6张牌：狼人×2、预言家、强盗、捣蛋鬼、村民。每人1张，中央3张。',
      '夜里所有人都要操作。独狼可看1张中央牌；预言家看1人或2张中央牌；强盗可与人换牌并看新牌；捣蛋鬼可交换另外两人的牌。',
      '天亮讨论后必须投一名其他玩家。得2票者死亡，1-1-1无人死亡。',
      '按最终牌判定：有狼死=好人胜；有狼但没死=狼胜；没有狼时无人死亡=全胜，有人死亡=全负。'],
    undercover: ['1名卧底拿到相近但不同的词，没人知道自己是不是卧底。',
      '轮流用一句话描述自己的词，不能直接说出词。第2轮描述后开始投票。',
      '投出卧底后，卧底可从6个词中猜平民词，猜中反败为胜。投出平民则卧底胜。',
      '平票再描述一轮；第4轮后仍平票则卧底胜。'],
    samediff: ['50%两人拿同一个词，50%拿一对相近词。',
      '三轮描述，每轮后可锁定判断“同词/异词”：第1轮对+3，第2轮+2，第3轮+1。',
      '判断异词的人还要从6个词里猜对方的词，猜中再+2。分高者胜。'],
    spy: ['2名平民知道同一个地点，1名间谍不知道（只看到20个候选地点）。',
      '共9问。轮到的人选一人当面问一个关于地点的问题，被问的人回答后由他接着提问。',
      '每3问后所有人秘密表态：继续，或指控一人。两人指控同一人就翻开他的身份。',
      '翻出间谍：间谍还有一次猜地点的机会，猜中仍算间谍胜。翻错人：间谍胜。',
      '间谍随时可以在表态时猜地点，猜中胜，猜错负。第9问后必须指控。'],
    spy2: ['三种情况各1/3：你是间谍、对方是间谍、根本没有间谍。间谍不知道地点。',
      '两人轮流当面提问，共8问。',
      '最后同时作答：平民判断“对方是间谍/没有间谍”，对了+2；间谍猜地点，猜中+3，没被识破再+1。'],
    dice: ['每人5颗骰子，只有自己能看。1点是万能点，可以当任何点数。',
      '轮流叫“全场至少有几个几”。下一个人要么加注（数量更多，或数量相同点数更大），要么开。',
      '开了就亮出所有骰子数一数。够数则开的人输，不够则叫的人输。输的人少一颗骰子。',
      '叫“几个一”时一点不再万能。骰子输光出局，最后剩下的人胜。'],
    letter: ['16张牌：卫兵(1)×5、神父(2)×2、男爵(3)×2、侍女(4)×2、王子(5)×2、国王(6)、伯爵夫人(7)、公主(8)。',
      '每人手里1张。轮到你时摸1张，再打出2张中的1张并执行效果。',
      '卫兵猜对手手牌（不能猜卫兵）；神父偷看；男爵比大小，小的出局；侍女保护自己一回合；王子让人弃牌重摸；国王换手牌。',
      '伯爵夫人和王子或国王同在手里时必须打出伯爵夫人。打出或弃掉公主即出局。',
      '只剩一人或牌堆摸完时手牌最大者赢这一局，得1枚信物。2人局先得4枚，3-4人局先得3枚胜。'],
    coup: ['15张身份：公爵、刺客、将军、使节、女伯爵各3张。每人2张暗置、2金（2人局先手1金）。',
      '行动：收入+1；援助+2（任何人可声称公爵阻挡）；政变花7金让一人翻牌；10金以上必须政变。',
      '声称身份的行动：公爵税收+3；刺客花3金刺杀（目标可声称女伯爵阻挡）；将军偷2金（目标可声称将军或使节阻挡）；使节摸2张换牌。',
      '声称的身份可以是假的。别人可以质疑：真的有，质疑者翻一张，亮出的牌洗回重摸；没有，声称者翻一张且行动作废。阻挡也可以被质疑。',
      '两张都翻开就出局，最后留下的人胜。'],
  };

  // ---------- 全局状态 ----------
  const S = { mode: null, game: null, ui: { phaseId: -1, sel: [], privOpen: false, privTimer: null } };

  // ---------- 首页 ----------
  function home() {
    S.mode = null;
    const params = new URLSearchParams(location.search);
    const roomFromLink = params.get('room');
    const nameIn = h('input', { placeholder: '你的昵称', value: myName(), maxlength: 10 });
    nameIn.addEventListener('change', () => LS.set('nmc_name', nameIn.value.trim().slice(0, 10)));
    const codeIn = h('input', { placeholder: '房间码（4位）', value: roomFromLink || '', maxlength: 4, style: 'text-transform:uppercase' });
    const needName = () => { const n = nameIn.value.trim().slice(0, 10); if (!n) { toast('先填一个昵称'); return null; } LS.set('nmc_name', n); return n; };
    const saved = LS.get('nmc_hostroom', null);
    show(
      h('h1', { text: '无主持桌游' }),
      h('div', { class: 'dim', text: '没有主持人也能玩。所有发牌、流程、结算由网页自动完成。' }),
      h('div', { class: 'card' }, h('h3', { text: '昵称' }), nameIn),
      h('div', { class: 'card' },
        h('h3', { text: '加入朋友的房间' }),
        h('div', { class: 'row' }, codeIn, h('button', { class: 'pri', text: '加入', onclick: () => { if (!needName()) return; const c = codeIn.value.trim().toUpperCase(); if (c.length !== 4) return toast('房间码是4位'); clientJoin(c); } }))),
      saved && Date.now() - saved.savedAt < 3 * 3600e3 ? h('div', { class: 'card' },
        h('div', { text: '你刚才开的房间 ' + saved.code + '（' + NMC.games[saved.gameId].name + '）还可以恢复。' }),
        h('div', { class: 'row' }, h('button', { class: 'pri', text: '恢复房间', onclick: () => hostResume(saved) }), h('button', { text: '丢弃', onclick: () => { LS.set('nmc_hostroom', null); home(); } }))) : null,
      h('h2', { text: '开一局' }),
      GAME_ORDER.map(id => {
        const g = NMC.games[id];
        return h('div', { class: 'card' },
          h('h3', { text: /人）$/.test(g.name) ? g.name : g.name + '（' + (g.min === g.max ? g.min : g.min + '-' + g.max) + '人）' }),
          h('div', { class: 'dim', text: g.desc }),
          h('div', { class: 'row', style: 'margin-top:8px' },
            h('button', { class: 'pri', text: '每人一台手机', onclick: () => { if (needName()) hostCreate(id); } }),
            h('button', { text: '一台手机传着玩', onclick: () => localSetup(id) }),
            h('button', { text: '规则', onclick: () => rulesPage(id) })));
      }),
      h('div', { class: 'row', style: 'margin-top:14px' }, h('button', { text: '战绩与排行', onclick: historyPage })),
    );
    if (roomFromLink && myName()) { /* 带链接进来且已有昵称，直接加入 */ history.replaceState(null, '', location.pathname); clientJoin(roomFromLink.toUpperCase()); return; }
    const last = LS.get('nmc_lastroom', null);
    if (last && Date.now() - last.t < 3 * 3600e3 && myName()) clientJoin(last.code); // 刷新或误关网页后自动回到原房间
  }

  function rulesPage(id) {
    const g = NMC.games[id];
    show(h('h1', { text: g.name }), h('div', { class: 'card' }, RULES[id].map(r => h('p', null, rt(r)))),
      h('div', { class: 'card dim', text: '通用：每个阶段都有倒计时，超时按默认处理（放弃行动/弃票）。确认后不能更改。断线后重新打开链接会回到原座位。' }),
      h('button', { text: '返回', onclick: home }));
  }

  // ---------- 战绩 ----------
  function recordMatch(gameId, names, result, matchId) {
    const hist = LS.get('nmc_history', []);
    if (hist.some(x => x.id === matchId)) return;
    hist.push({ id: matchId, t: Date.now(), game: gameId, names, score: result.score, winners: result.winners, label: result.winnerLabel });
    LS.set('nmc_history', hist.slice(-500));
    if (result.usedWord) { const u = LS.get('nmc_used', []); u.push(result.usedWord); LS.set('nmc_used', u.slice(-300)); }
  }
  function historyPage() {
    const hist = LS.get('nmc_history', []);
    const agg = {};
    hist.forEach(m => m.names.forEach((n, i) => {
      const a = agg[n] || (agg[n] = { games: 0, wins: 0, pts: 0 });
      a.games++; if (m.winners.includes(i)) a.wins++; a.pts += m.score[i] || 0;
    }));
    const rows = Object.entries(agg).sort((a, b) => b[1].pts - a[1].pts);
    const ta = h('input', { placeholder: '粘贴存档码后点“导入”' });
    show(h('h1', { text: '战绩与排行' }),
      h('div', { class: 'dim', text: '战绩只保存在这台手机的浏览器里。换手机时用“导出/导入”搬运。' }),
      h('div', { class: 'card' }, rows.length ? rows.map(([n, a]) => h('div', { class: 'seat' }, h('span', { text: n }), h('span', { text: a.pts + '分 · ' + a.wins + '/' + a.games + '胜' }))) : h('div', { class: 'dim', text: '还没有对局记录。' })),
      h('div', { class: 'card' }, h('h3', { text: '最近对局' }),
        hist.slice(-15).reverse().map(m => h('div', { class: 'seat' }, h('span', { text: (NMC.games[m.game] || { name: m.game }).name }), h('span', { class: 'dim', text: new Date(m.t).toLocaleString() + ' ' + m.label })))),
      h('div', { class: 'card' },
        h('div', { class: 'row' },
          h('button', { text: '导出存档码', onclick: async () => { const code = btoa(unescape(encodeURIComponent(JSON.stringify(hist)))); try { await navigator.clipboard.writeText(code); toast('已复制到剪贴板'); } catch (e) { ta.value = code; toast('请手动复制输入框里的内容'); } } }),
          h('button', { text: '导入', onclick: () => { try { const add = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim())))); if (!Array.isArray(add)) throw 0; const cur = LS.get('nmc_history', []); const ids = new Set(cur.map(x => x.id)); add.forEach(x => { if (x && x.id && !ids.has(x.id) && Array.isArray(x.names)) cur.push(x); }); LS.set('nmc_history', cur.slice(-500)); toast('导入完成'); historyPage(); } catch (e) { toast('存档码无效'); } } })),
        ta),
      h('button', { text: '返回', onclick: home }));
  }

  // ---------- 通用对局画面 ----------
  // p: {view, board, log, phase:{label,kind,endEarly,phaseId,earlyCount,activeCount,earlyMine}, deadline, mySeat, onAct, onEarly, extra, title}
  function gameScreen(p) {
    const ui = S.ui;
    const v = p.view || { options: [], info: [] };
    const optKey = p.phase.phaseId + '|' + (v.options || []).map(o => o.id).join(',');
    if (ui.phaseId !== p.phase.phaseId) { ui.phaseId = p.phase.phaseId; ui.privOpen = false; }
    if (ui.optKey !== optKey) { ui.optKey = optKey; ui.sel = []; }
    const hintNew = v.hint && ui.lastHint !== v.hint; ui.lastHint = v.hint;
    const logTotal = p.logTotal || p.log.length;
    const fresh = logTotal > (ui.logSeen || 0) ? Math.min(p.log.length, logTotal - (ui.logSeen || 0)) : 0;
    ui.logSeen = logTotal;
    const timerEl = h('span', { class: 'timer', id: 'timer' });
    S.deadline = p.deadline;
    const pub = p.phase.kind === 'public';

    const privBody = h('div', null, (v.info || []).map(x => h('div', null, rt(x))), !pub && v.hint ? h('div', { class: 'hint', style: 'margin-top:6px' }, rt(v.hint, hintNew)) : null);
    privBody.style.display = ui.privOpen ? '' : 'none';
    const privBtn = h('button', { text: ui.privOpen ? '隐藏我的身份与提示' : '查看我的身份与提示（10秒后自动隐藏）' });
    privBtn.onclick = () => {
      ui.privOpen = !ui.privOpen; privBody.style.display = ui.privOpen ? '' : 'none';
      privBtn.textContent = ui.privOpen ? '隐藏我的身份与提示' : '查看我的身份与提示（10秒后自动隐藏）';
      clearTimeout(ui.privTimer);
      if (ui.privOpen) ui.privTimer = setTimeout(() => { ui.privOpen = false; privBody.style.display = 'none'; privBtn.textContent = '查看我的身份与提示（10秒后自动隐藏）'; }, 10000);
    };

    const need = v.pick || 1;
    const optBtns = (v.options || []).map(o => {
      const chosen = v.locked ? (v.selected || []).includes(o.id) : ui.sel.includes(o.id);
      const b = h('button', { class: 'wide' + (chosen ? ' sel' : ''), disabled: o.disabled || v.locked || !v.canAct }, rt(o.label));
      b.onclick = () => {
        if (need === 1) ui.sel = [o.id];
        else ui.sel = ui.sel.includes(o.id) ? ui.sel.filter(x => x !== o.id) : ui.sel.concat([o.id]).slice(-need);
        p.rerender();
      };
      return b;
    });
    const confirm = v.canAct && !v.locked && (v.options || []).length
      ? h('button', { class: 'pri', style: 'width:100%;margin-top:8px', text: '确认', disabled: ui.sel.length !== need, onclick: () => p.onAct(ui.sel.slice()) })
      : null;

    show(
      h('div', { class: 'bar' }, h('b', { text: p.phase.label }), timerEl),
      p.log.length ? h('div', { class: 'news' + (fresh ? ' new' : '') }, rt(p.log[p.log.length - 1])) : null,
      p.extraTop || null,
      h('div', { class: 'card' }, p.board.map(b => h('div', { class: 'seat' },
        h('span', { class: b.alive ? '' : 'dead', text: b.name + (b.seat === p.mySeat ? '（你）' : '') }),
        h('span', { class: 'dim', text: b.tags.join(' ') })))),
      p.mySeat !== null && p.mySeat !== undefined && !pub ? h('div', { class: 'card' }, privBtn, h('div', { class: 'priv', style: 'margin-top:8px' }, privBody)) : null,
      pub && p.mySeat !== null && p.mySeat !== undefined ? h('div', { class: 'card' }, p.hideInfo ? null : h('div', { class: 'priv' }, (v.info || []).map(x => h('div', null, rt(x)))), v.hint ? h('div', { class: 'hint', style: 'margin-top:6px' }, rt(v.hint, hintNew)) : null) : null,
      (optBtns.length || confirm) ? h('div', { class: 'card' },
        !pub ? h('div', { class: 'dim', text: v.locked ? '已确认，等待本阶段结束。' : (v.canAct ? '请选择并确认（确认后不能更改）' : '本阶段你无需操作') }) : null,
        optBtns, confirm) : null,
      p.phase.endEarly === 'consensus' && p.onEarly ? h('div', { class: 'card' },
        h('button', { class: 'wide', text: (p.phase.earlyMine ? '已同意提前结束' : '提前结束讨论') + '（' + p.phase.earlyCount + '/' + p.phase.activeCount + '）', disabled: p.phase.earlyMine, onclick: p.onEarly })) : null,
      p.extra || null,
      h('div', { class: 'card' }, h('h3', { text: '公开记录' }), h('div', { class: 'log' }, p.log.slice().reverse().map((x, i) => h('div', { class: i < fresh ? 'new' : null, style: i < fresh ? '--d:' + (fresh - 1 - i) : null }, rt(x))))),
    );
    tickTimer();
  }
  function tickTimer() {
    const el = document.getElementById('timer');
    if (!el) return;
    if (!S.deadline || S.deadline === Infinity) { el.textContent = ''; return; }
    const sec = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000));
    el.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  setInterval(tickTimer, 250);

  function resultScreen(gameId, names, result, buttons) {
    show(h('h1', { class: 'fx-glow fx-pop' }, rt(result.winnerLabel)), h('div', { class: 'dim' }, rt(result.reason)),
      h('div', { class: 'card' }, names.map((n, i) => h('div', { class: 'seat' },
        h('span', { class: result.winners.includes(i) ? 'win' : 'lose', text: (i + 1) + '号 ' + n }),
        h('span', { text: '+' + (result.score[i] || 0) + '分' })))),
      h('div', { class: 'card' }, result.lines.map(x => h('div', null, rt(x)))),
      h('div', { class: 'row' }, buttons));
  }

  // ---------- 一台手机传着玩 ----------
  function localSetup(gameId, count) {
    const g = NMC.games[gameId];
    const saved = LS.get('nmc_localnames', []);
    const n = Math.min(g.max, Math.max(g.min, count || LS.get('nmc_localn_' + gameId, g.min)));
    const ins = Array.from({ length: n }, (_, i) => h('input', { placeholder: (i + 1) + '号的昵称', value: saved[i] || '', maxlength: 10 }));
    const keep = () => { const cur = LS.get('nmc_localnames', []); ins.forEach((x, i) => { cur[i] = x.value.trim().slice(0, 10); }); LS.set('nmc_localnames', cur); };
    show(h('h1', { text: g.name + ' · 传手机模式' }),
      h('div', { class: 'card dim', text: '所有人轮流拿这台手机。需要保密的阶段每人都会拿到手机、做同样的操作、拿同样长的时间，别人就无法从动静判断你的身份。轮到别人时请闭眼，不要看屏幕。' }),
      g.min < g.max ? h('div', { class: 'card' }, h('h3', { text: '人数' }), h('div', { class: 'row' },
        Array.from({ length: g.max - g.min + 1 }, (_, i) => g.min + i).map(k => h('button', { class: k === n ? 'sel' : null, text: k + '人', onclick: () => { keep(); LS.set('nmc_localn_' + gameId, k); localSetup(gameId, k); } })))) : null,
      h('div', { class: 'card' }, ins),
      h('div', { class: 'row' }, h('button', { class: 'pri', text: '开始', onclick: () => {
        const names = ins.map((x, i) => x.value.trim().slice(0, 10) || ('玩家' + (i + 1)));
        keep(); localBegin(gameId, names);
      } }), h('button', { text: '返回', onclick: home })));
  }
  let L = null, localLoop = null;
  function localBegin(gameId, names) {
    const g = NMC.games[gameId];
    L = { g, names, st: g.setup(names, { usedWords: LS.get('nmc_used', []) }), seatIdx: 0, stage: 'handoff', turnStart: 0, phaseId: -1, matchId: rid(10) };
    S.mode = 'local'; keepAwake();
    clearInterval(localLoop); localLoop = setInterval(localTick, 300);
    localRender();
  }
  function localEnterPhaseIfNew() {
    const st = L.st;
    if (L.phaseId !== st.phaseId) {
      L.phaseId = st.phaseId; L.seatIdx = 0; L.stage = 'handoff';
      L.lap = st.phase.lapSeats ? st.phase.lapSeats.slice() : [...Array(st.n).keys()];
      L.hold = L.lap.length > 1 ? PASS_MIN_SEC : 0; // 只有多人轮流保密时才强制等时
      L.deadline = st.phase.kind === 'public' && st.phase.seconds ? Date.now() + st.phase.seconds * 1000 : Infinity;
    }
  }
  function localTick() {
    if (S.mode !== 'local' || !L || L.st.over) return;
    if (L.st.phase.kind === 'public' && Date.now() >= L.deadline) { L.g.endPhase(L.st); localRender(); return; }
    if (L.stage === 'turn') {
      const b = document.getElementById('passbtn');
      if (b) { const left = L.hold - Math.floor((Date.now() - L.turnStart) / 1000); b.disabled = left > 0; b.textContent = left > 0 ? left + '秒后可交给下一位' : (L.seatIdx + 1 < L.lap.length ? '完成，交给下一位' : '完成'); }
    }
  }
  function localRender() {
    const st = L.st, g = L.g;
    if (st.over) {
      clearInterval(localLoop);
      recordMatch(g.id, L.names, st.result, L.matchId);
      return resultScreen(g.id, L.names, st.result, [
        h('button', { class: 'pri', text: '再来一局', onclick: () => localBegin(g.id, L.names) }),
        h('button', { text: '返回首页', onclick: () => { S.mode = null; home(); } })]);
    }
    if (L.stage === 'after') {
      // 刚才的操作直接推进了流程（如出牌、叫价）：先让本人看完结果，再交出手机
      const s0 = L.afterSeat, v0 = g.view(st, s0);
      return show(h('div', { class: 'bar' }, h('b', { text: (s0 + 1) + '号 ' + L.names[s0] + ' · 操作完成' })),
        st.log.length ? h('div', { class: 'news new' }, rt(st.log[st.log.length - 1])) : null,
        h('div', { class: 'card' }, h('div', { class: 'priv' }, (v0.info || []).map(x => h('div', null, rt(x))))),
        h('button', { class: 'pri', style: 'width:100%', text: '看完了，下一步', onclick: () => { L.stage = 'handoff'; localRender(); } }));
    }
    localEnterPhaseIfNew();
    const ph = st.phase;
    const common = { board: g.board(st), log: st.log, phase: { label: ph.label, kind: ph.kind, endEarly: null, phaseId: st.phaseId + '-' + L.seatIdx } };
    if (ph.kind === 'public') {
      const sp = ph.speaker;
      return gameScreen(Object.assign(common, {
        view: sp !== undefined ? g.view(st, sp) : { options: [], info: [], hint: '' }, mySeat: sp !== undefined ? sp : null, deadline: L.deadline, hideInfo: true,
        onAct: ids => { const e = NMC.doAct(g, st, sp, ids); if (e) toast(e); localRender(); }, rerender: localRender,
        extra: ph.endEarly === 'consensus' ? h('div', { class: 'card' }, h('div', { class: 'dim', text: '讨论时间到会自动进入下一阶段。' }), h('button', { class: 'wide', text: '大家都同意，结束讨论', onclick: () => { g.endPhase(st); localRender(); } })) : null,
        extraTop: sp === undefined ? h('div', { class: 'card', text: ph.label + '：大家面对面讨论。' }) : null,
      }));
    }
    const s = L.lap[L.seatIdx];
    if (L.stage === 'handoff') {
      return show(h('div', { style: 'text-align:center;padding-top:60px' },
        h('div', { class: 'dim', text: ph.label }),
        h('div', { class: 'big', style: 'margin:20px 0', text: (s + 1) + '号' }),
        h('div', { style: 'font-size:20px', text: '请把手机交给 ' + L.names[s] }),
        h('div', { class: 'dim', style: 'margin:12px 0 30px', text: '其他人请闭眼或转开视线。' }),
        h('button', { class: 'pri', text: '我是 ' + (s + 1) + '号 ' + L.names[s] + '，开始', onclick: () => { L.stage = 'turn'; L.turnStart = Date.now(); localRender(); } })));
    }
    const vs = g.view(st, s);
    const soloTurn = L.lap.length === 1 && vs.canAct && !vs.locked; // 单人回合：做完操作就自动往下走，不显示“完成”以免误触跳过
    gameScreen(Object.assign(common, {
      view: vs, mySeat: s, deadline: Infinity,
      onAct: ids => {
        const pid = st.phaseId;
        const e = NMC.doAct(g, st, s, ids); if (e) toast(e);
        if (!e && st.phaseId !== pid && !st.over) { L.stage = 'after'; L.afterSeat = s; }
        localRender();
      }, rerender: localRender,
      extra: soloTurn ? null : h('button', { id: 'passbtn', class: 'pri', style: 'width:100%', disabled: true, text: '…', onclick: () => {
        if (Date.now() - L.turnStart < L.hold * 1000) return;
        S.ui.privOpen = false;
        L.seatIdx++; L.stage = 'handoff';
        if (L.seatIdx >= L.lap.length && st.phaseId === L.phaseId) g.endPhase(st);
        localRender();
      } }),
    }));
    localTick();
  }

  // ---------- 房主 ----------
  let H = null;
  function hostCreate(gameId) {
    const g = NMC.games[gameId];
    H = { g, code: rid(4), seats: [{ name: myName(), token: myToken, conn: null }], st: null, conns: new Map(), deadline: Infinity, phaseId: -1, ver: 0, sentVer: -1, matchId: null };
    S.mode = 'host';
    hostOpenPeer();
  }
  function hostResume(saved) {
    const g = NMC.games[saved.gameId];
    H = { g, code: saved.code, seats: saved.seats.map(x => ({ name: x.name, token: x.token, conn: null })), st: saved.st, conns: new Map(), deadline: Infinity, phaseId: -1, ver: 1, sentVer: -1, matchId: saved.matchId };
    S.mode = 'host';
    hostOpenPeer();
  }
  function hostOpenPeer() {
    show(h('h1', { text: '正在创建房间…' }), h('div', { class: 'dim', text: '需要联网。' }));
    if (typeof Peer === 'undefined') { toast('联机组件加载失败，请检查网络'); return home(); }
    const peer = new Peer(PEER_PREFIX + H.code.toLowerCase(), { debug: 0 });
    H.peer = peer;
    peer.on('open', () => { keepAwake(); hostSave(); H.st ? hostBroadcast(true) : hostLobby(); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && !H.st) { peer.destroy(); H.code = rid(4); hostOpenPeer(); return; }
      if (e.type === 'peer-unavailable') return;
      toast('联机出错：' + e.type);
    });
    peer.on('disconnected', () => { setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (x) { /* 忽略 */ } }, 2000); });
    peer.on('connection', conn => {
      conn.on('data', d => hostOnData(conn, d));
      conn.on('close', () => { H.seats.forEach(x => { if (x.conn === conn) x.conn = null; }); H.ver++; hostRefresh(); });
    });
    clearInterval(H.loop); H.loop = setInterval(hostTick, 300);
  }
  function hostSave() {
    if (!H) return;
    LS.set('nmc_hostroom', { code: H.code, gameId: H.g.id, seats: H.seats.map(x => ({ name: x.name, token: x.token })), st: H.st && !H.st.over ? H.st : null, matchId: H.matchId, savedAt: Date.now() });
  }
  function hostOnData(conn, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      const name = String(d.name || '').slice(0, 10) || '玩家';
      const token = String(d.token || '').slice(0, 40);
      let s = H.seats.findIndex(x => x.token === token);
      if (s < 0) {
        if (H.st || H.seats.length >= H.g.max) { conn.send({ t: 'full', msg: H.st ? '对局已开始，无法加入' : '房间已满' }); return; }
        H.seats.push({ name, token, conn }); s = H.seats.length - 1;
      } else { if (H.seats[s].conn && H.seats[s].conn !== conn) try { H.seats[s].conn.close(); } catch (e) { /* 旧连接 */ } H.seats[s].conn = conn; if (!H.st) H.seats[s].name = name; }
      H.ver++; hostSave(); hostRefresh(true);
      return;
    }
    if (d.t === 'act') {
      const s = H.seats.findIndex(x => x.conn === conn);
      if (s < 0 || !H.st) return;
      hostDoAct(s, d.ids);
      return;
    }
    if (d.t === 'leave') {
      const s = H.seats.findIndex(x => x.conn === conn);
      if (s > 0 && !H.st) { H.seats.splice(s, 1); H.ver++; hostRefresh(true); }
    }
  }
  function hostDoAct(s, ids) {
    const err = NMC.doAct(H.g, H.st, s, Array.isArray(ids) ? ids.map(String) : [String(ids)]);
    if (err) { if (s === 0) toast(err); else { const c = H.seats[s].conn; if (c) c.send({ t: 'err', msg: err }); } }
    H.ver++;
    if (!H.st.over && NMC.shouldEnd(H.g, H.st)) H.g.endPhase(H.st);
    hostRefresh();
  }
  function hostTick() {
    if (!H || !H.st || H.st.over) return;
    if (H.phaseId !== H.st.phaseId) { H.phaseId = H.st.phaseId; H.deadline = H.st.phase.seconds ? Date.now() + H.st.phase.seconds * 1000 : Infinity; H.ver++; }
    if (Date.now() >= H.deadline || NMC.shouldEnd(H.g, H.st)) { H.g.endPhase(H.st); H.ver++; }
    if (H.ver !== H.sentVer) hostRefresh();
  }
  function hostRefresh(lobbyChanged) {
    if (!H) return;
    if (!H.st) { hostLobby(); return; }
    if (H.phaseId !== H.st.phaseId) { H.phaseId = H.st.phaseId; H.deadline = H.st.phase.seconds ? Date.now() + H.st.phase.seconds * 1000 : Infinity; }
    hostBroadcast(lobbyChanged);
  }
  function packFor(s) {
    const st = H.st, ph = st.phase, act = H.g.activeSeats(st);
    return {
      t: 'view', you: s, gameId: H.g.id, names: H.seats.map(x => x.name), over: st.over, result: st.result, matchId: H.matchId,
      view: H.g.view(st, s), board: H.g.board(st), log: st.log.slice(-60), logTotal: st.log.length,
      phase: { label: ph.label, kind: ph.kind, endEarly: ph.endEarly, phaseId: st.phaseId, earlyCount: act.filter(x => ph.early[x]).length, activeCount: act.length, earlyMine: !!ph.early[s], canEarly: act.includes(s) },
      remain: H.deadline === Infinity ? null : Math.max(0, H.deadline - Date.now()),
    };
  }
  function hostBroadcast() {
    H.sentVer = H.ver;
    if (H.st.over) recordMatch(H.g.id, H.seats.map(x => x.name), H.st.result, H.matchId);
    hostSave();
    H.seats.forEach((x, s) => { if (s > 0 && x.conn && x.conn.open) try { x.conn.send(packFor(s)); } catch (e) { /* 发送失败等重连 */ } });
    renderPack(packFor(0), true);
  }
  function hostLobby() {
    const g = H.g;
    H.seats.forEach((x, s) => { if (s > 0 && x.conn && x.conn.open) x.conn.send({ t: 'lobby', you: s, code: H.code, gameId: g.id, names: H.seats.map(y => y.name) }); });
    const link = location.origin + location.pathname + '?room=' + H.code;
    const ready = H.seats.length >= g.min && H.seats.length <= g.max;
    show(h('h1', { text: g.name }),
      h('div', { class: 'card', style: 'text-align:center' }, h('div', { class: 'dim', text: '房间码' }), h('div', { class: 'big', text: H.code }),
        h('div', { class: 'dim', style: 'word-break:break-all;margin:8px 0', text: link }),
        h('div', { class: 'row', style: 'justify-content:center' },
          h('button', { text: '复制链接', onclick: async () => { try { await navigator.clipboard.writeText(link); toast('已复制'); } catch (e) { toast('复制失败，请手动复制'); } } }),
          navigator.share ? h('button', { text: '分享', onclick: () => navigator.share({ title: '来玩' + g.name, url: link }).catch(() => {}) }) : null)),
      h('div', { class: 'card' }, h('h3', { text: '座位（' + H.seats.length + '/' + g.max + '）' }),
        H.seats.map((x, s) => h('div', { class: 'seat' }, h('span', { text: (s + 1) + '号 ' + x.name + (s === 0 ? '（房主）' : '') }), h('span', { class: 'dim', text: s === 0 || (x.conn && x.conn.open) ? '在线' : '离线' })))),
      h('div', { class: 'card dim', text: '开房的这台手机负责发牌和结算，对局中请不要锁屏或切到别的应用。大家最好连同一个Wi-Fi。' }),
      h('div', { class: 'row' },
        h('button', { class: 'pri', text: ready ? '开始游戏' : '等待玩家加入（需' + g.min + '人）', disabled: !ready, onclick: hostStartGame }),
        h('button', { text: '规则', onclick: () => { rulesPage(g.id); setTimeout(() => { const b = $app.querySelector('button:last-child'); if (b) b.onclick = hostLobby; }, 0); } }),
        h('button', { text: '解散房间', onclick: hostClose })));
  }
  function hostStartGame() {
    const names = H.seats.map(x => x.name);
    H.st = H.g.setup(names, { usedWords: LS.get('nmc_used', []) });
    H.matchId = rid(10); H.phaseId = -1; H.ver++;
    keepAwake(); hostRefresh();
  }
  function hostClose() {
    H.seats.forEach(x => { if (x.conn) try { x.conn.send({ t: 'full', msg: '房主已解散房间' }); } catch (e) { /* 忽略 */ } });
    clearInterval(H.loop); try { H.peer.destroy(); } catch (e) { /* 忽略 */ }
    LS.set('nmc_hostroom', null); H = null; S.mode = null; home();
  }

  // ---------- 加入者 ----------
  let C = null;
  function clientJoin(code) {
    if (typeof Peer === 'undefined') return toast('联机组件加载失败，请检查网络');
    if (C && C.peer) try { C.peer.destroy(); } catch (e) { /* 忽略 */ }
    C = { code, peer: new Peer({ debug: 0 }), conn: null, last: null, alive: true };
    LS.set('nmc_lastroom', { code, t: Date.now() });
    S.mode = 'client';
    show(h('h1', { text: '正在加入 ' + code + '…' }), h('button', { text: '取消', onclick: clientLeave }));
    C.peer.on('open', () => clientConnect());
    C.peer.on('error', e => { if (e.type === 'peer-unavailable') { show(h('h1', { text: '找不到房间 ' + code }), h('div', { class: 'dim', text: '请确认房间码，或让房主保持网页打开。' }), h('div', { class: 'row' }, h('button', { class: 'pri', text: '重试', onclick: () => clientJoin(code) }), h('button', { text: '返回', onclick: clientLeave }))); } else toast('联机出错：' + e.type); });
  }
  function clientConnect() {
    if (!C || !C.alive) return;
    const conn = C.peer.connect(PEER_PREFIX + C.code.toLowerCase(), { reliable: true });
    C.conn = conn;
    conn.on('open', () => { conn.send({ t: 'hello', token: myToken, name: myName() }); keepAwake(); });
    conn.on('data', d => clientOnData(d));
    conn.on('close', () => {
      if (!C || !C.alive || C.conn !== conn) return;
      toast('与房主断开，正在重连…');
      setTimeout(clientConnect, 3000);
    });
  }
  function clientOnData(d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'full') { C.alive = false; show(h('h1', { text: d.msg }), h('button', { text: '返回首页', onclick: clientLeave })); return; }
    if (d.t === 'err') { toast(d.msg); return; }
    if (d.t === 'lobby') {
      const g = NMC.games[d.gameId];
      show(h('h1', { text: g.name }), h('div', { class: 'card' }, h('div', { text: '已加入房间 ' + d.code + '，你是 ' + (d.you + 1) + '号。等待房主开始。' })),
        h('div', { class: 'card' }, d.names.map((n, i) => h('div', { class: 'seat' }, h('span', { text: (i + 1) + '号 ' + n + (i === d.you ? '（你）' : '') })))),
        h('div', { class: 'card' }, RULES[g.id].map(r => h('p', { class: 'dim', text: r }))),
        h('button', { text: '离开房间', onclick: () => { try { C.conn.send({ t: 'leave' }); } catch (e) { /* 忽略 */ } clientLeave(); } }));
      return;
    }
    if (d.t === 'view') { C.last = d; renderPack(d, false); }
  }
  function clientLeave() { LS.set('nmc_lastroom', null); if (C) { C.alive = false; try { C.peer.destroy(); } catch (e) { /* 忽略 */ } } C = null; S.mode = null; home(); }

  // 房主和加入者共用：根据数据包渲染
  function renderPack(d, isHost) {
    const send = isHost ? (ids => hostDoAct(0, ids)) : (ids => C.conn && C.conn.send({ t: 'act', ids }));
    if (d.over) {
      if (!isHost) recordMatch(d.gameId, d.names, d.result, d.matchId);
      return resultScreen(d.gameId, d.names, d.result, isHost
        ? [h('button', { class: 'pri', text: '再来一局', onclick: hostStartGame }), h('button', { text: '解散房间', onclick: hostClose })]
        : [h('div', { class: 'dim', text: '等待房主开始下一局…' }), h('button', { text: '离开', onclick: clientLeave })]);
    }
    const rer = () => renderPack(isHost ? packFor(0) : C.last, isHost);
    gameScreen({
      view: d.view, board: d.board, log: d.log, logTotal: d.logTotal, phase: d.phase, mySeat: d.you,
      deadline: d.remain === null ? Infinity : Date.now() + d.remain,
      onAct: send, rerender: rer,
      onEarly: d.phase.canEarly ? () => send(['__early']) : null,
    });
  }

  window.addEventListener('beforeunload', e => { if (S.mode === 'host' || S.mode === 'local') { e.preventDefault(); e.returnValue = ''; } });
  home();
})();
