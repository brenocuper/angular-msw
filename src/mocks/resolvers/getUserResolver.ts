import { delay, HttpResponse } from 'msw';
import { listUsers } from '../db/users';

export const getUsersResolver = async () => {
  await delay(300);
  return HttpResponse.json(await listUsers());
};
