const path = require('path');
const fs = require('fs');
const cleanStage = require('../pipeline/clean');
const analyzeStage = require('../pipeline/analyze');
const extractStage = require('../pipeline/extract');
const normalizeStage = require('../pipeline/normalize');
const buildGraphStage = require('../pipeline/build');
const { printProgress } = require('../utils/progress');

async function build(inputDir, options) {
  const startTime = Date.now();
  const workDir = path.resolve(inputDir);
  const outDir = path.join(workDir, 'graph-out');
  
  if (!fs.existsSync(workDir)) {
    console.error(`错误: 目录不存在 ${workDir}`);
    process.exit(1);
  }

  console.log(`🚀 开始构建知识图谱...`);
  console.log(`   输入目录: ${workDir}`);
  console.log(`   输出目录: ${outDir}`);
  console.log(`   提取模式: ${options.mode}`);
  console.log('');

  // 阶段一：数据清洗
  printProgress('阶段一', '数据清洗');
  const cleanedResult = await cleanStage(workDir, outDir);
  console.log(`   ✓ 清洗完成: ${cleanedResult.count} 篇文档`);

  // 阶段二：维度分析
  printProgress('阶段二', '维度分析');
  const analysisResult = await analyzeStage(cleanedResult.cleanedDir, outDir, options);
  console.log(`   ✓ 分析完成: ${analysisResult.dimensions.entity_types.length} 种实体类型`);

  // 阶段三：知识提取
  printProgress('阶段三', '知识提取');
  const extractionResult = await extractStage(cleanedResult.cleanedDir, outDir, analysisResult.dimensions, options);

  // 阶段四：自动归一化
  printProgress('阶段四', '自动归一化');
  const normalizedResult = await normalizeStage(extractionResult.extractionPath, outDir);
  console.log(`   ✓ 归一化完成: ${normalizedResult.mergeCount} 次合并`);

  // 阶段五：图谱构建
  printProgress('阶段五', '图谱构建');
  const graphResult = await buildGraphStage(normalizedResult.normalizedPath, outDir);
  console.log(`   ✓ 建图完成: ${graphResult.nodeCount} 节点, ${graphResult.edgeCount} 边, ${graphResult.communityCount} 个社区`);

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log('');
  console.log(`✅ 构建完成! 耗时 ${elapsed}s`);
  console.log(`   输出: ${outDir}/`);
  console.log(`   - graph.json`);
  console.log(`   - graph-report.md`);
  console.log(`   - alias-map.json`);
  console.log(`   - merge-log.json`);
  console.log(`   - communities.json`);
}

module.exports = build;
