# Plan de pruebas

Aplicación de Posts: cada post tiene un nombre y una descripción, y se puede crear, listar, eliminar y filtrar localmente por nombre. El frontend usa React y Redux Toolkit, la API está hecha con NestJS y los datos viven en PostgreSQL a través de Prisma. Este documento define los requisitos con sus criterios de aceptación, la estrategia de pruebas, los casos de prueba y la matriz de trazabilidad.

## Alcance

Dentro del alcance: crear, listar, eliminar y filtrar posts por nombre en el navegador, la API REST que los respalda, su persistencia en PostgreSQL, la validación en ambos lados, el contrato JSON y la accesibilidad básica de la interfaz.

Fuera del alcance: edición de posts, autenticación, paginación, búsqueda en el servidor, botón de reintento en la carga inicial, despliegue en vivo y regresión visual.

## Requisitos funcionales

### REQ-01 Persistencia en PostgreSQL

Los posts se guardan en PostgreSQL mediante migraciones de Prisma.

- **AC1:** Dado que se creó un post, cuando el proceso de la API se reinicia, entonces `GET /api/posts` sigue devolviéndolo.
- **AC2:** Dada una base de datos vacía, cuando se ejecuta `prisma migrate deploy` (como lo hace el contenedor de la API al iniciar), entonces existe la tabla `posts` con columnas en snake_case (`created_at`). Se comprueba con una prueba de integración contra la base de datos nueva de CI y con la ejecución E2E sobre un volumen de Compose nuevo.
- **AC3:** `GET /api/health` devuelve 200 `{"status":"ok"}` cuando la base de datos está accesible y 503 cuando no lo está.

### REQ-02 Crear un post (API)

- **AC1:** Dado un cuerpo válido `{name, description}`, cuando se hace `POST /api/posts`, entonces responde 201 y el cuerpo es el Post creado con un `id` y un `createdAt` nuevos.
- **AC2:** Los espacios al inicio y al final se recortan antes de validar y de guardar.
- **AC3:** Se permiten nombres duplicados (dos posts con el mismo nombre se crean ambos).

### REQ-03 Listar posts (API)

- **AC1:** Cuando se hace `GET /api/posts`, entonces responde 200 y un arreglo con **todos** los posts (sin paginación).
- **AC2:** Ordenados por `createdAt` descendente y, en caso de empate, por `id` descendente.
- **AC3:** Base de datos vacía → `[]`.

### REQ-04 Eliminar un post (API)

- **AC1:** Dado que existe el post con ese `id`, cuando se hace `DELETE /api/posts/:id`, entonces responde 200, el cuerpo es el Post eliminado y ya no aparece en `GET /api/posts`.
- **AC2:** Dado que no existe ningún post con ese id, entonces responde 404 con el cuerpo de error.
- **AC3:** Dado que `id` no es un entero entre 1 y 2147483647 (`abc`, `1.5`, `0`, `-1`, `2147483648`), entonces responde 400, nunca 500.

### REQ-05 Validación (API y web)

| Campo         | Regla                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------- |
| `name`        | cadena obligatoria; tras recortar espacios, entre 1 y 100 caracteres; sin caracteres NUL (U+0000) |
| `description` | cadena obligatoria; tras recortar espacios, entre 1 y 500 caracteres; sin caracteres NUL (U+0000) |
| cuerpo        | se rechazan las propiedades desconocidas y los valores que no son cadena                          |

- **AC1 (API):** Si alguna regla no se cumple, responde 400 con una entrada en `message` por cada regla incumplida; no se guarda nada.
- **AC2 (web):** Las mismas reglas se revisan antes de enviar; cada regla incumplida muestra un mensaje en línea junto al campo y no se envía ninguna solicitud.
- **AC3:** Los límites se cumplen exactamente: 100/500 se aceptan, 101/501 se rechazan; se rechazan los valores con solo espacios; se aceptan tildes y emoji. La longitud se mide en puntos de código Unicode (`[...s].length` en la web, lo mismo en la API), igual que `varchar(n)` en Postgres; un nombre de 100 puntos de código que termina en emoji se acepta en ambos lados.

### REQ-06 Contrato JSON

El fixture versionado `contract/post.json` es la única definición compartida del post en JSON; cambiar un lado sin el otro hace fallar una prueba.

- **AC1 (API):** la respuesta real de la API coincide con `contract/post.json`: mismas claves y mismos tipos de valor, verificado por una prueba de integración.
- **AC2 (web):** `contract/post.json` cumple el tipo `Post` del cliente web (`satisfies Post`) y tiene exactamente sus claves, verificado por una prueba unitaria.

