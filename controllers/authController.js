const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../config/db');

// Helper to generate access tokens
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'ai_genius_local_access_secret_key_9872136',
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m' }
  );
};

// Helper to generate refresh tokens
const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET || 'ai_genius_local_refresh_secret_key_1234987',
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Please provide both email and password'
      });
    }

    const user = db.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Save refresh token to whitelist
    db.addRefreshToken(refreshToken);

    // Configure secure cookie
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.status(200).json({
      success: true,
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        error: 'No refresh token provided'
      });
    }

    // Verify token exists in database whitelist
    if (!db.hasRefreshToken(refreshToken)) {
      return res.status(403).json({
        success: false,
        error: 'Session has expired or is invalid'
      });
    }

    // Verify token signature
    jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || 'ai_genius_local_refresh_secret_key_1234987',
      (err, decoded) => {
        if (err) {
          // Token is expired or tampered. Remove from db.
          db.removeRefreshToken(refreshToken);
          return res.status(401).json({
            success: false,
            error: 'Refresh token has expired or is invalid'
          });
        }

        const user = db.findUserById(decoded.id);
        if (!user) {
          return res.status(401).json({
            success: false,
            error: 'User associated with token no longer exists'
          });
        }

        // Issue new access token
        const newAccessToken = generateAccessToken(user);

        res.status(200).json({
          success: true,
          accessToken: newAccessToken
        });
      }
    );
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (refreshToken) {
      db.removeRefreshToken(refreshToken);
    }

    res.clearCookie('refreshToken', {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production'
    });

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  login,
  refresh,
  logout
};
