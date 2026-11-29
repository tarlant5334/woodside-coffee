const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite'); // Node.js'in yerleşik SQLite'ı: ek paket ve derleme gerekmez

// Kalıcı disk kullanan hostinglerde DB_PATH ile dosya yolu verilebilir (örn. /var/data/cafe.db)
const dbFile = process.env.DB_PATH || path.join(__dirname, 'data', 'cafe.db');
fs.mkdirSync(path.dirname(dbFile), { recursive: true });
const raw = new DatabaseSync(dbFile);
raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

// Uygulamanın geri kalanı için küçük bir sarmalayıcı: prepare / exec / transaction
const db = {
  exec: (sql) => raw.exec(sql),
  prepare: (sql) => raw.prepare(sql),
  transaction(fn) {
    return (...args) => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        const result = fn(...args);
        raw.exec('COMMIT');
        return result;
      } catch (err) {
        raw.exec('ROLLBACK');
        throw err;
      }
    };
  },
};

db.exec(`
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT DEFAULT '',
  price REAL NOT NULL,
  available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  guests INTEGER NOT NULL,
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Bekliyor',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  price REAL NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS event_registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  guests INTEGER NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Menü boşsa örnek veri ekle (gerçek menüyle sonra değiştirilecek)
const count = db.prepare('SELECT COUNT(*) AS c FROM menu_items').get().c;
if (count === 0) {
  const ins = db.prepare(
    'INSERT INTO menu_items (name, category, description, price) VALUES (?, ?, ?, ?)'
  );
  [
    ['Espresso', 'Sıcak Kahveler', 'Yoğun ve aromatik tek shot.', 70],
    ['Latte', 'Sıcak Kahveler', 'Espresso ve buharla ısıtılmış süt.', 95],
    ['Filtre Kahve', 'Sıcak Kahveler', 'Günün çekirdeğinden demleme.', 80],
    ['Iced Latte', 'Soğuk Kahveler', 'Buzlu, ferah latte.', 105],
    ['Cheesecake', 'Tatlılar', 'Ev yapımı, frambuaz soslu.', 130],
  ].forEach((r) => ins.run(...r));
}

// Etkinlik yoksa örnek etkinlikler ekle (tarihler bugüne göre)
if (db.prepare('SELECT COUNT(*) AS c FROM events').get().c === 0) {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const ev = db.prepare(
    'INSERT INTO events (title, description, date, time, capacity, price) VALUES (?, ?, ?, ?, ?, ?)'
  );
  ev.run('Cadılar Bayramı Gecesi', 'Kostümünü giy gel, temalı içecekler ve en iyi kostüm ödülü seni bekliyor.', day(10), '20:00', 40, 0);
  ev.run('Canlı Akustik Akşamı', 'Kahveni yudumlarken canlı müzik dinle.', day(17), '20:00', 30, 0);
  ev.run('Karaoke Gecesi', 'Sahne senin! Sevdiğin şarkıyı seç, arkadaşlarınla birlikte söyle.', day(24), '21:00', 25, 0);
}

module.exports = db;
