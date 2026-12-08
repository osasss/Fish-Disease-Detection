# Fish Disease Detection — Akıllı Balık İzleme ve Hastalık Tespit Sistemi

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Türkçe** | [English](#english-overview)

Fish Disease Detection; fotoğraf, video ve canlı kamera görüntüleri üzerinden balık türü tanımlama, nesne takipli benzersiz sayım, görsel hastalık ön taraması, zaman bazlı izleme ve erken uyarı raporlaması sunan açık kaynaklı, **Türkçe / İngilizce** çift dilli bir su ürünleri izleme web platformudur.

---

## Hızlı Başlangıç (3 Adımda Yerel Çalıştırma)

Projeyi indiren herkes **Firebase kurmadan bile** doğrudan yerel modda çalıştırabilir (kayıtlar tarayıcı `localStorage` alanında otomatik saklanır):

### 1. Repoyu Klonlayın ve Bağımlılıkları Yükleyin

```bash
git clone https://github.com/<kullanici-adiniz>/fish-disease-detection.git
cd fish-disease-detection
npm install
```

### 2. `.env` Dosyasını Oluşturun

```bash
cp .env.example .env
```

`.env` içine kendi [Google AI Studio / Gemini API](https://aistudio.google.com/apikey) anahtarınızı yazın:

```env
GEMINI_API_KEY="AIza..."
GEMINI_MODEL="gemini-2.5-flash"
```

> **Not:** `GEMINI_MODEL` belirtilmezse varsayılan sunucu modeli kullanılır. Genel Gemini API anahtarları için `gemini-2.5-flash` önerilir.

### 3. Uygulamayı Başlatın

```bash
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

---

## İsteğe Bağlı: Kendi Firebase Firestore Veritabanınızı Bağlama

Verilerinizi Google hesabı ile giriş yaparak bulutta (Firebase Firestore) saklamak isterseniz iki yöntemden birini seçebilirsiniz:

### Yöntem A — `.env` Üzerinden (Önerilen)

1. [Firebase Console](https://console.firebase.google.com/) üzerinden yeni bir proje oluşturun.
2. **Authentication → Sign-in method** bölümünden **Google** sağlayıcısını etkinleştirin.
3. **Firestore Database** oluşturun.
4. Web uygulaması ekleyip aldığınız değerleri `.env` dosyasındaki `VITE_FIREBASE_*` alanlarına yapıştırın.

### Yöntem B — JSON Dosyası Üzerinden

```bash
cp firebase-applet-config.example.json firebase-applet-config.json
```

Dosya içindeki alanları kendi Firebase projenizin değerleriyle doldurun (`firebase-applet-config.json` `.gitignore` içindedir, GitHub'a gönderilmez).

### Firestore Güvenlik Kurallarını Yükleme

Repoda kullanıcı bazlı tam izolasyon sağlayan `firestore.rules` ve `firebase.json` hazırdır:

```bash
npm install -g firebase-tools
firebase login
firebase use <FIREBASE_PROJECT_ID>
firebase deploy --only firestore:rules
```

---

## Özellikler

- **Üçlü Görüntü Girişi**:
  - **Fotoğraf Analizi**: JPG, JPEG, PNG, WEBP tekli/çoklu yükleme, etkileşimli bounding box işaretleme, tür dağılımı ve bireysel sağlık incelemesi.
  - **Video Analizi**: MP4, MOV, WEBM kare örnekleme, **ByteTrack-esintili IoU + merkez nesne takipçisi** ile aynı balığın tekrar sayılmasını önleme ve hastalık belirtilerinin zaman aralıklarını kaydetme.
  - **Canlı Kamera**: WebRTC (`MediaDevices API`) ile canlı akış, ayarlanabilir analiz sıklığı, gerçek zamanlı kutucuk çizimi ve oturum kaydı.
- **Genişletilebilir Balık Türleri Kütüphanesi**: 12 yerleşik tür + özel tür ekleme/silme.
- **10 Öncelikli Hastalık Rehberi**: Beyaz Benek (Ichthyophthirius), Saprolegnia, Columnaris, Fin Rot, Dropsy, Argulus, Trichodina, Solungaç Hastalıkları, Deri Lezyonları ve Paraziter Enfeksiyonlar.
- **Zaman Bazlı İzleme**: Saat dilimi (`08:00–09:00`, `09:00–10:00`, `10:00–12:00`, özel saat), Günlük, Haftalık ve Aylık analizler.
- **Otomatik Erken Uyarı Merkezi**: Risk seviyesine göre bildirim üretimi ve `Yeni → İnceleniyor → Kapatıldı` durum takibi.
- **Raporlama ve Dışa Aktarma**: Çok sayfalı **Excel (.xlsx)** ve **PDF** dışa aktarma, yapay zekâ destekli yönetici özeti.
- **Çift Dil & Tema**: Anlık **TR / EN** dil geçişi ve 4 farklı profesyonel renk paleti.

---

## Klasör Yapısı

```text
├── server.ts                            # Express API sunucusu + Vite ara katmanı
├── server/services/geminiVision.ts      # Sunucu tarafı Gemini görme ve yönetici özeti servisi
├── models/README.md                     # İsteğe bağlı özel YOLO/ONNX ağırlık entegrasyon rehberi
├── firestore.rules                      # Üretim Firestore güvenlik kuralları
├── firebase.json                        # Firebase CLI kuralları tanımı
├── firebase-applet-config.example.json  # Örnek Firebase istemci yapılandırma şablonu
├── .env.example                         # Ortam değişkenleri şablonu
├── LICENSE                              # MIT Lisansı
└── src/
    ├── App.tsx                          # Ana uygulama kabuğu, yerel/bulut veri yönetimi
    ├── types/index.ts                   # TypeScript veri modelleri
    ├── data/                            # Türkçe ve İngilizce tür, hastalık ve demo katalogları
    ├── components/                      # BoundingBoxOverlay, SessionDetailModal, ErrorBoundary
    ├── services/
    │   ├── firebase.ts                  # Ortam/JSON tabanlı isteğe bağlı Firebase başlatıcı
    │   ├── firestoreService.ts          # Firestore CRUD işlemleri
    │   ├── i18n.tsx                     # TR / EN dil sağlayıcısı
    │   ├── theme.ts                     # 4 renk paleti yöneticisi
    │   ├── visionClient.ts              # İstemci API çağrıları ve küçük resim sıkıştırma
    │   ├── sessionBuilder.ts            # Oturum ve otomatik uyarı oluşturucu
    │   ├── reportExport.ts              # Excel (.xlsx) ve PDF dışa aktarma motoru
    │   └── tracking/fishTracker.ts      # ByteTrack-esintili nesne takip algoritması
    └── pages/                           # Fotoğraf, Video, Kamera, Türler, Hastalık, Zaman, Uyarı, Geçmiş, Raporlar, Ayarlar
```

## Üretim Derlemesi ve Komutlar

```bash
npm run lint        # TypeScript tip kontrolü
npm run lint:rules  # Firestore güvenlik kuralları doğrulaması
npm run build       # Üretim paketi derleme (dist/)
NODE_ENV=production npm start
```

> **Bilimsel Uyarı:** Fish Disease Detection görüntü tabanlı bir ön tarama ve erken uyarı aracıdır; kesin veteriner teşhisi yerine geçmez. Şüpheli bulgularda su ürünleri mühendisi veya veteriner hekim muayenesi gereklidir.

---

<a id="english-overview"></a>

## English Overview

**Fish Disease Detection** is an open-source, bilingual (**Turkish / English**) aquaculture monitoring web application for fish species identification, object-tracked unique fish counting, visual disease pre-screening, time-window analytics, alert management, and Excel/PDF reporting.

### Quick Start (Works Out of the Box in Local Mode)

```bash
git clone https://github.com/<your-username>/fish-disease-detection.git
cd fish-disease-detection
npm install
cp .env.example .env
```

Set your `GEMINI_API_KEY` (and optionally `GEMINI_MODEL="gemini-2.5-flash"`) inside `.env`, then start the server:

```bash
npm run dev
```

Open `http://localhost:3000`. Without Firebase credentials, the app automatically runs in **Local Mode** and persists sessions, alerts, custom species, and settings in browser `localStorage`.

### Optional Cloud Sync (Bring Your Own Firebase)

To enable Google Sign-In and Firebase Firestore cloud sync:
1. Fill in the `VITE_FIREBASE_*` variables in `.env` (or copy `firebase-applet-config.example.json` to `firebase-applet-config.json`).
2. Enable **Google** authentication and **Firestore Database** in your Firebase Console.
3. Deploy the included security rules: `firebase deploy --only firestore:rules`.

### License

Released under the [MIT License](LICENSE). You are free to fork, customize, self-host, and use it in personal or commercial projects.
