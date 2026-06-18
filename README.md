# AtomLearn · 原子化学习

> 把任何结构化文本（书/论文/课程/法规/说明书）变成一个**沉浸式学习站**。
> 一切皆原子，可独立替换，可联网吸纳现成方案。

[![GitHub](https://img.shields.io/badge/GitHub-atomlearn-blue)](https://github.com/wcaca/atomlearn)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Atoms](https://img.shields.io/badge/Atoms-13-green)](#-原子目录)
[![Atoms联网吸纳](https://img.shields.io/badge/Plug--in-22%2B-orange)](#-联网吸纳现成方案)

## 1. 愿景

**过去**—— 一本书 = 一堆纸 / 一个 PDF。读 = 翻页。

**AtomLearn 之后**—— 任何主题 = 一个可学习的小宇宙：
- 文字 + 双视图配图（抽象/解剖/类比）+ AI 朗读 + 动画演示 + 真人视频
- 边读边做、边读边查、边读边听、边读边思考
- 永久 URL，离线可用，跨设备同步

**核心原则**：
1. **原子化** — 每个能力是一个独立原子，可插拔
2. **联网吸纳** — 不重新造轮子，每个原子都列出 3+ 现成方案
3. **零成本起步** — localStorage 优先，服务端可选
4. **可生产** — 出来的不是 demo，是真有人用的产品

## 2. 灵感来源

第一颗种子：[Moshe Feldenkrais《动中觉察》12 课沉浸式学习站](https://github.com/wcaca/atm-redirector)

那套站点验证了一个事实：
- 慢、慢、再慢 = 有人真的跟着做
- 文字 + 图 + 朗读 + 计时 = 4 倍留存
- 永久 URL + 离线 = 真有人反复用

现在要把它**抽象成原子**，让**任何主题**都能复用。

## 3. 原子目录

> 每个原子独立文件、独立测试、可替换。
> 目录约定：`atoms/<name>/<version>/{atom.py,schema.json,README.md,test.py}`

| # | 原子 | 输入 | 输出 | 状态 |
|---|------|------|------|------|
| 01 | **content-extract** | EPUB / PDF / URL / 文本 | 结构化 JSON（节点+边） | ✅ 稳定 |
| 02 | **structure-builder** | JSON | LESSONS / SECTIONS / TOC | ✅ 稳定 |
| 03 | **concept-extract** | 段落文本 | 概念图谱（实体+关系） | 🚧 实验 |
| 04 | **summary** | 长文本 | 摘要 + 关键词 + 难度 | 🚧 实验 |
| 05 | **figure-craft** | 描述 + 概念 | Canvas 抽象图 + 解剖图 | ✅ 稳定 |
| 06 | **image-search** | 概念 | 联网搜现成配图（Unsplash 等） | ✅ 稳定 |
| 07 | **tts-narrate** | 文本 | 段级 MP3 + 章节级 MP3 | ✅ 稳定 |
| 08 | **animation** | 概念 | Lottie / Canvas 动画 | ✅ 稳定 |
| 09 | **video-gen** | 描述 | 真人 AI 视频 | ✅ 稳定（受配额） |
| 10 | **toc-action** | 课程 | 动作/任务清单 + 白话解释 | ✅ 稳定 |
| 11 | **timer** | 时长 | 实践计时器 + 语音引导 | ✅ 稳定 |
| 12 | **bookmark** | 任意 | 收藏 + 笔记 + 跨设备同步 | ✅ 稳定 |
| 13 | **progress** | 章节 | 学习进度 + 习惯追踪 | ✅ 稳定 |
| 14 | **deploy** | dist | 永久 URL + PWA + 离线 | ✅ 稳定 |
| 15 | **search** | 索引 | 全文 / 语义搜索 | 🚧 实验 |

> 标 ✅ 稳定 = 在 atm-redirector 实际跑过
> 标 🚧 实验 = 有 demo，尚未在多个项目验证

## 4. 原子详细规范

### 4.1 `content-extract` · 内容抓取
- **干啥的**：把任意来源变成统一结构
- **输入**：EPUB / PDF / URL / 纯文本 / DOCX
- **输出**：
  ```json
  {
    "title": "...",
    "author": "...",
    "language": "zh",
    "nodes": [
      {"id": "p-1", "type": "p", "text": "...", "level": 0},
      {"id": "h-1", "type": "h3", "text": "..."}
    ],
    "edges": [{"from": "h-1", "to": "p-1"}]
  }
  ```
- **当前实现**：Python 脚本（基于 `ebooklib` + 自写解析）

### 4.2 `figure-craft` · 配图
- **双视图**：
  - 抽象（geometric / iconic / motion arrows）
  - 解剖 / 概念（musculoskeletal / system diagram / 流程图）
- **当前实现**：HTML5 Canvas（无 AI 配额，不一致，但零成本）
- **可联网**：见 §5

### 4.3 `tts-narrate` · AI 朗读
- **三层粒度**：
  - 章节级（9 段/章）
  - 段级（每段 1 mp3）
  - 字级（高亮跟读）
- **当前实现**：MiniMax TTS（`male-qn-qingse`，speed 0.85）
- **可联网**：见 §5

### 4.4 `animation` · 动画
- **场景**：动作演示、概念演化、流程示意
- **当前实现**：Canvas（240×135 嵌入 / 480×360 弹出）
- **可联网**：见 §5

## 5. 联网吸纳现成方案

> 每个原子都列出**当前自研**和**可接现成**两个选项，永远用最合适的。

### 5.1 内容抓取 / 抽取

| 自研 | 现成 | 备注 |
|------|------|------|
| ebooklib | [jina.ai reader](https://jina.ai/reader) | URL → markdown，免费层 200 次/天 |
| 自写 HTML 解析 | [Mozilla Readability](https://github.com/mozilla/readability) | 干净的 article 抽取 |
| PyPDF2 | [Firecrawl](https://firecrawl.dev) | 整站爬 + LLM 友好 markdown |
| pdfplumber | [Marker](https://github.com/datalab-to/marker) | PDF → markdown，保留结构 |
| 自写 DOCX | [Docling](https://github.com/DS4SD/docling) | IBM 出品，多模态文档解析 |

### 5.2 概念抽取 / 摘要

| 自研 | 现成 | 备注 |
|------|------|------|
| 关键词匹配 | [LlamaIndex](https://www.llamaindex.ai) | 知识库框架 |
| 正则模板 | [Haystack](https://haystack.deepset.ai) | deepset 出品，pipeline 友好 |
| LLM 提示词 | [spaCy](https://spacy.io) + [spaCy-llm](https://github.com/explosion/spacy-llm) | 工业级 NER |
| - | [ConceptNet](https://conceptnet.io) | 开放常识图谱 |
| - | [KeyBERT](https://github.com/MaartenGr/KeyBERT) | BERT 关键词抽取 |
| - | GPT-4 / Claude / Mistral Long Context | 直接做摘要+概念 |

### 5.3 配图

| 自研 | 现成 | 备注 |
|------|------|------|
| Canvas 手绘 | [Unsplash API](https://unsplash.com/developers) | 50 次/小时免费 |
| Canvas 手绘 | [Pexels API](https://www.pexels.com/api/) | 200 次/月免费 |
| - | [Lexica.art](https://lexica.art) | Stable Diffusion 搜现成 |
| - | [DALL-E 3](https://openai.com/dall-e-3) | 高质量，按图收费 |
| - | [Stable Diffusion XL](https://stability.ai) | 开源，本地跑 |
| - | [Kenhub](https://www.kenhub.com) | 解剖图（订阅） |
| - | [BioDigital Human](https://www.biodigital.com) | 3D 解剖（API 订阅） |
| - | [OpenAnatomy](https://www.openanatomy.org) | 开放解剖（CC BY-SA） |

### 5.4 朗读 TTS

| 自研 | 现成 | 备注 |
|------|------|------|
| MiniMax TTS | [ElevenLabs](https://elevenlabs.io) | 顶级音质，10k 字免费 |
| - | [OpenAI TTS-1-HD](https://platform.openai.com/docs/guides/text-to-speech) | 6 种声音，HD 质量 |
| - | [Azure Speech](https://azure.microsoft.com/en-us/products/ai-services/text-to-speech) | 500+ 声音，神经语音 |
| - | [Google Cloud TTS](https://cloud.google.com/text-to-speech) | 380+ 声音，220+ 语言 |
| - | [Cartesia Sonic](https://cartesia.ai) | 超低延迟，实时用 |
| - | [Bark](https://github.com/suno-ai/bark) | 开源，可本地 |
| - | [Edge TTS](https://github.com/rany2/edge-tts) | 免费，调用 Edge 大脑 |

### 5.5 动画

| 自研 | 现成 | 备注 |
|------|------|------|
| Canvas 手画 | [LottieFiles](https://lottiefiles.com) | 100k+ 免费 Lottie |
| - | [Rive](https://rive.app) | 交互式矢量动画 |
| - | [SVGator](https://www.svgator.com) | 浏览器 SVG 动画 |
| - | [Three.js](https://threejs.org) | 3D 动画 |
| - | [anime.js](https://animejs.com) | JS 动画库 |
| - | [GSAP](https://greensock.com/gsap) | 工业级时间轴动画 |
| - | [motion-canvas](https://motioncanvas.io) | 程序化讲解视频 |

### 5.6 视频生成

| 自研 | 现成 | 备注 |
|------|------|------|
| MiniMax gen_videos | [HeyGen](https://www.heygen.com) | 数字人，订阅 |
| - | [D-ID](https://www.d-id.com) | 老牌数字人 |
| - | [Synthesia](https://www.synthesia.io) | 企业级 |
| - | [Runway Gen-3](https://runwayml.com) | 电影级生成 |
| - | [Pika](https://pika.art) | 创意向 |
| - | [Kling](https://klingai.com) | 快手出品，2 分钟 |
| - | [Luma Dream Machine](https://lumalabs.ai) | 8 秒免费生成 |
| - | [Hailuo](https://hailuoai.video) | MiniMax 同源 |

### 5.7 部署 / CDN

| 自研 | 现成 | 备注 |
|------|------|------|
| Cloudflare Tunnel + GitHub Pages | [Vercel](https://vercel.com) | 一行部署 |
| - | [Netlify](https://netlify.com) | 静态站友好 |
| - | [Cloudflare Pages](https://pages.cloudflare.com) | 无限带宽 |
| - | [Railway](https://railway.app) | 带后端 |
| - | [Fly.io](https://fly.io) | 全球边缘 |

### 5.8 后端 / 数据

| 自研 | 现成 | 备注 |
|------|------|------|
| localStorage | [Supabase](https://supabase.com) | Postgres + Auth + Storage |
| - | [Firebase](https://firebase.google.com) | Google 全家桶 |
| - | [PocketBase](https://pocketbase.io) | 单文件 Go，self-host |
| - | [Convex](https://www.convex.dev) | 实时后端 |
| - | [InstantDB](https://www.instantdb.com) | 实时协作 |
| - | [Dexie](https://dexie.org) | IndexedDB 包装 |

### 5.9 搜索

| 自研 | 现成 | 备注 |
|------|------|------|
| 关键词匹配 | [Algolia](https://www.algolia.com) | 工业级 SaaS |
| - | [Meilisearch](https://www.meilisearch.com) | 开源，可 self-host |
| - | [Typesense](https://typesense.org) | Algolia 替代 |
| - | [Orama](https://oramasearch.com) | 浏览器端 JS 搜索 |
| - | [FlexSearch](https://github.com/nextapps-de/flexsearch) | 最快的 JS 搜索 |
| - | [lunr.js](https://lunrjs.com) | 经典选择 |
| - | [Vector DB: Pinecone / Qdrant / Weaviate / Milvus](https://qdrant.tech) | 语义搜索 |

### 5.10 笔记 / 知识管理

| 自研 | 现成 | 备注 |
|------|------|------|
| localStorage bookmarks | [Notion API](https://developers.notion.com) | 全平台 |
| - | [Obsidian Publish](https://obsidian.md/publish) | 双链笔记 |
| - | [Logseq](https://logseq.com) | 开源大纲 |
| - | [Anki](https://apps.ankiweb.net) | 间隔重复 |
| - | [RemNote](https://www.remnote.com) | 间隔重复 + 大纲 |

## 6. 架构

```
                 ┌─────────────────────────────┐
                 │  input (book/URL/text)      │
                 └──────────┬──────────────────┘
                            ▼
        ┌──────────────────────────────────────┐
        │  atoms/01-content-extract            │ ← jina / readability / ebooklib
        └──────────────────┬───────────────────┘
                           ▼
        ┌──────────────────────────────────────┐
        │  atoms/02-structure-builder          │
        └──────────────────┬───────────────────┘
                           ▼
       ┌───────────────────────────────────────┐
       │  atoms/03-concept-extract             │ ← LlamaIndex / KeyBERT
       │  atoms/04-summary                     │ ← LLM
       └──────────────────┬────────────────────┘
                          ▼
   ┌──────────────────────────────────────────────┐
   │  atoms/05-figure-craft    (Canvas)           │ ← 自研 + Unsplash 现成
   │  atoms/06-image-search    (联网搜图)         │
   │  atoms/07-tts-narrate     (AI 朗读)          │ ← MiniMax / ElevenLabs
   │  atoms/08-animation       (动作演示)         │ ← 自研 + Lottie
   │  atoms/09-video-gen       (真人视频)         │ ← MiniMax / HeyGen
   └──────────────────┬───────────────────────────┘
                      ▼
   ┌──────────────────────────────────────────────┐
   │  atoms/10-toc-action     (动作清单)          │
   │  atoms/11-timer          (实践计时)          │
   │  atoms/12-bookmark       (收藏笔记)          │
   │  atoms/13-progress       (学习追踪)          │
   └──────────────────┬───────────────────────────┘
                      ▼
   ┌──────────────────────────────────────────────┐
   │  atoms/14-deploy          (永久 URL)         │
   │  atoms/15-search          (全文/语义)         │
   └──────────────────────────────────────────────┘
```

## 7. 第一个项目：动中觉察

源仓库：[wcaca/atm-redirector](https://github.com/wcaca/atm-redirector)
状态：v32 已上线（12 课完整 + 3 真人视频 + 拓展阅读）

### 拆解过程
- 6 个生产脚本 → 13 个原子
- 10 个组件 → 13 个原子（11 已有，2 新增）
- 5 个数据文件 → 5 个原子

## 8. 第二个项目：黄帝内经（候选）

理由：
- 公开领域，无版权
- 文本 + 解剖 + 穴位 + 季节养生 → 4 维内容
- 和费登奎斯有重叠（中医/身心学 / 神经可塑性）

## 9. 第三个项目：用户提交

如果有人用 atomlearn 把自己的书做了，欢迎 PR。

## 10. 路线图

- [x] 仓库创建
- [x] 架构文档
- [ ] 原子 01-15 全部独立化（搬到 `atoms/` 目录）
- [ ] 每个原子写 `schema.json` + `test.py` + `README.md`
- [ ] 一键 demo：上传 TXT → 输出学习站
- [ ] 第二个项目：黄帝内经
- [ ] 多租户后端（用户/项目/数据隔离）

## 11. 贡献

原子 = 独立可插拔能力。
贡献原子 = 写 `atoms/<name>/<version>/` 下 4 个文件 + 跑通 `test.py`。

## 12. License

MIT — 一切皆可商用，欢迎二次开发。
