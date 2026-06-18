# Core Runtime 设计 v1

> Runtime = 解析 manifest → 调度原子 → 调 adapter → 缓存 → 部署 → 永久 URL
> 一气呵成。

## 1. 一图概览

```
manifest.yaml
    ↓
┌──────────────────┐
│  1. Parser       │  解析 manifest + 校验
└────────┬─────────┘
         ↓
┌──────────────────┐
│  2. Resolver     │  解析原子版本 + 选 adapter
└────────┬─────────┘
         ↓
┌──────────────────┐
│  3. Scheduler    │  算 DAG，拓扑排序，决定执行顺序
└────────┬─────────┘
         ↓
┌──────────────────┐
│  4. Executor     │  并行/串行执行原子，调 adapter
└────────┬─────────┘
         ↓
┌──────────────────┐
│  5. Cache        │  命中跳过，调外部前查后存
└────────┬─────────┘
         ↓
┌──────────────────┐
│  6. Deployer     │  调 deploy adapter
└────────┬─────────┘
         ↓
   永久 URL 输出
```

## 2. Parser

```ts
// core/parser.ts
import yaml from 'js-yaml';
import Ajv from 'ajv';

export class ManifestParser {
  private ajv = new Ajv();
  private schema = require('../schemas/manifest.schema.json');
  private validator = this.ajv.compile(this.schema);
  
  parse(path: string): Manifest {
    const raw = fs.readFileSync(path, 'utf-8');
    const data = yaml.load(raw);
    
    if (!this.validator(data)) {
      throw new ManifestError('INVALID', this.validator.errors);
    }
    
    return data as Manifest;
  }
}
```

## 3. Resolver

把 manifest 里的 `content-extract@^1.0.0` 解析成实际安装的 `content-extract@1.2.3`。

```ts
// core/resolver.ts
export class AtomResolver {
  private registry: AtomRegistry;
  
  resolve(manifest: Manifest): ResolvedPlan {
    const atoms: ResolvedAtom[] = [];
    const adapters = new Map<string, Adapter>();
    
    for (const a of manifest.atoms) {
      if (!a.enabled) continue;
      
      // 找匹配版本
      const atom = this.registry.find(a.name, a.version);
      if (!atom) throw new Error(`Atom ${a.name}@${a.version} not found`);
      
      // 合并配置：manifest > atom 默认
      const config = { ...atom.defaultConfig, ...a.config };
      
      atoms.push({ name: a.name, version: atom.version, config });
    }
    
    // 解析 adapters
    for (const [capability, choice] of Object.entries(manifest.adapters)) {
      const adapter = this.adapters.get(capability).get(choice);
      if (!adapter) throw new Error(`Adapter ${capability}:${choice} not found`);
      adapters.set(capability, adapter);
    }
    
    return { atoms, adapters };
  }
}
```

## 4. Scheduler

算执行顺序（DAG）：

```ts
// core/scheduler.ts
export class Scheduler {
  plan(atoms: ResolvedAtom[]): ExecutionPlan {
    // 1. 找每个原子的依赖
    const graph = new Map<string, string[]>();
    for (const a of atoms) {
      const deps = a.dependencies || [];  // 从 atom.yaml 读
      graph.set(a.name, deps.map(d => d.split('@')[0]));
    }
    
    // 2. 拓扑排序
    const order = topologicalSort(graph);
    
    // 3. 找可并行的（同一层）
    const layers: string[][] = [];
    for (const name of order) {
      const deps = graph.get(name) || [];
      const layerIdx = deps.length === 0 ? 0 : 
        Math.max(...deps.map(d => layers.findIndex(l => l.includes(d)))) + 1;
      layers[layerIdx] = layers[layerIdx] || [];
      layers[layerIdx].push(name);
    }
    
    return { layers, graph, order };
  }
}
```

例如：

```yaml
atoms:
  - content-extract@v1        # 无依赖
  - structure-builder@v1     # 依赖 content-extract
  - figure-craft@v1          # 依赖 structure-builder
  - tts-narrate@v1           # 依赖 structure-builder
  - deploy@v1                # 依赖所有
```

DAG：

```
content-extract
       ↓
   structure-builder
    ↙        ↘
figure-craft   tts-narrate
    ↘        ↙
      deploy
```

