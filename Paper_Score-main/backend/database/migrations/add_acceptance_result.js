import { db } from '../db.js';

// Add acceptance_result column to analysis_results table if it doesn't exist
db.run(`
  ALTER TABLE analysis_results 
  ADD COLUMN acceptance_result TEXT DEFAULT 'Pending'
`).catch(err => {
  // Column might already exist, that's okay
  if (!err.message.includes('duplicate column')) {
    console.error('Migration error:', err);
  }
});