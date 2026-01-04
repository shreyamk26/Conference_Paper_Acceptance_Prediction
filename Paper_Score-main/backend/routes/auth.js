import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, dbGet, dbRun } from '../database/db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// ======================
// INPUT VALIDATION HELPERS
// ======================

const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const validatePassword = (password) => {
  return password.length >= 6;
};

const sanitizeInput = (input) => {
  return input.trim().replace(/[<>]/g, '');
};

// ======================
// USER REGISTRATION
// ======================

router.post('/register', async (req, res) => {
  try {
    let { email, password, name } = req.body;

    // Input validation and sanitization
    if (!email || !password || !name) {
      return res.status(400).json({ 
        error: 'Missing required fields',
        details: 'Email, password, and name are all required'
      });
    }

    // Sanitize inputs
    email = sanitizeInput(email);
    name = sanitizeInput(name);
    password = password.trim();

    if (!validateEmail(email)) {
      return res.status(400).json({ 
        error: 'Invalid email format',
        details: 'Please provide a valid email address (e.g., user@example.com)'
      });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({ 
        error: 'Password too weak',
        details: 'Password must be at least 6 characters long'
      });
    }

    // Check if user already exists
    const existingUser = await dbGet('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return res.status(400).json({ 
        error: 'User already exists',
        details: 'An account with this email already exists'
      });
    }

    // Hash password for security
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create new user in database
    const result = await dbRun(
      'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
      [email, hashedPassword, name]
    );

    // Check if JWT_SECRET is available
    if (!process.env.JWT_SECRET) {
      console.error('❌ JWT_SECRET environment variable is not set');
      return res.status(500).json({ 
        error: 'Server configuration error',
        details: 'Please contact administrator'
      });
    }

    // Generate JWT token for automatic login
    const token = jwt.sign(
      { 
        userId: result.id, 
        email: email,
        name: name 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Success response
    res.status(201).json({
      message: 'Account created successfully!',
      token,
      user: { 
        id: result.id, 
        email, 
        name 
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      error: 'Registration failed',
      details: 'Please try again later'
    });
  }
});

// ======================
// USER LOGIN
// ======================

router.post('/login', async (req, res) => {
  try {
    let { email, password } = req.body;

    // Input validation and sanitization
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Missing credentials',
        details: 'Email and password are required'
      });
    }

    email = sanitizeInput(email);
    password = password.trim();

    // Find user by email in database
    const user = await dbGet('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      return res.status(401).json({ 
        error: 'Invalid credentials',
        details: 'No account found with this email'
      });
    }

    // Check password against stored hash
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ 
        error: 'Invalid credentials',
        details: 'Incorrect password'
      });
    }

    // Check if JWT_SECRET is available
    if (!process.env.JWT_SECRET) {
      console.error('❌ JWT_SECRET environment variable is not set');
      return res.status(500).json({ 
        error: 'Server configuration error',
        details: 'Please contact administrator'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email,
        name: user.name 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Success response
    res.json({
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      error: 'Login failed',
      details: 'Please try again later'
    });
  }
});

// ======================
// UPDATE PROFILE AND PASSWORD (COMBINED)
// ======================

router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { name, email, currentPassword, newPassword } = req.body;
    const userId = req.user.userId;

    // Input validation for profile fields
    if (!name || !email) {
      return res.status(400).json({ 
        error: 'Missing required fields',
        details: 'Name and email are required'
      });
    }

    // Sanitize inputs
    const sanitizedName = sanitizeInput(name);
    const sanitizedEmail = sanitizeInput(email);

    if (!validateEmail(sanitizedEmail)) {
      return res.status(400).json({ 
        error: 'Invalid email format',
        details: 'Please provide a valid email address'
      });
    }

    // Get user from database
    const user = await dbGet('SELECT * FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found',
        details: 'The user account was not found'
      });
    }

    // Check if email is already taken by another user
    const existingUser = await dbGet('SELECT id FROM users WHERE email = ? AND id != ?', [sanitizedEmail, userId]);
    if (existingUser) {
      return res.status(400).json({ 
        error: 'Email already taken',
        details: 'Another account is already using this email address'
      });
    }

    // Handle password change if provided
    let hashedPassword = user.password_hash;
    if (currentPassword && newPassword) {
      // Validate new password
      if (!validatePassword(newPassword)) {
        return res.status(400).json({ 
          error: 'New password too weak',
          details: 'New password must be at least 6 characters long'
        });
      }

      // Verify current password
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!isCurrentPasswordValid) {
        return res.status(401).json({ 
          error: 'Invalid current password',
          details: 'The current password you entered is incorrect'
        });
      }

      // Hash new password
      hashedPassword = await bcrypt.hash(newPassword, 10);
    } else if ((currentPassword && !newPassword) || (!currentPassword && newPassword)) {
      return res.status(400).json({ 
        error: 'Incomplete password change',
        details: 'Both current password and new password are required to change password'
      });
    }

    // Update user profile and password in database
    await dbRun(
      'UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?',
      [sanitizedName, sanitizedEmail, hashedPassword, userId]
    );

    // Generate new JWT token with updated information
    const newToken = jwt.sign(
      { 
        userId: userId, 
        email: sanitizedEmail,
        name: sanitizedName 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Prepare response
    const response = {
      message: 'Profile updated successfully!',
      token: newToken,
      user: {
        id: parseInt(userId), // Use actual database ID
        email: sanitizedEmail,
        name: sanitizedName
      }
    };

    // Add password change message if password was changed
    if (currentPassword && newPassword) {
      response.passwordChanged = true;
      response.message = 'Profile and password updated successfully!';
    }

    // Success response
    res.json(response);

  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ 
      error: 'Profile update failed',
      details: 'Please try again later'
    });
  }
});

// ======================
// GET USER PROFILE
// ======================

router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Get user from database
    const user = await dbGet(
      'SELECT id, email, name, created_at FROM users WHERE id = ?', 
      [userId]
    );

    if (!user) {
      return res.status(404).json({ 
        error: 'User not found',
        details: 'The user profile was not found'
      });
    }

    // Success response with actual database ID
    res.json({
      user: {
        id: parseInt(user.id), // Actual database ID
        email: user.email,
        name: user.name,
        created_at: user.created_at
      }
    });

  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ 
      error: 'Failed to load profile',
      details: 'Please try again later'
    });
  }
});

export default router;