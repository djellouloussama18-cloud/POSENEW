const express = require('express');
const { getDb, saveDb } = require('../database/db');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    console.log('[suppliers.GET] Fetching suppliers...');
    const db = await getDb();
    const search = req.query.search || '';
    let stmt;
    if (search.trim()) {
      const pattern = `%${search.trim()}%`;
      stmt = db.prepare('SELECT * FROM suppliers WHERE user_id = ? AND (name LIKE ? OR phone LIKE ?) ORDER BY id DESC');
      stmt.bind(['default', pattern, pattern]);
    } else {
      stmt = db.prepare('SELECT * FROM suppliers WHERE user_id = ? ORDER BY id DESC');
      stmt.bind(['default']);
    }
    const suppliers = [];
    while (stmt.step()) suppliers.push(stmt.getAsObject());
    stmt.free();
    console.log('[suppliers.GET] Found', suppliers.length, 'suppliers');
    res.json(suppliers);
  } catch (err) {
    console.error('[suppliers.GET] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    console.log('[suppliers.GET/:id] Fetching supplier', req.params.id);
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM suppliers WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let supplier = null;
    if (stmt.step()) supplier = stmt.getAsObject();
    stmt.free();
    if (!supplier) {
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }
    res.json(supplier);
  } catch (err) {
    console.error('[suppliers.GET/:id] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    console.log('[suppliers.POST] Request body:', req.body);
    const { name, phone, email, address, notes } = req.body;
    if (!name) {
      console.log('[suppliers.POST] Missing name');
      return res.status(400).json({ success: false, error: 'Supplier name is required' });
    }

    const db = await getDb();
    console.log('[suppliers.POST] Inserting supplier...');
    const result = db.run(
      'INSERT INTO suppliers (name, phone, email, address, notes, user_id) VALUES (?, ?, ?, ?, ?, ?)',
      [name, phone, email, address, notes, 'default']
    );
    const newId = result.lastInsertRowid || result.lastID;
    console.log('[suppliers.POST] Supplier inserted, ID:', newId);

    const responseData = {
      id: newId,
      name: name || '',
      phone: phone || '',
      email: email || '',
      address: address || '',
      notes: notes || '',
      user_id: 'default'
    };

    console.log('[suppliers.POST] Sending success response before saveDb');
    res.status(201).json({ success: true, data: responseData, message: 'تمت الإضافة بنجاح' });

    setImmediate(() => {
      try {
        saveDb();
        console.log('[suppliers.POST] Database saved to disk');
      } catch (e) {
        console.error('[suppliers.POST] Save failed (data is in memory):', e.message);
      }
    });
  } catch (err) {
    console.error('[suppliers.POST] Error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
});

router.put('/:id', async (req, res) => {
  try {
    console.log('[suppliers.PUT] Updating supplier', req.params.id, 'body:', req.body);
    const { name, phone, email, address, notes } = req.body;
    const db = await getDb();

    const stmt = db.prepare('SELECT * FROM suppliers WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let existing = null;
    if (stmt.step()) existing = stmt.getAsObject();
    stmt.free();
    if (!existing) {
      console.log('[suppliers.PUT] Supplier not found');
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }

    const mergedName = name || existing.name;
    const mergedPhone = phone || existing.phone;
    const mergedEmail = email || existing.email;
    const mergedAddress = address || existing.address;
    const mergedNotes = notes || existing.notes;

    console.log('[suppliers.PUT] Updating supplier in DB...');
    db.run(
      `UPDATE suppliers SET
        name = ?, phone = ?, email = ?, address = ?,
        notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?`,
      [mergedName, mergedPhone, mergedEmail, mergedAddress, mergedNotes, req.params.id, 'default']
    );

    const responseData = {
      id: Number(req.params.id),
      name: mergedName,
      phone: mergedPhone,
      email: mergedEmail,
      address: mergedAddress,
      notes: mergedNotes,
      user_id: 'default'
    };

    console.log('[suppliers.PUT] Sending success response before saveDb');
    res.json({ success: true, data: responseData, message: 'تم التحديث بنجاح' });

    setImmediate(() => {
      try {
        saveDb();
        console.log('[suppliers.PUT] Database saved to disk');
      } catch (e) {
        console.error('[suppliers.PUT] Save failed (data is in memory):', e.message);
      }
    });
  } catch (err) {
    console.error('[suppliers.PUT] Error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
});

router.delete('/:id', async (req, res) => {
  try {
    console.log('[suppliers.DELETE] Deleting supplier', req.params.id);
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM suppliers WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let supplier = null;
    if (stmt.step()) supplier = stmt.getAsObject();
    stmt.free();
    if (!supplier) {
      console.log('[suppliers.DELETE] Supplier not found');
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }

    db.run('UPDATE products SET supplier_id = NULL WHERE supplier_id = ?', [req.params.id]);
    db.run('DELETE FROM suppliers WHERE id = ? AND user_id = ?', [req.params.id, 'default']);

    console.log('[suppliers.DELETE] Sending success response before saveDb');
    res.json({ success: true, data: { id: Number(req.params.id) }, message: 'تم الحذف بنجاح' });

    setImmediate(() => {
      try {
        saveDb();
        console.log('[suppliers.DELETE] Database saved to disk');
      } catch (e) {
        console.error('[suppliers.DELETE] Save failed (data is in memory):', e.message);
      }
    });
  } catch (err) {
    console.error('[suppliers.DELETE] Error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
});

module.exports = router;
