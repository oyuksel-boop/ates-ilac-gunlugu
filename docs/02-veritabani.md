# 02 Veritabanı

Yerel veritabanı IndexedDB, erişim katmanı Dexie. Veritabanı adı `ates-ilac-gunlugu`. Sunucu yok.

## Ortak ilkeler

- **Anahtar:** her kayıtta `id` (UUID v4).
- **Zaman:** `at` UTC milisaniye, `tz` IANA adı (örneğin `Europe/London`). Aralıklar yalnızca `at` ile hesaplanır. `tz` gösterim ve takvim günü içindir.
- **Doğum tarihi ve ilaç başlangıç, bitiş günü** saat değil takvim günüdür, `YYYY-MM-DD` olarak saklanır.
- **Ondalık:** sayılar kullanıcının girdiği hassasiyetle, ondalık metin olarak saklanır ("2.5"). Toplamlar tam sayıya ölçeklenerek yapılır. `0.1 + 0.2` hatası bir doz sınırını yanlış gösteremez. Giriş alanları virgül ve noktayı kabul eder.
- **Yumuşak silme:** `deletedAt` dolu kayıt listelerde ve hesaplarda yok sayılır, yedekte taşınır.
- **Demo:** `isDemo` işaretli kayıtlar yedeğe ve gerçek çocuğun raporuna girmez. Demo verisi ayrı bir hayali çocuğa bağlıdır.

Ortak alanlar (`Base`): `id`, `createdAt`, `updatedAt`, `deletedAt?`, `createdBy` (bakıcı), `deviceId`, `isDemo`.

Olay kayıtlarında ek olarak (`Event`): `childId`, `at`, `tz`, `caregiverId`, `note?`.

## Tablolar

| Tablo | Alanlar (ortak alanlar hariç) | İndeksler |
|---|---|---|
| `children` | name, birthDate, color, avatar, photoBlob?, allergies?, conditions?, specialDiet?, archived | `id` |
| `weights` | childId, date, kg | `id, [childId+date]` |
| `caregivers` | name, color, archived | `id` |
| `medications` | aşağıda | `id, childId, [childId+active]` |
| `doses` | aşağıda | `id, [childId+at], [medicationId+at]` |
| `temperatures` | enteredValue, enteredUnit (C, F), celsius, method (ear, forehead, armpit, rectal) | `id, [childId+at]` |
| `illnesses` | childId, startAt, endAt?, tz, title?, autoStarted | `id, [childId+startAt]` |
| `symptoms` | type, severity?, value?, endAt? | `id, [childId+at], [childId+type+at]` |
| `fluids` | type, customName?, given, drunk, breastfeeding? (bkz. 04) | `id, [childId+at]` |
| `meals` | mealType, foods[], portion?, eaten, isNewFood, newFoodNames[] | `id, [childId+at]` |
| `diapers` | kind (wet, dirty, both, dry), urineColor?, wetness? | `id, [childId+at]` |
| `notes` | context? (vaccine, teething, infection, other), text | `id, [childId+at]` |
| `audioNotes` | parentTable, parentId, blob, mimeType, durationMs | `id, parentId` |
| `reminders` | childId, kind (dose, medSchedule, eyedropEnd, water, meal), medicationId?, localTimes[], tz, enabled, icsUid, icsSequence | `id, childId` |
| `alertAcks` | alertKey, childId, acknowledgedAt, caregiverId | `id, alertKey` |
| `audit` | table, recordId, action (create, update, delete, restore), at, caregiverId, before, after | `id, recordId, at` |
| `settings` | tek satır, aşağıda | `key` |

### `medications`

| Alan | Açıklama | Başlangıç |
|---|---|---|
| name, form | form: syrup, tablet, suppository, eyedrop, supplement, other | şablonda ad ve form |
| ingredients[] | normalleştirilmiş etken madde anahtarı ve görünen ad | Calpol: parasetamol, Nurofen: ibuprofen, göz damlası: boş |
| ingredientsUnknown | etken madde bilinmiyor işareti | false |
| concentration? | mgPer, perMl (kutudan) | boş |
| doseAmount, doseUnit | birimler: ml, mg, tablet, fitil, damla, diğer | **boş** |
| minIntervalMinutes | minimum doz aralığı | **boş** |
| maxDoses24h | kayan 24 saatte maksimum sayı | **boş** |
| maxAmount24h | aynı birimde maksimum toplam | **boş** |
| startDate, endDate? | takvim günü | boş |
| scheduleTimes[] | isteğe bağlı günlük hatırlatma saatleri, bütün türler | boş |
| eye?, dropsPerEye?, durationDays? | yalnızca göz damlası | boş |
| color, measuringTool, active, isTemplate | | renk atanır |
| ruleVersion | her kural değişikliğinde artar | 0 |

İlaç biriminde "ölçek" veya "kaşık" yoktur. Kaşık bir ölçü aracıdır, miktar ml olarak girilir. Farklı kaşıkların farklı hacimde olması bu yüzden kayıtları karıştıramaz.

`rulesComplete` saklanmaz, alanlardan türetilir.

### `doses`

