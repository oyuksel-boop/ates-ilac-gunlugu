# Ateş, İlaç ve Beslenme Günlüğü

Küçük çocuklar için ateş, ilaç, sıvı, öğün, bez ve belirti kayıtlarını iPhone'da tutan web uygulaması. Türkçe ve İngilizce çalışır, internetsiz açılır.

**Aç:** https://oyuksel-boop.github.io/ates-ilac-gunlugu/ · **Kurulum:** [KURULUM.md](KURULUM.md)

<img src="docs/qr.png" alt="Uygulama bağlantısının QR kodu" width="180">

> **Bu uygulama tıbbi tavsiye vermez.** İlaç dozları, kullanım süresi ve beslenme miktarları için doktorunuza veya eczacınıza danışın. Doz hesaplamaz, doz önermez, teşhis koymaz. Uyarılar yalnızca sizin girdiğiniz kurallara ve kayıtlara göre çıkar. Uyarı çıkmaması bir şeyin güvenli olduğu anlamına gelmez.

| | | |
|---|---|---|
| ![Ana sayfa](docs/screenshots/tr-day/home.png) | ![Zaman çizelgesi](docs/screenshots/tr-day/timeline.png) | ![Gece modu](docs/screenshots/tr-night/home.png) |

Görüntülerdeki çocuk, ilaçlar ve sayılar hayalidir, kullanım bilgisi değildir.

## Ne yapar?

- Sizin girdiğiniz kurala göre bir sonraki doz için geri sayım
- Erken doz, aynı etken madde ve 24 saatlik maksimum için uyarı
- Ateş grafiği, zaman çizelgesi, sıvı, öğün ve bez özetleri
- Acil belirtilerde arama düğmeleri olan tam ekran uyarı
- Takvim hatırlatıcısı, PDF raporu, parolalı yedek, gece modu

## Sınırları

| İstenen | Durum | Uygulamadaki karşılığı |
|---|---|---|
| Uygulama kapalıyken bildirim | Sunucusuz web uygulamasında yok | iPhone Takvimi alarmı |
| Kilit ekranı geri sayımı | Yok | Uygulama içinde halka, kapalıyken takvim alarmı |
| Saat bildirimi | Doğrudan yok | Takvim alarmı saate de gider |
| İkonda sayı | Yalnızca uygulama açılınca güncellenir | İsteğe bağlı |
| İki telefonda canlı eşitleme | Yok | Yedek dosyasıyla birleştirme |
| Paylaşım bağlantısı | Yok | PDF veya yedek dosyası |

## Gizlilik

Kayıtlar yalnızca telefonda durur. Uygulama kendi dosyalarını yüklemek dışında ağ isteği yapmaz; analitik, reklam ve hesap yoktur. Sayfayı barındıran GitHub, her web sitesi gibi ziyaretçinin IP adresini görebilir, ama hiçbir kayıt GitHub'a gitmez. Yedek dosyası parolayla şifrelenir. Telefondaki kayıtları uygulama ayrıca şifrelemez, bunun için telefonunuzun parolasını açık tutun. **Ana ekrandaki ikonu silmek kayıtları siler.**

---

## English

A web app for iPhone that records a young child's temperature, medicines, fluids, meals, nappies and symptoms. It works in Turkish and English, and offline. [Open it](https://oyuksel-boop.github.io/ates-ilac-gunlugu/) or read the [installation guide](KURULUM.md#installation-iphone).

**This app does not give medical advice.** It does not calculate or suggest doses and does not diagnose. Alerts come only from the rules and records you enter. No alert does not mean that something is safe. Ask your doctor or pharmacist about medicine doses, how long to use them, and feeding amounts.

It cannot alert you while it is closed, so it adds alarms to the iPhone Calendar. There is no live sync between phones; records move with a password-protected backup file. Records stay on the phone and are never sent anywhere. Deleting the Home Screen icon deletes them.

## Geliştirme / Development

```
npm ci
npm run dev
npm test          # birim testleri / unit tests
npm run build
npm run e2e       # npx playwright install webkit
npm run assets    # ikon, açılış görselleri, QR
```

Tasarım belgeleri `docs/` klasöründedir.
