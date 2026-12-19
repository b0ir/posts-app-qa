import { existsSync, readFileSync } from 'node:fs';

// Stryker's JSON report holds the mutants, not the score; compute it the way Stryker does:
// detected (killed + timeout) over valid mutants (compile/runtime errors and ignored excluded).
const DETECTED = new Set(['Killed', 'Timeout']);
const EXCLUDED = new Set(['CompileError', 'RuntimeError', 'Ignored']);

const workspaces = ['apps/api', 'apps/web'];
const rows = workspaces.map((workspace) => {
  const path = `${workspace}/reports/mutation/mutation.json`;
  if (!existsSync(path)) {
    throw new Error(`Missing mutation report: ${path}`);
  }
  const { files } = JSON.parse(readFileSync(path, 'utf8'));
  const mutants = Object.values(files)
    .flatMap((file) => file.mutants)
    .filter((mutant) => !EXCLUDED.has(mutant.status));
  const count = (status) => mutants.filter((mutant) => mutant.status === status).length;
  const detected = mutants.filter((mutant) => DETECTED.has(mutant.status)).length;
  const score = mutants.length === 0 ? 0 : (100 * detected) / mutants.length;
  return `| \`${workspace}\` | ${score.toFixed(2)}% (${detected}/${mutants.length}) | ${count('Killed')} | ${count('Timeout')} | ${count('Survived')} | ${count('NoCoverage')} |`;
});

console.log(
  [
    '### Mutation testing (Stryker, break at 80%)',
    '',
    '| Workspace | Score | Killed | Timeout | Survived | No coverage |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n'),
);
