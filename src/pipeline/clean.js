const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * 阶段一：数据清洗
 * 
 * 处理 raw/ 目录下的文档，输出到 cleaned/
 * 包括：编码统一、格式统一、元数据提取、去重、段落标准化、噪声清理
 */

async function cleanStage(inputDir, outDir) {
  const rawDir = path.join(inputDir, 'raw');
  const cleanedDir = path.join(outDir, 'cleaned');
  
  // 如果没有 raw/，尝试直接用 inputDir 作为数据源
  const sourceDir = fs.existsSync(rawDir) ? rawDir : inputDir;
  
  if (!fs.existsSync(cleanedDir)) {
    fs.mkdirSync(cleanedDir, { recursive: true });
  }
  
  // 收集所有文档
  const files = collectFiles(sourceDir, ['.md', '.txt', '.html']);
  console.log(`   发现 ${files.length} 个文档`);
  
  const metadata = [];
  const contentHashes = new Set();
  const duplicates = [];
  
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const relPath = path.relative(sourceDir, file);
    
    try {
      let content = fs.readFileSync(file, 'utf-8');
      
      // 1. 编码统一（已经是 UTF-8）
      
      // 2. HTML → Markdown
      if (file.endsWith('.html')) {
        content = htmlToMarkdown(content);
      }
      
      // 3. 元数据提取（从文件名）
      const meta = extractMetadata(file, content);
      
      // 4. 段落标准化
      content = normalizeParagraphs(content);
      
      // 5. 噪声清理
      content = cleanNoise(content);
      
      // 6. 去重：计算内容哈希
      const hash = crypto.createHash('sha256').update(content).digest('hex');
      const isDuplicate = contentHashes.has(hash);
      
      if (isDuplicate) {
        duplicates.push({ original: relPath, hash });
        continue;
      }
      contentHashes.add(hash);
      
      // 7. 写入 cleaned/
      const cleanedFile = path.join(cleanedDir, relPath);
      const cleanedDirPath = path.dirname(cleanedFile);
      if (!fs.existsSync(cleanedDirPath)) {
        fs.mkdirSync(cleanedDirPath, { recursive: true });
      }
      
      // 在文件头部添加元数据
      const outputContent = `---\n${Object.entries(meta).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\n${content}`;
      fs.writeFileSync(cleanedFile, outputContent, 'utf-8');
      
      metadata.push({
        original: relPath,
        cleaned: relPath,
        meta,
        hash,
        duplicate: false
      });
      
    } catch (err) {
      console.error(`   ⚠️ 处理失败: ${relPath} - ${err.message}`);
      metadata.push({
        original: relPath,
        error: err.message
      });
    }
  }
  
  // 写入元数据文件
  const metaPath = path.join(cleanedDir, 'metadata.json');
  fs.writeFileSync(metaPath, JSON.stringify({
    totalFiles: files.length,
    cleanedFiles: metadata.length,
    duplicates: duplicates.length,
    files: metadata,
    duplicateDetails: duplicates
  }, null, 2), 'utf-8');
  
  console.log(`   ✓ 清洗完成: ${metadata.length} 篇有效文档, ${duplicates.length} 篇重复`);
  
  return { cleanedDir, count: metadata.length, metadataPath: metaPath };
}

function collectFiles(dir, extensions) {
  const files = [];
  
  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
        files.push(fullPath);
      }
    }
  }
  
  walk(dir);
  return files;
}

function extractMetadata(filePath, content) {
  const basename = path.basename(filePath, path.extname(filePath));
  
  // 从文件名提取：GameName_YYYYMMDD_HHMM
  const match = basename.match(/^(.+?)_(\d{8})_(\d{4})$/);
  
  if (match) {
    const [, namePart, datePart, timePart] = match;
    // 将驼峰/帕斯卡命名转换为可读标题
    const title = namePart
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/_/g, ' ')
      .trim();
    
    const year = datePart.slice(0, 4);
    const month = datePart.slice(4, 6);
    const day = datePart.slice(6, 8);
    const hour = timePart.slice(0, 2);
    const minute = timePart.slice(2, 4);
    
    return {
      title,
      original_filename: basename,
      date: `${year}-${month}-${day}`,
      time: `${hour}:${minute}`,
      source: 'gameplay-library'
    };
  }
  
  // 尝试从文档内容提取标题（第一个 # 标题）
  const titleMatch = content.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : basename;
  
  return {
    title,
    original_filename: basename,
    source: 'gameplay-library'
  };
}

function normalizeParagraphs(content) {
  // 确保段落之间有空行
  return content
    .replace(/\n{3,}/g, '\n\n')  // 多个空行合并为两个
    .replace(/^\s+|\s+$/g, '');   // 去除首尾空白
}

function cleanNoise(content) {
  // 去除常见的噪声
  return content
    .replace(/\[\s*\d+\s*\]/g, '')  // 去除 [数字] 引用标记
    .replace(/\n\s*\n\s*\n/g, '\n\n')  // 去除多余空行
    .trim();
}

function htmlToMarkdown(html) {
  // 简化版 HTML 到 Markdown 转换
  return html
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n')
    .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
    .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}

module.exports = cleanStage;
