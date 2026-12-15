# 03 İlaç kural motoru

## Sınır

Motor, ebeveynin girdiği kuralı ebeveynin girdiği kayıtlarla karşılaştırır. Doz hesaplamaz, önermez, hazır değer doldurmaz. **Motorun giriş tipinde kilo, yaş ve doğum tarihi alanı yoktur.** Böylece bu yasak bir alışkanlığa değil derleyiciye ve teste bağlıdır.

Motor saf bir fonksiyondur. Veritabanına, saate ve ekrana erişmez, hepsi parametredir.

```text
evaluate(candidate, history, medications, now) → Warning[]
  candidate   yazılmak istenen doz (düzenlemede editedId ile)
  history     aynı çocuğun silinmemiş dozları (düzenlenen kayıt hariç)
  medications aktif ve pasif bütün ilaçlar ve kuralları
Warning = { code, level, params }
```

Metinler motorda değil dil dosyalarındadır.

## Seviyeler

| Seviye | Kayda etkisi |
|---|---|
| Bilgi | Yok |
| Dikkat | Onay düğmesinin metni değişir, kayıt `overridden` olarak işaretlenir |
| Kritik | İki adımlı onay ve zorunlu not |
| Engel | Yalnızca geçersiz giriş: gelecek saat, boş veya sıfır miktar, kuralı eksik ilaç |

Tıbbi içerikli hiçbir uyarı kaydı engellemez.

"Yaklaşıyor" ve "ulaşıldı" uyarıları kayıtta işaret bırakır ama raporda "uyarıya rağmen" diye yazılmaz, çünkü tanımlı kural aşılmamıştır. Raporda işaretlenen kodlar: `MIN_INTERVAL`, `SAME_INGREDIENT`, `INGREDIENT_COUNT`, `MAX_EXCEEDED`, `OUT_OF_DATES`, `AMOUNT_DIFFERS`.

## Değerlendirme sırası

`t` aday dozun saati.

### 0. Geçerlilik

- `t > now + 5 dakika` ise Engel: "Gelecek bir saat girilemez."
- Miktar boş, sıfır veya sayı değilse Engel.
- İlacın zorunlu kural alanları eksikse Engel, kural formuna yönlendirme.

### 1. Aynı ilaç, minimum aralık (`MIN_INTERVAL`, Dikkat)

Aday dozdan **önceki ve sonraki** en yakın doza bakılır. Fark tanımlı aralıktan kısaysa uyarı verilir. Tam aralık kadarsa uyarı yoktur.

Sonraki doza bakılması, geçmiş saatli kayıtlar için gereklidir. 12:00 dozu kayıtlıyken 10:00 için kayıt girilirse yalnızca geriye bakan bir kural bunu kaçırır.

### 2. Aynı etken madde, farklı ürün (`SAME_INGREDIENT`, Dikkat)

Ortak etken maddesi olan her başka ürün için: iki ürünün minimum aralıklarından **büyük olanı** içinde doz varsa uyarı. Yine iki yöne de bakılır. Uyarıda iki ürünün adı ve geçen süre yer alır. Pasif ilaçların dozları da sayılır.

Eşleştirme normalleştirilmiş anahtarla yapılır: küçük harf (Türkçe I ve İ dahil), aksan ve boşluk temizliği, eş anlamlılar.

| Anahtar | Eşleşen yazımlar |
|---|---|
| paracetamol | parasetamol, paracetamol, asetaminofen, acetaminophen |
| ibuprofen | ibuprofen, ibuprofeni, ibuprofène |

Kullanıcı etken madde yazarken önce kayıtlı maddeler önerilir. "Bilinmiyor" seçilirse ilaç kartında kalıcı not çıkar: "Etken madde girilmedi. Çift doz denetimi bu ilaç için çalışmaz."

İlaç eklenirken veya etken maddesi değişirken aynı eşleşme varsa kurulum anında da uyarı verilir (`SAME_INGREDIENT_SETUP`).

### 3. Kayan 24 saat

Pencere `(t − 24 saat, t]`. Tam 24 saat önceki doz pencerenin dışındadır. Takvim günü kullanılmaz.

Aday doz dahil toplam sayı `n`, toplam miktar `m`, tanımlı maksimumlar `N` ve `M`:

