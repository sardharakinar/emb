const { z } = require('zod');
const {
  USER_ROLES,
  USER_STATUS,
  JOB_STATUS,
  ADMIN_ROLES,
  LOCATION_TYPES,
  MASTER_DATA_TYPES,
  FILE_KINDS,
  MODERATION_STATUS,
  REPORT_TARGETS,
  REPORT_STATUS,
  LANGUAGES,
} = require('../constants');
const { PERMISSIONS } = require('../constants/permissions');
const { objectId } = require('./common');
const { jobBody } = require('./employer.validators');

const page = z.coerce.number().int().min(1).max(500).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(20);
const q = z.string().trim().max(80).optional();
const bool = z.enum(['true', 'false']).transform((v) => v === 'true').optional();
const text = (max) => z.string().trim().max(max);
const optionalText = (max) => text(max).optional().nullable().transform((v) => (v ? v : null));
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, 'Use small letters, numbers and dashes only');
const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #142D4E');

const localizedName = z
  .object({
    en: text(120).min(1, 'English name is required'),
    hi: optionalText(120),
    gu: optionalText(120),
  })
  .strict();

const idParams = z.object({ id: objectId }).strict();

const usersQuery = z
  .object({ q, role: z.enum(Object.values(USER_ROLES)).optional(), status: z.enum(Object.values(USER_STATUS)).optional(), page, limit })
  .strict();

const userStatusBody = z.object({ status: z.enum(Object.values(USER_STATUS)), reason: optionalText(300) }).strict();

const userVerifyBody = z.object({ verified: z.boolean(), note: optionalText(500) }).strict();

const ADMIN_JOB_FILTERS = [...Object.values(JOB_STATUS)];

const jobsQuery = z
  .object({
    q,
    status: z.enum(ADMIN_JOB_FILTERS).optional(),
    city: objectId.optional(),
    category: objectId.optional(),
    employer: objectId.optional(),
    featured: bool,
    sort: z.enum(['newest', 'oldest']).default('newest'),
    page,
    limit,
  })
  .strict();

const rejectBody = z.object({ reason: text(500).min(3, 'Write a short reason for the employer') }).strict();

const featureBody = z
  .object({ featured: z.boolean(), days: z.coerce.number().int().min(1).max(90).default(7) })
  .strict();

const designersQuery = z.object({ q, listed: bool, verified: bool, featured: bool, page, limit }).strict();

const designerPatchBody = z
  .object({
    isVerified: z.boolean().optional(),
    isListed: z.boolean().optional(),
    featured: z.boolean().optional(),
    featuredDays: z.coerce.number().int().min(1).max(90).default(7),
  })
  .strict()
  .refine((v) => v.isVerified !== undefined || v.isListed !== undefined || v.featured !== undefined, 'Nothing to change');

const filesQuery = z
  .object({
    moderation: z.enum(MODERATION_STATUS).default('pending'),
    kind: z.enum(FILE_KINDS).optional(),
    page,
    limit: z.coerce.number().int().min(1).max(100).default(24),
  })
  .strict();

const fileModerationBody = z.object({ moderation: z.enum(['approved', 'removed']) }).strict();

const categoryBody = z
  .object({
    name: localizedName,
    slug,
    icon: optionalText(60),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
    isActive: z.boolean().default(true),
  })
  .strict();

const locationsQuery = z
  .object({ type: z.enum(LOCATION_TYPES).optional(), parent: objectId.optional(), q, page, limit: z.coerce.number().int().min(1).max(500).default(100) })
  .strict();

const locationBody = z
  .object({
    type: z.enum(LOCATION_TYPES),
    name: localizedName,
    slug,
    parent: objectId.optional().nullable(),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
    isActive: z.boolean().default(true),
    lat: z.number().min(-90).max(90).optional().nullable(),
    lng: z.number().min(-180).max(180).optional().nullable(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if ((v.lat == null) !== (v.lng == null)) ctx.addIssue({ code: 'custom', path: ['lng'], message: 'Enter both latitude and longitude, or neither' });
  })
  .transform(({ lat, lng, ...rest }) => {
    if (lat === undefined && lng === undefined) return rest;
    return { ...rest, point: lat == null ? null : { type: 'Point', coordinates: [lng, lat] } };
  });

const masterDataQuery = z.object({ type: z.enum(MASTER_DATA_TYPES).optional() }).strict();

const masterDataBody = z
  .object({
    type: z.enum(MASTER_DATA_TYPES),
    name: localizedName,
    slug,
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
    isActive: z.boolean().default(true),
  })
  .strict();

const reportsQuery = z
  .object({ status: z.enum(REPORT_STATUS).optional(), targetType: z.enum(REPORT_TARGETS).optional(), page, limit })
  .strict();

const reportActionBody = z
  .object({
    status: z.enum(REPORT_STATUS),
    action: optionalText(500),
    removeContent: z.boolean().default(false),
    blockUser: z.boolean().default(false),
  })
  .strict();

const settingsBody = z
  .object({
    siteName: text(80).min(2),
    logoUrl: z.string().trim().url().max(500).optional().nullable().or(z.literal('')).transform((v) => v || null),
    theme: z.object({ primary: hex, secondary: hex, accent: hex }).strict(),
    contact: z
      .object({
        phone: optionalText(20),
        email: z.string().trim().email().max(254).optional().nullable().or(z.literal('')).transform((v) => v || null),
        whatsapp: optionalText(20),
        address: optionalText(300),
      })
      .strict(),
    seo: z
      .object({
        title: optionalText(70),
        description: optionalText(170),
        ogImageUrl: z.string().trim().url().max(500).optional().nullable().or(z.literal('')).transform((v) => v || null),
      })
      .strict(),
    languages: z
      .object({ enabled: z.array(z.enum(LANGUAGES)).min(1).transform((v) => [...new Set(v)]), default: z.enum(LANGUAGES) })
      .strict()
      .refine((v) => v.enabled.includes(v.default), { message: 'The default language must be enabled', path: ['default'] }),
    jobExpiryDays: z.coerce.number().int().min(1).max(365),
    autoApproveVerifiedEmployers: z.boolean(),
  })
  .strict();

const password = z.string().min(10, 'Use at least 10 characters').max(200);

const adminCreateBody = z
  .object({
    name: text(80).min(2),
    email: z.string().trim().toLowerCase().email().max(254),
    role: z.enum(Object.values(ADMIN_ROLES)),
    permissions: z.array(z.enum(PERMISSIONS)).default([]),
    password,
  })
  .strict();

const adminUpdateBody = z
  .object({
    name: text(80).min(2).optional(),
    role: z.enum(Object.values(ADMIN_ROLES)).optional(),
    status: z.enum(Object.values(USER_STATUS)).optional(),
    permissions: z.array(z.enum(PERMISSIONS)).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change');

const adminPasswordBody = z.object({ password }).strict();

const auditQuery = z
  .object({
    actor: objectId.optional(),
    entity: z.string().trim().max(60).optional(),
    action: z.string().trim().max(80).optional(),
    entityId: objectId.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page,
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

module.exports = {
  idParams,
  usersQuery,
  userStatusBody,
  userVerifyBody,
  jobsQuery,
  jobBody,
  rejectBody,
  featureBody,
  designersQuery,
  designerPatchBody,
  filesQuery,
  fileModerationBody,
  categoryBody,
  locationsQuery,
  locationBody,
  masterDataQuery,
  masterDataBody,
  reportsQuery,
  reportActionBody,
  settingsBody,
  adminCreateBody,
  adminUpdateBody,
  adminPasswordBody,
  auditQuery,
};
