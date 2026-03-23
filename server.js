// ═══════════════════════════════════════════════════
//  Morory مروري — Backend API Server
//  Node.js + Express + PostgreSQL
// ═══════════════════════════════════════════════════

require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const app     = express();

app.use(cors({ origin: '*' }));
app.use(express.json());

// ── Routes ──
app.use('/auth',          require('./routes/auth'));
app.use('/users',         require('./routes/users'));
app.use('/vehicles',      require('./routes/vehicles'));
app.use('/accidents',     require('./routes/accidents'));
app.use('/claims',        require('./routes/claims'));
app.use('/notifications', require('./routes/notifications'));
app.use('/upload',        require('./routes/upload'));

app.get('/', (req, res) => res.json({ status: 'Morory API running ✅' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🛡️  Morory API → http://localhost:${PORT}`));