**Interfaz web.** Idioma de la interfaz: español, con las etiquetas del wireframe. Disposición de arriba abajo: **Filtro** (campo `Filtro de Nombre` y `Buscar`), **Lista** (tabla `Nombre | Descripción | Acción`, con `Eliminar` por fila) y **Formulario** (`Nombre`, `Descripción`, `Crear`). Cada parte es un componente propio.

### REQ-07 El endpoint de listado se llama una vez por carga de la vista

- **AC1:** Cuando la página carga, entonces se envía exactamente un `GET /api/posts`, lo que se comprueba bajo `<StrictMode>` (efectos dobles) en una prueba de RTL y sobre el build de producción en Playwright.
- **AC2:** Crear, eliminar o filtrar nunca dispara otro `GET /api/posts`; el store se actualiza con las respuestas de POST/DELETE.
- **AC3:** Una recarga completa de la página envía exactamente un `GET /api/posts` nuevo.

### REQ-08 Crear un post desde la interfaz

- **AC1:** Dada una entrada válida, cuando se hace clic en `Crear` (o Enter en un campo), entonces se envía un `POST`, el post devuelto aparece al principio de la lista y el formulario se limpia.
- **AC2:** `Crear` se deshabilita mientras la solicitud está en curso (un doble clic envía una sola solicitud).
- **AC3:** Ante un 400 se muestran los mensajes del servidor y el formulario conserva sus valores; ante un error de red o 5xx se muestra "No se pudo crear el post" y el formulario conserva sus valores.
- **AC4:** Si hay un filtro aplicado, el post nuevo se muestra solo si coincide con el filtro aplicado.

### REQ-09 Listar posts en la interfaz, con estados

- **AC1:** Mientras carga: "Cargando posts…".
- **AC2:** Cargado con posts: una fila por post, el más nuevo primero, con las columnas Nombre / Descripción / Acción.
- **AC3:** Cargado sin posts: "Aún no hay posts".
- **AC4:** Falló la carga: "No se pudieron cargar los posts. Recarga la página." (sin reintento automático ni manual, para mantener REQ-07 absoluto).
- **AC5:** La página muestra las tres partes como regiones con etiqueta, en el orden del wireframe: Filtro, Lista, Formulario.

### REQ-10 Eliminar un post desde la interfaz

- **AC1:** `Eliminar` abre un diálogo de confirmación (`<dialog>` nativo abierto con `showModal()`: modal, con etiqueta, el foco entra en él y el resto de la página queda inerte) con el texto "¿Eliminar el post «{name}»?" y los botones `Cancelar` y `Eliminar`.
- **AC2:** `Cancelar`, Esc o hacer clic en el fondo lo cierran sin enviar solicitud; el foco vuelve al botón `Eliminar` de la fila.
- **AC3:** Al confirmar se envía un `DELETE`; el botón de confirmar se deshabilita mientras la solicitud está en curso; con 200 el diálogo se cierra y la fila se quita.
- **AC4:** Ante un error de red o 5xx el diálogo se cierra, la fila permanece y se muestra "No se pudo eliminar el post".
- **AC5:** Ante un error 404 (ya eliminado en otro lugar) la fila se quita y se muestra "El post ya no existía".
- **AC6:** Cuando la fila se quita (200 o 404), el foco pasa al botón `Eliminar` de la fila que ocupa su lugar (la siguiente o, si era la última, la anterior); si no queda ninguna fila, al título de la región Lista.

### REQ-11 Filtrar posts por nombre, de forma local

- **AC1:** El filtro se aplica al hacer clic en `Buscar` o al presionar Enter en el campo de filtro, no mientras se escribe.
- **AC2:** Coincide cuando el nombre del post contiene el término, sin distinguir mayúsculas ni tildes (`cafe` coincide con `Café`), con el término recortado.
- **AC3:** Un término vacío o con solo espacios → se muestran todos los posts.
- **AC4:** Sin coincidencias → "Sin resultados para «{term}»".
- **AC5:** Filtrar no envía ninguna solicitud de red (es un selector de Redux sobre el store).
- **AC6:** El campo de filtro admite hasta 100 puntos de código, el largo máximo de un nombre (un emoji cuenta como uno); lo que exceda se descarta al escribir o pegar.

### REQ-12 Accesibilidad

