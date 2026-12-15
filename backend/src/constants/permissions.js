const { ADMIN_ROLES } = require('./index');

const PERMISSIONS = [
  'dashboard.view',
  'users.view',
  'users.block',
  'users.verify',
  'jobs.view',
  'jobs.approve',
  'jobs.edit',
  'jobs.delete',
  'jobs.feature',
  'designers.view',
  'designers.verify',
  'designers.feature',
  'portfolio.moderate',
  'categories.manage',
  'locations.manage',
  'master-data.manage',
  'reports.view',
  'reports.action',
  'settings.manage',
  'translations.manage',
  'admins.manage',
  'audit.view',
];

const ROLE_PERMISSIONS = {
  [ADMIN_ROLES.SUPER_ADMIN]: PERMISSIONS,
  [ADMIN_ROLES.MODERATOR]: [
    'dashboard.view', 'users.view', 'users.block', 'users.verify', 'jobs.view', 'jobs.approve', 'jobs.edit',
    'jobs.feature', 'designers.view', 'designers.verify', 'designers.feature', 'portfolio.moderate',
    'categories.manage', 'locations.manage', 'master-data.manage', 'reports.view', 'reports.action',
  ],
  [ADMIN_ROLES.SUPPORT]: ['dashboard.view', 'users.view', 'jobs.view', 'designers.view', 'reports.view'],
};

function effectivePermissions(admin) {
  if (!admin) return [];
  if (admin.role === ADMIN_ROLES.SUPER_ADMIN) return [...PERMISSIONS];
  const set = new Set([...(ROLE_PERMISSIONS[admin.role] || []), ...(admin.permissions || [])]);
  return PERMISSIONS.filter((p) => set.has(p));
}

module.exports = { PERMISSIONS, ROLE_PERMISSIONS, effectivePermissions };
