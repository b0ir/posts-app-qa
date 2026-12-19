import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { collectRefs, extractRefs, findTestFiles } from './test-files';

describe('extractRefs', () => {
  it('finds bracketed test case ids and @REQ tags', () => {
    const source = `
      it('[TC-API-01] creates a post', () => {});
      test('[TC-E2E-12] filters', { tag: ['@REQ-11', '@REQ-07'] }, () => {});
    `;

    expect(extractRefs(source)).toEqual({
      testCaseIds: ['TC-API-01', 'TC-E2E-12'],
      reqTags: ['REQ-11', 'REQ-07'],
    });
  });

  it('ignores ids that are not bracketed or tagged', () => {
    expect(extractRefs("it('TC-API-01 and REQ-01 in prose', () => {});")).toEqual({
      testCaseIds: [],
      reqTags: [],
    });
  });
});

describe('findTestFiles and collectRefs', () => {
  let root: string;

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'traceability-'));
    const write = (path: string, content: string) => {
      mkdirSync(join(root, path, '..'), { recursive: true });
      writeFileSync(join(root, path), content);
    };
    write('apps/api/src/a.spec.ts', "it('[TC-API-01] a', () => {});");
    write('apps/api/test/b.int-spec.ts', "it('[TC-API-02] b', () => {});");
    write('apps/web/src/c.test.tsx', "it('[TC-WEB-01] c', () => {});");
    write('apps/web/src/c.tsx', "export const label = '[TC-WEB-99]';");
    write('apps/web/node_modules/pkg/d.spec.ts', "it('[TC-WEB-98] d', () => {});");
    write(
      'apps/web/.stryker-tmp/sandbox-1/src/c.test.tsx',
      "it('[TC-WEB-97] stale copy', () => {});",
    );
    write('e2e/tests/e.spec.ts', "test('[TC-E2E-01] e', { tag: '@REQ-09' }, () => {});");
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('finds spec, int-spec and test files and skips node_modules, Stryker sandboxes and non-test files', () => {
    const files = findTestFiles(join(root, 'apps')).map((path) => path.slice(root.length + 1));

    expect(files.sort()).toEqual([
      'apps/api/src/a.spec.ts',
      'apps/api/test/b.int-spec.ts',
      'apps/web/src/c.test.tsx',
    ]);
  });

  it('collects refs per file with paths relative to the root, sorted', () => {
    expect(collectRefs(root, ['apps', 'e2e'])).toEqual([
      { file: 'apps/api/src/a.spec.ts', testCaseIds: ['TC-API-01'], reqTags: [] },
      { file: 'apps/api/test/b.int-spec.ts', testCaseIds: ['TC-API-02'], reqTags: [] },
      { file: 'apps/web/src/c.test.tsx', testCaseIds: ['TC-WEB-01'], reqTags: [] },
      { file: 'e2e/tests/e.spec.ts', testCaseIds: ['TC-E2E-01'], reqTags: ['REQ-09'] },
    ]);
  });
});
