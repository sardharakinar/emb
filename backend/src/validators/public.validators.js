const { z } = require('zod');
const { JOB_TYPES, DESIGN_CATEGORIES, AVAILABILITY, RATE_UNITS, CONTACT_CHANNELS, NEARBY_MAX_KM } = require('../constants');
const { objectId } = require('./common');

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, 'must be a slug');

const csv = (item) =>
  z
    .string()
    .max(400)
    .transform((value) => [...new Set(value.split(',').map((v) => v.trim().toLowerCase()).filter(Boolean))])
    .pipe(z.array(item).min(1).max(10));

const flag = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const page = z.coerce.number().int().min(1).max(50).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(20);
const search = z.string().trim().max(80).optional();

const jobSearchQuery = z
  .object({
    q: search,
    category: csv(slug).optional(),
    city: slug.optional(),
    area: slug.optional(),
    radiusKm: z.coerce.number().int().min(1).max(NEARBY_MAX_KM).optional(),
    jobType: csv(z.enum(JOB_TYPES)).optional(),
    experience: z.enum(['fresher', 'experienced']).optional(),
    minSalary: z.coerce.number().int().min(0).max(1000000).optional(),
    product: slug.optional(),
    employer: objectId.optional(),
    verified: flag.optional(),
    workFromHome: flag.optional(),
    featured: flag.optional(),
    sort: z.enum(['newest', 'salary']).default('newest'),
    page,
    limit,
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.radiusKm && !v.area) ctx.addIssue({ code: 'custom', path: ['radiusKm'], message: 'Choose an area to search nearby' });
  });

const designerSearchQuery = z
  .object({
    q: search,
    category: csv(z.enum(DESIGN_CATEGORIES)).optional(),
    city: slug.optional(),
    area: slug.optional(),
    software: csv(slug).optional(),
    availability: z.enum(AVAILABILITY).optional(),
    minExperience: z.coerce.number().int().min(0).max(60).optional(),
    ratePer: z.enum(RATE_UNITS).optional(),
    featured: flag.optional(),
    sort: z.enum(['active', 'experience']).default('active'),
    page,
    limit,
  })
  .strict();

const slugParams = z.object({ slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,120}$/) }).strict();
const idParams = z.object({ id: objectId }).strict();
const contactQuery = z.object({ channel: z.enum(CONTACT_CHANNELS).default('call') }).strict();

const sitemapPageQuery = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1) }).strict();

module.exports = { sitemapPageQuery, jobSearchQuery, designerSearchQuery, slugParams, idParams, contactQuery };
