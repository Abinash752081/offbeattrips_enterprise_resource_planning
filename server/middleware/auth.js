const jwt = require('jsonwebtoken');

const secret = process.env.JWT_SECRET || 'dev-secret';

function authMiddleware(req, res, next) {
  // Accept token from httpOnly cookie `token` or Authorization header
  const tokenFromCookie = req.cookies && req.cookies.token;
  const auth = req.headers.authorization;
  const token = tokenFromCookie || (auth && auth.startsWith('Bearer ') ? auth.slice(7) : null);
  if (!token) return res.status(401).json({ message: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, secret);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

module.exports = authMiddleware;
