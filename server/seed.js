// Inserts sample data so the UI is not empty on first run: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const { Application } = require('./src/models/Application');

const samples = [
  { company: 'Acme Cloud', role: 'Software Developer Intern', status: 'applied', location: 'Remote', appliedDate: '2026-12-01' },
  { company: 'Northwind', role: 'Frontend Intern', status: 'interviewing', location: 'Bengaluru', salary: 25000, appliedDate: '2026-11-20' },
  { company: 'Globex', role: 'Backend Developer Intern', status: 'rejected', location: 'Hyderabad', appliedDate: '2026-11-05' },
  { company: 'Initech', role: 'Full Stack Intern', status: 'wishlist', location: 'Pune' },
  { company: 'Umbrella Labs', role: 'Node.js Intern', status: 'offer', location: 'Remote', salary: 30000, appliedDate: '2026-10-28' },
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await Application.deleteMany({});
  await Application.insertMany(samples);
  console.log(`Seeded ${samples.length} applications`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
