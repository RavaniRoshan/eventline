import { z } from 'zod';

export const bookTicketsSchema = z.strictObject({
  tickets: z
    .number()
    .int('Tickets must be a whole number')
    .min(1, 'Book at least one ticket')
    .max(1_000_000, 'Tickets exceed the supported maximum'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

export const bookingIdParamSchema = z.strictObject({
  id: z.uuid('Booking id must be a valid UUID'),
});
