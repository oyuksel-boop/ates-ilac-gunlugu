# 05 Bildirim ve uyarı senaryoları

## Seviyeler

| Seviye | İkon | Sunum | Sessize alınır mı |
|---|---|---|---|
| Bilgi / Info | Daire | Satır veya bant | Evet |
| Dikkat / Caution | Üçgen | Bant veya onay ekranında kutu | Ses ve ana sayfa bandı evet. Onay ekranındaki kutu her zaman görünür |
| Kritik / Critical | Sekizgen, içinde ünlem | Uygulama içi modal, iki adımlı onay | **Hayır** |
| Acil / Emergency | Sekizgen, içinde telefon | Tam ekran, arama düğmeleri | **Hayır** |

Gereksinimdeki üç ikon biçimi korunur. Kritik (ilaç maksimumu) ile Acil (sağlık belirtisi) aynı dış biçimi, farklı iç simgeyi ve farklı başlığı kullanır.

Sessiz saatler yalnızca sesleri ve Bilgi ile Dikkat bantlarını kapatır. Uygulama açık değilken hiçbir uyarı veremez, kapalıyken yalnızca takvim alarmları çalar.

## A. İlaç uyarıları

| Kod | Tetikleyici | Seviye | TR | EN |
|---|---|---|---|---|
| MIN_INTERVAL | Aralık dolmadan doz | Dikkat | Bu ilaç için tanımlı minimum aralık dolmadı. Son kayıt {time}, geçen süre {elapsed}. Bu bir hatırlatmadır, tıbbi onay değildir. | The minimum interval set for this medicine has not passed. Last record {time}, {elapsed} ago. This is a reminder, not medical approval. |
| MIN_INTERVAL (sonraki) | Geçmişe eklenen doz sonrakine yakın | Dikkat | Bu saat, {time} kaydına tanımlı minimum aralıktan daha yakın. | This time is closer to the {time} record than the minimum interval you set. |
| SAME_INGREDIENT | Aynı maddeli başka ürün | Dikkat | Çift doz riski: {medA} ve {medB} aynı etken maddeyi içeriyor ({ingredient}). {medB} kaydından bu yana {elapsed} geçti. | Possible double dose: {medA} and {medB} both contain {ingredient}. {elapsed} since the {medB} record. |
| SAME_INGREDIENT_SETUP | Aynı maddeli ilaç ekleme | Dikkat | {medB} da {ingredient} içeriyor. Birlikte kullanım için doktorunuza veya eczacınıza danışın. | {medB} also contains {ingredient}. Ask your doctor or pharmacist about using them together. |
| INGREDIENT_COUNT | Birleşik sayı küçük maksimumu aşıyor (öneri) | Dikkat | Son 24 saatte {ingredient} içeren ürünlerden toplam {n} doz kayıtlı. Tanımladığınız en düşük maksimum {max}. | {n} doses of products containing {ingredient} in the last 24 hours. The lowest maximum you set is {max}. |
| MAX_NEAR | Bir doz kala veya %80 | Dikkat | 24 saat için tanımlı maksimuma yaklaşılıyor: {n}/{max} doz, {m}/{maxM} {unit}. | Approaching the 24-hour maximum you set: {n}/{max} doses, {m}/{maxM} {unit}. |
| MAX_REACHED | Tam maksimum | Dikkat | 24 saat için tanımlı maksimuma ulaşıldı: {n}/{max} doz, {m}/{maxM} {unit}. | The 24-hour maximum you set has been reached: {n}/{max} doses, {m}/{maxM} {unit}. |
| MAX_EXCEEDED | Aşıyor | **Kritik** | 24 saat için tanımlı maksimum aşılıyor: {n}/{max} doz, {m}/{maxM} {unit}. Doktorunuza veya eczacınıza danışın. | This goes over the 24-hour maximum you set: {n}/{max} doses, {m}/{maxM} {unit}. Contact your doctor or pharmacist. |
| OUT_OF_DATES | Tarih dışında | Dikkat | Bu saat, ilaç için tanımlı kullanım tarihlerinin dışında ({start} – {end}). | This time is outside the dates set for this medicine ({start} – {end}). |
| AMOUNT_DIFFERS | Miktar farklı | Dikkat | Girilen miktar tanımlı tek dozdan farklı. Girilen {amount}, tanımlı {defined}. | The amount entered differs from the single dose you set. Entered {amount}, set {defined}. |
| FUTURE_TIME | 5 dk'dan ileri | Engel | Gelecek bir saat girilemez. | A future time cannot be entered. |
| RULES_MISSING | Kural eksik | Engel | Bu ilacın kuralları henüz girilmedi. Doz kaydı için önce kuralları girin. | The rules for this medicine have not been entered. Enter them before recording a dose. |
| NEXT_DOSE | Her zaman | Bilgi | Tanımlı aralığa göre en erken {time} | Earliest by the interval you set: {time} |
| INTERVAL_DONE | Aralık doldu, uygulama açık | Bilgi | {med}: tanımlı aralık doldu. | {med}: the interval you set has passed. |
| MISSED_DOSE | "Doz atladım" | Bilgi | Atlanan doz için doktorunuza veya eczacınıza danışın. | Ask your doctor or pharmacist about a missed dose. |
| EYEDROP_END | Son gün | Dikkat | {med}: tanımlı kullanım süresi bugün bitiyor. | {med}: the period you set ends today. |
| EYEDROP_ENDED | Süre geçti | Dikkat | {med}: tanımlı kullanım süresi bitti. Doktorunuza veya eczacınıza danışın. | {med}: the period you set has ended. Ask your doctor or pharmacist. |

