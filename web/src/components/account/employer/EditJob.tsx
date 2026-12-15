'use client';

import { useParams } from 'next/navigation';
import type { ComponentProps } from 'react';
import { JobEditor } from './JobEditor';

export function EditJob(props: Omit<ComponentProps<typeof JobEditor>, 'jobId'>) {
  const { id } = useParams<{ id: string }>();
  return <JobEditor key={id} jobId={id} {...props} />;
}
