// core/scheduler.js
// DAG 调度器

// 原子依赖关系（硬编码 v1，v2 时改成 manifest 里声明）
const ATOM_DEPS = {
  'content-extract': [],
  'structure-builder': ['content-extract'],
  'concept-extract': ['content-extract'],
  'summary': ['content-extract'],
  'figure-craft': [],
  'image-search': [],
  'tts-narrate': [],
  'animation': [],
  'video-gen': [],
  'toc-action': ['structure-builder'],
  'timer': [],
  'bookmark': [],
  'progress': ['structure-builder'],
  'deploy': ['content-extract', 'structure-builder', 'toc-action', 'figure-craft', 'tts-narrate', 'concept-extract', 'summary', 'image-search', 'animation', 'video-gen', 'timer', 'bookmark', 'progress', 'search'],  // 几乎所有原子完成后
  'search': ['content-extract'],
};

class Scheduler {
  plan(atoms) {
    const enabled = atoms.filter(a => a.enabled !== false);
    const names = enabled.map(a => a.name);
    
    // 拓扑排序
    const visited = new Set();
    const order = [];
    const visit = (name) => {
      if (visited.has(name)) return;
      visited.add(name);
      const deps = ATOM_DEPS[name] || [];
      for (const dep of deps) {
        if (names.includes(dep)) visit(dep);
      }
      order.push(name);
    };
    
    for (const a of enabled) visit(a.name);
    
    // 分层（同一层可并行）
    const layers = [];
    const nameToLayer = {};
    for (const name of order) {
      const deps = ATOM_DEPS[name] || [];
      const myLayer = deps.length === 0 ? 0 :
        Math.max(...deps.filter(d => names.includes(d)).map(d => nameToLayer[d])) + 1;
      nameToLayer[name] = myLayer;
      layers[myLayer] = layers[myLayer] || [];
      layers[myLayer].push(name);
    }
    
    return { order, layers, deps: ATOM_DEPS };
  }
}

module.exports = { Scheduler, ATOM_DEPS };
