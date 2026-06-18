// atoms/index.js
// 原子注册表（v1 全部内置实现）
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class AtomRegistry {
  constructor() {
    this.atoms = new Map();
  }
  
  register(name, atom) {
    this.atoms.set(name, atom);
  }
  
  get(name) {
    return this.atoms.get(name);
  }
  
  list() {
    return Array.from(this.atoms.keys());
  }
}

// ===== content-extract =====
const contentExtract = {
  name: 'content-extract',
  version: '1.0.0',
  async run(input, ctx) {
    const sourcePath = input.source.replace(/^local:/, '');
    const fullPath = path.resolve(ctx.manifestDir || ctx.projectDir, sourcePath);
    const text = fs.readFileSync(fullPath, 'utf-8');
    
    // 简单解析：按空行拆段，"第 N 课 · 标题" 视为 h2
    const lines = text.split('\n');
    const nodes = [];
    const edges = [];
    let i = 0;
    
    // 提取标题（第一个非空行）
    let title = 'untitled';
    while (i < lines.length && !lines[i].trim()) i++;
    if (i < lines.length) title = lines[i].trim();
    
    let currentLesson = null;
    let paraCount = 0;
    let lessonCount = 0;
    
    for (; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      // 检测 "第 N 课 · 标题"
      const lessonMatch = line.match(/^第\s*(\d+)\s*课\s*[·\.\-\s]\s*(.+)$/);
      if (lessonMatch) {
        lessonCount++;
        const lessonId = `l${lessonCount}`;
        const h2Id = `h-${nodes.length + 1}`;
        nodes.push({
          id: h2Id,
          type: 'h2',
          text: `第 ${lessonMatch[1]} 课 · ${lessonMatch[2]}`,
          level: 2,
        });
        currentLesson = { id: lessonId, title: line, h2Id };
      } else {
        paraCount++;
        const pId = `p-${paraCount}`;
        nodes.push({
          id: pId,
          type: 'p',
          text: line,
          parent: currentLesson?.h2Id,
        });
      }
    }
    
    const content = {
      meta: {
        title,
        author: ctx.manifest.project.author || 'unknown',
        language: ctx.manifest.project.language || 'zh',
        source: input.source,
        hash: crypto.createHash('sha256').update(text).digest('hex').slice(0, 16),
      },
      nodes,
      edges,
    };
    
    ctx.logger.log(`  ✓ content-extract: ${nodes.length} nodes, ${lessonCount} lessons`);
    return { content };
  },
};

// ===== structure-builder =====
const structureBuilder = {
  name: 'structure-builder',
  version: '1.0.0',
  async run(input, ctx) {
    const content = input['content-extract'].content;
    const lessons = [];
    let currentLesson = null;
    
    for (const node of content.nodes) {
      const m = node.text?.match?.(/^第\s*(\d+)\s*课\s*[·\.\-\s]\s*(.+)$/);
      if (m) {
        currentLesson = {
          id: `l${m[1]}`,
          no: parseInt(m[1]),
          title: `第 ${m[1]} 课 · ${m[2]}`,
          short: m[2],
          nodes: [node.id],
        };
        lessons.push(currentLesson);
      } else if (currentLesson) {
        currentLesson.nodes.push(node.id);
      }
    }
    
    ctx.logger.log(`  ✓ structure-builder: ${lessons.length} lessons`);
    return {
      content,
      structure: {
        lessons,
        sections: [{ id: 'all', title: '全部课程', lessons: lessons.map(l => l.id) }],
      },
    };
  },
};

