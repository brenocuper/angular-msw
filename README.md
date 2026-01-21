# MSW + Angular Playground

Playground to learn and experiment with **MSW (Mock Service Worker)** in an
**Angular (standalone)** app, including a “data layer” with **`@msw/data`** and
examples of mock architecture (handlers/resolvers/db).

## What’s included

- MSW enabled only in **dev mode** (`src/main.ts`) intercepting app requests.
- Mocked endpoints:
  - `GET /users`
  - `POST /users` (validates `firstName`/`lastName`)
- In-memory mock DB with `@msw/data` + `persist()` (persistence across reloads via `localStorage`, browser-only).
- Angular consumption example using **Service + `users$` + `async` pipe**:
  - `src/app/users.service.ts`
  - `src/app/app.component.ts`
  - `src/app/app.component.html`

## Run the project

```bash
pnpm install
pnpm start
```

If `pnpm` blocks build scripts (e.g. `esbuild`), run:

```bash
pnpm approve-builds
```

Then open `http://localhost:4200`.

## Where to look

- Mocks: `src/mocks`
  - Worker: `src/mocks/browser.ts`
  - Handlers: `src/mocks/handlers`
  - Resolvers: `src/mocks/resolvers`
  - DB/Seeds: `src/mocks/db`
- MSW Service Worker: `public/mockServiceWorker.js`

## Playground documentation

- From-scratch setup: `docs/msw-setup.md`
- How to create/organize mocks: `docs/msw-usage.md`
