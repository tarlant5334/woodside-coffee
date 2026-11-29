require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const config = require('./config');

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.SESSION_SECRET) console.warn('UYARI: SESSION_SECRET tanımlı değil.');
if (isProd && !process.env.ADMIN_PASSWORD) console.warn('UYARI: ADMIN_PASSWORD tanımlı değil, varsayılan şifre geçerli!');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1); // Render/Railway gibi proxy arkasında

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'gelistirme-icin-gecici-anahtar',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 1000 * 60 * 60 * 8 },
  })
);

// CSRF koruması: her oturuma bir token verilir, tüm POST isteklerinde formdaki _csrf alanı kontrol edilir
app.use((req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrf;
  if (req.method === 'POST') {
    const sent = String((req.body && req.body._csrf) || '');
    const real = req.session.csrf;
    const ok = sent.length === real.length && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(real));
    if (!ok) return res.status(403).send('Geçersiz istek. Sayfayı yenileyip tekrar deneyin.');
  }
  next();
});

// Tüm view'lerde kullanılacak ortak değişkenler
app.use((req, res, next) => {
  res.locals.cafe = config;
  res.locals.cafeName = config.name;
  res.locals.isAdmin = !!req.session.isAdmin;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

app.use('/', require('./routes/public'));
app.use('/admin', require('./routes/admin'));

app.use((req, res) => res.status(404).render('404', { title: 'Sayfa bulunamadı' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Bir hata oluştu.');
});

app.listen(PORT, () => console.log(`Sunucu çalışıyor: http://localhost:${PORT}`));
