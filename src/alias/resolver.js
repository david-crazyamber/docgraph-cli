/**
 * 别名解析
 */

function resolveAlias(input, aliasMap) {
  if (!aliasMap) return null;
  
  // 直接匹配
  if (aliasMap[input]) return input;
  
  // 反向查找：input 是某个规范名的别名
  for (const [canonical, aliases] of Object.entries(aliasMap)) {
    if (aliases.includes(input) || canonical === input) {
      return canonical;
    }
  }
  
  return null;
}

module.exports = { resolveAlias };