| Koşul | Kod | Seviye |
|---|---|---|
| `n > N` veya `m > M` | `MAX_EXCEEDED` | Kritik |
| `n = N` veya `m = M` | `MAX_REACHED` | Dikkat |
| `n = N − 1` veya `m ≥ 0,8 × M` | `MAX_NEAR` | Dikkat |

Yalnızca en yüksek olan gösterilir, nedeni (sayı, miktar, ikisi) metinde yazar.

Geçmiş saatli kayıtta pencere yalnızca `t` anında değil, `t` ile `t + 24 saat` arasındaki her kayıtlı dozun bitirdiği pencerede de hesaplanır ve en kötü sonuç alınır. Aday doz o pencerelere de girer.

**Etken madde düzeyi:**

- Ürünler arası doz sayısı her zaman gösterilir.
- mg toplamı yalnızca ilgili bütün ürünlerde konsantrasyon girilmişse ve birimler çevrilebiliyorsa gösterilir. Aksi halde: "Bazı ürünlerde konsantrasyon girilmediği için mg toplamı gösterilmiyor. Yalnızca doz sayısı gösteriliyor."
- mg toplamı için uyarı eşiği yoktur, çünkü böyle bir eşiği ebeveyn tanımlamamıştır.
- `INGREDIENT_COUNT` (Dikkat): farklı ürünlerin birleşik doz sayısı, bu ürünlerde tanımlı maksimum sayıların **küçük olanını** aşarsa. **Gereksinim metninde yoktur, öneridir.** İki ürün kendi sınırında kalırken birlikte aşılan durumu yakalar ve yalnızca ebeveynin girdiği sayıları kullanır.

### 4. Tarih aralığı (`OUT_OF_DATES`, Dikkat)

Dozun kendi saat dilimindeki takvim günü, başlangıçtan önce veya bitişten sonraysa. Bitiş günü dahildir.

### 5. Miktar farkı (`AMOUNT_DIFFERS`, Dikkat)

Sayısal karşılaştırma yapılır. "5", "5,0" ve "5.00" eşittir.

## Sıradaki doz

`son doz + minimum aralık`. Metin: "Tanımlı aralığa göre en erken 14:30". Başka güne sarkıyorsa gün adı eklenir. Herhangi bir ilaçta günlük saatler tanımlıysa ayrıca "Programdaki sonraki saat: 18:00" gösterilir.

Ek satırlar (tarihi değiştirmez, yalnızca bilgi verir):

- 24 saatlik maksimuma ulaşılmışsa: "24 saat için tanımlı maksimuma ulaşıldı. Penceredeki ilk doz 18:10'da 24 saati dolduruyor."
- Aynı etken maddeli başka ürünün dozu yakınsa o ürünün adı ve saati.

## Göz damlası

- Sol ve sağ göz ayrı değerlendirilir. Sol göze 10:00, sağ göze 10:02 damla kaydı erken doz uyarısı üretmez. "İkisi" kaydı her iki göz için sayılır.
- Miktar damla sayısıdır ve göz başınadır.
- Günlük saatler yerel saattir. Program son günü `başlangıç + gün sayısı − 1`.
- Son gün ve sonrasında: "Tanımlı kullanım süresi bugün bitiyor" ve "Tanımlı kullanım süresi bitti. Doktorunuza veya eczacınıza danışın."

## Zorunlu alanlar

Şurup, tablet ve fitilde tek doz, minimum aralık, maksimum sayı ve maksimum miktar zorunludur.

**Onay bekleyen öneri:** göz damlası, takviye ve "diğer" türünde talimat çoğu zaman yalnızca "günde 4 kez, 5 gün" biçimindedir. Minimum aralık veya maksimum miktar yazmaz. Alanı zorunlu tutmak ebeveyni sayı uydurmaya iter. Bu türlerde her alan için açıkça işaretlenen "Talimatta belirtilmemiş" seçeneği önerilir. İşaretlenen alanın denetimi çalışmaz ve ilaç kartında bu yazar.

## Düzenleme, silme, kural değişikliği

- Düzenlenen doz kendi eski haliyle karşılaştırılmaz, yeniden değerlendirilir ve gerekiyorsa yeniden onay istenir.
- Düzenleme ve silmeden sonra sayaçlar ve güncel uyarılar yeniden hesaplanır. `warningsAtSave` tarihsel kayıttır, değişmez. Değerlendirme sonucu değiştiyse yeni sonuç `audit` içine yazılır.
- Kural değişince geçmiş dozlar yeniden damgalanmaz. Yeni dozlar güncel kuralla değerlendirilir.

