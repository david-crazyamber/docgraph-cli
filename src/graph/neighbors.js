/**
 * 节点邻居查询与上下文
 */

function getNodeContext(graph, nodeId) {
  const node = graph.nodes.find(n => n.id === nodeId);
  if (!node) return null;
  
  const inEdges = [];
  const outEdges = [];
  const neighborNodes = [];
  
  graph.links.forEach(link => {
    if (link.source === nodeId) {
      outEdges.push(link);
      const target = graph.nodes.find(n => n.id === link.target);
      if (target && !neighborNodes.find(n => n.id === target.id)) {
        neighborNodes.push(target);
      }
    }
    if (link.target === nodeId) {
      inEdges.push(link);
      const source = graph.nodes.find(n => n.id === link.source);
      if (source && !neighborNodes.find(n => n.id === source.id)) {
        neighborNodes.push(source);
      }
    }
  });
  
  return {
    node,
    inEdges,
    outEdges,
    neighbors: neighborNodes,
    inDegree: inEdges.length,
    outDegree: outEdges.length,
    degree: inEdges.length + outEdges.length
  };
}

module.exports = { getNodeContext };
