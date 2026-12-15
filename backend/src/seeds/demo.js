const {
  User, WorkerProfile, EmployerProfile, DesignerProfile, Job, JobCategory, Location, ContactLog, Session, OtpVerification,
} = require('../models');
const { refreshCategoryJobCounts } = require('../services/jobs.service');

const DEMO_PREFIX = '+917000000';
const DAY = 24 * 60 * 60 * 1000;

const employers = [
  { n: 1, companyName: 'Shree Laxmi Embroidery', ownerName: 'Ramesh Patel', area: 'varachha', machines: 6, products: ['saree', 'lehenga'], verified: true, about: 'Six multi-head machines making saree and lehenga work since 2009.' },
  { n: 2, companyName: 'Om Sai Textiles', ownerName: 'Suresh Desai', area: 'udhna', machines: 4, products: ['saree', 'dupatta'], verified: true, about: 'Saree and dupatta embroidery for Surat textile markets.' },
  { n: 3, companyName: 'Vardhman Embroidery Unit', ownerName: 'Mahesh Jain', area: 'sachin', machines: 12, products: ['lehenga', 'bridal-wear'], verified: true, about: 'Bridal and lehenga work on 12 machines in Sachin GIDC.' },
  { n: 4, companyName: 'Krishna Textile Works', ownerName: 'Kishor Savani', area: 'katargam', machines: 5, products: ['suit-dress', 'kurti'], verified: false, about: 'Dress material and kurti embroidery, day and night shifts.' },
  { n: 5, companyName: 'Riddhi Creations', ownerName: 'Bhavna Shah', area: 'katargam', machines: 3, products: ['blouse', 'saree'], verified: true, about: 'Designer blouse and saree work with hand finishing.' },
  { n: 6, companyName: 'Gokul Fab', ownerName: 'Jayesh Gajera', area: 'varachha', machines: 8, products: ['saree', 'lehenga', 'dupatta'], verified: true, about: 'Computer embroidery and aari hand-work under one roof.' },
  { n: 7, companyName: 'Maruti Thread Art', ownerName: 'Paresh Dholakiya', area: 'amroli', machines: 2, products: ['blouse'], verified: false, about: 'Small unit for blouse and patch work.' },
  { n: 8, companyName: 'Navrang Zari House', ownerName: 'Imran Shaikh', city: 'ahmedabad', machines: 0, products: ['bridal-wear', 'lehenga'], verified: true, about: 'Zardosi and hand embroidery karigars for bridal orders.' },
];

const monthly = (min, max) => ({ min, max, paymentType: 'monthly' });

