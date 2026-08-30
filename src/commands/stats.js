const { loadGraph } = require('../graph/loader');
const { formatOutput } = require('../utils/format');

function stats(options) {
  const graphPath = options.graph || './graph-out/graph.json';
  const graph = loadGraph(graphPath);

  const nodeCount = graph.nodes.length;
  const edgeCount = graph.links.length;
  
  // 类型分布
  const typeDist = {};
  graph.nodes.forEach(n => {
    typeDist[n.type] = (typeDist[n.type] || 0) + 1;
  });

  // 社区数
  const communities = new Set(graph.nodes.map(n => n.community).filter(c => c !== undefined));
  const communityCount = communities.size;

  // 核心节点（度数最高）
  const degreeMap = {};
  graph.nodes.forEach(n => degreeMap[n.id] = 0);
  graph.links.forEach(l => {
    degreeMap[l.source] = (degreeMap[l.source] || 0) + 1;
    degreeMap[l.target] = (degreeMap[l.target] || 0) + 1;
  });
  
  const topNodes = Object.entries(degreeMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, degree]) => {
      const node = graph.nodes.find(n => n.id === id);
      return { label: node?.label || id, degree, type: node?.type };
    });

  const result = {
    nodeCount,
    edgeCount,
    communityCount,
    typeDistribution: typeDist,
    topNodes
  };

  formatOutput(result, options.format || 'table');
}

module.exports = stats;
