import { Routes } from '@angular/router';
import { guestGuard, homeGuard, permissionGuard, signedInGuard } from './core/guards';
import { Permission } from './core/models';

const need = (...permission: Permission[]) => ({ canActivate: [permissionGuard], data: { permission } });

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], title: 'Sign in', loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage) },
  {
    path: '',
    canActivate: [signedInGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
      { path: 'dashboard', title: 'Dashboard', ...need('dashboard.view'), loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardPage) },
      { path: 'users', title: 'Users', ...need('users.view'), loadComponent: () => import('./pages/users/users').then((m) => m.UsersPage) },
      { path: 'users/:id', title: 'User', ...need('users.view'), loadComponent: () => import('./pages/users/user-detail').then((m) => m.UserDetailPage) },
      { path: 'jobs', title: 'Jobs', ...need('jobs.view'), loadComponent: () => import('./pages/jobs/jobs').then((m) => m.JobsPage) },
      { path: 'jobs/:id', title: 'Job', ...need('jobs.view'), loadComponent: () => import('./pages/jobs/job-detail').then((m) => m.JobDetailPage) },
      { path: 'designers', title: 'Designers', ...need('designers.view'), loadComponent: () => import('./pages/designers/designers').then((m) => m.DesignersPage) },
      { path: 'images', title: 'Image review', ...need('portfolio.moderate'), loadComponent: () => import('./pages/images/images').then((m) => m.ImagesPage) },
      { path: 'reports', title: 'Reports', ...need('reports.view'), loadComponent: () => import('./pages/reports/reports').then((m) => m.ReportsPage) },
      { path: 'reports/:id', title: 'Report', ...need('reports.view'), loadComponent: () => import('./pages/reports/report-detail').then((m) => m.ReportDetailPage) },
      { path: 'categories', title: 'Job categories', ...need('categories.manage'), loadComponent: () => import('./pages/catalog/categories').then((m) => m.CategoriesPage) },
      { path: 'locations', title: 'Locations', ...need('locations.manage'), loadComponent: () => import('./pages/catalog/locations').then((m) => m.LocationsPage) },
      { path: 'lists', title: 'Skills and lists', ...need('master-data.manage'), loadComponent: () => import('./pages/catalog/master-data').then((m) => m.MasterDataPage) },
      { path: 'settings', title: 'Website settings', ...need('settings.manage'), loadComponent: () => import('./pages/settings/settings').then((m) => m.SettingsPage) },
      { path: 'admins', title: 'Admins and roles', ...need('admins.manage'), loadComponent: () => import('./pages/admins/admins').then((m) => m.AdminsPage) },
      { path: 'audit-log', title: 'Audit log', ...need('audit.view'), loadComponent: () => import('./pages/audit/audit').then((m) => m.AuditPage) },
      { path: 'account', title: 'My account', loadComponent: () => import('./pages/account/account').then((m) => m.AccountPage) },
      { path: 'no-access', title: 'No access', loadComponent: () => import('./pages/misc/no-access').then((m) => m.NoAccessPage) },
      { path: '**', title: 'Not found', loadComponent: () => import('./pages/misc/not-found').then((m) => m.NotFoundPage) },
    ],
  },
];
