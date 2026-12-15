const { WebsiteSetting, AdminUser, AuditLog } = require('../../models');
const AppError = require('../../utils/app-error');
const CODES = require('../../constants/error-codes');
const { ADMIN_ROLES, USER_STATUS } = require('../../constants');
const { hashPassword, passwordProblems } = require('../../utils/password');
const { toPublicAdmin } = require('../admin-auth.service');
const tokens = require('../token.service');
const { record, pick } = require('./audit');

const SETTINGS_FIELDS = ['siteName', 'logoUrl', 'theme', 'contact', 'seo', 'languages', 'jobExpiryDays', 'autoApproveVerifiedEmployers'];
const ADMIN_FIELDS = ['name', 'role', 'status', 'permissions'];

function settingsDto(s) {
  return {
    siteName: s.siteName,
    logoUrl: s.logoUrl || null,
    theme: { primary: s.theme?.primary, secondary: s.theme?.secondary, accent: s.theme?.accent },
    contact: { phone: s.contact?.phone || null, email: s.contact?.email || null, whatsapp: s.contact?.whatsapp || null, address: s.contact?.address || null },
    seo: { title: s.seo?.title || null, description: s.seo?.description || null, ogImageUrl: s.seo?.ogImageUrl || null },
    languages: { enabled: s.languages?.enabled || [], default: s.languages?.default || 'en' },
    jobExpiryDays: s.jobExpiryDays,
    autoApproveVerifiedEmployers: s.autoApproveVerifiedEmployers,
    updatedAt: s.updatedAt,
  };
}

async function getSettings() {
  const settings = await WebsiteSetting.findOne({ key: 'main' }).lean();
  if (!settings) throw AppError.notFound('Settings');
  return settingsDto(settings);
}

async function updateSettings(actor, input) {
  const settings = await WebsiteSetting.findOne({ key: 'main' });
  if (!settings) throw AppError.notFound('Settings');
  const before = pick(settings, SETTINGS_FIELDS);
  settings.set({
    ...input,
    logoUrl: input.logoUrl || undefined,
    contact: { phone: input.contact.phone || undefined, email: input.contact.email || undefined, whatsapp: input.contact.whatsapp || undefined, address: input.contact.address || undefined },
    seo: { title: input.seo.title || undefined, description: input.seo.description || undefined, ogImageUrl: input.seo.ogImageUrl || undefined },
  });
  await settings.save();
  await record(actor, { action: 'settings.update', entity: 'WebsiteSetting', entityId: settings._id, before, after: pick(settings, SETTINGS_FIELDS) });
  return settingsDto(settings.toObject({ transform: false }));
}

function adminDto(admin) {
  return { ...toPublicAdmin(admin), extraPermissions: admin.permissions || [], createdAt: admin.createdAt, lockedUntil: admin.lockedUntil || null };
}

async function listAdmins() {
  const admins = await AdminUser.find().sort({ createdAt: 1 }).lean();
  return admins.map(adminDto);
}

function assertPassword(password) {
  const problems = passwordProblems(password);
  if (problems.length) throw AppError.validation(problems.map((message) => ({ source: 'body', field: 'password', message: `Password needs ${message}` })));
}

async function createAdmin(actor, { name, email, role, permissions, password }) {
  assertPassword(password);
  if (await AdminUser.exists({ email })) throw AppError.conflict('An admin with this email already exists');
  const admin = await AdminUser.create({ name, email, role, permissions: role === ADMIN_ROLES.SUPER_ADMIN ? [] : permissions, passwordHash: await hashPassword(password) });
  await record(actor, { action: 'admin.create', entity: 'AdminUser', entityId: admin._id, after: { ...pick(admin, ADMIN_FIELDS), email } });
  return adminDto(admin.toObject({ transform: false }));
}

async function activeSuperAdmins(exceptId) {
  return AdminUser.countDocuments({ role: ADMIN_ROLES.SUPER_ADMIN, status: USER_STATUS.ACTIVE, _id: { $ne: exceptId } });
}

async function updateAdmin(actor, id, input) {
  const admin = await AdminUser.findById(id);
  if (!admin) throw AppError.notFound('Admin');
  const isSelf = String(admin._id) === String(actor.id);
  if (isSelf && ((input.role && input.role !== admin.role) || input.status === USER_STATUS.BLOCKED)) {
    throw new AppError(409, CODES.NOT_ALLOWED, 'You cannot change your own role or block yourself');
  }
  const losesSuper = admin.role === ADMIN_ROLES.SUPER_ADMIN && ((input.role && input.role !== ADMIN_ROLES.SUPER_ADMIN) || input.status === USER_STATUS.BLOCKED);
  if (losesSuper && (await activeSuperAdmins(admin._id)) === 0) {
    throw new AppError(409, CODES.NOT_ALLOWED, 'There must always be at least one active super admin');
  }
  const before = pick(admin, ADMIN_FIELDS);
  if (input.name) admin.name = input.name;
  if (input.role) admin.role = input.role;
  if (input.status) admin.status = input.status;
  if (input.permissions) admin.permissions = input.permissions;
  if (admin.role === ADMIN_ROLES.SUPER_ADMIN) admin.permissions = [];
  if (input.status === USER_STATUS.ACTIVE) {
    admin.failedLoginCount = 0;
    admin.lockedUntil = undefined;
  }
  await admin.save();
  if (admin.status === USER_STATUS.BLOCKED) await tokens.revokeAllForSubject('admin', admin._id, 'blocked');
  await record(actor, { action: 'admin.update', entity: 'AdminUser', entityId: admin._id, before, after: pick(admin, ADMIN_FIELDS) });
  return adminDto(admin.toObject({ transform: false }));
}

async function resetAdminPassword(actor, id, { password }) {
  const admin = await AdminUser.findById(id);
  if (!admin) throw AppError.notFound('Admin');
  if (String(admin._id) === String(actor.id)) throw new AppError(409, CODES.NOT_ALLOWED, 'Use “Change password” for your own account');
  assertPassword(password);
  admin.passwordHash = await hashPassword(password);
  admin.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  admin.failedLoginCount = 0;
  admin.lockedUntil = undefined;
  await admin.save();
  await tokens.revokeAllForSubject('admin', admin._id, 'password-change');
  await record(actor, { action: 'admin.password-reset', entity: 'AdminUser', entityId: admin._id });
  return adminDto(admin.toObject({ transform: false }));
}

async function listAuditLogs({ actor, entity, action, entityId, from, to, page, limit }) {
  const filter = {};
  if (actor) filter.actor = actor;
  if (entity) filter.entity = entity;
  if (action) filter.action = action;
  if (entityId) filter.entityId = entityId;
  if (from || to) filter.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  const [docs, total, actions] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('actor', 'name email').lean(),
    AuditLog.countDocuments(filter),
    AuditLog.distinct('action'),
  ]);
  return {
    items: docs.map((l) => ({
      id: String(l._id),
      action: l.action,
      entity: l.entity,
      entityId: l.entityId ? String(l.entityId) : null,
      actor: l.actor && l.actor._id ? { id: String(l.actor._id), name: l.actor.name, email: l.actor.email } : null,
      before: l.before ?? null,
      after: l.after ?? null,
      ip: l.ip || null,
      createdAt: l.createdAt,
    })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), actions: actions.sort() },
  };
}

module.exports = { getSettings, updateSettings, listAdmins, createAdmin, updateAdmin, resetAdminPassword, listAuditLogs };
