import jwt from 'jsonwebtoken';

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const match = cookieHeader
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith('token='));
    if (match) {
      return decodeURIComponent(match.slice('token='.length));
    }
  }

  return null;
}

/**
 * Admin Authentication Middleware
 * - All GET/OPTIONS requests remain public for students and visitors.
 * - Mutation requests (POST, PUT, PATCH, DELETE) verify JWT and require role === 'admin'.
 */
export const adminAuth = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'OPTIONS') {
    return next();
  }

  const token = extractToken(req);
  const secret = process.env.jwt_secret || process.env.JWT_SECRET;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Missing authentication token.'
    });
  }

  if (!secret) {
    return res.status(500).json({
      success: false,
      message: 'Server authentication secret is not configured.'
    });
  }

  try {
    const decoded = jwt.verify(token, secret);
    if (decoded.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Admin access required.'
      });
    }
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Invalid or expired token.'
    });
  }
};
