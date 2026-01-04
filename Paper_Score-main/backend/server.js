import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

// Import routes
import authRoutes from './routes/auth.js';
import paperRoutes from './routes/papers.js';
import analyticsRoutes from './routes/analytics.js';

// Import database initialization
import './database/initDB.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// ======================
// MIDDLEWARE SETUP
// ======================

// CORS configuration for frontend-backend communication
// Use a comma-separated list in env (CORS_ORIGINS) or fallback to localhost:3000
const rawCorsOrigins = process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || 'http://localhost:3000';
const allowedOrigins = rawCorsOrigins.split(',').map(o => o.trim()).filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g., curl, server-to-server) which have no origin
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600 // Cache preflight requests for 10 minutes
}));

// JSON parsing - Allows server to understand JSON data from frontend
app.use(express.json());

// Static files - Makes uploaded PDFs accessible via URLs
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Create uploads directory if it doesn't exist
import fs from 'fs';
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log('📁 Created uploads directory for PDF storage');
}

// ======================
// ROUTES SETUP
// ======================

app.use('/api/auth', authRoutes);
app.use('/api/papers', paperRoutes);
app.use('/api/analytics', analyticsRoutes);

// ======================
// HEALTH CHECK
// ======================

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Research Paper Backend is running!',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// ======================
// ERROR HANDLING
// ======================

// Handle 404 routes
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    path: req.originalUrl 
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// ======================
// START SERVER
// ======================

app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log(' RESEARCH PAPER REVIEW BACKEND STARTED');
  console.log('='.repeat(50));
  console.log(` Server URL: http://localhost:${PORT}`);
  console.log(` Uploads directory: ${uploadsDir}`);
  console.log(` Health check: http://localhost:${PORT}/api/health`);
  console.log(` Demo account: demo@example.com / password123`);
  console.log('='.repeat(50));
});