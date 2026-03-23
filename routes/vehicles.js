const router = require('express').Router();
const db     = require('../db');
const auth   = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  const { rows } = await db.query(
    `SELECT * FROM vehicles WHERE user_id = $1 ORDER BY is_primary DESC, created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

router.post('/', auth, async (req, res) => {
  const { plate_number, plate_type, make, model, year, color, vin, license_url, license_expiry, is_primary } = req.body;
  if (!plate_number || !make || !model || !year)
    return res.status(400).json({ error: 'plate_number, make, model, year required' });
  try {
    if (is_primary) {
      await db.query(`UPDATE vehicles SET is_primary = FALSE WHERE user_id = $1`, [req.user.id]);
    }
    const { rows } = await db.query(
      `INSERT INTO vehicles (user_id, plate_number, plate_type, make, model, year, color, vin, license_url, license_expiry, is_primary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [req.user.id, plate_number, plate_type, make, model, year, color, vin, license_url, license_expiry, is_primary || false]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Plate already registered' });
    console.error(err);
    res.status(500).json({ error: 'Failed to add vehicle' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  const { rowCount } = await db.query(
    `DELETE FROM vehicles WHERE id = $1 AND user_id = $2`,
    [req.params.id, req.user.id]
  );
  if (!rowCount) return res.status(404).json({ error: 'Vehicle not found' });
  res.json({ deleted: true });
});

module.exports = router;