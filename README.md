# posts-app-qa

Aplicación de Posts (nombre y descripción) con React, NestJS y PostgreSQL, construida con foco en pruebas automatizadas. El plan de pruebas está en [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md).

## Inicio rápido

Requisito: Docker con Compose.

```bash
docker compose up --build
```

- Aplicación: http://localhost:8080
- Health de la API: http://localhost:8080/api/health

Las variables de Compose tienen valores por defecto; para cambiarlos, copia `.env.example` a `.env`.

## Desarrollo local

Requisito: Node.js 26 (ver `.nvmrc`).

```bash
npm ci
npx playwright install chromium
```

| Script                     | Qué hace                                                       |
| -------------------------- | -------------------------------------------------------------- |
| `npm run lint`             | ESLint en todo el monorepo                                     |
| `npm run format`           | Formatea con Prettier                                          |
| `npm run format:check`     | Verifica el formato                                            |
| `npm run typecheck`        | `tsc --noEmit` en cada workspace                               |
| `npm test`                 | Pruebas unitarias (API y web)                                  |
| `npm run test:coverage`    | Pruebas unitarias con cobertura (mínimo 90% de líneas y ramas) |
| `npm run test:integration` | Pruebas de integración de la API                               |
| `npm run e2e`              | Pruebas E2E con Playwright contra `http://localhost:8080`      |
| `npm run check`            | lint + format:check + typecheck + test:coverage                |

`npm run e2e` necesita el stack levantado con `docker compose up --build`.

## Estructura

| Carpeta    | Contenido                   |
| ---------- | --------------------------- |
| `apps/api` | API NestJS (prefijo `/api`) |
| `apps/web` | Frontend React + Vite       |
| `e2e`      | Pruebas E2E con Playwright  |
| `docs`     | Plan de pruebas             |
