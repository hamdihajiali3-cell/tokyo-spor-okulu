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
D1 `0002_live_queue.sql` migration'ını **deploy öncesinde** uygulayın (`npx wrangler d1 migrations apply tokyo-spor-okulu-db --remote --config wrangler.local.toml`). Yapılandırılan sınır 8 etkin ses rezervasyonudur. LIVE_CONCURRENT belirtilmezse 5 kullanılır. En fazla 200 bekleyen kayıt olabilir, bekleme süresi 180 saniye ve rezervasyon süresi 240 saniyedir. Kullanıcılar sırayla alınır; görüşme bittiğinde/iptal edildiğinde istemci `/api/live-release` çağırır, ulaşılamazsa rezervasyon kendiliğinden sona erer. Mikrofon beklerken ses göndermeden devre dışı kalır. Bu kapasite sınırlaması Google dakika/gün kotasını artırmaz; sağlayıcı kotası ayrıca izlenmelidir. Statik site ve WhatsApp etkilenmez. Node 22+ ile `npm run check` SQLite sıra testlerini de çalıştırır.

### 18+ kapalı beta canlı ses erişimi

Canlı token uç noktası KVKK bilgilendirmesinin okunduğunu,
18+ koşullarının kabulünü, ses aktarımı onayını ve kişisel beta erişim
kodunu sunucuda kontrol eder. Yalnızca yaşı kulüp tarafından önceden
doğrulanmış kişilere ayrı kod verin; kodu paylaşmayın.

Her onaylı yetişkin için 32 rastgele bayttan oluşan 64 karakterlik küçük
harfli hex kod üretin. Örneğin yerel güvenli terminalde
`node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
Kodun SHA-256 hex özetini, virgülle ayrılmış en fazla 100 özet içeren
`BETA_ADULT_HASHES` Worker secret'ına ekleyin. Ham kodu veya Gemini
anahtarını depoya koymayın. Erişimi kaldırmak için ilgili özeti secret'tan
çıkarın. Kullanıcıya https://tokyosporokulu.com.tr/#beta=KOD biçimindeki özel davet bağlantısını güvenli özel kanaldan iletin. Kodu elle girmek gerekmez. Kod ve
onaylar Gemini token isteğine aktarılmaz ve uygulama veritabanına yazılmaz. Özel davet bağlantısı açıldığında imzalı, HttpOnly oturum çerezi 24 saat boyunca kodu tekrar girme gereğini kaldırır; onaylar her görüşmede alınır.

Yayın öncesinde kulübün KVKK metnini ve Google veri işleme koşullarını
onaylaması, gerçek D1 bağlamasının ve Worker secret'larının yapılandırılması
gerekir. `LIVE_ENABLED` ve `GEMINI_FREE_TIER_CONFIRMED` yalnızca bu
kontrollerden sonra dağıtım yapılandırmasında etkinleştirilmelidir.
