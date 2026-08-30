const fs = require('fs');
const path = require('path');

/**
 * 阶段五：图谱构建
 * 
 * 从归一化后的提取结果构建最终图谱
 * 包括：建图、社区划分、分析
 */

async function buildGraphStage(normalizedPath, outDir) {
  const data = JSON.parse(fs.readFileSync(normalizedPath, 'utf-8'));
  const { nodes, edges } = data;
  
  console.log(`   建图: ${nodes.length} 节点, ${edges.length} 边`);
  
  // 1. 计算节点度数
  const degreeMap = {};
  for (const node of nodes) {
    degreeMap[node.id] = 0;
  }
  for (const edge of edges) {
    degreeMap[edge.source] = (degreeMap[edge.source] || 0) + 1;
    degreeMap[edge.target] = (degreeMap[edge.target] || 0) + 1;
  }
  
  // 2. 简单社区划分（基于标签传播）
  const communities = detectCommunities(nodes, edges);
  
  // 3. 构建 NetworkX node-link 格式的图
  const graph = {
    directed: false,
    graph: {
      name: 'docgraph',
      created: new Date().toISOString(),
      node_count: nodes.length,
      edge_count: edges.length
    },
    nodes: nodes.map(n => ({
      ...n,
      degree: degreeMap[n.id] || 0,
      community: communities[n.id] || 0
    })),
    links: edges.map(e => ({
      source: e.source,
      target: e.target,
      relation: e.relation,
      confidence: e.confidence,
      confidence_score: e.confidence_score,
      source_location: e.source_location
    }))
  };
  
  // 4. 生成社区映射
  const communityMap = {};
  for (const node of graph.nodes) {
    const cid = node.community;
    if (!communityMap[cid]) communityMap[cid] = [];
    communityMap[cid].push(node.id);
  }
  
  // 5. 生成报告
  const report = generateGraphReport(graph, communityMap);
  
  // 6. 输出文件
  const graphPath = path.join(outDir, 'graph.json');
  fs.writeFileSync(graphPath, JSON.stringify(graph, null, 2), 'utf-8');
  
  const communitiesPath = path.join(outDir, 'communities.json');
  fs.writeFileSync(communitiesPath, JSON.stringify(communityMap, null, 2), 'utf-8');
  
  const reportPath = path.join(outDir, 'graph-report.md');
  fs.writeFileSync(reportPath, report, 'utf-8');
  
  const communityCount = Object.keys(communityMap).length;
  console.log(`   ✓ 建图完成: ${nodes.length} 节点, ${edges.length} 边, ${communityCount} 个社区`);
  
  return {
    graphPath,
    nodeCount: nodes.length,
    edgeCount: edges.length,
    communityCount
  };
}

function detectCommunities(nodes, edges) {
  // 简化版标签传播算法
  const adj = {};
  for (const edge of edges) {
    if (!adj[edge.source]) adj[edge.source] = [];
    if (!adj[edge.target]) adj[edge.target] = [];
    adj[edge.source].push(edge.target);
    adj[edge.target].push(edge.source);
  }
  
  // 初始化：每个节点一个社区
  const labels = {};
  nodes.forEach((n, i) => {
    labels[n.id] = i;
  });
  
  // 迭代传播
  for (let iter = 0; iter < 10; iter++) {
    const order = shuffleArray(Object.keys(labels));
    let changed = false;
    
    for (const nodeId of order) {
      const neighbors = adj[nodeId] || [];
      if (neighbors.length === 0) continue;
      
      const labelCounts = {};
      for (const nb of neighbors) {
        labelCounts[labels[nb]] = (labelCounts[labels[nb]] || 0) + 1;
      }
      
      const maxLabel = Object.entries(labelCounts)
        .sort((a, b) => b[1] - a[1])[0];
      
      if (maxLabel && labels[nodeId] !== parseInt(maxLabel[0])) {
        labels[nodeId] = parseInt(maxLabel[0]);
        changed = true;
      }
    }
    
    if (!changed) break;
  }
  
  // 重新编号社区
  const communityIds = {};
  let nextId = 0;
  for (const nodeId of Object.keys(labels)) {
    const label = labels[nodeId];
    if (communityIds[label] === undefined) {
      communityIds[label] = nextId++;
    }
    labels[nodeId] = communityIds[label];
  }
  
  return labels;
}

function shuffleArray(arr) {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function generateGraphReport(graph, communityMap) {
  const lines = [
    '# 知识图谱报告',
    '',
    `> 生成时间: ${new Date().toISOString()}`,
    '',
    '## 统计概览',
    '',
    `- 节点总数: ${graph.nodes.length}`,
    `- 边总数: ${graph.links.length}`,
    `- 社区数: ${Object.keys(communityMap).length}`,
    '',
    '## 类型分布',
    ''
  ];
  
  const typeDist = {};
  for (const node of graph.nodes) {
    typeDist[node.type] = (typeDist[node.type] || 0) + 1;
  }
  
  for (const [type, count] of Object.entries(typeDist).sort((a, b) => b[1] - a[1])) {
    lines.push(`- ${type}: ${count}`);
  }
  
  lines.push('');
  lines.push('## 核心节点 (Top 10)');
  lines.push('');
  
  const topNodes = [...graph.nodes]
    .sort((a, b) => b.degree - a.degree)
    .slice(0, 10);
  
  for (let i = 0; i < topNodes.length; i++) {
    const n = topNodes[i];
    lines.push(`${i + 1}. **${n.label}** [${n.type}] — degree: ${n.degree}`);
  }
  
  lines.push('');
  lines.push('## 社区划分');
  lines.push('');
  
  for (const [cid, members] of Object.entries(communityMap).sort((a, b) => b[1].length - a[1].length).slice(0, 10)) {
    lines.push(`### 社区 ${cid} (${members.length} 个节点)`);
    const sampleMembers = members.slice(0, 5).map(id => {
      const n = graph.nodes.find(n => n.id === id);
      return n ? n.label : id;
    });
    lines.push(`- 成员: ${sampleMembers.join(', ')}${members.length > 5 ? ` ... 等 ${members.length - 5} 个` : ''}`);
    lines.push('');
  }
  
  return lines.join('\n');
}

module.exports = buildGraphStage;
