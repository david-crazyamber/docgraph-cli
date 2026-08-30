/**
 * 模糊匹配节点
 */

function fuzzyMatchNodes(graph, query, limit = 3) {
  const results = [];
  const lowerQuery = query.toLowerCase();
  
  for (const node of graph.nodes) {
    let score = 0;
    const label = (node.label || '').toLowerCase();
    const id = (node.id || '').toLowerCase();
    
    // 精确匹配
    if (label === lowerQuery || id === lowerQuery) {
      score = 100;
    }
    // 包含匹配
    else if (label.includes(lowerQuery) || id.includes(lowerQuery)) {
      score = 50 + (lowerQuery.length / label.length) * 50;
    }
    // aliases 匹配
    else if (node.aliases) {
      for (const alias of node.aliases) {
        const lowerAlias = alias.toLowerCase();
        if (lowerAlias === lowerQuery) {
          score = 90;
          break;
        }
        if (lowerAlias.includes(lowerQuery)) {
          score = Math.max(score, 40);
        }
      }
    }
    
    if (score > 0) {
      results.push({ node, score });
    }
  }
  
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit).map(r => r.node);
}

module.exports = { fuzzyMatchNodes };
