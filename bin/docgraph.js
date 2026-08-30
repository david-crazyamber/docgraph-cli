#!/usr/bin/env node

const { Command } = require('commander');
const build = require('../src/commands/build');
const query = require('../src/commands/query');
const pathCmd = require('../src/commands/path');
const explain = require('../src/commands/explain');
const stats = require('../src/commands/stats');
const impact = require('../src/commands/impact');
const context = require('../src/commands/context');
const flow = require('../src/commands/flow');

const program = new Command();

program
  .name('docgraph')
  .description('通用文档知识库构建与查询系统')
  .version('1.0.0');

program
  .command('build <dir>')
  .description('执行阶段一至五的完整管线')
  .option('--mode <mode>', '提取模式: normal|deep', 'normal')
  .option('--update', '增量更新模式')
  .option('--llm-provider <provider>', 'LLM Provider: openai|anthropic|ollama', 'openai')
  .option('--llm-model <model>', 'LLM Model', 'gpt-4')
  .option('--llm-api-key <key>', 'LLM API Key')
  .option('--batch-size <n>', '每批处理的文档数', '20')
  .action(build);

program
  .command('query <question>')
  .description('语义查询：图遍历输出相关子图')
  .option('--dfs', '使用 DFS 模式（默认 BFS）')
  .option('--depth <n>', '遍历深度限制', '3')
  .option('--limit <n>', '返回节点数限制', '50')
  .option('--format <fmt>', '输出格式: compact|table|json', 'compact')
  .option('--graph <path>', '指定非默认图谱路径')
  .action(query);

program
  .command('path <conceptA> <conceptB>')
  .description('找两个概念之间的最短路径')
  .option('--format <fmt>', '输出格式: compact|table|json', 'compact')
  .option('--graph <path>', '指定非默认图谱路径')
  .action(pathCmd);

program
  .command('explain <concept>')
  .description('输出某个节点的完整上下文')
  .option('--format <fmt>', '输出格式: compact|table|json', 'compact')
  .option('--graph <path>', '指定非默认图谱路径')
  .action(explain);

program
  .command('stats')
  .description('知识库统计')
  .option('--format <fmt>', '输出格式: compact|table|json', 'table')
  .option('--graph <path>', '指定非默认图谱路径')
  .action(stats);

program
  .command('impact <concept>')
  .description('爆炸半径：概念关联的所有影响链')
  .option('--depth <n>', '影响链深度', '5')
  .option('--format <fmt>', '输出格式: compact|table|json', 'compact')
  .option('--graph <path>', '指定非默认图谱路径')
  .action(impact);

program
  .command('context <concept>')
  .description('360度上下文')
  .option('--format <fmt>', '输出格式: compact|table|json', 'compact')
  .option('--graph <path>', '指定非默认图谱路径')
  .action(context);

program
  .command('flow <conceptA> <conceptB>')
  .description('追踪概念A到概念B的影响链')
  .option('--format <fmt>', '输出格式: compact|table|json', 'compact')
  .option('--graph <path>', '指定非默认图谱路径')
  .action(flow);

program.parse();
