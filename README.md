# Posts App

[![CI](https://github.com/b0ir/posts-app-qa/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/b0ir/posts-app-qa/actions/workflows/ci.yml)
[![cobertura ≥90%](https://img.shields.io/badge/cobertura-%E2%89%A590%25-brightgreen)](#calidad)
[![mutación ≥80%](https://img.shields.io/badge/mutaci%C3%B3n-%E2%89%A580%25-brightgreen)](#calidad)
[![E2E Chromium | Firefox | WebKit | móvil](https://img.shields.io/badge/E2E-Chromium%20%7C%20Firefox%20%7C%20WebKit%20%7C%20m%C3%B3vil-blue)](#estrategia-de-pruebas)

Aplicación de Posts (nombre y descripción) con React, NestJS y PostgreSQL, construida con foco en pruebas automatizadas. Se pueden crear, listar, eliminar y filtrar posts por nombre.

El plan de pruebas (requisitos, criterios de aceptación, casos de prueba y matriz de trazabilidad) está en [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md).

![Página de posts con la lista cargada](docs/images/posts-app.png)

![Diálogo de confirmación al eliminar un post](docs/images/confirm-dialog.png)

## Tecnologías

| Capa           | Herramientas                                                                |
| -------------- | --------------------------------------------------------------------------- |
| Web            | React 19, Redux Toolkit 2, Vite 8, CSS Modules                              |
| API            | NestJS 12, Prisma 7, Swagger (OpenAPI)                                      |
| Base de datos  | PostgreSQL 18                                                               |
| Lenguaje       | TypeScript 6 (estricto) sobre Node.js 26                                    |
| Pruebas        | Jest 30, React Testing Library, Supertest, Playwright 1.66, axe, Stryker 10 |
| Ejecución y CI | Docker Compose, nginx, GitHub Actions, gitleaks                             |

## Inicio rápido

Requisito: [Docker](https://docs.docker.com/get-docker/) con Compose (incluido en Docker Desktop).

```bash
git clone https://github.com/b0ir/posts-app-qa.git
cd posts-app-qa
```

```bash
docker compose up --build
```

- Aplicación: http://localhost:8080
- Documentación de la API (Swagger): http://localhost:8080/api/docs

Las variables de Compose tienen valores por defecto; para cambiarlos, copiar `.env.example` a `.env`.

## Desarrollo local

Requisito: [Node.js 26](https://nodejs.org/en/download).

```bash
npm ci
npx playwright install chromium firefox webkit
```

| Script                     | Qué hace                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------- |
| `npm run check`            | lint + format:check + typecheck + test:coverage                                                       |
| `npm run lint`             | ESLint en todo el repositorio                                                                         |
| `npm run format:check`     | Verifica el formato                                                                                   |
| `npm run typecheck`        | Revisa los types de TypeScript de cada workspace, sin generar archivos (`--noEmit`)                   |
| `npm run test:coverage`    | Pruebas unitarias con cobertura (mínimo 90% de líneas y ramas por workspace)                          |
| `npm run format`           | Formatea con Prettier                                                                                 |
| `npm test`                 | Pruebas unitarias (API, web y script de trazabilidad)                                                 |
| `npm run test:integration` | Pruebas de integración de la API contra PostgreSQL                                                    |
| `npm run traceability`     | Cruza `docs/TEST-PLAN.md` con los IDs citados en las pruebas                                          |
| `npm run mutation`         | Pruebas de mutación con Stryker sobre la API y la web                                                 |
| `npm run e2e`              | Pruebas E2E con Playwright en Chromium, Firefox, WebKit y Chrome móvil contra `http://localhost:8080` |

`npm run e2e` necesita el stack levantado con `docker compose up --build`. Cada prueba crea sus propios posts y los borra al terminar; los demás datos de la base no se tocan. Las opciones extra llegan a Playwright, por ejemplo `npm run e2e -- --project=chromium -g "TC-E2E-04"`.

`npm run mutation` deja un reporte HTML por workspace en `apps/api/reports/mutation/index.html` y `apps/web/reports/mutation/index.html`.

`npm run test:integration` necesita PostgreSQL en `127.0.0.1:5432` (`docker compose up -d db`); en cada ejecución borra y recrea la base `posts_test` y le aplica las migraciones, sin tocar la base `posts` de la aplicación.

Para correr la API fuera de Docker (`npm run dev --workspace apps/api`), definir `DATABASE_URL` (ver `.env.example`) y aplicar las migraciones con `npx prisma migrate deploy` desde `apps/api`.

## Arquitectura

```mermaid
flowchart LR
  browser[Navegador] -->|":8080"| web["web<br/>nginx + React"]
  web -->|"/api"| api["api<br/>NestJS + Prisma"]
  api --> db[("db<br/>PostgreSQL 18")]
```

El navegador habla solo con `web` (nginx), que sirve el build de React con las cabeceras `Content-Security-Policy` y `X-Content-Type-Options` y reenvía `/api` a la API en el puerto 3000, así que todo queda en un mismo origen y no hace falta CORS. La API aplica las migraciones de Prisma al arrancar. Los datos viven en el volumen `db-data`, y Compose publica la base en `127.0.0.1:5432` para las pruebas de integración locales.

## Estrategia de pruebas

| Nivel                      | Herramienta                   | Qué prueba                                                                                                   | Pruebas                 |
| -------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------- |
| Unitaria de API            | Jest                          | Servicio, validación, filtro de errores, parámetro `id` y health, con Prisma reemplazado por dobles          | 75                      |
| Integración de API         | Jest + Supertest + PostgreSQL | Endpoints sobre HTTP contra una base real: migraciones, orden, límites, errores y contrato JSON              | 44                      |
| Unitaria y componentes web | Jest + React Testing Library  | Store, selectores, validación, cliente HTTP y componentes, incluida la carga única bajo StrictMode           | 92                      |
| E2E                        | Playwright + axe              | Flujos completos en el build de producción: conteo de solicitudes, estados, diálogo, teclado y accesibilidad | 21 × 4 navegadores = 84 |
| Script de trazabilidad     | Jest                          | El parser del plan de pruebas y sus reglas                                                                   | 33                      |

Cobertura: 100% de líneas y ramas en la API, la web y el script de trazabilidad. Mutación: 100% en la API (97 mutantes) y en la web (261 mutantes).

Cada prueba que demuestra un requisito lleva en su título el ID de un caso (`[TC-API-nn]`, `[TC-WEB-nn]`, `[TC-E2E-nn]`), y cada caso apunta a un requisito de [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md). `npm run traceability` falla si un requisito queda sin caso, si un caso no lo cita ninguna prueba o si la matriz no coincide con la tabla de casos.

## Calidad

Cada pull request pasa por estos jobs de GitHub Actions; todos bloquean.

| Job                              | Qué hace                                                                                                                                                                                                                                                                                                             | Falla si                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Lint, format and types           | ESLint, Prettier y `tsc --noEmit` en cada workspace                                                                                                                                                                                                                                                                  | Hay un error de lint, de formato o de tipos                                      |
| Unit tests with coverage         | Pruebas unitarias de los tres workspaces, con el resumen de cobertura en la página de la ejecución y los `lcov.info` como artifact `coverage-lcov`                                                                                                                                                                   | Falla una prueba o la cobertura de líneas o de ramas de un workspace baja de 90% |
| API integration tests            | Pruebas de integración contra un PostgreSQL 18 de servicio                                                                                                                                                                                                                                                           | Falla una prueba                                                                 |
| Mutation testing                 | Stryker con el puntaje en la página de la ejecución y el reporte HTML como artifact `mutation-report`. En un pull request muta solo las aplicaciones que cambian (ambas si cambian los manifiestos de la raíz, `tsconfig.base.json`, `.nvmrc` o `contract/`); en `main` y en las ejecuciones manuales, siempre ambas | El puntaje de una aplicación baja de 80%                                         |
| Compose smoke and E2E            | Levanta el stack con Compose, revisa la página, las cabeceras `Content-Security-Policy` y `X-Content-Type-Options`, `/api/health` y que la API no corra como root; después corre Playwright en los cuatro navegadores y sube el reporte como artifact `playwright-report`                                            | Falla un paso o una prueba (en CI se permite un reintento por prueba)            |
| Secret scan and dependency audit | gitleaks sobre toda la historia de git y `npm audit`                                                                                                                                                                                                                                                                 | Aparece un secreto o una vulnerabilidad alta o crítica                           |
| Requirement traceability         | `npm run traceability`                                                                                                                                                                                                                                                                                               | Un requisito o un caso queda sin trazar                                          |
| ci-passed                        | Reúne el resultado de todos los anteriores                                                                                                                                                                                                                                                                           | Alguno no terminó bien                                                           |

La rama `main` solo acepta cambios por pull request con `ci-passed` en verde, y no admite force push ni borrado.

## Estructura del proyecto

```text
apps/
  api/                  API NestJS
    prisma/             esquema y migraciones
    src/                módulos de posts y health, validación, filtro de errores
    test/               pruebas de integración (*.int-spec.ts)
  web/                  React + Redux Toolkit + Vite
    src/components/     filtro, lista, formulario y diálogo de confirmación
    src/posts/          store, selectores, validación y cliente de la API
    nginx.conf          sirve el build y reenvía /api
e2e/
  support/              fixtures (runId, limpieza, conteo de solicitudes) y page object
  tests/                specs de Playwright
tools/traceability/     script que cruza el plan de pruebas con las pruebas
contract/post.json      forma JSON de un post, verificada por la API y la web
docs/
  TEST-PLAN.md          plan de pruebas
  images/               capturas de este README
.github/
  workflows/ci.yml      pipeline de CI
  scripts/              resúmenes de cobertura y mutación para CI
docker-compose.yml      db + api + web
```
