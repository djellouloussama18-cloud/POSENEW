const express = require('express');
const { getDb, saveDb } = require('../database/db');
const path = require('path');
const multer = require('multer');
const fs = require('fs');

const router = express.Router();

const uploadsDir = path.join(__dirname, '..', '..', 'uploads', 'products');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `bundle-${Date.now()}${ext}`;
    cb(null, name);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

function getBundleItems(db, bundleId) {
  const stmt = db.prepare('SELECT * FROM bundle_items WHERE bundle_id = ?');
  stmt.bind([bundleId]);
  const items = [];
  while (stmt.step()) items.push(stmt.getAsObject());
  stmt.free();
  return items;
}

router.get('/', async (req, res) => {
  try {
    console.log('[bundles.GET] Fetching bundles...');
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM bundles WHERE user_id = ? ORDER BY id DESC');
    stmt.bind(['default']);
    const bundles = [];
    while (stmt.step()) {
      const b = stmt.getAsObject();
      b.items = getBundleItems(db, b.id);
      bundles.push(b);
    }
    stmt.free();
    console.log('[bundles.GET] Found', bundles.length, 'bundles');
    res.json(bundles);
  } catch (err) {
    console.error('[bundles.GET] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    console.log('[bundles.GET/:id] Fetching bundle', req.params.id);
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM bundles WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let bundle = null;
    if (stmt.step()) {
      bundle = stmt.getAsObject();
      bundle.items = getBundleItems(db, bundle.id);
    }
    stmt.free();
    if (!bundle) {
      return res.status(404).json({ success: false, error: 'Bundle not found' });
    }
    res.json(bundle);
  } catch (err) {
    console.error('[bundles.GET/:id] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', upload.single('image'), async (req, res) => {
  try {
    if (req.body.id !== undefined) {
      return res.status(400).json({ success: false, error: 'Use PUT to update an existing bundle' });
    }
    console.log('[bundles.POST] Request body:', req.body);
    const { name_ar, name_en, price } = req.body;
    let items = [];
    try {
      items = JSON.parse(req.body.items || '[]');
    } catch (e) {
      items = [];
    }

    let image_url = null;
    if (req.file) {
      image_url = `/uploads/products/${req.file.filename}`;
      console.log('[bundles.POST] Image uploaded:', image_url);
    }

    const db = await getDb();
    console.log('[bundles.POST] Inserting bundle...');
    db.run(
      `INSERT INTO bundles (name_ar, name_en, price, image_url, user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [name_ar || null, name_en || null, price || 0, image_url, 'default']
    );
    const rowidResult = db.exec("SELECT last_insert_rowid() AS id");
    const newId = Number(rowidResult[0].values[0][0]);

    if (items.length > 0) {
      for (const item of items) {
        db.run('INSERT INTO bundle_items (bundle_id, product_id, quantity) VALUES (?, ?, ?)',
          [newId, item.product_id, item.quantity || 1]);
      }
    }

    const readStmt = db.prepare('SELECT * FROM bundles WHERE id = ?');
    readStmt.bind([newId]);
    const inserted = readStmt.getAsObject();
    readStmt.free();
    inserted.items = getBundleItems(db, inserted.id);

    console.log('[bundles.POST] Sending success response before saveDb');
    res.status(201).json({ success: true, data: inserted, message: 'تمت الإضافة بنجاح' });

    setImmediate(() => {
      try { saveDb(); } catch (e) { console.error('[bundles.POST] Save failed:', e.message); }
    });
  } catch (err) {
    console.error('[bundles.POST] Error:', err.message);
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id', upload.single('image'), async (req, res) => {
  try {
    console.log('[bundles.PUT] Updating bundle', req.params.id, 'body:', req.body);
    const { name_ar, name_en, price } = req.body;
    let items = [];
    try {
      items = JSON.parse(req.body.items || '[]');
    } catch (e) {
      items = [];
    }

    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM bundles WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let existing = null;
    if (stmt.step()) existing = stmt.getAsObject();
    stmt.free();
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Bundle not found' });
    }

    let image_url = existing.image_url;
    if (req.file) {
      if (existing.image_url) {
        const oldPath = path.join(uploadsDir, path.basename(existing.image_url));
        try { fs.unlinkSync(oldPath); } catch (e) {}
      }
      image_url = `/uploads/products/${req.file.filename}`;
    } else if (req.body.image_url === '' || req.body.image_url === null) {
      if (existing.image_url) {
        const oldPath = path.join(uploadsDir, path.basename(existing.image_url));
        try { fs.unlinkSync(oldPath); } catch (e) {}
      }
      image_url = '';
    }

    const mergedNameAr = name_ar ?? existing.name_ar;
    const mergedNameEn = name_en ?? existing.name_en;
    const mergedPrice = price ?? existing.price;

    db.run(
      `UPDATE bundles SET name_ar = ?, name_en = ?, price = ?, image_url = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`,
      [mergedNameAr, mergedNameEn, mergedPrice, image_url, req.params.id, 'default']
    );

    db.run('DELETE FROM bundle_items WHERE bundle_id = ?', [req.params.id]);
    if (items.length > 0) {
      for (const item of items) {
        db.run('INSERT INTO bundle_items (bundle_id, product_id, quantity) VALUES (?, ?, ?)',
          [req.params.id, item.product_id, item.quantity || 1]);
      }
    }

    const responseData = {
      id: Number(req.params.id),
      name_ar: mergedNameAr,
      name_en: mergedNameEn,
      price: mergedPrice,
      image_url: image_url || '',
      items: items,
      user_id: 'default'
    };

    console.log('[bundles.PUT] Sending success response before saveDb');
    res.json({ success: true, data: responseData, message: 'تم التحديث بنجاح' });

    setImmediate(() => {
      try { saveDb(); } catch (e) { console.error('[bundles.PUT] Save failed:', e.message); }
    });
  } catch (err) {
    console.error('[bundles.PUT] Error:', err.message);
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    console.log('[bundles.DELETE] Deleting bundle', req.params.id);
    const db = await getDb();
    const stmt = db.prepare('SELECT * FROM bundles WHERE id = ? AND user_id = ?');
    stmt.bind([req.params.id, 'default']);
    let bundle = null;
    if (stmt.step()) bundle = stmt.getAsObject();
    stmt.free();
    if (!bundle) {
      return res.status(404).json({ success: false, error: 'Bundle not found' });
    }

    if (bundle.image_url) {
      const oldPath = path.join(uploadsDir, path.basename(bundle.image_url));
      try { fs.unlinkSync(oldPath); } catch (e) {}
    }

    db.run('DELETE FROM bundle_items WHERE bundle_id = ?', [req.params.id]);
    db.run('DELETE FROM bundles WHERE id = ? AND user_id = ?', [req.params.id, 'default']);

    console.log('[bundles.DELETE] Sending success response before saveDb');
    res.json({ success: true, data: { id: Number(req.params.id) }, message: 'تم الحذف بنجاح' });

    setImmediate(() => {
      try { saveDb(); } catch (e) { console.error('[bundles.DELETE] Save failed:', e.message); }
    });
  } catch (err) {
    console.error('[bundles.DELETE] Error:', err.message);
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
