const { z } = require('zod');
const { JOB_TYPES, PAYMENT_TYPES, AVAILABILITY, DESIGN_CATEGORIES, RATE_UNITS, IMAGE_MIME_TYPES, MAX_IMAGE_BYTES, APPLICATION_STATUS } = require('../constants');
const { objectId } = require('./common');
const { normalizeMobile } = require('../utils/mobile');

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, 'must be a slug');
const slugList = (max) => z.array(slug).max(max).transform((v) => [...new Set(v)]);
const text = (max) => z.string().trim().max(max);
const optionalText = (max) => text(max).optional().nullable().transform((v) => (v ? v : null));
const money = z.coerce.number().int().min(0).max(10000000);

const whatsapp = z
  .string()
  .trim()
  .max(20)
  .optional()
  .nullable()
  .transform((value, ctx) => {
    if (!value) return null;
    const normalized = normalizeMobile(value);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit mobile number' });
      return z.NEVER;
    }
    return normalized;
  });

const workerProfileBody = z
  .object({
    fullName: text(80).min(2, 'Enter your name'),
    whatsapp,
    city: objectId,
    area: objectId.optional().nullable(),
    isFresher: z.boolean(),
    experienceYears: z.coerce.number().int().min(0).max(60).default(0),
    categories: z.array(objectId).max(5, 'Choose up to 5 categories').default([]).transform((v) => [...new Set(v)]),
    skills: slugList(30).default([]),
    software: slugList(20).default([]),
    expectedSalary: z
      .object({ min: money.optional().nullable(), max: money.optional().nullable(), paymentType: z.enum(PAYMENT_TYPES) })
      .strict()
      .refine((v) => v.min == null || v.max == null || v.max >= v.min, { message: 'Maximum must be at least the minimum', path: ['max'] })
      .optional()
      .nullable(),
    jobTypes: z.array(z.enum(JOB_TYPES)).max(JOB_TYPES.length).default([]).transform((v) => [...new Set(v)]),
    availability: z.enum(AVAILABILITY).default('available'),
    about: optionalText(1000),
  })
  .strict()
  .transform((v) => (v.isFresher ? { ...v, experienceYears: 0 } : v));

const designerListingBody = z
  .object({
    designCategories: z.array(z.enum(DESIGN_CATEGORIES)).min(1, 'Choose at least one type of design work').max(DESIGN_CATEGORIES.length).transform((v) => [...new Set(v)]),
    software: slugList(20).default([]),
    products: slugList(20).default([]),
    rate: z
      .object({ amount: money.optional().nullable(), maxAmount: money.optional().nullable(), per: z.enum(RATE_UNITS) })
      .strict()
      .refine((v) => v.amount == null || v.maxAmount == null || v.maxAmount >= v.amount, { message: 'Maximum must be at least the minimum', path: ['maxAmount'] })
      .optional()
      .nullable(),
    availability: z.enum(AVAILABILITY).default('available'),
    headline: optionalText(120),
    isListed: z.boolean().default(true),
  })
  .strict();

const presignBody = z
  .object({
    kind: z.enum(['profile-photo', 'portfolio', 'logo']),
    contentType: z.enum(IMAGE_MIME_TYPES),
    size: z.coerce.number().int().min(1).max(MAX_IMAGE_BYTES, 'Image must be 5 MB or smaller'),
  })
  .strict();

const confirmBody = z
  .object({
    uploadToken: z.string().min(10).max(2000),
    caption: optionalText(140),
    width: z.coerce.number().int().min(1).max(20000).optional(),
    height: z.coerce.number().int().min(1).max(20000).optional(),
  })
  .strict();

const applyBody = z.object({ coverNote: optionalText(500) }).strict();

const applicationsQuery = z
  .object({
    status: z.enum(Object.values(APPLICATION_STATUS)).optional(),
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const pageQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const idParams = z.object({ id: objectId }).strict();
const jobIdParams = z.object({ jobId: objectId }).strict();
const localUploadParams = z.object({ token: z.string().min(10).max(2000) }).strict();

module.exports = {
  workerProfileBody,
  designerListingBody,
  presignBody,
  confirmBody,
  applyBody,
  applicationsQuery,
  pageQuery,
  idParams,
  jobIdParams,
  localUploadParams,
};
