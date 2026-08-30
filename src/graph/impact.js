/**
 * 影响链分析（爆炸半径 / Flow）
 */

function computeImpact(graph, nodeId, maxDepth) {
  const adj = {};
  graph.links.forEach(link => {
    if (!adj[link.source]) adj[link.source] = [];
    adj[link.source].push({ target: link.target, edge: link });
  });
  
  const visited = new Set();
  const resultNodes = [];
  const resultEdges = [];
  const queue = [{ id: nodeId, depth: 0 }];
  
  const startNode = graph.nodes.find(n => n.id === nodeId);
  if (startNode) resultNodes.push(startNode);
  visited.add(nodeId);
  
  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    if (depth >= maxDepth) continue;
    
    const neighbors = adj[id] || [];
    for (const { target, edge } of neighbors) {
      if (!visited.has(target)) {
        visited.add(target);
        const node = graph.nodes.find(n => n.id === target);
        if (node) {
          resultNodes.push(node);
          resultEdges.push(edge);
          queue.push({ id: target, depth: depth + 1 });
        }
      }
    }
  }
  
  return { nodes: resultNodes, edges: resultEdges, source: nodeId };
}

function findFlowPath(graph, sourceId, targetId) {
  // 找从 source 到 target 的有向影响链
  return computeImpact(graph, sourceId, 10);
}

module.exports = { computeImpact, findFlowPath };
