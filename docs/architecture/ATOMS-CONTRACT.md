# 15 个原子的 I/O 契约 v1

> 列出每个原子的**输入**、**输出**、**依赖**、**配置**。
> 这是 atom 之间的"接口规范"。

## 通用数据形状

所有原子共享这个数据：

```ts
type Content = {
  meta: {
    title: string;
    author: string;
    language: "zh" | "en" | "ja";
    source: string;
    hash: string;
  };
  nodes: Node[];
  edges: Edge[];
};

type Node = {
  id: string;                    // "p-1", "h-1", "fig-1"
  type: "h1" | "h2" | "h3" | "p" | "figure" | "video" | "audio" | "action" | "tip" | "quiz";
  text?: string;
  level?: number;
  parent?: string;               // "h-1"（所属章节）
  data?: any;                    // type-specific
};

type Edge = {
  from: string;
  to: string;
  type: "parent" | "sibling" | "reference" | "sequence";
};
```

## 01 · content-extract

把任何来源（EPUB/PDF/URL/文本）变成 Content。

| 项 | 内容 |
|----|------|
| **输入** | `{ source: string, format: "epub" \| "pdf" \| "txt" \| "md" \| "docx" \| "html", options?: { ... } }` |
| **输出** | `Content` |
| **依赖** | （无） |
| **adapter** | `extract` |
| **例** | `{ source: "local:./book.epub", format: "epub" }` → Content |

实现要点：
- 拆章节（H1/H2/H3）
- 拆段落（P）
- 检测特殊结构（动作、引用、列表）
- 输出 hash 用于去重

## 02 · structure-builder

把线性 Content 变成树形 + 加导航结构。

| 项 | 内容 |
|----|------|
| **输入** | `Content` |
| **输出** | `{ content: Content, structure: { lessons: Lesson[], sections: Section[] } }` |
| **依赖** | `01-content-extract` |
| **adapter** | `extract`（可选辅助） |
| **例** | 12 节课 → `{ lessons: [{id, title, short, nodes}] }` |

输出：
```ts
type Lesson = {
  id: string;                    // "l1"
  no: number;                    // 1
  title: string;                 // "什么是好姿势"
  short: string;                 // "好姿势"
  nodes: string[];               // 节点 ID 列表
  parent?: string;               // 章节
};

type Section = {
  id: string;
  title: string;
  lessons: string[];             // 包含的课
};
```

## 03 · concept-extract

从文本抽概念、关系、形成图谱。

| 项 | 内容 |
|----|------|
| **输入** | `{ content: Content, options?: { min_confidence: number } }` |
| **输出** | `{ concepts: Concept[], relations: Relation[] }` |
| **依赖** | `01-content-extract` |
| **adapter** | （可选）LLM |

输出：
```ts
type Concept = {
  id: string;
  name: string;                  // "分化"
  en_name?: string;              // "Differentiation"
  mentions: Array<{ node_id: string; context: string }>;
  category: string;              // "principle" | "anatomy" | "exercise" | "person"
  importance: number;            // 0-1
};

type Relation = {
  from: string;                  // concept id
  to: string;
  type: "is_a" | "part_of" | "causes" | "opposite_of" | "related_to";
  weight: number;
};
```

## 04 · summary

为长文本生成摘要。

| 项 | 内容 |
|----|------|
| **输入** | `{ content: Content, target: "lesson" \| "section" \| "book", max_length?: number }` |
| **输出** | `{ summaries: Array<{ id: string, summary: string, keywords: string[], difficulty: 1\|2\|3\|4\|5 }> }` |
| **依赖** | `01-content-extract` |
| **adapter** | （可选）LLM |

## 05 · figure-craft

根据概念生成双视图配图。

| 项 | 内容 |
|----|------|
| **输入** | `{ concept: string, mode: "abstract" \| "anatomy" \| "both", style?: string, context?: any }` |
| **输出** | `{ figures: Figure[], cost: Cost }` |
| **依赖** | （无） |
| **adapter** | `image` |

输出：
```ts
type Figure = {
  id: string;
  kind: "abstract" | "anatomy";
  url: string;                   // local:// 或 https://
  format: "canvas" | "svg" | "png";
  width: number;
  height: number;
  alt: string;
  source?: "generated" | "searched" | "manual";
  license?: string;
};
```

应用到节点：在 `nodes[].data.figures` 里。

## 06 · image-search

联网搜现成图片。

| 项 | 内容 |
|----|------|
| **输入** | `{ query: string, per_page?: number, orientation?: string }` |
| **输出** | `{ results: Image[] }` |
| **依赖** | （无） |
| **adapter** | `image` |

通常配合 `05-figure-craft`：先自研 Canvas，搜不到再 fallback。

## 07 · tts-narrate

文本转语音。

| 项 | 内容 |
|----|------|
| **输入** | `{ text: string, voice?: string, speed?: number, emotion?: string, level: "section" \| "paragraph" \| "sentence" }` |
| **输出** | `{ audio: { url: string, duration_sec: number, format: string }, hash: string, cost: Cost }` |
| **依赖** | （无） |
| **adapter** | `tts` |

应用到节点：在 `nodes[].data.audio` 里。

## 08 · animation

生成动作动画。

| 项 | 内容 |
|----|------|
| **输入** | `{ action: string, duration_sec: number, style?: "minimal" \| "rich" }` |
| **输出** | `{ animation: { url: string, format: "lottie" \| "canvas" \| "mp4", size: [w, h] }, cost: Cost }` |
| **依赖** | （无） |
| **adapter** | `image` 或 `video`（生成时） |

