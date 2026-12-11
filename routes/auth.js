const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/db');
const { signToken, authRequired, currentUser } = require('../middleware/auth');

const router = express.Router();

function validateCredentials(username, email, password) {
  if (!/^.{3,40}$/.test(username || '')) return 'Foydalanuvchi nomi 3–40 belgi bo‘lishi kerak.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) return 'Email manzil noto‘g‘ri.';
  if (!/^.{8,128}$/.test(password || '')) return 'Parol kamida 8 belgi bo‘lishi kerak.';
  return null;
}

router.post('/register', async (req, res, next) => {
  try {
    if (!process.env.DATABASE_URL) return res.status(503).json({ error: { code: 'DB_NOT_CONFIGURED', message: 'PostgreSQL sozlanmagan.' } });
    const { username, email, password } = req.body;
    const validationError = validateCredentials(username, email, password);
    if (validationError) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: validationError } });

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await db.query(
      `INSERT INTO users (username, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, username, email, role`,
      [username.trim(), email.trim().toLowerCase(), passwordHash]
    );
    const user = result.rows[0];
    res.status(201).json({ user, token: signToken(user) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: { code: 'CONFLICT', message: 'Username yoki email band.' } });
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    if (!process.env.DATABASE_URL) return res.status(503).json({ error: { code: 'DB_NOT_CONFIGURED', message: 'PostgreSQL sozlanmagan.' } });
    const login = String(req.body.login || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!login || !password) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Login va parol kerak.' } });

    const result = await db.query(
      'SELECT id, username, email, password_hash, role FROM users WHERE LOWER(email) = $1 OR LOWER(username) = $2',
      [login, login]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Login yoki parol noto‘g‘ri.' } });
    }
    res.json({
      user: { id: user.id, username: user.username, email: user.email, role: user.role },
      token: signToken(user)
    });
  } catch (error) {
    next(error);
  }
});

router.post('/owner/setup', async (req, res, next) => {
  try {
    if (!process.env.DATABASE_URL) return res.status(503).json({ error: { code: 'DB_NOT_CONFIGURED', message: 'PostgreSQL sozlanmagan.' } });
    const setupToken = req.get('x-owner-setup-token');
    if (!process.env.OWNER_SETUP_TOKEN || setupToken !== process.env.OWNER_SETUP_TOKEN) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Owner setup token noto‘g‘ri.' } });
    }
    const ownerCount = await db.query("SELECT 1 FROM users WHERE role = 'owner' LIMIT 1");
    if (ownerCount.rows[0]) return res.status(409).json({ error: { code: 'OWNER_EXISTS', message: 'Owner akkaunt allaqachon mavjud.' } });

    const { username, email, password } = req.body;
    const validationError = validateCredentials(username, email, password);
    if (validationError) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: validationError } });
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await db.query(
      `INSERT INTO users (username, email, password_hash, role)
       VALUES ($1, $2, $3, 'owner')
       RETURNING id, username, email, role`,
      [username.trim(), email.trim().toLowerCase(), passwordHash]
    );
    res.status(201).json({ user: result.rows[0], token: signToken(result.rows[0]) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: { code: 'CONFLICT', message: 'Username yoki email band.' } });
    next(error);
  }
});

router.get('/me', authRequired, currentUser, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
