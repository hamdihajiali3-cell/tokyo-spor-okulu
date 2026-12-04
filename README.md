# Tokyo Spor Okulu

Hedef alan adı: https://tokyosporokulu.com.tr/ (DNS ve Cloudflare aktivasyonu tamamlandığında). `www.tokyosporokulu.com.tr` da aynı Worker'a yönlendirilir.

## Özel alan adı kurulumu
Cloudflare hesabında yalnızca `tokyosporokulu.com.tr` alanını ekleyin; Turkticaret panelinde Cloudflare tarafından bu alan için atanan iki nameserver'ı kaydedin. Alanın Cloudflare durumunun Active olduğunu doğrulayın. Ardından Tokyo Worker'ı mevcut güvenli dağıtım yapılandırmasıyla dağıtın; `wrangler.toml` içindeki iki custom domain route bu Worker'a bağlanır. `workers.dev` adresi açık kalır. Cloudflare otomatik DNS kayıtları ve TLS sertifikaları oluşturur. Alan aktif olmadan custom domain dağıtımı başarısız olabilir; bu durumda mevcut çalışan Worker'ı değiştirmeyin. Hamdi Photography alanına veya Worker'ına dokunmayın. HTTPS ve `/api/status` canlı olarak doğrulanmadan kurulum tamamlanmış sayılmaz.
Türkçe, duyarlı kulüp web sitesi ve Cloudflare Worker altyapısı.

## Statik önizleme
GitHub Pages: Settings → Pages → Deploy from a branch → main / (root) → Save. Bu modda WhatsApp ve yerel kural tabanlı sesli/yazılı asistan çalışır; API, galeri yönetimi ve kayıt veritabanı çalışmaz.

## Cloudflare kurulumu (henüz dağıtılmadı)
1. `npm install` ve `npm run check`.
2. `npx wrangler login`.
3. `npx wrangler d1 create tokyo-spor-okulu-db` ve çıkan gerçek database_id değerini wrangler.toml dosyasına yazın.
4. `npx wrangler d1 migrations apply tokyo-spor-okulu-db --remote`.
5. `npx wrangler secret put ADMIN_TOKEN` (en az 32 karakter rastgele, güçlü anahtar) ve `npx wrangler secret put RATE_SECRET` (ayrı rastgele güçlü anahtar). Anahtarları GitHub'a veya sohbete yazmayın.
6. `npm run deploy`.
7. Canlı ortamda /api/status, /admin.html ve kayıt/galeri işlevlerini test edin; yetkili olmayan erişimin 401 döndürdüğünü kontrol edin.
8. AI_ENABLED ancak model erişimi, veri aktarımı ve yanıt kalitesi kontrol edildikten sonra etkinleştirilir. Kayıt yalnızca WhatsApp üzerinden yapılır.
9. Kulübün onaylı gerçek fotoğraf/video bağlantılarını yönetim ekranından ekleyin. Fotoğraflarda öğrenci ve özellikle çocukların yayın izinlerini kontrol edin.
## Durum
- Yönetim paneli erişim anahtarıyla korunur; anahtar tarayıcıda kalıcı tutulmaz. Cloudflare Access, düzenli anahtar değişimi ve yetki ayrımı üretim için önerilir.
- Yeni başvurular yalnızca WhatsApp üzerinden alınır; web kayıt API'si kapalıdır. Eski kayıt yönetimi ve galeri bağlantısı ekleme/silme kodu korunur. Üyelik ödemeleri, kullanıcı hesapları ve R2 dosya yükleme henüz uygulanmadı.
- Gerçek API, D1, AI ve dağıtım doğrulaması henüz yapılmadı. GitHub Pages sunucu değildir.
- İletişim ve logo kullanıcı tarafından sağlanmıştır. Kulüp onayı gereklidir.

