/**
 * 进度显示
 */

function printProgress(stage, description) {
  console.log(`\n🔧 ${stage}: ${description}`);
}

function printStep(step, total, description) {
  const pct = Math.round((step / total) * 100);
  const bar = '█'.repeat(Math.floor(pct / 5)) + '░'.repeat(20 - Math.floor(pct / 5));
  process.stdout.write(`\r   [${bar}] ${pct}% | ${description}`);
  if (step === total) process.stdout.write('\n');
}

module.exports = { printProgress, printStep };
