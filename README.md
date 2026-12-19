# Posts App

[![CI](https://github.com/b0ir/posts-app-qa/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/b0ir/posts-app-qa/actions/workflows/ci.yml)

Aplicación de Posts (nombre y descripción) con React, NestJS y PostgreSQL, construida con foco en pruebas automatizadas. El plan de pruebas (requisitos, criterios de aceptación, estrategia y trazabilidad) está en [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md).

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

| Script                     | Qué hace                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------- |
| `npm run check`            | lint + format:check + typecheck + test:coverage                                         |
| `npm run lint`             | ESLint en todo el repositorio                                                           |
| `npm run format:check`     | Verifica el formato                                                                     |
| `npm run typecheck`        | Revisa los types de TypeScript de cada workspace, sin generar archivos (`--noEmit`)     |
| `npm run test:coverage`    | Pruebas unitarias con cobertura (mínimo 90% de líneas y ramas por workspace)            |
| `npm run format`           | Formatea con Prettier                                                                   |
| `npm test`                 | Pruebas unitarias (API, web y script de trazabilidad)                                   |
| `npm run test:integration` | Pruebas de integración de la API contra PostgreSQL                                      |
| `npm run traceability`     | Cruza `docs/TEST-PLAN.md` con los IDs citados en las pruebas                            |
| `npm run mutation`         | Pruebas de mutación con Stryker sobre la API y la web                                   |
| `npm run e2e`              | Pruebas E2E con Playwright en Chromium, Firefox y WebKit contra `http://localhost:8080` |

`npm run e2e` necesita el stack levantado con `docker compose up --build`. Cada prueba crea sus propios posts y los borra al terminar; los demás datos de la base no se tocan.

`npm run mutation` deja un reporte HTML por workspace en `apps/api/reports/mutation/index.html` y `apps/web/reports/mutation/index.html`; en CI, el puntaje se muestra en la página de la ejecución y el reporte se descarga como artifact `mutation-report`. En un pull request, CI corre Stryker solo sobre los workspaces que cambian.

`npm run test:integration` necesita PostgreSQL en `127.0.0.1:5432` (`docker compose up -d db`); en cada ejecución borra y recrea la base `posts_test` y le aplica las migraciones, sin tocar la base `posts` de la aplicación.

Para correr la API fuera de Docker (`npm run dev --workspace apps/api`), definir `DATABASE_URL` (ver `.env.example`) y aplicar las migraciones con `npx prisma migrate deploy` desde `apps/api`.

## Estructura

| Carpeta              | Contenido                                   |
| -------------------- | ------------------------------------------- |
| `apps/api`           | API NestJS (prefijo `/api`)                 |
| `apps/web`           | Frontend React + Redux Toolkit + Vite       |
| `e2e`                | Pruebas E2E con Playwright                  |
| `tools/traceability` | Script de trazabilidad requisitos ↔ pruebas |
| `docs`               | Plan de pruebas                             |
| `.github/workflows`  | Pipeline de CI                              |
