import type { ZodType } from 'zod';

import { DomainError } from './errors.js';

export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || '(body)',
      message: issue.message,
    }));
    throw new DomainError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
  return result.data;
}
