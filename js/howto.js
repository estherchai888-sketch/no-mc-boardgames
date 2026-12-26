// 主持人“星光”：打招呼、自我介绍、带新玩家认识网站。
// 操作指南由她来讲：第一次打开主页、第一次进入每款游戏时自动弹出，一页一个动作，随时可以跳过；主页右上角「❓ 指南」可以回顾。
// 这里只教“手怎么动”，完整规则在 js/guide.js。看过没有记在这台手机上（localStorage 的 nmc_howto）。
// 星光说的话 = 气泡里的字，用主持人的录音念。改了文字要补录（tools/voice/build.js），否则会退回系统朗读。
(function (root) {
  const NMC = root.NMC;

  // ---------- 内容 ----------
  // 每页：[示意图, 标题, 说明]。标题和说明支持 {y:黄字} 这类文字效果。
  const LOOK = ['look', '转动手机看四周', '手机往上抬，看到对面的人；左右转，看到两边的人；放平就回到自己的牌。也可以{y:用手指在空白处拖动}。看歪了点 🎯 回正，⋯ 里能换成平面界面。'];
  const fire = (a, b) => ['person', a, b];
  const HOME = [
    ['hello', '你好呀，我是星光', '我是这里的主持人。发牌、计时、算分都交给我，你只管玩。第一次来吧？{y:我带你转一圈}。'],
    ['pick', '点一张牌选游戏', '上面的标签切换分类，点一张牌看介绍、开始玩。先在上面填个昵称。'],
    ['room', '叫朋友一起玩', '开房间后，把{y:4位房间码}或链接发给朋友，朋友填好昵称和房间码点“加入”。人不够可以加机器人补位，也可以选“单人测试”自己练手。'],
    ['full', '往上滑，进入全屏', '手指按住屏幕往上滑一下，浏览器的边框就会藏起来。现在就可以试试。想退出，用手机的返回手势。'],
    ['help', '忘了怎么玩？', '每进一款新游戏，我都会先教你怎么操作，会玩了就跳过。想再听一遍，点主页右上角的{y:“❓ 指南”}找我。'],
  ];
  const JOIN = [['hello', '你好呀，我是星光', '我是这里的主持人。你的朋友已经开好房间了，{y:我带你进去}。'], ['join', '朋友在房间里等你', '房间码已经填好了。在上面{y:填个昵称}，再点“加入”就行。'], HOME[3], HOME[4]];

  const G = {
    // 推理
    coda: { goal: '猜出别人暗牌上的数字。暗牌全被翻开就出局，最后留下的人胜。', look: 1, c: [
      ['num', '点牌，再点数字', '轮到你时，点对手一张{y:发光的牌}，再点一个数字，按下面的按钮确认。'],
      ['stop', '猜中了，见好就收', '猜中可以继续猜，也可以收手。猜错，你刚摸的牌就要亮出来。牌从左到右{y:由小到大}排。']] },
    decode: { goal: '让队友猜对你的暗号，又不让对手听懂。', c: [
      ['type', '加密员写三条提示', '4人以上先选队，点“分好了”开局。轮到你当加密员时，按暗号的顺序，给三个密词各写一条提示。'],
      ['vote', '其他人猜暗号', '看提示选出三位数字，再确认。第2轮起还可以{r:拦截}对手的暗号。以前的提示都在“记录”里。']] },
    undercover: { goal: '每人一个词，卧底的词和别人不一样。把卧底找出来，或者藏好自己。', c: [
      ['flip', '看完词，放下手机', '点牌看你的词，记住后点“我记住了”。接下来大家{y:面对面说话}，每人一句描述自己的词。'],
      ['stop', '玩完再揭晓', '口头投票，投完点“玩完了，揭晓答案”。只有2个人时会自动换成“同词还是异词”。']] },
    spy: { goal: '大家都知道地点，只有间谍不知道。找出间谍，或者让间谍猜中地点。', c: [
      ['flip', '看完身份，放下手机', '点牌看地点或身份，记住后点“我记住了”。然后{y:面对面互相提问}。'],
      ['stop', '玩完再揭晓', '抓到人或猜了地点以后，点“玩完了，揭晓答案”。只有2个人时会自动换成两人版。']] },
    moqi: { goal: '猜大多数人会选什么，和你一样的人越多，分越高。', c: [
      ['vote', '点选项，再确认', '每题四个选项，25秒内选一个。选的是{y:大家会选的}，不是你自己喜欢的。']] },
    unique: { goal: '选一个别人都没选的数字。数字越大分越高，撞了就是0分。', c: [
      ['num', '点数字，再确认', '每轮从1到10里{y:偷偷选一个}，25秒内确认，大家选完一起公布。']] },
    // 策略
    land: { goal: '买地、凑齐街区、盖楼收租。最后身家最高的人胜。', c: [
      ['shake', '甩手机掷骰子', '点“甩手机掷骰子”，摇一摇，再{y:用力一甩}。不方便甩就在屏幕上快速划一下，或点“直接掷”。'],
      ['wide', '手机横过来玩', '竖着拿时画面会自动转过来，把手机横过来看就是正的。往上滑可以全屏。点任意格子能看地价和租金。'],
      ['deal', '随时可以谈交易', '不用等轮到你。点左边的人或“🤝 交易”，把地、现金、免租券打包发给对方，对方点接受就成交。']] },
    bid: { goal: '每轮抢一张分数牌。多拿正分，少吃负分。', look: 1, c: [
      ['flick', '点一下，再往上甩', '点一张手牌让它浮起来，再点一次或{y:往上甩}，就暗出去了。'],
      ['clash', '一样的数字会作废', '正分轮出得最大的人拿走，负分轮出得最小的人吃下。和别人出了一样的数字，两边都不算。']] },
    bull: { goal: '尽量少吃牛头，牛头最少的人胜。', look: 1, c: [
      ['flick', '点一下，再往上甩', '点一张手牌让它浮起来，会提示它{y:现在会落到哪一排}。再点一次或往上甩，就暗出去了。'],
      ['row6', '别当第6张', '牌会接到末尾比它小、又最接近的那一排。成为第6张，就要吃掉前面5张。比四排都小，就要选一排吃掉。']] },
    coup: { goal: '两张暗牌就是两条命。让别人的牌都翻开，留到最后。', look: 1, c: [
      ['claim', '轮到你，点一个行动', '收入、收税、偷钱、刺杀……需要目标时，再选一个人。声称的身份{y:可以是假的}。'],
      ['vote', '别人行动时，你来回应', '可以放行、质疑，或者声称有牌来阻挡。质疑错了，要翻自己的一张牌。']] },
    gems: { goal: '拿钞票买宝石，先到15分的那一圈打完，分最高的人胜。', look: 1, c: [
      ['bill', '点钞票，拿钱', '点三种不同的钞票各1张，或者{y:同一种点两次}拿2张，再点“拿钱”。'],
      ['gem', '点宝石，买下或预留', '标着“买得起”的可以直接买。买不起可以先预留，还送1张万能金钞。收藏的宝石以后能抵钱。']] },
    skull: { goal: '每轮先预言自己能赢几墩，说得准才得分。', look: 1, c: [
      ['num', '先叫墩', '看看手牌，选这一轮你能赢几墩，再确认。大家叫完一起公布。'],
      ['flick', '点一下，再往上甩', '点一张手牌让它浮起来，再点一次或{y:往上甩}就打出去。变暗的牌现在不能出，长按能看牌的作用。']] },
    // 身份
    wolf: { goal: '好人找出所有狼人，投票放逐他们；狼人夜里刀人，白天装好人。', look: 1, c: [
      ['flip', '看清你的身份', '牌拿在你手里，别人只看得到牌背。旁边有人就点一下牌，扣到桌上。记住后确认。3个人玩会自动换成双身份规则，每人两张牌。'],
      fire('夜里每个人都要点', '点对面的人，或点下面的名字，再确认。没有身份的人也要选一个，这样{y:谁都看不出}你是谁。'),
      ['talk', '白天讨论，再投票', '当面说，或者点 💬 打字。聊完大家点“讨论完了，去投票”。票最多的人出局，平票没人出局。']] },
    onenight: { goal: '只有一个夜晚和一次投票。好人要投出狼人，狼人要躲过去。', look: 1, c: [
      ['flip', '看清你的身份', '牌拿在你手里，别人只看得到牌背。夜里牌可能被换走，你{y:未必还是原来的身份}。'],
      fire('夜里每个人都要点', '点人或点下面的选项，再确认。没有能力的人也要点一下，免得被看出来。'),
      ['talk', '讨论，然后投票', '天亮后当面说或者点 💬 打字，最后每人投一个人。得2票的人死亡。']] },
    letter: { goal: '摸一张、打一张。活到最后，或者手里的数字最大，就赢这一局。', look: 1, c: [
      ['flick', '点牌，再打出去', '点一张手牌让它浮起来。要选目标的牌，再{y:点一个对手}，按底部按钮打出。不用选目标的牌可以直接往上甩。'],
      ['hold', '长按看功能', '8种牌各有本事。按住一张牌不放，就能看到它的作用。']] },
    forest: { goal: '动物互相捕食抢血。4轮后血最多的人胜。', look: 1, c: [
      ['flip', '看你是什么动物', '牌拿在你手里，别人只看得到牌背。🐘大象赢🐯老虎，🐯老虎赢🐭老鼠，🐭老鼠赢🐘大象。同种动物再比属性。'],
      fire('轮到你，选人捕食', '点对面的人，或点下面的名字，再确认。会用掉那个号码的捕食卡。也可以跳过，但整轮都没参与会扣血。'),
      ['vote', '弹出技能时都要点', '有人捕食时，没有技能的人也要点“不发动，继续”，这样{y:看不出谁有技能}。竞拍技能时用血出价。'],
      ['talk', '自由阶段谈条件', '点 💬 可以公开聊，也可以私聊。还能转血、转捕食卡给别人。']] },
    lockdown: { goal: '在两栋楼里秘密移动、抢物资。6轮后生命最高的人胜。', c: [
      ['gene', '开局分10点基因', '用 ＋ 和 － 分给 ⚔️武力、🏃速度、🎒负重，再点地图选一个出生房间。'],
      ['map', '点地图走路', '轮到你时，点{y:亮起的房间}一步步走，走错可以撤回。停下后能用房间功能、抽卡、用道具。'],
      ['hold', '长按看说明', '按住房间或道具卡不放，就能看到它的作用。'],
      ['stop', '最后投毒气', '选一个楼层投毒气，这一轮行动就结束了。只有自由阶段能交易道具。']] },
    // 棋类
    go: { goal: '围出比对方更大的地盘。', look: 1, c: [
      ['stone', '点两次才落子', '点一个空位选中，{y:再点一次}才落子，不怕手滑。大棋盘可以点“🔍 凑近看”。'],
      ['stop', '没地方下了就停一手', '双方连续停一手就进入点目。我会标出死子，两边都同意后替你们数子。新手先选9路棋盘。']] },
    xiangqi: { goal: '将死对方的将或者帅，就赢。', look: 1, c: [
      ['piece', '点棋子，再点两次目标', '点自己的棋子，能走的位置会亮出来。点目标选中，{y:再点一次}才走。拿错了，直接点另一颗。']] },
    chess: { goal: '将死对方的王就赢。', look: 1, c: [
      ['piece', '点棋子，再点两次目标', '点自己的棋子，能走的位置会亮出来。点目标选中，{y:再点一次}才走。拿错了，直接点另一颗。王车易位：点王，往车的方向走两格。']] },
    gomoku: { goal: '先把五颗棋子连成一条线的人胜。', look: 1, c: [
      ['stone', '点两次才落子', '点一个空位选中，{y:再点一次}才落子，不怕手滑。']] },
    sgomoku: { goal: '先连成五颗的人胜。和五子棋一样，只是多了技能。', look: 1, c: [
      ['stone', '点两次才落子', '点一个空位选中，{y:再点一次}才落子。每落一颗子，攒1点能量⚡。'],
      ['skill', '落子前可以放技能', '点一个技能按钮并确认，再点棋盘上能选的格子。不想用了点“↩不用了”，能量不扣。每回合最多用一个。']] },
    reversi: { goal: '夹住对方的棋子，翻成你的颜色。最后棋子多的人胜。', look: 1, c: [
      ['stone', '点两次才落子', '小圆点是你能下的位置。点一下选中，{y:再点一次}才落子。没地方下会自动跳过。']] },
    // 休闲
    ludo: { goal: '最先让自己的4架飞机都回到终点的人胜。', look: 1, c: [
      ['die', '先掷骰子，再点飞机', '点“🎲 掷骰子”，再点一架{y:亮起的飞机}，再点一次就走。掷到6才能起飞，还能再掷一次。']] },
    planes: { goal: '先击落对方3架飞机的人胜。', c: [
      ['plane', '先藏好3架飞机', '点一格放机头，再选朝向。懒得摆就点“🎲随机摆好”，最后确认布阵。'],
      ['bomb', '点两次才开炮', '点对手海域的一格选中，{y:再点一次}开炮。橙色是打中机身，红色是打中机头，整架击落。']] },
    // 团建
    drawguess: { goal: '轮流当画家，其他人抢着猜。', c: [
      ['draw', '轮到你画', '先从三个词里选一个，再用手指画。可以换颜色、换粗细、撤销。{r:不能写字}。'],
      ['type', '别人画，你来猜', '看着画，在下面打字，点“猜！”。猜多少次都行，越早猜中分越高。']] },
    forget: { goal: '听我念词，把那个字写出来。', c: [
      ['hear', '先把音量调大', '屏幕上不显示字，{y:只能听}。没听清就点“🔊 再念”，念多少遍都行。开局前会先试一次声音，选对我念的号码就好。'],
      ['draw', '用手指写字', '在米字格里写，写好点“写好了”。笔顺不对也没关系。{r:切出网页会自动交卷}。觉得判错了可以申诉。']] },
    relay: { goal: '一个词，画一次、猜一次，看它最后变成什么。', c: [
      ['type', '先写一个词', '自己想，或者从推荐里选。它会传给别人去画。'],
      ['draw', '看词画画，看画猜词', '拿到词就画，画好点“画好了，传下去”。拿到画就猜，打字写下你觉得是什么。{r:画里不能写字}。']] },
    ghost: { goal: '大家合画一幅画，只有“鬼”不知道题目。把鬼找出来。', c: [
      ['draw', '每次只画一笔', '手指{y:不离开屏幕}算一笔。不满意可以重画，只留最后一笔，然后交上去。'],
      ['vote', '画完投票抓鬼', '先在 💬 里讨论，再投票。鬼被抓到以后，还有一次机会猜题目翻盘。']] },
  };
  // 其他零碎的话
  const SAY = {
    on: '声音打开啦，我接着主持。', back: '欢迎回来，我们继续。', list: '想听我讲哪一个？点一下就行。', live: '已经开局啦，可以先跳过，之后在主页再听我讲。',
    ear: '我是星光，这个游戏全靠听我念词。先把手机音量调大吧。',
  };
  const INTRO = '我是星光，这一局由我来主持。';
  const HI = {
    met: ['你好，我是星光，以后由我来当主持人。忘了怎么玩，就点右上角的“❓ 指南”找我。'],
    home: ['又见面啦，我是星光。今天想玩什么？', '欢迎回来，我是星光。挑一款吧，我来主持。'],
    game: ['我是星光，这一局由我来主持。人到齐了就开始吧。', '又见面啦，还是星光来主持。准备好了就开始吧。'],
  };
  // 气泡里的字 -> 说得出口的句子（一句一条）：图标换成说法，数字换成中文，只留汉字和停顿
  const ICON = { '💬': '聊天按钮', '🎯': '靶子按钮', '⋯': '三个点的按钮', '＋': '加号', '－': '减号' };
  function spoken(text) {
    const N = NMC.narrate;
    const t = text.replace(/\{[a-z]+:/g, '').replace(/[{}]/g, '').replace(/(点?)“([^”]+)”/g, (_, a, b) => (a ? '点一下，' + b.replace(/[，！]/g, '') + '，' : b)).replace(/💬|🎯|⋯|＋|－/g, x => ICON[x])
      .replace(/2(?=[个张人栋位颗票次架层])/g, '两').replace(/\d+/g, x => N.cnInt(+x)).replace(/[（：、；]/g, '，').replace(/）(?=[，。！？])/g, '').replace(/）/g, '，').replace(/……/g, '，')
      .replace(/[^\p{Script=Han}，。！？]/gu, '').replace(/，+/g, '，').replace(/，(?=[。！？])/g, '');
    return t.match(/[^。！？]+[。！？]?/g).map(x => x.replace(/^，/, '')).map(x => (/[。！？]$/.test(x) ? x : x + '。'));
  }
  const pageSay = c => (c[0] === 'hello' ? spoken(c[1] + '。' + c[2]) : spoken(c[2]));
  const goalSay = g => spoken(INTRO + g.goal);
  const say = k => spoken(SAY[k]);
  const handLine = s => spoken('请把手机交给' + (s + 1) + '号，其他人请转开视线。'); // 一台手机传着玩
  const allLines = () => [...HOME, ...JOIN, LOOK, ...Object.values(G).flatMap(g => g.c)].flatMap(pageSay).concat(Object.values(G).flatMap(goalSay), Object.values(HI).flat().flatMap(spoken), Object.keys(SAY).flatMap(say), Array.from({ length: 15 }, (_, i) => handLine(i)).flat());
  NMC.HOWTO = { HOME, JOIN, LOOK, G, HI, say, handLine, allLines };
  if (typeof document === 'undefined') return;

  // ---------- 示意图：全部是形状和小动画 ----------
  const Y = '#ffd166', B = '#6aa8ff', P = '#26305a', L = '#d9b45a';
  const phone = (x, y, w, hh, inner, cls) => `<g class="${cls || ''}"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="9" fill="#0b1024" stroke="${L}" stroke-width="2.5"/>${inner || ''}</g>`;
  const card = (x, y, c, t, cls, w, hh) => { w = w || 34; hh = hh || 48; return `<g class="${cls || ''}"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="5" fill="${c}" stroke="#fff3d6" stroke-width="2"/>${t ? `<text x="${x + w / 2}" y="${y + hh / 2 + 7}" font-size="20" fill="#fff">${t}</text>` : ''}</g>`; };
  const tx = (x, y, s, t, cls, f) => `<text x="${x}" y="${y}" font-size="${s}" class="${cls || ''}" fill="${f || '#fff'}">${t}</text>`;
  const finger = (x, y, cls) => `<g class="hf ${cls || 'tapf'}"><circle class="rp" cx="${x}" cy="${y}" r="11"/><text x="${x + 3}" y="${y + 25}" font-size="28">👆</text></g>`;
  const face = (x, y, e, cls) => `<g class="${cls || ''}"><circle cx="${x}" cy="${y}" r="17" fill="${P}" stroke="${L}" stroke-width="2"/><text x="${x}" y="${y + 7}" font-size="20">${e}</text></g>`;
  const bub = (x, y, w, t, cls, f) => `<g class="${cls || ''}"><rect x="${x}" y="${y}" width="${w}" height="26" rx="10" fill="${f || '#fff3d6'}"/><path d="M${x + 14} ${y + 24} l4 10 l8 -10z" fill="${f || '#fff3d6'}"/>${tx(x + w / 2, y + 18, 13, t, '', '#2a1d08')}</g>`;
  const btn = (x, y, w, t, on, cls) => `<g class="${cls || ''}"><rect x="${x}" y="${y}" width="${w}" height="28" rx="8" fill="${on ? Y : P}" stroke="${L}" stroke-opacity=".6"/>${tx(x + w / 2, y + 19, 13, t, '', on ? '#2a1d08' : '#fff')}</g>`;
  const grid = (x, y, n, s) => { let o = `<rect x="${x - 10}" y="${y - 10}" width="${(n - 1) * s + 20}" height="${(n - 1) * s + 20}" rx="6" fill="#d9b26f"/>`; for (let i = 0; i < n; i++) o += `<path d="M${x} ${y + i * s}h${(n - 1) * s}M${x + i * s} ${y}v${(n - 1) * s}" stroke="#6b4f22" stroke-width="1.2"/>`; return o; };
  const PEN = 'M78 100 C70 50 110 36 122 66 S170 104 166 52';
  // 星光：深蓝长发、头上别一颗星星；说话时嘴会动，平时眨眼
  const star = (x, y, r, f) => { let p = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; p += (x + Math.cos(a) * q).toFixed(1) + ',' + (y + Math.sin(a) * q).toFixed(1) + ' '; } return `<polygon points="${p}" fill="${f}" stroke="${f}" stroke-width="${r / 5}" stroke-linejoin="round"/>`; };
  const XG = `<path d="M22 112V54a38 40 0 0 1 76 0v58z" fill="#3b3f8f"/><path d="M28 112q2-22 24-24h16q22 2 24 24z" fill="#1b2050"/><path d="M48 88h24l-12 14z" fill="${Y}"/><rect x="53" y="78" width="14" height="14" rx="6" fill="#f3c9a8"/><ellipse cx="60" cy="60" rx="27" ry="28" fill="#ffe0c6"/>`
    + `<path d="M31 62q-3-36 29-37q32 1 29 37q-5-18-18-23q-6 9-22 10q-13 1-18 13z" fill="#4d52ad"/><g class="eye"><ellipse cx="49" cy="64" rx="4" ry="5.5" fill="#23264f"/><ellipse cx="71" cy="64" rx="4" ry="5.5" fill="#23264f"/><circle cx="50.5" cy="62" r="1.5" fill="#fff"/><circle cx="72.5" cy="62" r="1.5" fill="#fff"/></g>`
    + `<circle cx="42" cy="73" r="4.5" fill="#ff9d9d" opacity=".55"/><circle cx="78" cy="73" r="4.5" fill="#ff9d9d" opacity=".55"/><path d="M54 74q6 6 12 0" fill="none" stroke="#a8433f" stroke-width="2.4" stroke-linecap="round" class="mshut"/><ellipse cx="60" cy="76" rx="5" ry="4.5" fill="#a8433f" class="mopen"/><g class="hstar">${star(86, 32, 12, Y)}</g>`;
  const SC = {
    hello: () => `<g class="blink">${star(26, 34, 8, Y)}${star(212, 26, 6, '#cfd8ff')}${star(222, 96, 9, Y)}${star(18, 108, 6, '#cfd8ff')}</g><g transform="translate(48 -4) scale(1.28)">${XG}</g><g class="wave"><text x="206" y="146" font-size="34">👋</text></g>`,
    pick: () => btn(28, 8, 56, '推理', 1) + btn(92, 8, 56, '策略') + btn(156, 8, 56, '身份') + card(46, 52, '#2f6fd6', '🔢', '', 42, 62) + card(99, 52, '#c0392b', '🐺', 'lift', 42, 62) + card(152, 52, '#2e9d5a', '💎', '', 42, 62) + finger(120, 104),
    room: () => phone(24, 22, 56, 104, tx(52, 66, 11, '房间码', '', '#cfc5a5') + tx(52, 88, 16, 'K7QM', '', Y)) + phone(160, 22, 56, 104, tx(188, 62, 22, '🦊') + btn(166, 80, 44, '加入', 1, 'pulse')) + `<g class="fly"><rect x="84" y="62" width="40" height="22" rx="7" fill="${Y}"/>${tx(104, 78, 13, 'K7QM', '', '#2a1d08')}</g>`,
    join: () => phone(76, 6, 88, 138, tx(120, 34, 13, '星夜桌游馆', '', Y) + `<rect x="84" y="46" width="72" height="22" rx="6" fill="#11131a" stroke="${L}"/>` + tx(120, 62, 12, '你的昵称', 'blink') + `<rect x="84" y="74" width="72" height="22" rx="6" fill="#11131a" stroke="#555"/>` + tx(120, 90, 13, 'K7QM', '', Y) + btn(84, 102, 72, '加入', 1, 'pulse')) + finger(142, 116),
    full: () => phone(84, 6, 72, 138, `<rect x="87" y="9" width="66" height="16" rx="5" fill="#8a93a8" class="bar1"/><rect x="87" y="127" width="66" height="14" rx="5" fill="#e8eaf0" class="bar1"/>` + tx(120, 66, 26, '🌙')) + `<path d="M176 104V50m-9 10l9-11l9 11" fill="none" stroke="${Y}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" class="blink"/>` + finger(120, 98, 'upf'),
    help: () => phone(30, 14, 180, 122, tx(82, 42, 17, '星夜桌游馆', '', Y) + btn(136, 24, 64, '❓ 指南', 1, 'pulse') + [42, 84, 126, 168].map((x, i) => card(x, 66, ['#2f6fd6', '#c0392b', '#2e9d5a', '#7b4bc4'][i], '', '', 30, 44)).join('')) + finger(170, 50),
    look: () => `<g class="pan">${face(40, 34, '🐼')}${face(120, 24, '🦊')}${face(200, 34, '🐸')}</g><ellipse cx="120" cy="84" rx="104" ry="24" fill="#1f6b4a" stroke="#6b4520" stroke-width="5"/>` + `<g class="tilt">${phone(92, 66, 56, 78, card(98, 100, '#fff', '', '', 20, 28) + card(122, 100, '#fff', '', '', 20, 28))}</g><path d="M74 118q-18-10-14-28m-7 8l7-10l9 8M166 118q18-10 14-28m7 8l-7-10l-9 8" fill="none" stroke="${Y}" stroke-width="3.5" stroke-linecap="round" class="blink"/>`,
    flick: () => `<ellipse cx="120" cy="36" rx="84" ry="24" fill="#1f6b4a" stroke="#6b4520" stroke-width="4"/>` + card(62, 92, '#3a6f9a', '3') + card(144, 92, '#3a9a5b', '11') + card(103, 88, '#c0392b', '7', 'throw') + finger(120, 112, 'throwf'),
    clash: () => card(52, 40, '#c0392b', '15', 'shk', 42, 60) + card(146, 40, '#c0392b', '15', 'shk', 42, 60) + tx(120, 84, 34, '💥', 'pulse') + tx(73, 126, 15, '作废', '', '#ff9aa0') + tx(167, 126, 15, '作废', '', '#ff9aa0'),
    row6: () => [0, 1, 2, 3, 4].map(i => card(14 + i * 34, 48, '#3a6f9a', String([12, 18, 23, 29, 31][i]), '', 30, 44)).join('') + card(186, 48, '#c0392b', '35', 'drop', 34, 44) + tx(98, 122, 17, '🐮 ×5 归你', 'blink', Y),
    num: () => card(28, 24, '#111', '?', 'glow', 44, 64) + card(28 + 14, 96, '#111', '', 'none', 1, 1) + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => { const x = 104 + (i % 3) * 40, y = 16 + ((i / 3) | 0) * 38; return btn(x, y, 34, String(n), n === 5, n === 5 ? 'pulse' : ''); }).join('') + finger(161, 74),
    stop: () => btn(44, 24, 152, '玩下去', 0) + btn(44, 68, 152, '✋ 到这里结束', 1, 'pulse') + finger(166, 88),
    type: () => `<rect x="24" y="20" width="192" height="46" rx="8" fill="#fffdf6"/>` + `<path d="M52 56q18-34 36 0M120 28v26M108 40h24M166 54l16-26l16 26z" fill="none" stroke="#5a3216" stroke-width="3"/>` + `<rect x="24" y="82" width="132" height="32" rx="8" fill="#11131a" stroke="${L}"/>` + tx(76, 103, 15, '仙人掌', '') + `<rect x="104" y="90" width="2" height="16" fill="${Y}" class="blink"/>` + btn(164, 84, 52, '发送', 1, 'pulse') + finger(192, 104),
    vote: () => btn(26, 10, 90, '🍉 选项一') + btn(124, 10, 90, '🍓 选项二', 1) + btn(26, 46, 90, '🥭 选项三') + btn(124, 46, 90, '🍍 选项四') + btn(26, 90, 188, '✅ 确认', 1, 'pulse') + finger(170, 108),
    flip: () => `<g class="flipc">${card(92, 22, '#7a1f2e', '', 'bk', 56, 82)}${card(92, 22, '#2f6fd6', '🎭', 'ft', 56, 82)}</g>` + finger(136, 92),
    shake: () => `<g class="shakep">${phone(56, 40, 104, 62, tx(94, 80, 24, '🎲') + tx(124, 80, 24, '🎲'))}</g><path d="M44 52q-10 18 0 36M34 44q-16 26 0 52M172 52q10 18 0 36M182 44q16 26 0 52" fill="none" stroke="${Y}" stroke-width="3.5" stroke-linecap="round" class="blink"/>`,
    wide: () => `<g class="turn">${phone(88, 14, 64, 120, '')}</g>` + tx(120, 84, 28, '🏙️'),
    deal: () => face(40, 74, '🦊') + face(200, 74, '🐼') + `<g class="gor">${btn(68, 34, 46, '🏠 地', 0)}</g><g class="gol">${btn(126, 88, 46, '¥200', 1)}</g>` + tx(120, 84, 26, '🤝', 'pulse'),
    claim: () => face(48, 104, '🦊') + bub(60, 38, 104, '我是公爵，收税') + face(196, 104, '🐼') + tx(196, 72, 24, '🤨', 'pulse') + `<g class="blink">${tx(120, 116, 20, '🪙🪙🪙')}</g>`,
    bill: () => [['#e7e2d3', '白'], ['#5d93ea', '蓝'], ['#58c283', '绿'], ['#e0645a', '红']].map(([c, t], i) => `<g class="${i === 1 ? 'lift' : ''}"><rect x="${16 + i * 54}" y="46" width="46" height="28" rx="4" fill="${c}" stroke="#fff3d6" stroke-width="2"/>${tx(39 + i * 54, 66, 15, t, '', '#1b1b22')}</g>`).join('') + btn(76, 104, 88, '拿钱', 1) + finger(94, 68),
    gem: () => `<g class="glow"><path d="M120 16l34 24l-34 48l-34-48z" fill="#e0645a" stroke="#fff3d6" stroke-width="2"/><path d="M86 40h68M120 16l-12 24l12 48l12-48z" fill="none" stroke="#ffd0cc" stroke-width="1.5"/></g>` + btn(28, 106, 84, '预留') + btn(128, 106, 84, '买下', 1, 'pulse') + finger(182, 122),
    person: () => face(44, 40, '🐼') + face(120, 26, '🦊', 'glow') + face(196, 40, '🐸') + tx(120, 122, 34, '🔥') + finger(120, 38),
    talk: () => face(40, 110, '🦊') + face(200, 110, '🐼') + bub(44, 54, 92, '我怀疑3号', 'b1') + bub(112, 16, 92, '我是好人！', 'b2'),
    hold: () => card(50, 60, '#7b4bc4', '👸', 'glow', 46, 66) + `<g class="b1"><rect x="112" y="24" width="108" height="66" rx="10" fill="#fff3d6"/>${tx(166, 50, 14, '这张牌的作用', '', '#2a1d08')}<path d="M126 64h80M126 76h56" stroke="#b9a67a" stroke-width="4" stroke-linecap="round"/></g>` + finger(74, 96, 'holdf'),
    gene: () => ['⚔️', '🏃', '🎒'].map((e, i) => tx(44, 40 + i * 42, 22, e) + btn(70, 18 + i * 42, 32, '－') + tx(124, 40 + i * 42, 20, String([3, 4, 3][i]), '', Y) + btn(146, 18 + i * 42, 32, '＋', i === 1, i === 1 ? 'pulse' : '')).join('') + finger(164, 78),
    map: () => [0, 1, 2, 3, 4, 5].map(i => `<rect x="${30 + (i % 3) * 62}" y="${20 + ((i / 3) | 0) * 54}" width="56" height="48" rx="5" fill="${i === 1 || i === 4 ? '#3c6a55' : '#26433a'}" stroke="${i === 1 || i === 4 ? Y : '#5f7a70'}" stroke-width="2"/>`).join('') + `<g class="walk"><circle cx="58" cy="44" r="12" fill="${B}"/>${tx(58, 49, 14, '🏃')}</g>` + finger(120, 52),
    stone: () => grid(66, 22, 5, 27) + `<circle cx="93" cy="49" r="11" fill="#111"/><circle cx="120" cy="49" r="11" fill="#fff"/><circle cx="93" cy="76" r="11" fill="#111"/><circle cx="120" cy="76" r="11" fill="#111" class="ghost"/>` + finger(120, 82, 'tap2f'),
    piece: () => grid(66, 22, 5, 27) + `<circle cx="93" cy="49" r="5" fill="#2e9d5a" class="blink"/><circle cx="147" cy="49" r="5" fill="#2e9d5a" class="blink"/><g class="mvp"><circle cx="93" cy="103" r="13" fill="#f6e7c8" stroke="#c0392b" stroke-width="2.5"/>${tx(93, 109, 16, '马', '', '#c0392b')}</g>` + finger(93, 109, 'mvf'),
    skill: () => btn(20, 14, 62, '🛡 1⚡') + btn(89, 14, 62, '🪨 2⚡', 1, 'pulse') + btn(158, 14, 62, '❄️ 3⚡') + `<rect x="60" y="56" width="120" height="86" rx="6" fill="#d9b26f"/><path d="M70 78h100M70 100h100M70 122h100M92 62v74M120 62v74M148 62v74" stroke="#6b4f22"/><circle cx="92" cy="100" r="10" fill="#fff"/><rect x="107" y="88" width="26" height="26" fill="none" stroke="#ff8a3d" stroke-width="3" class="blink"/>` + finger(120, 44),
    die: () => `<g class="shk">${tx(66, 92, 58, '🎲')}</g>` + tx(110, 86, 24, '➜', '', Y) + `<circle cx="172" cy="74" r="28" fill="none" stroke="${Y}" stroke-width="3" class="blink"/>` + tx(172, 86, 36, '✈️') + finger(176, 90),
    plane: () => `<rect x="60" y="12" width="120" height="126" rx="6" fill="#17466e"/>` + `<path d="M84 12v126M108 12v126M132 12v126M156 12v126M60 37h120M60 62h120M60 87h120M60 112h120" stroke="#2f6d9f"/>` + `<g class="glow"><rect x="109" y="38" width="22" height="98" fill="#e8eef5"/><rect x="61" y="63" width="118" height="23" fill="#e8eef5"/><rect x="85" y="113" width="70" height="23" fill="#e8eef5"/><rect x="109" y="38" width="22" height="23" fill="#e5484d"/></g>` + finger(120, 52),
    bomb: () => `<rect x="60" y="12" width="120" height="126" rx="6" fill="#17466e"/><path d="M84 12v126M108 12v126M132 12v126M156 12v126M60 37h120M60 62h120M60 87h120M60 112h120" stroke="#2f6d9f"/><circle cx="72" cy="50" r="5" fill="#fff"/><circle cx="144" cy="100" r="8" fill="#ff9f43"/><g class="ghost"><rect x="109" y="63" width="22" height="23" fill="#e5484d"/>${tx(120, 82, 18, '💥')}</g>` + finger(120, 82, 'tap2f'),
    draw: () => `<rect x="44" y="8" width="152" height="112" rx="8" fill="#fffdf6"/><path d="${PEN}" fill="none" stroke="#1e88e5" stroke-width="7" stroke-linecap="round" pathLength="100" class="ink"/>` + ['#1b1b22', '#e53935', '#fdd835', '#43a047', '#1e88e5'].map((c, i) => `<circle cx="${76 + i * 22}" cy="136" r="8" fill="${c}" stroke="#fff" stroke-width="${i === 4 ? 3 : 1}"/>`).join('') + `<g class="penf"><text font-size="28" x="3" y="25">👆</text></g>`,
    hear: () => tx(62, 92, 52, '🔊') + `<path d="M98 56q14 18 0 38M112 46q24 28 0 58" fill="none" stroke="${Y}" stroke-width="4" stroke-linecap="round" class="blink"/><rect x="142" y="34" width="78" height="78" rx="6" fill="#fffdf6" stroke="#d9534f" stroke-width="3"/><path d="M181 34v78M142 73h78M142 34l78 78M220 34l-78 78" stroke="#e8a09d" stroke-width="1"/>${tx(181, 88, 40, '？', '', '#1b1b22')}`,
  };

  const css = `
  .hto { position:fixed; inset:0; overflow:hidden; z-index:90; container-type:size; background:radial-gradient(ellipse at 50% 0%, #1b2552 0%, #0b1024 72%); color:#efe6cf; animation:fadein .2s ease both; user-select:none; -webkit-user-select:none; }
  .htoin { height:100%; max-width:520px; margin:0 auto; box-sizing:border-box; display:flex; flex-direction:column; padding:calc(10px + env(safe-area-inset-top)) 16px calc(14px + env(safe-area-inset-bottom)); }
  .htotop { flex:none; display:flex; align-items:center; gap:8px; } .htotop b { flex:1; min-width:0; font-size:15px; color:#d9b45a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .hto button { background:#1d2650; border-color:rgba(217,180,90,.5); color:#f3e3b5; } .hto .htoskip { flex:none; padding:7px 16px; font-size:15px; border-radius:20px; }
  .hto button.pri { background:linear-gradient(180deg,#e2c06a,#b48a2c); border-color:#f3dc95; color:#2a0d16; font-weight:900; }
  .htolive { flex:none; margin-top:8px; padding:6px 10px; border-radius:9px; background:#7a1f2e; color:#fff; font-size:14px; text-align:center; }
  .htopg { flex:1 1 0; min-height:0; overflow-y:auto; display:flex; flex-direction:column; align-items:center; justify-content:safe center; gap:16px; text-align:center; }
  .htopg.in { animation:htoin .28s ease both; }
  @keyframes htoin { from { opacity:0; transform:translateX(calc(24px * var(--dir,1))); } }
  .htoart { flex:none; width:min(100%, 360px, 72cqh); } .htoart > svg { display:block; width:100%; height:auto; } .htoart.ic > svg { width:110px; height:110px; margin:0 auto; }
  .htotx { width:100%; } .htosay { display:flex; align-items:flex-end; gap:6px; text-align:left; } .htoface { flex:none; width:78px; padding:0; border:0; min-height:0; background:none !important; } .htoface svg { display:block; width:100%; }
  .htobub { position:relative; flex:1; min-width:0; background:#fff6dc; color:#2a1d08; border-radius:16px 16px 16px 4px; padding:12px 14px; box-shadow:0 6px 20px rgba(0,0,0,.35); } .htobub .fx-y { color:#a4480a; font-weight:800; } .htobub .fx-r { color:#b3202c; } .htobub .key { color:inherit; } .htobub :is(.fx-g,.fx-b) { color:inherit; }
  .hto :is(.mopen), .htohi .mopen { opacity:0; } .talk .mopen { animation:hmo .32s linear infinite; } .talk .mshut { opacity:0; } @keyframes hmo { 0%,100% { opacity:1; transform:scaleY(1); } 50% { opacity:1; transform:scaleY(.25); } }
  .xgs .eye { animation:heye 4s linear infinite; } @keyframes heye { 0%,94%,100% { transform:none; } 97% { transform:scaleY(.1); } } .xgs .hstar { animation:hpul 1.8s ease-in-out infinite; } .xgs svg :not([transform]) { transform-box:fill-box; transform-origin:center; } .hto .wave { animation:hshk .7s linear infinite; }
  .htoon { display:block; margin-top:8px; }
  .htohi { position:fixed; left:0; right:0; margin:0 auto; top:calc(8px + env(safe-area-inset-top)); width:min(94vw,440px); z-index:75; display:flex; align-items:flex-end; gap:4px; font-size:15px; line-height:1.5; animation:htoin .3s ease both; } .htohi.low { top:auto; bottom:calc(70px + env(safe-area-inset-bottom)); } .htohi .htoface { width:60px; } .htohi .htobub { padding:9px 12px; }
  .htotx h2 { margin:0 0 4px; font-size:19px; color:#7a3b06; } .htotx p { margin:0; font-size:16.5px; line-height:1.6; } .htotx .dim { margin-top:8px; color:#6b5a36; font-size:13px; }
  .htodots { flex:none; display:flex; justify-content:center; gap:7px; padding:10px 0; } .htodots i { width:8px; height:8px; border-radius:50%; background:#3a4678; } .htodots i.on { width:22px; border-radius:5px; background:#d9b45a; }
  .htonav { flex:none; display:flex; gap:10px; } .htonav button { flex:1; padding:13px; font-size:17px; } .htonav button.pri { flex:2; }
  .htols { flex:1 1 0; min-height:0; overflow-y:auto; padding-top:8px; } .htols h3 { margin:14px 0 6px; font-size:14px; color:#d9b45a; } .htols > button { width:100%; }
  .htogr { display:grid; grid-template-columns:repeat(auto-fill,minmax(104px,1fr)); gap:8px; } .htogr button { display:flex; flex-direction:column; align-items:center; gap:5px; padding:9px 4px; font-size:14px; line-height:1.2; }
  .htoart svg text { text-anchor:middle; font-weight:700; }
  .htoart .hf text { font-weight:400; } .htoart .rp { fill:rgba(255,209,102,.45); opacity:0; }
  .htoart svg :not([transform]) { transform-box:fill-box; transform-origin:center; }
  .hto .tapf { animation:htap 1.8s ease-in-out infinite; } .hto .tapf .rp { animation:hrp 1.8s ease-out infinite; }
  @keyframes htap { 0%,30%,75%,100% { transform:translate(7px,10px); } 45%,60% { transform:none; } }
  @keyframes hrp { 0%,42% { opacity:0; transform:scale(.4); } 50% { opacity:1; } 78%,100% { opacity:0; transform:scale(1.7); } }
  .hto .tap2f { animation:htap2 2.6s ease-in-out infinite; } .hto .tap2f .rp { animation:hrp 1.3s ease-out infinite; }
  @keyframes htap2 { 0%,12%,40%,62%,90%,100% { transform:translate(7px,10px); } 22%,30%,72%,80% { transform:none; } }
  .hto .ghost { animation:hghost 2.6s linear infinite; } @keyframes hghost { 0%,22% { opacity:0; } 28%,70% { opacity:.45; } 76%,96% { opacity:1; } 100% { opacity:0; } }
  .hto .lift { animation:hlift 1.8s ease-in-out infinite; } @keyframes hlift { 0%,42%,100% { transform:none; } 55%,85% { transform:translateY(-10px); } }
  .hto .pulse { animation:hpul 1.8s ease-in-out infinite; } @keyframes hpul { 0%,40%,80%,100% { transform:none; } 58% { transform:scale(1.09); } }
  .hto .blink { animation:hbl 1.4s ease-in-out infinite; } @keyframes hbl { 0%,100% { opacity:.25; } 50% { opacity:1; } }
  .hto .glow { animation:hglow 1.6s ease-in-out infinite; } @keyframes hglow { 0%,100% { filter:none; } 50% { filter:drop-shadow(0 0 7px #ffd166); } }
  .hto .fly { animation:hfly 2.2s ease-in-out infinite; } @keyframes hfly { 0% { transform:translateX(-26px); opacity:0; } 25% { opacity:1; } 75% { transform:translateX(30px); opacity:1; } 100% { transform:translateX(44px); opacity:0; } }
  .hto .upf { animation:hupf 2.4s ease-in-out infinite; } @keyframes hupf { 0%,15% { transform:none; opacity:1; } 60%,85% { transform:translateY(-58px); opacity:1; } 100% { transform:translateY(-58px); opacity:0; } }
  .hto .bar1 { animation:hbar1 2.4s ease-in-out infinite; } @keyframes hbar1 { 0%,45% { opacity:1; } 65%,95% { opacity:0; } 100% { opacity:1; } }
  .hto .throw { animation:hthr 2.4s ease-in infinite; } @keyframes hthr { 0%,12% { transform:none; opacity:1; } 25%,42% { transform:translateY(-14px); opacity:1; } 66%,88% { transform:translateY(-76px) scale(.62) rotate(8deg); opacity:1; } 100% { transform:translateY(-76px) scale(.62); opacity:0; } }
  .hto .throwf { animation:hthrf 2.4s ease-in infinite; } @keyframes hthrf { 0%,10%,42% { transform:none; opacity:1; } 60% { transform:translateY(-58px); opacity:1; } 75%,100% { transform:translateY(-58px); opacity:0; } }
  .hto .tilt { animation:htilt 4s ease-in-out infinite; } @keyframes htilt { 0%,100% { transform:none; } 25% { transform:rotate(-12deg) translateX(-7px); } 50% { transform:translateY(-12px); } 75% { transform:rotate(12deg) translateX(7px); } }
  .hto .pan { animation:hpan 4s ease-in-out infinite; } @keyframes hpan { 0%,50%,100% { transform:none; } 25% { transform:translateX(16px); } 75% { transform:translateX(-16px); } }
  .hto .shk { animation:hshk .5s linear infinite; } @keyframes hshk { 0%,100% { transform:none; } 25% { transform:rotate(-7deg); } 75% { transform:rotate(7deg); } }
  .hto .shakep { animation:hshp 1.8s ease-in-out infinite; } @keyframes hshp { 0%,100% { transform:none; } 10%,30%,50% { transform:translateX(-11px) rotate(-7deg); } 20%,40%,60% { transform:translateX(11px) rotate(7deg); } 78% { transform:translateY(-12px) rotate(-3deg); } }
  .hto .turn { animation:hturn 3s ease-in-out infinite; } @keyframes hturn { 0%,20% { transform:none; } 50%,90% { transform:rotate(-90deg); } 100% { transform:none; } }
  .hto .gor { animation:hgor 2.4s ease-in-out infinite; } @keyframes hgor { 0%,15% { transform:none; } 70%,100% { transform:translateX(58px); } } .hto .gol { animation:hgol 2.4s ease-in-out infinite; } @keyframes hgol { 0%,15% { transform:none; } 70%,100% { transform:translateX(-58px); } }
  .hto .drop { animation:hdrop 2.2s ease-in infinite; } @keyframes hdrop { 0% { transform:translateY(-46px); opacity:0; } 30%,90% { transform:none; opacity:1; } 100% { opacity:0; } }
  .hto .flipc .bk { animation:hbk 3s linear infinite; } .hto .flipc .ft { animation:hft 3s linear infinite; } @keyframes hbk { 0%,34%,100% { transform:none; } 42%,92% { transform:scaleX(0); } } @keyframes hft { 0%,42%,92%,100% { transform:scaleX(0); } 50%,86% { transform:none; } }
  .hto .b1 { animation:hb1 3s ease infinite; } .hto .b2 { animation:hb1 3s ease 1s infinite backwards; } @keyframes hb1 { 0%,12% { opacity:0; transform:scale(.6); } 22%,90% { opacity:1; transform:none; } 100% { opacity:0; } }
  .hto .holdf .rp { animation:hhold 3s linear infinite; } @keyframes hhold { 0%,5% { opacity:0; transform:scale(.4); } 15%,90% { opacity:1; transform:scale(1.5); } 100% { opacity:0; } }
  .hto .walk { animation:hwalk 3s ease-in-out infinite; } @keyframes hwalk { 0%,30% { transform:none; } 50%,68% { transform:translateX(62px); } 85%,100% { transform:translate(62px,54px); } }
  .hto .mvp { animation:hmvp 3s ease-in-out infinite; } @keyframes hmvp { 0%,55% { transform:none; } 72%,100% { transform:translate(54px,-54px); } } .hto .mvf { animation:hmvf 3s ease-in-out infinite; } @keyframes hmvf { 0%,20% { transform:none; } 45%,100% { transform:translate(54px,-54px); } } .hto .mvf .rp { animation:hrp 1s ease-out infinite; }
  .hto .ink { stroke-dasharray:100; animation:hink 3s ease-in-out infinite; } @keyframes hink { 0% { stroke-dashoffset:100; } 75%,100% { stroke-dashoffset:0; } }
  .hto .penf { transform-box:view-box; transform-origin:0 0; offset-path:path('${PEN}'); offset-rotate:0deg; animation:hpen 3s ease-in-out infinite; } @keyframes hpen { 0% { offset-distance:0%; } 75%,100% { offset-distance:100%; } }
  @container (min-aspect-ratio: 5/4) {
    .htoin { max-width:900px; padding-top:calc(6px + env(safe-area-inset-top)); padding-bottom:calc(8px + env(safe-area-inset-bottom)); padding-left:calc(16px + env(safe-area-inset-left)); padding-right:calc(16px + env(safe-area-inset-right)); }
    .htopg { flex-direction:row; justify-content:center; gap:26px; text-align:left; } .htoart { width:min(42cqw, 88cqh); flex:none; } .htoart.ic { width:120px; } .htotx { flex:0 1 25em; }
    .htotx h2 { font-size:17px; margin-bottom:2px; } .htotx p { font-size:15px; line-height:1.5; } .htoface { width:62px; } .htodots { padding:5px 0; } .htonav { max-width:460px; width:100%; margin:0 auto; } .htonav button { padding:8px; font-size:15px; }
  }
  @container (max-width: 340px) { .htotx h2 { font-size:17px; } .htotx p { font-size:15px; } .htoface { width:60px; } }
  @media (prefers-reduced-motion: reduce) { .hto .flipc .bk { display:none; } }
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- 看过没有 ----------
  const KEY = 'nmc_howto';
  const U = () => NMC.ui;
  const baseId = id => (NMC.games[id] && NMC.games[id].base) || id;
  let M = null;
  function mem() {
    if (M) return M;
    M = U().LS.get(KEY, null);
    if (!M || typeof M !== 'object') { // 加这个功能之前就玩过的人：主页和玩过的游戏都算看过，不打扰
      M = { home: U().LS.get('nmc_name', '') ? 1 : 0, g: {} }; // met：见过星光没有
      const hist = U().LS.get('nmc_history', []);
      if (Array.isArray(hist)) hist.forEach(x => { if (x && x.game) M.g[baseId(x.game)] = 1; });
      save();
    }
    M.g = M.g || {};
    return M;
  }
  const save = () => U().LS.set(KEY, M);

  // ---------- 翻页 ----------
  const talk = (lines, how) => { if (NMC.sound) NMC.sound.talk(lines, how); };
  const hush = () => { if (NMC.sound) NMC.sound.hush(); };
  function starFace(onTap) { // 点一下星光，她再说一遍
    const b = U().h('button', { class: 'htoface xgs', title: '点一下，再听一遍', 'aria-label': '再听一遍', onclick: onTap }); b.innerHTML = '<svg viewBox="16 14 88 98">' + XG + '</svg>'; return b;
  }
  let mouth = 0; // 字还在往外冒，或者声音还在响：嘴就动着
  setInterval(() => { const on = Date.now() < mouth || !!(NMC.sound && NMC.sound.talking); document.querySelectorAll('.hto, .htohi').forEach(e => e.classList.toggle('talk', on)); }, 150);
  const plainLen = t => t.replace(/\{[a-z]+:|\}/g, '').length;
  const opened = () => document.querySelector('.hto');
  function art(k, speak) {
    const el = U().h('div', { class: 'htoart' + (k === 'hello' ? ' xgs' : ''), 'aria-hidden': 'true', onclick: k === 'hello' ? speak : null });
    el.innerHTML = '<svg viewBox="0 0 240 150">' + SC[k]() + '</svg>'; // 全是上面写死的图形，没有玩家输入
    return el;
  }
  // pages: [{art, title, text, note}]；onEnd 看完或跳过都会调用
  function play(title, pages, o) {
    const { h, rt } = U();
    if (opened()) opened().remove();
    let i = 0;
    const pg = h('div', { class: 'htopg' }), dots = h('div', { class: 'htodots' }, pages.length > 1 ? pages.map(() => h('i')) : null);
    const prev = h('button', { text: '上一页', onclick: () => go(-1) }), next = h('button', { class: 'pri', onclick: () => go(1) });
    const end = () => { ov.remove(); hush(); if (o.onEnd) o.onEnd(); };
    const speak = () => { mouth = Date.now() + plainLen(pages[i].text) * 28; talk(pages[i].say); };
    const go = d => { if (i + d >= pages.length) return end(); if (i + d < 0) return; i += d; draw(d); };
    function draw(d) {
      const p = pages[i];
      pg.replaceChildren(p.icon ? h('div', { class: 'htoart ic' }, NMC.art(p.icon, 110)) : art(p.art, speak),
        h('div', { class: 'htotx' }, h('div', { class: 'htosay' }, p.art === 'hello' ? null : starFace(speak), h('div', { class: 'htobub' }, h('h2', { text: p.title }), h('p', null, rt(p.text, true)), p.note ? h('div', { class: 'dim', text: p.note }) : null))));
      pg.scrollTop = 0; pg.style.setProperty('--dir', d); pg.classList.remove('in'); void pg.offsetWidth; pg.classList.add('in');
      [...dots.children].forEach((x, k) => x.classList.toggle('on', k === i));
      prev.style.visibility = i ? '' : 'hidden';
      next.textContent = i < pages.length - 1 ? '下一页' : o.done || '知道了';
      speak();
    }
    const ov = h('div', { class: 'hto', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div', { class: 'htoin' },
      h('div', { class: 'htotop' }, o.quit ? h('button', { class: 'htoskip exitb', text: '退出', title: '不玩了，离开这局', onclick: o.quit }) : null, h('b', { text: title }), NMC.sound ? NMC.sound.toggleBtn('htoskip') : null, h('button', { class: 'htoskip', text: o.back ? '返回' : '跳过', onclick: end })), pg, dots, h('div', { class: 'htonav' }, prev, next)));
    // 左右滑翻页（整页转了90度时方向跟着换）；往上滑留给全屏
    let t0 = null;
    pg.addEventListener('touchstart', e => { t0 = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    pg.addEventListener('touchend', e => {
      if (!t0) return; const c = e.changedTouches[0], dx = c.clientX - t0[0], dy = c.clientY - t0[1]; t0 = null;
      const rot = document.documentElement.classList.contains('mxrot'), side = rot ? dy : dx, other = rot ? dx : dy;
      if (Math.abs(side) < 45 || Math.abs(side) < Math.abs(other) * 1.4) return;
      if (side > 0) go(-1); else if (i < pages.length - 1) go(1); // 最后一页滑动不关闭，免得误关
    }, { passive: true });
    document.body.appendChild(ov);
    draw(1);
  }
  const conv = c => ({ art: c[0], title: c[1], text: c[2], say: pageSay(c) });

  function playHome(o) {
    play('星光带你逛一圈', (o.link ? JOIN : HOME).map(conv), { done: o.link ? '去填昵称' : '开始玩', back: o.back, onEnd: () => { mem().home = mem().met = 1; save(); if (o.onEnd) o.onEnd(); } });
  }
  function gameName(id) { const q = NMC.QUICK && NMC.QUICK[id]; return q ? q.name : NMC.games[id].name.replace(/（.*/, ''); }
  function playGame(id, o) {
    const g = G[id]; if (!g) return;
    const skipLook = o.auto && mem().look; // 看四周的办法每桌都一样，自动弹出时只教一次
    const pages = [{ icon: NMC.GUIDE[id] && NMC.GUIDE[id].icon, title: gameName(id), text: INTRO + g.goal, say: goalSay(g) }].concat(g.c.map(conv), g.look && !skipLook ? [conv(LOOK)] : []);
    pages[pages.length - 1].note = '完整规则在对局里随时能看，点“规则”、📖 或 ⋯。';
    play(gameName(id) + ' · 操作指南', pages, { back: o.back, done: o.done, quit: o.quit, onEnd: () => { const m = mem(); m.g[id] = m.met = 1; if (g.look) m.look = 1; save(); if (o.onEnd) o.onEnd(); } });
  }

  // ---------- 回顾 ----------
  function list(cats, top) {
    const { h } = U();
    if (opened()) opened().remove();
    const again = () => { const l = opened(), y = l ? l.querySelector('.htols').scrollTop : 0; return () => list(cats, y); };
    const box = h('div', { class: 'htols' }, h('button', { class: 'pri', text: '🏠 主页怎么用', onclick: () => playHome({ back: true, onEnd: again() }) }),
      cats.map(c => [h('h3', { text: c[0] }), h('div', { class: 'htogr' }, c[1].filter(id => G[id]).map(id => h('button', { 'data-id': id, onclick: () => playGame(id, { back: true, onEnd: again() }) }, NMC.art(NMC.GUIDE[id].icon, 40), h('span', { text: gameName(id) }))))]));
    const ov = h('div', { class: 'hto', role: 'dialog', 'aria-modal': 'true', 'aria-label': '操作指南' }, h('div', { class: 'htoin' }, h('div', { class: 'htotop' }, h('b', { text: '🌟 想听星光讲哪个？' }), h('button', { class: 'htoskip', text: '关闭', onclick: () => { ov.remove(); hush(); } })), box));
    document.body.appendChild(ov);
    if (top === undefined) talk(say('list'));
    if (top) box.scrollTop = top;
  }

  // ---------- 打招呼 ----------
  // 不挡操作的小气泡，点一下马上收起，不点的话几秒后自己收起。浏览器还不让出声时一直等着，开口了才开始算时间
  function hi(k, ms) {
    if (opened()) return;
    bye();
    const { h, rt } = U(), t = HI[k][Math.floor(Math.random() * HI[k].length)], name = U().LS.get('nmc_name', '');
    const text = (name ? name.replace(/[{}]/g, '') + '，' : '') + t;
    const off = NMC.sound && NMC.sound.mode !== 'all', speak = how => { mouth = Date.now() + plainLen(text) * 28; talk(spoken(t), how); };
    const el = h('div', { class: 'htohi' + (k === 'game' ? '' : ' low'), role: 'status', onclick: bye }, starFace(e => { e.stopPropagation(); speak('cut'); }), h('div', { class: 'htobub' }, rt(text, true), off ? h('button', { class: 'htoon', text: '🔇 我被静音了，点这里打开', onclick: e => { NMC.sound.setMode('all'); e.target.remove(); e.stopPropagation(); speak('cut'); } }) : null));
    document.body.appendChild(el); speak('soft');
    const wait = () => { if (el.isConnected) el._t = setTimeout(() => el.remove(), ms); };
    if (NMC.sound && !off) NMC.sound.onReady(wait); else wait();
  }
  function bye() { const e = document.querySelector('.htohi'); if (e) { clearTimeout(e._t); e.remove(); } }

  let greeted = false, room = null, live = false; // 这次打开网页打过招呼没有；正在哪款游戏的房间里；开局了没有
  const known = id0 => { const id = baseId(id0); return !G[id] || !!mem().g[id]; };
  const tellLive = () => { const o = opened(); if (o && !o.querySelector('.htolive')) { o.querySelector('.htotop').after(U().h('div', { class: 'htolive', text: SAY.live })); talk(say('live'), 'add'); } };
  // 第一次玩：先演完整的开场，露出后面时星光正好开讲，讲完（或跳过）才叫 then。演出时画面还是原来那页，牌局没开始，谁都不会被催
  let course = 0; // 正在上第几课；中途退出就作废，演了一半的开场收场时不会再把讲解打开
  function lesson(id0, show, done, quit, then) {
    const no = ++course;
    const go = () => { if (no !== course) return; bye(); if (opened()) opened().remove(); playGame(baseId(id0), { auto: true, done, quit, onEnd: then }); if (live) tellLive(); };
    if (!NMC.intro || !NMC.intro.play(show, { onReveal: go })) go();
  }
  NMC.howto = {
    // 主页打开时。第一次来：星光自我介绍，带着逛一圈；来过的人：打个招呼。link：从朋友的房间链接进来
    home(link) {
      room = null; live = false; bye();
      if (opened()) return;
      if (!mem().home) return playHome({ link });
      if (greeted) return;
      greeted = true;
      if (!mem().met) { mem().met = 1; save(); hi('met', 9000); } else hi('home', 5000);
    },
    known,
    get busy() { return !!opened(); },
    // 一台手机玩（传着玩、单人测试）：点了开始，第一次玩就先上课再开局；玩过的直接开局
    before(id0, show, quit, then) { if (known(id0)) return then(false); live = false; lesson(id0, show, '开始玩', quit, () => then(true)); },
    // 进入设置页或房间。房间里反正要等人，第一次玩的人趁这时看开场、听讲解，熟手不用等他；玩过的只打个招呼。
    // learn(true/false)：开始听、听完了，告诉房主
    game(id0, show, quit, learn) {
      const id = baseId(id0); if (room === id) return;
      room = id; greeted = true; live = false;
      if (!learn || known(id0)) return hi('game', 5000);
      learn(true); lesson(id0, show, null, quit, () => learn(false));
    },
    // 开局了：招呼收起来；还在听讲解的提醒一声，不强行关掉
    live() { live = true; bye(); tellLive(); },
    // 离开对局或房间：开场、讲解一起收掉，不算听完
    leave() { course++; room = null; live = false; if (NMC.intro) NMC.intro.stop(); bye(); if (opened()) opened().remove(); hush(); },
    show: id => playGame(baseId(id), { back: true }), // 对局中途也能翻看；这时有新的主持词，会接在她正说的那句后面
    has: id => !!G[baseId(id)],
    list,
  };
})(typeof window !== 'undefined' ? window : globalThis);
