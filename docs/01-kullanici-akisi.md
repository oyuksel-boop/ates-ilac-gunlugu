# 01 Kullanıcı akışı

Uygulama kayıt tutar. Teşhis koymaz, doz hesaplamaz, doz veya miktar önermez. Aşağıdaki bütün ekranlar bu sınırın içinde kalır.

## Ortak kurallar

- **Alt sekmeler:** Ana Sayfa, Zaman Çizelgesi, **+**, Raporlar, Ayarlar.
- **Üst çubuk:** solda aktif çocuğun avatarı, adı ve yaşı (çocuğun kendi renginde şerit), sağda "şu an kullanan" bakıcı. İkisine de dokunarak değiştirilir.
- **Sabit uyarı:** her ekranın altında, kaydırılan içeriğin sonunda değil, her zaman görünür ince bir satır olarak durur.
  - TR: "Bu uygulama tıbbi tavsiye vermez. İlaç dozları, kullanım süresi ve beslenme miktarları için doktorunuza veya eczacınıza danışın."
  - EN: "This app does not give medical advice. Ask your doctor or pharmacist about medicine doses, how long to use them, and feeding amounts."
- **Saat alanı:** varsayılan "Şimdi". Hızlı geri alma düğmeleri: 5 dk, 15 dk, 30 dk, 1 saat önce. Elle tarih ve saat de seçilir. 5 dakikadan ileri bir saat kabul edilmez.
- **Her kayıttan sonra** 10 saniye "Geri al" çubuğu çıkar.
- **Kayıt düzenleme ve silme:** kayda dokununca açılır. Değişiklik geçmişi aynı ekranda görünür (kim, ne zaman, önceki ve sonraki değer).
- **Tek el:** ana düğmeler ekranın alt üçte birinde, form panelleri alttan açılır.

## 1. İlk kurulum

Sıra, gereksinim metnindekinden bir noktada farklıdır: **ana ekrana ekleme adımı başa alındı.** iPhone'da Safari sekmesi ile ana ekrandaki uygulamanın veri alanları ayrıdır. Kurulum Safari'de yapılıp uygulama sonra eklenirse girilen bilgiler ana ekrandaki uygulamada görünmez.

| Adım | İçerik | Geçiş koşulu |
|---|---|---|
| 0. Ana ekrana ekle | Uygulama Safari sekmesinde açıldıysa çizimli üç adımlık rehber. Uygulama ana ekrandan açıldıysa bu adım görünmez | iPhone Safari'de ana yol budur. Altta küçük "Tarayıcıda devam et" bağlantısı ve veri kaybı uyarısı |
| 1. Dil | Türkçe, English | Seçim |
| 2. Ülke | Birleşik Krallık (999, NHS 111), Türkiye (112) | Seçim. Cihaz diline göre tahmin yapılmaz |
| 3. Sınırlar | Uygulamanın ne yapmadığı, dört kısa madde | "Okudum, anladım" kutusu. Onay zamanı saklanır |
| 4. Başlangıç | "Yeni günlük" veya "Yedek dosyasından başla" | İkinci telefon için yedekten başlamak, aynı çocuğun iki kez oluşmasını önler |
| 5. Çocuk | Ad, doğum tarihi, renk, avatar veya fotoğraf, isteğe bağlı kilo, alerji, kronik hastalık, özel beslenme | Ad ve doğum tarihi zorunlu |
| 6. Bakıcılar | En az bir kişi, "şu an kullanan" seçimi | En az bir ad |
| 7. İlaçlar | Calpol, Nurofen ve göz damlası şablon olarak listelenir, üçü de "Kural eksik" etiketli | Atlanabilir. Kuralı eksik ilaca doz kaydedilemez |
| 8. Uyarı eşikleri | Ateş sayılacak sıcaklık (38,0°C), idrar ve sıvı eşikleri (boş). "Bu değerleri doktorunuzla belirleyebilirsiniz" | Atlanabilir. Boş eşikte o uyarının çalışmayacağı açıkça yazar |
| 9. Hazır | Yedek parolası ve haftalık yedek hatırlatması tanıtımı | Ana Sayfa |

Yarım kalan kurulum kaldığı adımdan devam eder.

## 2. Ana Sayfa

Yukarıdan aşağıya:

