# AtomLearn · 整体架构

> 仓库 https://github.com/wcaca/atomlearn

## 整体架构（5 分钟读懂）

```
manifest.yaml ──→ Parser ──→ Scheduler ──→ Executor ──→ Deploy
   (项目配置)      (解析)     (算 DAG)    (按层跑)   (出 dist)

                ↑                            ↓
                └──── Adapters (TTS/图/视频/部署) ←┘
```

## 已落地的 5 个组件

| 文件 | 行数 | 干啥 |
|------|------|------|
| `core/parser.js` | 156 | 极简 YAML 解析（不引第三方库） |
| `core/scheduler.js` | 50 | DAG + 拓扑排序 + 分层并行 |
| `core/executor.js` | 110 | 执行引擎 + content-hash 缓存 |
| `atoms/index.js` | 290 | 7 个原子内置实现 |
| `apps/cli/build.js` | 95 | CLI 入口 + 漂亮输出 |

**总代码量 < 700 行**，包含端到端可跑通。

## 跑通验证

```bash
$ node apps/cli/build.js ./examples/tiny/manifest.yaml

📚 小练习 (tiny)
   最小可运行示例：2 节课 · 文本 → 结构化 → 配图占位 → 朗读占位

📋 Execution plan (6 atoms, 4 layers):
  Layer 0: content-extract, figure-craft, tts-narrate  [parallel]
  Layer 1: structure-builder
  Layer 2: toc-action
  Layer 3: deploy

▶ Layer 1/4
  ✓ content-extract: 14 nodes, 2 lessons
  ✓ figure-craft (2ms)
  ✓ tts-narrate (0ms)
▶ Layer 2/4
  ✓ structure-builder: 2 lessons
▶ Layer 3/4
  ✓ toc-action: 2 action groups
▶ Layer 4/4
  ✓ deploy (16ms)

🎉 Build complete (71ms)
✓ Content: 14 nodes, "《小练习》"
✓ Structure: 2 lessons
     • 第 1 课 · 感受手 (6 节点)
     • 第 2 课 · 转动头部 (7 节点)
✓ Actions: 2 groups
✓ Output: file://.../dist

第二次跑（全缓存）:
🎉 Build complete (33ms)  ← 快 50%
⚡ content-extract (cached)
⚡ figure-craft (cached)
...
```

## 关键设计决策（已落地）

1. **零外部依赖**（除 node 内置） — 避免 npm 起步卡
2. **content-hash 缓存** — 第二次构建 < 50ms
3. **DAG 并行** — Layer 0 三个原子同时跑
4. **adapter 抽象**（预留）— 框架已就位
5. **manifest 驱动** — 项目配置和代码分离

## 待办（按优先级）

- [ ] 用真正的 YAML 库（`js-yaml`）替换手写解析
- [ ] 接入 `ajv` 校验 manifest schema
- [ ] 实现 8 个还没写代码的原子（03/04/06/08/09/11/12/13）
- [ ] adapter 真实接入（先做 TTS minimax）
- [ ] 第二个项目：动中觉察（迁入现有 6 脚本）
- [ ] web 渲染层（React/Vite 通用模板）
- [ ] CI/CD（GitHub Actions）

## 7 个已实现原子

| 原子 | 状态 | 说明 |
|------|------|------|
| content-extract | ✅ | 读 txt，按"第 N 课"拆 |
| structure-builder | ✅ | 抽 lessons/sections |
| figure-craft | ✅ | SVG 占位（待换 Canvas） |
| tts-narrate | ✅ | 返回元数据（待接 TTS adapter） |
| toc-action | ✅ | 提取动作清单 |
| deploy | ✅ | 写 dist/build-summary.json |
| search | ✅ | 建 keyword 索引 |

## 下一步给我建议

1. **先动哪个？**
   - 接入真 TTS adapter（让 audio 真出声音）
   - 把 atm 迁入（验证完整生产流程）
   - 加 web 渲染层（出真页面）

2. **怎么测？**
   - 单元测试（每个原子）
   - 端到端测试（跑 example）
   - 对比测试（vs 现成方案）