- **AC1:** Un análisis automático de accesibilidad con axe (la librería `@axe-core/playwright`, que revisa la página contra las reglas WCAG) sobre la página con posts y con el diálogo abierto no reporta problemas serios ni críticos.
- **AC2:** Todos los campos tienen etiqueta; filtrar → crear → eliminar → confirmar se puede hacer solo con teclado (Tab/Enter/Esc), lo que demuestra una prueba E2E solo con teclado.

## Requisitos no funcionales

- **NFR-01 Ejecución con un solo comando:** `docker compose up --build` levanta db + api + web; la aplicación queda en `http://localhost:8080` y Swagger en `http://localhost:8080/api/docs`. Los healthchecks controlan el orden de arranque. Postgres también se publica en `127.0.0.1:5432` para las pruebas de integración locales.
- **NFR-02 Entorno de desarrollo reproducible:** la versión de Node está fijada (`.nvmrc` + `engines`); `npm ci` en la raíz instala todos los workspaces; `.env.example` documenta cada variable.
- **NFR-03 Compuertas de calidad (CI, todas bloqueantes, agregadas en un único job requerido `ci-passed`):** lint, formato, typecheck; cobertura de Jest ≥90% de líneas y de ramas por aplicación; puntaje de mutación de Stryker ≥80% sobre el alcance configurado; integración de la API contra Postgres real; smoke de Compose (dentro del job E2E); E2E con Playwright en Chromium, Firefox y WebKit; verificación de trazabilidad; gitleaks; `npm audit --audit-level=high`.
- **NFR-04 Trazabilidad:** cada REQ tiene al menos una prueba automatizada cuyo título lleva un ID `[TC-…]` listado para ese REQ en `docs/TEST-PLAN.md`; un script hace fallar CI ante un REQ sin cobertura o un ID desconocido.
- **NFR-05 Higiene de las pruebas:** sin `waitForTimeout`, sin aserciones que no puedan fallar, ninguna prueba depende de los datos o del orden de otra; las pruebas E2E crean sus propios datos con nombres únicos.
- **NFR-06 Seguridad básica:** sin secretos en el repositorio; credenciales de la base de datos por variables de entorno; cuerpos de solicitud con lista blanca de propiedades; solo consultas parametrizadas (Prisma); la web muestra los datos como texto (React escapa la salida, sin HTML sin escapar) y la página se sirve con `Content-Security-Policy: default-src 'self'` y `X-Content-Type-Options: nosniff`.

## Estrategia de pruebas

| Nivel              | Herramienta                                                               | Cubre                                                                                                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unitaria de API    | Jest (módulo de testing de NestJS, Prisma simulado)                       | lógica del servicio, reglas de validación de DTO, filtro de excepciones, análisis del id                                                                                                                                         |
| Integración de API | Jest + Supertest + Postgres real                                          | REQ-01 a REQ-06 sobre HTTP, contra una base `posts_test` que se recrea y migra en cada ejecución y se trunca entre pruebas                                                                                                       |
| Unitaria web       | Jest                                                                      | reducers de slices, thunks (guarda de carga única), selector y normalizador del filtro, validación en el cliente                                                                                                                 |
| Componentes web    | Jest + React Testing Library                                              | comportamiento y estados de Form, Filter, List y ConfirmDialog (red simulada en el cliente de la API)                                                                                                                            |
| E2E                | Playwright (POM) sobre el stack de Compose, en Chromium, Firefox y WebKit | REQ-01 y REQ-05 a REQ-12 de punta a punta: aserciones sobre el conteo de solicitudes, estados de carga, vacío y de error simulados, axe; cada prueba crea sus propios posts con un ID de ejecución único y los borra al terminar |
| Mutación           | Stryker (runner de Jest)                                                  | API: todo el código propio salvo `main.ts` y los `*.module.ts`; web: todo el código propio salvo `main.tsx`; en ambos casos sobre las pruebas unitarias                                                                          |

Esquema de IDs de casos de prueba: `TC-API-nn`, `TC-WEB-nn` y `TC-E2E-nn`. Las pruebas de Playwright además llevan etiquetas `@REQ-nn`, y el título de cada prueba incluye su ID `[TC-…]`.

### Niveles planificados por requisito

