import type { LocalizedName } from '@/lib/i18n/format';

export type Place = { id: string; slug: string; name: LocalizedName };

export type Category = Place & { icon?: string; jobCount?: number };

export type Location = Place & { type: 'country' | 'state' | 'city' | 'area'; parent: string | null };

export type MasterItem = { id: string; slug: string; name: LocalizedName; type: string };

export type Salary = {
  min?: number;
  max?: number;
  paymentType: 'monthly' | 'weekly' | 'daily' | 'per-piece' | 'per-design' | 'contract';
  negotiable?: boolean;
};

export type Experience = { min?: number; max?: number; fresherAllowed?: boolean };

export type JobCard = {
  id: string;
  slug: string;
  title: string;
  companyName: string;
  verifiedEmployer: boolean;
  category: Place | null;
  city: Place | null;
  area: Place | null;
  salary: Salary;
  experience: Experience;
  jobType: string;
  workFromHome: boolean;
  vacancies: number;
  isFeatured: boolean;
  isOpen: boolean;
  postedAt: string;
  deadline: string | null;
};

export type JobDetail = JobCard & {
  address: string | null;
  education: string | null;
  skills: string[];
  products: string[];
  description: string;
  hasWhatsapp: boolean;
  status: string;
  employer: {
    id: string;
    companyName: string;
    verified: boolean;
    city: Place | null;
    area: Place | null;
    machineCount: number | null;
    products: string[];
    about: string | null;
    openJobs: number;
  } | null;
  similar: { basis: 'area' | 'city'; items: JobCard[] };
};

export type Rate = { amount?: number; maxAmount?: number; per: 'design' | 'piece' | 'day' | 'month' };

export type DesignerCard = {
  id: string;
  name: string | null;
  photoUrl: string | null;
  headline: string | null;
  designCategories: string[];
  software: string[];
  city: Place | null;
  area: Place | null;
  experienceYears: number;
  rate: Rate | null;
  availability: string;
  isVerified: boolean;
  isFeatured: boolean;
  lastActiveAt: string;
};

export type DesignerDetail = DesignerCard & {
  about: string | null;
  skills: string[];
  products: string[];
  memberSince: string;
  portfolio: { id: string; url: string; caption: string | null; width: number | null; height: number | null }[];
};

export type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  filters?: { city: Place | null; area: Place | null; categories?: Place[] };
  nearby?: { radiusKm: number; available: boolean; areas: Place[] };
  unread?: number;
};

export type PublicSettings = {
  siteName?: string;
  contact?: { email?: string; phone?: string; whatsapp?: string; address?: string };
};

export type SessionUser = {
  id: string;
  mobile: string;
  role: 'worker' | 'employer';
  status: string;
  preferredLanguage: string;
  notifyBy?: { whatsapp: boolean; sms: boolean };
};

export type NotifyChannels = { whatsapp: boolean; sms: boolean };

export type MeResponse = {
  user: SessionUser;
  profiles: { worker: boolean; employer: boolean; designer: boolean };
  notifyChannels: NotifyChannels;
};

export type AppNotification = {
  id: string;
  type: string;
  messageKey: string;
  params: Record<string, unknown>;
  link: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
};

export type JobAlert = {
  id: string;
  category: Place | null;
  city: Place | null;
  area: Place | null;
  jobType: string | null;
  isActive: boolean;
  lastNotifiedAt: string | null;
  createdAt: string;
};

export type ReportTarget = 'job' | 'user' | 'designer';

export type StoredFile = {
  id: string;
  url: string;
  caption: string | null;
  width: number | null;
  height: number | null;
  moderation: 'pending' | 'approved' | 'removed';
  createdAt: string;
};

export type DesignerListing = {
  id: string;
  designCategories: string[];
  software: string[];
  products: string[];
  rate: Rate | null;
  availability: string;
  headline: string | null;
  isListed: boolean;
  isVerified: boolean;
  isFeatured: boolean;
  lastActiveAt: string;
};

