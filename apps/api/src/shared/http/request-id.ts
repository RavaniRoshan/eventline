import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

export const requestId: RequestHandler = (request, response, next) => {
  const incoming = request.header('x-request-id');
  const id = incoming && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
  response.locals.requestId = id;
  response.setHeader('x-request-id', id);
  next();
};
