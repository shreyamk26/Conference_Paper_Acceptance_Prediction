import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { createHash } from 'crypto';

// Configuration
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_FILES = 2;
const ALLOWED_MIME_TYPES = ['application/pdf'];
const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

// Ensure uploads directory exists
export const ensureUploadsDir = async () => {
  try {
    await fs.access(UPLOADS_DIR);
    console.log('✅ Using uploads directory:', UPLOADS_DIR);
  } catch {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    console.log('✅ Created uploads directory:', UPLOADS_DIR);
  }
};

// Calculate file hash for deduplication
const calculateFileHash = async (filePath) => {
  const fileBuffer = await fs.readFile(filePath);
  return createHash('sha256').update(fileBuffer).digest('hex');
};

// Check if file is actually a PDF (magic numbers)
const isPDF = async (filePath) => {
  try {
    const buffer = await fs.readFile(filePath, { length: 4 });
    return buffer.toString('hex').toUpperCase().startsWith('25504446');
  } catch {
    return false;
  }
};

// Cleanup old files
const cleanupOldFiles = async () => {
  try {
    const now = Date.now();
    const files = await fs.readdir(UPLOADS_DIR);
    
    for (const file of files) {
      const filePath = path.join(UPLOADS_DIR, file);
      const stats = await fs.stat(filePath);
      
      // Delete files older than 24 hours
      if (now - stats.mtimeMs > CLEANUP_INTERVAL) {
        await fs.unlink(filePath);
        console.log(`🧹 Cleaned up old file: ${file}`);
      }
    }
  } catch (error) {
    console.error('Cleanup error:', error);
  }
};

// Schedule periodic cleanup
setInterval(cleanupOldFiles, CLEANUP_INTERVAL);

// Initial setup
await ensureUploadsDir();

// Track uploaded files for cleanup
const uploadedFiles = new Map();

// Enhanced storage configuration
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    await ensureUploadsDir();
    cb(null, UPLOADS_DIR);
  },
  filename: async (req, file, cb) => {
    try {
      // Sanitize and validate filename
      const sanitizedName = path.basename(file.originalname)
        .replace(/[^a-zA-Z0-9.\-_]/g, '_')
        .replace(/\.+/g, '.')
        .toLowerCase();
      
      // Create unique filename with timestamp and random component
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 10);
      const uniqueName = `${timestamp}-${random}-${sanitizedName}`;
      
      // Track file for cleanup
      uploadedFiles.set(uniqueName, {
        timestamp,
        originalName: file.originalname,
        path: path.join(UPLOADS_DIR, uniqueName)
      });
      
      cb(null, uniqueName);
    } catch (error) {
      cb(error);
    }
  }
});

// Enhanced file filter with validations
const fileFilter = async (req, file, cb) => {
  try {
    // Initialize file count tracker on request object
    req.fileCount = (req.fileCount || 0) + 1;
    
    // Check file count - ensure we don't exceed MAX_FILES
    if (req.fileCount > MAX_FILES) {
      return cb(new multer.MulterError('LIMIT_FILE_COUNT'));
    }
    
    // Check MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Only PDF files are allowed'));
    }
    
    // Check file extension
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf') {
      return cb(new Error('Only .pdf files are allowed'));
    }
    
    // Track uploaded files on request object for cleanup
    if (!req._uploadedFiles) req._uploadedFiles = new Set();
    req._uploadedFiles.add({
      originalname: file.originalname,
      fieldname: file.fieldname
    });
    
    cb(null, true);
  } catch (error) {
    cb(error, false);
  }
};

// Import URL utilities
import { fileURLToPath } from 'url';

// Enhanced multer configuration
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    // Let our fileFilter handle the file count
    files: MAX_FILES + 1 // Add 1 to allow rejection in fileFilter
  }
});

// Enhanced error handling with file cleanup
// Helper to safely clean up files
const cleanupFiles = async (files) => {
  if (!files) return;
  
  const cleanupPromises = Object.values(files).flat().map(async file => {
    const filePath = path.resolve(UPLOADS_DIR, file.filename);
    console.log('🧹 Attempting to clean up:', filePath);
    
    try {
      // Check if file exists before trying to delete
      await fs.access(filePath);
      await fs.unlink(filePath);
      console.log('✅ Cleaned up:', filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error('❌ Cleanup failed for:', filePath, error);
      }
    }
  });
  
  await Promise.allSettled(cleanupPromises);
};

export const handleUploadErrors = async (err, req, res, next) => {
  try {
    console.error('📁 Upload error:', err);
    console.log('Files in request:', req.files);
    
    // Clean up any partially uploaded files
    await cleanupFiles(req.files);

    if (err instanceof multer.MulterError) {
      switch (err.code) {
        case 'LIMIT_FILE_SIZE':
          return res.status(400).json({
            error: 'File too large',
            details: `Each file must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
            code: 'FILE_TOO_LARGE'
          });
          
        case 'LIMIT_FILE_COUNT':
          return res.status(400).json({
            error: 'Too many files',
            details: `Maximum ${MAX_FILES} files allowed (1 research paper + 1 base paper)`,
            code: 'TOO_MANY_FILES'
          });
          
        case 'LIMIT_UNEXPECTED_FILE':
          return res.status(400).json({
            error: 'Unexpected file field',
            details: 'Please use correct field name: researchPaper',
            code: 'INVALID_FIELD'
          });
          
        default:
          return res.status(400).json({
            error: 'Upload failed',
            details: err.message,
            code: 'UPLOAD_ERROR'
          });
      }
    }
    
    if (err) {
      return res.status(400).json({
        error: 'Upload failed',
        details: err.message,
        code: 'VALIDATION_ERROR'
      });
    }
    
    next();
  } catch (cleanupError) {
    console.error('Error during upload cleanup:', cleanupError);
    next(err); // Pass original error
  }
};

// Middleware to validate uploaded PDF files
export const validateUploadedFiles = async (req, res, next) => {
  try {
    if (!req.files) {
      return res.status(400).json({
        error: 'No files uploaded',
        details: 'Please upload both research paper and base paper',
        code: 'NO_FILES'
      });
    }

    const files = Object.values(req.files).flat();
    
    // Additional PDF validation for each file
    await Promise.all(files.map(async (file) => {
      // Check if file is actually a PDF
      if (!await isPDF(file.path)) {
        throw new Error(`File ${file.originalname} is not a valid PDF`);
      }
      
      // Calculate and store file hash
      const hash = await calculateFileHash(file.path);
      file.hash = hash;
      
      // Store file info for cleanup
      uploadedFiles.set(file.filename, {
        ...uploadedFiles.get(file.filename),
        hash,
        validated: true
      });
    }));

    next();
  } catch (error) {
    // Clean up files on validation error
    if (req.files) {
      await Promise.all(Object.values(req.files)
        .flat()
        .map(file => fs.unlink(file.path).catch(() => {}))
      );
    }

    return res.status(400).json({
      error: 'File validation failed',
      details: error.message,
      code: 'INVALID_FILE'
    });
  }
};