export type WorkerProfile = {
  id: string;
  fullName: string;
  whatsapp: string | null;
  city: Place | null;
  area: Place | null;
  isFresher: boolean;
  experienceYears: number;
  categories: Place[];
  skills: string[];
  software: string[];
  expectedSalary: Salary | null;
  jobTypes: string[];
  availability: string;
  about: string | null;
  photo: StoredFile | null;
  portfolio: StoredFile[];
  portfolioLimit: number;
  isVerified: boolean;
  completeness: { percent: number; missing: string[] };
  designer: DesignerListing | null;
  updatedAt: string;
};

export type ApplicationStatus = 'applied' | 'viewed' | 'shortlisted' | 'hired' | 'rejected' | 'withdrawn';

export type Application = {
  id: string;
  status: ApplicationStatus;
  coverNote: string | null;
  appliedAt: string;
  updatedAt: string;
  history: { status: ApplicationStatus; at: string }[];
  canWithdraw: boolean;
  job: JobCard | null;
};

export type SavedItem = { jobId: string; savedAt: string; job: JobCard | null };

export type JobState = {
  hasProfile: boolean;
  saved: boolean;
  application: { id: string; status: ApplicationStatus; appliedAt: string } | null;
};

export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';

export type EmployerProfile = {
  id: string;
  companyName: string;
  ownerName: string | null;
  gstNumber: string | null;
  address: string | null;
  city: Place | null;
  area: Place | null;
  machineCount: number | null;
  products: string[];
  about: string | null;
  logo: StoredFile | null;
  verification: { status: VerificationStatus; note: string | null; reviewedAt: string | null };
  isVerified: boolean;
  completeness: { percent: number; missing: string[] };
  updatedAt: string;
};

export type MyJobStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'expired' | 'closed';

export type MyJob = {
  id: string;
  slug: string;
  title: string;
  status: MyJobStatus;
  category: Place | null;
  city: Place | null;
  area: Place | null;
  salary: Salary;
  jobType: string;
  vacancies: number;
  counts: { views: number; applications: number; contacts: number; newApplications: number };
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  closedAt: string | null;
  deadline: string | null;
  isFeatured: boolean;
  canEdit: boolean;
  canSubmit: boolean;
  canClose: boolean;
  canRenew: boolean;
};

export type MyJobDetail = MyJob & {
  categoryId: string | null;
  cityId: string | null;
  areaId: string | null;
  address: string | null;
  experience: Experience;
  education: string | null;
  workFromHome: boolean;
  skills: string[];
  products: string[];
  description: string;
  contactNumber: string;
  whatsappNumber: string | null;
};

export type MyJobsMeta = ListMeta & { counts: Record<MyJobStatus | 'active' | 'all', number> };

export type EmployerApplicationStatus = Exclude<ApplicationStatus, 'withdrawn'>;

export type Candidate = {
  id: string;
  fullName: string;
  photo: StoredFile | null;
  city: Place | null;
  area: Place | null;
  isFresher: boolean;
  experienceYears: number;
  categories: Place[];
  skills: string[];
  software: string[];
  expectedSalary: Salary | null;
  jobTypes: string[];
  availability: string;
  about: string | null;
  isVerified: boolean;
  hasWhatsapp: boolean;
};

export type EmployerApplication = {
  id: string;
  status: EmployerApplicationStatus;
  coverNote: string | null;
  appliedAt: string;
  updatedAt: string;
  history: { status: ApplicationStatus; at: string }[];
  candidate: Candidate | null;
};

export type CandidatesMeta = ListMeta & {
  counts: Record<EmployerApplicationStatus | 'all', number>;
  job: { id: string; title: string; slug: string; status: MyJobStatus };
};

export type SitemapLanding = { city: string; category: string | null; jobs: number; lastmod: string };

export type SitemapSummary = {
  pageSize: number;
  jobs: { total: number; pages: number; lastmod: string | null };
  designers: { total: number; pages: number; lastmod: string | null };
  landings: SitemapLanding[];
};
