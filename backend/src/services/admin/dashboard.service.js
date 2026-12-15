const { User, WorkerProfile, EmployerProfile, DesignerProfile, Job, PortfolioFile, Report, JobApplication } = require('../../models');
const { JOB_STATUS, USER_STATUS } = require('../../constants');
const { place } = require('../place.service');

const DAY = 24 * 60 * 60 * 1000;
const TREND_DAYS = 14;

function dayKey(date) {
  return date.toISOString().slice(0, 10);
}

async function getDashboard() {
  const now = new Date();
  const since = new Date(now.getTime() - (TREND_DAYS - 1) * DAY);
  since.setUTCHours(0, 0, 0, 0);

  const [usersByRole, blocked, workers, employers, designersListed, jobsByStatus, expiredLive, pendingJobs, pendingFiles, pendingVerifications, openReports, applications, signups, recentUsers, recentJobs] =
    await Promise.all([
      User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
      User.countDocuments({ status: USER_STATUS.BLOCKED }),
      WorkerProfile.countDocuments(),
      EmployerProfile.countDocuments(),
      DesignerProfile.countDocuments({ isListed: true }),
      Job.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Job.countDocuments({ status: JOB_STATUS.APPROVED, expiresAt: { $lte: now } }),
      Job.countDocuments({ status: JOB_STATUS.PENDING }),
      PortfolioFile.countDocuments({ moderation: 'pending' }),
      EmployerProfile.countDocuments({ 'verification.status': 'pending' }),
      Report.countDocuments({ status: { $in: ['open', 'investigating'] } }),
      JobApplication.countDocuments({ createdAt: { $gte: since } }),
      User.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, role: '$role' }, n: { $sum: 1 } } },
      ]),
      User.find().sort({ createdAt: -1 }).limit(6).select('mobile role status createdAt').lean(),
      Job.find({ status: { $ne: JOB_STATUS.DRAFT } })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('title companyName status city createdAt submittedAt')
        .populate('city', 'slug name')
        .lean(),
    ]);

  const users = { total: 0, worker: 0, employer: 0, blocked };
  for (const r of usersByRole) {
    users[r._id] = r.n;
    users.total += r.n;
  }

  const jobs = Object.fromEntries(Object.values(JOB_STATUS).map((s) => [s, 0]));
  for (const r of jobsByStatus) jobs[r._id] = r.n;
  jobs.approved -= expiredLive;
  jobs.expired += expiredLive;
  jobs.total = Object.values(JOB_STATUS).reduce((sum, s) => sum + jobs[s], 0);

  const trend = [];
  for (let i = 0; i < TREND_DAYS; i += 1) {
    trend.push({ day: dayKey(new Date(since.getTime() + i * DAY)), worker: 0, employer: 0 });
  }
  const byDay = new Map(trend.map((t) => [t.day, t]));
  for (const s of signups) {
    const row = byDay.get(s._id.day);
    if (row) row[s._id.role] = s.n;
  }

  return {
    users,
    profiles: { workers, employers, designersListed },
    jobs,
    queues: { pendingJobs, pendingFiles, pendingVerifications, openReports },
    applicationsLast14Days: applications,
    signupTrend: trend,
    recentUsers: recentUsers.map((u) => ({ id: String(u._id), mobile: u.mobile, role: u.role, status: u.status, createdAt: u.createdAt })),
    recentJobs: recentJobs.map((j) => ({
      id: String(j._id),
      title: j.title,
      companyName: j.companyName,
      status: j.status,
      city: place(j.city),
      createdAt: j.createdAt,
      submittedAt: j.submittedAt || null,
    })),
  };
}

module.exports = { getDashboard };
