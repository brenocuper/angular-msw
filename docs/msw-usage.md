# MSW Usage and Mock Architecture

This guide explains how to keep mocks simple and consistent.

## Simple principles

- The handler should be thin: it only wires route -> resolver.
- The resolver validates input, applies delay, calls the DB, and returns `HttpResponse`.
- The DB concentrates state and simple data rules (seed, create, list).
- Use relative paths (`/users`) to avoid CORS/environment issues.
- Avoid over-abstracting: copy the existing pattern and adjust.

## Folder layout

```
src/mocks/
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

## How to create a new resource (step by step)

Example: create `posts`.

1. Resource DB

`src/mocks/db/posts.ts`:

```ts
import { Collection } from '@msw/data';
import { persist } from '@msw/data/extensions/persist';
import { z } from 'zod';
import { seedPosts } from './seeds/posts';

export type Post = { id: string; title: string };

const postSchema = z.object({ id: z.string(), title: z.string() });

const posts = new Collection({
  schema: postSchema,
  extensions: [persist()],
});

let seedPromise: Promise<void> | null = null;

async function seedIfEmpty() {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  if (posts.findMany().length > 0) return;
  await posts.createMany(seedPosts.length, (index) => seedPosts[index]);
}

function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = seedIfEmpty();
  }
  return seedPromise;
}

export async function listPosts(): Promise<Post[]> {
  await ensureSeeded();
  return posts.findMany().map((record) => ({ ...record }));
}

export async function createPost(input: Omit<Post, 'id'>): Promise<Post> {
  await ensureSeeded();
  const record = await posts.create({ id: crypto.randomUUID(), ...input });
  return { ...record };
}
```

`src/mocks/db/seeds/posts.ts`:

```ts
import type { Post } from '../posts';

export const seedPosts: Post[] = [{ id: 'post-001', title: 'Hello' }];
```

2. Resolvers

`src/mocks/resolvers/getPostResolver.ts`:

```ts
import { delay, HttpResponse } from 'msw';
import { listPosts } from '../db/posts';

export const getPostsResolver = async () => {
  await delay(300);
  return HttpResponse.json(await listPosts());
};
```

`src/mocks/resolvers/postPostResolver.ts`:

```ts
import { delay, HttpResponse } from 'msw';
import { createPost } from '../db/posts';

export const postPostResolver = async ({ request }: { request: Request }) => {
  const body = (await request.json().catch(() => null)) as { title?: unknown } | null;
  const title = typeof body?.title === 'string' ? body.title.trim() : '';

  if (!title) {
    return HttpResponse.json({ message: 'title is required' }, { status: 400 });
  }

  await delay(300);
  const post = await createPost({ title });
  return HttpResponse.json(post, { status: 201 });
};
```

3. Handlers

`src/mocks/handlers/post.ts`:

```ts
import { http } from 'msw';
import { getPostsResolver } from '../resolvers/getPostResolver';
import { postPostResolver } from '../resolvers/postPostResolver';

export const handlers = [
  http.get('/posts', getPostsResolver),
  http.post('/posts', postPostResolver),
];
```

4. Register in the index

`src/mocks/handlers/index.ts`:

```ts
import { handlers as userHandlers } from './user';
import { handlers as postHandlers } from './post';

export const handlers = [...userHandlers, ...postHandlers];
```

## Team best practices

- Consistent names: `getUsersResolver`, `postUserResolver`, `handlers/user.ts`.
- Keep validation simple and clear (required fields).
- Fixed delay (e.g. 300ms) makes tests predictable.
- Use `persist()` only when you need data to survive reloads.
- When using `persist()`, seed after a "yield" (setTimeout 0).
- Avoid heavy business logic in the mock.

## Common errors (and how to avoid them)

- 404 for `mockServiceWorker.js`: wrong directory or not served by the build.
- `Unhandled request`: set `onUnhandledRequest` to `bypass` or `warn`.
- Invalid JSON: use `request.json().catch(() => null)` in the resolver.

## Quick checklist (mock PR)

- Handler registered in `handlers/index.ts`.
- Small, testable resolver.
- DB with minimal seed and clear `create/list`.
- Relative routes (`/users`, `/posts`).
