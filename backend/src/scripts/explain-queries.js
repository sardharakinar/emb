const mongoose = require('mongoose');
const { connectDb, disconnectDb } = require('../config/db');

(async () => {
  let problems = 0;
  try {
    await connectDb(undefined, { retries: 1 });
    const db = mongoose.connection.db;
    const id = (doc) => (doc ? doc._id : new mongoose.Types.ObjectId());
    const now = new Date();
    const surat = await db.collection('locations').findOne({ slug: 'surat', type: 'city' });
    const varachha = await db.collection('locations').findOne({ slug: 'varachha' });
    const cat = await db.collection('jobCategories').findOne({});
    const anyEmp = await db.collection('employerProfiles').findOne({});
    const anyUser = await db.collection('users').findOne({ role: 'worker' });
    const anyWorker = await db.collection('workerProfiles').findOne({});
    const anyJob = await db.collection('jobs').findOne({ status: 'approved' });
    const open = { status: 'approved', expiresAt: { $gt: now }, deletedAt: null };
    const Q = [
      ['jobs: search default', 'jobs', open, { approvedAt: -1, _id: -1 }],
      ['jobs: search city', 'jobs', { ...open, city: id(surat) }, { approvedAt: -1, _id: -1 }],
      ['jobs: search city+cat', 'jobs', { ...open, city: id(surat), category: { $in: [id(cat)] } }, { approvedAt: -1, _id: -1 }],
      ['jobs: search area', 'jobs', { ...open, city: id(surat), area: id(varachha) }, { approvedAt: -1, _id: -1 }],
      ['jobs: featured', 'jobs', { ...open, isFeatured: true }, { approvedAt: -1, _id: -1 }],
      ['jobs: by employer', 'jobs', { ...open, employer: id(anyEmp) }, { approvedAt: -1, _id: -1 }],
      ['jobs: my jobs', 'jobs', { employer: id(anyEmp), deletedAt: null }, { updatedAt: -1, _id: -1 }],
      ['jobs: admin pending', 'jobs', { status: 'pending', deletedAt: null }, { submittedAt: 1, _id: 1 }],
      ['jobs: admin all', 'jobs', { deletedAt: null }, { createdAt: -1, _id: -1 }],
      ['jobs: alerts scan', 'jobs', { status: 'approved', expiresAt: { $gt: now }, alertsSentAt: null, approvedAt: { $gte: new Date(now - 3 * 864e5) }, deletedAt: null }, { approvedAt: 1 }],
      ['jobs: expiring', 'jobs', { status: 'approved', expiresAt: { $gt: now, $lte: new Date(+now + 3 * 864e5) }, expiryNoticeAt: null, deletedAt: null }, null],
      ['jobs: sitemap', 'jobs', open, { _id: 1 }],
      ['designers: search', 'designerProfiles', { isListed: true, deletedAt: null }, { isFeatured: -1, lastActiveAt: -1, _id: -1 }],
      ['designers: city', 'designerProfiles', { isListed: true, city: id(surat), deletedAt: null }, { isFeatured: -1, lastActiveAt: -1, _id: -1 }],
      ['apps: worker', 'jobApplications', { worker: id(anyWorker) }, { createdAt: -1, _id: -1 }],
      ['apps: for job', 'jobApplications', { job: id(anyJob), employer: id(anyEmp), status: { $in: ['applied', 'viewed', 'shortlisted', 'hired', 'rejected'] } }, { createdAt: -1, _id: -1 }],
      ['notifications: list', 'notifications', { user: id(anyUser) }, { createdAt: -1, _id: -1 }],
      ['notifications: unread', 'notifications', { user: id(anyUser), readAt: null }, null],
      ['alerts: match', 'jobAlerts', { isActive: true, createdAt: { $lte: now }, $and: [{ $or: [{ category: null }, { category: id(cat) }] }, { $or: [{ city: null }, { city: id(surat) }] }] }, null],
      ['users: admin list', 'users', { deletedAt: null }, { createdAt: -1, _id: -1 }],
      ['users: role', 'users', { role: 'worker', deletedAt: null }, { createdAt: -1, _id: -1 }],
      ['reports: open', 'reports', { status: 'open' }, { createdAt: -1, _id: -1 }],
      ['saved: list', 'savedJobs', { user: id(anyUser) }, { createdAt: -1 }],
      ['contacts: daily', 'contactLogs', { from: id(anyUser), createdAt: { $gte: new Date(now - 864e5) } }, null],
      ['files: pending', 'portfolioFiles', { moderation: 'pending', deletedAt: null }, { createdAt: 1, _id: 1 }],
    ];
    const stages = (p, out = []) => { if (!p) return out; out.push(p.stage + (p.indexName ? `(${p.indexName})` : '')); (p.inputStages || []).forEach((s) => stages(s, out)); stages(p.inputStage, out); return out; };
    for (const [name, coll, filter, sort] of Q) {
      let c = db.collection(coll).find(filter).limit(20);
      if (sort) c = c.sort(sort);
      const e = await c.explain('executionStats');
      const plan = e.queryPlanner.winningPlan.queryPlan || e.queryPlanner.winningPlan;
      const s = stages(plan);
      const bad = s.some((x) => x.startsWith('COLLSCAN')) || s.includes('SORT');
      if (bad) problems += 1;
      console.log(`${bad ? 'FIX ' : 'ok  '} ${name.padEnd(24)} ${s.join(' < ')}  examined=${e.executionStats.totalDocsExamined} returned=${e.executionStats.nReturned}`);
    }
    console.log(problems ? `${problems} query(ies) need an index (COLLSCAN or in-memory SORT)` : 'All queries use an index without an in-memory sort');
    process.exitCode = problems ? 1 : 0;
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
})();