## B. Acil durum ekranı

Ana metin:

- TR: "Vakit kaybetmeden sağlık kuruluşuna başvurun. Bu uyarı tanı değildir, girdiğiniz kayda göre gösterilir."
- EN: "Seek medical help without delay. This alert is not a diagnosis. It is shown because of what you recorded."

| Kod | Tetikleyici | Gerekçe satırı TR | EN |
|---|---|---|---|
| FEVER_UNDER_3M | Ölçüm anında 3 aylıktan küçük ve ateşli | 3 aydan küçük bebekte ateş kaydedildi: {temp}. | Fever recorded in a baby under 3 months: {temp}. |
| FEVER_39 | Ölçüm ≥ 39,0°C | 39°C veya üzeri ateş kaydedildi: {temp} ({method}). | A temperature of 39°C or above was recorded: {temp} ({method}). |
| FEVER_OVER_3D | Hastalık dönemindeki ilk ateşli ölçümden 72 saatten fazla sonra ateşli ölçüm | Kayıtlara göre ateş 3 günden uzun süredir görülüyor (ilk kayıt {date}). | According to your records, fever has been present for more than 3 days (first record {date}). |
| RED_FLAG | Aşağıdaki belirtilerden biri işaretlendi | Kaydedilen belirti: {symptom}. | Recorded symptom: {symptom}. |
| URINE_GAP | Ebeveynin girdiği süre doldu | Son {h} saatte idrar kaydı yok. Kayıt eksik değilse doktorunuza veya acil sağlık hizmetine başvurun. | No urine recorded in the last {h} hours. Unless a record is missing, contact your doctor or emergency services. |
| FLUID_DROP | Ebeveynin girdiği yüzde | Son 24 saatte kaydedilen sıvı, girdiğiniz %{p} düşüş eşiğine ulaştı. Kayıt eksik değilse doktorunuza veya acil sağlık hizmetine başvurun. | Fluids recorded in the last 24 hours have reached the {p}% drop you set. Unless a record is missing, contact your doctor or emergency services. |

**Acil belirtiler** (işaretlendiği anda, istisnasız): nefes almada zorluk, morarma, bilinç değişikliği, sürekli uyku hali, havale, boyun sertliği, döküntü, susuzluk belirtileri, ağız kuruluğu, aşırı susama, idrar yapmama, genel durumun hızla kötüleşmesi.

Yorum gerektiren noktalar ve alınan kararlar:

