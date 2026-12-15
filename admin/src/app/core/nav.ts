import { Permission } from './models';

export interface NavItem {
  path: string;
  label: string;
  icon: string;
  permission: Permission;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ path: '/dashboard', label: 'Dashboard', icon: 'dashboard', permission: 'dashboard.view' }],
  },
  {
    label: 'People and jobs',
    items: [
      { path: '/users', label: 'Users', icon: 'group', permission: 'users.view' },
      { path: '/jobs', label: 'Jobs', icon: 'work', permission: 'jobs.view' },
      { path: '/designers', label: 'Designers', icon: 'palette', permission: 'designers.view' },
      { path: '/images', label: 'Image review', icon: 'photo_library', permission: 'portfolio.moderate' },
      { path: '/reports', label: 'Reports', icon: 'flag', permission: 'reports.view' },
    ],
  },
  {
    label: 'Master data',
    items: [
      { path: '/categories', label: 'Job categories', icon: 'category', permission: 'categories.manage' },
      { path: '/locations', label: 'Locations', icon: 'location_on', permission: 'locations.manage' },
      { path: '/lists', label: 'Skills and lists', icon: 'checklist', permission: 'master-data.manage' },
    ],
  },
  {
    label: 'System',
    items: [
      { path: '/settings', label: 'Website settings', icon: 'tune', permission: 'settings.manage' },
      { path: '/admins', label: 'Admins and roles', icon: 'admin_panel_settings', permission: 'admins.manage' },
      { path: '/audit-log', label: 'Audit log', icon: 'history', permission: 'audit.view' },
    ],
  },
];
