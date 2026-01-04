import jwt from 'jsonwebtoken';

// Token configuration
const TOKEN_EXPIRY = '1h';  // Main token expiry
const REFRESH_TOKEN_EXPIRY = '7d';  // Refresh token expiry
const TOKEN_REFRESH_THRESHOLD = 5 * 60; // 5 minutes in seconds

/**
 * Generate new access token
 */
const generateAccessToken = (user) => {
  return jwt.sign(user, process.env.JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
};

/**
 * Generate new refresh token
 */
const generateRefreshToken = (user) => {
  return jwt.sign(user, process.env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
};

/**
 * Verify token and return decoded user data
 */
const verifyToken = (token, secret) => {
  return new Promise((resolve, reject) => {
    jwt.verify(token, secret, (err, decoded) => {
      if (err) reject(err);
      else resolve(decoded);
    });
  });
};

/**
 * Check if token needs refresh
 */
const shouldRefreshToken = (decodedToken) => {
  const tokenExp = decodedToken.exp * 1000; // Convert to milliseconds
  const now = Date.now();
  return (tokenExp - now) / 1000 <= TOKEN_REFRESH_THRESHOLD;
};

/**
 * Enhanced authentication middleware with token refresh
 */
export const authenticateToken = async (req, res, next) => {
  try {
    // Get tokens from Authorization header and cookies
    const authHeader = req.headers['authorization'];
    const accessToken = authHeader && authHeader.split(' ')[1];
    const refreshToken = req.cookies?.refreshToken;

    if (!accessToken) {
      return res.status(401).json({ 
        error: 'Access token required',
        message: 'Please log in to access this resource'
      });
    }

    try {
      // Verify the access token
      const user = await verifyToken(accessToken, process.env.JWT_SECRET);
      req.user = user;

      // Check if token needs refresh
      if (shouldRefreshToken(user)) {
        if (!refreshToken) {
          throw new Error('Refresh token required for token refresh');
        }

        // Verify refresh token
        const refreshData = await verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET);
        
        // Generate new tokens
        const newAccessToken = generateAccessToken({
          userId: refreshData.userId,
          email: refreshData.email
        });
        
        // Set new access token in response header
        res.setHeader('X-New-Access-Token', newAccessToken);
      }

      next();
    } catch (tokenError) {
      // Try to refresh token if access token is invalid/expired
      if (refreshToken) {
        try {
          const refreshData = await verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET);
          
          // Generate new tokens
          const newAccessToken = generateAccessToken({
            userId: refreshData.userId,
            email: refreshData.email
          });
          const newRefreshToken = generateRefreshToken({
            userId: refreshData.userId,
            email: refreshData.email
          });

          // Set new tokens
          res.setHeader('X-New-Access-Token', newAccessToken);
          res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
          });

          // Add user to request and continue
          req.user = refreshData;
          return next();
        } catch (refreshError) {
          return res.status(403).json({
            error: 'Invalid refresh token',
            message: 'Please log in again',
            details: process.env.NODE_ENV === 'development' ? refreshError.message : undefined
          });
        }
      }

      return res.status(403).json({
        error: 'Invalid or expired token',
        message: 'Please log in again',
        details: process.env.NODE_ENV === 'development' ? tokenError.message : undefined
      });
    }
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({
      error: 'Authentication failed',
      message: 'An error occurred during authentication',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};