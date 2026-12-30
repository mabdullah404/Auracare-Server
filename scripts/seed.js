import { connectDB, closeDB } from '../config/db.js';
import { seedInitialData } from '../utils/seedData.js';

async function runSeed() {
  try {
    const db = await connectDB();
    if (!db) {
      console.error('❌ Cannot run seed: MONGODB_URI is not configured in server/.env');
      process.exit(1);
    }
    await seedInitialData();
    console.log('🎉 AuraCare database seeding completed!');
    await closeDB();
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed script failed:', err);
    await closeDB();
    process.exit(1);
  }
}

runSeed();
