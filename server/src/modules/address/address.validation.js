import { z } from 'zod';

import { GOVERNORATE_SLUGS } from '../../shared/geo/governorates.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

/**
 * Egyptian mobile numbers only: 010/011/012/015 followed by eight digits, in
 * local form or with the +20 country code. It is stored in one local form so
 * two spellings of the same number are the same number.
 */
export const phone = z
  .string()
  .trim()
  // Spaces and dashes are how people write a number, not part of it.
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine((value) => /^(?:\+20|0020|0)?1[0125]\d{8}$/.test(value), {
    message: 'Enter an Egyptian mobile number, like 01012345678',
  })
  .transform((digits) => {
    if (digits.startsWith('+20')) return `0${digits.slice(3)}`;
    if (digits.startsWith('0020')) return `0${digits.slice(4)}`;
    if (digits.startsWith('20') && digits.length === 12) return `0${digits.slice(2)}`;
    if (/^1\d{9}$/.test(digits)) return `0${digits}`;

    return digits;
  });

const fields = {
  label: z.string().trim().min(1).max(30),
  recipientName: z.string().trim().min(2).max(80),
  phone,
  governorate: z.enum(GOVERNORATE_SLUGS, { message: 'Choose a governorate from the list' }),
  city: z.string().trim().min(2).max(80),
  street: z.string().trim().min(3).max(200),
  building: z.string().trim().max(40),
  floor: z.string().trim().max(20),
  apartment: z.string().trim().max(20),
  notes: z.string().trim().max(300),
};

export const createAddressSchema = z.object({
  body: z.object({
    label: fields.label.optional(),
    recipientName: fields.recipientName,
    phone: fields.phone,
    governorate: fields.governorate,
    city: fields.city,
    street: fields.street,
    building: fields.building.optional(),
    floor: fields.floor.optional(),
    apartment: fields.apartment.optional(),
    notes: fields.notes.optional(),
    isDefault: z.boolean().optional(),
  }),
});

export const updateAddressSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      label: fields.label.optional(),
      recipientName: fields.recipientName.optional(),
      phone: fields.phone.optional(),
      governorate: fields.governorate.optional(),
      city: fields.city.optional(),
      street: fields.street.optional(),
      building: fields.building.optional(),
      floor: fields.floor.optional(),
      apartment: fields.apartment.optional(),
      notes: fields.notes.optional(),
      isDefault: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' }),
});

export const addressIdSchema = z.object({ params: z.object({ id: objectId }) });

/** The same shape, inline, for a checkout against an address the customer did not save. */
export const inlineAddress = z.object({
  recipientName: fields.recipientName,
  phone: fields.phone,
  governorate: fields.governorate,
  city: fields.city,
  street: fields.street,
  building: fields.building.optional(),
  floor: fields.floor.optional(),
  apartment: fields.apartment.optional(),
  notes: fields.notes.optional(),
});
