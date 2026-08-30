const fs = require('fs');
const path = require('path');

/**
 * 阶段二：维度分析
 * 
 * 对清洗后的文档抽样分析，发现数据中的维度、实体类型、关系类型
 * 输出：analysis-report.md + suggested-dimensions.json
 */

async function analyzeStage(cleanedDir, outDir, options) {
  // 收集所有清洗后的文档
  const files = collectFiles(cleanedDir, ['.md']);
  
  // 抽样：最多 200 篇
  const sampleSize = Math.min(200, files.length);
  const sampled = shuffleArray(files).slice(0, sampleSize);
  
  console.log(`   抽样分析: ${sampled.length}/${files.length} 篇文档`);
  
  // 分析文档结构模式
  const structurePatterns = analyzeStructurePatterns(sampled);
  
  // 术语频率统计
  const termFreq = analyzeTermFrequency(sampled);
  
  // 术语变体聚类
  const termVariants = clusterTermVariants(termFreq);
  
  // 推断实体类型和关系类型
  const { entityTypes, relationTypes } = inferDimensions(structurePatterns, termFreq, termVariants);
  
  const dimensions = {
    entity_types: entityTypes,
    relation_types: relationTypes,
    structure_patterns: structurePatterns,
    term_variants: termVariants
  };
  
  // 写入分析结果
  const dimsPath = path.join(outDir, 'suggested-dimensions.json');
  fs.writeFileSync(dimsPath, JSON.stringify(dimensions, null, 2), 'utf-8');
  
  // 生成分析报告
  const reportPath = path.join(outDir, 'analysis-report.md');
  const report = generateReport(dimensions, files.length, sampled.length);
  fs.writeFileSync(reportPath, report, 'utf-8');
  
  console.log(`   ✓ 发现 ${entityTypes.length} 种实体类型, ${relationTypes.length} 种关系类型`);
  
  return { dimensions, dimsPath, reportPath };
}

function collectFiles(dir, extensions) {
  const files = [];
  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory() && entry.name !== 'cleaned') {
        walk(fullPath);
      } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
        files.push(fullPath);
      }
    }
  }
  walk(dir);
  return files;
}

