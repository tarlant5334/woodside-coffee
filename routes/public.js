const express = require('express');
const { body, validationResult } = require('express-validator');
const fs = require('fs');
const path = require('path');
const db = require('../db');

// public/img/hero klasörüne atılan fotoğraflar ana sayfa slider'ında otomatik görünür
const HERO_DIR = path.join(__dirname, '..', 'public', 'img', 'hero');
function heroImages() {
  try {
    return fs.readdirSync(HERO_DIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
  } catch (e) {
    return [];
  }
}
const router = express.Router();

router.get('/', (req, res) => {
  const featured = db
    .prepare('SELECT * FROM menu_items WHERE available = 1 ORDER BY id DESC LIMIT 3')
    .all();
  const events = db
    .prepare(`${EVENT_SQL} WHERE e.date >= date('now','localtime') ORDER BY e.date, e.time LIMIT 3`)
    .all();
  res.render('index', { title: 'Ana Sayfa', featured, events, heroImages: heroImages() });
});

router.get('/menu', (req, res) => {
  const q = (req.query.q || '').trim();
  const items = q
    ? db
        .prepare('SELECT * FROM menu_items WHERE available = 1 AND name LIKE ? ORDER BY category, name')
        .all(`%${q}%`)
    : db.prepare('SELECT * FROM menu_items WHERE available = 1 ORDER BY category, name').all();
  const grouped = {};
  items.forEach((i) => (grouped[i.category] = grouped[i.category] || []).push(i));
  res.render('menu', { title: 'Menü', grouped, q });
});

router.get('/hakkimizda', (req, res) => res.render('about', { title: 'Hakkımızda' }));

router.get('/iletisim', (req, res) =>
  res.render('contact', { title: 'İletişim', errors: [], old: {} })
);

router.post(
  '/iletisim',
  body('name').trim().isLength({ min: 2 }).withMessage('Ad en az 2 karakter olmalı.'),
  body('email').trim().isEmail().withMessage('Geçerli bir e-posta girin.'),
  body('body').trim().isLength({ min: 10 }).withMessage('Mesaj en az 10 karakter olmalı.'),
  (req, res) => {
    const errors = validationResult(req).array();
    if (errors.length) return res.status(400).render('contact', { title: 'İletişim', errors, old: req.body });
    db.prepare('INSERT INTO messages (name, email, body) VALUES (?, ?, ?)').run(
      req.body.name, req.body.email, req.body.body
    );
    req.session.flash = 'Mesajınız alındı, teşekkürler!';
    res.redirect('/iletisim');
  }
);

router.get('/rezervasyon', (req, res) =>
  res.render('reservation', { title: 'Rezervasyon', errors: [], old: {} })
);

router.post(
  '/rezervasyon',
  body('name').trim().isLength({ min: 2 }).withMessage('Ad en az 2 karakter olmalı.'),
  body('phone').trim().matches(/^[0-9+\s()-]{10,15}$/).withMessage('Geçerli bir telefon girin.'),
  body('date').isISO8601().withMessage('Geçerli bir tarih seçin.')
    .custom((v) => new Date(v) >= new Date(new Date().toDateString()))
    .withMessage('Geçmiş bir tarih seçilemez.'),
  body('time').matches(/^\d{2}:\d{2}$/).withMessage('Saat seçin.'),
  body('guests').isInt({ min: 1, max: 20 }).withMessage('Kişi sayısı 1-20 arasında olmalı.'),
  (req, res) => {
    const errors = validationResult(req).array();
    if (errors.length) return res.status(400).render('reservation', { title: 'Rezervasyon', errors, old: req.body });
    const { name, phone, date, time, guests, note } = req.body;
    db.prepare(
      'INSERT INTO reservations (name, phone, date, time, guests, note) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(name, phone, date, time, Number(guests), note || '');
    req.session.flash = 'Rezervasyon talebiniz alındı. Sizi arayıp onaylayacağız.';
    res.redirect('/rezervasyon');
  }
);

// --- Etkinlikler ---
const EVENT_SQL = `
  SELECT e.*, e.capacity - COALESCE((SELECT SUM(guests) FROM event_registrations r WHERE r.event_id = e.id), 0) AS remaining
  FROM events e`;

router.get('/etkinlikler', (req, res) => {
  const events = db.prepare(`${EVENT_SQL} WHERE e.date >= date('now','localtime') ORDER BY e.date, e.time`).all();
  res.render('events', { title: 'Etkinlikler', events });
});

router.get('/etkinlikler/:id', (req, res) => {
  const event = db.prepare(`${EVENT_SQL} WHERE e.id = ?`).get(req.params.id);
  if (!event) return res.status(404).render('404', { title: 'Etkinlik bulunamadı' });
  res.render('event-detail', { title: event.title, event, errors: [], old: {} });
});

router.post(
  '/etkinlikler/:id/rezervasyon',
  body('name').trim().isLength({ min: 2 }).withMessage('Ad en az 2 karakter olmalı.'),
  body('phone').trim().matches(/^[0-9+\s()-]{10,15}$/).withMessage('Geçerli bir telefon girin.'),
  body('guests').isInt({ min: 1, max: 10 }).withMessage('Kişi sayısı 1-10 arasında olmalı.'),
  (req, res) => {
    const event = db.prepare(`${EVENT_SQL} WHERE e.id = ?`).get(req.params.id);
    if (!event) return res.status(404).render('404', { title: 'Etkinlik bulunamadı' });
    const errors = validationResult(req).array();
    const guests = Number(req.body.guests);
    if (!errors.length && guests > event.remaining) {
      errors.push({ msg: event.remaining > 0 ? `Bu etkinlikte yalnızca ${event.remaining} kişilik yer kaldı.` : 'Bu etkinlik dolu.' });
    }
    if (errors.length) return res.status(400).render('event-detail', { title: event.title, event, errors, old: req.body });
    // Kontenjan kontrolü ve kayıt aynı işlemde yapılır (aşırı rezervasyonu önler)
    const save = db.transaction(() => {
      const left = db.prepare(`SELECT capacity - COALESCE((SELECT SUM(guests) FROM event_registrations WHERE event_id = ?), 0) AS r FROM events WHERE id = ?`).get(event.id, event.id).r;
      if (guests > left) return false;
      db.prepare('INSERT INTO event_registrations (event_id, name, phone, guests) VALUES (?, ?, ?, ?)').run(event.id, req.body.name, req.body.phone, guests);
      return true;
    });
    if (!save()) {
      return res.status(400).render('event-detail', { title: event.title, event, errors: [{ msg: 'Yer kalmadı, lütfen tekrar deneyin.' }], old: req.body });
    }
    req.session.flash = 'Etkinlik kaydınız alındı. Görüşmek üzere!';
    res.redirect(`/etkinlikler/${event.id}`);
  }
);

module.exports = router;