const jobs = [
  { e: 1, cat: 'computer-embroidery-operator', title: 'Computer Embroidery Operator', salary: monthly(14000, 18000), exp: { min: 2 }, vacancies: 3, featured: true, skills: ['multi-head-machine', 'thread-setting', 'frame-loading', 'quality-check'], products: ['saree', 'lehenga'], days: 0 },
  { e: 2, cat: 'embroidery-machine-operator', title: 'Embroidery Machine Operator', salary: monthly(12000, 15000), exp: { min: 1 }, vacancies: 2, days: 0, products: ['saree'] },
  { e: 3, cat: 'embroidery-machine-operator', title: 'Multi-head Machine Operator', salary: monthly(16000, 20000), exp: { min: 3 }, vacancies: 4, featured: true, days: 1, skills: ['multi-head-machine'], products: ['lehenga', 'bridal-wear'] },
  { e: 4, cat: 'embroidery-machine-operator', title: 'Machine Operator (Night shift)', salary: monthly(15000, 17000), exp: { min: 1 }, vacancies: 2, days: 1, products: ['suit-dress'] },
  { e: 5, cat: 'computer-embroidery-operator', title: 'Computer Embroidery Operator', salary: { paymentType: 'monthly', negotiable: true }, exp: { min: 0, fresherAllowed: true }, vacancies: 1, days: 2, products: ['blouse'] },
  { e: 7, cat: 'embroidery-machine-operator', title: 'Embroidery Machine Operator', salary: monthly(11000, 13000), exp: { min: 0, fresherAllowed: true }, vacancies: 2, jobType: 'part-time', days: 3, products: ['blouse'] },
  { e: 6, cat: 'embroidery-machine-operator', title: 'Machine Operator + Trainer', salary: monthly(18000, 22000), exp: { min: 4 }, vacancies: 1, days: 4, products: ['saree', 'lehenga'] },
  { e: 7, cat: 'computer-embroidery-operator', title: 'Computer Embroidery Operator', salary: monthly(13000, 16000), exp: { min: 1 }, vacancies: 3, jobType: 'contract', days: 5 },
  { e: 6, cat: 'aari-work', title: 'Aari Work Karigar', salary: { min: 450, max: 600, paymentType: 'daily' }, exp: { min: 2 }, vacancies: 5, days: 1, products: ['lehenga', 'saree'] },
  { e: 8, cat: 'zardosi-work', title: 'Zardosi Karigar for Bridal Orders', salary: { min: 18000, max: 25000, paymentType: 'monthly' }, exp: { min: 3 }, vacancies: 4, featured: true, days: 2, products: ['bridal-wear'] },
  { e: 8, cat: 'hand-embroidery-worker', title: 'Hand Embroidery Worker (Work from home)', salary: { paymentType: 'per-piece', negotiable: true }, exp: { min: 0, fresherAllowed: true }, vacancies: 10, jobType: 'work-from-home', wfh: true, days: 3 },
  { e: 5, cat: 'sequence-work', title: 'Sequence Work Karigar', salary: { min: 350, max: 500, paymentType: 'daily' }, exp: { min: 1 }, vacancies: 3, days: 6, products: ['blouse'] },
  { e: 1, cat: 'punching-designer', title: 'Punching Designer (Wilcom)', salary: monthly(22000, 30000), exp: { min: 3 }, vacancies: 1, days: 2, skills: ['wilcom-e4-2'], products: ['saree'] },
  { e: 3, cat: 'embroidery-designer', title: 'Embroidery Designer for Bridal Lehenga', salary: monthly(25000, 35000), exp: { min: 4 }, vacancies: 1, days: 7, skills: ['wilcom-e4-2', 'coreldraw'], products: ['bridal-wear'] },
  { e: 2, cat: 'embroidery-digitizer', title: 'Embroidery Digitizer (Freelance)', salary: { min: 300, max: 800, paymentType: 'per-design' }, exp: { min: 2 }, vacancies: 2, jobType: 'freelance', wfh: true, days: 4 },
  { e: 6, cat: 'sketcher', title: 'Design Sketcher', salary: monthly(15000, 20000), exp: { min: 1 }, vacancies: 1, days: 8 },
  { e: 3, cat: 'embroidery-supervisor', title: 'Production Floor Supervisor', salary: monthly(25000, 32000), exp: { min: 5 }, vacancies: 1, days: 3 },
  { e: 4, cat: 'embroidery-helper', title: 'Embroidery Helper', salary: monthly(9000, 10500), exp: { min: 0, fresherAllowed: true }, vacancies: 4, days: 1 },
  { e: 6, cat: 'embroidery-helper', title: 'Thread Cutting Worker', salary: { paymentType: 'per-piece', negotiable: true }, exp: { min: 0, fresherAllowed: true }, vacancies: 6, jobType: 'part-time', days: 2 },
  { e: 1, cat: 'production-manager', title: 'Production Manager', salary: monthly(35000, 45000), exp: { min: 6 }, vacancies: 1, days: 9 },
  { e: 2, cat: 'embroidery-helper', title: 'Frame Loading Helper', salary: monthly(9500, 11000), exp: { min: 0, fresherAllowed: true }, vacancies: 3, days: 5 },
  { e: 5, cat: 'hand-embroidery-worker', title: 'Hand Finishing Worker', salary: monthly(10000, 12500), exp: { min: 1 }, vacancies: 2, days: 6 },
  { e: 4, cat: 'computer-embroidery-operator', title: 'Computer Embroidery Operator (Day shift)', salary: monthly(14000, 16000), exp: { min: 2 }, vacancies: 2, days: 10 },
  { e: 1, cat: 'embroidery-machine-operator', title: 'Old posting: Machine Operator', salary: monthly(12000, 14000), exp: { min: 1 }, vacancies: 1, days: 40, expired: true },
  { e: 2, cat: 'embroidery-helper', title: 'Waiting for approval: Helper', salary: monthly(9000, 10000), exp: { min: 0, fresherAllowed: true }, vacancies: 1, days: 0, pending: true },
];

