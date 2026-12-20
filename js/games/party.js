// 多人安静区（3-10人，推荐6-10人）：所有操作都在自己手机上完成，不需要说话。
(function (root) {
  const NMC = root.NMC;
  const R = NMC.rng;
  const bar = (k, max) => '{bar:' + k + '/' + max + '}';

  function base(id, names, rounds) {
    return { game: id, n: names.length, names: names.slice(), log: [], priv: {}, over: false, result: null, score: Array(names.length).fill(0), round: 0, rounds, last: null };
  }
  function finish(st, reason) {
    const best = Math.max(...st.score);
    const winners = [...Array(st.n).keys()].filter(s => st.score[s] === best);
    st.over = true;
    st.result = { winnerLabel: winners.length === st.n ? '平局' : winners.map(w => NMC.seatName(st, w)).join('、') + ' 胜', reason, winners,
      score: st.score.map((_, i) => (winners.includes(i) ? 1 : 0)),
      lines: [...Array(st.n).keys()].sort((a, b) => st.score[b] - st.score[a]).map(i => (i + 1) + '号 ' + st.names[i] + '：' + st.score[i] + '分') };
    NMC.newPhase(st, 'over', { kind: 'public', label: '对局结束', seconds: 0 });
    NMC.pub(st, '{glow:对局结束：' + st.result.winnerLabel + '}');
  }
  const board = st => [...Array(st.n).keys()].map(s => ({ seat: s, name: NMC.seatName(st, s), alive: true,
    tags: [st.score[s] + '分'].concat(st.phase.key === 'pick' ? [st.phase.acts[s] ? '已选' : '思考中'] : []) }));

  // ---------- 默契大考验：猜大多数人会选什么 ----------
  const QS = [
    ['最好吃的水果', '西瓜', '草莓', '芒果', '榴莲'], ['周末最想做的事', '睡懒觉', '出去玩', '打游戏', '追剧'],
    ['最受欢迎的宠物', '猫', '狗', '仓鼠', '金鱼'], ['早餐首选', '包子', '油条豆浆', '面包牛奶', '粥'],
    ['夏天必备', '空调', '冰淇淋', '西瓜', '防晒霜'], ['最想拥有的超能力', '隐身', '飞行', '读心', '瞬间移动'],
    ['火锅必点', '肥牛', '毛肚', '虾滑', '土豆片'], ['最怕的东西', '蟑螂', '蛇', '打针', '考试'],
    ['最常用的手机软件', '微信', '抖音', '淘宝', '地图'], ['旅行最想去', '海边', '雪山', '古镇', '大城市'],
    ['奶茶加什么', '珍珠', '椰果', '布丁', '什么都不加'], ['最好看的颜色', '蓝色', '红色', '黑色', '粉色'],
    ['下雨天最适合', '睡觉', '看电影', '吃火锅', '发呆'], ['最难早起的季节', '春天', '夏天', '秋天', '冬天'],
    ['过年最期待', '红包', '年夜饭', '放假', '烟花'], ['最经典的零食', '薯片', '辣条', '巧克力', '瓜子'],
    ['最想养的动物', '熊猫', '企鹅', '考拉', '柯基'], ['最好听的乐器', '钢琴', '吉他', '小提琴', '古筝'],
    ['最实用的家电', '冰箱', '洗衣机', '空调', '扫地机器人'], ['最喜欢的天气', '晴天', '阴天', '下雪', '小雨'],
    ['面条怎么吃', '拉面', '炸酱面', '螺蛳粉', '方便面'], ['最好的交通工具', '高铁', '飞机', '自驾', '自行车'],
    ['最常见的生日愿望', '发财', '健康', '变瘦', '脱单'], ['看电影必备', '爆米花', '可乐', '纸巾', '好朋友'],
    ['最萌的卡通形象', '皮卡丘', '哆啦A梦', '小黄人', 'Hello Kitty'], ['最有用的发明', '电', '互联网', '手机', '轮子'],
    ['最想住在', '海边别墅', '山里小屋', '市中心公寓', '乡下大院'], ['最常说的口头禅', '随便', '都行', '哈哈哈', '真的假的'],
    ['熬夜最常干', '刷手机', '打游戏', '追剧', '吃夜宵'], ['最难吃的蔬菜', '苦瓜', '香菜', '芹菜', '胡萝卜'],
    ['理想的周五晚上', '聚餐', '宅家', 'KTV', '早睡'], ['最受欢迎的运动', '羽毛球', '篮球', '跑步', '游泳'],
    ['最想穿越到', '唐朝', '宋朝', '未来100年', '恐龙时代'], ['最治愈的声音', '雨声', '海浪', '猫呼噜', '下课铃'],
    ['冬天必备', '暖宝宝', '火锅', '围巾', '被窝'], ['最好吃的饺子馅', '猪肉白菜', '韭菜鸡蛋', '三鲜', '玉米'],
    ['小时候最想当', '科学家', '老师', '医生', '宇航员'], ['最想收到的礼物', '红包', '手机', '鲜花', '亲手做的'],
    ['最常丢的东西', '钥匙', '耳机', '雨伞', '充电器'], ['最适合拍照的地方', '海边', '花田', '咖啡馆', '老街'],
    ['最爱的甜品', '蛋糕', '冰淇淋', '双皮奶', '布丁'], ['最想学会', '做饭', '游泳', '一门外语', '乐器'],
    ['最不想做的家务', '洗碗', '拖地', '洗衣服', '倒垃圾'], ['最有安全感的东西', '存款', '家人', '被窝', '满电的手机'],
    ['最好喝的饮料', '可乐', '奶茶', '果汁', '白开水'], ['最喜欢的节日', '春节', '中秋', '生日', '国庆'],
  ];
  const M = { id: 'moqi', name: '默契大考验', min: 3, max: 10, party: true,
    desc: '每轮一个问题四个选项。不是选你喜欢的，而是猜大多数人会选哪个。和你选一样的人越多，你得分越多。' };
  M.setup = function (names) {
    const st = base('moqi', names, 8);
    st.qs = R.shuffle(QS).slice(0, 8);
    NMC.pub(st, '对局开始：共8题。猜{y:大多数人}会选什么！');
    next(st);
    return st;
  };
  function next(st) {
    if (st.round >= st.rounds) return finish(st, '8题结束，分高者胜');
    st.q = st.qs[st.round]; st.round++;
    NMC.newPhase(st, 'pick', { label: '第' + st.round + '/8题 · ' + st.q[0], seconds: 25, endEarly: 'all' });
  }
  M.activeSeats = st => [...Array(st.n).keys()];
  M.board = board;
  M.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', open: true };
    if (st.over) return v;
    if (ph.key === 'pick') {
      v.info = [];
      v.canAct = true;
      v.hint = '{big:' + st.q[0] + '？}\n猜猜{y:大多数人}会选哪个。和你选一样的人越多，得分越多。';
      v.options = [1, 2, 3, 4].map(i => ({ id: 'o' + i, label: st.q[i] }));
    } else v.hint = (st.last || []).join('\n');
    v.earlyLabel = '下一题';
    return v;
  };
  M.act = (st, s, ids) => { st.phase.acts[s] = ids; return null; };
  M.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'show') return next(st);
    const pick = [...Array(st.n).keys()].map(s => (ph.acts[s] ? +ph.acts[s][0].slice(1) : 0));
    const cnt = [0, 0, 0, 0, 0];
    pick.forEach(p => cnt[p]++);
    const top = Math.max(...cnt.slice(1));
    pick.forEach((p, s) => { if (p) st.score[s] += cnt[p] - 1; });
    st.last = ['{y:' + st.q[0] + '}'].concat([1, 2, 3, 4].map(i => bar(cnt[i], st.n) + cnt[i] + '人　' + (cnt[i] === top && top > 0 ? '{glow:' + st.q[i] + '}' : st.q[i])));
    NMC.pub(st, '第' + st.round + '题「' + st.q[0] + '」最多人选：{y:' + [1, 2, 3, 4].filter(i => cnt[i] === top).map(i => st.q[i]).join('、') + '}（' + top + '人）');
    if (cnt[0]) NMC.pub(st, cnt[0] + '人超时没选');
    NMC.newPhase(st, 'show', { kind: 'public', label: '第' + st.round + '题结果', seconds: 15, endEarly: 'consensus' });
  };
  NMC.register(M);

  // ---------- 独一无二：选一个数字，没人和你撞就得这么多分 ----------
  const U = { id: 'unique', name: '独一无二', min: 3, max: 10, party: true,
    desc: '每轮每人偷偷选1到10里的一个数字。没人和你选一样，你就得这么多分；撞了就白选。大家都想要10，可是……' };
  U.setup = function (names) {
    const st = base('unique', names, 8);
    NMC.pub(st, '对局开始：共8轮。数字越大分越高，但撞了就是0分。');
    nextU(st);
    return st;
  };
  function nextU(st) {
    if (st.round >= st.rounds) return finish(st, '8轮结束，分高者胜');
    st.round++;
    NMC.newPhase(st, 'pick', { label: '第' + st.round + '/8轮 · 选一个数字', seconds: 25, endEarly: 'all' });
  }
  U.activeSeats = st => [...Array(st.n).keys()];
  U.board = board;
  U.view = function (st, s) {
    const ph = st.phase;
    const v = { title: ph.label, info: [], options: [], pick: 1, canAct: false, locked: ph.acts[s] !== undefined, selected: ph.acts[s] || null, hint: '', open: true };
    if (st.over) return v;
    if (ph.key === 'pick') {
      v.canAct = true;
      v.hint = '选一个数字。只有你选了它，你才得分。';
      v.options = [...Array(10).keys()].map(i => ({ id: 'n' + (i + 1), label: '选 ' + (i + 1), card: { k: 'num', name: '', big: String(i + 1) } }));
    } else v.hint = (st.last || []).join('\n');
    v.earlyLabel = '下一轮';
    return v;
  };
  U.act = (st, s, ids) => { st.phase.acts[s] = ids; return null; };
  U.endPhase = function (st) {
    const ph = st.phase;
    if (st.over) return;
    if (ph.key === 'show') return nextU(st);
    const pick = [...Array(st.n).keys()].map(s => (ph.acts[s] ? +ph.acts[s][0].slice(1) : 0));
    const who = {};
    pick.forEach((p, s) => { if (p) (who[p] = who[p] || []).push(s); });
    const lines = [];
    for (let k = 10; k >= 1; k--) {
      const w = who[k] || [];
      if (!w.length) continue;
      const names = w.map(s => NMC.seatShort(s)).join(' ');
      if (w.length === 1) { st.score[w[0]] += k; lines.push('{g:' + k + '}　' + names + ' {glow:+' + k + '}'); }
      else lines.push('{d:' + k + '}　' + names + ' {r:撞了}');
    }
    st.last = ['第' + st.round + '轮：'].concat(lines);
    NMC.pub(st, '第' + st.round + '轮：' + (Object.keys(who).filter(k => who[k].length === 1).sort((a, b) => b - a).map(k => NMC.seatShort(who[k][0]) + '得' + k).join('，') || '{shake:全员撞车，没人得分}'));
    NMC.newPhase(st, 'show', { kind: 'public', label: '第' + st.round + '轮结果', seconds: 15, endEarly: 'consensus' });
  };
  NMC.register(U);
})(typeof window !== 'undefined' ? window : globalThis);
