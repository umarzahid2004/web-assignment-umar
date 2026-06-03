const jwt = require('jsonwebtoken');

/**
 * Middleware to verify that the request has a valid JWT Access Token.
 * Expects the header: Authorization: Bearer <token>
 */
const protect = (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized: No token provided'
    });
  }

  try {
    const secret = process.env.JWT_SECRET || 'ai_genius_local_access_secret_key_9872136';
    const decoded = jwt.verify(token, secret);
    
    // Attach the user claims to the request object
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Not authorized: Token has expired'
      });
    }
    return res.status(401).json({
      success: false,
      error: 'Not authorized: Token is invalid or malformed'
    });
  }
};

/**
 * Middleware factory to restrict route access to specific roles.
 * Must be used after the protect middleware.
 */
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized: User authentication required'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Access Denied: Role '${req.user.role}' does not have permission to access this resource`
      });
    }

    next();
  };
};

module.exports = {
  protect,
  restrictTo
};
