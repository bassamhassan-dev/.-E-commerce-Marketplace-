import { z } from 'zod';

import { GOVERNORATE_SLUGS } from '../../shared/geo/governorates.js';
import { APPLICATION_STATUS_VALUES, STORE_STATUS_VALUES } from './seller.states.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const phone = z
  .string()
  .trim()
  .regex(/^01[0125]\d{8}$/, 'Enter an Egyptian mobile number, like 01012345678');

// Digits, letters and separators only: an IBAN is alphanumeric, but a masked
// value coming back from a screen ("••••5678") must never be saved as one.
const accountNumber = z
  .string()
  .trim()
  .min(6)
  .max(34)
  .regex(/^[A-Za-z0-9 -]+$/, 'Enter the account number as digits or letters, no symbols');

const payoutMethod = z.object({
  type: z.enum(['wallet', 'bank']),
  accountName: z.string().trim().min(2).max(80),
  accountNumber,
});

/* The same card, saved again from the settings screen. The number there is a
   replacement, not the record: the screen shows the last four digits and says
   an empty field keeps the account on file, so the field is optional here and
   the service decides what an absent one means. */
const payoutMethodUpdate = z.object({
  type: z.enum(['wallet', 'bank']),
  accountName: z.string().trim().min(2).max(80),
  accountNumber: accountNumber.optional(),
});

/* The payout destination, changed on its own. It carries the password because
   the account a shop's money lands in is the thing a stolen session would move;
   the number stays optional for the same reason as above: an empty field keeps
   the account on file. */
export const updatePayoutSchema = z.object({
  body: z.object({
    type: z.enum(['wallet', 'bank']),
    accountName: z.string().trim().min(2).max(80),
    accountNumber: accountNumber.optional(),
    password: z.string().min(8, 'Enter your password').max(200),
  }),
});

const storeName = z.string().trim().min(3, 'Store name must be at least 3 characters').max(60);

const storeDescription = z
  .string()
  .trim()
  .min(20, 'Describe the store in at least 20 characters')
  .max(1000);

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

export const submitApplicationSchema = z.object({
  body: z.object({
    storeName,
    storeDescription,
    phone,
    payoutMethod,
    termsAccepted: z
      .boolean()
      .refine((value) => value === true, { message: 'You must accept the seller terms' }),
  }),
});

export const updateApplicationSchema = z.object({
  body: z
    .object({
      storeName: storeName.optional(),
      storeDescription: storeDescription.optional(),
      phone: phone.optional(),
      payoutMethod: payoutMethodUpdate.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' }),
});

export const updateStoreSchema = z.object({
  body: z
    .object({
      name: storeName.optional(),
      description: z.string().trim().max(1000).optional(),
      phone: phone.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' }),
});

export const updateShippingSchema = z.object({
  body: z.object({
    // A full replacement, keyed by governorate slug: what is sent is what the
    // store charges. Governorates left out cannot be checked out to.
    rates: z.record(
      z.enum(GOVERNORATE_SLUGS),
      z.coerce.number().int().min(0, 'Shipping cannot be negative').max(100_000),
    ),
    // What the buyer is told at checkout: how long the parcel takes, and the
    // courier this store ships with unless the seller picks another per order
    // (OPEN-07). Both are optional, and `defaultCompany: null` clears it.
    duration: z
      .object({
        minDays: z.coerce.number().int().min(0).max(60),
        maxDays: z.coerce.number().int().min(0).max(60),
      })
      .refine((value) => value.minDays <= value.maxDays, {
        message: 'The shortest duration cannot be longer than the longest',
      })
      .optional(),
    defaultCompany: z.string().trim().max(80).nullable().optional(),
  }),
});

export const listApplicationsSchema = z.object({
  query: z.object({ status: z.enum(APPLICATION_STATUS_VALUES).optional(), ...pagination }),
});

export const listStoresSchema = z.object({
  query: z.object({ status: z.enum(STORE_STATUS_VALUES).optional(), ...pagination }),
});

export const applicationIdSchema = z.object({ params: z.object({ id: objectId }) });

export const storeIdSchema = z.object({ params: z.object({ id: objectId }) });

export const rejectApplicationSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    reason: z.string().trim().min(10, 'Give a reason of at least 10 characters').max(500),
  }),
});

export const requestInformationSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    message: z.string().trim().min(10, 'Write at least 10 characters').max(500),
  }),
});

export const suspendStoreSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    reason: z.string().trim().min(5, 'Give a reason of at least 5 characters').max(500),
  }),
});

export const updateShippingCompaniesSchema = z.object({
  body: z.object({
    companies: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(80),
          trackingUrlPattern: z
            .string()
            .trim()
            .max(300)
            .url('The tracking URL pattern must be a full URL')
            .refine((value) => value.includes('{tracking}'), {
              message: 'The pattern needs {tracking} where the number goes',
            })
            .optional(),
        }),
      )
      .max(10, 'Ten shipping companies is the maximum'),
  }),
});