1. **Etkin uyarı bantları** (en yüksek seviye üstte, en fazla ikisi açık, diğerleri "+2 uyarı").
2. **Sıradaki doz** kartı. Halka tanımlı aralığın ne kadarının geçtiğini gösterir.
   - Süre dolmadıysa: kalan süre ve "Tanımlı aralığa göre en erken 14:30".
   - Süre dolduysa: "Tanımlı aralık doldu". "Verebilirsiniz" gibi bir ifade kullanılmaz.
   - 24 saatlik maksimuma ulaşıldıysa ikinci satır: "24 saat için tanımlı maksimuma ulaşıldı". Böylece dolmuş halka tek başına izin gibi okunmaz.
   - Birden fazla ilaç varsa yana kaydırılır, ilaç adı her zaman yazılıdır.
3. **İlaç kartları**, aktif ilaçlardan otomatik: son doz saati, canlı "3 sa 12 dk önce", son 24 saatteki kayıt sayısı ve tanımlı maksimum.
4. **Son ateş:** değer, yöntem, geçen süre, varsa "ateşin 2. günü".
5. **Bugün:** toplam sıvı, öğün sayısı, son öğün, son sıvı, son bez.
6. **Son 24 saat:** sıvı, idrar ve kusma yan yana.
7. **Nötr gözlem** (yeterli kayıt varsa).

Kart boşsa "Henüz kayıt yok" ve ilgili kaydı açan düğme görünür.

## 3. Hızlı kayıt (+)

Alttan açılan panel. İlk sırada ateş ve aktif ilaçların adlarıyla doz düğmeleri, ardından göz damlası, sıvı, öğün, bez, semptom, not. Düğme yerleri sabittir, kullanıma göre yer değiştirmez. Gece alışkanlıkla basılan düğmenin yeri değişirse yanlış ilaç seçilebilir.

## 4. Doz kaydı ve onay

1. **İlaç seçilir.** Kuralı eksikse kural formu açılır.
2. **Giriş:** miktar, birim (ilaçta tanımlı birime kilitli), ölçü aracı, saat, veren kişi, not.
   - Miktar alanı **boş** gelir. Altında ebeveynin kendi girdiği kuralı gösteren "Tanımlı miktarı kullan: …" düğmesi bulunur. Kendiliğinden doldurma yapılmaz, değer yalnızca dokunulursa yazılır.
   - Göz damlasında göz seçimi ve damla sayısı vardır. Göz seçimi önceden işaretli gelmez.
3. **Onay ekranı:** çocuğun avatarı, adı, yaşı ve rengi, ilaç adı ve etken maddesi, miktar, araç, saat, veren kişi. Hepsi büyük yazı. Uyarılar seviyeye göre üstte.
   - Uyarı yok veya Dikkat: "Onayla" tek dokunuş. Dikkat varsa düğme "Uyarıyı gördüm, kaydet" olur.
   - Kritik: önce "Yine de kaydet", sonra zorunlu not ve ikinci onay. "Vazgeç" daima daha belirgin düğmedir.
4. **Kayıttan sonra:** geri al çubuğu ve ekranın en belirgin düğmesi olarak "Takvime hatırlatıcı ekle". Eklenirse tanımlı aralık dolunca iPhone Takvimi uyarır. Uygulama açıksa ayrıca ses ve bant çıkar. Belirli saatlerde verilen ilaçlarda günlük saatler bir kez girilip topluca eklenir.

Onay ekranı açıkken veri değişir veya süre sınırı geçilirse uyarılar kayıt anında bir kez daha hesaplanır. Sonuç farklıysa ekran yenilenir ve yeniden onay istenir. Çift dokunuş tek kayıt oluşturur.

## 5. Ateş

- Giriş: sıcaklık (büyük sayısal alan), yöntem (kulak, alın, koltuk altı, makat; zorunlu), saat, ölçen kişi, not.
- Grafik: 24 saat, 7 gün, hastalık dönemi. Her noktanın yöntemi şekille gösterilir, doz işaretleri aynı eksendedir. Grafiğin altında aynı veriler tablo olarak bulunur.
- Doz çevresi: "Doz öncesi 38,9°C (kulak), 2 sa sonra 37,8°C (kulak)". Yöntemler farklıysa "Ölçüm yöntemleri farklı" notu. Yorum yok.
- Hastalık dönemi: ilk ateşli ölçümde otomatik başlar, kullanıcı başlangıcı düzeltebilir ve dönemi bitirebilir. Son kaydın üzerinden 7 gün geçmişken yeni ateş girilirse "Bu aynı hastalık döneminin devamı mı?" diye sorulur. Bu yedi gün yalnızca arayüz sorusudur, klinik eşik değildir.

## 6. Semptomlar

