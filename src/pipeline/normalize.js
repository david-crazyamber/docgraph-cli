const fs = require('fs');
const path = require('path');

/**
 * 阶段四：自动归一化
 * 
 * 将提取结果中指向同一概念的不同表达自动合并为单一节点
 * 三条管线：A. 字符串相似度, B. 别名显式合并, C. 图结构共指消解
 */

async function normalizeStage(extractionPath, outDir) {
  const extraction = JSON.parse(fs.readFileSync(extractionPath, 'utf-8'));
  
  console.log(`   归一化: ${extraction.length} 个文档的提取结果`);
  
  // 1. 构建初始图
  const { nodeMap, edgeList } = buildInitialGraph(extraction);
  
  // 2. 管线 A: 字符串相似度检测
  const mergeCandidatesA = findSimilarNodes(nodeMap);
  
  // 3. 管线 B: 别名显式合并
  const mergeCandidatesB = findAliasMerges(nodeMap);
  
  // 4. 管线 C: 图结构共指消解
  const mergeCandidatesC = findGraphCoreferences(nodeMap, edgeList);
  
  // 5. 执行合并
  const mergeLog = [];
  const merged = new Set();
  
  // 按优先级合并：B(别名) > A(相似度) > C(图结构)
  for (const candidates of [mergeCandidatesB, mergeCandidatesA, mergeCandidatesC]) {
    for (const { nodeA, nodeB, score, reason } of candidates) {
      if (merged.has(nodeA.id) || merged.has(nodeB.id)) continue;
      
      // 合并 B → A（保留 A）
      mergeNode(nodeA, nodeB, edgeList);
      merged.add(nodeB.id);
      
      mergeLog.push({
        merged: nodeB.id,
        into: nodeA.id,
        reason,
        score,
        timestamp: new Date().toISOString()
      });
    }
  }
  
  // 6. 清理被合并的节点
  const normalizedNodes = Array.from(nodeMap.values()).filter(n => !merged.has(n.id));
  const normalizedEdges = edgeList.filter(e => 
    !merged.has(e.source) && !merged.has(e.target)
  );
  
  // 7. 构建别名映射表
  const aliasMap = {};
  for (const log of mergeLog) {
    const canonical = log.into;
    const mergedLabel = nodeMap.get(log.merged)?.label || log.merged;
    if (!aliasMap[canonical]) aliasMap[canonical] = [];
    aliasMap[canonical].push(mergedLabel);
  }
  
  // 8. 输出
  const normalizedPath = path.join(outDir, 'normalized-extraction.json');
  fs.writeFileSync(normalizedPath, JSON.stringify({
    nodes: normalizedNodes,
    edges: normalizedEdges,
    mergeCount: mergeLog.length
  }, null, 2), 'utf-8');
  
  const aliasMapPath = path.join(outDir, 'alias-map.json');
  fs.writeFileSync(aliasMapPath, JSON.stringify(aliasMap, null, 2), 'utf-8');
  
  const mergeLogPath = path.join(outDir, 'merge-log.json');
  fs.writeFileSync(mergeLogPath, JSON.stringify(mergeLog, null, 2), 'utf-8');
  
  console.log(`   ✓ 归一化完成: ${mergeLog.length} 次合并`);
  
  return { normalizedPath, mergeCount: mergeLog.length, aliasMapPath, mergeLogPath };
}

function buildInitialGraph(extraction) {
  const nodeMap = new Map();
  const edgeList = [];
  
  for (const doc of extraction) {
    for (const node of doc.nodes) {
      if (nodeMap.has(node.id)) {
        // 合并同 id 节点
        const existing = nodeMap.get(node.id);
        existing.source_files = [...new Set([...existing.source_files, ...node.source_files])];
        existing.aliases = [...new Set([...existing.aliases, ...node.aliases])];
      } else {
        nodeMap.set(node.id, { ...node });
      }
    }
    
    for (const edge of doc.edges) {
      edgeList.push({ ...edge });
    }
  }
  
  return { nodeMap, edgeList };
}

