# 06 Güvenlik kontrol listesi

Her madde, karşısındaki kanıtla birlikte işaretlenir. Son çalıştırma: 14 Aralık 2026, 56 birim testi ve WebKit uçtan uca testleri. **Test** otomatik testi, **Göz** ekran görüntüsü incelemesini, **Cihaz** gerçek iPhone denemesini belirtir.

## Tıbbi sınırlar

- [x] Hiçbir ekranda doz hesaplanmıyor veya önerilmiyor (Test)
- [x] Yeni ve şablon ilaçların bütün sayısal alanları boş (Test)
- [x] Doz ekranında miktar alanı boş açılıyor (Test)
- [x] Kilo, yaş ve doğum tarihi kural motorunun giriş tipinde yok, değişmeleri sonucu değiştirmiyor (Test)
- [x] Calpol ve Nurofen için hiçbir güç bilgisi yok (Test)
- [x] Uyarı metinlerinde "verin", "vermeyin" ve İngilizce karşılıkları yok (Test)
- [x] Sıvı, öğün veya idrar için hedef, önerilen ya da "normal" değer yok (Test, Göz)
- [x] Ek A'da olmayan hiçbir klinik eşik yok. İdrar ve sıvı eşikleri boş başlıyor (Test)
- [x] Atlanan doz için yalnızca danışma metni çıkıyor (Test)
- [x] Sabit uyarı her ekranda ve iki dilde görünür (Test, Göz)
- [x] Dolmuş halka "verebilirsiniz" izlenimi vermiyor, maksimum durumu yanında yazıyor (kod incelemesi)

## İlaç güvenliği

- [x] 03 numaralı dokümandaki 33 senaryonun tamamı geçiyor (Test)
- [x] Kritik uyarı iki adımlı, not zorunlu ve raporda görünüyor (Test)
- [x] Geçmiş saatli kayıt sonraki dozları da denetliyor (Test)
- [x] Onay ekranında çocuk, ilaç, miktar, araç, saat ve veren kişi büyük yazıyla var (Göz)
- [x] Çift dokunuş tek doz kaydediyor (Test)
- [x] Uyarılar kayıt anında yeniden hesaplanıyor (Test)
- [x] Geri al sayaçları düzeltiyor (Test). 10 saniyelik süre kodda, ayrıca ölçülmedi
- [x] İlaç birimlerinde "ölçek" ve "kaşık" yok (Test)
- [x] Form açıkken çocuk değiştirilemez, şerit yalnızca gösterir (Göz)

## Acil durum

- [x] 12 acil belirtinin her biri ekranı açıyor (Test)
- [x] 38,9 / 39,0°C ve 102,1 / 102,2°F sınırları doğru (Test)
- [x] 3 ay ve 72 saat sınırları doğru (Test)
- [x] 39°C uyarısı ateş ayarından etkilenmiyor (Test)
- [x] Acil ve Kritik uyarılar sessiz saatlerde de görünüyor (kod incelemesi)
- [ ] Numaralar: UK 999 ve 111, TR 112. Bağlantılar testten geçti, telefonda arama onayı denenecek (Cihaz)
- [x] PIN ekranından arama düğmelerine ulaşılıyor (Test)
- [x] Kayıt, acil ekran açılmadan önce yazılmış oluyor (Test)

## Veri bütünlüğü

- [ ] Sürüm yükseltmesi veri silmiyor. Henüz tek veritabanı sürümü var, ilk şema değişikliğinde test edilecek
- [x] Yazma hatası açıkça gösteriliyor (Test)
- [x] Yumuşak silme ve değişiklik geçmişi çalışıyor (Test)
- [x] Yedek, geri yükleme ve ikinci kez geri yükleme çift kayıt oluşturmuyor (Test)
- [x] Yanlış parola ve bozuk dosya veritabanına dokunmuyor (Test)
- [x] Silinmiş kayıt eski yedekle geri gelmiyor (Test)
- [x] Yaz saati ve saat dilimi testleri geçiyor (Test)
- [x] Demo verisi gerçek rapora ve yedeğe girmiyor, tek dokunuşla siliniyor (Test)

## Gizlilik

- [x] Uygulama kendi dosyaları dışında hiçbir ağ isteği yapmıyor (Test, bütün akış boyunca kayıt)
- [x] CSP etiketi var: `default-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`. `unsafe-eval` yok (Test)
- [x] URL, dosya adı ve takvim başlığında kişisel veri yok (Test)
- [x] Paylaşım yalnızca kullanıcı dokununca açılıyor (Test)
- [x] Mikrofon ve bildirim izni yalnızca ilgili düğmeyle isteniyor (kod incelemesi)
- [x] Konsola sağlık verisi yazılmıyor (yalnızca hata adı yazılır, kod incelemesi)
- [x] Bağımlılıklarda bilinen yüksek seviyeli açık yok (`npm audit`)

## Repo ve yayın

- [x] Repoda gerçek ad, doğum tarihi, fotoğraf veya sağlık kaydı yok
- [x] Ekran görüntüleri yalnızca DEMO verisiyle alınmış
- [ ] Commit yazar e-postası GitHub "noreply" adresi
- [ ] Push öncesi dosya listesi onaylandı
- [ ] Yayındaki manifest ve service worker yükleniyor, uygulama çevrimdışı açılıyor

## Bilinen ve kabul edilen riskler

| Risk | Açıklama | Azaltma |
|---|---|---|
| Uygulama kapalıyken uyarı yok | Web sınırı | Takvim alarmı, kurulumda açıklama |
| Veriler v1'de uygulama düzeyinde şifreli değil | Ek A "cihazda şifreli" ister | Telefon parolası, iPhone'un kendi depolama şifrelemesi, PIN ekranı. Kayıt şifreleme v1.1 |
| PIN şifreleme değildir | Yalnızca ekran kilidi | Ayarda açıkça yazar |
| İkon silinince kayıtlar gider | iOS davranışı | Haftalık yedek hatırlatması |
| Aynı alan adındaki diğer Pages projeleri | Veritabanına erişebilir | Hesapta güvenilir kod, ileride ayrı alan adı |
| Yedek parolası unutulursa dosya açılamaz | Tasarım gereği | Parola belirlerken açık uyarı |
| Barındırma kayıtları | GitHub, sayfayı yükleyen IP adresini görebilir | Sağlık verisi hiç gönderilmez, README'de belirtilir |
