const { z } = require('zod');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().min(1).default('embroidery_jobs'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:4200'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_WINDOW_MIN: z.coerce.number().int().positive().default(15),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL_MIN: z.coerce.number().int().min(1).max(60).default(15),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  ADMIN_REFRESH_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  OTP_SECRET: z.string().min(32, 'OTP_SECRET must be at least 32 characters'),
  OTP_TTL_MIN: z.coerce.number().int().min(1).max(15).default(5),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  OTP_RESEND_SEC: z.coerce.number().int().min(10).max(600).default(60),
  OTP_MAX_PER_HOUR: z.coerce.number().int().min(1).max(20).default(5),
  OTP_MAX_PER_IP_HOUR: z.coerce.number().int().min(1).max(500).default(30),

  SMS_PROVIDER: z.enum(['console', 'msg91']).default('console'),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_TEMPLATE_ID: z.string().optional(),

  WHATSAPP_PROVIDER: z.enum(['off', 'console', 'meta']).default('off'),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_TEMPLATE: z.string().min(1).default('job_update'),
  WHATSAPP_API_VERSION: z.string().regex(/^v\d+\.\d+$/).default('v21.0'),
  NOTIFY_SMS_PROVIDER: z.enum(['off', 'console', 'msg91']).default('off'),
  MSG91_NOTIFY_TEMPLATE_ID: z.string().optional(),

  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  CRON_SECRET: z.string().min(32, 'CRON_SECRET must be at least 32 characters').optional(),
  SCHEDULER: z.enum(['on', 'off']).default('on'),
  INTERNAL_API_KEY: z.string().min(32, 'INTERNAL_API_KEY must be at least 32 characters').optional(),
  PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  PUBLIC_WEB_URL: z.string().url().default('http://localhost:3000'),
  STORAGE_DRIVER: z.enum(['local', 'r2']).default('local'),
  LOCAL_UPLOAD_DIR: z.string().min(1).default('uploads'),
  UPLOAD_SECRET: z.string().min(32, 'UPLOAD_SECRET must be at least 32 characters').optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.string().url().optional(),
}).superRefine((v, ctx) => {
  if (v.NODE_ENV === 'production' && v.SMS_PROVIDER === 'console') {
    ctx.addIssue({ code: 'custom', path: ['SMS_PROVIDER'], message: 'console SMS is not allowed in production; use msg91' });
  }
  if (v.SMS_PROVIDER === 'msg91' && (!v.MSG91_AUTH_KEY || !v.MSG91_TEMPLATE_ID)) {
    ctx.addIssue({ code: 'custom', path: ['MSG91_AUTH_KEY'], message: 'MSG91_AUTH_KEY and MSG91_TEMPLATE_ID are required when SMS_PROVIDER=msg91' });
  }
  if (v.NODE_ENV === 'production' && (v.WHATSAPP_PROVIDER === 'console' || v.NOTIFY_SMS_PROVIDER === 'console')) {
    ctx.addIssue({ code: 'custom', path: ['WHATSAPP_PROVIDER'], message: 'console notifications are not allowed in production; use off, meta or msg91' });
  }
  if (v.WHATSAPP_PROVIDER === 'meta' && (!v.WHATSAPP_TOKEN || !v.WHATSAPP_PHONE_NUMBER_ID)) {
    ctx.addIssue({ code: 'custom', path: ['WHATSAPP_TOKEN'], message: 'WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are required when WHATSAPP_PROVIDER=meta' });
  }
  if (v.NOTIFY_SMS_PROVIDER === 'msg91' && (!v.MSG91_AUTH_KEY || !v.MSG91_NOTIFY_TEMPLATE_ID)) {
    ctx.addIssue({ code: 'custom', path: ['MSG91_NOTIFY_TEMPLATE_ID'], message: 'MSG91_AUTH_KEY and MSG91_NOTIFY_TEMPLATE_ID are required when NOTIFY_SMS_PROVIDER=msg91' });
  }
  if (v.COOKIE_SAMESITE === 'none' && v.NODE_ENV !== 'production') {
    ctx.addIssue({ code: 'custom', path: ['COOKIE_SAMESITE'], message: 'SameSite=None needs HTTPS; use lax locally' });
  }
  if (v.NODE_ENV === 'production') {
    for (const key of ['PUBLIC_API_URL', 'PUBLIC_WEB_URL']) {
      if (!v[key].startsWith('https://')) ctx.addIssue({ code: 'custom', path: [key], message: `${key} must be the public https address in production` });
    }
    const origins = v.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
    if (!origins.length || origins.some((o) => !o.startsWith('https://'))) {
      ctx.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'CORS_ORIGINS must list the https website and admin addresses in production' });
    }
  }
  if (v.NODE_ENV === 'production' && v.STORAGE_DRIVER === 'local') {
    ctx.addIssue({ code: 'custom', path: ['STORAGE_DRIVER'], message: 'local storage is not allowed in production; use r2' });
  }
  if (v.STORAGE_DRIVER === 'r2') {
    for (const key of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'R2_PUBLIC_URL']) {
      if (!v[key]) ctx.addIssue({ code: 'custom', path: [key], message: `${key} is required when STORAGE_DRIVER=r2` });
    }
  }
  if (v.CRON_SECRET && [v.JWT_SECRET, v.OTP_SECRET, v.INTERNAL_API_KEY].includes(v.CRON_SECRET)) {
    ctx.addIssue({ code: 'custom', path: ['CRON_SECRET'], message: 'CRON_SECRET must be its own value' });
  }
  if (v.JWT_SECRET === v.OTP_SECRET) {
    ctx.addIssue({ code: 'custom', path: ['OTP_SECRET'], message: 'OTP_SECRET must differ from JWT_SECRET' });
  }
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Invalid environment variables:\n${problems}`);
  process.exit(1);
}

const env = parsed.data;

module.exports = Object.freeze({
  ...env,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  corsOrigins: env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
  uploadSecret: env.UPLOAD_SECRET || `${env.JWT_SECRET}:uploads`,
});
