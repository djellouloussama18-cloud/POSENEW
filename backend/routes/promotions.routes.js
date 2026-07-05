const express = require('express');
const { getDb, saveDb } = require('../database/db');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM promotions WHERE user_id = ? ORDER BY id DESC');
    stmt.bind(['default']);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/active', async (req, res) => {
  try {
    const db = await getDb();
    const now = new Date().toISOString();
    const stmt = db.prepare(
      `SELECT * FROM promotions WHERE user_id = ? AND active = 1 AND start_date <= ? AND end_date >= ? ORDER BY id DESC`
    );
    stmt.bind(['default', now, now]);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM promotions WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let row = null;
    if (stmt.step()) row = stmt.getAsObject();
    stmt.free();
    if (!row) return res.status(404).json({ success: false, error: 'Promotion not found' });
    res.json(row);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name_ar, name_en, type, value, applies_to, target_id, start_date, end_date, active } = req.body;
    const db = await getDb();
    const result = db.run(
      `INSERT INTO promotions (name_ar, name_en, type, value, applies_to, target_id, start_date, end_date, active, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name_ar, name_en, type, value, applies_to, target_id || null, start_date, end_date, active !== undefined ? active : 1, 'default']
    );
    const newId = result.lastInsertRowid || result.lastID;
    const responseData = {
      id: newId,
      name_ar: name_ar || '',
      name_en: name_en || '',
      type, value, applies_to,
      target_id: target_id || null,
      start_date, end_date,
      active: active !== undefined ? active : 1,
      user_id: 'default'
    };
    res.status(201).json({ success: true, data: responseData, message: 'تمت الإضافة بنجاح' });
    setImmediate(() => { try { saveDb(); } catch (e) {} });
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { name_ar, name_en, type, value, applies_to, target_id, start_date, end_date, active } = req.body;
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM promotions WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let existing = null;
    if (stmt.step()) existing = stmt.getAsObject();
    stmt.free();
    if (!existing) return res.status(404).json({ success: false, error: 'Promotion not found' });

    db.run(
      `UPDATE promotions SET name_ar=?, name_en=?, type=?, value=?, applies_to=?, target_id=?, start_date=?, end_date=?, active=?, updated_at=CURRENT_TIMESTAMP
       WHERE id=? AND user_id=?`,
      [
        name_ar ?? existing.name_ar, name_en ?? existing.name_en,
        type ?? existing.type, value ?? existing.value,
        applies_to ?? existing.applies_to, target_id !== undefined ? target_id : existing.target_id,
        start_date ?? existing.start_date, end_date ?? existing.end_date,
        active !== undefined ? active : existing.active,
        req.params.id, 'default'
      ]
    );

    const responseData = {
      id: Number(req.params.id),
      name_ar: name_ar ?? existing.name_ar,
      name_en: name_en ?? existing.name_en,
      type: type ?? existing.type,
      value: value ?? existing.value,
      applies_to: applies_to ?? existing.applies_to,
      target_id: target_id !== undefined ? target_id : existing.target_id,
      start_date: start_date ?? existing.start_date,
      end_date: end_date ?? existing.end_date,
      active: active !== undefined ? active : existing.active,
      user_id: 'default'
    };
    res.json({ success: true, data: responseData, message: 'تم التحديث بنجاح' });
    setImmediate(() => { try { saveDb(); } catch (e) {} });
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM promotions WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let row = null;
    if (stmt.step()) row = stmt.getAsObject();
    stmt.free();
    if (!row) return res.status(404).json({ success: false, error: 'Promotion not found' });
    db.run('DELETE FROM promotions WHERE id = ? AND user_id = ?', [req.params.id, 'default']);
    res.json({ success: true, data: { id: Number(req.params.id) }, message: 'تم الحذف بنجاح' });
    setImmediate(() => { try { saveDb(); } catch (e) {} });
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
