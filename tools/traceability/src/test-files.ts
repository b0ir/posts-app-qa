import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export interface TestFileRefs {
  file: string;
  testCaseIds: string[];
  reqTags: string[];
}

const TEST_FILE = /\.(spec|test|int-spec)\.tsx?$/;
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git', '.stryker-tmp']);
const TEST_CASE_REF = /\[(TC-[A-Z0-9]+-\d+)\]/g;
const REQ_TAG = /@(REQ-\d{2})\b/g;

export function extractRefs(source: string): Omit<TestFileRefs, 'file'> {
  return {
    testCaseIds: [...source.matchAll(TEST_CASE_REF)].flatMap((match) => match.slice(1, 2)),
    reqTags: [...source.matchAll(REQ_TAG)].flatMap((match) => match.slice(1, 2)),
  };
}

export function findTestFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return SKIPPED_DIRS.has(entry.name) ? [] : findTestFiles(path);
    }
    return TEST_FILE.test(entry.name) ? [path] : [];
  });
}

export function collectRefs(rootDir: string, searchDirs: string[]): TestFileRefs[] {
  return searchDirs
    .flatMap((dir) => findTestFiles(join(rootDir, dir)))
    .sort()
    .map((path) => ({
      file: relative(rootDir, path),
      ...extractRefs(readFileSync(path, 'utf8')),
    }));
}
