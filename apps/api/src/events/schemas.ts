import { z } from 'zod';

export const isoDateTimeSchema = z
  .iso.datetime({ offset: true })
  .transform((value) => new Date(value));

export const eventCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(
    z
      .string()
      .min(3, 'Event code must be at least 3 characters')
      .max(32, 'Event code must be at most 32 characters')
      .regex(/^[A-Z0-9-]+$/, 'Event code may contain only letters, digits and hyphens'),
  );

export const eventNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(200, 'Name must be at most 200 characters');

export const eventVenueSchema = z
  .string()
  .trim()
  .min(1, 'Venue is required')
  .max(200, 'Venue must be at most 200 characters');

export const eventCategorySchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(1, 'Category is required')
      .max(50, 'Category must be at most 50 characters')
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Category must be a slug like "conference"'),
  );

export const pricePaiseSchema = z
  .number()
  .int('Price must be a whole number of paise')
  .min(0, 'Price cannot be negative')
  .max(100_000_000, 'Price is too large');

export const seatsAvailableSchema = z
  .number()
  .int('Seats must be a whole number')
  .min(0, 'Seats cannot be negative')
  .max(1_000_000, 'Seats exceed the supported maximum');

export const createEventSchema = z.strictObject({
  code: eventCodeSchema,
  name: eventNameSchema,
  venue: eventVenueSchema,
  category: eventCategorySchema,
  startsAt: isoDateTimeSchema,
  pricePaise: pricePaiseSchema,
  seatsAvailable: seatsAvailableSchema,
});

export const updateEventSchema = z.strictObject({
  code: eventCodeSchema,
  name: eventNameSchema,
  venue: eventVenueSchema,
  category: eventCategorySchema,
  startsAt: isoDateTimeSchema,
  pricePaise: pricePaiseSchema,
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
