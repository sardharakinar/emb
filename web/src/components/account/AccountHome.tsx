'use client';

import { useAuth } from '@/lib/auth/AuthProvider';
import { Overview } from './Overview';
import { EmployerOverview } from './employer/EmployerOverview';

export function AccountHome() {
  const { user } = useAuth();
  return user?.role === 'employer' ? <EmployerOverview /> : <Overview />;
}