// ===== figure-craft (Canvas 占位) =====
const figureCraft = {
  name: 'figure-craft',
  version: '1.0.0',
  async run(input, ctx) {
    // 真实实现：调用 adapter.image.generate 或手画 Canvas
    // v1 demo: 返回 SVG 占位
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="135" viewBox="0 0 240 135">
      <rect width="240" height="135" fill="#fdf6ec" stroke="#c97b3a" stroke-width="1"/>
      <circle cx="120" cy="67" r="30" fill="none" stroke="#5a8055" stroke-width="2"/>
      <text x="120" y="72" text-anchor="middle" font-size="10" fill="#6a655c">${(input.concept || input.text || 'fig').slice(0, 8)}</text>
    </svg>`;
    
    return {
      figures: [{
        id: `fig-${crypto.createHash('md5').update(input.concept || input.text || '').digest('hex').slice(0, 6)}`,
        kind: 'abstract',
        url: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
        format: 'svg',
        width: 240,
        height: 135,
        alt: input.concept,
      }],
      cost: { usd: 0, seconds: 0.01, external_calls: 0 },
    };
  },
};

// ===== tts-narrate (占位) =====
const ttsNarrate = {
  name: 'tts-narrate',
  version: '1.0.0',
  async run(input, ctx) {
    // 真实实现：调 adapter.tts.synthesize
    // v1 demo: 不真生成，返回元数据
    const text = input.text || input.concept || 'demo';
    return {
      audio: {
        url: null,  // 真实会返回 mp3 URL
        duration_sec: Math.ceil(text.length * 0.3),
        format: 'mp3',
      },
      hash: crypto.createHash('md5').update(text).digest('hex').slice(0, 8),
      cost: { usd: 0, seconds: 0, external_calls: 0 },
    };
  },
};

// ===== toc-action =====
const tocAction = {
  name: 'toc-action',
  version: '1.0.0',
  async run(input, ctx) {
    const { content, structure } = input['structure-builder'];
    const actions = [];
    
    for (const lesson of structure.lessons) {
      const lessonNodes = lesson.nodes.map(id => content.nodes.find(n => n.id === id)).filter(Boolean);
      const steps = lessonNodes.filter(n => n.type === 'p').map(n => n.text);
      
      if (steps.length > 0) {
        actions.push({
          id: `${lesson.id}-actions`,
          lesson_id: lesson.id,
          title: lesson.short,
          steps,
          plain_explain: null,
          source: 'extracted',
        });
      }
    }
    
    ctx.logger.log(`  ✓ toc-action: ${actions.length} action groups`);
    return { actions };
  },
};

// ===== deploy (本地 dist) =====
const deploy = {
  name: 'deploy',
  version: '1.0.0',
  async run(input, ctx) {
    const distDir = path.resolve(ctx.manifestDir || ctx.projectDir, ctx.manifest.output?.build_dir || './dist');
    fs.mkdirSync(distDir, { recursive: true });
    
    // 写 manifest 摘要
    const summary = {
      project: ctx.manifest.project,
      stats: {
        content: input['content-extract']?.content?.nodes?.length || 0,
        lessons: input['structure-builder']?.structure?.lessons?.length || 0,
        actions: input['toc-action']?.actions?.length || 0,
      },
      built_at: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(distDir, 'build-summary.json'), JSON.stringify(summary, null, 2));
    
    return {
      url: `file://${distDir}`,
      deploy_id: `local-${Date.now()}`,
      deployed_at: Date.now(),
    };
  },
};

// ===== search =====
const search = {
  name: 'search',
  version: '1.0.0',
  async run(input, ctx) {
    const content = input['content-extract'].content;
    const index = content.nodes
      .filter(n => n.text)
      .map(n => ({ id: n.id, text: n.text }));
    ctx.logger.log(`  ✓ search: indexed ${index.length} nodes`);
    return { search_index: { docs: index, mode: 'keyword' } };
  },
};

// 注册所有原子
const registry = new AtomRegistry();
registry.register('content-extract', contentExtract);
registry.register('structure-builder', structureBuilder);
registry.register('figure-craft', figureCraft);
registry.register('tts-narrate', ttsNarrate);
registry.register('toc-action', tocAction);
registry.register('deploy', deploy);
registry.register('search', search);

module.exports = { registry };