| REQ | Unitaria API | Integración API | Unitaria web | Componentes web | E2E                                      |
| --- | ------------ | --------------- | ------------ | --------------- | ---------------------------------------- |
| 01  | ✔ (health)   | ✔               |              |                 | ✔ (smoke de persistencia, volumen nuevo) |
| 02  | ✔            | ✔               |              |                 |                                          |
| 03  | ✔            | ✔               |              |                 |                                          |
| 04  | ✔            | ✔               |              |                 |                                          |
| 05  | ✔            | ✔               | ✔            | ✔               | ✔                                        |
| 06  |              | ✔ (contrato)    | ✔ (contrato) |                 |                                          |
| 07  |              |                 | ✔            | ✔ (StrictMode)  | ✔ (build de producción)                  |
| 08  |              |                 | ✔            | ✔               | ✔                                        |
| 09  |              |                 | ✔            | ✔               | ✔ (regiones + estados)                   |
| 10  |              |                 | ✔            | ✔               | ✔                                        |
| 11  |              |                 | ✔            | ✔               | ✔                                        |
| 12  |              |                 |              |                 | ✔ (axe + solo teclado)                   |

## Verificación de trazabilidad

`npm run traceability` (también en CI) lee este documento y los archivos de prueba (`*.spec.ts`, `*.int-spec.ts`, `*.test.ts(x)` en `apps/` y `e2e/`) y falla si:

- un requisito no tiene casos de prueba y no está en «No implementado aún», o está en esa lista pero ya tiene casos;
- un caso de la tabla no es citado por ninguna prueba, se repite, o apunta a un requisito inexistente;
- una prueba cita un `[TC-…]` que no está en la tabla o una etiqueta `@REQ-nn` que no existe;
- una fila de la matriz no coincide con los casos de la tabla para ese requisito, o un requisito tiene más de una fila;
- un encabezado `### REQ-nn` se repite, o el documento no tiene ningún requisito.

## Casos de prueba