## 09 · video-gen

生成真人 AI 视频。

| 项 | 内容 |
|----|------|
| **输入** | `{ action: string, duration: 6 \| 10, resolution: "768P" \| "1080P", input_image_url?: string }` |
| **输出** | `{ video: { url: string, duration_sec: number, size: [w, h] }, cost: Cost }` |
| **依赖** | （无） |
| **adapter** | `video` |

配额最贵：先做 1-2 个最关键的视频，其他用 08 动画。

## 10 · toc-action

提取动作清单 + 白话解释。

| 项 | 内容 |
|----|------|
| **输入** | `{ content: Content, options?: { min_action_length: number } }` |
| **输出** | `{ actions: Action[] }` |
| **依赖** | `02-structure-builder` |

输出：
```ts
type Action = {
  id: string;                    // "l1-a-1"
  lesson_id: string;
  title: string;                 // "什么是好姿势"
  steps: string[];               // 拆解后的步骤
  plain_explain?: string;        // 白话解释
  source: "extracted" | "manual";
};
```

## 11 · timer

实践计时器 + 语音引导。

| 项 | 内容 |
|----|------|
| **输入** | `{ duration_sec: number, intervals?: Array<{ at: number, say: string, audio_url?: string }> }` |
| **输出** | `{ timer_config: TimerConfig }` |
| **依赖** | （无，但通常和 10 一起用） |

应用：嵌在 lesson page 右边，点击展开完整计时器。

## 12 · bookmark

书签 + 笔记 + 跨设备同步。

| 项 | 内容 |
|----|------|
| **输入** | `{ types: BookmarkType[] }` |
| **输出** | `{ bookmark_schema: Schema, sync?: SyncConfig }` |
| **依赖** | （无） |
| **adapter** | `backend` |

`BookmarkType` = `"paragraph" | "figure" | "action" | "position" | "note" | "suggest"`

输出：可序列化的 bookmark 对象（用户在前端生成）。

## 13 · progress

学习进度追踪。

| 项 | 内容 |
|----|------|
| **输入** | `{ content: Content, granularity: "lesson" \| "section" \| "paragraph" }` |
| **输出** | `{ progress_schema: Schema }` |
| **依赖** | `02-structure-builder` |
| **adapter** | `backend` |

输出：进度数据结构（用户在前端写入）。

## 14 · deploy

部署到永久 URL。

| 项 | 内容 |
|----|------|
| **输入** | `{ dist_dir: string, domain: string, pwa: boolean, offline: boolean }` |
| **输出** | `{ url: string, deploy_id: string, deployed_at: number }` |
| **依赖** | （所有其他原子完成后） |
| **adapter** | `deploy` |

## 15 · search

全文 / 语义搜索。

| 项 | 内容 |
|----|------|
| **输入** | `{ content: Content, mode: "keyword" \| "semantic" \| "hybrid", provider: string }` |
| **输出** | `{ search_index: SearchIndex }` |
| **依赖** | `01-content-extract` |
| **adapter** | `search` |

## 依赖图

```
            ┌─→ 03-concept ─┐
            │               │
01 ──→ 02 ──┼─→ 04-summary  │
            │               │
            ├─→ 05-figure ←─── 06-image-search
            │
            ├─→ 07-tts
            │
            ├─→ 08-animation
            │
            ├─→ 09-video
            │
            ├─→ 10-toc-action ──→ 11-timer
            │
            ├─→ 12-bookmark ──→ 13-progress
            │
            └─→ 15-search
            
全部 → 14-deploy
```

## 一个完整的 manifest 例子

```yaml
project:
  name: 动中觉察
  slug: atm
  language: zh

input:
  source: local:./book.epub

atoms:
  - 01-content-extract@v1
  - 02-structure-builder@v1
  - 03-concept-extract@v1
  - 04-summary@v1
  - 05-figure-craft@v1
  - 06-image-search@v1
  - 07-tts-narrate@v1
  - 08-animation@v1
  - 09-video-gen@v1
  - 10-toc-action@v1
  - 11-timer@v1
  - 12-bookmark@v1
  - 13-progress@v1
  - 14-deploy@v1
  - 15-search@v1

adapters:
  tts: minimax
  image: canvas
  video: minimax
  deploy: cloudflare
  backend: localstorage
  search: local
```

## 反向：每个原子的"可关闭"开关

manifest 里可以关闭任何一个：

```yaml
atoms:
  - 09-video-gen@v1
    enabled: false    # 不生成视频（省钱）
    
  - 05-figure-craft@v1
    config:
      mode: abstract  # 只要抽象图（不要解剖）
```

## 节点级控制

同一原子对不同节点可以不同配置：

```yaml
atoms:
  - 07-tts-narrate@v1
    apply_to: [p]                          # 只对段落朗读
    config:
      voice: "male-qn-qingse"
      speed: 0.85
      
  - 07-tts-narrate@v1
    apply_to: [tip]                        # 提示用更快的声音
    config:
      voice: "male-qn-qingse"
      speed: 1.0
```

## 关键设计

1. **每个原子独立** — 可以单独启用/关闭
2. **每个原子可配置** — 同一原子在不同上下文不同行为
3. **数据形状兼容** — 02 之前是 Content，02 之后是 Content + Structure
4. **adapter 解耦** — 05 不知道是 Canvas 还是 Unsplash
5. **增量友好** — 缓存 key 基于 input + config，相同 input 绝不重跑
