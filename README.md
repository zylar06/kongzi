# 孔子问答 · 孔门听讲

面向 PC 投影的《论语》互动听讲。五课涵盖问行、问仁、问孝、问政和问君子。13 位提问人带来 15 段对话。选「问行」并点「连听三人」，听子路、冉有先后发问，公西华接着追问。拖动波形时，角色、字幕和三维竹简随声音同步切换。

[三分钟课堂演示与算法说明](docs/多媒体课设演示.md) · [原典资料来源](docs/资料来源说明.md)

## 启动

建议使用 Python 3.11+、Node.js 22.12+ 和桌面 Chrome，浏览器窗口宽度至少 1100px。首次安装依赖需要网络。音频、字体、原典及画卷随项目提供，无需模型、密钥、向量索引或数据库。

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

## 听讲

- 点「全屏听讲」用于投影。鼠标拖动竹简旋转，点放大图标进入赏卷模式。画布聚焦后可用方向键旋转、Home 复位、空格播放或暂停。Esc 退出赏卷。没有 WebGL 2 时显示竖排原文。
- 点「猜一猜」，根据提问人选择你认为最贴近夫子回答的意思。到答语开始时，竹简恢复原文并高亮节选。也可直接点「听问答」。
- 点「我来配音」，选提问人或夫子，每条最多 8 秒。两人轮流录完再点「听问答」。录夫子的长句时在标点处稍停，方便系统估计分句位置。录音只存于本页内存。子路和冉有的相同问句共用配音，切换主题或刷新会清空本课录音。「恢复示范音」清除当前音轨涉及的录音，连听时会清除全课录音。
- 「连听三人」会从本课第一问开始播放。可用耳机听提问人与夫子的方位变化。点击角色可回到单段模式。「对照三段答语」可展开解读并逐一查看出处。
- 「音画实验」提供分句间隔、弱音检测与画卷边缘提取。点篇名可查阅原文，整章朗读使用随项目提供的本地音频。查看外部资料链接需要网络。

## 示范音频

运行网页无需安装语音工具。若要重新制作全部示范音，准备 FFmpeg 和独立 Python 环境，安装 `edge-tts==7.4.2` 后在仓库根目录运行 `python -m scripts.render_lessons`。这会将公开原文及编写的台词送往在线合成服务，覆盖 `frontend/public/audio` 的 WAV 与 MP3，之后需重新构建前端。角色、语速、音高、读音提示和切句规则在脚本中。网页麦克风录音不参与这个流程。

## 代码与验证

- `backend/lessons.py` 编排五课十五组问答，启动时用 `data/passages.json` 核对答语。FastAPI 提供 `GET /api/lessons` 与 `GET /api/health`。
- `frontend/src/lesson` 处理听讲状态、Web Audio、录音和图像实验。其下的 `scroll` 目录负责 Three.js 建模、纹理、灯光和粒子。
- 前端由 Vue 3 与 TypeScript 构建。书法字体使用 @fontsource/ma-shan-zheng。

在仓库根目录运行测试。两项浏览器检查需要本机服务、Chrome 和 Playwright，录音测试使用模拟麦克风。

```sh
python -m pytest backend -q
node --experimental-strip-types --test frontend/signal.test.mjs
python -m pip install playwright
python scripts/lesson_qa.py
python scripts/scroll_qa.py
```
