/**
 * 输出格式化
 */

function formatOutput(data, format) {
  switch (format) {
    case 'json':
      console.log(JSON.stringify(data, null, 2));
      break;
    case 'table':
      formatTable(data);
      break;
    case 'compact':
    default:
      formatCompact(data);
      break;
  }
}

function formatCompact(data) {
  if (data.nodes && data.edges) {
    console.log(`\n📊 子图结果 (${data.nodes.length} 节点, ${data.edges.length} 边)`);
    console.log('─'.repeat(60));
    data.nodes.forEach(n => {
      const type = n.type ? `[${n.type}]` : '';
      console.log(`  ${n.label || n.id} ${type}`);
    });
    if (data.edges.length > 0) {
      console.log('\n  关系:');
      data.edges.forEach(e => {
        console.log(`    ${e.source} --[${e.relation}]--> ${e.target}`);
      });
    }
  } else if (data.node) {
    // explain/context 结果
    const n = data.node;
    console.log(`\n📍 ${n.label || n.id} [${n.type}]`);
    console.log(`   度数: ${data.degree} (入${data.inDegree}/出${data.outDegree})`);
    if (data.neighbors.length > 0) {
      console.log('\n   邻居:');
      data.neighbors.forEach(nb => {
        console.log(`     - ${nb.label || nb.id} [${nb.type}]`);
      });
    }
  } else if (data.nodeCount !== undefined) {
    // stats 结果
    console.log(`\n📈 知识库统计`);
    console.log(`   节点总数: ${data.nodeCount}`);
    console.log(`   边总数: ${data.edgeCount}`);
    console.log(`   社区数: ${data.communityCount}`);
    console.log('\n   类型分布:');
    Object.entries(data.typeDistribution).forEach(([type, count]) => {
      console.log(`     ${type}: ${count}`);
    });
    console.log('\n   核心节点 (Top 5):');
    data.topNodes.forEach((n, i) => {
      console.log(`     ${i + 1}. ${n.label} [${n.type}] (degree: ${n.degree})`);
    });
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

function formatTable(data) {
  // 简单表格输出，ANSI 颜色
  const CYAN = '\x1b[36m';
  const RESET = '\x1b[0m';
  
  if (data.nodeCount !== undefined) {
    console.log(`\n${CYAN}┌─────────────────────────────────────┐${RESET}`);
    console.log(`${CYAN}│${RESET}        知识库统计                  ${CYAN}│${RESET}`);
    console.log(`${CYAN}├─────────────────────────────────────┤${RESET}`);
    console.log(`${CYAN}│${RESET} 节点总数: ${data.nodeCount.toString().padStart(23)} ${CYAN}│${RESET}`);
    console.log(`${CYAN}│${RESET} 边总数:   ${data.edgeCount.toString().padStart(23)} ${CYAN}│${RESET}`);
    console.log(`${CYAN}│${RESET} 社区数:   ${data.communityCount.toString().padStart(23)} ${CYAN}│${RESET}`);
    console.log(`${CYAN}└─────────────────────────────────────┘${RESET}`);
    
    console.log(`\n类型分布:`);
    Object.entries(data.typeDistribution).forEach(([type, count]) => {
      console.log(`  ${type.padEnd(20)} ${count}`);
    });
    
    console.log(`\n核心节点 (Top 5):`);
    data.topNodes.forEach((n, i) => {
      console.log(`  ${i + 1}. ${n.label} [${n.type}] — degree: ${n.degree}`);
    });
  } else {
    formatCompact(data);
  }
}

module.exports = { formatOutput, formatCompact, formatTable };
