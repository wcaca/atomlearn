// core/parser.js
// 极简 manifest 解析器
// v0.1: 用正则匹配关键字段，避免写完整 YAML 解析器
const fs = require('fs');

class ManifestParser {
  parse(manifestPath) {
    const raw = fs.readFileSync(manifestPath, 'utf-8');
    const data = {};
    
    // 1. 解析 project
    const project = {};
    raw.split('\n').forEach(line => {
      const m = line.match(/^project:\s*$/);
    });
    
    // 用更直接的方式：基于"key: value"和"- item"的模式
    const lines = raw.split('\n');
    let currentSection = null;
    let currentSubsection = null;
    let currentArrayKey = null;
    let currentArray = null;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim() || line.trim().startsWith('#')) continue;
      
      // 顶层 key（无缩进）
      if (!line.startsWith(' ') && !line.startsWith('\t')) {
        const m = line.match(/^([a-z_]+):\s*(.*)$/);
        if (m) {
          const key = m[1];
          const val = m[2].trim();
          if (val === '') {
            currentSection = key;
            // 预判下一行是数组项则初始化为数组
            const next = lines[i + 1];
            if (next && (next.match(/^  - /) || next.match(/^    - /))) {
              data[key] = [];
              currentArrayKey = '__top__';
              currentArray = data[key];
            } else {
              data[key] = {};
            }
            currentSubsection = null;
          } else {
            data[key] = parseValue(val);
            currentSection = null;
          }
        }
        continue;
      }
      
      // 1 级缩进 = 当前 section 下的字段
      if (line.match(/^  - /) && currentSection) {
        // 数组项
        const m = line.match(/^  -\s+(.*)$/);
        if (m) {
          if (Array.isArray(data[currentSection])) {
            data[currentSection].push(parseValue(m[1]));
          } else {
            // 退化：放进子字段
            currentArrayKey = '__inline__';
            if (!data[currentSection][currentArrayKey]) {
              data[currentSection][currentArrayKey] = [];
            }
            data[currentSection][currentArrayKey].push(parseValue(m[1]));
          }
        }
        continue;
      }
      if (line.match(/^  [^ ]/) && currentSection && !currentSubsection && !currentArrayKey) {
        const m = line.match(/^  ([a-z_]+):\s*(.*)$/);
        if (m) {
          const key = m[1];
          const val = m[2].trim();
          if (val === '') {
            // 嵌套对象/数组
            const next = lines[i + 1];
            if (next && next.trim().startsWith('- ')) {
              currentArrayKey = key;
              currentArray = [];
              data[currentSection][key] = currentArray;
              currentSubsection = null;
            } else {
              currentSubsection = key;
              data[currentSection][key] = {};
            }
          } else {
            data[currentSection][key] = parseValue(val);
          }
        }
        continue;
      }
      
      // 2 级缩进
      if (line.match(/^    [^ ]/)) {
        if (currentSubsection && !currentArrayKey) {
          const m = line.match(/^    ([a-z_]+):\s*(.*)$/);
          if (m) {
            const key = m[1];
            const val = m[2].trim();
            if (val === '') {
              const next = lines[i + 1];
              if (next && next.trim().startsWith('- ')) {
                currentArrayKey = key;
                currentArray = [];
                data[currentSection][currentSubsection][key] = currentArray;
              } else {
                data[currentSection][currentSubsection][key] = {};
              }
            } else {
              data[currentSection][currentSubsection][key] = parseValue(val);
            }
          }
        } else if (currentArrayKey && currentArray) {
          // 数组项（缩进 4 空格）
          const m = line.match(/^    -\s+(.*)$/);
          if (m) {
            currentArray.push(parseValue(m[1]));
          }
        }
        continue;
      }
      
      // 6 级缩进 = 数组项里的子字段
      if (line.match(/^      [a-z]/) && currentArrayKey && currentArray && currentArray.length > 0) {
        const lastItem = currentArray[currentArray.length - 1];
        if (typeof lastItem === 'string') {
          // 上一个是 string，转成对象
          const obj = { _value: lastItem };
          currentArray[currentArray.length - 1] = obj;
        }
        const m = line.match(/^      ([a-z_]+):\s*(.*)$/);
        if (m && typeof currentArray[currentArray.length - 1] === 'object') {
          const key = m[1];
          const val = m[2].trim();
          currentArray[currentArray.length - 1][key] = val === '' ? true : parseValue(val);
        }
      }
    }
    
    // 标准化 atoms
    if (Array.isArray(data.atoms)) {
      data.atoms = data.atoms.map(a => {
        if (typeof a === 'string') {
          const [name, version] = a.split('@');
          return { name, version: version || '^1.0.0', enabled: true };
        }
        if (a && typeof a === 'object' && a._value) {
          // 字符串项变对象
          const [name, version] = a._value.split('@');
          return { name, version: version || '^1.0.0', enabled: true };
        }
        return { enabled: true, ...a };
      });
    }
    
    // 校验
    if (!data.project || !data.project.slug) {
      throw new Error('Missing project.slug in manifest');
    }
    if (!data.input || !data.input.source) {
      throw new Error('Missing input.source in manifest');
    }
    if (!data.atoms || !Array.isArray(data.atoms) || data.atoms.length === 0) {
      throw new Error('Missing or empty atoms array in manifest');
    }
    
    return data;
  }
}

function parseValue(s) {
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (/^-?\d+$/.test(s)) return parseInt(s);
  if (/^-?\d+\.\d+$/.test(s)) return parseFloat(s);
  if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1);
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1);
  return s;
}

module.exports = { ManifestParser };
