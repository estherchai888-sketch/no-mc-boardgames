// 文字 -> 拼音记号。词典里的多字词优先（最长匹配），多音字和变调在这里补。
// 录音工具和 test/voice.js 共用。
(function (root) {
  // 桌游里常见、词典没有或读错的词
  const FIX = {
    '出局了': 'chu1 ju2 le5', '出局': 'chu1 ju2', '平票': 'ping2 piao4', '弃票': 'qi4 piao4', '得分': 'de2 fen1', '还有': 'hai2 you3',
    '两个': 'liang3 ge4', '都是': 'dou1 shi4', '大家都': 'da4 jia1 dou1', '好了': 'hao3 le5', '了': 'le5', '的': 'de5', '地下': 'di4 xia4',
    '选得': 'xuan3 de5', '数子': 'shu3 zi3', '落石': 'luo4 shi2', '亮明了': 'liang4 ming2 le5', '抢到': 'qiang3 dao4', '玩得': 'wan2 de5',
    // 口语里的轻声、口语音（听写要念准）
    '咳嗽': 'ke2 sou5', '抽屉': 'chou1 ti5', '玫瑰': 'mei2 gui5', '骆驼': 'luo4 tuo5', '馄饨': 'hun2 tun5', '胳膊': 'ge1 bo5', '嚼口香糖': 'jiao2 kou3 xiang1 tang2', '剥鸡蛋': 'bao1 ji1 dan4',
    '嘴巴': 'zui3 ba5', '蘑菇': 'mo2 gu5', '窟窿': 'ku1 long5', '衣服': 'yi1 fu5', '头发': 'tou2 fa5', '簸箕': 'bo4 ji5', '一会儿': 'yi2 hui4 er5',
  };
  const PUN = { '，': ',', '。': '.', '！': '!', '？': '?' };
  const tone = p => p.slice(-1);
  function make(dict) {
    const lex = new Map(); let max = 1;
    const put = (w, p) => { lex.set(w, p); if (w.length > max) max = w.length; };
    dict.lexicon.split('\n').forEach(l => { const k = l.indexOf(' '); if (k > 0 && !lex.has(l.slice(0, k))) put(l.slice(0, k), l.slice(k + 1).split(' ')); });
    Object.keys(FIX).forEach(w => put(w, FIX[w].split(' ')));
    max = Math.min(max, 10);
    function phones(text) {
      const out = []; // [拼音, 原字, 是否单字]
      for (let i = 0; i < text.length;) {
        const ch = text[i];
        if (PUN[ch]) { out.push([PUN[ch], ch, false]); i++; continue; }
        if (ch === '…') { out.push([',', ch, false], ['…', ch, false]); while (text[i] === '…') i++; continue; }
        let n = Math.min(max, text.length - i), w = null;
        for (; n > 0; n--) { w = text.substr(i, n); if (lex.has(w)) break; w = null; }
        if (!w) { i++; continue; } // 不认识的字符直接跳过
        const ps = lex.get(w); ps.forEach((p, k) => out.push([p, w[k] || '', n === 1])); i += n;
      }
      // 单独出现的“一”“不”按后面的声调变调；数字、序号里的“一”不变
      for (let k = 0; k < out.length; k++) {
        const [, c, single] = out[k]; if (!single || !out[k + 1]) continue;
        const nx = out[k + 1], pv = out[k - 1], t = tone(nx[0]);
        if (c === '不' && t === '4') out[k][0] = 'bu2';
        if (c === '一' && /\d/.test(t) && !/[零一二三四五六七八九十百第号楼点]/.test(nx[1]) && !(pv && /[零一二三四五六七八九十第点]/.test(pv[1]))) out[k][0] = t === '4' || nx[1] === '个' ? 'yi2' : 'yi4';
      }
      return out.map(x => x[0]);
    }
    const ids = text => phones(text).map(p => dict.tokens[p]).filter(x => x !== undefined);
    return { phones, ids };
  }
  root.NMCG2P = { make };
  if (typeof module !== 'undefined') module.exports = root.NMCG2P;
})(typeof self !== 'undefined' ? self : globalThis);
