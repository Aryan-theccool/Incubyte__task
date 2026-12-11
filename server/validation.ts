import { z } from 'zod';

export const categories = ['concert', 'conference', 'sports', 'theatre'] as const;
const text = (max: number) => z.string().trim().min(1).max(max);
const price = z
  .number()
  .finite()
  .min(0)
  .max(10_000_000)
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.00001,
    'Use no more than two decimal places',
  );
const dateTime = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value).toISOString());
export const registrationSchema = z.object({
  name: text(80),
  email: z
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(10, 'Password must have at least 10 characters').max(72),
});
export const loginSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(72),
});
const eventDetails = z.object({
  code: text(32)
    .regex(/^[a-zA-Z0-9-]+$/, 'Use letters, numbers and hyphens for the event code')
    .transform((value) => value.toUpperCase()),
  name: text(120),
  venue: text(200),
  category: z.enum(categories),
  dateTime,
  ticketPrice: price,
});
export const eventSchema = eventDetails
  .extend({ seatsAvailable: z.number().int().min(0).max(1_000_000) })
  .strict();
export const updateEventSchema = eventDetails
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one event detail');
export const bookingSchema = z.object({ tickets: z.number().int().min(1).max(1_000_000) }).strict();
export const seatsSchema = z.object({ seats: z.number().int().min(1).max(1_000_000) }).strict();
const filterDate = z
  .string()
  .refine(
    (value) => /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value) && Number.isFinite(Date.parse(value)),
    'Use an ISO date',
  )
  .transform((value) => new Date(value).toISOString());
const filterPrice = z.coerce.number().finite().min(0).max(10_000_000);
export const searchSchema = z
  .object({
    name: z.string().max(120).optional(),
    venue: z.string().max(200).optional(),
    q: z.string().max(200).optional(),
    category: z.enum(categories).optional(),
    startDate: filterDate.optional(),
    endDate: filterDate.optional(),
    minPrice: filterPrice.optional(),
    maxPrice: filterPrice.optional(),
  })
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    'Minimum price cannot exceed maximum price',
  )
  .refine(
    (value) => !value.startDate || !value.endDate || value.startDate <= value.endDate,
    'Start date cannot be after end date',
  );
export type EventInput = z.infer<typeof eventSchema>;
export type EventUpdate = z.infer<typeof updateEventSchema>;
export type EventSearch = z.infer<typeof searchSchema>;
