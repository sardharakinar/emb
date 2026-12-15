import { ImageResponse } from 'next/og';
import { siteName } from '@/lib/api/config';
import { getJob } from '@/lib/api/server';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { placeText, salaryText } from '@/lib/format';
import { OgCard, latinOnly, ogSize } from '@/components/seo/OgCard';

export const size = ogSize;
export const contentType = 'image/png';
export const alt = siteName;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dict = getDictionary('en');
  const job = await getJob(slug);
  if (!job) return new ImageResponse(<OgCard site={siteName} title={dict.meta.jobsTitle} />, size);
  const category = job.category?.name.en ?? dict.meta.jobsTitle;
  const title = latinOnly(job.title) ? job.title : category;
  const salary = salaryText(job.salary, dict, 'en').replace('₹', 'Rs. ');
  const company = latinOnly(job.companyName) ? job.companyName : '';
  return new ImageResponse(
    <OgCard
      site={siteName}
      eyebrow={category === title ? undefined : category}
      title={title}
      lines={[[company, placeText(job.area, job.city, 'en')].filter(Boolean).join(' · '), salary]}
      footer={job.verifiedEmployer ? dict.common.verified : undefined}
    />,
    size,
  );
}
