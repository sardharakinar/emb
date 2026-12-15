export type Lang = 'en' | 'hi' | 'gu';

export interface LocalizedName {
  en: string;
  hi?: string | null;
  gu?: string | null;
}

export interface Place {
  id: string;
  slug: string;
  name: LocalizedName;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paged<T, M extends PageMeta = PageMeta> {
  items: T[];
  meta: M;
}

export interface Admin {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: Permission[];
  status: 'active' | 'blocked';
  lastLoginAt: string | null;
}

export interface ManagedAdmin extends Admin {
  extraPermissions: Permission[];
  createdAt: string;
  lockedUntil: string | null;
}

export type AdminRole = 'super-admin' | 'moderator' | 'support';

export const ADMIN_ROLES: AdminRole[] = ['super-admin', 'moderator', 'support'];

export const PERMISSIONS = [
  'dashboard.view',
  'users.view',
  'users.block',
  'users.verify',
  'jobs.view',
  'jobs.approve',
  'jobs.edit',
  'jobs.delete',
  'jobs.feature',
  'designers.view',
  'designers.verify',
  'designers.feature',
  'portfolio.moderate',
  'categories.manage',
  'locations.manage',
  'master-data.manage',
  'reports.view',
  'reports.action',
  'settings.manage',
  'translations.manage',
  'admins.manage',
  'audit.view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export interface Session {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  admin: Admin;
}

export interface FileInfo {
  id: string;
  url: string;
  caption: string | null;
  width: number | null;
  height: number | null;
  moderation: 'pending' | 'approved' | 'removed';
  createdAt: string;
}

export interface Dashboard {
  users: { total: number; worker: number; employer: number; blocked: number };
  profiles: { workers: number; employers: number; designersListed: number };
  jobs: Record<JobStatus, number> & { total: number };
  queues: { pendingJobs: number; pendingFiles: number; pendingVerifications: number; openReports: number };
  applicationsLast14Days: number;
  signupTrend: { day: string; worker: number; employer: number }[];
  recentUsers: { id: string; mobile: string; role: UserRole; status: UserStatus; createdAt: string }[];
  recentJobs: { id: string; title: string; companyName: string; status: JobStatus; city: Place | null; createdAt: string; submittedAt: string | null }[];
}

export type UserRole = 'worker' | 'employer';
export type UserStatus = 'active' | 'blocked';

export interface UserRow {
  id: string;
  mobile: string;
  role: UserRole;
  status: UserStatus;
  name: string | null;
  hasProfile: boolean;
  verified: boolean;
  verification: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface UserDetail extends UserRow {
  counts: { applications?: number; contactsMade: number; reportsAgainst: number; jobs?: Record<JobStatus, number> };
  worker?: {
    id: string;
    fullName: string;
    whatsapp: string | null;
    city: Place | null;
    area: Place | null;
    isFresher: boolean;
    experienceYears: number;
    categories: Place[];
    skills: string[];
    about: string | null;
    photo: FileInfo | null;
    portfolioCount: number;
    isVerified: boolean;
  } | null;
  designer?: { id: string; isListed: boolean; isVerified: boolean; isFeatured: boolean; headline: string | null } | null;
  employer?: {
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
    logo: FileInfo | null;
    verification: { status: string; note: string | null; reviewedAt: string | null };
  } | null;
}

export type JobStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'expired' | 'closed';
export const JOB_STATUSES: JobStatus[] = ['pending', 'approved', 'rejected', 'expired', 'closed', 'draft'];
export const JOB_TYPES = ['full-time', 'part-time', 'work-from-home', 'freelance', 'per-design', 'contract'] as const;
export const PAYMENT_TYPES = ['monthly', 'weekly', 'daily', 'per-piece', 'per-design', 'contract'] as const;

export interface JobRow {
  id: string;
  slug: string;
  title: string;
  companyName: string;
  status: JobStatus;
  category: Place | null;
  city: Place | null;
  area: Place | null;
  salary: { min?: number | null; max?: number | null; paymentType: string; negotiable: boolean };
  jobType: string;
  employer: { id: string; companyName: string; verified: boolean; userId: string | null; mobile: string | null; userStatus: string | null } | null;
  counts: { views: number; applications: number; contacts: number };
  isFeatured: boolean;
  featuredUntil: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  closedAt: string | null;
}

export interface JobDetail extends JobRow {
  categoryId: string | null;
  cityId: string | null;
  areaId: string | null;
  address: string | null;
  experience: { min: number; max?: number | null; fresherAllowed: boolean };
  education: string | null;
  workFromHome: boolean;
  vacancies: number;
  skills: string[];
  products: string[];
  description: string;
  contactNumber: string;
  whatsappNumber: string | null;
  deadline: string | null;
  applications: number;
}

export interface DesignerRow {
  id: string;
  userId: string;
  mobile: string | null;
  userStatus: string | null;
  name: string | null;
  headline: string | null;
  city: Place | null;
  area: Place | null;
  experienceYears: number;
  designCategories: string[];
  software: string[];
  availability: string;
  portfolioCount: number;
  pendingFiles: number;
  isListed: boolean;
  isVerified: boolean;
  isFeatured: boolean;
  featuredUntil: string | null;
  lastActiveAt: string;
  createdAt: string;
}

export interface ModerationFile extends FileInfo {
  kind: 'profile-photo' | 'portfolio' | 'logo' | 'document';
  sizeBytes: number;
  owner: { userId: string; mobile: string; role: UserRole; status: UserStatus; name: string | null } | null;
}

export interface Category {
  id: string;
  slug: string;
  name: LocalizedName;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  jobCount: number;
  updatedAt: string;
}

export type LocationType = 'country' | 'state' | 'city' | 'area';
export const LOCATION_TYPES: LocationType[] = ['country', 'state', 'city', 'area'];

export interface LocationItem {
  id: string;
  type: LocationType;
  slug: string;
  name: LocalizedName;
  parent: string | null;
  sortOrder: number;
  isActive: boolean;
  children: number;
  lat: number | null;
  lng: number | null;
  updatedAt: string;
}

export type MasterDataType = 'skill' | 'software' | 'product' | 'education';
export const MASTER_DATA_TYPES: MasterDataType[] = ['skill', 'software', 'product', 'education'];

export interface MasterItem {
  id: string;
  type: MasterDataType;
  slug: string;
  name: LocalizedName;
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
}

export type ReportStatus = 'open' | 'investigating' | 'actioned' | 'dismissed';
export const REPORT_STATUSES: ReportStatus[] = ['open', 'investigating', 'actioned', 'dismissed'];
export type ReportTarget = 'job' | 'user' | 'designer';

export interface Report {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  target: { label: string | null; slug?: string; status?: string; exists: boolean; ownerUserId: string | null };
  reason: string;
  details: string | null;
  status: ReportStatus;
  action: string | null;
  reporter: { id: string; mobile: string; role: UserRole } | null;
  handledBy: { id: string; name: string } | null;
  resolvedAt: string | null;
  createdAt: string;
  otherReportsOnTarget?: number;
}

export interface Settings {
  siteName: string;
  logoUrl: string | null;
  theme: { primary: string; secondary: string; accent: string };
  contact: { phone: string | null; email: string | null; whatsapp: string | null; address: string | null };
  seo: { title: string | null; description: string | null; ogImageUrl: string | null };
  languages: { enabled: Lang[]; default: Lang };
  jobExpiryDays: number;
  autoApproveVerifiedEmployers: boolean;
  updatedAt?: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  actor: { id: string; name: string; email: string } | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: string;
}

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  'super-admin': PERMISSIONS,
  moderator: [
    'dashboard.view', 'users.view', 'users.block', 'users.verify', 'jobs.view', 'jobs.approve', 'jobs.edit',
    'jobs.feature', 'designers.view', 'designers.verify', 'designers.feature', 'portfolio.moderate',
    'categories.manage', 'locations.manage', 'master-data.manage', 'reports.view', 'reports.action',
  ],
  support: ['dashboard.view', 'users.view', 'jobs.view', 'designers.view', 'reports.view'],
};
