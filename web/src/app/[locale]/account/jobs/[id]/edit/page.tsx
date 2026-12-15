import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AccountShell } from '@/components/account/AccountShell';
import { EditJob } from '@/components/account/employer/EditJob';
import { getCategories, getCities, getMasterData } from '@/lib/api/server';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function EditJobPage() {
  const [categories, cities, skills, products, education] = await Promise.all([
    getCategories(),
    getCities(),
    getMasterData('skill'),
    getMasterData('product'),
    getMasterData('education'),
  ]);
  return (
    <div className="page">
      <AccountShell section="jobs" role="employer">
        <Suspense>
          <EditJob categories={categories} cities={cities} skills={skills} products={products} education={education} />
        </Suspense>
      </AccountShell>
    </div>
  );
}
