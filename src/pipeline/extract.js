const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * 阶段三：知识提取
 * 
 * 从清洗后的文档中提取实体和关系
 * 支持两种模式：rule-based（默认）和 LLM 驱动
 */

async function extractStage(cleanedDir, outDir, dimensions, options) {
  const files = collectFiles(cleanedDir, ['.md']);
  const extraction = [];
  let nodeCount = 0;
  let edgeCount = 0;
  
  console.log(`   提取知识: ${files.length} 篇文档`);
  
  // 进度追踪
  const progressPath = path.join(outDir, 'extraction-progress.json');
  let progress = { processed: 0, total: files.length, batches: [] };
  if (fs.existsSync(progressPath)) {
    progress = JSON.parse(fs.readFileSync(progressPath, 'utf-8'));
  }
  
  // 缓存目录
  const cacheDir = path.join(outDir, '.extract-cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  
  const batchSize = parseInt(options.batchSize) || 20;
  
  for (let i = progress.processed; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize);
    const batchResults = [];
    
    for (const file of batch) {
      const content = fs.readFileSync(file, 'utf-8');
      const hash = crypto.createHash('sha256').update(content).digest('hex');
      const cacheFile = path.join(cacheDir, `${hash}.json`);
      
      let result;
      if (fs.existsSync(cacheFile)) {
        result = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
      } else {
        result = options.mode === 'deep' 
          ? await extractWithLLM(file, content, dimensions, options)
          : extractWithRules(file, content, dimensions);
        fs.writeFileSync(cacheFile, JSON.stringify(result), 'utf-8');
      }
      
      batchResults.push(result);
      nodeCount += result.nodes.length;
      edgeCount += result.edges.length;
    }
    
    extraction.push(...batchResults);
    progress.processed += batch.length;
    progress.batches.push({ index: Math.floor(i / batchSize), count: batch.length });
    fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2), 'utf-8');
    
    const pct = Math.round((progress.processed / files.length) * 100);
    process.stdout.write(`\r   [${'█'.repeat(Math.floor(pct / 5))}${'░'.repeat(20 - Math.floor(pct / 5))}] ${pct}%`);
  }
  
  process.stdout.write('\n');
  
  // 合并所有提取结果
  const extractionPath = path.join(outDir, 'extraction.json');
  fs.writeFileSync(extractionPath, JSON.stringify(extraction, null, 2), 'utf-8');
  
  console.log(`   ✓ 提取完成: ${nodeCount} 个实体, ${edgeCount} 条关系`);
  
  return { extractionPath, nodeCount, edgeCount };
}

function collectFiles(dir, extensions) {
  const files = [];
  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        walk(fullPath);
      } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
        files.push(fullPath);
      }
    }
  }
  walk(dir);
  return files;
}

/**
 * 基于规则的提取（不依赖 LLM）
 * 针对 gameplay-library 文档结构优化
 */
