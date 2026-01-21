import { Collection } from '@msw/data';
import { persist } from '@msw/data/extensions/persist';
import { z } from 'zod';
import { seedUsers } from './seeds/users';

export type User = { id: string; firstName: string; lastName: string };

const userSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
});

const users = new Collection({
  schema: userSchema,
  // Persist entre reloads (browser-only, ignorado em Node).
  extensions: [persist()],
});

let seedPromise: Promise<void> | null = null;

async function seedIfEmpty() {
  // The `persist()` extension hydrates records asynchronously.
  // Yield once to let hydration happen before deciding to seed.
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

export async function createUser(input: Omit<User, 'id'>): Promise<User> {
  await ensureSeeded();
  const record = await users.create({ id: crypto.randomUUID(), ...input });
  return { ...record };
}
