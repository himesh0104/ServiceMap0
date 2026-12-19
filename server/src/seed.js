import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import { seedDemoEcosystem } from './seedData.js';

dotenv.config();

async function runSeed() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/servicemap0';
  await connectDatabase(uri);
  const result = await seedDemoEcosystem({ force: true });
  console.log('Seed completed:', result);
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