function extractWithRules(file, content, dimensions) {
  const relPath = path.relative(process.cwd(), file);
  const nodes = [];
  const edges = [];
  
  // 提取元数据
  const metaMatch = content.match(/^---\n([\s\S]*?)\n---/);
  let meta = {};
  if (metaMatch) {
    const metaText = metaMatch[1];
    for (const line of metaText.split('\n')) {
      const [key, ...vals] = line.split(':');
      if (key && vals.length > 0) {
        meta[key.trim()] = vals.join(':').trim();
      }
    }
  }
  
  // 1. 提取游戏名节点
  const gameTitle = meta.title || '';
  const titleMatch = content.match(/^#\s+(.+)$/m);
  const rawTitle = titleMatch ? titleMatch[1].trim() : gameTitle;
  
  if (rawTitle) {
    const gameId = `game:${sanitizeId(rawTitle)}`;
    nodes.push({
      id: gameId,
      label: rawTitle,
      type: 'game',
      attributes: {
        original_filename: meta.original_filename || '',
        date: meta.date || '',
        time: meta.time || ''
      },
      aliases: gameTitle && gameTitle !== rawTitle ? [gameTitle] : [],
      source_files: [relPath]
    });
    
    // 2. 提取类型 → has_genre 关系
    const typeMatch = content.match(/\*\*类型\*\*:\s*(.+)/);
    if (typeMatch) {
      const types = typeMatch[1].split(/[\/、，,]/).map(t => t.trim()).filter(t => t);
      for (const type of types) {
        const genreId = `genre:${sanitizeId(type)}`;
        nodes.push({
          id: genreId,
          label: type,
          type: 'game_genre',
          aliases: [],
          source_files: [relPath]
        });
        edges.push({
          source: gameId,
          target: genreId,
          relation: 'has_genre',
          confidence: 'EXTRACTED',
          confidence_score: 1.0,
          source_location: '类型'
        });
      }
    }
    
    // 3. 提取平台 → on_platform 关系
    const platformMatch = content.match(/\*\*平台\*\*:\s*(.+)/);
    if (platformMatch) {
      const platforms = platformMatch[1].split(/[\/、，,]/).map(p => p.trim()).filter(p => p);
      for (const platform of platforms) {
        const platId = `platform:${sanitizeId(platform)}`;
        nodes.push({
          id: platId,
          label: platform,
          type: 'platform',
          aliases: [],
          source_files: [relPath]
        });
        edges.push({
          source: gameId,
          target: platId,
          relation: 'on_platform',
          confidence: 'EXTRACTED',
          confidence_score: 1.0,
          source_location: '平台'
        });
      }
    }
    
    // 4. 提取开发商 → developed_by 关系
    const devMatch = content.match(/\*\*开发商\*\*:\s*(.+)/);
    if (devMatch) {
      const devs = devMatch[1].split(/[\/、，,]/).map(d => d.trim()).filter(d => d);
      for (const dev of devs) {
        const devId = `dev:${sanitizeId(dev)}`;
        nodes.push({
          id: devId,
          label: dev,
          type: 'developer',
          aliases: [],
          source_files: [relPath]
        });
        edges.push({
          source: gameId,
          target: devId,
          relation: 'developed_by',
          confidence: 'EXTRACTED',
          confidence_score: 1.0,
          source_location: '开发商'
        });
      }
    }
    
    // 5. 提取核心机制 → has_mechanic 关系
    const mechanicSection = content.match(/## 核心机制([\s\S]*?)(?=## |\Z)/);
    if (mechanicSection) {
      const mechText = mechanicSection[1];
      const bulletPoints = mechText.match(/^\s*[-*]\s*(.+)$/gm) || [];
      for (const bp of bulletPoints) {
        const mech = bp.replace(/^\s*[-*]\s*/, '').trim();
        // 提取机制名（**xxx**: 格式）
        const mechNameMatch = mech.match(/\*\*(.+?)\*\*/);
        const mechName = mechNameMatch ? mechNameMatch[1] : mech;
        
        if (mechName.length > 2 && mechName.length < 40) {
          const mechId = `mechanic:${sanitizeId(mechName)}`;
          nodes.push({
            id: mechId,
            label: mechName,
            type: 'game_mechanic',
            aliases: [],
            source_files: [relPath]
          });
          edges.push({
            source: gameId,
            target: mechId,
            relation: 'has_mechanic',
            confidence: 'EXTRACTED',
            confidence_score: 1.0,
            source_location: '核心机制'
          });
        }
      }
    }
    
    // 6. 提取实现难度
    const diffMatch = content.match(/\*\*实现难度\*\*:\s*(.+)/);
    if (diffMatch) {
      const diff = diffMatch[1].trim();
      const diffId = `difficulty:${sanitizeId(diff)}`;
      nodes.push({
        id: diffId,
        label: diff,
        type: 'difficulty',
        aliases: [],
        source_files: [relPath]
      });
      edges.push({
        source: gameId,
        target: diffId,
        relation: 'has_difficulty',
        confidence: 'EXTRACTED',
        confidence_score: 1.0,
        source_location: '实现难度'
      });
    }
    
    // 7. 提取发布时间 → released_in 关系
    const releaseMatch = content.match(/\*\*首次发布\*\*:\s*(\d{4})/);
    if (releaseMatch) {
      const year = releaseMatch[1];
      const yearId = `year:${year}`;
      nodes.push({
        id: yearId,
        label: `${year}年`,
        type: 'year',
        aliases: [],
        source_files: [relPath]
      });
      edges.push({
        source: gameId,
        target: yearId,
        relation: 'released_in',
        confidence: 'EXTRACTED',
        confidence_score: 1.0,
        source_location: '首次发布'
      });
    }
  }
  
  // 去重节点（同 id 合并）
  const nodeMap = new Map();
  for (const node of nodes) {
    if (nodeMap.has(node.id)) {
      const existing = nodeMap.get(node.id);
      existing.source_files = [...new Set([...existing.source_files, ...node.source_files])];
      existing.aliases = [...new Set([...existing.aliases, ...node.aliases])];
    } else {
      nodeMap.set(node.id, { ...node });
    }
  }
  
  return {
    source_file: relPath,
    nodes: Array.from(nodeMap.values()),
    edges,
    input_tokens: content.length,
    output_tokens: nodes.length + edges.length
  };
}

/**
 * LLM 驱动提取（骨架，需要配置 LLM provider）
 */
async function extractWithLLM(file, content, dimensions, options) {
  // TODO: 实现 LLM 调用
  // 目前回退到规则提取
  return extractWithRules(file, content, dimensions);
}

function sanitizeId(str) {
  return str
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fff]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

module.exports = extractStage;
