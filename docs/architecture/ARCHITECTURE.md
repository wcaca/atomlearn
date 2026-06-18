# AtomLearn · 整体架构

> 仓库 https://github.com/wcaca/atomlearn
> 文档版本 v1.0 · 2026-06-18

## 1. 一句话架构

> **输入 = 任意文本。**
> **核心 = 15 个原子 + 调度器 + 缓存。**
> **输出 = 沉浸式学习站。**
> **每个能力都可联网吸纳 3+ 现成方案。**

## 2. 仓库目录

```
atomlearn/
│
├── README.md                    愿景 + 路线图（已完成）
├── ARCHITECTURE.md              ← 你正在看
├── LICENSE                      MIT
│
├── atoms/                       ┐
│   ├── 01-content-extract/      │
│   ├── 02-structure-builder/    │  15 个能力原子
│   ├── ...                      │  每个独立版本化
│   └── 15-search/               ┘
│
├── core/                        ┐
│   ├── runtime/                 │  调度器 / 执行引擎
│   ├── scheduler/               │  依赖解析 / DAG
│   ├── cache/                   │  结果缓存 / 增量
│   ├── types/                   │  共享类型
│   └── utils/                   │  工具函数
│
├── adapters/                    ┐
│   ├── tts/                     │
│   │   ├── minimax/             │  每种外部服务一个 adapter
│   │   ├── elevenlabs/          │  自研 + 现成并列
│   │   ├── openai/              │  同一接口多种实现
│   │   └── azure/               │
│   ├── image/                   │
│   ├── video/                   │
│   ├── deploy/                  │
│   ├── extract/                 │
│   ├── search/                  │
│   └── backend/                 ┘
│
├── apps/                        ┐
│   ├── cli/                     │  命令行：`atomlearn build`
│   ├── web/                     │  React/Vite 渲染层
│   ├── admin/                   │  内容审核 / 队列管理
│   ├── redirector/              │  永久 URL 跳转服务
│   └── docs-site/               │  文档站
│
├── schemas/                     ┐
│   ├── atom.schema.json         │  原子描述 JSON Schema
│   ├── manifest.schema.json     │  项目 manifest
│   ├── content.schema.json      │  内容数据形状
│   └── ...                      ┘
│
├── examples/                    ┐
│   ├── atm/                     │  动中觉察（已上线）
│   ├── hjne/                    │  黄帝内经（候选）
│   └── tiny/                    │  最小例子
│
├── docs/                        ┐
│   ├── architecture/            │
│   ├── atoms/                   │  每个原子的详细文档
│   ├── adapters/                │
│   ├── api/                     │
│   └── guides/                  ┘
│
├── scripts/                     ┐
│   ├── new-atom.sh              │  `npm run new-atom 16`
│   ├── validate-atom.sh         │
│   └── publish.sh               ┘
│
└── .github/workflows/           CI/CD（lint, test, docs, release）
```

## 3. 三层模型

```
┌─────────────────────────────────────────────────┐
│  apps/  （用户面）                                │
│  - cli：本地 build / dev                         │
│  - web：浏览器渲染                                │
│  - admin：审核 / 队列                              │
│  - redirector：永久 URL 跳转                       │
└────────────────────┬────────────────────────────┘
                     │ 消费
┌────────────────────▼────────────────────────────┐
│  core/  （大脑）                                  │
│  - runtime：原子执行引擎                          │
│  - scheduler：DAG 解析 + 拓扑排序                 │
│  - cache：结果复用（content-hash keying）         │
│  - types：共享类型                                │
│  - utils：通用工具                                │
└────────────────────┬────────────────────────────┘
                     │ 调用
┌────────────────────▼────────────────────────────┐
│  atoms/  （能力）                                 │
│  15 个原子 × 多种实现                              │
└────────────────────┬────────────────────────────┘
                     │ 使用
┌────────────────────▼────────────────────────────┐
│  adapters/  （外部世界）                          │
│  TTS / 图像 / 视频 / 部署 / 后端 / 搜索 / 抽取    │
└─────────────────────────────────────────────────┘
```

## 4. 原子（Atom）

### 4.1 什么是原子

**一个原子 = 一个独立的能力**。
- 接收输入（JSON）
- 返回输出（JSON）
- 有版本（semver）
- 有 schema（输入输出契约）
- 有测试（golden file）
- 有 README（人话描述）
- 可被任何 app 消费
- 可被任何 adapter 实现

### 4.2 原子目录结构

```
atoms/05-figure-craft/
├── v1/
│   ├── atom.yaml          # 元信息
│   ├── index.js           # 实现
│   ├── schema.json        # I/O 契约
│   ├── test.js            # 测试
│   ├── README.md          # 文档
│   └── examples/
│       ├── input.json
│       └── output.json
└── v2/                    # 破坏性变更时新建
    └── ...
```

### 4.3 atom.yaml

