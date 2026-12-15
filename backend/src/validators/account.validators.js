const { z } = require('zod');
const { REPORT_TARGETS, REPORT_REASONS, JOB_TYPES } = require('../constants');
const { objectId } = require('./common');

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, 'must be a slug');

const notificationsQuery = z
  .object({
    unread: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const markReadBody = z
  .union([
    z.object({ ids: z.array(objectId).min(1).max(100) }).strict(),
    z.object({ all: z.literal(true) }).strict(),
  ]);

const reportBody = z
  .object({
    targetType: z.enum(REPORT_TARGETS),
    targetId: objectId,
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().max(1000).optional().transform((v) => v || undefined),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.reason === 'other' && (!v.details || v.details.length < 10)) {
      ctx.addIssue({ code: 'custom', path: ['details'], message: 'Please tell us what is wrong (at least 10 characters)' });
    }
  });

const deleteAccountBody = z
  .object({ confirm: z.literal('DELETE', { error: 'Type DELETE to confirm' }) })
  .strict();

const jobAlertBody = z
  .object({
    category: slug.optional(),
    city: slug.optional(),
    area: slug.optional(),
    jobType: z.enum(JOB_TYPES).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (!v.category && !v.city) ctx.addIssue({ code: 'custom', path: ['category'], message: 'Choose a category or a city' });
    if (v.area && !v.city) ctx.addIssue({ code: 'custom', path: ['area'], message: 'Choose the city for this area' });
  });

const jobAlertPatch = z.object({ isActive: z.boolean() }).strict();

module.exports = { notificationsQuery, markReadBody, reportBody, deleteAccountBody, jobAlertBody, jobAlertPatch };
