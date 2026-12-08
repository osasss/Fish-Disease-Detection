# Fish Disease Detection — Model & Veri Seti Entegrasyon Dizini

Bu klasör, ileride eğitilecek özel **YOLO (YOLOv8 / YOLO11)**, **ONNX** veya **TensorRT** tabanlı balık tespit ve hastalık sınıflandırma ağırlık dosyaları ile doğrulanmış veri setlerini entegre etmek üzere ayrılmıştır.

## Katman Ayrımı

Fish Disease Detection mimarisi iki bağımsız görme/yorumlama katmanından oluşur:

1. **Nesne Tespit ve Görsel Sınıflandırma Katmanı (`server/services/visionPipeline.ts`)**
   - Balık lokalizasyonu (bounding box), tür sınıfı ve dış lezyon tespiti için tasarlanmıştır.
   - Harici bir YOLO/ONNX çıkarım servisi bağlandığında `.env` içerisinde `DETECTOR_API_URL` tanımlanarak aktif edilebilir.
   - Özel model ağırlıkları eklenene kadar sistem bu durumu kullanıcı arayüzünde açıkça belirtir ve görsel ön değerlendirme için Gemini Multimodal Görme Motorunu kullanır.

2. **Gemini Multimodal Yorumlama ve Raporlama Katmanı (`server/services/geminiVision.ts`)**
   - Tespit edilen balık görüntülerindeki görsel bulguları yorumlar, hastalık belirtilerini anlaşılır Türkçe teknik raporlara dönüştürür ve inceleme adımları önerir.
   - **Önemli:** Görsel bulgular kesin veteriner teşhisi yerine geçmez; yalnızca erken uyarı ve ön tarama amaçlıdır.

## Planlanan Model Dosya Yapısı

```text
models/
├── weights/
│   ├── fish_detector_yolov8.onnx        # Balık tespiti ve tür sınıflandırma (henüz eklenmedi)
│   └── fish_disease_classifier.onnx     # Dış hastalık belirtisi sınıflandırıcı (henüz eklenmedi)
├── datasets/
│   └── README.md                        # Doğrulanmış veteriner etiketli veri seti şeması
└── README.md
```
