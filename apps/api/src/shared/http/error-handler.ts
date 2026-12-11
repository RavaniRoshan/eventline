import type { ErrorRequestHandler, RequestHandler } from 'express';

import { DomainError } from '../errors.js';

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new DomainError(404, 'NOT_FOUND', 'Resource not found'));
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (response.headersSent) return;

  const requestId =
    typeof response.locals.requestId === 'string' ? response.locals.requestId : undefined;

  if (error instanceof DomainError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
      requestId,
    });
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    response.status(400).json({
      error: { code: 'MALFORMED_JSON', message: 'Request body is not valid JSON' },
      requestId,
    });
    return;
  }

  if (
    error &&
    typeof error === 'object' &&
    'type' in error &&
    (error as { type?: string }).type === 'entity.too.large'
  ) {
    response.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' },
      requestId,
    });
    return;
  }

  console.error('Unhandled request error', {
    requestId,
    name: error instanceof Error ? error.name : 'UnknownError',
    message: error instanceof Error ? error.message : String(error),
  });

  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' },
    requestId,
  });
};