## Zaman

- Aralık ve pencere UTC milisaniye farkıdır.
- Sonbahar geçişinde iki kez yaşanan saat girilirse hangisi olduğu sorulur ("01:30, saat değişmeden önce" veya "sonra").
- İlkbaharda var olmayan saat kabul edilmez. Programdaki bir hatırlatma o saate denk gelirse ilk geçerli ana kayar.

## Test senaryoları

Testlerdeki bütün kurallar **bilerek gerçek dışı** değerlerle yazılır ve ilaçlar "A ürünü", "B ürünü" diye adlandırılır. Aşağıdaki sayılar kullanım bilgisi değildir.

| # | Senaryo | Beklenen |
|---|---|---|
| 1 | Aralık 5 sa, son doz 10:00, aday 15:00 | Aralık uyarısı yok |
| 2 | Aynı, aday 14:59 | `MIN_INTERVAL` |
| 3 | 12:00 dozu kayıtlı, geçmişe 10:00 ekleniyor | `MIN_INTERVAL`, sonraki dozu göstererek |
| 4 | A (5 sa) ve B (7 sa), ikisi de parasetamol, A'dan 6 sa sonra B | `SAME_INGREDIENT` (büyük olan 7 sa) |
| 5 | Aynı, tam 7 sa sonra | Uyarı yok |
| 6 | "Parasetamol" ve "acetaminophen" yazılmış iki ürün | Eşleşir |
| 7 | Calpol ve Nurofen şablonları art arda | Birbirini tetiklemez |
| 8 | İki etken maddeli ürün ile tek etken maddeli ürün | Ortak madde üzerinden eşleşir |
| 9 | Pasif ürünün yeni dozu, aynı maddeli aktif ürün | `SAME_INGREDIENT` |
| 10 | N = 3: 2., 3. ve 4. doz | `MAX_NEAR`, `MAX_REACHED`, `MAX_EXCEEDED` |
| 11 | Toplam miktar %79,9, %80, %100, %100,1 | yok, yaklaşıyor, ulaşıldı, aşılıyor |
| 12 | Tam 24 sa önceki doz | Pencereye girmez |
| 13 | 23 sa 59 dk önceki doz | Girer |
| 14 | Dozlar gece yarısının iki yanında | Takvim günü etkilemez |
| 15 | Geçmiş saatli kayıt yalnızca sonraki pencereyi aşırıyor | `MAX_EXCEEDED` |
| 16 | Ondalık miktarların toplamı (0,1 + 0,2 = 0,3) | `MAX_REACHED`, aşıldı değil |
| 17 | Dozu 13:00'ten 11:00'e düzenleme | Yeniden değerlendirilir, kendisiyle çakışmaz |
| 18 | Doz silinince | Sayı ve sıradaki doz geri döner |
| 19 | Londra 28 Mart 2027, 00:30 GMT + 5 sa | 06:30 BST |
| 20 | Londra 31 Ekim 2027, 00:30 BST + 5 sa | 04:30 GMT |
| 21 | Londra'da doz, İstanbul'da sonraki kayıt | Geçen süre mutlak, gösterim her kaydın kendi diliminde |
| 22 | Bitiş günü 23:59 ve ertesi gün 00:01 | yok, `OUT_OF_DATES` |
| 23 | Başlangıçtan önceki gün | `OUT_OF_DATES` |
| 24 | `now + 5 dk` ve `now + 6 dk` | kabul, engel |
| 25 | "5" ve "5,0" | Miktar farkı yok |
| 26 | Bir üründe konsantrasyon yok | mg toplamı gösterilmez, açıklama çıkar |
| 27 | Göz damlası: sol 10:00, sağ 10:02 | Uyarı yok |
| 28 | Göz damlası: ikisi 10:00, sol 10:02 | Sol göz için `MIN_INTERVAL` |
| 29 | Göz damlası saatleri yaz saati geçişinde | Yerel saat korunur |
| 30 | Göz damlası 5 günlük program | Son gün ve bitiş hatırlatması doğru günde |
| 31 | Kilo ve doğum tarihi değiştirilerek aynı doz | Sonuç birebir aynı |
| 32 | Kuralı eksik şablon | Engel, motor hiçbir değer üretmez |
| 33 | Bütün TR ve EN uyarı metinleri | "verin", "vermeyin", "give", "do not give" emir kipi içermez |
