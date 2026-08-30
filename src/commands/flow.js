const { loadGraph } = require('../graph/loader');
const { findFlowPath } = require('../graph/impact');
const { resolveAlias } = require('../alias/resolver');
const { fuzzyMatchNodes } = require('../alias/fuzzy-match');
const { formatOutput } = require('../utils/format');

function flow(conceptA, conceptB, options) {
  const graphPath = options.graph || './graph-out/graph.json';
  const graph = loadGraph(graphPath);
  const aliasMap = loadAliasMap(graphPath);

  const resolvedA = resolveAlias(conceptA, aliasMap) || conceptA;
  const resolvedB = resolveAlias(conceptB, aliasMap) || conceptB;

  const nodeA = fuzzyMatchNodes(graph, resolvedA, 1)[0];
  const nodeB = fuzzyMatchNodes(graph, resolvedB, 1)[0];

  if (!nodeA) {
    console.log(`未找到概念: "${conceptA}"`);
    return;
  }
  if (!nodeB) {
    console.log(`未找到概念: "${conceptB}"`);
    return;
  }

  const result = findFlowPath(graph, nodeA.id, nodeB.id);
  
  if (!result || result.nodes.length === 0) {
    console.log(`"${conceptA}" 到 "${conceptB}" 之间没有影响链。`);
    return;
  }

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

module.exports = flow;
