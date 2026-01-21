import { delay, HttpResponse } from 'msw';
import { createUser } from '../db/users';

export const postUserResolver = async ({ request }: { request: Request }) => {
  const body = (await request.json().catch(() => null)) as {
    firstName?: unknown;
    lastName?: unknown;
  } | null;
  const firstName =
    typeof body?.firstName === 'string' ? body.firstName.trim() : '';
  const lastName =
    typeof body?.lastName === 'string' ? body.lastName.trim() : '';

  if (!firstName || !lastName) {
    return HttpResponse.json(
      { message: 'firstName and lastName are required' },
      { status: 400 },
    );
  }

  await delay(300);
  const user = await createUser({ firstName, lastName });
  return HttpResponse.json(user, { status: 201 });
};