- **Döküntü** Ek A'da hem günlük semptom hem acil belirtidir. Güvenli taraf seçildi: her döküntü kaydı acil ekranı açar. Önceden bilinen bir döküntüde bu fazla gelebilir, yine de bastırma seçeneği yoktur.
- **Aşırı susama** Ek A madde 6'da ayrı semptom olarak geçer, madde 7'de adı yoktur. "Susuzluk belirtileri" kapsamında sayıldı. Arayüzde acil bölümdedir.
- **"Uyku" alanı** (az, çok uyudu) acil ekranı açmaz. "Sürekli uyku hali" ayrı ve adıyla işaretlenen bir belirtidir.
- **"İdrar çıkışı azaldı"** günlük alandır. "İdrar yapmama" acil belirtidir.

### Ateş eşiği ayarı

- Ateş sayılacak sıcaklık varsayılan 38,0°C, ayarlanabilir.
- **39°C uyarısı bu ayardan bağımsızdır.** Ayar 39,0'ın üstüne çıkarılamaz.
- 3 aydan küçük bebekte, ayar yükseltilmiş olsa bile 38,0°C geçerli kalır. Ayar düşürülmüşse düşük değer kullanılır.
- 3 ay, doğum tarihine 3 takvim ayı eklenerek hesaplanır.
- °F girişi °C'ye yuvarlanmadan çevrilir: 102,2°F tam 39,0°C'dir.
- Yöntemler arasında dönüştürme yoktur. Eşik, yöntemden bağımsız aynen uygulanır.

### Tekrar ve kapanma

- Yeni tetikleyici ölçüm veya belirti her seferinde ekranı yeniden açar.
- Uygulama yeniden açılınca aynı olay için ekran tekrarlanmaz, bant kalır.
- Ateş bandı, hastalık dönemi bitirilince veya kayıt düzeltilince kalkar. Belirti bandı, belirti bitirilince kalkar. Süre ve yüzde uyarıları yeni kayıtla kalkar.
- Geçmiş tarihli kayıt: tetikleyici saat son 24 saatin içindeyse ekran açılır. Daha eskiyse uyarı bant olarak gösterilir. Tek istisna acil belirtilerdir, onlar her zaman ekran açar.
- Uygulama ateş kaydı yokken "ateş geçti" demez.

### Arama düğmeleri

| Ülke | Düğmeler |
|---|---|
| Birleşik Krallık | 999 (acil), NHS 111 (acil olmayan danışma) |
| Türkiye | 112 |

Ülke ayarı telefonun bulunduğu yeri bilmez. Saat dilimi seçili ülkeden farklıysa "Ülke ayarını kontrol edin" satırı çıkar ve iki ülkenin numaraları birlikte gösterilir.

## C. Nötr gözlemler ve sistem bantları

| Kod | Tetikleyici | Seviye | TR | EN |
|---|---|---|---|---|
| FLUID_LESS / MORE / SAME | Bkz. 04 | Bilgi | Son 24 saatte kaydedilen sıvı önceki günlere göre daha az. | Fluids recorded in the last 24 hours are lower than in the previous days. |
| ILLNESS_STARTED | İlk ateşli ölçüm | Bilgi | Hastalık dönemi başlatıldı. | An illness period has been started. |
| BACKUP_DUE | 7 gün yedek yok | Bilgi | Son yedeğin üzerinden {d} gün geçti. | It has been {d} days since the last backup. |
| UPDATE_READY | Yeni sürüm | Bilgi | Yeni sürüm hazır, yenile. | A new version is ready. Refresh. |
| STORAGE_NOT_PERSISTED | Kalıcı depolama yok | Dikkat | Tarayıcı kayıtların kalıcı olacağını garanti etmiyor. Düzenli yedek alın. | The browser does not guarantee your records will be kept. Back up regularly. |
| TZ_CHANGED | Saat dilimi değişti | Bilgi | Saat dilimi değişti. Geçen süreler doğru hesaplanmaya devam ediyor. Takvim hatırlatıcılarını kontrol edin. | Time zone changed. Elapsed times are still correct. Check your calendar reminders. |
| CLOCK_WRONG | Son kayıt gelecekte | Dikkat | Telefonun saatini kontrol edin. | Check the clock on your phone. |
| SAVE_FAILED | Yazma hatası | Kritik | Kayıt yapılamadı. Bu bilgiyi başka bir yere not edin. | The record could not be saved. Write this down somewhere else. |

