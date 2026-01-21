# MSW Setup (from scratch)

This guide shows how to install and configure MSW + @msw/data from scratch in a
web application. The example uses Angular, but the mock structure and MSW are
the same for any SPA.

## 1) Dependencies

Use pnpm (or adapt for npm/yarn).

```bash
pnpm add -D msw @msw/data zod
```

## 2) Initialize the MSW Service Worker

Choose a public directory (e.g. `public` or `src/assets`).

```bash
pnpm dlx msw init public --save
```

This creates `public/mockServiceWorker.js` and writes the configuration to
`package.json` under `msw.workerDirectory`.

If you use Angular, confirm that the `public` directory is served by the build
(in `angular.json`, inside `assets`). Otherwise, you’ll see a 404 error for
`mockServiceWorker.js`.

## 3) Suggested folder structure

```
src/
  mocks/
    browser.ts
    handlers/
      index.ts
      user.ts
    resolvers/
      getUserResolver.ts
      postUserResolver.ts
    db/
      users.ts
      seeds/
        users.ts
```

## 4) Worker (browser)

Create `src/mocks/browser.ts`:

```ts
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

export const worker = setupWorker(...handlers);
```

## 5) Data layer (in-memory with @msw/data)

Create `src/mocks/db/users.ts`:

```ts
import { Collection } from "@msw/data";
import { persist } from "@msw/data/extensions/persist";
import { z } from "zod";
import { seedUsers } from "./seeds/users";

export type User = { id: string; firstName: string; lastName: string };

const userSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
});

const users = new Collection({
  schema: userSchema,
  // Persist across reloads (browser-only, ignored in Node).
  extensions: [persist()],
});

let seedPromise: Promise<void> | null = null;

async function seedIfEmpty() {
  // The persist() extension hydrates asynchronously.
  await new Promise<void>((resolve) => setTimeout(resolve, 0));

  const existing = users.findMany();
  if (existing.length > 0) return;

  await users.createMany(seedUsers.length, (index) => seedUsers[index]);
}

function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = seedIfEmpty();
  }
  return seedPromise;
}

export async function listUsers(): Promise<User[]> {
  await ensureSeeded();
  return users.findMany().map((record) => ({ ...record }));
}

export async function createUser(input: Omit<User, "id">): Promise<User> {
  await ensureSeeded();
  const record = await users.create({ id: crypto.randomUUID(), ...input });
  return { ...record };
}
```

Create the seed separately in `src/mocks/db/seeds/users.ts`:

```ts
import type { User } from "../users";

export const seedUsers: User[] = [
  { id: "usr-001", firstName: "John", lastName: "Maverick" },
  { id: "usr-002", firstName: "Ana", lastName: "Silva" },
];
```

If you don’t want persistence, remove `persist()` and the `setTimeout`.

## 6) Resolvers

`src/mocks/resolvers/getUserResolver.ts`:

```ts
import { delay, HttpResponse } from "msw";
import { listUsers } from "../db/users";

export const getUsersResolver = async () => {
  await delay(300);
  return HttpResponse.json(await listUsers());
};
```

`src/mocks/resolvers/postUserResolver.ts`:

```ts
import { delay, HttpResponse } from "msw";
import { createUser } from "../db/users";

export const postUserResolver = async ({ request }: { request: Request }) => {
  const body = (await request.json().catch(() => null)) as { firstName?: unknown; lastName?: unknown } | null;
  const firstName = typeof body?.firstName === "string" ? body.firstName.trim() : "";
  const lastName = typeof body?.lastName === "string" ? body.lastName.trim() : "";

  if (!firstName || !lastName) {
    return HttpResponse.json({ message: "firstName and lastName are required" }, { status: 400 });
  }

  await delay(300);
  const user = await createUser({ firstName, lastName });
  return HttpResponse.json(user, { status: 201 });
};
```

## 7) Handlers

`src/mocks/handlers/user.ts`:

```ts
import { http } from "msw";
import { getUsersResolver } from "../resolvers/getUserResolver";
import { postUserResolver } from "../resolvers/postUserResolver";

export const handlers = [http.get("/users", getUsersResolver), http.post("/users", postUserResolver)];
```

`src/mocks/handlers/index.ts`:

```ts
import { handlers as userHandlers } from "./user";
export const handlers = [...userHandlers];
```

## 8) Enable MSW in the app (Angular)

`src/main.ts`:

```ts
import { bootstrapApplication } from "@angular/platform-browser";
import { appConfig } from "./app/app.config";
import { AppComponent } from "./app/app.component";
import { isDevMode } from "@angular/core";

async function prepareApp() {
  if (isDevMode()) {
    const { worker } = await import("./mocks/browser");
    return worker.start({ onUnhandledRequest: "bypass" });
  }

  return Promise.resolve();
}

prepareApp().then(() => {
  bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
});
```

## 9) Use in the client (Angular)

Create a service to centralize state (standard pattern with async pipe):

```ts
// src/app/users.service.ts
import { HttpClient } from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";
import { BehaviorSubject, catchError, finalize, firstValueFrom, of, shareReplay, switchMap } from "rxjs";

export type User = { id: string; firstName: string; lastName: string };
export type NewUserPayload = { firstName: string; lastName: string };

@Injectable({ providedIn: "root" })
export class UsersService {
  private http = inject(HttpClient);
  private refresh$ = new BehaviorSubject<void>(undefined);

  loading = signal(false);
  saving = signal(false);
  error = signal<string | null>(null);

  users$ = this.refresh$.pipe(
    switchMap(() => {
      this.loading.set(true);
      this.error.set(null);
      return this.http.get<User[]>("/users").pipe(
        catchError(() => {
          this.error.set("Failed to load users");
          return of([] as User[]);
        }),
        finalize(() => this.loading.set(false)),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  refresh() {
    this.refresh$.next();
  }

  async createUser(payload: NewUserPayload): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.http.post<User>("/users", payload));
      this.refresh();
      return true;
    } catch {
      this.error.set("Failed to create user");
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
```

And use it in the component:

```ts
// src/app/app.component.ts
import { AsyncPipe } from "@angular/common";
import { Component, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { UsersService } from "./users.service";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [FormsModule, AsyncPipe],
  templateUrl: "./app.component.html",
})
export class AppComponent {
  readonly usersService = inject(UsersService);
  users$ = this.usersService.users$;

  firstName = "";
  lastName = "";

  async submit() {
    const firstName = this.firstName.trim();
    const lastName = this.lastName.trim();
    if (!firstName || !lastName) return;

    const ok = await this.usersService.createUser({ firstName, lastName });
    if (ok) {
      this.firstName = "";
      this.lastName = "";
    }
  }
}
```

Template (simple example):

```html
@let users = users$ | async; @if (usersService.loading()) {
<div>Loading...</div>
} @for (user of users ?? []; track user.id) {
<div>{{ user.firstName }} {{ user.lastName }}</div>
}
```

Done: the POST creates in the mock and the GET returns the updated list.