| ID        | REQ            | Nivel       | Descripción                                                                                                                                                                                                                                                                                 | Archivo                                                                         |
| --------- | -------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| TC-API-01 | REQ-01         | Unitaria    | Health responde ok tras un `SELECT 1` a la base de datos y 503 cuando la consulta falla                                                                                                                                                                                                     | `apps/api/src/health/health.controller.spec.ts`                                 |
| TC-API-02 | REQ-02         | Unitaria    | El servicio guarda solo nombre y descripción y devuelve el post creado                                                                                                                                                                                                                      | `apps/api/src/posts/posts.service.spec.ts`                                      |
| TC-API-03 | REQ-03         | Unitaria    | El listado pide todos los posts ordenados por `createdAt` y luego `id`, ambos descendentes                                                                                                                                                                                                  | `apps/api/src/posts/posts.service.spec.ts`                                      |
| TC-API-04 | REQ-04         | Unitaria    | Eliminar devuelve el post eliminado; un registro inexistente (P2025) se convierte en 404; otros errores se propagan sin cambios                                                                                                                                                             | `apps/api/src/posts/posts.service.spec.ts`                                      |
| TC-API-05 | REQ-04         | Unitaria    | La validación del parámetro `id` de la ruta acepta solo enteros canónicos entre 1 y 2147483647 y rechaza `abc`, `1.5`, `0`, `-1`, `2147483648`, `01`, `0x10` y `1e3`                                                                                                                        | `apps/api/src/posts/post-id.pipe.spec.ts`                                       |
| TC-API-06 | REQ-05         | Unitaria    | Límites en puntos de código: 1/100 y 1/500 se aceptan, 0/101 y 0/501 se rechazan; un nombre de 100 puntos de código que termina en emoji se acepta; 101 puntos de código con U+FE0F se rechazan; tildes y emoji se aceptan                                                                  | `apps/api/src/posts/dto/create-post.dto.spec.ts`                                |
| TC-API-07 | REQ-02, REQ-05 | Unitaria    | Se recortan los espacios antes de validar; campos obligatorios, solo cadenas, sin caracteres NUL, sin propiedades desconocidas; un mensaje por regla incumplida                                                                                                                             | `apps/api/src/posts/dto/create-post.dto.spec.ts`                                |
| TC-API-08 | REQ-04, REQ-05 | Unitaria    | Todo error responde con una sola forma `{ statusCode, error, message[] }`; un error inesperado responde 500 genérico sin filtrar detalles                                                                                                                                                   | `apps/api/src/common/api-exception.filter.spec.ts`                              |
| TC-API-09 | REQ-01         | Integración | Las migraciones crean la tabla `posts` con columnas en snake_case (`created_at`) y los tipos esperados en una base de datos vacía                                                                                                                                                           | `apps/api/test/database.int-spec.ts`                                            |
| TC-API-10 | REQ-01         | Integración | Un post creado sigue en `GET /api/posts` después de reiniciar la API                                                                                                                                                                                                                        | `apps/api/test/database.int-spec.ts`                                            |
| TC-API-11 | REQ-01         | Integración | `GET /api/health` responde 200 `{"status":"ok"}` con la base de datos accesible y 503 con el cuerpo de error cuando no lo está                                                                                                                                                              | `apps/api/test/database.int-spec.ts`                                            |
| TC-API-12 | REQ-02         | Integración | `POST /api/posts` responde 201 con el post creado, con `id` y `createdAt` nuevos, y lo guarda                                                                                                                                                                                               | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-13 | REQ-02         | Integración | Los espacios al inicio y al final se recortan antes de guardar                                                                                                                                                                                                                              | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-14 | REQ-02         | Integración | Dos posts con el mismo nombre se crean ambos                                                                                                                                                                                                                                                | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-15 | REQ-03         | Integración | `GET /api/posts` responde `[]` con la base vacía y los 150 posts, sin paginar, con datos                                                                                                                                                                                                    | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-16 | REQ-03         | Integración | Orden por `createdAt` descendente y, en empates, por `id` descendente                                                                                                                                                                                                                       | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-17 | REQ-04         | Integración | `DELETE /api/posts/:id` responde 200 con el post eliminado, que deja de aparecer en el listado                                                                                                                                                                                              | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-18 | REQ-04         | Integración | Un `id` inexistente o ya eliminado responde 404 con el cuerpo de error                                                                                                                                                                                                                      | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-19 | REQ-04         | Integración | Un `id` que no es un entero entre 1 y 2147483647 responde 400, nunca 500, y no borra nada                                                                                                                                                                                                   | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-20 | REQ-05         | Integración | Cada regla incumplida responde 400 con su mensaje y no guarda nada; un JSON mal formado también responde 400                                                                                                                                                                                | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-21 | REQ-05         | Integración | Límites exactos sobre HTTP: 100/500 y 100 puntos de código con emoji se guardan tal cual; 101/501, U+FE0F, solo espacios y caracteres NUL responden 400, nunca un error de base de datos                                                                                                    | `apps/api/test/posts.int-spec.ts`                                               |
| TC-API-22 | REQ-06         | Integración | La respuesta real coincide con `contract/post.json`: mismas claves y mismos tipos de valor                                                                                                                                                                                                  | `apps/api/test/contract.int-spec.ts`                                            |
| TC-WEB-01 | REQ-07         | Unitaria    | `fetchPosts` despachado dos veces en la misma carga llama una sola vez al cliente; tampoco se repite tras un listado exitoso o fallido                                                                                                                                                      | `apps/web/src/posts/postsSlice.test.ts`                                         |
| TC-WEB-02 | REQ-07         | Unitaria    | Crear, eliminar y filtrar nunca vuelven a llamar al listado; la lista se actualiza con las respuestas de POST y DELETE                                                                                                                                                                      | `apps/web/src/posts/postsSlice.test.ts`                                         |
| TC-WEB-03 | REQ-09         | Unitaria    | Ciclo de carga: `loading` mientras se espera, `succeeded` con los posts en el orden de la API (también `[]`), `failed` si la solicitud falla                                                                                                                                                | `apps/web/src/posts/postsSlice.test.ts`                                         |
| TC-WEB-04 | REQ-08         | Unitaria    | Crear: pendiente mientras se espera, el post devuelto queda primero, un segundo envío en curso no se manda, y un post creado mientras carga la lista se conserva sin duplicarse; un 400 conserva los mensajes de la API y otros errores quedan como falla genérica, sin tocar la lista      | `apps/web/src/posts/postsSlice.test.ts`                                         |
| TC-WEB-05 | REQ-08, REQ-11 | Unitaria    | Un post creado que no coincide con el filtro aplicado queda en el store pero no en la lista visible                                                                                                                                                                                         | `apps/web/src/posts/postsSlice.test.ts`                                         |
| TC-WEB-06 | REQ-10         | Unitaria    | Eliminar: marca el post en curso y lo quita al confirmarse; un 404 lo quita y avisa que ya no existía; un error de red o del servidor lo conserva y avisa la falla; un segundo envío en curso no se manda                                                                                   | `apps/web/src/posts/postsSlice.test.ts`                                         |
| TC-WEB-07 | REQ-11         | Unitaria    | `normalize` quita tildes y diéresis, pasa a minúsculas y recorta espacios (`ÑANDÚ` → `nandu`)                                                                                                                                                                                               | `apps/web/src/posts/selectors.test.ts`                                          |
| TC-WEB-08 | REQ-11         | Unitaria    | El selector filtra por nombre contenido sin distinguir tildes ni mayúsculas (`cafe` encuentra `Café`), recorta el término, muestra todo con un término vacío, nada si no hay coincidencias, y devuelve el mismo arreglo si nada cambió                                                      | `apps/web/src/posts/selectors.test.ts`, `apps/web/src/posts/postsSlice.test.ts` |
| TC-WEB-09 | REQ-05         | Unitaria    | Validación en el cliente con las mismas reglas que la API, en puntos de código: 100/500 se aceptan, 101/501 se rechazan, 100 con emoji se acepta, 100 + U+FE0F se rechaza; solo espacios y NUL se rechazan; tildes y emoji se aceptan; valores recortados y un mensaje en español por campo | `apps/web/src/posts/validatePost.test.ts`                                       |
| TC-WEB-10 | REQ-08, REQ-10 | Unitaria    | El cliente HTTP usa el método, la URL y el cuerpo JSON correctos; un 400 trae los mensajes de la API (sin mensajes, queda como falla genérica), un 404 queda como inexistente y un 5xx, un error de red o un cuerpo que no es JSON quedan como falla genérica                               | `apps/web/src/posts/postsClient.test.ts`                                        |
| TC-WEB-11 | REQ-06         | Unitaria    | `contract/post.json` cumple el tipo `Post` (`satisfies`) y tiene exactamente sus claves                                                                                                                                                                                                     | `apps/web/src/posts/contract.test.ts`                                           |
| TC-WEB-12 | REQ-07         | Componente  | Bajo `<StrictMode>` la página llama una sola vez al listado; crear, eliminar y filtrar desde la interfaz no lo vuelven a llamar                                                                                                                                                             | `apps/web/src/App.test.tsx`                                                     |
| TC-WEB-13 | REQ-09         | Componente  | Regiones Filtro, Lista y Formulario en el orden del wireframe; «Cargando posts…» mientras carga; una fila por post en el orden de la API bajo Nombre, Descripción y Acción; «Aún no hay posts»; el error de carga sin reintento                                                             | `apps/web/src/App.test.tsx`                                                     |
| TC-WEB-14 | REQ-09         | Componente  | Un nombre o una descripción con HTML (`<img onerror=…>`) se muestra como texto y no crea elementos                                                                                                                                                                                          | `apps/web/src/App.test.tsx`                                                     |
| TC-WEB-15 | REQ-05         | Componente  | Las reglas incumplidas (vacío, solo espacios, 101 caracteres, NUL) muestran el mensaje junto al campo, enfocan el primer campo inválido y no envían nada; el mensaje se borra al editar ese campo                                                                                           | `apps/web/src/components/PostForm.test.tsx`                                     |
| TC-WEB-16 | REQ-08         | Componente  | `Crear` o Enter en un campo envían una solicitud con los valores recortados; el post devuelto queda primero y el formulario se vacía                                                                                                                                                        | `apps/web/src/components/PostForm.test.tsx`                                     |
| TC-WEB-17 | REQ-08         | Componente  | `Crear` queda deshabilitado mientras la solicitud está en curso: un doble clic envía una sola solicitud                                                                                                                                                                                     | `apps/web/src/components/PostForm.test.tsx`                                     |
| TC-WEB-18 | REQ-08         | Componente  | Un 400 muestra «El servidor rechazó el post:» con los mensajes del servidor; un error de red o 5xx muestra «No se pudo crear el post»; en ambos casos el formulario conserva sus valores                                                                                                    | `apps/web/src/components/PostForm.test.tsx`                                     |
| TC-WEB-19 | REQ-08, REQ-11 | Componente  | Con un filtro aplicado, un post nuevo aparece solo si coincide con el filtro                                                                                                                                                                                                                | `apps/web/src/components/PostForm.test.tsx`                                     |
| TC-WEB-20 | REQ-10         | Componente  | `Eliminar` abre un diálogo nombrado «¿Eliminar el post «{nombre}»?» con el foco en `Cancelar` (también al abrirlo de nuevo); `Cancelar`, Esc y un clic en el fondo lo cierran sin solicitud y devuelven el foco al botón de la fila                                                         | `apps/web/src/components/PostList.test.tsx`                                     |
| TC-WEB-21 | REQ-10         | Componente  | Confirmar envía un solo `DELETE`; mientras está en curso quedan deshabilitados los botones del diálogo y los `Eliminar` de las filas; al terminar cierra el diálogo y quita la fila                                                                                                         | `apps/web/src/components/PostList.test.tsx`                                     |
| TC-WEB-22 | REQ-10         | Componente  | Un error de red o 5xx cierra el diálogo, conserva la fila y muestra «No se pudo eliminar el post»; un 404 quita la fila y muestra «El post ya no existía»; el aviso se puede cerrar                                                                                                         | `apps/web/src/components/PostList.test.tsx`                                     |
| TC-WEB-23 | REQ-11         | Componente  | El filtro se aplica con `Buscar` o Enter, no al escribir; ignora mayúsculas, tildes y espacios; un término vacío muestra todo; sin coincidencias anuncia «Sin resultados para «{término}»» como mensaje de estado; no envía solicitudes                                                     | `apps/web/src/components/PostFilter.test.tsx`                                   |
| TC-WEB-24 | REQ-11         | Componente  | El campo de filtro corta en 100 puntos de código al pegar o escribir, sin partir un emoji, y acepta exactamente 100                                                                                                                                                                         | `apps/web/src/components/PostFilter.test.tsx`                                   |
| TC-WEB-25 | REQ-05, REQ-11 | Unitaria    | El largo se cuenta en puntos de código (un emoji cuenta como uno) y el recorte a N puntos de código no parte un emoji                                                                                                                                                                       | `apps/web/src/posts/codePoints.test.ts`                                         |
| TC-WEB-26 | REQ-10         | Componente  | Tras quitar una fila (200 o 404), el foco pasa al `Eliminar` de la fila siguiente, a la anterior si era la última, o al título «Lista» si no quedan filas                                                                                                                                   | `apps/web/src/components/PostList.test.tsx`                                     |
| TC-E2E-01 | REQ-01         | E2E         | Un post creado en la interfaz sigue en la lista después de recargar la página                                                                                                                                                                                                               | `e2e/tests/persistence.spec.ts`                                                 |
| TC-E2E-02 | REQ-05         | E2E         | Un nombre vacío o de 101 puntos de código muestra el mensaje junto al campo, marca el campo como inválido y no envía ningún `POST`                                                                                                                                                          | `e2e/tests/validation.spec.ts`                                                  |
| TC-E2E-03 | REQ-05         | E2E         | Un nombre de exactamente 100 puntos de código que termina en emoji se acepta de punta a punta (web, API y base de datos)                                                                                                                                                                    | `e2e/tests/validation.spec.ts`                                                  |
| TC-E2E-04 | REQ-07         | E2E         | Al cargar la página se envía un solo `GET /api/posts`, y crear, filtrar y eliminar no envían otro (build de producción)                                                                                                                                                                     | `e2e/tests/load-once.spec.ts`                                                   |
| TC-E2E-05 | REQ-07         | E2E         | Cada recarga completa envía exactamente un `GET /api/posts` nuevo                                                                                                                                                                                                                           | `e2e/tests/load-once.spec.ts`                                                   |
| TC-E2E-06 | REQ-08         | E2E         | `Crear` o Enter agrega el post al principio de la lista y limpia el formulario                                                                                                                                                                                                              | `e2e/tests/create.spec.ts`                                                      |
| TC-E2E-07 | REQ-08         | E2E         | Un doble clic en `Crear` con la respuesta retenida envía un solo `POST` y el botón queda deshabilitado mientras tanto                                                                                                                                                                       | `e2e/tests/create.spec.ts`                                                      |
| TC-E2E-08 | REQ-08         | E2E         | Un 400 simulado muestra «El servidor rechazó el post:» con el mensaje del servidor; un 500 o un error de red muestran «No se pudo crear el post»; el formulario conserva los valores                                                                                                        | `e2e/tests/create.spec.ts`                                                      |
| TC-E2E-09 | REQ-08, REQ-11 | E2E         | Con un filtro aplicado, un post nuevo aparece solo si coincide; el que no coincide se crea igual                                                                                                                                                                                            | `e2e/tests/create.spec.ts`                                                      |
| TC-E2E-10 | REQ-09         | E2E         | Con la respuesta retenida se ve «Cargando posts…»; una lista vacía muestra «Aún no hay posts»; un 500 muestra el error de carga                                                                                                                                                             | `e2e/tests/list.spec.ts`                                                        |
| TC-E2E-11 | REQ-09         | E2E         | Las regiones Filtro, Lista y Formulario aparecen en ese orden, la tabla tiene las columnas Nombre, Descripción y Acción, y los posts van del más nuevo al más antiguo                                                                                                                       | `e2e/tests/list.spec.ts`                                                        |
| TC-E2E-12 | REQ-10         | E2E         | El diálogo de confirmación es modal (la página de fondo no recibe el foco), lleva el nombre del post y enfoca `Cancelar`; `Cancelar`, Esc y un clic en el fondo lo cierran sin `DELETE` y devuelven el foco al botón de la fila                                                             | `e2e/tests/delete.spec.ts`                                                      |
| TC-E2E-13 | REQ-10         | E2E         | Confirmar envía un solo `DELETE` con el botón deshabilitado mientras está en curso, quita la fila y lleva el foco al `Eliminar` de la fila siguiente                                                                                                                                        | `e2e/tests/delete.spec.ts`                                                      |
| TC-E2E-14 | REQ-10         | E2E         | Un 500 simulado conserva la fila y muestra «No se pudo eliminar el post»; un post ya borrado por la API (404) se quita con «El post ya no existía»                                                                                                                                          | `e2e/tests/delete.spec.ts`                                                      |
| TC-E2E-15 | REQ-11         | E2E         | El filtro se aplica con `Buscar` o Enter y no al escribir; ignora mayúsculas, tildes y espacios; un término vacío muestra todo; sin coincidencias anuncia «Sin resultados para «…»»; no envía solicitudes                                                                                   | `e2e/tests/filter.spec.ts`                                                      |
| TC-E2E-16 | REQ-11         | E2E         | El campo de filtro conserva como máximo 100 puntos de código, contando un emoji como uno                                                                                                                                                                                                    | `e2e/tests/filter.spec.ts`                                                      |
| TC-E2E-17 | REQ-12         | E2E         | axe no encuentra problemas serios ni críticos con posts en la lista ni con el diálogo abierto                                                                                                                                                                                               | `e2e/tests/accessibility.spec.ts`                                               |
| TC-E2E-18 | REQ-12         | E2E         | Filtrar, crear, eliminar y confirmar solo con el teclado (Tab, Enter, Esc); tras eliminar, el foco queda en la fila siguiente                                                                                                                                                               | `e2e/tests/accessibility.spec.ts`                                               |

