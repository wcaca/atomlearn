#!/usr/bin/env node
// apps/cli/build.js
// atomlearn build <manifest-path>

const path = require('path');
const fs = require('fs');
const os = require('os');
const { ManifestParser } = require('../../core/parser.js');
const { Scheduler } = require('../../core/scheduler.js');
const { Executor } = require('../../core/executor.js');
const { registry } = require('../../atoms/index.js');

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
};

const logger = {
  log: (msg) => console.log(msg),
  info: (msg) => console.log(`${colors.blue}ℹ${colors.reset} ${msg}`),
  success: (msg) => console.log(`${colors.green}✓${colors.reset} ${msg}`),
  warn: (msg) => console.log(`${colors.yellow}⚠${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}✗${colors.reset} ${msg}`),
};

async function build(manifestPath) {
  const startTime = Date.now();
  
  // 1. Parse manifest
  logger.info(`Building ${path.resolve(manifestPath)}`);
  const parser = new ManifestParser();
  const manifest = parser.parse(manifestPath);
  manifest._dir = path.dirname(path.resolve(manifestPath));
  
  console.log('');
  console.log(`${colors.bold}📚 ${manifest.project.name}${colors.reset} ${colors.dim}(${manifest.project.slug})${colors.reset}`);
  if (manifest.project.description) {
    console.log(`   ${colors.dim}${manifest.project.description}${colors.reset}`);
  }
  console.log('');
  
  // 2. Setup
  const cacheDir = path.join(os.homedir(), '.atomlearn', 'cache', manifest.project.slug);
  const scheduler = new Scheduler();
  const executor = new Executor(registry, scheduler, cacheDir);
  
  // 3. Run
  const { results, plan } = await executor.run(manifest, manifest.atoms, logger);
  
  // 4. Summary
  const totalDuration = Date.now() - startTime;
  console.log('');
  console.log(`${colors.bold}🎉 Build complete${colors.reset} ${colors.dim}(${totalDuration}ms)${colors.reset}`);
  
  // 输出关键数据
  if (results['content-extract']?.['content-extract']) {
    const c = results['content-extract']['content-extract'];
    logger.success(`Content: ${c.content.nodes.length} nodes, "${c.content.meta.title}"`);
  }
  if (results['structure-builder']?.['structure-builder']) {
    const s = results['structure-builder']['structure-builder'];
    logger.success(`Structure: ${s.structure.lessons.length} lessons`);
    s.structure.lessons.forEach(l => {
      console.log(`     ${colors.dim}•${colors.reset} 第 ${l.no} 课 · ${l.short} ${colors.dim}(${l.nodes.length} 节点)${colors.reset}`);
    });
  }
  if (results['toc-action']?.['toc-action']) {
    const a = results['toc-action']['toc-action'];
    logger.success(`Actions: ${a.actions.length} groups`);
  }
  if (results['deploy']?.['deploy']) {
    const d = results['deploy']['deploy'];
    logger.success(`Output: ${d.url}`);
  }
  
  console.log('');
  console.log(`${colors.dim}Cache: ${cacheDir}${colors.reset}`);
  console.log('');
  
  return { results, manifest };
}

// CLI 入口
if (require.main === module) {
  const manifestPath = process.argv[2] || './examples/tiny/manifest.yaml';
  build(manifestPath).catch(e => {
    console.error(`${colors.red}${colors.bold}Build failed${colors.reset}`);
    console.error(e);
    process.exit(1);
  });
}

module.exports = { build };
