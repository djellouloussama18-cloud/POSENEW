const express = require('express');
const router = express.Router();
const { getDb, saveDb } = require('../database/db');
const { authMiddleware } = require('../middleware/auth');

router.post('/open', authMiddleware, async (req, res) => {
  try {
    const { opening_amount, notes } = req.body;
    const user_id = req.user.id;
    if (!opening_amount) {
      return res.status(400).json({ success: false, error: 'Opening amount is required' });
    }

    const db = await getDb();

    const checkStmt = db.prepare(`SELECT id FROM cash_sessions WHERE user_id = ? AND status = 'open'`);
    checkStmt.bind([user_id]);
    let exists = false;
    if (checkStmt.step()) exists = true;
    checkStmt.free();

    if (exists) {
      return res.status(400).json({ success: false, error: 'يوجد جلسة مفتوحة بالفعل' });
    }

    const now = new Date().toISOString();
    db.run(
      `INSERT INTO cash_sessions (opening_amount, status, user_id, opened_at, notes) VALUES (?, 'open', ?, ?, ?)`,
      [opening_amount, user_id, now, notes || null]
    );

    const sessionId = db.exec("SELECT last_insert_rowid()")[0].values[0][0];

    res.status(201).json({ success: true, data: { id: sessionId, opening_amount, status: 'open', user_id, opened_at: now } });

    setImmediate(() => { try { saveDb(); } catch (e) {} });
  } catch (error) {
    console.error('[cash-sessions.POST/open] Error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to open cash session' });
  }
});

router.get('/current', authMiddleware, async (req, res) => {
  try {
    const user_id = req.user.id;
    const db = await getDb();
    const stmt = db.prepare(`SELECT * FROM cash_sessions WHERE status = 'open' AND user_id = ? LIMIT 1`);
    stmt.bind([user_id]);
    let session = null;
    if (stmt.step()) session = stmt.getAsObject();
    stmt.free();

    if (!session) {
      return res.status(200).json({ success: true, data: null });
    }

    res.json({ success: true, data: session });
  } catch (error) {
    console.error('[cash-sessions.GET/current] Error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to fetch current cash session' });
  }
});

router.post('/:id/close', authMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const user_id = req.user.id;
    const { closing_amount, notes } = req.body;

    if (!closing_amount && closing_amount !== 0) {
      return res.status(400).json({ success: false, error: 'Closing amount is required' });
    }

    const db = await getDb();

    const stmt = db.prepare(`SELECT * FROM cash_sessions WHERE id = ? AND status = 'open' AND user_id = ?`);
    stmt.bind([id, user_id]);
    let session = null;
    if (stmt.step()) session = stmt.getAsObject();
    stmt.free();

    if (!session) {
      return res.status(404).json({ success: false, error: 'Cash session not found or already closed' });
    }

    const now = new Date().toISOString();

    const salesStmt = db.prepare(`
      SELECT COALESCE(SUM(final_amount), 0) as expected_amount
      FROM sales
      WHERE user_id = ? AND payment_method = 'cash' AND created_at >= ? AND created_at <= ?
    `);
    salesStmt.bind([user_id, session.opened_at, now]);
    let expectedAmount = 0;
    if (salesStmt.step()) {
      expectedAmount = Number(salesStmt.getAsObject().expected_amount) || 0;
    }
    salesStmt.free();

    const difference = Number(closing_amount) - expectedAmount;

    db.run(
      `UPDATE cash_sessions 
       SET closing_amount = ?, expected_amount = ?, difference = ?, status = 'closed', closed_at = ?, notes = ?
       WHERE id = ?`,
      [closing_amount, expectedAmount, difference, now, notes || null, id]
    );

    res.json({ 
      success: true, 
      data: { 
        id, 
        closing_amount: Number(closing_amount), 
        expected_amount: expectedAmount, 
        difference, 
        status: 'closed',
        closed_at: now
      }
    });

    setImmediate(() => { try { saveDb(); } catch (e) {} });
  } catch (error) {
    console.error('[cash-sessions.POST/:id/close] Error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to close cash session' });
  }
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const user_id = req.user.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 25));
    const offset = (page - 1) * limit;

    const db = await getDb();

    const countResult = db.exec(`SELECT COUNT(*) as total FROM cash_sessions WHERE user_id = '${user_id}'`);
    const total = countResult[0] && countResult[0].values[0] ? Number(countResult[0].values[0][0]) : 0;

    const result = db.exec(`
      SELECT * FROM cash_sessions
      WHERE user_id = '${user_id}'
      ORDER BY id DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const sessions = result[0] && result[0].values.length > 0 ? 
      result[0].values.map(row => ({
        id: row[0],
        opening_amount: row[1],
        closing_amount: row[2],
        expected_amount: row[3],
        difference: row[4],
        status: row[5],
        opened_at: row[6],
        closed_at: row[7],
        user_id: row[8],
        notes: row[9]
      })) : [];

    res.json({ success: true, data: sessions, page, limit, total, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error('[cash-sessions.GET/] Error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to fetch cash sessions history' });
  }
});

module.exports = router;
