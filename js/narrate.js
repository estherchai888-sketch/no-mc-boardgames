// 主持人台词：把对局记录（给眼睛看的，满是符号和数字）改写成说得出口的话（给耳朵听的）。
// 只改朗读，不改屏幕上的记录。纯文字处理，node 里可单独测试（test/voice.js）。
// 同一条记录在每台手机上必须念得一样，所以“换说法”按记录序号挑，不用随机数。
(function (root) {
  const NMC = root.NMC;

  // ---------- 数字 ----------
  const D = '零一二三四五六七八九';
  function cnInt(n) {
    n = Math.abs(n);
    if (n < 10) return D[n];
    if (n < 20) return '十' + (n % 10 ? D[n % 10] : '');
    if (n < 100) return D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : '');
    if (n < 1000) { const r = n % 100; return D[Math.floor(n / 100)] + '百' + (r ? (r < 10 ? '零' + D[r] : r < 20 ? '一' + cnInt(r) : cnInt(r)) : ''); }
    if (n < 10000) { const r = n % 1000; return D[Math.floor(n / 1000)] + '千' + (r ? (r < 100 ? '零' : '') + (r > 9 && r < 20 ? '一' : '') + cnInt(r) : ''); }
    return String(n).split('').map(c => D[c]).join('');
  }
  const MEASURE = '个|张|人|票|颗|分|步|架|头|枚|位|把|块|点|条|次|排|轮|局|墩|金|粮|水|血|名|格|天|种|队';
  function numbers(t, rooms) {
    if (rooms) t = t.replace(/(^|[^\dB])(\d{3})(?!\d)/g, (_, a, b) => a + b.split('').map(c => D[c]).join('')).replace(/B(\d)(?!\d)/g, (_, a) => '地下' + D[a] + '楼');
    return t
      .replace(/(\d)\.(\d+)/g, (_, a, b) => D[a] + '点' + b.split('').map(c => D[c]).join(''))
      .replace(/B(\d{3})/g, (_, a) => 'B' + a.split('').map(c => D[c]).join(''))
      .replace(/(\d+)F/g, (_, a) => cnInt(+a) + '楼')
      .replace(/(\d+(?:-\d+){2,})/g, a => a.split('-').map(x => cnInt(+x)).join('、'))
      .replace(/(\d+) ?- ?(\d+)/g, '$1到$2')
      .replace(new RegExp('第(\\d+)', 'g'), (_, a) => '第' + cnInt(+a))
      .replace(/[-−](\d+)/g, (_, a) => '负' + cnInt(+a)).replace(/\+ ?(\d+)/g, '加$1')
      .replace(new RegExp('(\\d+) ?(?=' + MEASURE + ')', 'g'), (_, a) => (+a === 2 ? '两' : cnInt(+a)))
      .replace(/\d+/g, a => cnInt(+a));
  }

  // ---------- 座位 ----------
  // 先把“3号（小明）”换成一个占位字，后面的句式就不会被昵称里的字带偏
  const P0 = 0xE000, P = '[\\uE000-\\uE0FF]';
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function seatsIn(t, names, plain) {
    names = (names || []).map(strip); // 昵称里的表情也去掉，才对得上
    names.forEach((n, s) => {
      const c = String.fromCharCode(P0 + s), k = (s + 1) + '号';
      [k + '（' + n + '）', n + '(' + k + ')', k + n].forEach(x => { t = t.replace(new RegExp('(^|\\D)' + esc(x), 'g'), (_, a) => a + c); });
    });
    // 森林之战会换号码，“小北(4号)”里的号码不是座位顺序；只念号码时把前面的昵称去掉
    if (plain) names.forEach(n => { if (n) t = t.replace(new RegExp(esc(n) + '\\((\\d+)号\\)', 'g'), (_, a) => String.fromCharCode(P0 + +a - 1)); });
    // “小北、东东 胜”这种只写昵称的赢家，也认成座位
    const w = /^(对局结束：)?(\S+) 胜/.exec(t);
    if (w) { const a = w[2].split('、').map(x => { const s = names.indexOf(x); return !x || s < 0 || /^\d+号$/.test(x) ? x : String.fromCharCode(P0 + s); }); t = t.replace(w[2], () => a.join('、')); }
    return t.replace(/(\d+)号(?!牌|楼|房)/g, (m, a) => (+a >= 1 && +a <= 200 ? String.fromCharCode(P0 + +a - 1) : m));
  }
  // 纯中文、不太长的昵称跟着座位号一起念；字母、符号昵称只念座位号
  function seatsOut(t, names, withName) {
    return t.replace(new RegExp(P, 'g'), c => {
      const s = c.charCodeAt(0) - P0, n = names && strip(names[s]);
      return cnInt(s + 1) + '号' + (withName && n && /^\p{Script=Han}{1,4}$/u.test(n) ? n : '');
    });
  }
  const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join('，') + '，和' + a[a.length - 1]);

  function strip(t) {
    return String(t || '').replace(/🎲 ?骰子/g, '骰子').replace(/🎲/g, '掷出').replace(/👻暗影/g, '成为暗影').replace(/(\d)⚡/g, '$1点能量').replace(/\{[a-z]+:/g, '').replace(/[{}【】]/g, '')
      .replace(/[①-⑳]/g, '').replace(/\p{Extended_Pictographic}|\uFE0F|\u200D|[♀♂]/gu, '').replace(/　/g, ' ').replace(/ +/g, ' ').trim();
  }

  // ---------- 句式 ----------
  // 每条：[正则, 改写]。改写返回字符串，数组（按序号轮换说法），或 null（不念，屏幕上看就行）。x.p 表示念昵称。
  const R = (src, f) => [new RegExp(src.replace(/@/g, '(' + P + ')')), f];
  const people = s => list(s.split(/[、，]/).map(x => x.trim()));
  function best(t, re) { // “1号+7，2号-3……”里找最高分
    const a = []; let m; const g = new RegExp(re.replace(/@/g, '(' + P + ')'), 'g');
    while ((m = g.exec(t))) a.push([m[1], +m[2].replace('−', '-')]);
    if (!a.length) return null;
    const top = Math.max(...a.map(x => x[1]));
    return { who: list(a.filter(x => x[1] === top).map(x => x[0])), top, tie: a.filter(x => x[1] === top).length > 1 };
  }
  function votes(t) {
    const c = {}; let none = 0, m; const g = new RegExp('(' + P + ')→(' + P + '|弃)', 'g');
    while ((m = g.exec(t))) { if (m[2] === '弃') none++; else c[m[2]] = (c[m[2]] || 0) + 1; }
    const a = Object.keys(c).sort((x, y) => c[y] - c[x] || (x < y ? -1 : 1));
    if (!a.length) return '投票结果出来了，所有人都弃票了。';
    const top = a.slice(0, 3).map(k => k + c[k] + '票');
    return '投票结果出来了。' + top.join('，') + (none ? '，还有' + none + '个人弃票' : '') + '。';
  }
  const roles = s => s.split('、').map(x => { const m = /^(.*?)×(\d+)$/.exec(x); return m ? m[2] + '个' + m[1] : '1个' + x; }).join('、');
  const reason = s => (s ? s.replace(/数子.*?([黑白])胜.*$/, '数子完成，$1棋胜出').replace(/(\d+) ?比 ?(\d+)(?=）?$)/, '$1，比$2').replace(/（屠边）/, '').replace(/^[（\s。]+|[）\s。]+$/g, '').replace(/（/g, '，') : '');
  function win(who, why) {
    who = who.trim(); why = reason(why);
    const w = why ? why + '。' : '';
    return new RegExp('^' + P).test(who) || /、/.test(who)
      ? ['游戏结束！' + w + '恭喜' + people(who) + '，赢得了这一局！', '游戏结束。' + w + '这一局的赢家是，' + people(who) + '，恭喜！']
      : ['游戏结束！' + w + '恭喜' + who + '，拿下这一局！', '游戏结束。' + w + '这一局，' + who + '获胜！'];
  }
  const CHAR = '卫兵|神父|男爵|侍女|王子|国王|伯爵夫人|公主';
  const RULES = [
    // 天亮、出局、投票
    R('^天亮了。昨夜出局：(.+)$', m => ['天亮了。昨天晚上，' + people(m[1]) + '，出局了。', '天亮了，昨晚不太平静。' + people(m[1]) + '，很遗憾，你出局了。'.replace('你', /[、，]/.test(m[1]) ? '你们' : '你')]),
    R('^天亮了。昨夜是平安夜$', () => ['天亮了。昨晚是个平安夜，没有人出局。', '天亮了。好消息，昨晚大家都平安。']),
    R('^—— 第\\d+天天亮 ——$|^—— 天亮了 ——$', () => '天亮了。'),
    R('^昨夜是平安夜。?$', () => ['昨晚是个平安夜，没有人受伤。', '好消息，昨晚大家都平安。']),
    R('^投票：', m => votes(m.input)),
    R('^@ 被投票放逐出局', m => ['很遗憾，' + m[1] + '，你被大家投出局了。', m[1] + '得票最高，请离场。']),
    R('^平票或(?:没人投票|全员弃票)', () => ['票数没有拉开，这一轮没有人出局。', '没有投出结果，这一轮大家都留下。']),
    R('^@ 失去一命，翻开(.+?)，两张牌都已翻开，出局', m => m[1] + '失去一条命，翻开的身份是，' + m[2] + '。两张牌都翻开了，' + m[1] + '出局。'),
    R('^@ 失去一命，翻开(.+?)，备用身份接替', m => m[1] + '失去一条命，翻开的身份是，' + m[2] + '。接下来，换上备用身份。'),
    R('^@ 是猎人，开枪带走了 @', m => '等一下，' + m[1] + '是猎人！' + m[1] + '开枪，带走了' + m[2] + '。'),
    R('^@ 没有开枪', m => m[1] + '选择不开枪。'),
    R('^@ 出局，他是(平民|卧底)', m => m[1] + '出局。身份揭晓，是' + m[2] + '！' + (m[2] === '卧底' ? '卧底还有一次猜词的机会。' : '')),
    // 开局
    R('^(\\d+)人局：使用「(.+?)」规则', m => '欢迎大家。这一局' + m[1] + '个人，玩的是' + m[2] + '。'),
    R('^(\\d+)人局：(狼人.*?)。(.*)$', m => '欢迎大家。这一局一共' + m[1] + '个人，场上有' + roles(m[2]) + '。' + (/屠边/.test(m[3]) ? '村民全部出局，或者神职全部出局，狼人就赢了。' : '狼人数量追平好人，狼人就赢了。')),
    R('^对局开始。8张牌：', () => '欢迎大家。一共八张身份牌，每人两张，还有两张埋起来，谁也不知道是什么。'),
    R('^对局开始。牌：狼人', () => '欢迎大家。一共六张身份牌，每人一张，剩下三张放在中间。'),
    R('^身份已发好。(.*)$', m => '身份都发好了。' + m[1]),
    R('^手机可以放下了。@ 先开始', m => '好，手机可以放下了。由' + m[1] + '先开始。'),
    // 结束
    R('^对局结束：(.+?) ?胜[。　 （]*(.*)$', m => win(m[1], m[2])),
    R('^(?:对局结束：)?平局', () => '游戏结束，这一局打成了平手。'),
    R('^对局结束：(.+)$', m => '游戏结束，' + m[1]),
    R('^([^，。：]+?) ?胜(?:$|[　 （]+(.*)$)', m => win(m[1], m[2])),
    R('^揭晓：(.+)$', m => '揭晓答案。' + m[1].replace(/^([同异]词)：/, '是$1。').replace(/(词|地点|卧底|间谍)：/g, '$1是，').replace(/本局没有间谍/, '这一局，没有间谍！').replace(/；/g, '，')),
    R('^@ (?:掉线太久|超时)，没写提示', m => m[1] + '超时了，没有写提示。'),
    // 超时代打：连着好几条时只说一次（见 batch）
    R('^@ (?:行动超时|超时|掉线太久|太久没)', m => ({ once: 'idle', text: [m[1] + '有一会儿没动了，我先帮忙走一步。', m[1] + '超时了，这一步我来代劳。'] })),
    // 间谍
    R('^@ 问 @$', m => ['请' + m[1] + '，向' + m[2] + '提问。', m[1] + '，请问' + m[2] + '一个问题。']),
    R('^@ 提问了第(\\d+)问', () => null),
    R('^@ 亮明身份：我是间谍！猜地点是“(.+)”', m => m[1] + '亮明了身份，正是间谍！猜的地点是，' + m[2] + '。'),
    R('^两人指控了 @', m => '有两个人，同时指控了' + m[1] + '。翻开身份……'),
    R('^他就是间谍', () => '没错，就是间谍！不过，间谍还有一次猜地点的机会。'),
    // 默契、撞车
    R('^第(\\d+)题「(.+?)」最多人选：(.+?)（(\\d+)人）', m => '第' + m[1] + '题，' + m[2] + '。选得最多的是，' + list(m[3].split('、')) + '，有' + m[4] + '个人。'),
    R('^第(\\d+)轮：(.*得\\d.*)$', m => { const b = best(m[2], '@得(\\d+)'); return '第' + m[1] + '轮，' + b.who + '得分最高，拿到' + b.top + '分。'; }),
    // 竞价
    R('^第(\\d+)轮翻开 ([+-]\\d+)分(?:，加上上轮留下的，共 ([+-]?\\d+))?', m => '第' + m[1] + '轮，翻开的是' + m[2].replace('+', '') + '分。' + (m[3] ? '加上上一轮留下的，一共' + m[3].replace('+', '') + '分。' : '')),
    R('^亮牌：', () => ['大家亮牌！', '好，一起亮牌！']),
    R('^撞牌作废：(.+)$', m => '撞牌了！' + list(m[1].split('、')) + '，作废。'),
    R('^@ 用 (\\d+) (拿走|吃下) ([+-]?\\d+) 分', m => m[1] + '用' + m[2] + '，' + m[3] + (m[4].replace('+', '')) + '分。'),
    // 牛头
    R('^(.+?) 的 (\\d+) 太小，吃掉第(\\d+)排 (\\d+)头', m => m[1] + '的牌太小了，收走第' + m[3] + '排，吃下' + m[4] + '头牛。'),
    R('^(.+?) 的 (\\d+) 是第(\\d+)排第6张，吃掉 (\\d+) 头', m => '哎呀，' + m[1] + '正好是第' + m[3] + '排的第6张，吃下' + m[4] + '头牛！'),
    R('^第(\\d+)手结束：', m => '第' + m[1] + '手结束，大家看看自己吃了多少牛。'),
    // 骷髅船长、马戏团
    R('^叫墩：.*合计(\\d+)，本轮共(\\d+)墩', m => '都叫好了。一共叫了' + m[1] + '墩，这一轮有' + m[2] + '墩。'),
    R('^本墩：.*→ (\\S+) 赢', m => ['这一墩，' + m[1] + '拿下。', m[1] + '赢下这一墩。']),
    R('^第(\\d+)轮得分：', m => { const b = best(m.input.replace(/（叫\d+赢\d+）\s*/g, ''), '@ ?([+\\-−]?\\d+)'); return '第' + m[1] + '轮结束。' + (b ? '这一轮最高的是' + b.who + '，' + b.top + '分。' : ''); }),
    // 猜数字密码
    R('^@ 猜 @ 第(\\d+)张是 (.+?)，猜错', m => m[1] + '猜' + m[2] + '的第' + m[3] + '张，是' + m[4] + '。猜错了。'),
    R('^@ 猜 @ 第(\\d+)张是 (.+?)，猜中！', m => m[1] + '猜' + m[2] + '的第' + m[3] + '张，是' + m[4] + '。猜中了！'),
    // 虚张声势
    R('^@ (.{2,4}) → @（声称(.+)）', m => m[1] + '说自己有' + m[4] + '，要对' + m[3] + '发动' + m[2] + '。'),
    R('^@ (.{2,4})（声称(.+)）', m => m[1] + '说自己有' + m[3] + '，要' + m[2] + '。'),
    R('^@ 声称(.+?)阻挡', m => m[1] + '说自己有' + m[2] + '，要阻挡。'),
    R('^@ (质疑|质疑阻挡) → @ (没有|真的有)(.+?)，(.+)$', m => m[1] + '不相信！翻开一看，' + m[3] + m[4] + m[5] + '。' + m[6] + '。'),
    R('^@ 翻开了(\\S+?) 出局', m => m[1] + '翻开了' + m[2] + '，出局了。'),
    // 破译
    R('^提示：(.+)$', () => '提示已经发出来了，请看屏幕。'),
    R('^暗号是 ([\\d-]+)，(破译\\S\\S)', m => '暗号是，' + m[1] + '。' + m[2] + '！'),
    // 禁闭逃杀、森林之战、通用轮次
    R('^当前生命：', () => '大家的生命值，请看屏幕。'),
    R('^上交水粮：', () => '该上交水和粮食了，结果请看屏幕。'),
    R('^—— 第 ?(\\d+)(?:/\\d+)? ?(轮|局|手牌?)(.*?)开始 ——|^—— 第 ?(\\d+)(?:/\\d+)? ?(轮|局|手牌?) ?[·：:]? ?(.*?) ——(.*)$', m => (m[1] ? '第' + m[1] + m[2] + '，开始。' : '第' + m[4] + m[5] + '，' + (m[6] ? m[6].replace(/^：/, '').replace(/ -(\d)/, '减$1') : '开始') + '。' + m[7])),
    R('^@ 转给 @ (\\d+) 血', m => m[1] + '，转给' + m[2] + m[3] + '点血。'),
  ];
  RULES.push(
    R('^@ (?:红方|黑方|白方) .*(将军|将死|绝杀)', m => m[1] + '，' + m[2] + '！'),
    // 星城大亨
    R('^@ 掷出 \\d+\\+\\d+=(\\d+)(.*)$', m => m[1] + '掷出' + m[2] + '点' + m[3]),
    R('^@ 走到 @ 的(.+?)，交租 (\\d+)', m => m[1] + '走到' + m[3] + '，要给' + m[2] + '交租，' + m[4] + '。'),
    R('^@ 走到 @ 的(.+?)，用免租券免掉了 (\\d+) 租金', m => m[1] + '走到' + m[3] + '，用免租券，免掉了' + m[4] + '租金。'),
    R('^@ 抽到机会卡(.+)$', m => m[1] + '抽到机会卡，' + m[2] + '。'),
    R('^@ 抵押了 (.+) 还债', m => m[1] + '抵押了' + m[2] + '，拿来还债。'),
    R('^@ 强拆了 @ 在(.+?)的一栋楼', m => m[1] + '强拆了' + m[2] + '的一栋楼。'),
    R('^@ 强行用(.+?)换走了 @ 的(.+)$', m => m[1] + '强行换地！换走了' + m[3] + '的一块地。'),
    R('^成交：@ 给.*?，换 @ 的', m => '成交！' + m[1] + '和' + m[2] + '，完成了一笔交易。'),
    // 森林之战
    R('^@ 出价 (\\d+) 血拍「(.+?)」', m => m[1] + '出价' + m[2] + '血，拍' + m[3] + '。'),
    R('^\\S+ 和 \\S+ 互换号码：现在 @，@', m => '有两个人互换了号码，现在是' + m[1] + '，和' + m[2] + '。'),
    // 围棋、飞行棋：不念坐标
    R('^@ [A-T]\\d+，提(\\d+)子', m => m[1] + '提掉了' + m[2] + '颗子。'),
    R('^@ 把 \\S+ 那块 \\d+ 子标成死子', m => m[1] + '标了一块死子，请对方确认一下。'),
    R('^@ 把 \\S+ 那块 \\d+ 子改回活棋', m => m[1] + '把一块棋改回了活棋。'),
    R('^@ 出牌 (\\d+(?: \\d+)*)(，.*)?$', m => m[1] + '出牌，' + m[2].replace(/ /g, '、') + (m[3] ? '。' + m[3].slice(1) : '')),
    // 技能五子棋：说清楚技能干了什么，不念坐标
    R('^@ 用(护盾|策反|狂风|悔棋令|落石|震天雷)，(.*)$', m => m[1] + '使出' + m[2] + '！' + ({ 护盾: '一颗棋子被保护起来了。', 策反: '对手的一颗棋子叛变了。', 狂风: '一颗棋子被吹走了。', 悔棋令: '对手刚下的棋被拿掉了。', 落石: '棋盘上多了一块石头。' }[m[2]] || ((/(\d+) 颗/.exec(m[3]) || [])[1] ? '一口气炸掉了' + /(\d+) 颗/.exec(m[3])[1] + '颗棋子。' : '轰！'))),
    R('由 @ 先掷', m => '游戏开始，由' + m[1] + '先掷骰子。'),
  );
  // 棋类：每一步都念坐标很吵，也没有人这样主持。只念开局、特殊情况和结果。
  const BOARD = { xiangqi: 1, chess: 1, go: 1, gomoku: 1, reversi: 1, sgomoku: 1, planes: 1 };
  function boardMove(id, t) {
    if (!BOARD[id]) return false;
    if (id === 'planes') return false;
    if (new RegExp('^' + P + '(?= ?(?:红方|黑方|白方) )').test(t)) return !/将军|将死|将！/.test(t);
    return new RegExp('^' + P + ' (?:落子 \\(|[A-T]\\d+$)').test(t);
  }

  const LETTER = { A: '诶', B: '必', C: '西', D: '弟', E: '衣', F: '艾弗', G: '计', H: '艾尺', I: '爱', J: '杰', K: '开', L: '艾勒', M: '艾姆', N: '恩', O: '欧', P: '批', Q: '扣', R: '阿', S: '艾斯', T: '踢', U: '优', V: '微', W: '达不溜', X: '艾克斯', Y: '歪', Z: '贼' };
  function finish(t, names, withName, rooms) {
    t = t.replace(/ ?\(\d+,\d+\) ?/g, '').replace(new RegExp('([\\d是]) ?\\d (?=' + CHAR + ')', 'g'), '$1').replace(new RegExp('\\d (?=' + CHAR + ')', 'g'), '');
    t = t.replace(/ ?\+(\d+)金/g, '，得到$1枚金币');
    t = t.replace(new RegExp('(' + P + ')“', 'g'), '$1拿到的是“').replace(/“([^”]*)”/g, '，$1，'); // 词语单独念，前后停一下
    t = t.replace(/（([^）]*)）/g, '，$1，');
    t = t.replace(new RegExp('(' + P + ')、(?=' + P + ')', 'g'), '$1，和');
    t = t.replace(/(\p{Script=Han})·(?=\p{Script=Han})/gu, '$1'); // “夜市·奶茶店”连着念
    t = numbers(t, rooms);
    t = seatsOut(t, names, withName);
    return t.replace(/VIP ?(?:贵宾)?/g, '贵宾').replace(/Hello ?Kitty/gi, '凯蒂猫').replace(/[A-Z](?=[^a-z]|$)/g, c => LETTER[c])
      .replace(/——|[·•→/：:]/g, '，').replace(/["“”「」『』()\[\]]/g, '').replace(/[；;、]/g, '，').replace(/×/g, '乘')
      .replace(/\.{2,}|…+/g, '……').replace(/[^\p{Script=Han}，。！？…]/gu, '')
      .replace(/，+/g, '，').replace(/，(?=[。！？…])/g, '').replace(/([。！？…])，/g, '$1').replace(/。+/g, '。').replace(/([！？])。/g, '$1').replace(/^[，。]+/, '').replace(/，$/, '。').trim();
  }

  // 一条记录 -> { text, once }；i 是这条记录在整局里的序号
  function line(raw, o) {
    o = o || {};
    const t = seatsIn(strip(raw), o.names, o.plain);
    if (!t || boardMove(o.gameId, t)) return null;
    let out = t, once = null;
    for (const [re, f] of RULES) {
      const m = re.exec(t); if (!m) continue;
      out = f(m); break;
    }
    if (out && out.once) { once = out.once; out = out.text; }
    if (Array.isArray(out)) out = out[(o.i || 0) % out.length];
    if (!out) return null;
    // 出局、胜利这种大事连昵称一起念，平常的行动只念座位号，不啰嗦
    const big = /出局|恭喜|间谍是|正是间谍|是猎人/.test(out);
    out = finish(out, o.names, big && !o.plain, o.gameId === 'lockdown');
    if (!out) return null;
    if (!/[。！？…]$/.test(out)) out += '。';
    return { text: out, once };
  }

  // 阶段提示：真人主持会说“天黑了”“请投票”，记录里没有这些话，按阶段名补上。阶段名本来就是所有人都看得到的。
  function cue(label, o) {
    label = String(label || ''); const i = (o && o.i) || 0;
    const pick = a => a[i % a.length];
    if (/^第\d+夜 · 阶段一$|^夜晚$/.test(label)) return pick(['天黑了。有行动的玩家，请看自己的手机。', '夜幕降临。请大家看自己的手机，开始今晚的行动。']);
    if (/^第\d+夜 · 阶段二$/.test(label)) return '夜还没有结束，请继续行动。';
    if (/^第\d+天 · 讨论$|^讨论$/.test(label)) return pick(['现在开始讨论，大家畅所欲言。', '接下来是讨论时间，谁先来说说？']);
    if (/^第\d+天 · 投票$|^投票$|^第\d+轮投票$/.test(label)) return pick(['好，讨论结束。请大家投票。', '时间到。想清楚了，就请投票吧。']);
    if (/^查看(身份|词语)$/.test(label)) return '请看一下自己的' + label.slice(2) + '，记住以后点确认，别让旁边的人看见。';
    if (label === '猎人开枪') return '猎人，请决定要不要开枪。';
    return null;
  }

  // 一批新记录（加上新阶段）-> 要说的句子，每句单独合成，句间留气口
  // o: { gameId, names, from（第一条记录的序号）, label（刚进入的新阶段，没有就不传） }
  const MAX = 130;
  function batch(lines, o) {
    o = o || {};
    const said = new Set(); let parts = [];
    lines.forEach((raw, k) => {
      const x = line(raw, { gameId: o.gameId, names: o.names, plain: o.plain, i: (o.from || 0) + k });
      if (!x || said.has(x.once || x.text)) return;
      said.add(x.once || x.text); parts.push(x.text);
    });
    // 积压太多时只留最新的几条，主持人不追着念旧闻
    while (parts.length > 1 && parts.join('').length > MAX) parts.shift();
    if (o.label) { const c = cue(o.label, { i: o.from || 0 }); if (c) parts.push(c); }
    const out = [];
    parts.forEach(t => (t.match(/[^。！？…]+(?:[。！？]|…+)?/g) || []).forEach(s => {
      const end = s[s.length - 1];
      out.push({ text: s, gap: end === '…' ? 700 : end === '！' ? 260 : 320 });
    }));
    // 太短的句子单独念会很突兀，并到后一句里（“欢迎大家。”“天亮了。”保留，要的就是停顿）
    if (out.length) out[out.length - 1].gap = 450;
    return out;
  }

  // ---------- 录好的小音频 ----------
  // 网站里放着提前合成好的短句（voice/ 目录），一句话按逗号拆开，每段一个文件；文件名由文字算出来。
  // 改了台词或加了新记录，要重新跑 tools/voice/build.js 补录，否则那一句会退回系统朗读（test/voice.js 会报出来）。
  const SAMPLES = ['天亮了。昨晚是个平安夜，没有人出局。', '等一下，3号是猎人！3号开枪，带走了5号。', '游戏结束。这一局的赢家是，2号，恭喜！']; // 首页试听
  const clauses = t => t.match(/[^，。！？…]+(?:…+|[，。！？])?/g) || [];
  function clipName(c) {
    let a = 0x811c9dc5, b = 0x1b873593;
    for (let i = 0; i < c.length; i++) { const x = c.charCodeAt(i); a = Math.imul(a ^ x, 0x01000193); b = Math.imul(b + x, 0x5bd1e995); b ^= b >>> 13; }
    const h = n => (n >>> 0).toString(16).padStart(8, '0'), k = h(a) + h(b).slice(0, 4);
    return k.slice(0, 2) + '/' + k.slice(2) + '.mp3';
  }

  NMC.narrate = { SAMPLES, line, cue, batch, cnInt, clauses, clipName };
  if (typeof module !== 'undefined') module.exports = NMC;
})(typeof window !== 'undefined' ? window : globalThis);
