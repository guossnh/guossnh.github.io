# 字里有光

直接用浏览器打开 `index.html`，或访问网站的 `/hanzi-game/` 路径。不需要安装依赖。

## 添加汉字

编辑同文件夹中的 `words.js`，在数组中添加一项：

```js
{ id: '田', phrase: '田地', sentence: '田地里长出了小苗。', picture: '🌱' },
```

`id` 为单个汉字且不要重复；`phrase` 应包含这个字；`picture` 为认识阶段和答对后显示的图案。已经认识的字添加 `familiar: true`。字库请至少保留三个不同的字。

每轮认识三个字，再练习六次。优先选择两个还没练习过的字，再根据重试情况、连续答对次数和距离上次练习的轮数安排复习。可选择听音找字、看图找字或汉字拼词。练习进度沿用当前浏览器的 hanzi-light-v1 数据，刷新后点“继续上次练习”。贴纸册汇总同一网站下的识字和数数星星。两个游戏都需要同级 kids 文件夹中的共享样式和脚本。

读字、读题、重试提示和鼓励语播放时，下一步、重听和答题按钮暂时禁用，结束后恢复。关闭声音、播放失败或加载超时会解除锁定，音频不可用时由家长协助朗读。

原有的 101 段音频使用微软晓晓语音，新增的 204 段音频使用 macOS Tingting。网页播放静态 MP3，音频失败时显示给家长的朗读提示。

## 更新配音

如需统一换成微软晓晓语音，添加汉字或修改 `voice-lines.js` 文案后，在项目根目录运行：

```sh
python3 -m venv /tmp/hanzi-voice-env
/tmp/hanzi-voice-env/bin/pip install edge-tts==7.2.8
/tmp/hanzi-voice-env/bin/python hanzi-game/generate-audio.py
```

生成步骤需要网络和 Node.js，通过 [edge-tts](https://github.com/rany2/edge-tts) 使用微软 Edge 在线语音服务。脚本根据文案、声音和语速生成文件名，跳过已有音频，只在全部成功后更新 `audio-manifest.js`。发布时带上字库、文案、音频索引及 `audio/` 文件夹。改音色或语速会生成新的文件；旧音频不会自动删除。
