# Adapter 规范 v1

> Adapter = 原子和外部世界的桥梁。
> 每种外部服务（TTS/图像/视频/部署/后端/搜索/抽取）都有统一接口。

## 1. 设计原则

1. **接口统一** — 同类 adapter 行为一致
2. **可插拔** — 改一个名字切换整个栈
3. **降级优雅** — 失败不致命
4. **可观测** — 每次调用都记成本/耗时/配额
5. **凭证隔离** — 从 env 读，不入仓

## 2. Adapter 分类

| 能力 | 接口文件 | 现成实现 |
|------|---------|---------|
| extract | `adapters/extract/base.ts` | jina / readability / firecrawl / marker / docling |
| tts | `adapters/tts/base.ts` | minimax / elevenlabs / openai / azure / edge / bark |
| image | `adapters/image/base.ts` | canvas (内置) / unsplash / pexels / stable-diffusion / dall-e |
| video | `adapters/video/base.ts` | minimax / heygen / runway / pika / luma / kling |
| deploy | `adapters/deploy/base.ts` | cloudflare / vercel / netlify / pages / railway |
| backend | `adapters/backend/base.ts` | localstorage / supabase / pocketbase / firebase / convex |
| search | `adapters/search/base.ts` | local / meilisearch / algolia / orama / flexsearch |
| analytics | `adapters/analytics/base.ts` | none / plausible / umami / ga |

## 3. Adapter 接口

### 3.1 TTS Adapter

```ts
interface TTSAdapter {
  // 元信息
  name: string;                  // "minimax"
  version: string;               // "1.0.0"
  cost: { per_1k_chars_usd: number };
  quota?: { per_5h: number; current: number; reset_at: number };
  capabilities: {
    languages: string[];         // ["zh", "en"]
    emotions: string[];          // ["neutral", "happy", "sad"]
    speed_range: [number, number]; // [0.5, 2.0]
    max_chars: number;            // 5000
  };
  
  // 主方法
  synthesize(req: {
    text: string;
    voice?: string;
    speed?: number;
    emotion?: string;
    format?: "mp3" | "wav" | "pcm";
  }): Promise<{
    audio: Buffer | string;       // Buffer 或 URL
    duration_sec: number;
    hash: string;                 // 用于去重
    cost_usd: number;
    metadata: Record<string, any>;
  }>;
  
  // 健康
  healthCheck(): Promise<{ ok: boolean; latency_ms: number; error?: string }>;
  
  // 凭证检查
  checkCredentials(): Promise<{ ok: boolean; missing: string[] }>;
}
```

### 3.2 Image Adapter

```ts
interface ImageAdapter {
  name: string;
  kind: "static" | "generated" | "searched";
  
  generate?(req: {
    prompt: string;
    negative_prompt?: string;
    width: number;
    height: number;
    style?: string;
  }): Promise<{
    image_url: string;             // CDN URL or base64
    cost_usd: number;
  }>;
  
  search?(req: {
    query: string;
    per_page: number;
    orientation?: "landscape" | "portrait" | "square";
  }): Promise<{
    results: Array<{
      id: string;
      url: string;
      thumb: string;
      author: string;
      license: string;
    }>;
  }>;
  
  upload?(req: { file: Buffer; filename: string }): Promise<{ url: string }>;
}
```

### 3.3 Video Adapter

```ts
interface VideoAdapter {
  name: string;
  duration_range: [number, number]; // [6, 10]
  resolution_range: ["768P", "1080P"];
  
  generate(req: {
    prompt: string;
    input_image_url?: string;
    duration: 6 | 10;
    resolution: "768P" | "1080P";
  }): Promise<{
    video_url: string;
    cost_usd: number;
  }>;
}
```

### 3.4 Deploy Adapter

```ts
interface DeployAdapter {
  name: string;
  
  deploy(req: {
    dist_dir: string;              // 静态文件目录
    domain: string;                // "atm.example.com"
    config?: {
      pwa: boolean;
      headers?: Record<string, string>;
    };
  }): Promise<{
    url: string;                   // 公开 URL
    deploy_id: string;
    deployed_at: number;
  }>;
  
  rollback(deploy_id: string): Promise<void>;
  
  list(): Promise<Array<{
    deploy_id: string;
    url: string;
    deployed_at: number;
  }>>;
}
```

### 3.5 Backend Adapter

```ts
interface BackendAdapter {
  name: string;
  storage: "local" | "cloud";
  
  // 用户数据
  put(key: string, value: any, opts?: { ttl?: number }): Promise<void>;
  get(key: string): Promise<any | null>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
  
  // 同步（可选）
  sync?(user_id: string): Promise<{ uploaded: number; downloaded: number }>;
}
```

### 3.6 Search Adapter

```ts
interface SearchAdapter {
  name: string;
  type: "keyword" | "semantic" | "hybrid";
  
  index(docs: Array<{ id: string; title: string; body: string; tags?: string[] }>): Promise<{ indexed: number }>;
  
  search(query: string, opts?: { limit?: number; filters?: any }): Promise<Array<{
    id: string;
    title: string;
    snippet: string;
    score: number;
  }>>;
}
```

