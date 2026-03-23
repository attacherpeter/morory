const router = require('express').Router();
const db     = require('../db');
const auth   = require('../middleware/auth');

router.get('/me', auth, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT id, full_name, email, phone, national_id, avatar_url, lang, is_verified, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

router.put('/me', auth, async (req, res) => {
  const { full_name, phone, lang, avatar_url } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE users SET
         full_name  = COALESCE($1, full_name),
         phone      = COALESCE($2, phone),
         lang       = COALESCE($3, lang),
         avatar_url = COALESCE($4, avatar_url)
       WHERE id = $5
       RETURNING id, full_name, email, phone, national_id, lang, avatar_url`,
      [full_name, phone, lang, avatar_url, req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

module.exports = router;