function shuffleArray(arr) {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function analyzeStructurePatterns(files) {
  const patterns = {};
  
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    // 提取所有 ## 和 ### 标题
    const headers = content.match(/^#{2,3}\s+.+$/gm) || [];
    
    const pattern = headers.map(h => {
      const text = h.replace(/^#{2,3}\s+/, '').trim();
      // 归一化标题
      if (text.includes('玩法') || text.includes('Gameplay')) return '玩法规则';
      if (text.includes('循环') || text.includes('Loop')) return '核心循环';
      if (text.includes('机制') || text.includes('Mechanic')) return '核心机制';
      if (text.includes('好玩') || text.includes('Fun')) return '为什么好玩';
      if (text.includes('粘性') || text.includes('Stick')) return '粘性来源';
      if (text.includes('Meta') || text.includes('外围')) return 'Meta系统';
      if (text.includes('难度') || text.includes('Difficulty')) return '实现难度';
      if (text.includes('来源') || text.includes('Source')) return '来源';
      return text;
    }).join(' > ');
    
    patterns[pattern] = (patterns[pattern] || 0) + 1;
  }
  
  // 返回最常见的模式
  return Object.entries(patterns)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([pattern, count]) => ({ pattern, count }));
}

function analyzeTermFrequency(files) {
  const freq = {};
  
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    
    // 提取游戏名（第一个 # 标题）
    const titleMatch = content.match(/^#\s+(.+)$/m);
    if (titleMatch) {
      const title = titleMatch[1].trim();
      freq[title] = (freq[title] || 0) + 1;
    }
    
    // 提取类型标签（**类型**: xxx）
    const typeMatches = content.match(/\*\*类型\*\*:\s*(.+)/g) || [];
    for (const match of typeMatches) {
      const types = match.replace(/\*\*类型\*\*:\s*/, '').split(/[\/、，,]/);
      for (const t of types) {
        const type = t.trim();
        if (type.length > 0 && type.length < 20) {
          freq[type] = (freq[type] || 0) + 1;
        }
      }
    }
    
    // 提取平台
    const platformMatches = content.match(/\*\*平台\*\*:\s*(.+)/g) || [];
    for (const match of platformMatches) {
      const platforms = match.replace(/\*\*平台\*\*:\s*/, '').split(/[\/、，,]/);
      for (const p of platforms) {
        const platform = p.trim();
        if (platform.length > 0 && platform.length < 30) {
          freq[platform] = (freq[platform] || 0) + 1;
        }
      }
    }
    
    // 提取机制关键词（核心机制部分）
    const mechanicSection = content.match(/## 核心机制([\s\S]*?)(?=## |\Z)/);
    if (mechanicSection) {
      const mechText = mechanicSection[1];
      const bulletPoints = mechText.match(/^\s*[-*]\s*(.+)$/gm) || [];
      for (const bp of bulletPoints) {
        const mech = bp.replace(/^\s*[-*]\s*/, '').trim();
        if (mech.length > 2 && mech.length < 30) {
          freq[mech] = (freq[mech] || 0) + 1;
        }
      }
    }
  }
  
  return freq;
}

function clusterTermVariants(freq) {
  // 简单聚类：找出相似度高的术语
  const terms = Object.keys(freq);
  const clusters = [];
  const used = new Set();
  
  for (let i = 0; i < terms.length; i++) {
    if (used.has(terms[i])) continue;
    
    const cluster = [terms[i]];
    used.add(terms[i]);
    
    for (let j = i + 1; j < terms.length; j++) {
      if (used.has(terms[j])) continue;
      
      // 简单的相似度检查
      if (areSimilar(terms[i], terms[j])) {
        cluster.push(terms[j]);
        used.add(terms[j]);
      }
    }
    
    if (cluster.length > 1) {
      // 选频率最高的作为规范名
      const canonical = cluster.reduce((a, b) => freq[a] > freq[b] ? a : b);
      const variants = cluster.filter(t => t !== canonical);
      clusters.push({ canonical, variants });
    }
  }
  
  return clusters;
}

function areSimilar(a, b) {
  const la = a.toLowerCase().replace(/\s+/g, '');
  const lb = b.toLowerCase().replace(/\s+/g, '');
  
  // 完全包含
  if (la.includes(lb) || lb.includes(la)) return true;
  
  // 编辑距离 <= 2（长度>5时）
  if (la.length > 5 && lb.length > 5) {
    const dist = levenshtein(la, lb);
    return dist <= 2;
  }
  
  return false;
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

function inferDimensions(structurePatterns, termFreq, termVariants) {
  // 基于分析结果推断实体类型
  const entityTypes = [
    {
      type: 'game',
      label: '游戏',
      description: '游戏名称',
      examples: Object.entries(termFreq)
        .filter(([k, v]) => v === 1 && k.length > 2 && k.length < 30)
        .slice(0, 10)
        .map(([k]) => k)
    },
    {
      type: 'game_genre',
      label: '游戏类型',
      description: '玩法类型/游戏类别',
      examples: ['动作', '塔防', 'Roguelike', '放置', '卡牌', '休闲', '策略']
    },
    {
      type: 'game_mechanic',
      label: '游戏机制',
      description: '核心游戏机制',
      examples: ['随机地图生成', '永久死亡', '技能树', '连击系统', '波次递增']
    },
    {
      type: 'platform',
      label: '平台',
      description: '游戏发布平台',
      examples: ['Mobile', 'iOS', 'Android', 'PC', 'PSP', 'Steam']
    },
    {
      type: 'developer',
      label: '开发商',
      description: '游戏开发商/发行商',
      examples: []
    },
    {
      type: 'meta_system',
      label: 'Meta系统',
      description: '外围系统',
      examples: ['排行榜', '成就系统', '赛季', '公会']
    }
  ];
  
  // 推断关系类型
  const relationTypes = [
    { type: 'has_genre', label: '属于类型', direction: 'directed' },
    { type: 'has_mechanic', label: '包含机制', direction: 'directed' },
    { type: 'on_platform', label: '发布于', direction: 'directed' },
    { type: 'developed_by', label: '由开发', direction: 'directed' },
    { type: 'inspired_by', label: '启发自', direction: 'directed' },
    { type: 'same_genre', label: '同类型', direction: 'undirected' },
    { type: 'hybrid_of', label: '融合', direction: 'undirected' },
    { type: 'shares_mechanic', label: '共享机制', direction: 'undirected' }
  ];
  
  // 添加变体信息
  for (const et of entityTypes) {
    et.variant_clusters = termVariants.filter(vc => 
      vc.canonical.includes(et.label) || 
      et.examples.some(e => vc.variants.includes(e))
    );
  }
  
  return { entityTypes, relationTypes };
}

function generateReport(dimensions, totalFiles, sampled) {
  const lines = [
    '# 维度分析报告',
    '',
    `> 分析样本: ${sampled}/${totalFiles} 篇文档`,
    `> 生成时间: ${new Date().toISOString()}`,
    '',
    '## 文档结构模式',
    '',
    '| 模式 | 出现次数 |',
    '|------|---------|'
  ];
  
  for (const p of dimensions.structure_patterns.slice(0, 5)) {
    lines.push(`| ${p.pattern} | ${p.count} |`);
  }
  
  lines.push('');
  lines.push('## 发现的实体类型');
  lines.push('');
  
  for (const et of dimensions.entity_types) {
    lines.push(`### ${et.label} (${et.type})`);
    lines.push('');
    lines.push(`- 描述: ${et.description}`);
    if (et.examples.length > 0) {
      lines.push(`- 示例: ${et.examples.slice(0, 5).join(', ')}`);
    }
    lines.push('');
  }
  
  lines.push('## 发现的关系类型');
  lines.push('');
  lines.push('| 类型 | 标签 | 方向 |');
  lines.push('|------|------|------|');
  
  for (const rt of dimensions.relation_types) {
    lines.push(`| ${rt.type} | ${rt.label} | ${rt.direction} |`);
  }
  
  lines.push('');
  lines.push('## 术语变体聚类');
  lines.push('');
  
  for (const vc of dimensions.term_variants.slice(0, 10)) {
    lines.push(`- **${vc.canonical}**: ${vc.variants.join(', ')}`);
  }
  
  return lines.join('\n');
}

module.exports = analyzeStage;
