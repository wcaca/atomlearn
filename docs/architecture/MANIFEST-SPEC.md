# Manifest 规范 v1

> 一份 manifest = 一个项目。
> 把"我想要什么"用 YAML 写清楚，runtime 就帮你搞定。

## 1. 一个最简例子

```yaml
# my-book/manifest.yaml
project:
  name: 我的第一本书
  slug: my-book
  
input:
  source: local:./book.txt

atoms:
  - content-extract@v1
  - structure-builder@v1
  - figure-craft@v1
  - tts-narrate@v1
  - deploy@v1

adapters:
  tts: minimax
  image: canvas
  deploy: cloudflare
  backend: localstorage
```

**就这些。** `atomlearn build` 会自动：
1. 抽 `book.txt` → 结构化
2. 算结构（章节）
3. 生成配图
4. 生成 TTS
5. 部署到 Cloudflare

## 2. 完整 schema

```yaml
# 元信息
project:
  name: string                 # "动中觉察"
  slug: string                 # "atm"（URL 友好）
  author: string               # "wcaca"
  description: string          # 简介
  language: zh | en | ja       # 默认 zh
  version: string              # "1.0.0"
  homepage: string?            # 项目主页
  icon: string?                # 图标 URL
  license: string              # CC-BY-SA / MIT

# 输入
input:
  source: string               # local:./book.epub | url:https://... | stdin
  format: epub | pdf | txt | md | docx | html
  options:
    encoding: utf-8
    skip_pages: [0, 1, 2]     # 跳过封面/版权页
    start_page: 5

# 原子清单（按依赖顺序自动跑）
atoms:
  - name: content-extract
    version: ^1.0.0            # 语义化版本
    enabled: true              # 默认 true
    
  - name: structure-builder
    version: ^1.0.0
    config:
      min_lesson_length: 500
      split_by: h2 | h3 | action
    
  - name: figure-craft
    version: ^1.0.0
    enabled: true
    config:
      mode: both               # abstract | anatomy | both
      style: minimalist
    apply_to: [figure, action] # 哪些节点类型用此原子
    
  - name: tts-narrate
    version: ^1.0.0
    enabled: true
    config:
      voice: "male-qn-qingse"
      speed: 0.85
      levels: [section, paragraph]
      
  - name: toc-action
    version: ^1.0.0
    enabled: true
    config:
      min_action_length: 50
      
  - name: timer
    version: ^1.0.0
    enabled: true
    config:
      default_duration: 30
      
  - name: bookmark
    version: ^1.0.0
    enabled: true
    config:
      types: [paragraph, figure, action, position, note, suggest]
      
  - name: progress
    version: ^1.0.0
    enabled: true
    
  - name: search
    version: ^1.0.0
    enabled: true
    config:
      mode: keyword | semantic
      provider: local | meilisearch | algolia
      
  - name: deploy
    version: ^1.0.0
    enabled: true
    config:
      pwa: true
      offline: true

# 适配器
adapters:
  # 每种能力指定一个 adapter
  extract: builtin             # 内置（无外部依赖）
  tts: minimax                 # minimax | elevenlabs | openai | azure
  image: canvas                # canvas | unsplash | pexels | stable-diffusion
  video: minimax               # minimax | heygen | runway
  deploy: cloudflare           # cloudflare | vercel | netlify
  backend: localstorage        # localstorage | supabase | pocketbase
  search: local                # local | meilisearch | algolia
  analytics: none              # none | plausible | umami

# 主题
theme:
  palette: book-paper          # book-paper | ocean | forest | desert | dark
  primary: "#c97b3a"          # 主色
  font: serif                 # serif | sans
  mode: light | dark | auto
  custom_css: |
    .main { max-width: 760px; }

# 输出
output:
  domain: atm.noteverse.space  # 部署域名
  path: /                      # 子路径
  build_dir: ./dist
  public_dir: ./public

# 缓存
cache:
  enabled: true
  dir: ~/.atomlearn/cache
  ttl_days: 30
  
# CI/CD
ci:
  pre_build:
    - "scripts/preprocess.py"
  post_build:
    - "scripts/postprocess.py"
  test:
    - "atomlearn test --atom=structure-builder"
    - "atomlearn test --atom=figure-craft"

# 元数据
authors: [wcaca]
license: MIT
created: 2026-06-18
```

## 3. 字段详解

### 3.1 `project.slug`

- 决定 URL、目录名、文件名前缀
- 只能用小写字母数字加 `-`
- 唯一（在同一用户/组织下）

### 3.2 `input.source`

格式：`<scheme>:<path>`

- `local:./book.epub` — 本地文件
- `url:https://example.com/book` — 在线
- `s3:s3://bucket/key` — S3
- `git:https://github.com/...` — Git
- `stdin` — 从标准输入读

### 3.3 `atoms`

数组，每项：

```yaml
- name: figure-craft
  version: ^1.0.0        # npm 风格的 semver
  enabled: true
  config: { ... }        # 覆盖默认值
  apply_to: [figure]     # 只对特定节点类型生效
  skip_if: "node.type == 'tip'"   # 跳过条件
```

### 3.4 `adapters.<能力>`

- 单个 adapter：直接写名字
- 多个 adapter（路由）：写对象

```yaml
adapters:
  tts:
    primary: elevenlabs    # 主用
    fallback: minimax       # 配额用尽时降级
    policy: cost           # cost | quality | speed
```

### 3.5 `theme.palette`

预设色板：

| name | 背景 | 文字 | 主色 | 适用 |
|------|------|------|------|------|
| book-paper | 米色 | 棕 | 橙 | 书 |
| ocean | 浅蓝 | 深蓝 | 蓝 | 科学 |
| forest | 米绿 | 深绿 | 绿 | 自然 |
| desert | 沙色 | 棕 | 橙 | 冥想 |
| dark | 黑 | 白 | 紫 | 暗色 |

## 4. 解析规则

- YAML 缺字段 → 用原子默认值
- 版本不匹配 → 报错
- 原子不存在 → 报错
- 适配器不可用 → 报具体原因（缺 key？余额？）

## 5. 校验

```bash
atomlearn validate-manifest ./my-book
```

会输出：
- ✅/❌ 每个字段
- 实际 vs 期望
- 建议改进

## 6. 锁定文件

`manifest.lock.json`：

```json
{
  "atoms": {
    "content-extract": "1.0.3",
    "figure-craft": "1.2.0"
  },
  "adapters": {
    "tts": "minimax@1.0.0"
  }
}
```

可重现构建。

## 7. 模板

`atomlearn new-project my-book --template=book` 拉模板：

- `book` — 普通书（图+朗读）
- `course` — 课程（计时+动作）
- `paper` — 论文（公式+引用）
- `manual` — 说明书（图+搜索）
- `lexicon` — 词典（卡片+搜索）
- `cookbook` — 食谱（计时+图）
- `meditation` — 冥想（朗读+计时+音乐）
- `kids` — 儿童（图+动画+朗读）
