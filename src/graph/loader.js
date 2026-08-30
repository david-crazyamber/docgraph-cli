const fs = require('fs');
const path = require('path');

function loadGraph(graphPath) {
  const resolved = path.resolve(graphPath);
  if (!fs.existsSync(resolved)) {
    console.error(`错误: 图谱文件不存在 ${resolved}`);
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(resolved, 'utf-8'));
  return data;
}

module.exports = { loadGraph };
