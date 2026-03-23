// routes/auth.js — Register & Login
const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const db      = require('../db');

const SECRET = process.env.JWT_SECRET || 'morory_secret';
const sign   = (user) => jwt.sign(
  { id: user.id, email: user.email, name: user.full_name },
  SECRET,
  { expiresIn: '30d' }
);

// ── POST /auth/register ──────────────────────────────
router.post('/register', async (req, res) => {
  const { full_name, email, phone, national_id, password, lang } = req.body;

  if (!full_name || !email || !phone || !password)
    return res.status(400).json({ error: 'full_name, email, phone, password are required' });

  try {
    const password_hash = await bcrypt.hash(password, 10);
    const { rows } = await db.query(
      `INSERT INTO users (full_name, email, phone, national_id, password_hash, lang)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, full_name, email, phone, national_id, lang, created_at`,
      [full_name, email, phone, national_id || null, password_hash, lang || 'ar']
    );
    const user  = rows[0];
    const token = sign(user);
    res.status(201).json({ user, token });
  } catch (err) {
    if (err.code === '23505') {
      // unique violation — figure out which field
      const detail = err.detail || '';
      if (detail.includes('email'))       return res.status(409).json({ error: 'Email already registered' });
      if (detail.includes('phone'))       return res.status(409).json({ error: 'Phone already registered' });
      if (detail.includes('national_id')) return res.status(409).json({ error: 'National ID already registered' });
    }
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// ── POST /auth/login ─────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, phone, password } = req.body;

  if (!password || (!email && !phone))
    return res.status(400).json({ error: 'email or phone + password required' });

  try {
    const field = email ? 'email' : 'phone';
    const value = email || phone;
    const { rows } = await db.query(
      `SELECT * FROM users WHERE ${field} = $1 AND is_active = TRUE`,
      [value]
    );
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'User not found' });

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ error: 'Wrong password' });

    const token = sign(user);
    const { password_hash, ...safeUser } = user;
    res.json({ user: safeUser, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

module.exports = router;
