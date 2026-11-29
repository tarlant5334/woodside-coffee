// Kafe bilgileri: burayı müşteriden aldığın gerçek bilgilerle doldur.
// Boş bırakılan alanlar sitede gösterilmez. İstersen .env ile de geçersiz kılabilirsin.
module.exports = {
  name: process.env.CAFE_NAME || 'Woodside Coffee',
  address: process.env.CAFE_ADDRESS || 'Yar Sk. No:13/A, 34450 Sarıyer/İstanbul',
  phone: process.env.CAFE_PHONE || '0501 161 81 90',
  email: process.env.CAFE_EMAIL || '',
  instagram: process.env.CAFE_INSTAGRAM || '', // tam bağlantı: https://instagram.com/...
  // Google Maps > Paylaş > Haritayı yerleştir ile aldığın src değeriyle değiştirebilirsin
  mapEmbedUrl: process.env.MAP_EMBED_URL || 'https://www.google.com/maps?q=Woodside%20Coffee%20Yar%20Sk.%20No%3A13%2FA%20Sar%C4%B1yer%20%C4%B0stanbul&output=embed',
  directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=Woodside%20Coffee%20Yar%20Sk.%20No%3A13%2FA%20Sar%C4%B1yer%20%C4%B0stanbul',
  // Kapanış saati ve günler müşteriden öğrenilince güncellenecek
  hours: [{ days: 'Açılış saati', time: '11:00' }],
  // Hakkımızda sayfası metni (taslak). Müşteriden alınan gerçek hikâyeyle değiştir.
  about: [
    'Woodside Coffee, kahve ve şurup kültürünü sıcak bir ortamda buluşturan bir kafedir.',
    'Özenle seçilmiş çekirdekler ve günlük hazırlanan içeceklerle misafirlerimizi gün boyu ağırlıyoruz.',
    'Canlı müzik, karaoke ve tematik geceler gibi etkinliklerle de bir araya geliyoruz.',
  ],
};
