import { http } from 'msw';
import { getUsersResolver } from '../resolvers/getUserResolver';
import { postUserResolver } from '../resolvers/postUserResolver';

export const handlers = [
  http.get('/users', getUsersResolver),
  http.post('/users', postUserResolver),
];
