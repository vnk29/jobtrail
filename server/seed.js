// Creates a demo account with sample applications: npm run seed
// Login: demo@jobtrail.dev / demo1234
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');
const { Application } = require('./src/models/Application');

const DEMO = { name: 'Demo User', email: 'demo@jobtrail.dev', password: 'demo1234' };

const daysFromNow = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const samples = [
  { company: 'Acme Cloud', role: 'Software Developer Intern', status: 'applied', location: 'Remote', appliedDate: daysFromNow(-10), followUpDate: daysFromNow(2), notes: 'Referred by a senior engineer.' },
  { company: 'Northwind', role: 'Frontend Intern', status: 'interviewing', location: 'Bengaluru', salary: 25000, appliedDate: daysFromNow(-20), followUpDate: daysFromNow(-1), notes: 'Technical round done; waiting for HR round.' },
  { company: 'Globex', role: 'Backend Developer Intern', status: 'rejected', location: 'Hyderabad', appliedDate: daysFromNow(-35) },
  { company: 'Initech', role: 'Full Stack Intern', status: 'wishlist', location: 'Pune', jobUrl: 'https://example.com/careers/full-stack-intern' },
  { company: 'Umbrella Labs', role: 'Node.js Intern', status: 'offer', location: 'Remote', salary: 30000, appliedDate: daysFromNow(-40) },
  { company: 'Stark Systems', role: 'DevOps Intern', status: 'applied', location: 'Chennai', appliedDate: daysFromNow(-3), followUpDate: daysFromNow(5) },
  { company: 'Wayne Digital', role: 'React Developer Intern', status: 'interviewing', location: 'Remote', salary: 20000, appliedDate: daysFromNow(-14) },
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  // Only the demo account's data is replaced; other accounts are untouched.
  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Application.deleteMany({ user: existing._id });
    await existing.deleteOne();
  }
  const user = await User.create(DEMO);

  // create() rather than insertMany() so the status-history hook runs.
  for (const sample of samples) {
    await Application.create({ ...sample, user: user._id });
  }

  console.log(`Seeded ${samples.length} applications. Log in with ${DEMO.email} / ${DEMO.password}`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
