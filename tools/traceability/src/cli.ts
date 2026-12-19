import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkTraceability } from './check';
import { parsePlan } from './plan';
import { collectRefs } from './test-files';

const rootDir = resolve(__dirname, '../../..');
const plan = parsePlan(readFileSync(join(rootDir, 'docs/TEST-PLAN.md'), 'utf8'));
const testFiles = collectRefs(rootDir, ['apps', 'e2e']);
const errors = checkTraceability(plan, testFiles);

console.log(
  `Requirements: ${String(plan.reqIds.length)} (${String(plan.notImplemented.length)} not implemented yet)`,
);
console.log(`Test cases in the plan: ${String(plan.testCases.size)}`);
console.log(`Test files scanned: ${String(testFiles.length)}`);

if (errors.length > 0) {
  console.error(`\nTraceability check failed (${String(errors.length)}):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log('\nTraceability check passed.');
