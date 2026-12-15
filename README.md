# 孔子问答 · 我来问

在同一处「我来问」里，输入原句、篇名或日常困惑，先听原典，再按需提问。桌面 3D 竹简同步展示命中的原文或夫子的文言拟答。

[三分钟课堂演示与算法说明](docs/多媒体课设演示.md) · [原典资料来源](docs/资料来源说明.md)

## 启动

建议使用 Python 3.11+、Node.js 22.12+ 和桌面 Chrome，浏览器窗口宽度至少 1100px。首次安装依赖需要网络。音频、字体、原典及山水背景随项目提供。本地查阅、朗读和赏卷无需模型密钥或外网。

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cd frontend
npm ci
npm run build
cd ..
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

打开 http://127.0.0.1:8000 。前端开发时可另开终端在 `frontend` 下运行 `npm run dev`，由 Vite 代理本地接口。

## 从原典到提问

1. 输入时浏览器就会搜索，无需按 Enter。试试“学而不思则罔是什么意思”“为政篇第十五章”“玉不琢”或“朋友做错了事，我该不该直说？”。也可点示例或竹简下的「问这句」，修改输入再决定是否提交。
2. 点出处旁的箭头切换结果，点「展开原文」可读完整章段和已有的项目释义。长段只在竹简上展示命中位置附近的 120 个汉字。「查看底本」会打开外部资料链接，需要网络。
3. 「朗读原文」播放当前章段。27 章自带本机 MP3，其他内容通过浏览器的本地中文语音朗读。若没有可用语音，请在操作系统中安装普通话语音，重启浏览器。合成朗读可能有多音字和断句误差。换条目或修改输入会停止朗读。
4. 点「问夫子」「追问」或按 Enter 提交。Shift + Enter 换行，每问最多 120 字。首次单独说“你好啊”等常见问候时，本机直接回应，可对照《论语·学而篇》并朗读。带具体问题的开场和后续追问使用在线模型。可「直接看完」或「重放落字」，有匹配的引文时可「对照原文」。取消或失败会保留输入和本地命中项。
5. 用「上一问」「下一问」回看，接着问会沿用当前页之前的对话线索。「重新问」清空会话。对话只存在当前页面内存中，刷新清空。

点「全屏」用于投影。拖动竹简或聚焦后用方向键旋转，双击或按 Home 复位。放大赏卷后可用滚轮缩放，Esc 退出。显示原典时，画布聚焦后按空格朗读或停止。没有 WebGL 2 时显示竖排文字。

### 离线资料

前端构建时载入 `data/passages.json`，包含《论语》512 章、《史记》36 段、《礼记》20 段。按书名、篇名、章段号和忽略标点的原文匹配，也支持少量人工整理的主题词。主题关联存在局限，未命中可以改用书名或原句。检索本身没有后台请求。离线使用时仍需在电脑上启动本地网页服务。

### 模型配置

在项目根目录的 `.env` 中设置以下变量。后端会在每次提问时重新读取，进程环境变量优先。密钥只放在后端，勿写入前端或提交至仓库。

| 变量 | 用途 |
| --- | --- |
| `DEEPSEEK_API_KEY` | 模型服务密钥 |
| `DEEPSEEK_BASE_URL` | 默认 `https://api.deepseek.com`，也可指定兼容服务的 API 根路径，程序会追加 `/chat/completions` |
| `DEEPSEEK_MODEL` | 账户可用的模型名称，需支持 JSON 对象输出 |

只有主动提交后，后端才将本次问题、沿当前分支最近三轮对话和候选引文发送给配置的模型服务。请勿输入隐私信息。若界面上有检索结果，前端一并提交当前记录的编号和命中位置，由后端从本地原文提取相关句子。模型通过编号选用引文。无效编号不会显示为原典。接口面向本机课堂展示，请保持服务绑定在 `127.0.0.1`。

## 素材与验证

- `data/excerpts.json` 维护 29 条候选引文。后端启动时逐条核对原典。FastAPI 提供 `GET /api/health` 和 `POST /api/inquiry`。
- `frontend/src/lesson` 处理本地检索、朗读与提问，`scroll` 下的 Three.js 场景与字模缓存由原文和拟答共用。前端使用 Vue 3、TypeScript 和 @fontsource/ma-shan-zheng。
- 仅重新制作 27 章预录音时才需 FFmpeg 和独立 Python 环境，安装 `edge-tts==7.4.2` 后执行 `python -m scripts.render_readings`。此命令将这 27 章公开原文送往在线合成服务，覆盖 `frontend/public/audio` 下的 MP3，之后需重新构建前端。

在仓库根目录运行测试。浏览器检查需要本机服务、Chrome 和 Playwright。若端口不是 8000，设置 `QA_PORT`。模型应答使用固定测试数据，离线检查会阻止模型及外站请求。

```sh
python -m pytest backend -q
node --experimental-strip-types --test frontend/inquiry.test.mjs
python -m pip install playwright
python scripts/reading_qa.py
python scripts/scroll_qa.py
python scripts/inquiry_qa.py
```
