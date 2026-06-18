# 原子规范 v1

> 一份关于"原子应该长什么样"的完整规约。
> 每个原子必须满足以下所有要求，才能被 runtime 接受。

## 1. 概念

**原子（Atom）= 单一能力的最小单元。**

- 接收 JSON 输入
- 返回 JSON 输出
- 独立版本化（v1, v2, v3）
- 可独立测试
- 可独立发布
- 可被任意 app 消费

## 2. 命名

- kebab-case：`figure-craft` / `tts-narrate`
- 动词 + 名词 或 名词组合
- 禁止缩写（`fig` 错，`figure` 对）

## 3. 目录结构

```
atoms/<NN>-<name>/
├── v1/
│   ├── atom.yaml          ← 必需
│   ├── schema.json        ← 必需：JSON Schema
│   ├── index.js           ← 必需：实现入口
│   ├── test.js            ← 必需：测试
│   ├── README.md          ← 必需：文档
│   └── examples/          ← 推荐
│       ├── input.json
│       └── output.json
└── v2/                    # 破坏性变更时新建
    └── ...
```

`<NN>` 是 2 位数字编号，按能力顺序。

## 4. atom.yaml 完整 schema

```yaml
# 元信息（必填）
name: figure-craft                      # 原子的逻辑名
version: 1.2.0                          # semver
type: capability                        # capability | processor | sink
category: media                         # content | structure | media | interaction | infra
title: "配图生成"                        # 中文显示名
title_en: "Figure Craft"                # 英文显示名
description: |                          # 一句话描述
  根据概念描述生成双视图配图（抽象 + 解剖/类比）。

# 输入（必填）
inputs:
  - name: concept
    type: string
    required: true
    description: 概念的中文/英文描述
    example: "从坐到站时髋关节发力的生物力学"
    
  - name: mode
    type: enum
    values: [abstract, anatomy, both]
    default: both
    description: 输出模式

  - name: style
    type: enum
    values: [minimalist, watercolor, line, anatomical]
    default: minimalist
    description: 视觉风格

# 输出（必填）
outputs:
  - name: figures
    type: object[]
    description: 生成的图片列表
    schema_ref: "#/definitions/Figure"
    
  - name: cost
    type: object
    description: 本次调用的成本

# 依赖（可选）
dependencies:
  - image-search@1          # 同一项目里的其他原子
  - tts-narrate@1           # 不是真的要调，只是提示可联动

# 配置（运行时可调）
config:
  - name: size
    type: enum
    values: [small, medium, large]
    default: medium
    description: 输出尺寸
  - name: quality
    type: number
    min: 0
    max: 100
    default: 80
    description: 输出质量

# 成本（参考）
cost:
  per_call_usd: 0.0
  per_call_seconds: 1
  external_calls: 0

# 适配器依赖（必填）
adapters:
  - image: [canvas, unsplash, stable-diffusion]   # 此原子支持的 image adapter

# 测试（必填）
testing:
  golden_files: ["examples/"]
  coverage_required: 80
  fixtures:
    - "examples/input1.json"
    - "examples/input2.json"

# 元数据
authors: [wcaca]
license: MIT
homepage: https://github.com/wcaca/atomlearn
created: 2026-06-18
updated: 2026-06-18
```

## 5. schema.json

必须符合 JSON Schema Draft 2020-12：

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://atomlearn.dev/schemas/figure-craft-v1.json",
  "title": "FigureCraft Input/Output",
  "type": "object",
  "definitions": {
    "Figure": {
      "type": "object",
      "required": ["id", "kind", "url", "format"],
      "properties": {
        "id": { "type": "string" },
        "kind": { "enum": ["abstract", "anatomy"] },
        "url": { "type": "string" },
        "format": { "enum": ["canvas", "svg", "png", "jpg", "webp"] },
        "width": { "type": "integer" },
        "height": { "type": "integer" },
        "alt": { "type": "string" }
      }
    },
    "Cost": {
      "type": "object",
      "properties": {
        "usd": { "type": "number" },
        "seconds": { "type": "number" },
        "external_calls": { "type": "integer" }
      }
    }
  },
  "properties": {
    "concept": { "type": "string", "minLength": 1 },
    "mode": { "enum": ["abstract", "anatomy", "both"], "default": "both" },
    "style": { "enum": ["minimalist", "watercolor", "line", "anatomical"], "default": "minimalist" }
  },
  "required": ["concept"]
}
```

## 6. index.js 入口

约定导出 3 个东西：

```js
// atoms/05-figure-craft/v1/index.js

