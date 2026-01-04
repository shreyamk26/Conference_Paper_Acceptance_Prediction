import { db, dbRun } from './db.js';
import bcrypt from 'bcryptjs';

const initDatabase = async () => {
  console.log('🔄 Initializing database...');
  
  try {
    // 1. Users table - stores user accounts
    await dbRun(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(255),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // 2. Papers table - stores the main paper information
    await dbRun(`CREATE TABLE IF NOT EXISTS papers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title VARCHAR(500) NOT NULL,
      file_name VARCHAR(500),
      file_path VARCHAR(500),
      page_count INTEGER,
      status VARCHAR(50) DEFAULT 'uploaded',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);
    
    // 3. Paper Authors table - supports MULTIPLE authors per paper
    await dbRun(`CREATE TABLE IF NOT EXISTS paper_authors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      paper_id INTEGER,
      author_name VARCHAR(255) NOT NULL,
      author_order INTEGER DEFAULT 0,
      FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
    )`);
    
    // 4. Analysis results table - stores plagiarism and grammar scores
    await dbRun(`CREATE TABLE IF NOT EXISTS analysis_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      paper_id INTEGER UNIQUE,
      plagiarism_score DECIMAL(5,2),
      grammar_score DECIMAL(5,2),
      overall_result VARCHAR(50),
      analyzed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      service_status TEXT DEFAULT 'All services completed',
      acceptance_result TEXT DEFAULT 'Pending',
      FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
    )`);
    
    // 5. Analysis suggestions table - stores categorized suggestions
    await dbRun(`CREATE TABLE IF NOT EXISTS analysis_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      analysis_id INTEGER,
      category VARCHAR(50) NOT NULL,
      suggestion_text TEXT NOT NULL,
      severity VARCHAR(20) DEFAULT 'medium',
      FOREIGN KEY (analysis_id) REFERENCES analysis_results(id) ON DELETE CASCADE
    )`);

    // 6. Conference recommendations table - NEW for conference suggestions
    await dbRun(`CREATE TABLE IF NOT EXISTS conference_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      paper_id INTEGER,
      conference_name VARCHAR(255) NOT NULL,
      conference_full_name VARCHAR(500),
      match_percentage DECIMAL(5,2),
      tier VARCHAR(10),
      deadline DATE,
      location VARCHAR(255),
      description TEXT,
      FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
    )`);

    console.log('✅ All database tables created successfully!');

    // Create a demo user for testing (matches your frontend screenshot)
    const hashedPassword = bcrypt.hashSync('password123', 10);
    await dbRun(
      `INSERT OR IGNORE INTO users (email, password_hash, name) VALUES (?, ?, ?)`,
      ['demo@example.com', hashedPassword, 'Dr. Jane Smith']
    );

    console.log('👤 Demo user created:');
    console.log('   📧 Email: demo@example.com');
    console.log('   🔑 Password: password123');
    console.log('   👩‍💼 Name: Dr. Jane Smith');

    // NOTE: Database migrations for service_status and acceptance_result columns 
    // were previously applied. They are now part of the initial table creation.

  } catch (error) {
    console.error('❌ Database initialization failed:', error);
  }
};

// Initialize the database when this file is run
initDatabase();