| Alan | Açıklama |
|---|---|
| medicationId, amount, unit, measuringTool | unit ilaçtaki birimle aynı olmak zorunda |
| eye?, dropsPerEye? | göz damlası |
| ruleSnapshot | kayıt anındaki kuralın kopyası, ad ve etken maddeler dahil |
| warningsAtSave[] | gösterilen uyarıların kodu, seviyesi ve değişkenleri |
| overridden, overrideNote? | uyarıya rağmen kaydedildi. Kritikte not zorunlu |
| referenceWeightKg? | o günkü kayıtlı kilo, **yalnızca raporda gösterim**. Kural motoruna parametre olarak geçirilmez |

### `settings`

language, country, disclaimerAcceptedAt, activeChildId, activeCaregiverId, tempUnit, feverThresholdC (38.0), urineGapHours (boş), fluidDropPercent (boş), newFoodWindowHours (48), scoopMl (boş), nightMode (auto, on, off) ve saatleri, quietHours, soundsMuted, calendarTitleStyle (neutral, withName), pinHash?, recoveryHash?, lastBackupAt, backupReminderSnoozedUntil, deviceId, schemaVersion.

## İlişkiler

```mermaid
erDiagram
  children ||--o{ weights : has
  children ||--o{ medications : uses
  children ||--o{ doses : receives
  medications ||--o{ doses : logged_as
  children ||--o{ temperatures : has
  children ||--o{ illnesses : has
  children ||--o{ symptoms : has
  children ||--o{ fluids : has
  children ||--o{ meals : has
  children ||--o{ diapers : has
  children ||--o{ notes : has
  caregivers ||--o{ doses : gave
  symptoms ||--o{ audioNotes : has
  notes ||--o{ audioNotes : has
  medications ||--o{ reminders : has
```

Ateşli ölçümler hastalık dönemine kimlikle değil zaman aralığıyla bağlanır. Dönemin başlangıcı düzeltilince bağlantı kendiliğinden doğru kalır.

## Yazma kuralları

- Kayıt ve `audit` satırı aynı işlemde (transaction) yazılır. Biri başarısızsa ikisi de yazılmaz.
- Doz kaydında uyarılar, yazma işleminin içinde okunan son verilerle yeniden hesaplanır.
- Sesli not `audit` içine kopyalanmaz, yalnızca varlığı yazılır.

## Sürümleme

- Her şema değişikliği yeni bir Dexie `version(n).upgrade()` adımıdır. Yayınlanmış adım değiştirilmez.
- Geçiş adımları veri silmez. Alan kaldırılacaksa önce bir sürüm boyunca okunmadan tutulur.
- Her geçiş için, eski şemayla oluşturulmuş örnek veriden başlayan bir test vardır.
- Daha yeni sürümün verisi eski sürümle açılırsa uygulama salt uyarı ekranı gösterir ve yenilemeyi ister. Veriye dokunmaz.

## Yedek dosyası

Uzantı `.aigyedek`. Düz başlık (biçim sürümü, PBKDF2 tuzu ve tur sayısı, AES-GCM IV) ve şifreli gövde. Anahtar: PBKDF2-SHA-256, 600.000 tur. Başlık, AES-GCM ek doğrulama verisi olarak imzalanır. PIN ve kurtarma özetleri yedeğe girmez.

Birleştirme:

1. Dosya önce tamamen çözülür ve doğrulanır. Hata varsa veritabanına hiç yazılmaz.
2. Aynı `id` yoksa eklenir. Varsa `updatedAt` yeni olan kalır. Eşitse `deviceId` sırasıyla kararlı biçimde seçilir.
3. Silinmiş kayıt da bir güncellemedir. Silinen kayıt eski yedekle geri gelmez.
4. `audit` ve `alertAcks` birleşimle eklenir.
5. **İlaç kuralı iki tarafta farklıysa** otomatik seçim yapılmaz, iki kural yan yana gösterilir ve kullanıcı seçer.
6. İki telefonda ayrı oluşturulmuş aynı çocuk veya ilaç bulunabilir (ad ve doğum tarihi ya da ad ve etken madde aynı, `id` farklı). Kullanıcıya "Aynı kişi mi?" diye sorulur, onaylanırsa kayıtlar tek kimliğe bağlanır.
7. İki bakıcı aynı gerçek dozu ayrı telefonlara girmiş olabilir. Birbirine 10 dakikadan yakın aynı ilaç ve miktar, "olası tekrar" listesinde gösterilir. Uygulama kendiliğinden silmez.
8. Ayarlar yalnızca boş kurulumda alınır.

Bütün birleştirme tek işlemde yapılır, ardından özet gösterilir: eklenen, güncellenen, değişmeyen.

## Barındırma notu

IndexedDB alan adına göre ayrılır, klasöre göre değil. `oyuksel-boop.github.io` altında yayınlanan **başka projeler aynı alan adını paylaşır** ve teknik olarak bu veritabanına erişebilir. Bu hesapta güvenilmeyen kod yayınlanmamalıdır. Kalıcı çözüm ayrı bir alan adıdır (bkz. 07).
