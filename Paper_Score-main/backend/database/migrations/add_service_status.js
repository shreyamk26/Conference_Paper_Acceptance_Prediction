import { db } from '../db.js';

// Add service_status column to analysis_results table
const migrations = [
  // Add service_status column
  `ALTER TABLE analysis_results 
   ADD COLUMN service_status TEXT DEFAULT 'All services completed'`,

  // Add acceptance_result column if not exists
  `ALTER TABLE analysis_results 
   ADD COLUMN acceptance_result TEXT DEFAULT 'Pending'`
];

// Run migrations
for (const migration of migrations) {
  try {
    await db.run(migration);
    console.log('✅ Migration successful:', migration);
  } catch (err) {
    // Ignore error if column already exists
    if (!err.message.includes('duplicate column')) {
      console.error('❌ Migration failed:', err);
    }
  }
}