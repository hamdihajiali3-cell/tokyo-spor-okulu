# Kişisel veri ihlali müdahale planı

Bu teknik plan, işletme tarafından atanacak olay sorumlusu ve yedeğiyle uygulanır. Gerçek isim, özel iletişim kanalı ve erişim listeleri erişim kontrollü işletme kayıtlarında tutulur. Gizli değerler, kişisel kayıtlar ve ham ses bu depoya eklenmez.

## Görevler

| Görev | Sorumluluk |
| --- | --- |
| Veri sorumlusu veya yetkilendirdiği kişi | Bildirim gereğini değerlendirir, karar ve bildirim zamanını kaydeder, Kurula ve ilgili kişilere yönelik bildirimi yönetir. |
| Olay sorumlusu ve yedeği | İhbarı alır, saatleri kaydeder, sağlayıcı irtibatını ve incelemeyi koordine eder. |
| Teknik müdahale yetkilisi | Kanıt bütünlüğünü korur, gerekli erişimi sınırlar, kontrollü iyileştirme ve geri dönüşü doğrular. |

## Müdahale sırası

1. İhbarı kaydet. Olay numarası, ilk belirti, öğrenme tarihi ve saati, saat dilimi, etkilenen sistem ve bildiren kanal ayrı alanlardır. Öğrenme zamanı bildirim süresinin başlangıcıdır. Olay sorumlusunu ve yedeğini hemen haberdar et.
2. Yayılımı sınırla. Yetkilendirilmiş görevli etkilenen oturumları veya anahtarları gerektiğinde iptal eder. Önce gerekli kanıtı koru. Sınırlandırmanın kapsamı, zamanı ve geri dönüş yolu kaydedilir.
3. Kanıtı erişim kontrollü bir konumda sakla. Worker sürüm ve dağıtım kimliği, Ray ID, ilgili zaman aralığı, takma adlı olay referansı, kaynak ve dosya özeti yeterli olduğunda ham yükleri ekleme. Kopyayı, erişen kişiyi, aktarımı ve saklama süresini kaydet. Terminal çıktısı, GitHub, genel kanallar veya e-posta ile anahtar ya da kişisel kayıt paylaşma.
4. Kapsamı belirle. Etkilenen veri türleri, kişi grupları, sistemler, yetkisiz alıcılar, alınan önlemler ve bilinmeyenler yazılır. Bildirim gereğini veri sorumlusu değerlendirir. Sağlayıcıya iç olay numarası ve gerekli teknik referanslarla, onaylanmış destek kanalından ulaş.
5. Bildirim gerektiren ihlalde veri sorumlusu, ihlali öğrenir öğrenmez ve en geç **72 saat içinde** Kurula bildirir. Eksik bilgiler ilk bildirimi geciktirmez ve sonradan tamamlanır. Süre aşılırsa gerekçesi kaydedilir. Etkilenen kişiler belirlenince ilgili kişilere makul olan en kısa sürede uygun yöntemle bilgi verilir.
6. Geri yüklemeyi doğrula. Sağlık ve uygun yetki denetimlerini yap; düzeltme, kalan risk, bildirim kanıtı ve kapanış kararı kaydedilir. Kanıtlar, onaylı takvim ve varsa hukuki saklama talimatı uyarınca korunur veya imha edilir.

## İlk olay kaydı

- Olay numarası, belirti zamanı, öğrenme zamanı ve saat dilimi
- Bildiren kanal, koordinatör, yetkili veri sorumlusu ve yedek
- Etkilenen alan adı, dağıtım kimliği, veri kategorileri ve kişi grupları
- Alınan önlem, erişim kapsamı, kanıt konumu, kayıt sahibi ve eksik kanıt
- Kurula bildirim değerlendirmesi, son süre, ilk ve ek bildirim zamanları, ilgili kişi bildirim zamanları
- İyileştirme, geri dönüş doğrulaması, kontrol sahibi ve kapanış tarihi

## İşletme içi hazırlık

Yürürlüğe almadan önce görevli isimlerini ve mesai dışı kanalı doğrula. Cloudflare, GitHub ve fiilen kullanılan sağlayıcıların güvenli irtibatlarını kayda al. Denetim, WAF ve uygulama günlüğüne kimlerin hangi süreyle eriştiğini test et. Gerçek kişisel veri kullanmadan masa başı tatbikatı yap; birincil sorumluya ulaşılamamasını, sağlayıcı gecikmesini ve eksik ilk bildirimin sonradan tamamlanmasını dene. Tatbikat, gerçek bir Kurul veya müşteri bildirimi göndermeden yürütülür.

[KVKK Kurulu 2019/10 bildirim usulü](https://www.kvkk.gov.tr/Icerik/5362/Veri-Ihlali-Bildirimi)
