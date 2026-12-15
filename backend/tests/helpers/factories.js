const { User, EmployerProfile, JobCategory, Location } = require('../../src/models');

let counter = 0;
const next = () => {
  counter += 1;
  return counter;
};

async function makeLocations() {
  const country = await Location.create({ type: 'country', slug: 'india', name: { en: 'India' } });
  const state = await Location.create({ type: 'state', slug: 'gujarat', name: { en: 'Gujarat' }, parent: country._id });
  const city = await Location.create({ type: 'city', slug: 'surat', name: { en: 'Surat' }, parent: state._id });
  const area = await Location.create({ type: 'area', slug: 'varachha', name: { en: 'Varachha' }, parent: city._id });
  return { country, state, city, area };
}

async function makeEmployer(city) {
  const user = await User.create({ mobile: `+9198765${String(10000 + next()).slice(-5)}`, role: 'employer' });
  const profile = await EmployerProfile.create({ user: user._id, companyName: 'Shree Laxmi Embroidery', city: city._id });
  return { user, profile };
}

async function makeCategory(slug = `cat-${next()}`) {
  return JobCategory.create({ slug, name: { en: slug } });
}

function jobInput({ employer, category, city, area }, overrides = {}) {
  return {
    employer: employer._id,
    category: category._id,
    companyName: 'Shree Laxmi Embroidery',
    city: city._id,
    area: area && area._id,
    title: 'Computer Embroidery Operator',
    salary: { min: 14000, max: 18000, paymentType: 'monthly' },
    jobType: 'full-time',
    description: 'Run multi-head machines for saree and lehenga work.',
    contactNumber: '+919825012345',
    ...overrides,
  };
}

module.exports = { makeLocations, makeEmployer, makeCategory, jobInput };
