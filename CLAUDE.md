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
4. A requirement with no test yet goes in a `## No implementado aún` list at the end of `docs/TEST-PLAN.md` (add the section if it is missing); it must leave that list as soon as it has a case, and the section goes when the list is empty.

The script fails on: a REQ with no case (unless listed as not implemented), a listed REQ that has cases, a case no test cites, a test citing an unknown ID or `@REQ`, a duplicate ID, or a matrix row that does not match the table. A new requirement gets a `### REQ-nn` heading with numbered acceptance criteria (`AC1`, `AC2`, …) before its tests.

## Tests

- Each new behaviour: break the code once and watch its test go red before trusting it.
- No assertion that cannot fail, no fixed sleeps, no test depending on another's data or order.
- Run Jest through the npm scripts (`npm test --workspace apps/api -- <pattern>`), not `npx jest`: they pass `--experimental-vm-modules`, which Jest needs to load NestJS 12's ESM-only packages.
- Surviving mutants: add the missing test, or remove code that cannot change an outcome; disable a mutant only with a `// Stryker disable … : reason` comment when it is truly equivalent.

## E2E tests (`e2e/`)

- They run against the running Compose stack in Chromium, Firefox, WebKit and mobile Chrome (Pixel 7 emulation; `npx playwright install chromium firefox webkit` once). Rebuild with `docker compose up --build` first, or they test a stale image. Extra flags reach Playwright: `npm run e2e -- --project=chromium -g "TC-E2E-04"`.
- Import `test` and `expect` from `e2e/support/fixtures.ts`, not from `@playwright/test`. Every test gets a unique `runId`; put it in every post name and assert only on rows carrying it, because tests run in parallel against a shared database. The `api` fixture deletes the test's posts afterwards; the database is never truncated.
- Locate elements through `PostsPage` (`e2e/support/posts-page.ts`) by role and accessible name. No CSS selectors or test ids.
- States that depend on the whole list (loading, empty, load error) and server failures are stubbed with `page.route`. Hold a response with `deferred()`, never with a timeout.
- Count requests with the `postsRequests` fixture; the list endpoint must stay at one `GET` per page load.
- Tag each `test.describe` (or test) that proves a requirement with its `@REQ-nn`, in addition to the `[TC-E2E-nn]` ID in the title.

## Conventions

- camelCase everywhere in JS/TS and JSON (enforced by lint); snake_case only for database columns, mapped with Prisma `@map`.
- The list endpoint is called once per page load: create and delete update the store from the API response, filtering is a selector. Don't add refetches.
- Client validation in `apps/web/src/posts/validatePost.ts` mirrors `apps/api/src/common/post-text.validator.ts` (trim, NUL, length in code points); change both together.
