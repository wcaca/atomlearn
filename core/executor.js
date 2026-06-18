// core/executor.js
// 执行引擎
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');

class Executor {
  constructor(registry, scheduler, cacheDir) {
    this.registry = registry;
    this.scheduler = scheduler;
    this.cacheDir = cacheDir;
  }
  
  async run(manifest, atoms, logger) {
    const plan = this.scheduler.plan(atoms);
    
    logger.log(`\n📋 Execution plan (${plan.order.length} atoms, ${plan.layers.length} layers):`);
    plan.layers.forEach((layer, i) => {
      logger.log(`  Layer ${i}: ${layer.join(', ')}${layer.length > 1 ? '  [parallel]' : ''}`);
    });
    logger.log('');
    
    const results = {};
    const ctx = {
      manifest,
      projectDir: process.cwd(),
      manifestDir: manifest._dir || process.cwd(),
      logger: {
        log: (msg) => logger.log(msg),
      },
    };
    
    for (let i = 0; i < plan.layers.length; i++) {
      const layer = plan.layers[i];
      logger.log(`▶ Layer ${i + 1}/${plan.layers.length}`);
      
      const promises = layer.map(async (name) => {
        const atom = this.registry.get(name);
        if (!atom) {
          logger.log(`  ⚠️  atom ${name} not implemented, skip`);
          return null;
        }
        
        // 收集输入
        const deps = plan.deps[name] || [];
        const input = {};
        for (const dep of deps) {
          if (results[dep]) {
            // 把上游输出展开
            const depResult = results[dep];
            input[dep] = depResult[dep] || depResult;
          }
        }
        
        // 直接传 input（content-extract 接收原始输入）
        let actualInput;
        if (name === 'content-extract') {
          actualInput = manifest.input;
        } else {
          actualInput = input;
        }
        
        // 缓存检查
        const cacheKey = this.cacheKey(name, actualInput);
        const cached = this.cacheGet(cacheKey);
        if (cached) {
          logger.log(`  ⚡ ${name} (cached)`);
          results[name] = { [name]: cached };
          return;
        }
        
        // 执行
        const start = Date.now();
        const result = await atom.run(actualInput, ctx);
        const duration = Date.now() - start;
        
        logger.log(`  ✓ ${name} (${duration}ms)`);
        
        // 缓存
        this.cacheSet(cacheKey, result);
        
        results[name] = { [name]: result };
      });
      
      await Promise.all(promises);
    }
    
    return { results, plan };
  }
  
  cacheKey(name, input) {
    const canonical = JSON.stringify(input, Object.keys(input).sort());
    return crypto.createHash('sha256').update(`${name}::${canonical}`).digest('hex').slice(0, 16);
  }
  
  cacheGet(key) {
    const path = `${this.cacheDir}/${key}.json`;
    if (!fs.existsSync(path)) return null;
    return JSON.parse(fs.readFileSync(path, 'utf-8'));
  }
  
  cacheSet(key, value) {
    fs.mkdirSync(this.cacheDir, { recursive: true });
    fs.writeFileSync(`${this.cacheDir}/${key}.json`, JSON.stringify(value));
  }
}

module.exports = { Executor };