执行层：

```ts
[
  ['content-extract'],
  ['structure-builder'],
  ['figure-craft', 'tts-narrate'],  // 并行
  ['deploy']
]
```

## 5. Executor

```ts
// core/executor.ts
export class Executor {
  async run(plan: ExecutionPlan, ctx: RunContext) {
    const results = new Map<string, any>();
    
    for (const layer of plan.layers) {
      ctx.logger.info(`Running layer: ${layer.join(', ')}`);
      
      // 同层并行
      const promises = layer.map(async (name) => {
        const atom = ctx.resolver.get(name);
        const input = this.gatherInput(name, plan, results);
        
        // 查缓存
        const cacheKey = this.cacheKey(name, atom.config, input);
        const cached = await ctx.cache.get(cacheKey);
        if (cached) {
          ctx.logger.info(`Cache hit: ${name}`);
          return cached;
        }
        
        // 执行
        const start = Date.now();
        let result;
        try {
          result = await atom.run(input, {
            adapters: ctx.adapters,
            config: atom.config,
            cache: ctx.cache,
            logger: ctx.logger.child(name),
          });
        } catch (e) {
          if (e.recoverable) {
            // 重试
            result = await this.retry(atom, input, ctx);
          } else {
            throw e;
          }
        }
        
        await ctx.cache.set(cacheKey, result);
        ctx.logger.info(`${name} done in ${Date.now() - start}ms`);
        return result;
      });
      
      const layerResults = await Promise.all(promises);
      layer.forEach((name, i) => results.set(name, layerResults[i]));
    }
    
    return results;
  }
  
  private gatherInput(name, plan, results) {
    // 从 results 里取上游输出
    const deps = plan.graph.get(name) || [];
    return Object.fromEntries(
      deps.map(d => [d, results.get(d)])
    );
  }
}
```

## 6. Cache

```ts
// core/cache.ts
export class Cache {
  private dir: string;
  
  constructor(dir = '~/.atomlearn/cache') {
    this.dir = dir.replace('~', os.homedir());
  }
  
  key(name: string, config: any, input: any): string {
    const canonical = JSON.stringify({ name, config, input }, Object.keys({...config, ...input}).sort());
    return sha256(canonical);
  }
  
  async get(key: string): Promise<any | null> {
    const path = `${this.dir}/${key}.json`;
    if (!fs.existsSync(path)) return null;
    const stat = fs.statSync(path);
    if (Date.now() - stat.mtimeMs > this.ttlDays * 86400 * 1000) return null;
    return JSON.parse(fs.readFileSync(path, 'utf-8'));
  }
  
  async set(key: string, value: any) {
    const path = `${this.dir}/${key}.json`;
    fs.mkdirSync(path.dirname(), { recursive: true });
    fs.writeFileSync(path, JSON.stringify(value));
  }
}
```

## 7. 增量构建

```ts
// core/incremental.ts
export class Incremental {
  async shouldRerun(atom: ResolvedAtom, projectDir: string): boolean {
    const inputHash = await this.hashInput(projectDir);
    const lastHash = await this.readLastHash(projectDir, atom.name);
    return inputHash !== lastHash;
  }
  
  private async hashInput(dir: string) {
    // 计算整个项目目录的 hash（基于文件内容 + mtime）
    const files = glob.sync(`${dir}/**/*.{txt,md,json,epub}`);
    const hash = crypto.createHash('sha256');
    for (const f of files) {
      hash.update(fs.readFileSync(f));
      hash.update(fs.statSync(f).mtime.toISOString());
    }
    return hash.digest('hex');
  }
}
```

## 8. 错误处理

```ts
// core/errors.ts
export class AtomError extends Error {
  constructor(public opts: {
    code: 'INPUT_INVALID' | 'ADAPTER_FAILED' | 'TIMEOUT' | 'QUOTA_EXCEEDED' | 'INTERNAL';
    message: string;
    atom: string;
    version: string;
    input_hash?: string;
    recoverable: boolean;
    cause?: Error;
  }) {
    super(`[${opts.atom}@${opts.version}] ${opts.code}: ${opts.message}`);
    this.code = opts.code;
    this.recoverable = opts.recoverable;
    this.atom = opts.atom;
  }
}

// 重试策略
async function retry(fn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!e.recoverable || i === maxRetries - 1) throw e;
      await sleep(2 ** i * 1000);  // 指数退避
    }
  }
}
```