```yaml
name: figure-craft
version: 1.2.0
type: capability          # capability | processor | sink
category: media           # content | structure | media | interaction | infra
description: |
  根据概念描述生成双视图配图（抽象 + 解剖/类比）
inputs:
  - name: concept
    type: string
    required: true
    description: 概念的中文/英文描述
  - name: mode
    type: enum
    values: [abstract, anatomy, both]
    default: both
outputs:
  - name: figures
    type: object[]
    schema: |
      { "id": string, "kind": "abstract"|"anatomy", "url": string, "format": "canvas"|"svg"|"png" }
dependencies:
  - image-search@1
  - tts-narrate@1    # 可选
config:
  - name: style
    type: enum
    values: [minimalist, watercolor, line, anatomical]
    default: minimalist
cost:
  per_call_usd: 0.0    # 自研 Canvas 零成本
  per_call_minutes: 1
testing:
  golden_files: ["examples/"]
  coverage_required: 80%
authors:
  - wcaca
license: MIT
```

## 5. 适配器（Adapter）

### 5.1 为什么需要适配器

每个原子依赖外部服务（TTS / 图像 / 视频等）。
- 同一服务多个供应商（4 种 TTS）
- 同一能力多个供应商（5 种图像生成）
- 配额管理 / 成本控制 / 失败降级

→ 用 adapter 模式统一。

### 5.2 Adapter 接口

```ts
// adapters/tts/base.ts
export interface TTSAdapter {
  name: string;                              // "minimax"
  cost: { per_1k_chars_usd: number };
  quota?: { per_5h: number; current: number };
  capabilities: ("chinese" | "english" | "emotion" | "speed")[];
  
  synthesize(req: {
    text: string;
    voice?: string;
    speed?: number;
    emotion?: string;
  }): Promise<{
    audio: Buffer;
    duration_sec: number;
    hash: string;
    cost_usd: number;
  }>;
  
  healthCheck(): Promise<{ ok: boolean; latency_ms: number }>;
}
```

### 5.3 路由器

```ts
// adapters/tts/index.ts
class TTSRouter {
  private adapters: TTSAdapter[];
  private policy: "cost" | "quality" | "speed" | "round-robin";
  
  async synthesize(req, opts) {
    // 选最合适的 adapter
    // 失败时降级到下一个
    // 记录到配额追踪器
  }
}
```

### 5.4 Adapter 目录结构

```
adapters/tts/
├── base.ts                # 接口
├── index.ts               # 路由器
├── minimax/               # MiniMax 实现
│   ├── adapter.ts
│   ├── voices.json
│   └── README.md
├── elevenlabs/            # ElevenLabs 实现
├── openai/                # OpenAI TTS
├── azure/                 # Azure Speech
└── README.md              # 对比表
```

## 6. 项目（Manifest）

用户想做一个项目时，**只需写一个 manifest**：

```yaml
# examples/atm/manifest.yaml
project:
  name: 动中觉察
  slug: atm
  author: wcaca
  language: zh
  
input:
  source: local:./book.epub
  
atoms:
  - content-extract@v1
  - structure-builder@v1
  - figure-craft@v1
  - tts-narrate@v1
  - toc-action@v1
  - timer@v1
  - bookmark@v1
  - deploy@v1

adapters:
  tts: minimax            # or "elevenlabs"
  image: canvas           # or "unsplash"
  video: minimax          # or "heygen"
  deploy: cloudflare      # or "vercel"
  backend: localstorage   # or "supabase"
  
theme:
  palette: book-paper     # 米色 + 衬线
  font: serif
  primary: "#c97b3a"      # 橙
  
output:
  domain: atm.noteverse.space
  pwa: true
  search: true
  progress: true
```

**核心思想：让一个人 30 分钟做一个新项目**。

## 7. 运行时（Core Runtime）

### 7.1 流程

```
用户给 manifest
    ↓
Runtime 解析
    ↓
Scheduler 算 DAG（根据 atoms 依赖关系）
    ↓
执行：拓扑排序 → 并行化 → 缓存复用
    ↓
输出：dist/（完整站 + manifest.json + 资源）
    ↓
deploy adapter 推到永久 URL
```

### 7.2 缓存策略

- **key = content-hash(输入 + 配置)**
- 命中缓存直接返回（不动外部服务）
- 适合：TTS 段重生成、figure 渲染、内容结构
- 配额最贵的是 TTS 段生成，能省 80%

### 7.3 失败处理

- 原子失败 → 重试（最多 3 次，指数退避）
- 重试用尽 → 标记 partial success
- 关键原子失败 → 整个 build 失败
- 次要原子失败 → 用 placeholder，继续 build

### 7.4 增量

第二次 build 时：
- 比 input 文件 hash
- 没变 → 全部用缓存
- 变了 → 找最小受影响的原子集合，重跑

## 8. 数据形状（核心契约）

### 8.1 Content（所有原子的通用数据）