const designers = [
  { n: 11, name: 'Rakesh Patel', area: 'varachha', exp: 8, cats: ['punching', 'digitizing'], software: ['wilcom-e4-2', 'coreldraw'], rate: { amount: 300, maxAmount: 900, per: 'design' }, headline: 'Punching designer for saree and lehenga borders', featured: true, active: 0 },
  { n: 12, name: 'Mehul Vaghasiya', area: 'katargam', exp: 6, cats: ['punching'], software: ['wilcom-e4-2', 'emcad'], rate: { amount: 25000, per: 'month' }, headline: 'Full-time embroidery designer, fast turnaround', active: 0 },
  { n: 13, name: 'Jignesh Desai', area: 'adajan', exp: 4, cats: ['punching', 'sketching'], software: ['wilcom-e4-2', 'adobe-photoshop'], rate: { amount: 250, maxAmount: 600, per: 'design' }, headline: 'Butta, border and pallu designs', availability: 'open-to-freelance', active: 3 },
  { n: 14, name: 'Hetal Bhalala', area: 'mota-varachha', exp: 3, cats: ['digitizing'], software: ['wilcom-e4-2', 'adobe-illustrator'], rate: { amount: 18000, per: 'month' }, headline: 'Digitizer for logos and patches', active: 4 },
  { n: 15, name: 'Vikas Rathod', area: 'udhna', exp: 10, cats: ['punching', 'hand-work-design'], software: ['wilcom-e4-2', 'wilcom-2006'], rate: { amount: 500, maxAmount: 1500, per: 'design' }, headline: 'Bridal designs with hand-work layouts', featured: true, active: 2 },
  { n: 16, name: 'Dipika Kakadiya', area: 'sarthana', exp: 2, cats: ['sketching', 'punching'], software: ['wilcom-e4-2'], rate: { amount: 15000, per: 'month' }, headline: 'Hand sketches turned into punching files', active: 12 },
];

const description = (title, company) =>
  `${company} is hiring for the post of ${title}. You will work with our team on daily production, keep quality steady and finish orders on time.\n\nWhat we offer:\n- Salary on time every month\n- Tea and lunch at the workshop\n- Sunday off\n\nCall or WhatsApp to visit the workshop and see the work.`;

async function removeDemoData() {
  const users = await User.find({ mobile: { $regex: `^\\${DEMO_PREFIX}` } }, null, { withDeleted: true }).select('_id').lean();
  const ids = users.map((u) => u._id);
  if (!ids.length) return 0;
  const employerIds = await EmployerProfile.find({ user: { $in: ids } }, null, { withDeleted: true }).distinct('_id');
  await Promise.all([
    Job.deleteMany({ employer: { $in: employerIds } }),
    DesignerProfile.deleteMany({ user: { $in: ids } }),
    WorkerProfile.deleteMany({ user: { $in: ids } }),
    EmployerProfile.deleteMany({ user: { $in: ids } }),
    ContactLog.deleteMany({ $or: [{ from: { $in: ids } }, { toUser: { $in: ids } }] }),
    Session.deleteMany({ subject: { $in: ids } }),
    OtpVerification.deleteMany({ mobile: { $regex: `^\\${DEMO_PREFIX}` } }),
  ]);
  await User.deleteMany({ _id: { $in: ids } });
  return ids.length;
}

