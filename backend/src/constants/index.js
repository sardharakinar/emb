const LANGUAGES = ['en', 'hi', 'gu'];

const USER_ROLES = { WORKER: 'worker', EMPLOYER: 'employer' };
const USER_STATUS = { ACTIVE: 'active', BLOCKED: 'blocked' };
const ADMIN_ROLES = { SUPER_ADMIN: 'super-admin', MODERATOR: 'moderator', SUPPORT: 'support' };

const JOB_STATUS = {
  DRAFT: 'draft',
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
  CLOSED: 'closed',
};

const JOB_TYPES = ['full-time', 'part-time', 'work-from-home', 'freelance', 'per-design', 'contract'];
const PAYMENT_TYPES = ['monthly', 'weekly', 'daily', 'per-piece', 'per-design', 'contract'];
const RATE_UNITS = ['design', 'piece', 'day', 'month'];

const APPLICATION_STATUS = {
  APPLIED: 'applied',
  VIEWED: 'viewed',
  SHORTLISTED: 'shortlisted',
  HIRED: 'hired',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
};

const AVAILABILITY = ['available', 'open-to-freelance', 'not-available'];
const DESIGN_CATEGORIES = ['punching', 'digitizing', 'sketching', 'hand-work-design', 'print-design'];

const LOCATION_TYPES = ['country', 'state', 'city', 'area'];
const MASTER_DATA_TYPES = ['skill', 'software', 'product', 'education'];

const FILE_KINDS = ['profile-photo', 'portfolio', 'logo', 'document'];
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MODERATION_STATUS = ['pending', 'approved', 'removed'];

const VERIFICATION_STATUS = ['none', 'pending', 'verified', 'rejected'];

const REPORT_TARGETS = ['job', 'user', 'designer'];
const REPORT_REASONS = ['asked-for-money', 'fake-job', 'wrong-information', 'abusive', 'spam', 'stolen-photos', 'other'];
const REPORT_STATUS = ['open', 'investigating', 'actioned', 'dismissed'];

const OTP_PURPOSES = ['login', 'change-mobile'];
const CONTACT_CHANNELS = ['call', 'whatsapp'];

const NOTIFY_CHANNELS = ['whatsapp', 'sms'];
const JOB_ALERT_LIMIT = 5;
const JOB_ALERT_DAILY_CAP = 10;
const NEARBY_MAX_KM = 25;

const MOBILE_REGEX = /^\+[1-9]\d{7,14}$/;
const GST_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

module.exports = {
  LANGUAGES,
  USER_ROLES,
  USER_STATUS,
  ADMIN_ROLES,
  JOB_STATUS,
  JOB_TYPES,
  PAYMENT_TYPES,
  RATE_UNITS,
  APPLICATION_STATUS,
  AVAILABILITY,
  DESIGN_CATEGORIES,
  LOCATION_TYPES,
  MASTER_DATA_TYPES,
  FILE_KINDS,
  IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  MODERATION_STATUS,
  VERIFICATION_STATUS,
  REPORT_TARGETS,
  REPORT_REASONS,
  REPORT_STATUS,
  OTP_PURPOSES,
  CONTACT_CHANNELS,
  NOTIFY_CHANNELS,
  JOB_ALERT_LIMIT,
  JOB_ALERT_DAILY_CAP,
  NEARBY_MAX_KM,
  MOBILE_REGEX,
  GST_REGEX,
};
