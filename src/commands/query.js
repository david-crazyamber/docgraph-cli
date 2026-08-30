const { loadGraph } = require('../graph/loader');
const { bfs, dfs } = require('../graph/traversal');
const { resolveAlias } = require('../alias/resolver');
const { fuzzyMatchNodes } = require('../alias/fuzzy-match');
const { formatOutput } = require('../utils/format');

function query(question, options) {
  const graphPath = options.graph || './graph-out/graph.json';
  const graph = loadGraph(graphPath);
  const aliasMap = loadAliasMap(graphPath);

  // 关键词提取：按空格/标点拆分，过滤短词
  const keywords = question
    .split(/[\s\/\-，。！？、；：""''（）【】《》]/)
    .map(k => k.trim())
    .filter(k => k.length > 1);

  // 找起始节点
  let startNodes = [];
  for (const kw of keywords) {
    const resolved = resolveAlias(kw, aliasMap);
    const matches = fuzzyMatchNodes(graph, resolved || kw, 3);
    startNodes.push(...matches);
  }
  
  // 去重
  startNodes = [...new Map(startNodes.map(n => [n.id, n])).values()];
  
  if (startNodes.length === 0) {
    console.log('未找到匹配节点。');
    return;
  }

  // 图遍历
  const traversalFn = options.dfs ? dfs : bfs;
  const depth = parseInt(options.depth) || 3;
  const limit = parseInt(options.limit) || 50;
  
  const result = traversalFn(graph, startNodes, depth, limit);
  
  formatOutput(result, options.format || 'compact');
}

function loadAliasMap(graphPath) {
  const fs = require('fs');
  const path = require('path');
  const aliasPath = path.join(path.dirname(graphPath), 'alias-map.json');
  if (fs.existsSync(aliasPath)) {
    return JSON.parse(fs.readFileSync(aliasPath, 'utf-8'));
  }
  return {};
}

module.exports = query;