```ts
type Content = {
  meta: {
    title: string;
    author: string;
    language: "zh" | "en" | "ja";
    source: string;
    hash: string;        // 整个内容的 hash
  };
  nodes: Node[];          // 树形 + 顺序
  edges: Edge[];          // 节点关系
};

type Node = {
  id: string;
  type: "h1" | "h2" | "h3" | "p" | "figure" | "video" | "audio" | "action" | "tip";
  text?: string;
  level?: number;
  data?: any;             // type-specific
};
```

### 8.2 每个原子的 I/O

详见 `docs/atoms/<name>.md`。

## 9. CLI

```bash
# 安装
npm i -g atomlearn

# 新建项目
atomlearn init my-book
# → 创建 ./my-book/ 含 manifest.yaml

# 编辑 manifest.yaml

# build（默认输出到 ./dist）
atomlearn build

# dev 模式（热重载）
atomlearn dev

# 部署
atomlearn deploy

# 列出所有原子
atomlist

# 看某个原子的文档
atomdoc figure-craft

# 加新原子
atomlearn new-atom 16-concept-graph
# → 脚手架
```

## 10. CI/CD

```yaml
# .github/workflows/atom-ci.yml
on: [push, pull_request]
jobs:
  test-atoms:
    strategy:
      matrix: { atom: [01-..., 02-..., ...] }
    steps:
      - uses: actions/checkout@v4
      - run: cd atoms/${{ matrix.atom }} && npm test
      - run: node scripts/validate-atom.js atoms/${{ matrix.atom }}
  test-integrations:
    steps:
      - run: cd examples/tiny && atomlearn build
  deploy-docs:
    if: github.ref == 'refs/heads/main'
    steps:
      - run: npm run docs
      - uses: peaceiris/actions-gh-pages@v3
```

## 11. 版本与发布

- 原子用 semver：
  - patch：bug 修复、文档
  - minor：新功能（向后兼容）
  - major：破坏性变更 → 新版本目录（v1, v2, v3）
- 发布到 npm：`@atomlearn/figure-craft` 等
- manifest 用 `@1` 写 major 版本（自动拉最新 minor）
- manifest 用 `@1.2` 锁 minor
- manifest 用 `@1.2.3` 完全锁

## 12. 监控与可观测

- 每个原子调用记录：耗时、成本、配额消耗
- 写到 `~/.atomlearn/runs/<date>/<run-id>.jsonl`
- 一键看 `atomlearn cost-report` 看到总成本
- adapter 健康检查：`atomlearn doctor`

## 13. 插件机制

任何人都可以写原子：
1. `atomlearn new-atom 16-foo`
2. 写代码 + schema + 测试
3. PR 进来
4. CI 跑过 → 合并 → 自动发布 npm

## 14. 安全

- 适配器凭证从环境变量读：`MINIMAX_API_KEY` / `ELEVENLABS_API_KEY`
- 不在仓库里存 secret
- 用户项目 = 独立目录，跑时隔离
- 配额追踪：每个 adapter 自带，避免爆

## 15. 路线图

| 阶段 | 状态 | 内容 |
|------|------|------|
| v0.1 架构 | 进行中 | 本文档 + 目录骨架 |
| v0.2 原子定义 | 待办 | 15 个原子的 yaml + schema + 假实现 |
| v0.3 调度器 | 待办 | DAG 解析 + 缓存 |
| v0.4 CLI | 待办 | `atomlearn build` 跑通 |
| v0.5 第一个端到端 | 待办 | tiny example 跑通 |
| v0.6 atm 迁入 | 待办 | 把现有 6 脚本搬进 atoms |
| v0.7 web 渲染 | 待办 | React/Vite app |
| v0.8 多 adapter | 待办 | 4 种 TTS / 5 种图像可切换 |
| v0.9 第二个项目 | 待办 | 黄帝内经验证通用性 |
| v1.0 公开测试 | 待办 | 邀请外部用户 |

## 16. 关键设计决策

1. **JSON 是通用语**：所有跨边界数据用 JSON，避免 Python-only
2. **目录即版本**：v1/v2 目录切分，避免 monorepo 复杂构建
3. **manifest 是真理源**：项目的全部配置在 manifest，不在代码
4. **adapter 一切皆可换**：连本地存储都能换（localstorage → supabase）
5. **缓存优先**：相同输入绝不重复调外部服务
6. **失败优雅降级**：配额用完 → 占位符 / fallback
7. **零成本起步**：默认配置（Canvas / localStorage / Cloudflare）零成本

## 17. 何时不用 AtomLearn

- 内容很短的（< 1000 字）—— 直接手写网页
- 内容是视频为主的（YouTube 嵌入即可）
- 一次性的、不会迭代的
- 用户根本不学习、只浏览

## 18. 何时用

- 你想让人**真学会**某些东西
- 内容是**结构化**的（有章节、有动作、有重点）
- 想跨**多本书**沉淀
- 想**永久可访问**
- 想**离线**用
- 想接**AI 能力**（朗读、配图、视频）
