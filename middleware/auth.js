const jwt = require('jsonwebtoken');
const db = require('../database/db');

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET sozlanmagan.');
  return jwt.sign(
    { sub: user.id, role: user.role, username: user.username },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function authRequired(req, res, next) {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Avtorizatsiya talab qilinadi.' } });
  }
  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Token yaroqsiz yoki muddati tugagan.' } });
  }
}

function optionalAuth(req, res, next) {
  const authorization = req.get('authorization') || '';
  if (!authorization.startsWith('Bearer ')) return next();
  try {
    req.auth = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Token yaroqsiz yoki muddati tugagan.' } });
  }
}

function roleRequired(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.auth?.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Bu amal uchun huquq yetarli emas.' } });
    }
    next();
  };
}

async function currentUser(req, res, next) {
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: { code: 'DB_NOT_CONFIGURED', message: 'PostgreSQL sozlanmagan.' } });
  try {
    const result = await db.query(
      'SELECT id, username, email, role, avatar_path, bio, created_at FROM users WHERE id = $1',
      [req.auth.sub]
    );
    if (!result.rows[0]) return res.status(401).json({ error: { code: 'USER_NOT_FOUND', message: 'Foydalanuvchi topilmadi.' } });
    req.user = result.rows[0];
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { signToken, authRequired, optionalAuth, roleRequired, currentUser };
