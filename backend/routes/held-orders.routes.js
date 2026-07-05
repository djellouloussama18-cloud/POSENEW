const express = require('express');
const { getDb, saveDb } = require('../database/db');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const type = req.query.type || 'hold';
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM held_orders WHERE type = ? AND user_id = ? ORDER BY created_at DESC');
    stmt.bind([type, 'default']);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('[held-orders.GET] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM held_orders WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let row = null;
    if (stmt.step()) row = stmt.getAsObject();
    stmt.free();
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });
    res.json({ success: true, data: row });
  } catch (err) {
    console.error('[held-orders.GET/:id] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { type, cart_data, customer_id, note } = req.body;
    if (!cart_data) return res.status(400).json({ success: false, error: 'cart_data is required' });

    const db = await getDb();
    const result = db.run(
      `INSERT INTO held_orders (type, cart_data, customer_id, note, user_id) VALUES (?, ?, ?, ?, ?)`,
      [type || 'hold', JSON.stringify(cart_data), customer_id || null, note || null, 'default']
    );
    const newId = result.lastInsertRowid || result.lastID;

    res.status(201).json({
      success: true,
      data: { id: newId, type: type || 'hold', cart_data, customer_id: customer_id || null, note: note || null, user_id: 'default' },
      message: type === 'draft' ? 'تم حفظ المسودة' : 'تم تعليق الطلب'
    });

    setImmediate(() => {
      try { saveDb(); } catch (e) { console.error('[held-orders.POST] saveDb failed:', e.message); }
    });
  } catch (err) {
    console.error('[held-orders.POST] Error:', err.message);
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM held_orders WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let row = null;
    if (stmt.step()) row = stmt.getAsObject();
    stmt.free();
    if (!row) return res.status(404).json({ success: false, error: 'Not found' });

    db.run('DELETE FROM held_orders WHERE id = ?', [req.params.id]);

    let parsed = null;
    try { parsed = JSON.parse(row.cart_data || '{}'); } catch (e) {}

    res.json({ success: true, data: { id: Number(req.params.id), cart_data: parsed, type: row.type } });

    setImmediate(() => {
      try { saveDb(); } catch (e) { console.error('[held-orders.DELETE] saveDb failed:', e.message); }
    });
  } catch (err) {
    console.error('[held-orders.DELETE] Error:', err.message);
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
