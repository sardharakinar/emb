import type { JobDetail } from '@/types/api';
import { siteName } from '@/lib/api/config';

const EMPLOYMENT: Record<string, string> = {
  'full-time': 'FULL_TIME',
  'part-time': 'PART_TIME',
  'work-from-home': 'FULL_TIME',
  freelance: 'CONTRACTOR',
  'per-design': 'CONTRACTOR',
  contract: 'CONTRACTOR',
};

const UNIT: Record<string, string> = { monthly: 'MONTH', weekly: 'WEEK', daily: 'DAY' };

export function jobPostingLd(job: JobDetail, url: string) {
  const unit = UNIT[job.salary.paymentType];
  const hasPay = unit && (job.salary.min != null || job.salary.max != null);
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: job.description.replace(/</g, '&lt;').replace(/\n/g, '<br>'),
    datePosted: job.postedAt,
    ...(job.deadline ? { validThrough: job.deadline } : {}),
    employmentType: EMPLOYMENT[job.jobType] ?? 'OTHER',
    hiringOrganization: { '@type': 'Organization', name: job.companyName },
    identifier: { '@type': 'PropertyValue', name: siteName, value: job.id },
    url,
    directApply: false,
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        ...(job.area ? { streetAddress: job.area.name.en } : {}),
        addressLocality: job.city?.name.en,
        addressCountry: 'IN',
      },
    },
    ...(job.workFromHome
      ? { jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: { '@type': 'Country', name: 'India' } }
      : {}),
    ...(hasPay
      ? {
          baseSalary: {
            '@type': 'MonetaryAmount',
            currency: 'INR',
            value: {
              '@type': 'QuantitativeValue',
              ...(job.salary.min != null ? { minValue: job.salary.min } : {}),
              ...(job.salary.max != null ? { maxValue: job.salary.max } : {}),
              unitText: unit,
            },
          },
        }
      : {}),
    ...(job.experience.min ? { experienceRequirements: { '@type': 'OccupationalExperienceRequirements', monthsOfExperience: job.experience.min * 12 } } : {}),
  };
}
