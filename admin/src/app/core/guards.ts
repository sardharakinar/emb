import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from './auth';
import { Permission } from './models';
import { NAV } from './nav';

export const signedInGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  if (await auth.start()) return true;
  return router.createUrlTree(['/login'], { queryParams: state.url && state.url !== '/' ? { next: state.url } : {} });
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  return (await auth.start()) ? router.createUrlTree(['/']) : true;
};

export const permissionGuard: CanActivateFn = (route) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const needed = (route.data['permission'] ?? []) as Permission[];
  return auth.can(...needed) ? true : router.createUrlTree(['/no-access']);
};

export const homeGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  const first = NAV.flatMap((g) => g.items).find((item) => auth.can(item.permission));
  return router.createUrlTree([first ? first.path : '/no-access']);
};
