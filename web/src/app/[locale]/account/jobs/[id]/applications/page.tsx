import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AccountShell } from '@/components/account/AccountShell';
import { JobApplications } from '@/components/account/employer/JobApplications';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function JobApplicationsPage() {
  return (
    <div className="page">
      <AccountShell section="jobs" role="employer">
        <Suspense>
          <JobApplications />
        </Suspense>
      </AccountShell>
    </div>
  );
}
