# 自然语音包：来源与许可

全部是免费开源组件，在浏览器本地运行，不调用任何在线服务。`.gz` 文件是原文件用 gzip 压缩的结果。

| 文件 | 来源 | 许可 |
| --- | --- | --- |
| `encoder.onnx.gz`、`estimator.onnx.gz` | Matcha-TTS 中英声学模型，ModelScope `dengcunqin/matcha_tts_zh_en_20251010`，取自 npm `ptmaker-tts-zh-en@1.1.0` 的 int8 版 | Apache-2.0 |
| `vocoder.onnx.gz` | vocos-16khz-univ 声码器，同一来源，取自 npm `ptmaker-tts-vocos-16k@1.1.0` 的 int8 版 | Apache-2.0 |
| `dict.json.gz` | 由上面声学模型包里的 `lexicon.txt`、`tokens.txt`、`split.json` 合并而成（没有使用其中 GPL 许可的英文词典） | Apache-2.0 |
| `ort.wasm.min.js`、`ort.wasm.gz` | ONNX Runtime Web 1.17.3（npm `onnxruntime-web`），Microsoft | MIT |

Apache-2.0 全文见同目录 `LICENSE-APACHE.txt`，MIT 全文见 `LICENSE-ONNXRUNTIME.txt`。
