const { z } = require('zod');
const { JOB_TYPES, PAYMENT_TYPES, JOB_STATUS, APPLICATION_STATUS, GST_REGEX, CONTACT_CHANNELS } = require('../constants');
const { objectId } = require('./common');
const { normalizeMobile } = require('../utils/mobile');

const DAY = 24 * 60 * 60 * 1000;
const MAX_DEADLINE_DAYS = 180;

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, 'must be a slug');
const slugList = (max) => z.array(slug).max(max).transform((v) => [...new Set(v)]);
const text = (max) => z.string().trim().max(max);
const optionalText = (max) => text(max).optional().nullable().transform((v) => (v ? v : null));
const money = z.coerce.number().int().min(0).max(10000000);

const mobile = (required) =>
  z
    .string()
    .trim()
    .max(20)
    .optional()
    .nullable()
    .transform((value, ctx) => {
      if (!value) {
        if (required) {
          ctx.addIssue({ code: 'custom', message: 'Enter a mobile number' });
          return z.NEVER;
        }
        return null;
      }
      const normalized = normalizeMobile(value);
      if (!normalized) {
        ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit mobile number' });
        return z.NEVER;
      }
      return normalized;
    });

const gstNumber = z
  .string()
  .trim()
  .toUpperCase()
  .max(15)
  .optional()
  .nullable()
  .transform((value, ctx) => {
    if (!value) return null;
    if (!GST_REGEX.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid 15-character GST number' });
      return z.NEVER;
    }
    return value;
  });

const employerProfileBody = z
  .object({
    companyName: text(120).min(2, 'Enter the workshop or company name'),
    ownerName: optionalText(80),
    gstNumber,
    address: optionalText(300),
    city: objectId,
    area: objectId.optional().nullable(),
    machineCount: z.coerce.number().int().min(0).max(10000).optional().nullable(),
    products: slugList(20).default([]),
    about: optionalText(1000),
  })
  .strict();

const verificationBody = z.object({ gstNumber }).strict();

const deadline = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date picker')
  .optional()
  .nullable()
  .transform((value, ctx) => {
    if (!value) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    const today = new Date(new Date().toISOString().slice(0, 10));
    if (Number.isNaN(date.getTime()) || date < today) {
      ctx.addIssue({ code: 'custom', message: 'Last date must be today or later' });
      return z.NEVER;
    }
    if (date.getTime() - today.getTime() > MAX_DEADLINE_DAYS * DAY) {
      ctx.addIssue({ code: 'custom', message: `Last date must be within ${MAX_DEADLINE_DAYS} days` });
      return z.NEVER;
    }
    return date;
  });

const jobBody = z
  .object({
    title: text(100).min(3, 'Enter a job title'),
    category: objectId,
    city: objectId,
    area: objectId.optional().nullable(),
    address: optionalText(300),
    salary: z
      .object({
        min: money.optional().nullable(),
        max: money.optional().nullable(),
        paymentType: z.enum(PAYMENT_TYPES),
        negotiable: z.boolean().default(false),
      })
      .strict()
      .refine((v) => v.min == null || v.max == null || v.max >= v.min, { message: 'Maximum must be at least the minimum', path: ['max'] })
      .refine((v) => v.negotiable || v.min != null || v.max != null, { message: 'Enter a salary or tick negotiable', path: ['min'] }),
    experience: z
      .object({
        min: z.coerce.number().int().min(0).max(60).default(0),
        max: z.coerce.number().int().min(0).max(60).optional().nullable(),
        fresherAllowed: z.boolean().default(false),
      })
      .strict()
      .refine((v) => v.max == null || v.max >= v.min, { message: 'Maximum must be at least the minimum', path: ['max'] })
      .default({ min: 0, fresherAllowed: true }),
    education: slug.optional().nullable(),
    jobType: z.enum(JOB_TYPES),
    workFromHome: z.boolean().default(false),
    vacancies: z.coerce.number().int().min(1).max(500).default(1),
    skills: slugList(20).default([]),
    products: slugList(20).default([]),
    description: text(5000).min(20, 'Write at least 20 characters about the work'),
    contactNumber: mobile(true),
    whatsappNumber: mobile(false),
    deadline,
  })
  .strict();

const EMPLOYER_JOB_FILTERS = ['active', ...Object.values(JOB_STATUS)];

const myJobsQuery = z
  .object({
    status: z.enum(EMPLOYER_JOB_FILTERS).optional(),
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const EMPLOYER_SETTABLE = [APPLICATION_STATUS.VIEWED, APPLICATION_STATUS.SHORTLISTED, APPLICATION_STATUS.REJECTED, APPLICATION_STATUS.HIRED];

const jobApplicationsQuery = z
  .object({
    status: z.enum(EMPLOYER_SETTABLE.concat(APPLICATION_STATUS.APPLIED)).optional(),
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const applicationStatusBody = z.object({ status: z.enum(EMPLOYER_SETTABLE) }).strict();

const contactQuery = z.object({ channel: z.enum(CONTACT_CHANNELS).default('call') }).strict();

const idParams = z.object({ id: objectId }).strict();

module.exports = {
  employerProfileBody,
  verificationBody,
  jobBody,
  myJobsQuery,
  jobApplicationsQuery,
  applicationStatusBody,
  contactQuery,
  idParams,
  EMPLOYER_SETTABLE,
};
