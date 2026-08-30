const { loadGraph } = require('../graph/loader');
const { getNodeContext } = require('../graph/neighbors');
const { resolveAlias } = require('../alias/resolver');
const { fuzzyMatchNodes } = require('../alias/fuzzy-match');
const { formatOutput } = require('../utils/format');

function context(concept, options) {
  const graphPath = options.graph || './graph-out/graph.json';
  const graph = loadGraph(graphPath);
  const aliasMap = loadAliasMap(graphPath);

  const resolved = resolveAlias(concept, aliasMap) || concept;
  const node = fuzzyMatchNodes(graph, resolved, 1)[0];

  if (!node) {
    console.log(`未找到概念: "${concept}"`);
    return;
  }

  const result = getNodeContext(graph, node.id);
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

module.exports = context;
