import { checkTraceability } from './check';
import type { TestPlan } from './plan';
import type { TestFileRefs } from './test-files';

function makePlan(overrides: Partial<TestPlan> = {}): TestPlan {
  return {
    reqIds: ['REQ-01', 'REQ-02'],
    testCases: new Map([
      ['TC-API-01', ['REQ-01']],
      ['TC-E2E-01', ['REQ-01', 'REQ-02']],
    ]),
    duplicateTestCases: [],
    duplicateReqs: [],
    duplicateMatrixRows: [],
    matrix: new Map([
      ['REQ-01', ['TC-API-01', 'TC-E2E-01']],
      ['REQ-02', ['TC-E2E-01']],
    ]),
    notImplemented: [],
    ...overrides,
  };
}

const TEST_FILES: TestFileRefs[] = [
  { file: 'apps/api/src/a.spec.ts', testCaseIds: ['TC-API-01'], reqTags: [] },
  { file: 'e2e/tests/e.spec.ts', testCaseIds: ['TC-E2E-01'], reqTags: ['REQ-01', 'REQ-02'] },
];

describe('checkTraceability', () => {
  it('passes when every requirement is covered and every id is known', () => {
    expect(checkTraceability(makePlan(), TEST_FILES)).toEqual([]);
  });

  it('fails on a requirement with no test case', () => {
    const plan = makePlan({
      reqIds: ['REQ-01', 'REQ-02', 'REQ-03'],
    });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-03 has no test case in the test plan',
    ]);
  });

  it('exempts a requirement listed as not implemented', () => {
    const plan = makePlan({ reqIds: ['REQ-01', 'REQ-02', 'REQ-03'], notImplemented: ['REQ-03'] });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([]);
  });

  it('fails when a requirement with test cases is still listed as not implemented', () => {
    const plan = makePlan({ notImplemented: ['REQ-02'] });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-02 has test cases but is still listed as not implemented',
    ]);
  });

  it('fails on a not-implemented entry that is not a requirement', () => {
    const plan = makePlan({ notImplemented: ['REQ-99'] });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-99 is listed as not implemented but is not a requirement',
    ]);
  });

  it('fails on a test case in the plan that no test cites', () => {
    const files = TEST_FILES.slice(1);

    expect(checkTraceability(makePlan(), files)).toEqual([
      'TC-API-01 is in the test plan but no test cites it',
    ]);
  });

  it('fails on a test citing an unknown test case', () => {
    const files = [
      ...TEST_FILES,
      { file: 'apps/web/src/x.test.tsx', testCaseIds: ['TC-WEB-07'], reqTags: [] },
    ];

    expect(checkTraceability(makePlan(), files)).toEqual([
      'apps/web/src/x.test.tsx cites unknown test case TC-WEB-07',
    ]);
  });

  it('fails on a test tagged with an unknown requirement', () => {
    const files = [
      ...TEST_FILES,
      { file: 'e2e/tests/y.spec.ts', testCaseIds: ['TC-E2E-01'], reqTags: ['REQ-42'] },
    ];

    expect(checkTraceability(makePlan(), files)).toEqual([
      'e2e/tests/y.spec.ts is tagged with unknown requirement REQ-42',
    ]);
  });

  it('fails on a test case naming an unknown requirement', () => {
    const plan = makePlan({
      testCases: new Map([
        ['TC-API-01', ['REQ-01', 'REQ-09']],
        ['TC-E2E-01', ['REQ-01', 'REQ-02']],
      ]),
      matrix: new Map([
        ['REQ-01', ['TC-API-01', 'TC-E2E-01']],
        ['REQ-02', ['TC-E2E-01']],
      ]),
    });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'TC-API-01 in the test plan names unknown requirement REQ-09',
    ]);
  });

  it('fails on a test case naming no requirement', () => {
    const plan = makePlan({
      testCases: new Map([
        ['TC-API-01', ['REQ-01']],
        ['TC-E2E-01', ['REQ-01', 'REQ-02']],
        ['TC-API-02', []],
      ]),
    });
    const files = [
      ...TEST_FILES,
      { file: 'apps/api/src/b.spec.ts', testCaseIds: ['TC-API-02'], reqTags: [] },
    ];

    expect(checkTraceability(plan, files)).toEqual([
      'TC-API-02 in the test plan names no requirement',
    ]);
  });

  it('fails on a duplicated test case id', () => {
    const plan = makePlan({ duplicateTestCases: ['TC-API-01'] });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'TC-API-01 appears more than once in the test plan',
    ]);
  });

  it('fails when the plan has no requirements at all', () => {
    const plan = makePlan({ reqIds: [] });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'No requirements (### REQ-nn headings) found in the test plan',
    ]);
  });

  it('fails on a duplicated requirement heading', () => {
    const plan = makePlan({ duplicateReqs: ['REQ-02'] });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-02 heading appears more than once in the test plan',
    ]);
  });

  it('fails on a duplicated matrix row', () => {
    const plan = makePlan({ duplicateMatrixRows: ['REQ-01'] });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-01 has more than one row in the traceability matrix',
    ]);
  });

  it('fails when a matrix row is missing a test case', () => {
    const plan = makePlan({
      matrix: new Map([
        ['REQ-01', ['TC-API-01']],
        ['REQ-02', ['TC-E2E-01']],
      ]),
    });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-01 row in the traceability matrix does not match the test case table',
    ]);
  });

  it('fails when a matrix row lists an extra test case', () => {
    const plan = makePlan({
      matrix: new Map([
        ['REQ-01', ['TC-API-01', 'TC-E2E-01']],
        ['REQ-02', ['TC-E2E-01', 'TC-API-01']],
      ]),
    });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-02 row in the traceability matrix does not match the test case table',
    ]);
  });

  it('accepts matrix rows in any order', () => {
    const plan = makePlan({
      matrix: new Map([
        ['REQ-01', ['TC-E2E-01', 'TC-API-01']],
        ['REQ-02', ['TC-E2E-01']],
      ]),
    });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([]);
  });

  it('fails on a matrix row for an unknown requirement', () => {
    const plan = makePlan({
      matrix: new Map([
        ['REQ-01', ['TC-API-01', 'TC-E2E-01']],
        ['REQ-02', ['TC-E2E-01']],
        ['REQ-05', []],
      ]),
    });

    expect(checkTraceability(plan, TEST_FILES)).toEqual([
      'REQ-05 is in the traceability matrix but is not a requirement',
    ]);
  });

  it('passes for a plan where every requirement is still not implemented', () => {
    const plan: TestPlan = {
      reqIds: ['REQ-01', 'REQ-02'],
      testCases: new Map(),
      duplicateTestCases: [],
      duplicateReqs: [],
      duplicateMatrixRows: [],
      matrix: new Map(),
      notImplemented: ['REQ-01', 'REQ-02'],
    };
    const untagged = [{ file: 'apps/api/src/a.spec.ts', testCaseIds: [], reqTags: [] }];

    expect(checkTraceability(plan, untagged)).toEqual([]);
  });
});
