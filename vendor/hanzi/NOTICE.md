# 笔顺动画（提笔忘字公布正确写法时用）

- `hanzi-writer.min.js`：[hanzi-writer](https://github.com/chanind/hanzi-writer) 3.7.3，MIT 许可，见 `LICENSE-hanzi-writer.txt`。
- `chars.json`：从 [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) 2.0.1 里只取了题库用到的字，没有改动字形数据。数据来自 Make Me a Hanzi / Arphic 字体，Arphic Public License，见 `ARPHICPL.TXT`。

题库（`js/words_draw.js`）加了新字，要把对应的字补进 `chars.json`，否则那个字只显示系统字体，没有笔顺动画。

# 自动判字（提笔忘字）

- `hz.hzmodel`：[HanScribe](https://github.com/peterolson/hanscribe) 的手写识别模型（4层 BiLSTM，12361字），取自 npm 包 `@startsi/handwriting-model` 0.1.1，MIT 许可，见 `LICENSE-hanscribe.txt`，未改动。
- `hw.worker.js`：推理代码，取自 npm 包 `@startsi/vue-handwriting` 0.1.2 里内嵌的后台线程脚本，MIT 许可，未改动。
- `similar.json`：常见错字的标准笔画中线，取自 hanzi-writer-data 2.0.1，Arphic Public License，只取了 medians。题库加了新的错字（`bad`）要一起补进来。

# 机器人的简笔画（`js/doodles.js`）

挑选、缩放自 Google [Quick, Draw! 数据集](https://github.com/googlecreativelab/quickdraw-dataset)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。
