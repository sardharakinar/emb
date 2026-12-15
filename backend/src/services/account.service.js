const {
  User,
  WorkerProfile,
  EmployerProfile,
  DesignerProfile,
  JobApplication,
  SavedJob,
  JobAlert,
  Notification,
  PortfolioFile,
} = require('../models');
const AppError = require('../utils/app-error');
const { APPLICATION_STATUS } = require('../constants');
const tokens = require('./token.service');
const storage = require('./storage.service');
const { closeLiveJobs } = require('./admin/users.service');

async function softDeleteOne(Model, filter) {
  const doc = await Model.findOne(filter);
  if (doc) await doc.softDelete();
  return doc;
}

async function deleteAccount(userId) {
  const user = await User.findById(userId);
  if (!user) throw AppError.unauthenticated('Account not found');
  const now = new Date();

  const jobsClosed = await closeLiveJobs(user._id);
  await softDeleteOne(EmployerProfile, { user: user._id });

  const worker = await WorkerProfile.findOne({ user: user._id }).select('_id').lean();
  let applicationsWithdrawn = 0;
  if (worker) {
    const result = await JobApplication.updateMany(
      { worker: worker._id, status: { $ne: APPLICATION_STATUS.WITHDRAWN } },
      { $set: { status: APPLICATION_STATUS.WITHDRAWN }, $push: { statusHistory: { status: APPLICATION_STATUS.WITHDRAWN, by: user._id, at: now } } },
    );
    applicationsWithdrawn = result.modifiedCount || 0;
  }
  await DesignerProfile.updateOne({ user: user._id }, { $set: { isListed: false } });
  await softDeleteOne(DesignerProfile, { user: user._id });
  await softDeleteOne(WorkerProfile, { user: user._id });

  const files = await PortfolioFile.find({ owner: user._id }).select('r2Key');
  for (const file of files) {
    await file.softDelete();
    await storage.removeQuietly(file.r2Key);
  }

  await Promise.all([
    SavedJob.deleteMany({ user: user._id }),
    JobAlert.deleteMany({ user: user._id }),
    Notification.deleteMany({ user: user._id }),
  ]);

  user.set('notifyBy', { whatsapp: false, sms: false });
  await user.softDelete();
  await tokens.revokeAllForSubject('user', user._id, 'account-deleted');

  return { deleted: true, jobsClosed, applicationsWithdrawn, filesRemoved: files.length };
}

module.exports = { deleteAccount };