## Tokyo sesli arayüzü
Hamdi Photography'deki orijinal Nur projeksiyon görseli ve hareket stili Tokyo adına uyarlandı. Türkçe tek dil, şeffaf pencere, görsele dokunarak konuşma ve yazılı alternatif. Fotoğrafçılık sunucusuna bağlantı yoktur. Hamdi Photography'deki Gemini Live ses motoru, otomatik açılış ve mikrofon işleme Tokyo'ya uyarlandı. Canlı dağıtım yapılmadı; canlı ses yoksa yalnızca yazılı sohbet kullanılabilir.



## Gemini Live (Nur ile aynı ses mimarisi)
- Cloudflare Worker, D1 ve RATE_SECRET kurulduktan sonra ayrı Google Gemini API anahtarı için `npx wrangler secret put GEMINI_API_KEY` kullanın. Anahtarı GitHub'a yazmayın.
- Model erişimini ve hesap koşullarını doğrulayın. GEMINI_MODEL desteklenen canlı ses modeli olmalıdır. Hesap koşulları ve olası ücretler doğrulanmadan GEMINI_FREE_TIER_CONFIRMED ve LIVE_ENABLED değerlerini true yapmayın.
- Kullanıcı açık rıza ve 18 yaş onayı verdikten sonra tek kullanımlık kısa ömürlü token ile canlı Türkçe ses görüşmesi başlar; ilk açılışta rıza, aynı oturumda sonraki açılışlarda otomatik başlangıç. Gerçek cihazda izin, ses, kapanış ve gecikme testleri gereklidir.

### Tokyo erkek sesi
Gemini Live speechConfig içinde Charon erkek sesi açıkça seçilir. Türkçe, sakin, samimi ve doğal konuşma talimatı kullanılır. Azure ve cihazın robotik sesine geçiş kapalıdır. Canlı ortamda ses kalitesi doğrulanmalıdır.

## Termux / terminal üzerinden tek komutla kurulum
Depoyu klonladıktan sonra `bash scripts/deploy-tokyo.sh` çalıştırın. Komut kulüp onayını ve ücretsiz katman koşullarını sorar, yalnızca Tokyo deposunda çalışır, D1 oluşturur veya var olanı kullanır, şemayı uygular, Gemini anahtarını Wrangler'ın gizli isteminden alır ve Charon canlı sesini açar. Yerel Cloudflare yapılandırması Git dışında tutulur. Canlı test zorunludur; anahtarları sohbete göndermeyin.

## Ziyaretçi kapasitesi ve canlı ses kotası
Statik sayfa, CSS ve JS Cloudflare Assets üzerinden sunulur; canlı ses kotası normal ziyaretçi ve WhatsApp bağlantılarını sınırlamaz. Tam ekran yerleşim mobil ve masaüstünde tarayıcı alanını kullanır.
İsteğe bağlı olarak mevcut yerel Wrangler yapılandırmasının [vars] bölümüne LIVE_SESSIONS_PER_IP_HOUR ve LIVE_SESSIONS_PER_DAY eklenebilir (varsayılanlar sırasıyla 60 ve 10000). Bu değerler token alma denemelerini sınırlar; eşzamanlı Gemini oturum kapasitesi değildir. Bu uygulama sınırları Google kotasını artırmaz. Kota yetersizse canlı görüşme reddedilebilir; statik site ve WhatsApp çalışmaya devam eder. Google AI Studio proje kotası ve ücret koşullarını kontrol edin. Sınırsız ses veya ücretli plana otomatik geçiş yapılmaz.

## Canlı ses bekleme sırası
D1 `0002_live_queue.sql` migration'ını **deploy öncesinde** uygulayın (`npx wrangler d1 migrations apply tokyo-spor-okulu-db --remote --config wrangler.local.toml`). Varsayılan en fazla 5 etkin ses rezervasyonu, 200 bekleyen kayıt, 180 saniye bekleme ve 240 saniye rezervasyon süresi vardır. Kullanıcılar sırayla alınır; görüşme bittiğinde/iptal edildiğinde istemci `/api/live-release` çağırır, ulaşılamazsa rezervasyon kendiliğinden sona erer. Mikrofon beklerken ses göndermeden devre dışı kalır. Bu kapasite sınırlaması Google dakika/gün kotasını artırmaz; sağlayıcı kotası ayrıca izlenmelidir. Statik site ve WhatsApp etkilenmez. Node 22+ ile `npm run check` SQLite sıra testlerini de çalıştırır.