## 9. 监控

每次 build 写 `runs/<date>/<run-id>.jsonl`：

```jsonl
{"ts":1718700000,"atom":"content-extract","event":"start"}
{"ts":1718700001,"atom":"content-extract","event":"end","duration_ms":850}
{"ts":1718700002,"atom":"figure-craft","event":"start","input_hash":"abc..."}
{"ts":1718700003,"atom":"figure-craft","event":"cache_hit","key":"..."}
{"ts":1718700004,"atom":"tts-narrate","event":"adapter_call","adapter":"minimax","cost_usd":0.0}
{"ts":1718700005,"atom":"deploy","event":"end","url":"https://..."}
```

可视化：

```bash
atomlearn run-history --project=atm
```

## 10. 并发与隔离

- 同一原子多个实例可并行（不同节点）
- 同一 adapter 调用串行（避免超额）
- 不同 project 完全隔离

```ts
class ConcurrencyLimiter {
  private locks = new Map<string, Promise<any>>();
  
  async withLock(key: string, fn: () => Promise<any>) {
    const prev = this.locks.get(key) || Promise.resolve();
    const next = prev.then(fn, fn);
    this.locks.set(key, next);
    try {
      return await next;
    } finally {
      if (this.locks.get(key) === next) this.locks.delete(key);
    }
  }
}
```

## 11. 整个 Build 命令的实现

```ts
// apps/cli/build.ts
export async function build(manifestPath: string) {
  const parser = new ManifestParser();
  const resolver = new AtomResolver();
  const scheduler = new Scheduler();
  const executor = new Executor();
  const deployer = new Deployer();
  
  const logger = new Logger();
  const cache = new Cache();
  const ctx: RunContext = { logger, cache, ... };
  
  // 1. Parse
  const manifest = parser.parse(manifestPath);
  logger.info(`Manifest: ${manifest.project.name}`);
  
  // 2. Resolve
  const plan = resolver.resolve(manifest);
  
  // 3. Schedule
  const exec = scheduler.plan(plan.atoms);
  logger.info(`Execution order: ${exec.order.join(' → ')}`);
  
  // 4. Execute
  const results = await executor.run(exec, ctx);
  
  // 5. Package
  const dist = await package_(results, manifest);
  
  // 6. Deploy
  if (manifest.atoms.find(a => a.name === 'deploy' && a.enabled)) {
    const url = await deployer.deploy(dist, plan.adapters.get('deploy'), manifest.output.domain);
    logger.info(`Deployed: ${url}`);
    return { url, dist };
  }
  
  return { dist };
}
```

## 12. 命令清单

```bash
atomlearn build                 # 跑完整 build
atomlearn dev                   # 热重载（监听输入变化）
atomlearn validate              # 校验 manifest
atomlearn validate <atom>       # 校验某个原子
atomlearn new-atom <name>       # 新建原子脚手架
atomlearn new-project <name>    # 新建项目
atomlearn doctor                # 查所有 adapter 健康
atomlearn cost-report           # 成本统计
atomlearn run-history           # 看 build 历史
atomlearn clean-cache           # 清缓存
atomlearn publish <atom>        # 发到 npm
atomlearn docs                  # 生成文档站
```

## 13. 配置

`~/.atomlearn/config.yaml`：

```yaml
cache:
  dir: ~/.atomlearn/cache
  ttl_days: 30
network:
  timeout_ms: 30000
  retries: 3
concurrency:
  per_atom: 5
  per_adapter: 1
log:
  level: info  # debug | info | warn | error
  format: pretty  # pretty | json
```

## 14. 扩展点

Runtime 本身通过以下方式扩展：

1. **新原子** — `atomlearn new-atom`，自己写实现
2. **新 adapter** — 实现接口 + 在 registry 注册
3. **新 manifest 字段** — 修改 schema（向后兼容）
4. **新构建钩子** — `pre_build` / `post_build` 跑自定义脚本
5. **新 CLI 命令** — 在 `apps/cli/` 加文件