## D. İlaç zamanı ve diğer hatırlatıcılar

İlaç zamanı gelince hatırlatma v1'in ana özelliğidir. İki yol birlikte çalışır:

1. **Uygulama açıkken:** tanımlı aralık dolunca ses (açıksa), bant ve halkanın tamamlanması. Metin: "{med}: tanımlı aralık doldu."
2. **Uygulama kapalıyken:** iPhone Takvimi alarmı. Doz kaydından hemen sonra ekranın en belirgin düğmesi "Takvime hatırlatıcı ekle" olur. Web uygulaması takvime kendiliğinden yazamaz, bu yüzden eklemeyi ebeveyn onaylar.

Belirli saatlerde verilen ilaçlar için (yalnızca göz damlası değil, bütün türler) ebeveyn günlük saatleri girebilir. Bunlar bitiş gününe kadar tekrarlayan tek bir takvim dosyası olarak eklenir, böylece her dozda yeniden eklemek gerekmez. Uygulama saat önermez. Girilen saatler tanımlı minimum aralıktan sıksa Dikkat uyarısı (`SCHEDULE_TOO_CLOSE`) çıkar: "Girilen saatler tanımlı minimum aralıktan daha yakın." / "The times entered are closer together than the minimum interval you set."

Takvime dokunmadan, uygulama kapalıyken kendi bildirimini göndermek ancak küçük bir sunucuyla olur. Bu v1'de yoktur ve ayrıca onay ister (bkz. 07).

| Tür | İçerik | Tekrar |
|---|---|---|
| Doz sonrası | Son doz + tanımlı aralık | Tek |
| İlaç programı (göz damlası dahil) | Ebeveynin girdiği günlük saatler, bitiş gününe kadar | Günlük |
| Göz damlası bitişi | Son gün | Tek |
| Su, öğün | Ebeveynin girdiği saatler | Günlük |

- `VALARM` olay anında. Saat dilimli tekrarlar `TZID` ve `VTIMEZONE` ile yazılır, tek seferlik olanlar UTC ile.
- **Gizlilik:** iPhone Takvimi iCloud, Google veya iş hesabıyla eşitlenebilir. Bu yüzden varsayılan başlık nötrdür: "Günlük hatırlatması" / "Diary reminder". İlaç adını eklemek ayrı bir seçimdir ve bu riski açıklar. Çocuğun adı hiçbir zaman yazılmaz.
- Doz başlığı asla "İlaç ver" demez. Açıklama: "Tanımlı aralık bu saatte doluyor. Uygulamayı açıp kayıtları kontrol edin."
- **Eskimiş alarm:** doz düzenlenir veya silinirse, ya da başka bir doz girilirse takvimdeki alarm kendiliğinden değişmez. Uygulama "Takvimdeki eski hatırlatıcı geçersiz olabilir" der ve yenisini önerir.
- Paylaşma sırası: dosyalı Web Share, olmazsa indirme.

### Gerçek telefonda denenecekler

Playwright bunları kanıtlayamaz. Yayından sonra iPhone'da elle denenir:

1. Ana ekrandan açılan uygulamada "Takvime ekle" Takvim ekleme ekranını açıyor mu
2. Paylaş menüsünde Takvim görünmüyorsa Dosyalar'a kaydedip açmak çalışıyor mu
3. Alarm kilit ekranında ve saatte çalıyor mu
4. Odak modu ve sessiz anahtarı açıkken alarm davranışı
5. Rozet izni ve ikon üzerinde sayı
6. Sesli not kaydı ve çalınması
7. `tel:` düğmelerinin arama onayını açması (gerçekten aramadan)

## E. İkon rozeti

iPhone'da rozet için **bildirim izni** gerekir. İzin yalnızca Ayarlar'daki "İkonda sayı göster" açılınca istenir. Açıklamada "Uygulama bildirim göndermez, izin yalnızca sayı içindir" yazar. Rozet yalnızca uygulama açılınca güncellendiği için eski kalabilir. Bu nedenle varsayılan kapalıdır.
