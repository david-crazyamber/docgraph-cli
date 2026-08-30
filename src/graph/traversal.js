/**
 * 图遍历：BFS 和 DFS
 */

function bfs(graph, startNodes, maxDepth, maxNodes) {
  const adj = buildAdjacency(graph);
  const visited = new Set();
  const resultNodes = [];
  const resultEdges = [];
  
  const queue = startNodes.map(n => ({ id: n.id, depth: 0 }));
  
  for (const node of startNodes) {
    visited.add(node.id);
    resultNodes.push(node);
  }
  
  while (queue.length > 0 && resultNodes.length < maxNodes) {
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
  
  return { nodes: resultNodes, edges: resultEdges };
}

function dfs(graph, startNodes, maxDepth, maxNodes) {
  const adj = buildAdjacency(graph);
  const visited = new Set();
  const resultNodes = [];
  const resultEdges = [];
  
  for (const node of startNodes) {
    visited.add(node.id);
    resultNodes.push(node);
  }
  
  function explore(nodeId, depth) {
    if (depth >= maxDepth || resultNodes.length >= maxNodes) return;
    
    const neighbors = adj[nodeId] || [];
    for (const { target, edge } of neighbors) {
      if (!visited.has(target)) {
        visited.add(target);
        const node = graph.nodes.find(n => n.id === target);
        if (node) {
          resultNodes.push(node);
          resultEdges.push(edge);
          explore(target, depth + 1);
          if (resultNodes.length >= maxNodes) return;
        }
      }
    }
  }
  
  for (const node of startNodes) {
    explore(node.id, 0);
    if (resultNodes.length >= maxNodes) break;
  }
  
  return { nodes: resultNodes, edges: resultEdges };
}

function buildAdjacency(graph) {
  const adj = {};
  graph.links.forEach(link => {
    if (!adj[link.source]) adj[link.source] = [];
    adj[link.source].push({ target: link.target, edge: link });
    
    if (!adj[link.target]) adj[link.target] = [];
    adj[link.target].push({ target: link.source, edge: link });
  });
  return adj;
}

module.exports = { bfs, dfs, buildAdjacency };
