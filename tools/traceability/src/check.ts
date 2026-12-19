import type { TestPlan } from './plan';
import type { TestFileRefs } from './test-files';

function sameIds(left: string[], right: string[]): boolean {
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return (
    sortedLeft.length === sortedRight.length &&
    sortedLeft.every((id, index) => id === sortedRight[index])
  );
}

export function checkTraceability(plan: TestPlan, testFiles: TestFileRefs[]): string[] {
  if (plan.reqIds.length === 0) {
    return ['No requirements (### REQ-nn headings) found in the test plan'];
  }

  const errors: string[] = [];
  const knownReqs = new Set(plan.reqIds);
  const notImplemented = new Set(plan.notImplemented);
  const citedTestCases = new Set(testFiles.flatMap((refs) => refs.testCaseIds));

  const testCasesByReq = new Map<string, string[]>();
  for (const [testCaseId, reqIds] of plan.testCases) {
    if (reqIds.length === 0) {
      errors.push(`${testCaseId} in the test plan names no requirement`);
    }
    for (const reqId of reqIds) {
      if (!knownReqs.has(reqId)) {
        errors.push(`${testCaseId} in the test plan names unknown requirement ${reqId}`);
      }
      testCasesByReq.set(reqId, [...(testCasesByReq.get(reqId) ?? []), testCaseId]);
    }
    if (!citedTestCases.has(testCaseId)) {
      errors.push(`${testCaseId} is in the test plan but no test cites it`);
    }
  }

  for (const testCaseId of plan.duplicateTestCases) {
    errors.push(`${testCaseId} appears more than once in the test plan`);
  }
  for (const reqId of plan.duplicateReqs) {
    errors.push(`${reqId} heading appears more than once in the test plan`);
  }
  for (const reqId of plan.duplicateMatrixRows) {
    errors.push(`${reqId} has more than one row in the traceability matrix`);
  }

  for (const reqId of plan.reqIds) {
    const testCases = testCasesByReq.get(reqId) ?? [];
    if (notImplemented.has(reqId)) {
      if (testCases.length > 0) {
        errors.push(`${reqId} has test cases but is still listed as not implemented`);
      }
    } else if (testCases.length === 0) {
      errors.push(`${reqId} has no test case in the test plan`);
    }
    if (!sameIds(plan.matrix.get(reqId) ?? [], testCases)) {
      errors.push(`${reqId} row in the traceability matrix does not match the test case table`);
    }
  }

  for (const reqId of plan.notImplemented) {
    if (!knownReqs.has(reqId)) {
      errors.push(`${reqId} is listed as not implemented but is not a requirement`);
    }
  }

  for (const reqId of plan.matrix.keys()) {
    if (!knownReqs.has(reqId)) {
      errors.push(`${reqId} is in the traceability matrix but is not a requirement`);
    }
  }

  for (const refs of testFiles) {
    for (const testCaseId of refs.testCaseIds) {
      if (!plan.testCases.has(testCaseId)) {
        errors.push(`${refs.file} cites unknown test case ${testCaseId}`);
      }
    }
    for (const reqId of refs.reqTags) {
      if (!knownReqs.has(reqId)) {
        errors.push(`${refs.file} is tagged with unknown requirement ${reqId}`);
      }
    }
  }

  return errors;
}
