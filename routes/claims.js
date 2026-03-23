const router = require('express').Router();
const db     = require('../db');
const auth   = require('../middleware/auth');

const genRef = () => 'CLM-' + Date.now().toString().slice(-6);

router.get('/', auth, async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.*, a.ref_number AS accident_ref, a.location_desc
     FROM insurance_claims c
     JOIN accidents a ON a.id = c.accident_id
     WHERE c.user_id = $1
     ORDER BY c.created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

router.get('/:id', auth, async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.*, a.ref_number AS accident_ref, a.location_desc
     FROM insurance_claims c
     JOIN accidents a ON a.id = c.accident_id
     WHERE c.id = $1 AND c.user_id = $2`,
    [req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Claim not found' });
  res.json(rows[0]);
});

router.post('/', auth, async (req, res) => {
  const { accident_id, insurer_name, policy_number, claimed_amount } = req.body;
  if (!accident_id) return res.status(400).json({ error: 'accident_id required' });
  try {
    const { rows } = await db.query(
      `INSERT INTO insurance_claims
         (accident_id, user_id, claim_ref, insurer_name, policy_number, claimed_amount, status, submitted_at)
       VALUES ($1,$2,$3,$4,$5,$6,'submitted',NOW())
       RETURNING *`,
      [accident_id, req.user.id, genRef(), insurer_name, policy_number, claimed_amount]
    );
    await db.query(
      `INSERT INTO notifications (user_id, title, body, type, related_id)
       VALUES ($1, $2, $3, 'claim_update', $4)`,
      [req.user.id, 'تم تقديم المطالبة', 'رقم المطالبة: ' + rows[0].claim_ref, rows[0].id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit claim' });
  }
});

module.exports = router;