export const meta = {
  name: 'figure-craft',
  version: '1.2.0',
  // 也可以从 atom.yaml 自动注入
};

/**
 * 主函数：执行原子
 * @param {object} input - 符合 schema.json 的输入
 * @param {object} ctx - 运行时上下文
 * @param {object} ctx.adapters - 可用的 adapters
 * @param {object} ctx.cache - 缓存接口
 * @param {object} ctx.logger - 日志
 * @returns {Promise<object>} - 符合 schema.json 的输出
 */
export async function run(input, ctx) {
  // 实现
  return { figures: [...], cost: {...} };
}

/**
 * 副作用：清理（可选）
 */
export async function cleanup(ctx) {
  // 释放资源
}
```

## 7. 缓存契约

- **key** = `sha256(json_canonical(input + config))`
- **value** = 输出 JSON
- 缓存在 `~/.atomlearn/cache/<atom-name>/<version>/<key>.json`
- 命中时**不调任何 adapter**

## 8. 错误约定

抛出标准 Error：

```js
throw new AtomError({
  code: 'INPUT_INVALID',       // INPUT_INVALID | ADAPTER_FAILED | TIMEOUT | QUOTA_EXCEEDED | INTERNAL
  message: 'concept is required',
  atom: 'figure-craft',
  version: '1.2.0',
  input_hash: '...',
  recoverable: true,           // runtime 是否会重试
});
```

## 9. 测试

`test.js` 至少包含 3 类用例：

```js
// 1. happy path
test('basic abstract mode', async () => {
  const out = await run({ concept: '头部转动' }, mockCtx);
  expect(out.figures).toHaveLength(1);
  expect(out.figures[0].kind).toBe('abstract');
});

// 2. 边界
test('empty concept throws INPUT_INVALID', async () => {
  await expect(run({ concept: '' }, mockCtx)).rejects.toThrow(/INPUT_INVALID/);
});

// 3. golden file（输出一致性）
test('matches golden file', async () => {
  const out = await run(readJson('examples/input.json'), mockCtx);
  expect(out).toMatchGolden('examples/output.json');
});
```

## 10. 文档（README.md）

每个原子的 README 包含 5 个部分：

```markdown
# <atom-name> · <title>

> 一句话描述

## 它做什么
- 列表

## 它不做什么
- 列表（明确边界）

## 用法
- CLI
- JS
- manifest

## 适配器
- 推荐 / 备选 / 降级

## 限制
- 配额、成本、字符限制等

## 例子
- examples/ 目录

## 路线图
- v2 计划
```

## 11. 版本演进

- **patch** (1.0.x): bug 修复、文档、测试
- **minor** (1.x.0): 新功能、向后兼容
- **major** (x.0.0): 破坏性变更 → **新建 v2 目录**

破坏性变更定义：
- 删输入字段
- 改输出字段类型
- 改字段名
- 改默认行为

## 12. 发布

- 推到 main → CI 跑测试
- 测试过 → 自动发 npm：`@atomlearn/figure-craft@1.2.0`
- 文档自动更新到 docs-site

## 13. 验证

提交前跑：

```bash
atomlearn validate atoms/05-figure-craft
```

会检查：
- ✅ 有 atom.yaml / schema.json / index.js / test.js / README.md
- ✅ yaml 合法
- ✅ schema.json 是合法 JSON Schema
- ✅ schema.json 包含 inputs/outputs 中所有字段
- ✅ index.js 导出 `run`
- ✅ test.js 跑过
- ✅ 至少 1 个 examples/

## 14. 反模式

❌ 原子互相硬依赖（用 dependencies 字段声明）
❌ 原子里写死的 adapter 调用（必须走 ctx.adapters）
❌ 原子里直接读环境变量（从 ctx.config 拿）
❌ 原子里有全局状态
❌ 原子的输出依赖执行时间（如 random）
❌ 原子做两件事（违反单一职责）
