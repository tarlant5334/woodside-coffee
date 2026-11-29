const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const db = require('../db');
const router = express.Router();

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_HASH = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin123', 10);

function requireAdmin(req, res, next) {
  if (req.session.isAdmin) return next();
  res.redirect('/admin/giris');
}

// --- Giriş / Çıkış ---
router.get('/giris', (req, res) =>
  res.render('admin/login', { title: 'Admin Girişi', error: null })
);
// Brute-force koruması: aynı IP'den 15 dakikada en fazla 5 hatalı deneme
const WINDOW = 15 * 60 * 1000, MAX_TRIES = 5;
const attempts = new Map();
function entryFor(ip) {
  const now = Date.now();
  let e = attempts.get(ip);
  if (!e || now - e.first > WINDOW) { e = { count: 0, first: now }; attempts.set(ip, e); }
  return e;
}

router.post('/giris', (req, res) => {
  const entry = entryFor(req.ip);
  if (entry.count >= MAX_TRIES) {
    return res.status(429).render('admin/login', { title: 'Admin Girişi', error: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' });
  }
  const { username, password } = req.body;
  if (username === ADMIN_USER && bcrypt.compareSync(password || '', ADMIN_HASH)) {
    attempts.delete(req.ip);
    // Oturum sabitleme saldırılarına karşı yeni oturum kimliği üret
    return req.session.regenerate(() => {
      req.session.isAdmin = true;
      res.redirect('/admin');
    });
  }
  entry.count++;
  res.status(401).render('admin/login', { title: 'Admin Girişi', error: 'Kullanıcı adı veya şifre hatalı.' });
});
router.post('/cikis', (req, res) => req.session.destroy(() => res.redirect('/')));

router.use(requireAdmin);

// --- Panel ---
router.get('/', (req, res) => {
  const stats = {
    menu: db.prepare('SELECT COUNT(*) c FROM menu_items').get().c,
    pending: db.prepare("SELECT COUNT(*) c FROM reservations WHERE status = 'Bekliyor'").get().c,
    messages: db.prepare('SELECT COUNT(*) c FROM messages').get().c,
    events: db.prepare("SELECT COUNT(*) c FROM events WHERE date >= date('now','localtime')").get().c,
  };
  res.render('admin/dashboard', { title: 'Yönetim Paneli', stats });
});

// --- Menü CRUD ---
const menuRules = [
  body('name').trim().isLength({ min: 2 }).withMessage('Ürün adı en az 2 karakter olmalı.'),
  body('category').trim().notEmpty().withMessage('Kategori gerekli.'),
  body('price').isFloat({ min: 0 }).withMessage('Geçerli bir fiyat girin.'),
];

router.get('/menu', (req, res) => {
  const items = db.prepare('SELECT * FROM menu_items ORDER BY category, name').all();
  res.render('admin/menu-list', { title: 'Menü Yönetimi', items });
});
router.get('/menu/yeni', (req, res) =>
  res.render('admin/menu-form', { title: 'Yeni Ürün', item: { available: 1 }, errors: [], action: '/admin/menu/yeni' })
);
router.post('/menu/yeni', menuRules, (req, res) => {
  const errors = validationResult(req).array();
  if (errors.length)
    return res.status(400).render('admin/menu-form', { title: 'Yeni Ürün', item: { ...req.body, available: req.body.available ? 1 : 0 }, errors, action: '/admin/menu/yeni' });
  const { name, category, description, price } = req.body;
  db.prepare('INSERT INTO menu_items (name, category, description, price, available) VALUES (?, ?, ?, ?, ?)')
    .run(name, category, description || '', Number(price), req.body.available ? 1 : 0);
  req.session.flash = 'Ürün eklendi.';
  res.redirect('/admin/menu');
});
router.get('/menu/:id/duzenle', (req, res) => {
  const item = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(req.params.id);
  if (!item) return res.redirect('/admin/menu');
  res.render('admin/menu-form', { title: 'Ürünü Düzenle', item, errors: [], action: `/admin/menu/${item.id}/duzenle` });
});
router.post('/menu/:id/duzenle', menuRules, (req, res) => {
  const errors = validationResult(req).array();
  const action = `/admin/menu/${req.params.id}/duzenle`;
  if (errors.length)
    return res.status(400).render('admin/menu-form', { title: 'Ürünü Düzenle', item: { ...req.body, id: req.params.id, available: req.body.available ? 1 : 0 }, errors, action });
  const { name, category, description, price } = req.body;
  db.prepare('UPDATE menu_items SET name=?, category=?, description=?, price=?, available=? WHERE id=?')
    .run(name, category, description || '', Number(price), req.body.available ? 1 : 0, req.params.id);
  req.session.flash = 'Ürün güncellendi.';
  res.redirect('/admin/menu');
});
router.post('/menu/:id/sil', (req, res) => {
  db.prepare('DELETE FROM menu_items WHERE id = ?').run(req.params.id);
  req.session.flash = 'Ürün silindi.';
  res.redirect('/admin/menu');
});

// --- Rezervasyonlar ---
router.get('/rezervasyonlar', (req, res) => {
  const rows = db.prepare('SELECT * FROM reservations ORDER BY date DESC, time DESC').all();
  res.render('admin/reservations', { title: 'Rezervasyonlar', rows });
});
router.post('/rezervasyonlar/:id/durum', (req, res) => {
  const status = ['Bekliyor', 'Onaylandı', 'İptal'].includes(req.body.status) ? req.body.status : 'Bekliyor';
  db.prepare('UPDATE reservations SET status = ? WHERE id = ?').run(status, req.params.id);
  res.redirect('/admin/rezervasyonlar');
});
router.post('/rezervasyonlar/:id/sil', (req, res) => {
  db.prepare('DELETE FROM reservations WHERE id = ?').run(req.params.id);
  res.redirect('/admin/rezervasyonlar');
});

// --- Mesajlar ---
router.get('/mesajlar', (req, res) => {
  const rows = db.prepare('SELECT * FROM messages ORDER BY id DESC').all();
  res.render('admin/messages', { title: 'Mesajlar', rows });
});
router.post('/mesajlar/:id/sil', (req, res) => {
  db.prepare('DELETE FROM messages WHERE id = ?').run(req.params.id);
  res.redirect('/admin/mesajlar');
});

// --- Etkinlikler CRUD ---
const eventRules = [
  body('title').trim().isLength({ min: 3 }).withMessage('Başlık en az 3 karakter olmalı.'),
  body('date').isISO8601().withMessage('Geçerli bir tarih seçin.'),
  body('time').matches(/^\d{2}:\d{2}$/).withMessage('Saat seçin.'),
  body('capacity').isInt({ min: 1, max: 500 }).withMessage('Kontenjan 1-500 arasında olmalı.'),
  body('price').isFloat({ min: 0 }).withMessage('Geçerli bir ücret girin (ücretsiz için 0).'),
];
const EV_LIST = `SELECT e.*, COALESCE((SELECT SUM(guests) FROM event_registrations r WHERE r.event_id = e.id), 0) AS taken FROM events e ORDER BY e.date DESC, e.time DESC`;

router.get('/etkinlikler', (req, res) =>
  res.render('admin/event-list', { title: 'Etkinlik Yönetimi', events: db.prepare(EV_LIST).all() })
);
router.get('/etkinlikler/yeni', (req, res) =>
  res.render('admin/event-form', { title: 'Yeni Etkinlik', event: { price: 0, capacity: 20 }, errors: [], action: '/admin/etkinlikler/yeni' })
);
router.post('/etkinlikler/yeni', eventRules, (req, res) => {
  const errors = validationResult(req).array();
  if (errors.length)
    return res.status(400).render('admin/event-form', { title: 'Yeni Etkinlik', event: req.body, errors, action: '/admin/etkinlikler/yeni' });
  const { title, description, date, time, capacity, price } = req.body;
  db.prepare('INSERT INTO events (title, description, date, time, capacity, price) VALUES (?, ?, ?, ?, ?, ?)')
    .run(title, description || '', date, time, Number(capacity), Number(price));
  req.session.flash = 'Etkinlik eklendi.';
  res.redirect('/admin/etkinlikler');
});
router.get('/etkinlikler/:id/duzenle', (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.redirect('/admin/etkinlikler');
  res.render('admin/event-form', { title: 'Etkinliği Düzenle', event, errors: [], action: `/admin/etkinlikler/${event.id}/duzenle` });
});
router.post('/etkinlikler/:id/duzenle', eventRules, (req, res) => {
  const errors = validationResult(req).array();
  const action = `/admin/etkinlikler/${req.params.id}/duzenle`;
  if (errors.length)
    return res.status(400).render('admin/event-form', { title: 'Etkinliği Düzenle', event: { ...req.body, id: req.params.id }, errors, action });
  const { title, description, date, time, capacity, price } = req.body;
  db.prepare('UPDATE events SET title=?, description=?, date=?, time=?, capacity=?, price=? WHERE id=?')
    .run(title, description || '', date, time, Number(capacity), Number(price), req.params.id);
  req.session.flash = 'Etkinlik güncellendi.';
  res.redirect('/admin/etkinlikler');
});
router.post('/etkinlikler/:id/sil', (req, res) => {
  db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  req.session.flash = 'Etkinlik ve kayıtları silindi.';
  res.redirect('/admin/etkinlikler');
});
router.get('/etkinlikler/:id/kayitlar', (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.redirect('/admin/etkinlikler');
  const rows = db.prepare('SELECT * FROM event_registrations WHERE event_id = ? ORDER BY id DESC').all(event.id);
  res.render('admin/event-regs', { title: 'Etkinlik Kayıtları', event, rows });
});
router.post('/etkinlikler/:id/kayitlar/:rid/sil', (req, res) => {
  db.prepare('DELETE FROM event_registrations WHERE id = ? AND event_id = ?').run(req.params.rid, req.params.id);
  res.redirect(`/admin/etkinlikler/${req.params.id}/kayitlar`);
});

module.exports = router;
