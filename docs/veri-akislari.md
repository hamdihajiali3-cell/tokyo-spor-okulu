# Tokyo Spor Okulu teknik veri akışları

Bu envanter 4 Aralık 2026 üretim denetimine ve eşitlenen kaynak sürümüne dayanır. Siteye yayımlanan hukuki aydınlatma metni değildir.

| Akış | Veri ve hedef | Teknik kontroller ve kanıt sınırı |
| --- | --- | --- |
| Kamu asistanı | Türkçe mikrofon sesi ve soru işleme cihaz içinde gerçekleşir. | Durdur mikrofonu kapatır ve görüntülenen metni temizler. Canlı Gemini, bulut AI ve TTS kapalı. Tarayıcı mikrofon izni hukuki açık rıza değerlendirmesinden ayrıdır. |
| WhatsApp başvurusu | Ziyaretçi bağlantıyı seçerse WhatsApp sabit başvuru taslağını ve varsa seçilen spor branşını alır. Ham ses ve yazılı soru taslağa konmaz. | Ziyaretçi bağlantıyı açıp mesajı kendi gönderir. Doğrudan D1 kayıt kapalı. Asistan ve branş kartı aktarılan içeriği bağlantı öncesi açıklar. |
| Yönetim, kayıt ve galeri | Worker, mevcut D1 bağlantısı üzerinden eski kayıtları, galeri ve kota tablolarını işler. Yönetim formu yetki doğrulaması ister. Galeri başlık ve bağlantıları kamuya çıkabilir. | Anonim kayıt yönetimi isteği 401, yönetim yanıtı no-store ve mikrofon kapalı. Yetkili yönetim oturumu ve eski kayıtların saklama kapsamı teyit edilmedi. |
| Harici bağlantılar ve altyapı | Cloudflare Insights isteği gözlendi. WhatsApp, Google Maps ve TikTok tıklamayla açılan bağlantılardır. | Otomatik analitik isteğini tıklamayla açılan bağlantılardan ayrı belgeleyin. Cloudflare güvenlik günlükleri ve WhatsApp Business hesabının saklama uygulaması doğrulanmadı. |
| Özel yetişkin asistanı | Mevcut yerel prototip, doğrulanmış yetişkinlere ayrı bir hizmette Charon ile görüşme olanağı sunmak üzere hazırlanmıştır. | Dağıtılmadı. Google uygunluğu, erişim yetkileri, aktarım şartları ve gerçek sağlayıcı testleri tamamlanmadan etkinleştirilmez. |

## İnceleme ve kanıt sahipliği

- D1, yönetim ve sağlayıcı panelleri için yetki listesini periyodik olarak gözden geçirin. Kimliksiz testler, yetkili işlemlerin ve denetim kayıtlarının tamamı için kanıt değildir. Eski kayıtların ve galeri bilgilerinin saklama/silme politikası işletme tarafından belirlenmelidir.
- WhatsApp dahil etkin alıcıların rolü, işleme dayanağı, alt işleyenleri, saklama süresi ve varsa yurt dışı aktarım mekanizması onaylı işletme kayıtlarıyla doğrulanmalıdır. Taslak bilgilendirme, bu onayın yerine geçmez.
- Anahtar veya yönetim erişimi değişirse, etkilenen hesapları belgeleyip salt okunur ve yetkisiz erişim testlerini tekrarlayın. Olay yönetimi için [müdahale planına](veri-ihlali.md) bakın.