## 4. Adapter 实现示例

### 4.1 MiniMax TTS

```ts
// adapters/tts/minimax/adapter.ts
import { TTSAdapter } from '../base';
import { TTSClient } from 'minimax-sdk';

export class MiniMaxTTS implements TTSAdapter {
  name = 'minimax';
  version = '1.0.0';
  cost = { per_1k_chars_usd: 0.0 };  // 配额内
  quota = { per_5h: 3, current: 0, reset_at: 0 };
  
  capabilities = {
    languages: ['zh', 'en'],
    emotions: ['neutral'],
    speed_range: [0.5, 2.0],
    max_chars: 5000,
  };
  
  private client: TTSClient;
  
  constructor() {
    this.client = new TTSClient({ apiKey: process.env.MINIMAX_API_KEY });
  }
  
  async synthesize(req) {
    if (this.quota.current >= this.quota.per_5h) {
      throw new Error('QUOTA_EXCEEDED');
    }
    
    const start = Date.now();
    const result = await this.client.synthesize({
      text: req.text,
      voice: req.voice || 'male-qn-qingse',
      speed: req.speed || 0.85,
      emotion: req.emotion,
    });
    
    this.quota.current++;
    this.quota.reset_at = start + 5 * 60 * 60 * 1000;
    
    return {
      audio: result.audio,
      duration_sec: result.duration,
      hash: sha256(req.text),
      cost_usd: 0,
      metadata: { latency_ms: Date.now() - start },
    };
  }
  
  async healthCheck() {
    try {
      await this.client.test();
      return { ok: true, latency_ms: 100 };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }
  
  async checkCredentials() {
    if (!process.env.MINIMAX_API_KEY) {
      return { ok: false, missing: ['MINIMAX_API_KEY'] };
    }
    return { ok: true, missing: [] };
  }
}
```

## 5. 路由器

```ts
// adapters/tts/index.ts
class TTSRouter {
  private adapters: Map<string, TTSAdapter> = new Map();
  private quotaTracker: QuotaTracker;
  
  register(adapter: TTSAdapter) {
    this.adapters.set(adapter.name, adapter);
  }
  
  async synthesize(req, opts: { primary: string; fallback: string[]; policy: 'cost' | 'quality' }) {
    const chain = [opts.primary, ...opts.fallback];
    
    for (const name of chain) {
      const adapter = this.adapters.get(name);
      if (!adapter) continue;
      
      if (this.quotaTracker.isExhausted(name)) continue;
      
      try {
        return await adapter.synthesize(req);
      } catch (e) {
        if (e.code === 'QUOTA_EXCEEDED') {
          this.quotaTracker.markExhausted(name);
          continue;
        }
        // 其他错误：重试一次
        try {
          return await adapter.synthesize(req);
        } catch (e2) {
          continue;
        }
      }
    }
    
    // 全部失败：降级到内置（Web Speech API）
    return this.fallbackWebSpeech(req);
  }
}
```

## 6. 健康检查

```bash
atomlearn doctor
```

输出每个 adapter 状态：

```
✅ minimax tts: ok (latency 200ms, quota 2/3)
✅ cloudflare deploy: ok (latency 80ms)
❌ elevenlabs tts: missing ELEVENLABS_API_KEY
⚠️  unsplash image: rate limited (resets in 12m)
```

## 7. 成本报告

```bash
atomlearn cost-report --since=2026-06-01
```

输出：

```
┌────────────┬─────────┬───────────┬──────────┐
│ Adapter    │ Calls   │ Cost USD  │ Quota    │
├────────────┼─────────┼───────────┼──────────┤
│ minimax tts│  245    │   0.00    │ 245/3*5h│
│ unsplash   │   18    │   0.00    │ 18/50h   │
│ heygen vid │    3    │   3.00    │ 3/3*5h   │
│ cloudflare │   12    │   0.00    │ -        │
└────────────┴─────────┴───────────┴──────────┘
Total: $3.00
```

## 8. 自定义 Adapter

可以把自己的服务包成 adapter：

```ts
// adapters/tts/my-custom/adapter.ts
import { TTSAdapter } from '../../base';

export class MyCustomTTS implements TTSAdapter {
  name = 'my-custom';
  // ... 实现所有方法
}
```

在 `adapters/tts/index.ts` 注册：

```ts
import { MyCustomTTS } from './my-custom/adapter';
router.register(new MyCustomTTS());
```

## 9. 何时该写新 Adapter

- 你有自建能力（自己的 TTS、自己的图像生成模型）
- 你想统一多个供应商
- 现有 adapter 不满足需求（如：太慢、太贵、太差）
- 你要 demo 某个外部服务

写新 adapter 是 atomlearn 鼓励的扩展点。

## 10. 反模式

❌ 在 adapter 里写业务逻辑（应该写在原子）
❌ adapter 之间互相调用
❌ adapter 直接读写文件（应该通过 ctx）
❌ adapter 缓存逻辑（应该由 runtime 处理）
❌ adapter 之间共享状态
