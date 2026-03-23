const router = require('express').Router();
const db     = require('../db');
const auth   = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  const { rows } = await db.query(
    `SELECT * FROM notifications WHERE user_id = $1 ORDER BY sent_at DESC LIMIT 50`,
    [req.user.id]
  );
  res.json(rows);
});

router.get('/unread-count', auth, async (req, res) => {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE`,
    [req.user.id]
  );
  res.json({ count: parseInt(rows[0].count) });
});

router.patch('/read-all', auth, async (req, res) => {
  await db.query(
    `UPDATE notifications SET is_read = TRUE WHERE user_id = $1`,
    [req.user.id]
  );
  res.json({ ok: true });
});

router.patch('/:id/read', auth, async (req, res) => {
  await db.query(
    `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`,
    [req.params.id, req.user.id]
  );
  res.json({ ok: true });
});

module.exports = router;