### KVKK ve yayın onayı

`kvkk.html` inceleme taslağıdır. Veri sorumlusu, veri işlemenin amaç ve araçlarını fiilen belirleyen gerçek veya tüzel kişidir. Alan adı ve GitHub hesabı tek başına bu sıfatı belirlemez. Veri toplama anındaki metin, madde 10 kapsamındaki kimlik, amaçlar, alıcılar ve aktarım amaçları, toplama yöntemi, somut hukuki sebep ve madde 11 haklarını içermelidir. Açık rıza gereken akışlarda aydınlatma ve rıza ayrı sunulur. [Kanun](https://www.kvkk.gov.tr/Icerik/6649/Personal-Data-Protection-Law) · [Aydınlatma Tebliği](https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig)

- Veri sorumlusunu, varsa temsilciyi ve başvuru kanalını doğrulayın. Barındırma, hız sınırı kayıtları, WhatsApp, eski D1 kayıtları, galeri ve her asistan modu için veri türü, amaç, madde 5/6 şartı, erişim ve saklama süresini belgeleyin.
- Çocukların üstün yararını, yaşa uygun bilgilendirmeyi ve veli/vasi yetkisini akış bazında değerlendirin. Kimlik, fotoğraf ve sağlık verilerini ilk temasta istemeyin. Sağlık verileri için güncel madde 6 şartını ayrıca belirleyin. [Eğitim kurumunda çocukların özel nitelikli verileri hakkında Kurul kararı](https://www.kvkk.gov.tr/Icerik/6894/2020-255)
- Cloudflare, WhatsApp/Meta, Gemini ve harici galeri için sözleşme taraflarını, hesap katmanını, saklama ve model iyileştirme koşullarını, ülkeleri ve sonraki aktarımları doğrulayın. Düzenli yurt dışı aktarımı için madde 5/6 şartına ek olarak madde 9 kapsamında yeterlilik kararı veya uygun güvenceyi değerlendirin. Standart sözleşme seçilirse Kuruma beş iş günü içinde bildirin. Arızi istisnaları düzenli aktarımların dayanağı olarak kullanmayın. [Yurt dışına aktarım](https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim) · [Standart sözleşmeler](https://www.kvkk.gov.tr/Icerik/8170/Yurt-Disina-Kisisel-Veri-Aktariminda-Kullanilacak-Standart-Sozlesmelerde-Dikkat-Edilmesi-Gereken-Hususlara-Iliskin-Kamuoyu-Duyurusu)
- Taslak tamamlanıp onaylanana ve üretim yapılandırması doğrulanana kadar bu dalı dağıtmayın. Yeni kurulumda AI, TTS ve Live kapalıdır. Cihazdaki Türkçe soru-cevap ve hazır sesler bu servislerden bağımsızdır.

Google Gemini API koşulları, 18 yaş altına yönelik veya 18 yaş altının erişmesi muhtemel bir sitede API kullanımını kısıtlar. Bu sitedeki yaş beyan kutusu tek başına hizmetin uygunluğunu doğrulamaz. Gemini Live ve TTS ayarlarını kapalı tutun. WhatsApp hesabı için hangi sözleşmenin uygulandığını ve Workers AI hesabının geçerli koşullarını ayrıca doğrulayın. [Gemini API koşulları](https://aistudio.google.com/docs/terms) · [Workers AI veri kullanımı](https://developers.cloudflare.com/workers-ai/platform/data-usage/) · [WhatsApp veri işleme koşulları](https://www.whatsapp.com/legal/business-data-processing-terms)

### Başvuru sürecinin doğrulanması

Türkiye Karate Federasyonu, Şehitkamil/Gaziantep'teki kulübü **TOKYO DÖVÜŞ OKULU SPOR KULÜBÜ** adıyla listeliyor. Bu adı kuruluş belgesiyle karşılaştırın. Verilen bilgiye göre WhatsApp kayıt başvurularını kulüp yönetimi yürütür ve başvuru verileriyle ilgili kararları alır. Kayıt mesajları, sitede yer alan +90 546 769 58 53 numaralı WhatsApp hattında kulüp tarafındaki ilgili kişiye ulaşır. Bu numaranın KVKK başvuruları için de kullanıldığı doğrulanmamıştır. Alan adı desteği, alan adının korunması ve yenilenmesiyle sınırlıdır. Yayımdan önce kulübün tam resmî unvanını ve KVKK başvuru adresini doğrulayın. Barındırma ve ziyaret ölçümlerinden kimin sorumlu olduğunu ayrıca belirleyin. [Federasyonun kulüp listesi](https://karate.gov.tr/kulupler.php?page=20)

- **İlk WhatsApp teması.** Sitede WhatsApp'a geçişten önce kısa, amaca özgü bilgilendirme ve onaylı ayrıntılı metnin bağlantısını gösterin. Sitenin dışından doğrudan WhatsApp'a gelenlere kişisel ayrıntı istemeden önce aynı bağlantıyı gönderin. İlk soruyu branş ve genel kayıt koşullarıyla sınırlayın. Hangi hesap türünün kullanıldığını, kimlerin hesaba ve bağlı cihazlara eriştiğini, dışa aktarma ve yedekleme ayarlarını teyit edin. [WhatsApp Business App koşulları](https://www.whatsapp.com/legal/WhatsApp-Terms-for-WhatsApp-Business-App)
- **Çocuk başvuruları.** İlk teması veli veya vasi yapsın. Çocuğun kimlik numarası, sağlık bilgisi, doğum tarihi veya fotoğrafını ilk mesajda istemeyin. Kayıtta gerçekten gerekli alanları, temsil yetkisi kontrolünü ve varsa sağlık verisi için ayrı işleme şartını belirleyin. Tamamlanmayan taleplerin ve kesin kayıtların saklama sürelerini ayrı belirleyin.
- **Hak başvuruları.** Veri sorumlusunun kontrol ettiği bir resmî başvuru adresini ve uygulanabilir yöntemleri doğrulayın. Takipten sorumlu kişiyi belirleyin. Kanunun 13. maddesi uyarınca başvurular en kısa sürede ve en geç 30 gün içinde sonuçlandırılır. [KVKK hak ve yükümlülükler rehberi](https://www.kvkk.gov.tr/SharedFolderServer/CMSFiles/8662692a-80ff-49a8-9ce9-7aca5b69ccd7.pdf#page=14)
- **Site ölçümleri.** Canlı sitede Cloudflare performans kodu gözlemlendi. Cloudflare bunu sayfa yükleme zamanlamasını ölçen bir hizmet olarak belgeliyor. Hesaptaki etkin ayarları, kullanım amacını, saklamayı ve varsa yurt dışı aktarımını doğrulayın. [Cloudflare Web Analytics veri toplama](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/)

İlk temas için taslak metin (köşeli parantezler doldurulup onaylandıktan sonra kullanılacak):

> Kayıt koşulları hakkında bilgi almak için ilgilendiğiniz branşı yazabilirsiniz. Çocuk başvurularında veli veya vasi iletişime geçmelidir. İlk mesajınızda kimlik, sağlık bilgisi veya fotoğraf paylaşmayın. Başvuru bilgilerini [doğrulanmış veri sorumlusu] değerlendirir. Kişisel verilerinizin işlenmesi, alıcılar ve başvuru haklarınız hakkında bilgi: [onaylı aydınlatma metni bağlantısı].
