import { existsSync, readFileSync } from 'node:fs';

// Stryker's JSON report holds the mutants, not the score; compute it the way Stryker does:
// detected (killed + timeout) over valid mutants (compile/runtime errors and ignored excluded).
const DETECTED = new Set(['Killed', 'Timeout']);
const EXCLUDED = new Set(['CompileError', 'RuntimeError', 'Ignored']);

// WORKSPACES lists the workspaces Stryker ran on (pull requests mutate only the changed ones).
const workspaces = (process.env.WORKSPACES ?? 'apps/api apps/web').split(' ').filter(Boolean);
const reportPath = (workspace) => `${workspace}/reports/mutation/mutation.json`;
const rows = workspaces.map((workspace) => {
  if (!existsSync(reportPath(workspace))) {
    throw new Error(`Missing mutation report: ${reportPath(workspace)}`);
  }
  const { files } = JSON.parse(readFileSync(reportPath(workspace), 'utf8'));
  const mutants = Object.values(files)
    .flatMap((file) => file.mutants)
    .filter((mutant) => !EXCLUDED.has(mutant.status));
  const count = (status) => mutants.filter((mutant) => mutant.status === status).length;
  const detected = mutants.filter((mutant) => DETECTED.has(mutant.status)).length;
  const score = mutants.length === 0 ? 0 : (100 * detected) / mutants.length;
  return `| \`${workspace}\` | ${score.toFixed(2)}% (${detected}/${mutants.length}) | ${count('Killed')} | ${count('Timeout')} | ${count('Survived')} | ${count('NoCoverage')} |`;
});

if (rows.length === 0) {
  console.log('### Mutation testing\n\nNo app workspace changed: Stryker did not run.');
  process.exit(0);
}

console.log(
  [
    '### Mutation testing (Stryker, break at 80%)',
    '',
    '| Workspace | Score | Killed | Timeout | Survived | No coverage |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n'),
);
