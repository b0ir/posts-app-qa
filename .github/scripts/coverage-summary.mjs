import { existsSync, readFileSync } from 'node:fs';

const workspaces = ['apps/api', 'apps/web', 'tools/traceability'];
const rows = workspaces.map((workspace) => {
  const path = `${workspace}/coverage/coverage-summary.json`;
  if (!existsSync(path)) {
    throw new Error(`Missing coverage summary: ${path}`);
  }
  const { total } = JSON.parse(readFileSync(path, 'utf8'));
  const cell = (metric) =>
    `${total[metric].pct}% (${total[metric].covered}/${total[metric].total})`;
  return `| \`${workspace}\` | ${cell('lines')} | ${cell('branches')} | ${cell('functions')} | ${cell('statements')} |`;
});

console.log(
  [
    '### Unit test coverage',
    '',
    '| Workspace | Lines | Branches | Functions | Statements |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n'),
);
