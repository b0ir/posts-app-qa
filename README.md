# posts-app-qa

[![CI](https://github.com/b0ir/posts-app-qa/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/b0ir/posts-app-qa/actions/workflows/ci.yml)

Aplicación de Posts (nombre y descripción) con React, NestJS y PostgreSQL, construida con foco en pruebas automatizadas. El plan de pruebas (requisitos, criterios de aceptación, estrategia y trazabilidad) está en [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md).

## Inicio rápido

Requisito: Docker con Compose.

```bash
git clone https://github.com/b0ir/posts-app-qa.git
cd posts-app-qa
```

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

| Script                     | Qué hace                                                                     |
| -------------------------- | ---------------------------------------------------------------------------- |
| `npm run lint`             | ESLint en todo el monorepo                                                   |
| `npm run format`           | Formatea con Prettier                                                        |
| `npm run format:check`     | Verifica el formato                                                          |
| `npm run typecheck`        | `tsc --noEmit` en cada workspace                                             |
| `npm test`                 | Pruebas unitarias (API, web y script de trazabilidad)                        |
| `npm run test:coverage`    | Pruebas unitarias con cobertura (mínimo 90% de líneas y ramas por workspace) |
| `npm run test:integration` | Pruebas de integración de la API                                             |
| `npm run e2e`              | Pruebas E2E con Playwright contra `http://localhost:8080`                    |
| `npm run traceability`     | Cruza `docs/TEST-PLAN.md` con los IDs citados en las pruebas                 |
| `npm run check`            | lint + format:check + typecheck + test:coverage                              |

`npm run e2e` necesita el stack levantado con `docker compose up --build`.

## Estructura

| Carpeta              | Contenido                                   |
| -------------------- | ------------------------------------------- |
| `apps/api`           | API NestJS (prefijo `/api`)                 |
| `apps/web`           | Frontend React + Vite                       |
| `e2e`                | Pruebas E2E con Playwright                  |
| `tools/traceability` | Script de trazabilidad requisitos ↔ pruebas |
| `docs`               | Plan de pruebas                             |
| `.github/workflows`  | Pipeline de CI                              |
