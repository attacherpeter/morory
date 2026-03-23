// routes/accidents.js — حوادث و تقارير
const router = require('express').Router();
const db     = require('../db');
const auth   = require('../middleware/auth');

const genRef = () => 'RPT-' + Date.now().toString().slice(-6);

// GET /accidents — my accidents
router.get('/', auth, async (req, res) => {
  const { rows } = await db.query(
    `SELECT a.*, v.make, v.model, v.plate_number
     FROM accidents a
     JOIN vehicles v ON v.id = a.vehicle_id
     WHERE a.user_id = $1
     ORDER BY a.created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

// GET /accidents/:id — single accident with photos
router.get('/:id', auth, async (req, res) => {
  const { rows } = await db.query(
    `SELECT a.*, v.make, v.model, v.plate_number
     FROM accidents a
     JOIN vehicles v ON v.id = a.vehicle_id
     WHERE a.id = $1 AND a.user_id = $2`,
    [req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Accident not found' });

  const { rows: photos } = await db.query(
    `SELECT * FROM accident_photos WHERE accident_id = $1 ORDER BY uploaded_at`,
    [req.params.id]
  );
  res.json({ ...rows[0], photos });
});

// POST /accidents — report new accident
router.post('/', auth, async (req, res) => {
  const {
    vehicle_id, latitude, longitude, location_desc,
    description, fault_percent, damage_amount,
    other_party_plate, police_report_no, accident_at
  } = req.body;

  if (!vehicle_id) return res.status(400).json({ error: 'vehicle_id required' });

  try {
    const { rows } = await db.query(
      `INSERT INTO accidents
         (user_id, vehicle_id, ref_number, status, latitude, longitude,
          location_desc, description, fault_percent, damage_amount,
          other_party_plate, police_report_no, accident_at)
       VALUES ($1,$2,$3,'submitted',$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        req.user.id, vehicle_id, genRef(),
        latitude, longitude, location_desc, description,
        fault_percent, damage_amount, other_party_plate,
        police_report_no, accident_at || new Date()
      ]
    );
    // Auto-create notification
    await db.query(
      `INSERT INTO notifications (user_id, title, body, type, related_id)
       VALUES ($1, $2, $3, 'accident_update', $4)`,
      [req.user.id,
       'تم استلام بلاغ الحادث',
       'رقم البلاغ: ' + rows[0].ref_number + ' — سيتم مراجعته خلال 24 ساعة',
       rows[0].id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to report accident' });
  }
});

// PATCH /accidents/:id/status — update status
router.patch('/:id/status', auth, async (req, res) => {
  const { status } = req.body;
  const valid = ['draft','submitted','under_review','under_investigation','resolved','closed'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const { rows } = await db.query(
    `UPDATE accidents SET status = $1 WHERE id = $2 AND user_id = $3 RETURNING *`,
    [status, req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Accident not found' });
  res.json(rows[0]);
});

// POST /accidents/:id/photos — add photo URLs
router.post('/:id/photos', auth, async (req, res) => {
  const { url, type, file_size_kb, mime_type } = req.body;
  if (!url) return res.status(400).json({ error: 'url required' });

  // Verify accident belongs to user
  const { rows: acc } = await db.query(
    `SELECT id FROM accidents WHERE id = $1 AND user_id = $2`,
    [req.params.id, req.user.id]
  );
  if (!acc[0]) return res.status(404).json({ error: 'Accident not found' });

  const { rows } = await db.query(
    `INSERT INTO accident_photos (accident_id, url, type, file_size_kb, mime_type)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.params.id, url, type || 'other', file_size_kb, mime_type]
  );
  res.status(201).json(rows[0]);
});

module.exports = router;
