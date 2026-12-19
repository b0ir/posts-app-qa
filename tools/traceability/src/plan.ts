export interface TestPlan {
  reqIds: string[];
  testCases: Map<string, string[]>;
  duplicateTestCases: string[];
  duplicateReqs: string[];
  matrix: Map<string, string[]>;
  duplicateMatrixRows: string[];
  notImplemented: string[];
}

const REQ_HEADING = /^###\s+(REQ-\d{2})\b/;
const SECTION_HEADING = /^##\s+(.+?)\s*$/;
const TABLE_ROW = /^\|(.+)\|\s*$/;
const LIST_ITEM = /^-\s+(REQ-\d{2})\s*$/;

export const SECTIONS = {
  testCases: 'Casos de prueba',
  matrix: 'Matriz de trazabilidad',
  notImplemented: 'No implementado aún',
} as const;

function splitIds(cell: string): string[] {
  return cell
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
}

function tableCells(line: string): string[] | undefined {
  const match = TABLE_ROW.exec(line);
  return match?.[1]?.split('|').map((cell) => cell.trim());
}

export function parsePlan(markdown: string): TestPlan {
  const plan: TestPlan = {
    reqIds: [],
    testCases: new Map(),
    duplicateTestCases: [],
    duplicateReqs: [],
    matrix: new Map(),
    duplicateMatrixRows: [],
    notImplemented: [],
  };
  let section = '';

  for (const line of markdown.split(/\r?\n/)) {
    const sectionMatch = SECTION_HEADING.exec(line);
    if (sectionMatch?.[1]) {
      section = sectionMatch[1];
      continue;
    }

    const reqMatch = REQ_HEADING.exec(line);
    if (reqMatch?.[1]) {
      if (plan.reqIds.includes(reqMatch[1])) {
        plan.duplicateReqs.push(reqMatch[1]);
      }
      plan.reqIds.push(reqMatch[1]);
      continue;
    }

    if (section === SECTIONS.notImplemented) {
      const item = LIST_ITEM.exec(line);
      if (item?.[1]) {
        plan.notImplemented.push(item[1]);
      }
      continue;
    }

    const cells = tableCells(line);
    const [first, second] = cells ?? [];
    if (first === undefined || second === undefined) {
      continue;
    }

    if (section === SECTIONS.testCases && first.startsWith('TC-')) {
      if (plan.testCases.has(first)) {
        plan.duplicateTestCases.push(first);
      }
      plan.testCases.set(first, splitIds(second));
    } else if (section === SECTIONS.matrix && first.startsWith('REQ-')) {
      if (plan.matrix.has(first)) {
        plan.duplicateMatrixRows.push(first);
      }
      plan.matrix.set(first, splitIds(second));
    }
  }

  return plan;
}
