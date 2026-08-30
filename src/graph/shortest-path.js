/**
 * 最短路径算法（BFS）
 */

function findShortestPath(graph, sourceId, targetId) {
  const adj = {};
  graph.links.forEach(link => {
    if (!adj[link.source]) adj[link.source] = [];
    adj[link.source].push({ target: link.target, edge: link });
    if (!adj[link.target]) adj[link.target] = [];
    adj[link.target].push({ target: link.source, edge: link });
  });
  
  const visited = new Set();
  const parent = {};
  const edgeUsed = {};
  const queue = [sourceId];
  visited.add(sourceId);
  
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === targetId) break;
    
    const neighbors = adj[current] || [];
    for (const { target, edge } of neighbors) {
      if (!visited.has(target)) {
        visited.add(target);
        parent[target] = current;
        edgeUsed[target] = edge;
        queue.push(target);
      }
    }
  }
  
  if (!parent[targetId] && sourceId !== targetId) {
    return null;
  }
  
  // 回溯路径
  const pathNodes = [];
  const pathEdges = [];
  let current = targetId;
  
  while (current) {
    const node = graph.nodes.find(n => n.id === current);
    if (node) pathNodes.unshift(node);
    
    if (edgeUsed[current]) {
      pathEdges.unshift(edgeUsed[current]);
    }
    current = parent[current];
  }
  
  return { nodes: pathNodes, edges: pathEdges };
}

module.exports = { findShortestPath };
