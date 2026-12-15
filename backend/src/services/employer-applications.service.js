const { Job, JobApplication, User } = require('../models');
const { notify } = require('./notify');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { APPLICATION_STATUS } = require('../constants');
const { place } = require('./place.service');
const { fileDto } = require('./worker.service');
const { requireEmployerProfile } = require('./employer.service');
const { logContact } = require('./jobs.service');

const NOTIFY_STATUSES = [APPLICATION_STATUS.SHORTLISTED, APPLICATION_STATUS.REJECTED, APPLICATION_STATUS.HIRED];
const VISIBLE = { $ne: APPLICATION_STATUS.WITHDRAWN };

function candidateDto(worker) {
  if (!worker) return null;
  const photo = worker.photo && worker.photo.moderation === 'approved' ? fileDto(worker.photo) : null;
  return {
    id: String(worker._id),
    fullName: worker.fullName,
    photo,
    city: place(worker.city),
    area: place(worker.area),
    isFresher: worker.isFresher,
    experienceYears: worker.experienceYears,
    categories: (worker.categories || []).filter(Boolean).map(place),
    skills: worker.skills || [],
    software: worker.software || [],
    expectedSalary: worker.expectedSalary && worker.expectedSalary.paymentType ? worker.expectedSalary : null,
    jobTypes: worker.jobTypes || [],
    availability: worker.availability,
    about: worker.about || null,
    isVerified: Boolean(worker.isVerified),
    hasWhatsapp: Boolean(worker.whatsapp),
  };
}

function applicationDto(app) {
  return {
    id: String(app._id),
    status: app.status,
    coverNote: app.coverNote || null,
    appliedAt: app.createdAt,
    updatedAt: app.updatedAt,
    history: (app.statusHistory || []).map((h) => ({ status: h.status, at: h.at })),
    candidate: candidateDto(app.worker),
  };
}

function populateCandidate(query) {
  return query.populate({
    path: 'worker',
    select: 'fullName photo city area isFresher experienceYears categories skills software expectedSalary jobTypes availability about isVerified whatsapp',
    populate: [
      { path: 'photo', select: 'url caption width height moderation createdAt' },
      { path: 'city', select: 'slug name' },
      { path: 'area', select: 'slug name' },
      { path: 'categories', select: 'slug name' },
    ],
  });
}

async function listForJob(userId, jobId, { status, page, limit }) {
  const employer = await requireEmployerProfile(userId);
  const job = await Job.findOne({ _id: jobId, employer: employer._id }).select('title slug status').lean();
  if (!job) throw AppError.notFound('Job');

  const base = { job: job._id, employer: employer._id, status: VISIBLE };
  const filter = status ? { ...base, status } : base;
  const [docs, total, grouped] = await Promise.all([
    populateCandidate(JobApplication.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)).lean(),
    JobApplication.countDocuments(filter),
    JobApplication.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const counts = { all: 0 };
  for (const s of Object.values(APPLICATION_STATUS)) if (s !== APPLICATION_STATUS.WITHDRAWN) counts[s] = 0;
  for (const g of grouped) {
    counts[g._id] = g.n;
    counts.all += g.n;
  }

  return {
    items: docs.map(applicationDto),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), counts, job: { id: String(job._id), title: job.title, slug: job.slug, status: job.status } },
  };
}

async function loadOwnApplication(employerId, applicationId) {
  const application = await JobApplication.findOne({ _id: applicationId, employer: employerId });
  if (!application) throw AppError.notFound('Application');
  if (application.status === APPLICATION_STATUS.WITHDRAWN) {
    throw new AppError(409, CODES.NOT_ALLOWED, 'The worker has withdrawn this application');
  }
  return application;
}

async function setStatus(userId, applicationId, { status }) {
  const employer = await requireEmployerProfile(userId);
  const application = await loadOwnApplication(employer._id, applicationId);
  if (application.status !== status) {
    application.status = status;
    application.statusHistory.push({ status, by: userId });
    await application.save();

    if (NOTIFY_STATUSES.includes(status)) {
      const [job, populatedApp] = await Promise.all([
        Job.findById(application.job).select('title').setOptions({ withDeleted: true }).lean(),
        JobApplication.findById(application._id).populate('worker', 'user').lean(),
      ]);
      const workerUser = populatedApp && populatedApp.worker && populatedApp.worker.user;
      if (workerUser) {
        await notify({
          user: workerUser,
          type: 'application.status',
          messageKey: 'notifications.applicationStatus',
          params: { jobTitle: job ? job.title : '', companyName: employer.companyName, status },
          link: '/account/applications',
        });
      }
    }
  }
  const fresh = await populateCandidate(JobApplication.findById(application._id)).lean();
  return applicationDto(fresh);
}

async function contactCandidate(userId, applicationId, { channel }) {
  const employer = await requireEmployerProfile(userId);
  const application = await loadOwnApplication(employer._id, applicationId);
  const populatedApp = await JobApplication.findById(application._id).populate('worker', 'user whatsapp').lean();
  const worker = populatedApp && populatedApp.worker;
  if (!worker) throw AppError.notFound('Candidate');
  const user = await User.findById(worker.user).select('mobile').lean();
  if (!user) throw AppError.notFound('Candidate');

  await logContact({ from: userId, toUser: user._id, channel });

  if (application.status === APPLICATION_STATUS.APPLIED) {
    application.status = APPLICATION_STATUS.VIEWED;
    application.statusHistory.push({ status: APPLICATION_STATUS.VIEWED, by: userId });
    await application.save();
  }
  return { phone: user.mobile, whatsapp: worker.whatsapp || user.mobile, status: application.status };
}

module.exports = { listForJob, setStatus, contactCandidate };
