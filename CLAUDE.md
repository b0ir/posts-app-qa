# Working in this repository

Posts app (create, list, delete, filter by name): React + Redux Toolkit web, NestJS JSON API, PostgreSQL via Prisma, npm workspaces. Testing and traceability are first-class: every change keeps the gates below green.

## Layout

| Path                 | What                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `apps/api`           | NestJS API under `/api`; unit tests `src/**/*.spec.ts`, integration tests `test/*.int-spec.ts`           |
| `apps/web`           | React + Vite; tests `src/**/*.test.ts(x)` (Jest + React Testing Library, client faked through the store) |
| `e2e`                | Playwright against the Compose stack                                                                     |
| `tools/traceability` | The script behind `npm run traceability`                                                                 |
| `contract/post.json` | The shared JSON shape of a post, asserted by the API and the web                                         |
| `docs/TEST-PLAN.md`  | Requirements, acceptance criteria, test cases and the traceability matrix (Spanish)                      |

## Before every commit

Run `npm run check` (lint, format, types, unit tests with coverage ≥90% lines and branches per workspace), `npm run traceability`, and when the code under test changed, `npm run mutation` (Stryker, fails under 80%). API changes also need `npm run test:integration` (needs `docker compose up -d db`); UI or API changes, `npm run e2e` against `docker compose up --build`.

## Traceability: how not to break CI

`npm run traceability` (a blocking CI job) cross-checks `docs/TEST-PLAN.md` with the test files. When you add or change a test that proves a requirement:

1. Put the case ID in the test title in brackets: `it('[TC-WEB-24] …')`. Prefixes name the level: `TC-API-nn` (API unit and integration), `TC-WEB-nn` (web unit and component), `TC-E2E-nn` (Playwright, which also carries `@REQ-nn` tags). Take the next free number; several tests may share one ID.
2. Add a row to the "Casos de prueba" table: ID, REQ(s), level, a Spanish description of what is asserted, and the file.
3. Add the ID to that REQ's row in "Matriz de trazabilidad"; the row must list exactly the cases the table assigns to that REQ.
4. A requirement listed under "No implementado aún" must leave that list as soon as it has a case.

The script fails on: a REQ with no case (unless listed as not implemented), a listed REQ that has cases, a case no test cites, a test citing an unknown ID or `@REQ`, a duplicate ID, or a matrix row that does not match the table. A new requirement gets a `### REQ-nn` heading with numbered acceptance criteria (`AC1`, `AC2`, …) before its tests.

## Tests

- Each new behaviour: break the code once and watch its test go red before trusting it.
- No assertion that cannot fail, no fixed sleeps, no test depending on another's data or order.
- Surviving mutants: add the missing test, or remove code that cannot change an outcome; disable a mutant only with a `// Stryker disable … : reason` comment when it is truly equivalent.

## Conventions

- Branch per change with a conventional prefix (`feat/`, `fix/`, `test/`, `docs/`, `ci/`, `chore/`, `refactor/`); never commit to `main`; one-line conventional commits (`feat(web): …`); PRs are squash-merged.
- UI copy, README and TEST-PLAN in Spanish; code, identifiers, commits and PRs in English. camelCase everywhere in JS/TS and JSON (enforced by lint); snake_case only for database columns, mapped with Prisma `@map`.
- The list endpoint is called once per page load: create and delete update the store from the API response, filtering is a selector. Don't add refetches.
- Client validation in `apps/web/src/posts/validatePost.ts` mirrors `apps/api/src/common/post-text.validator.ts` (trim, NUL, length in code points); change both together.
- In Markdown, one line per paragraph; never document a command or file that does not exist yet.
