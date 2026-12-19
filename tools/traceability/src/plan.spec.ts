import { parsePlan } from './plan';

const PLAN = `# Plan

## Requisitos funcionales

### REQ-01 Uno

### REQ-02 Dos

### REQ-03 Tres

### REQ-03 Tres otra vez

## Estrategia de pruebas

| REQ | E2E |
| --- | --- |
| 01  | ✔   |

## Casos de prueba

| ID        | REQ            | Nivel | Descripción | Archivo |
| --------- | -------------- | ----- | ----------- | ------- |
| TC-API-01 | REQ-01         | API   | a           | a.ts    |
| TC-API-02 | REQ-01, REQ-02 | API   | b           | b.ts    |
| TC-API-02 | REQ-02         | API   | c           | c.ts    |

## Matriz de trazabilidad

| REQ    | Casos de prueba      |
| ------ | -------------------- |
| REQ-01 | TC-API-01           |
| REQ-01 | TC-API-01, TC-API-02 |

## No implementado aún

Texto.

- REQ-03
`;

describe('parsePlan', () => {
  const plan = parsePlan(PLAN);

  it('reads requirement ids from the level-3 headings', () => {
    expect(plan.reqIds).toEqual(['REQ-01', 'REQ-02', 'REQ-03', 'REQ-03']);
  });

  it('records a requirement heading that appears twice', () => {
    expect(plan.duplicateReqs).toEqual(['REQ-03']);
  });

  it('records a matrix row that appears twice, keeping the last one', () => {
    expect(plan.duplicateMatrixRows).toEqual(['REQ-01']);
  });

  it('reads test cases with their comma-separated requirements', () => {
    expect(plan.testCases.get('TC-API-01')).toEqual(['REQ-01']);
    expect(plan.testCases.size).toBe(2);
  });

  it('records a test case id that appears twice', () => {
    expect(plan.duplicateTestCases).toEqual(['TC-API-02']);
  });

  it('reads the traceability matrix rows', () => {
    expect([...plan.matrix]).toEqual([['REQ-01', ['TC-API-01', 'TC-API-02']]]);
  });

  it('reads the not-implemented list', () => {
    expect(plan.notImplemented).toEqual(['REQ-03']);
  });

  it('ignores tables outside the test case and matrix sections', () => {
    const plain = parsePlan('## Otra\n\n| TC-X-01 | REQ-01 |\n| REQ-01 | TC-X-01 |\n');

    expect(plain.testCases.size).toBe(0);
    expect(plain.matrix.size).toBe(0);
  });

  it('handles CRLF line endings', () => {
    expect(parsePlan('### REQ-07 Siete\r\n').reqIds).toEqual(['REQ-07']);
  });

  it('reads an empty requirement cell as no requirements', () => {
    const plain = parsePlan('## Casos de prueba\n\n| TC-API-09 |  | API |\n');

    expect(plain.testCases.get('TC-API-09')).toEqual([]);
  });
});