function findSimilarNodes(nodeMap) {
  const candidates = [];
  const nodes = Array.from(nodeMap.values());
  
  // 只对同类型节点做相似度比较
  const byType = {};
  for (const node of nodes) {
    if (!byType[node.type]) byType[node.type] = [];
    byType[node.type].push(node);
  }
  
  for (const typeNodes of Object.values(byType)) {
    for (let i = 0; i < typeNodes.length; i++) {
      for (let j = i + 1; j < typeNodes.length; j++) {
        const a = typeNodes[i];
        const b = typeNodes[j];
        
        const sim = stringSimilarity(a.label, b.label);
        if (sim > 0.85) {
          candidates.push({
            nodeA: a,
            nodeB: b,
            score: sim,
            reason: 'string_similarity'
          });
        }
      }
    }
  }
  
  return candidates.sort((a, b) => b.score - a.score);
}

function findAliasMerges(nodeMap) {
  const candidates = [];
  const nodes = Array.from(nodeMap.values());
  
  // 如果 B 的 label 在 A 的 aliases 中，合并
  for (const nodeA of nodes) {
    for (const nodeB of nodes) {
      if (nodeA.id === nodeB.id) continue;
      if (nodeA.type !== nodeB.type) continue;
      
      const aAliases = new Set([
        nodeA.label.toLowerCase(),
        ...nodeA.aliases.map(a => a.toLowerCase())
      ]);
      const bLabel = nodeB.label.toLowerCase();
      
      if (aAliases.has(bLabel)) {
        candidates.push({
          nodeA,
          nodeB,
          score: 1.0,
          reason: 'alias_match'
        });
      }
    }
  }
  
  return candidates;
}

function findGraphCoreferences(nodeMap, edgeList) {
  // 简化版：共享大量邻居的节点可能是同一概念
  const candidates = [];
  const nodes = Array.from(nodeMap.values());
  
  const neighborMap = {};
  for (const edge of edgeList) {
    if (!neighborMap[edge.source]) neighborMap[edge.source] = new Set();
    if (!neighborMap[edge.target]) neighborMap[edge.target] = new Set();
    neighborMap[edge.source].add(edge.target);
    neighborMap[edge.target].add(edge.source);
  }
  
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (a.type !== b.type) continue;
      
      const neighborsA = neighborMap[a.id] || new Set();
      const neighborsB = neighborMap[b.id] || new Set();
      
      const intersection = new Set([...neighborsA].filter(x => neighborsB.has(x)));
      const union = new Set([...neighborsA, ...neighborsB]);
      
      if (union.size > 0) {
        const jaccard = intersection.size / union.size;
        if (jaccard > 0.8 && neighborsA.size > 2) {
          candidates.push({
            nodeA: a,
            nodeB: b,
            score: jaccard,
            reason: 'graph_coreference'
          });
        }
      }
    }
  }
  
  return candidates.sort((a, b) => b.score - a.score);
}

function mergeNode(target, source, edgeList) {
  // 合并 aliases
  target.aliases = [...new Set([...target.aliases, source.label, ...source.aliases])];
  
  // 合并 source_files
  target.source_files = [...new Set([...target.source_files, ...source.source_files])];
  
  // 转移边
  for (const edge of edgeList) {
    if (edge.source === source.id) {
      edge.source = target.id;
    }
    if (edge.target === source.id) {
      edge.target = target.id;
    }
  }
}

function stringSimilarity(a, b) {
  const la = a.toLowerCase().replace(/\s+/g, '');
  const lb = b.toLowerCase().replace(/\s+/g, '');
  
  if (la === lb) return 1.0;
  if (la.includes(lb) || lb.includes(la)) return 0.9;
  
  const dist = levenshtein(la, lb);
  const maxLen = Math.max(la.length, lb.length);
  return 1 - dist / maxLen;
}

function levenshtein(a, b) {
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] = b.charAt(i - 1) === a.charAt(j - 1)
        ? matrix[i - 1][j - 1]
        : Math.min(
            matrix[i - 1][j - 1] + 1,
            Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
          );
    }
  }
  
  return matrix[b.length][a.length];
}

module.exports = normalizeStage;
