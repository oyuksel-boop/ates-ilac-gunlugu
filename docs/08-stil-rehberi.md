# 08 Stil rehberi

Hedef: sakin, sıcak, güven veren. Gece 3'te yorgun biri tek elle, hata yapmadan kullanabilmeli. Yumuşak ama çocuksu değil.

Üç ilke: **bir ekranda bir ana iş**, **sayı en büyük öğe**, **durum asla yalnızca renkle anlatılmaz**.

## Renkler

| Rol | Açık | Gece |
|---|---|---|
| Zemin | `#FBF6F0` kırık beyaz | `#1A1412` sıcak koyu |
| Kart | `#FFFFFF` | `#2A211C` |
| Metin | `#2E2A27` (13,2) | `#EBD9C6` (13,2) |
| İkincil metin | `#655D56` (6,0) | `#B9A58F` (7,7) |
| Ana renk | `#1F6F6B` çam yeşili (5,5) | `#E0A878` kayısı (8,7) |
| Ana düğme yazısı | `#FFFFFF` (5,9) | `#1A1412` (8,7) |
| Alan kenarlığı | `#8F857C` (3,6) | `#85715F` (3,4) |

Parantezdeki sayılar hesaplanmış kontrast oranlarıdır. Metin için en az 4,5, kenarlık ve grafik için en az 3 hedeflenir. Gece temasında saf beyaz ve mavi ağırlıklı parlak yüzey yoktur.

### Uyarı renkleri

| Seviye | Biçim | Açık (yazı / zemin) | Gece (yazı / zemin) |
|---|---|---|---|
| Bilgi | Daire | `#1F5280` / `#E6EFF7` (7,0) | `#A9C4DA` / `#22303A` (7,5) |
| Dikkat | Üçgen | `#714500` / `#FFEFD0` (7,2) | `#F0C274` / `#3A2C14` (8,2) |
| Kritik | Sekizgen, ünlem | `#A32A1E` / `#FCE8E4` (6,1) | `#F5B0A0` / `#4A1C16` (7,9) |
| Acil | Sekizgen, telefon | `#FFFFFF` / `#A32A1E` (7,2) | `#F5B0A0` / `#4A1C16` (7,9) |

Her uyarıda seviye adı yazıyla da bulunur. Kırmızı yalnızca Kritik ve Acil için kullanılır. Silme düğmeleri kırmızı değildir, çerçeveli ve metinlidir.

### Grafik serileri

Okabe-Ito tabanlı, temaya göre seçilmiş. Hepsi kart zemininde 3'ün üzerindedir.

| Seri | Açık | Gece | İşaret |
|---|---|---|---|
| Ateş | `#D55E00` | `#DB7A33` | Çizgi, yönteme göre nokta: kulak daire, alın kare, koltuk altı üçgen, makat baklava |
| Sıvı | `#0072B2` | `#3D9BD6` | Dolu çubuk |
| Öğün | `#009E73` | `#009E73` | Çizgili çubuk |
| Semptom | `#CC79A7` | `#CC79A7` | Yatay aralık bandı, üzerinde ad |
| Doz | ilacın rengi | ilacın rengi | Dikey çizgi, tepede şişe ikonu ve ilacın kısa adı |

Tek dikey eksen kullanılır: ateş üstte kendi şeridinde, dozlar, semptomlar, sıvı ve öğün altta ayrı şeritlerde, hepsi aynı zaman eksenine hizalı. İkinci bir dikey eksen yanlış ilişki düşündürebilir. Ölçüm olmayan uzun aralıklar çizgiyle birleştirilmez.

### İlaç ve çocuk renkleri

Altı renk seçeneği sunulur. Her ilaç renkle birlikte adıyla, her çocuk renkle birlikte avatarıyla görünür. Yeni ilaca kullanılmayan renk atanır. Hiçbir markanın renk düzeni veya logosu taklit edilmez.

## Tipografi

Sistem fontu: `-apple-system, "SF Pro Text", system-ui, sans-serif`. Sayılar: `ui-rounded, "SF Pro Rounded", system-ui`, `font-variant-numeric: tabular-nums`, böylece sayaç titremez.

| Kullanım | Boy / ağırlık | Gece |
|---|---|---|
| Geri sayım, ateş girişi | 48 / 600 rounded | 56 |
| Kart değeri | 28 / 600 rounded | 32 |
| Ekran başlığı | 24 / 700 | 26 |
| Kart başlığı | 17 / 600 | 19 |
| Gövde, giriş alanı | 17 / 400 | 19 |
| Yardımcı metin | 14 / 400 | 16 |
| Sabit uyarı satırı | 12 / 400 | 13 |

Boylar `rem` ile verilir, %200 büyütmede içerik kaybolmaz. Bütün başlıklar cümle düzenindedir, tümü büyük harf kullanılmaz (Türkçe İ ve I karışmasını da önler). PDF'te gömülü Roboto kullanılır (Türkçe karakterler ekranda doğrulandı).

## Yerleşim

- Aralık ızgarası 4 pt. Kenar boşluğu 16, kartlar arası 12.
- Köşe: kart 20, düğme 16, giriş alanı 12, etiket tam yuvarlak.
- Gölge: açık temada tek yumuşak gölge `0 2px 12px rgb(70 50 30 / 0.07)`, gecede gölge yerine yüzey farkı.
- Dokunma hedefi en az 44 pt, ana düğmeler 56 pt, komşu doz düğmeleri arasında en az 12 pt.
- Alt çubuk ve paneller `env(safe-area-inset-bottom)`, üst çubuk `env(safe-area-inset-top)` payını alır.
- "Onayla" ve "Vazgeç" yan yana değil alt alta durur.

## İkon ve illüstrasyon

- 24'lük ızgara, 1,75 kalınlığında çizgi, yuvarlak uç ve birleşim. Tek vurgu dolgusu, %15 opaklıkta.
- Ana set: termometre, şurup şişesi, ölçü enjektörü, tablet, fitil, göz damlası, biberon, bardak, kase, bez, not, mikrofon, takvim, rapor, ay ve yıldız.
- Boş durum sahneleri (240 × 160): pencere önünde ay ve uyuyan ayıcık, masada bardak ve kase, defter ve termometre. Aynı çizgi kalınlığı, en fazla üç renk.
- İlaç, kullanıcının seçtiği renkte genel bir şişedir. Marka adı yalnızca yazıdır.
- Uygulama ikonu: sıcak krem zeminde, sayfasında termometre bulunan yuvarlak köşeli bir defter. 60 px'te okunur kalmalıdır. Saydamlık yoktur, köşeleri iOS yuvarlar.

## Hareket

Geçişler 180–240 ms, yavaşlayarak biter. Halka saniyede bir sıçramadan ilerler. Uyarılarda titreme, yanıp sönme ve zıplama yoktur. `prefers-reduced-motion` açıkken yalnızca opaklık değişir.

## Dil

- Kısa, düz cümle. Suçlayıcı ifade yok ("Geç kaldınız" yerine "Tanımlı aralık doldu").
- Ünlem işareti ve emoji kullanılmaz.
- Emir yalnızca arayüz eylemleri ve sağlık kuruluşuna yönlendirme içindir, ilaç veya beslenme için asla.
- Türkçede ondalık virgül (38,5°C), İngilizcede nokta (38.5°C). Saat 24 saatlik.

## Erişilebilirlik

VoiceOver etiketleri, görünür odak, uyarılarda `role="alert"`, grafiklerin tablo karşılığı, halkanın metin karşılığı. Sayaç ekran okuyucuya her saniye değil dakikada bir bildirilir.
