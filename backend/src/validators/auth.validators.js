const { z } = require('zod');
const { USER_ROLES, LANGUAGES, ADMIN_ROLES } = require('../constants');
const { normalizeMobile } = require('../utils/mobile');
const { passwordProblems } = require('../utils/password');

const mobile = z
  .string({ error: (iss) => (iss.input === undefined ? 'mobile is required' : undefined) })
  .max(20)
  .transform((value, ctx) => {
    const normalized = normalizeMobile(value);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit mobile number' });
      return z.NEVER;
    }
    return normalized;
  });

const otp = z.string({ error: (iss) => (iss.input === undefined ? 'otp is required' : undefined) }).trim().regex(/^\d{6}$/, 'OTP must be 6 digits');

const newPassword = z
  .string()
  .max(200)
  .superRefine((value, ctx) => {
    const problems = passwordProblems(value);
    if (problems.length) ctx.addIssue({ code: 'custom', message: `Password needs ${problems.join(', ')}` });
  });

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(254);

const requestOtpBody = z.object({ mobile }).strict();

const verifyOtpBody = z
  .object({
    mobile,
    otp,
    role: z.enum(Object.values(USER_ROLES)).optional(),
    preferredLanguage: z.enum(LANGUAGES).optional(),
  })
  .strict();

const updateMeBody = z
  .object({
    preferredLanguage: z.enum(LANGUAGES),
    notifyBy: z
      .object({ whatsapp: z.boolean(), sms: z.boolean() })
      .partial()
      .strict()
      .refine((v) => Object.keys(v).length > 0, 'Choose whatsapp or sms'),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const adminLoginBody = z.object({ email, password: z.string().min(1, 'password is required').max(200) }).strict();

const changePasswordBody = z
  .object({ currentPassword: z.string().min(1).max(200), newPassword })
  .strict();

const createAdminInput = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password: newPassword,
  role: z.enum(Object.values(ADMIN_ROLES)),
});

module.exports = { mobile, requestOtpBody, verifyOtpBody, updateMeBody, adminLoginBody, changePasswordBody, createAdminInput };
