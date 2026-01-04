import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

// This helps us get the current file directory in modern JavaScript
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Path to our database file (creates research_papers.db in database folder)
const dbPath = path.join(__dirname, 'research_papers.db');

// Maximum number of connection retries
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

// Create database connection with retry mechanism
export const db = await createDatabaseConnection();

async function createDatabaseConnection(retryCount = 0) {
  try {
    const connection = new sqlite3.Database(dbPath);
    
    // Wrap connection in a Promise
    await new Promise((resolve, reject) => {
      connection.on('open', () => {
        console.log('✅ Connected to SQLite database');
        resolve();
      });
      
      connection.on('error', (err) => {
        console.error('❌ Database error:', err);
        reject(err);
      });
    });

    // Enable foreign key support with retry
    await enableForeignKeys(connection);
    
    return connection;
  } catch (err) {
    console.error(`❌ Error opening database (attempt ${retryCount + 1}/${MAX_RETRIES}):`, err.message);
    
    if (retryCount < MAX_RETRIES) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
      return createDatabaseConnection(retryCount + 1);
    }
    
    throw new Error(`Failed to connect to database after ${MAX_RETRIES} attempts`);
  }
}

async function enableForeignKeys(connection) {
  let retryCount = 0;
  
  while (retryCount < MAX_RETRIES) {
    try {
      await new Promise((resolve, reject) => {
        connection.run('PRAGMA foreign_keys = ON', (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      console.log('✅ Foreign keys enabled');
      return;
    } catch (err) {
      console.error(`❌ Error enabling foreign keys (attempt ${retryCount + 1}/${MAX_RETRIES}):`, err);
      retryCount++;
      
      if (retryCount < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
      }
    }
  }
  
  throw new Error('Failed to enable foreign keys');
}

// Enhanced database query functions with retry mechanism and error handling
async function executeQuery(operation, sql, params = [], retryCount = 0) {
  try {
    return await operation(sql, params);
  } catch (err) {
    console.error(`Database error (attempt ${retryCount + 1}/${MAX_RETRIES}):`, {
      sql,
      error: err.message,
      stack: err.stack
    });
    
    if (retryCount < MAX_RETRIES && isRetryableError(err)) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
      return executeQuery(operation, sql, params, retryCount + 1);
    }
    
    throw new Error(`Database operation failed after ${retryCount + 1} attempts: ${err.message}`);
  }
}

// Helper function to identify retryable errors
function isRetryableError(err) {
  const retryableErrors = [
    'SQLITE_BUSY',
    'SQLITE_LOCKED',
    'SQLITE_PROTOCOL',
    'SQLITE_IOERR',
  ];
  
  return retryableErrors.some(code => err.message.includes(code));
}

// Helper function to run database queries with retries and error handling
export const dbRun = (sql, params = []) => {
  return executeQuery((sql, params) => {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }, sql, params);
};

// Helper function to get single row with retries
export const dbGet = (sql, params = []) => {
  return executeQuery((sql, params) => {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }, sql, params);
};

// Helper function to get multiple rows with retries
export const dbAll = (sql, params = []) => {
  return executeQuery((sql, params) => {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }, sql, params);
};