## Matriz de trazabilidad

| REQ    | Casos de prueba                                                                                                         |
| ------ | ----------------------------------------------------------------------------------------------------------------------- |
| REQ-01 | TC-API-01, TC-API-09, TC-API-10, TC-API-11, TC-E2E-01                                                                   |
| REQ-02 | TC-API-02, TC-API-07, TC-API-12, TC-API-13, TC-API-14                                                                   |
| REQ-03 | TC-API-03, TC-API-15, TC-API-16                                                                                         |
| REQ-04 | TC-API-04, TC-API-05, TC-API-08, TC-API-17, TC-API-18, TC-API-19                                                        |
| REQ-05 | TC-API-06, TC-API-07, TC-API-08, TC-API-20, TC-API-21, TC-WEB-09, TC-WEB-15, TC-WEB-25, TC-E2E-02, TC-E2E-03            |
| REQ-06 | TC-API-22, TC-WEB-11                                                                                                    |
| REQ-07 | TC-WEB-01, TC-WEB-02, TC-WEB-12, TC-E2E-04, TC-E2E-05                                                                   |
| REQ-08 | TC-WEB-04, TC-WEB-05, TC-WEB-10, TC-WEB-16, TC-WEB-17, TC-WEB-18, TC-WEB-19, TC-E2E-06, TC-E2E-07, TC-E2E-08, TC-E2E-09 |
| REQ-09 | TC-WEB-03, TC-WEB-13, TC-WEB-14, TC-E2E-10, TC-E2E-11                                                                   |
| REQ-10 | TC-WEB-06, TC-WEB-10, TC-WEB-20, TC-WEB-21, TC-WEB-22, TC-WEB-26, TC-E2E-12, TC-E2E-13, TC-E2E-14                       |
| REQ-11 | TC-WEB-05, TC-WEB-07, TC-WEB-08, TC-WEB-19, TC-WEB-23, TC-WEB-24, TC-WEB-25, TC-E2E-09, TC-E2E-15, TC-E2E-16            |
| REQ-12 | TC-E2E-17, TC-E2E-18                                                                                                    |

## No implementado aún

Los requisitos listados aquí quedan exentos de la verificación de trazabilidad hasta que se implementen; al final del proyecto esta lista debe estar vacía.

Ninguno: todos los requisitos tienen casos de prueba.