async function runDemoSeed() {
  const removed = await removeDemoData();
  const surat = await Location.findOne({ type: 'city', slug: 'surat' }).lean();
  const ahmedabad = await Location.findOne({ type: 'city', slug: 'ahmedabad' }).lean();
  if (!surat || !ahmedabad) throw new Error('Run "npm run seed" first: base locations are missing');
  const areas = new Map((await Location.find({ type: 'area', parent: surat._id }).lean()).map((a) => [a.slug, a]));
  const categories = new Map((await JobCategory.find().lean()).map((c) => [c.slug, c]));
  const now = Date.now();
  const mobile = (n) => `${DEMO_PREFIX}${String(n).padStart(3, '0')}`;

  const employerByN = new Map();
  for (const e of employers) {
    const user = await User.create({ mobile: mobile(e.n), role: 'employer', isVerified: true });
    const city = e.city === 'ahmedabad' ? ahmedabad : surat;
    const area = e.area ? areas.get(e.area) : undefined;
    const profile = await EmployerProfile.create({
      user: user._id,
      companyName: e.companyName,
      ownerName: e.ownerName,
      city: city._id,
      area: area && area._id,
      machineCount: e.machines,
      products: e.products,
      about: e.about,
      verification: { status: e.verified ? 'verified' : 'none' },
    });
    employerByN.set(e.n, { profile, user, city, area, e });
  }

  let jobCount = 0;
  for (const j of jobs) {
    const emp = employerByN.get(j.e);
    const category = categories.get(j.cat);
    if (!category) throw new Error(`Unknown category ${j.cat}`);
    const approvedAt = new Date(now - j.days * DAY - jobCount * 60 * 1000);
    await Job.create({
      employer: emp.profile._id,
      title: j.title,
      category: category._id,
      companyName: emp.e.companyName,
      city: emp.city._id,
      area: emp.area && emp.area._id,
      salary: j.salary,
      experience: { fresherAllowed: false, ...j.exp },
      education: 'no-requirement',
      jobType: j.jobType || 'full-time',
      workFromHome: Boolean(j.wfh),
      vacancies: j.vacancies,
      skills: j.skills || [],
      products: j.products || emp.e.products,
      description: description(j.title, emp.e.companyName),
      contactNumber: mobile(j.e),
      whatsappNumber: mobile(j.e),
      status: j.pending ? 'pending' : j.expired ? 'expired' : 'approved',
      submittedAt: approvedAt,
      approvedAt: j.pending ? undefined : approvedAt,
      expiresAt: j.pending ? undefined : new Date(approvedAt.getTime() + 30 * DAY),
      deadline: j.pending ? undefined : new Date(approvedAt.getTime() + 30 * DAY),
      isFeatured: Boolean(j.featured),
      featuredUntil: j.featured ? new Date(now + 14 * DAY) : undefined,
    });
    jobCount += 1;
  }

  for (const d of designers) {
    const user = await User.create({ mobile: mobile(d.n), role: 'worker', isVerified: true });
    const area = areas.get(d.area);
    const worker = await WorkerProfile.create({
      user: user._id,
      fullName: d.name,
      city: surat._id,
      area: area && area._id,
      experienceYears: d.exp,
      isFresher: false,
      software: d.software,
      skills: ['design-punching', 'digitizing'],
      about: `${d.name} has ${d.exp} years of embroidery design experience in Surat. ${d.headline}.`,
      availability: d.availability || 'available',
    });
    await DesignerProfile.create({
      worker: worker._id,
      user: user._id,
      city: surat._id,
      area: area && area._id,
      experienceYears: d.exp,
      designCategories: d.cats,
      software: d.software,
      products: ['saree', 'lehenga'],
      rate: d.rate,
      availability: d.availability || 'available',
      headline: d.headline,
      isVerified: d.exp >= 5,
      isFeatured: Boolean(d.featured),
      featuredUntil: d.featured ? new Date(now + 14 * DAY) : undefined,
      lastActiveAt: new Date(now - d.active * DAY),
    });
  }

  await refreshCategoryJobCounts();
  return { removedUsers: removed, employers: employers.length, jobs: jobCount, designers: designers.length };
}

module.exports = { runDemoSeed, removeDemoData, DEMO_PREFIX };