- En üstte ayrı bir bölüm: **"Bunlardan biri var mı?"** (acil belirtiler). İşaretlendiği anda kayıt yapılır ve acil durum ekranı açılır.
- Günlük alanlar: iştah, uyku, sıvı alımı, idrar çıkışı, huzursuzluk, öksürük, burun akıntısı, kusma, ishal, iştahsızlık, emmeyi reddetme.
- Birden fazla semptom birlikte seçilir. Başlangıç zorunlu, bitiş isteğe bağlı. Süren semptomlar "devam ediyor" olarak görünür ve tek dokunuşla bitirilir.
- Metin notu ve sesli not. Mikrofon izni yalnızca kayıt düğmesine basılınca istenir.
- Bağlam notu: aşı sonrası, diş çıkarma, enfeksiyon, diğer. Yalnızca not olarak saklanır, hiçbir uyarıyı bastırmaz.

## 7. Beslenme ve Sıvı, Bez ve İdrar

- Sıvı: tür, verilen miktar ve birim, içilen miktar, saat, veren, not. Emzirmede süre ve taraf.
- Öğün: tip, yiyecekler, porsiyon, yenen miktar, yeni gıda işareti, not.
- Yeni gıda işaretli kayıtlarda "Zaman olarak yakın kayıtlar" bölümü.
- Bez: ıslak, kirli, ikisi, kuru. Islak veya ikisi seçilince idrar rengi (renk karesi ve metin) ve ıslaklık derecesi.

## 8. Zaman Çizelgesi

Üstte ortak eksenli grafik, altında saat sırasıyla liste. Filtreler: 24 saat, 7 gün, hastalık dönemi ve kayıt türleri. Saat dilimi değişen günlerde araya "Saat dilimi değişti: Londra → İstanbul" satırı girer.

## 9. İlaçlar

- Liste: aktif, pasif, süresi bitmiş. "Kural eksik" etiketi.
- Kural formu: bütün sayısal alanlar boş başlar. Yanlarında "Bu değerleri doktor veya eczacı talimatından ya da ilaç kutusundan girin" yazar.
- Kaydetmeden önce kuralın özeti cümle olarak okutulur: "Tek doz …, en az … arayla, 24 saatte en fazla … doz ve toplam …". Rakam hatası burada yakalanır.
- Aynı etken maddeli ürün varsa kayıt anında uyarı.
- Kural değişikliği geçmişe dokunmaz. Eski dozlar, kaydedildikleri andaki kuralın kopyasını taşır.
- İlaç silinmez, pasife alınır. Geçmiş kayıtlar korunur ve etken madde denetimine girmeye devam eder.
- "Doz atladım" bağlantısı yalnızca şunu gösterir: "Atlanan doz için doktorunuza veya eczacınıza danışın."

## 10. Raporlar

Tarih aralığı (24 saat, 7 gün, hastalık dönemi, özel), bölüm seçimi, önizleme, paylaş. Paylaşımdan önce "Bu dosya sağlık bilgisi içerir" notu. Dosya adında çocuğun adı bulunmaz.

## 11. Ayarlar

Çocuklar, bakıcılar, ilaçlar, uyarı eşikleri, hatırlatıcılar, sesler ve sessiz saatler, gece modu, birimler, dil, ülke, PIN, yedek al ve geri yükle, demo verisi, tüm verileri sil, hakkında ve sürüm.

- Tüm verileri sil: önce yedek önerisi, sonra çocuğun adını yazarak onay.
- PIN: açılırken kurtarma kodu gösterilir. PIN ekranından acil arama düğmelerine PIN girmeden ulaşılır. PIN ekranı verileri şifrelemez, bu açıkça yazar.

## 12. Acil durum ekranı

Tam ekran. Sekizgen ikon, tetikleyen kayıt, "Vakit kaybetmeden sağlık kuruluşuna başvurun", ülkeye göre arama düğmeleri ve "Bu uyarı tanı değildir". "Gördüm" ile kapanır. Kapandıktan sonra ana sayfada bant olarak kalır. Kayıt, ekran açılmadan önce saklanır, böylece uyarı veri kaybettirmez.

## Uç durumlar

| Durum | Davranış |
|---|---|
| Çevrimdışı | Her şey çalışır. Yalnızca güncelleme gelmez |
| Depolama dolu veya yazma hatası | "Kayıt yapılamadı" tam ekran. Başarılıymış gibi davranılmaz |
| Uygulama arka plandan döner | Sayaçlar ve uyarılar mutlak zamandan yeniden hesaplanır |
| Cihaz saati geri alınmış | Son kayıt gelecekte görünüyorsa "Telefonun saatini kontrol edin" bandı |
| Birden fazla çocuk | Kayıt ekranlarında çocuk şeridi kalıcıdır. Form açıkken çocuk değiştirilemez |
| Uygulama güncellemesi | Bant çıkar. Açık form varken sayfa kendiliğinden yenilenmez |
