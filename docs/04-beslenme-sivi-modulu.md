# 04 Beslenme, sıvı ve bez modülü

Kayıt ve nötr gözlem sunar. Hedef miktar, yaşa veya kiloya göre beklenen miktar, "yeterli" veya "yetersiz" ifadesi yoktur.

## Sıvı kaydı

| Alan | Değerler |
|---|---|
| type | breastmilk, formula, water, dilutedJuice, ayran, soup, ors, other |
| customName | `other` için zorunlu |
| given | `{ amount, unit: ml / scoop }` veya emzirmede boş |
| drunk | `{ kind: "ml", ml }` veya `{ kind: "level", level }` |
| level | all, most, half, little, none |
| breastfeeding | `{ minutes?, side: left / right / both }` |

Çorba yalnızca sıvı olarak kaydedilir, öğün olarak da girilirse iki ayrı kayıttır ve sıvı toplamına bir kez girer.

### Ml'ye çevirme

| İçilen | Verilen | Toplama katkı |
|---|---|---|
| ml girilmiş | fark etmez | Girilen ml |
| Hepsi | ml | Verilen ml |
| Hepsi | ölçek, ölçek boyu tanımlı | adet × ölçek ml |
| Hepsi | ölçek, ölçek boyu tanımsız | Çevrilemez |
| Hiç | fark etmez | 0 ml |
| Çoğu, yarısı, azı | fark etmez | **Çevrilemez** |
| Emzirme süresi | yok | Çevrilemez |

"Yarısı" gözle verilmiş bir yargıdır, ölçüm değildir. 0,5 ile çarpmak tahmin olur, bu yüzden toplama girmez. Form, ml biliniyorsa yazılabilmesi için ml alanını öne koyar.

Çevrilemeyen kayıtlar toplamın yanında açıkça durur: "**420 ml** ve ml'ye çevrilemeyen 3 kayıt (2 emzirme, 1 'yarısı')". İçilen, verilenden fazlaysa giriş formu düzeltme ister.

Ölçek boyu değişirse geçmiş kayıtlar değişmez. Kayıt anındaki ölçek boyu kayda yazılır. Buradaki ölçek mama ölçeğidir, ilaç kaşığı ile ilgisi yoktur.

## Öğün kaydı

| Alan | Değerler |
|---|---|
| mealType | main, secondary, snack |
| foods[] | serbest metin, önceki yiyeceklerden öneri |
| portion | isteğe bağlı `{ amount, unit }`, birim serbest: kaşık, kase, adet, gram |
| eaten | all, most, half, little, none |
| isNewFood, newFoodNames[] | hangi yiyeceğin yeni olduğu |

- **Öğün sayısı** = ana öğün + ara öğün. Atıştırmalık ayrı yazılır: "3 öğün, 2 atıştırmalık".
- "Hiç" yenen öğün sayıya girmez, ayrı gösterilir: "1 öğün yenmedi".
- **Toplam yemek miktarı** yalnızca aynı birimde ve "hepsi" yenmiş kayıtlarda toplanır ("6 kaşık, 1 kase"). Diğerleri "Çoğu: 2, yarısı: 1" dağılımıyla gösterilir. Kaşık ve gram birbirine çevrilmez.

## Bez kaydı

`wet`, `dirty`, `both`, `dry`. **İdrar sayısı** = `wet` + `both`. `dry` bilinçli bir kayıttır ve idrar yokluğunu gösterir, sayıyı artırmaz.

İdrar rengi: çok açık, açık sarı, sarı, koyu sarı, kahverengi, kırmızı veya pembe, diğer. Her biri renk karesi ve metinle gösterilir. Islaklık: az, orta, çok. **Renk kaydı otomatik uyarı üretmez**, çünkü gereksinimde renge bağlı bir eşik yoktur. Raporda görünür.

## Pencereler

- **Bugün:** aktif saat dilimindeki takvim günü. Yaz saati günlerinde 23 veya 25 saat olabilir.
- **Son 24 saat:** `(now − 24 sa, now]`.

Kartlarda hangisinin kullanıldığı her zaman yazar.

## Son 24 saat özeti

Sıvı (ml ve çevrilemeyen sayısı), idrar sayısı, kusma sayısı yan yana. Kusma sayısı o aralıkta **başlayan** kusma kayıtlarının sayısıdır.

## Nötr gözlem

```text
son      = (now − 24 sa, now] içindeki ml toplamı
onceki_i = ondan önceki üç 24 saatlik pencerenin her biri
ortalama = üç pencerenin ortalaması
```

Gösterim koşulu: dört pencerenin her birinde en az bir sıvı kaydı olması. Yoksa "Karşılaştırma için yeterli kayıt yok".

Metin sayıları da verir: "Son 24 saatte kaydedilen sıvı önceki günlere göre daha az. Son 24 saat 420 ml, önceki 3 günün ortalaması 560 ml." Daha çok ve aynı için de karşılıkları vardır. Yuvarlanmış değerler eşitse "aynı" denir.

Herhangi bir pencerede çevrilemeyen kayıt varsa "az" veya "çok" denmez, yalnızca sayılar ve "ml'ye çevrilemeyen kayıtlar karşılaştırmaya dahil değil" notu gösterilir. Emziren bir bebekte yanıltıcı sonuç çıkması böyle önlenir.

### Ebeveynin tanımladığı düşüş eşiği

`fluidDropPercent` boşsa uyarı çalışmaz. Doluysa ve `son ≤ ortalama × (1 − yüzde / 100)` ise "Son 24 saatte kaydedilen sıvı, girdiğiniz %X eşiğinin altında…" uyarısı çıkar. Bu uyarı güvenlik yönünde davranır: çevrilemeyen kayıt olsa da çalışır ve o kayıtları metinde belirtir.

## İdrar aralığı

`urineGapHours` boşsa çalışmaz. Doluysa son `wet` veya `both` kaydından bu yana geçen süreye bakılır.

- Hiç idrar kaydı yoksa süre, eşiğin girildiği andan başlar. Yeni kurulan uygulama hemen alarm vermez.
- Uyarı yalnızca **uygulama açıkken** değerlendirilir. Kapalı uygulama haber veremez. Eşiğin girildiği ekranda bu yazar.

## Yeni gıda

Yeni gıda kaydından sonraki `newFoodWindowHours` (varsayılan 48) içinde başlayan döküntü, kusma ve ishal kayıtları "Zaman olarak yakın kayıtlar" başlığıyla listelenir. Altında: "Bu liste yalnızca zamanı gösterir, neden sonuç ilişkisi kurmaz."

Aynı semptom birden çok yeni gıdanın süresine giriyorsa hepsinde görünür. Döküntü kaydı bundan bağımsız olarak acil durum ekranını da açar.

## Testler

Çevirme tablosunun her satırı, ölçek boyu değişimi, karışık birimler, "bugün" ile "son 24 saat" farkı, 23 ve 25 saatlik günler, kayan karşılaştırmada eksik pencere, çevrilemeyen kayıt varken nötr metin, boş eşikte sessizlik, ilk idrar kaydı olmadan başlangıç, 48. saatin sınırı.
