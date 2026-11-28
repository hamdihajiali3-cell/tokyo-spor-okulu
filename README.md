# Tokyo Spor Okulu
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
Hamdi Photography'deki orijinal Nur projeksiyon görseli ve hareket stili Tokyo adına uyarlandı. Türkçe tek dil, şeffaf pencere, görsele dokunarak konuşma ve yazılı alternatif. Fotoğrafçılık sunucusuna bağlantı yoktur. Hamdi Photography'deki Gemini Live ses motoru, otomatik açılış ve mikrofon işleme Tokyo'ya uyarlandı. Canlı dağıtım yapılmadı; tarayıcı ses tanıma ve sentezi yedek olarak kullanılır.


## Doğal Türkçe ses (Azure Neural TTS)
- Azure Speech kaynağı oluşturun. `npx wrangler secret put AZURE_SPEECH_KEY` ile anahtarı, `npx wrangler secret put AZURE_SPEECH_REGION` ile bölgeyi (ör. westeurope) tanımlayın. Anahtarları depoya yazmayın.
- D1 ve RATE_SECRET hazırken TTS_ENABLED değerini true yapın. Varsayılan ses tr-TR-AhmetNeural; bölgede destekleniyorsa tr-TR-Aydın:MAI-Voice-2 HD veya kadın sesi seçilebilir. Kullanım ücrete tabi olabilir. Canlıda ses kalitesi, izin, gecikme ve mobil oynatma test edilmelidir.
- Hizmet kapalıysa veya başarısızsa tarayıcının mevcut Türkçe doğal/Neural sesi tercih edilir. Her cihazda ses kalitesi aynı olmayabilir. Azure'a yalnızca asistan cevap metni gönderilir; API anahtarı sunucuda kalır.

## Gemini Live (Nur ile aynı ses mimarisi)
- Cloudflare Worker, D1 ve RATE_SECRET kurulduktan sonra ayrı Google Gemini API anahtarı için `npx wrangler secret put GEMINI_API_KEY` kullanın. Anahtarı GitHub'a yazmayın.
- Model erişimini ve hesap koşullarını doğrulayın. GEMINI_MODEL desteklenen canlı ses modeli olmalıdır. Hesap koşulları ve olası ücretler doğrulanmadan GEMINI_FREE_TIER_CONFIRMED ve LIVE_ENABLED değerlerini true yapmayın.
- Kullanıcı açık rıza ve 18 yaş onayı verdikten sonra tek kullanımlık kısa ömürlü token ile canlı Türkçe ses görüşmesi başlar; ilk açılışta rıza, aynı oturumda sonraki açılışlarda otomatik başlangıç. Gerçek cihazda izin, ses, kapanış ve gecikme testleri gereklidir.
