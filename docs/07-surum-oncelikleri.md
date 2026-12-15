# 07 Sürüm öncelikleri

## v1: yayınlanacak sürüm

| Alan | İçerik |
|---|---|
| Temel | TR ve EN, çevrimdışı PWA, ilk kurulum, birden fazla çocuk, bakıcılar |
| İlaç | Kütüphane, ebeveynin girdiği kurallar, kural motoru, onay ekranı, geri sayım, göz damlası |
| **İlaç zamanı hatırlatması** | Uygulama açıkken ses ve bant, kapalıyken iPhone Takvimi alarmı, günlük ilaç saatleri programı |
| Kayıt | Ateş, semptom, sesli not, sıvı, öğün, bez, not |
| Güvenlik | Acil durum ekranı, maksimum doz uyarısı, düzenleme geçmişi |
| Görünüm | Zaman çizelgesi, grafikler, gece modu, illüstrasyonlar |
| Çıktı | PDF raporu, parolalı yedek, iki telefon arasında birleştirme |
| Diğer | PIN ekranı, demo verisi, haftalık yedek hatırlatması |

Zaman sıkışırsa ilk ertelenecekler: rozet, sesli not, diğer iPhone açılış görselleri. İlaç kuralları, hatırlatmalar, acil ekran ve yedek ertelenmez.

## v1.1

- **Gerçek push bildirimi (ayrı onay gerekir).** Uygulama kapalıyken ilaç zamanında kendi bildirimini gönderir. iPhone'da uygulamanın ana ekrana eklenmiş olmasını ve bildirim iznini ister. Ücretsiz bir Cloudflare Worker düşünülür. Sunucuya giden: bildirim adresi ve alarm saati. Gitmeyen: ilaç adı, doz, çocuk adı, ateş. Bildirim metni nötr olur ("Günlük hatırlatması"). Yine de alarm saatlerinin bir sunucuda bulunması mevcut "sunucu yok" kuralını değiştirir, bu yüzden kendiliğinden eklenmez. Teslimat garantisi de yoktur, takvim alarmı yedek olarak kalır.
- Kayıt düzeyinde şifreleme
- Lazımlık ve tuvalet kaydı
- Ayrı alan adı

## v2

- Birden fazla bakıcı için canlı eşitleme
- Aile için süreli paylaşım bağlantısı
- İsteğe bağlı, uçtan uca şifreli bulut yedeği
- Live Activity ve kilit ekranı sayacı (yerel iOS uygulaması gerektirir)

## Karşılanamayan veya değiştirilen gereksinimler

| Gereksinim | Durum | v1'deki karşılığı |
|---|---|---|
| Telefon ve saat bildirimi | Uygulama kapalıyken sunucusuz mümkün değil | Takvim alarmı. Her hatırlatıcıyı ebeveyn onaylar |
| Kilit ekranı sayacı | Web'de yok | Uygulama içinde halka |
| Çok bakıcılı aynı profil | Sunucu gerekir | Tek telefonda bakıcı seçimi, yedekle aktarım |
| Güvenli paylaşım bağlantısı | Sunucu gerekir | PDF ve parolalı dosya |
| "Veriler cihazda şifreli saklansın" | v1'de uygulama düzeyinde yok | iPhone depolama şifrelemesi ve PIN ekranı, v1.1'de kayıt şifreleme |
| Bulut yedeği, çevrimiçi eşitleme | Sunucu gerekir | Yedek dosyasını ebeveyn istediği yere kaydeder |
| "Yeni dozlar için güncel kilo kullanılacak" | "Kiloya göre hesap yok" ile çelişir | Kilo yalnızca referans olarak kayda ve rapora yazılır |
| "Ana ekrana ekleme" adımının sonda olması | Safari ve ana ekran verileri ayrı | Adım en başa alındı |
| "Kritik" seviyesi | Stil bölümünde üç, kural bölümünde dördüncü seviye var | Kritik ve Acil sekizgeni paylaşır, iç simge ve metin farklı |
| Döküntü | Hem günlük semptom hem acil belirti | Her zaman acil ekranı açar |
| Aşırı susama | Acil listede adı yok | Susuzluk belirtisi sayıldı, acil ekranı açar |
| Rozet | iPhone'da bildirim izni ister | İsteğe bağlı, varsayılan kapalı |

## Teknik seçim değişiklikleri

| İstenen | Uygulanan | Neden |
|---|---|---|
| date-fns, date-fns-tz | Tarayıcının kendi saat dilimi desteği | Test, date-fns-tz'nin yaz saati geçişinde bir saat kaydığını gösterdi |
| Recharts | Özel SVG grafik | Doz, semptom ve ateş aynı eksende, aynı çizim PDF'te de kullanılıyor |
| Noto Sans | Roboto | PDF kitaplığıyla birlikte gelir, Türkçe karakterleri içerir |

Birden fazla etken maddeli ürünlerde toplam mg gösterilmez, çünkü tek bir yoğunluk bileşenlere bölünemez.

## Onaylanan ürün kararları

1. **Doz ekranı:** miktar boş gelir, ebeveynin kendi girdiği miktarı tek dokunuşla yazan düğme bulunur.
2. **Zorunlu alan istisnası:** göz damlası, takviye ve "diğer" türünde ebeveyn bir kuralı "Talimatta belirtilmemiş" diye işaretleyebilir. Şurup, tablet ve fitilde bütün alanlar zorunlu kalır.
3. **Ek uyarı:** aynı etken maddeli ürünlerin birleşik doz sayısı, girilen en düşük maksimumu aşınca Dikkat uyarısı.
