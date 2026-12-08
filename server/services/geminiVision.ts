import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 15 * 1024 * 1024; // ~11MB decoded image cap

export function getActiveGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
}

function supportsThinkingLevel(model: string): boolean {
  return model.startsWith('gemini-4') || model.startsWith('gemini-3');
}

export interface RawDetection {
  species: string;
  scientificName: string;
  confidence: number;
  bbox: {
    ymin: number;
    xmin: number;
    ymax: number;
    xmax: number;
  };
  healthStatus: 'Sağlıklı Görünüyor' | 'Hastalık Şüphesi' | 'Belirsiz';
  suspectedDisease: string;
  symptoms: string[];
  riskLevel: 'Düşük' | 'Orta' | 'Yüksek' | 'Kritik';
  diseaseConfidence: number;
}

export interface VisionAnalysisResponse {
  insufficientQuality: boolean;
  qualityNote: string;
  detections: RawDetection[];
  abnormalBehaviors: string[];
  recommendedSteps: string[];
  aiSummary: string;
  modelEngine: string;
  disclaimer: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY sunucu ortam değişkeni yapılandırılmamış.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeBase64Payload(imageBase64: string, mimeType: string): { cleanBase64: string; normalizedMime: string } {
  const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
    throw new Error('Desteklenmeyen görüntü formatı. Yalnızca JPG, JPEG, PNG veya WEBP kabul edilir.');
  }
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
  if (!cleanBase64 || cleanBase64.length > MAX_BASE64_LENGTH) {
    throw new Error('Görüntü boyutu izin verilen sınırı aşıyor veya boş.');
  }
  return { cleanBase64, normalizedMime };
}

const DETECTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    insufficientQuality: {
      type: Type.BOOLEAN,
      description: 'Görüntü çok bulanık, karanlık, balık içermiyor veya analiz edilemeyecek durumdaysa true.',
    },
    qualityNote: {
      type: Type.STRING,
      description: 'Görüntü kalitesi notu. Yetersizse "Yetersiz Görüntü / Analiz Edilemedi" ile başlamalı.',
    },
    detections: {
      type: Type.ARRAY,
      description: 'Görüntüde tespit edilen her bir balık için ayrı nesne.',
      items: {
        type: Type.OBJECT,
        properties: {
          species: {
            type: Type.STRING,
            description: 'Balık türünün Türkçe adı (ör. Sazan, Alabalık, Levrek, Çipura, Koi, Somon, Tilapia, Japon Balığı, Beta, Guppy, Hamsi, Sardalya veya belirlenemiyorsa "Tanımlanamayan Balık").',
          },
          scientificName: {
            type: Type.STRING,
            description: 'Türün bilimsel Latince adı (ör. Cyprinus carpio).',
          },
          confidence: {
            type: Type.NUMBER,
            description: 'Tür tanıma güven skoru (0 ile 100 arası).',
          },
          bbox: {
            type: Type.OBJECT,
            description: 'Balığın görüntüdeki 0-1000 ölçeğinde normalize edilmiş sınırlayıcı kutu koordinatları.',
            properties: {
              ymin: { type: Type.NUMBER },
              xmin: { type: Type.NUMBER },
              ymax: { type: Type.NUMBER },
              xmax: { type: Type.NUMBER },
            },
            required: ['ymin', 'xmin', 'ymax', 'xmax'],
          },
          healthStatus: {
            type: Type.STRING,
            description: 'Yalnızca şu değerlerden biri: "Sağlıklı Görünüyor", "Hastalık Şüphesi", "Belirsiz".',
          },
          suspectedDisease: {
            type: Type.STRING,
            description: 'Görsel bulgu varsa hastalık/belirti adı (ör. "Ichthyophthirius (Beyaz Benek)", "Saprolegnia (Mantar Enfeksiyonu)", "Columnaris", "Fin Rot (Yüzgeç Erimesi)", "Dropsy (Karın Şişliği)", "Argulus (Balık Biti)", "Trichodina", "Solungaç Hastalıkları", "Deri Lezyonları", "Paraziter Enfeksiyonlar"), sağlıklı ise "Yok".',
          },
          symptoms: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Gözlenen dış görsel belirtiler listesi (yoksa boş dizi).',
          },
          riskLevel: {
            type: Type.STRING,
            description: 'Yalnızca şu değerlerden biri: "Düşük", "Orta", "Yüksek", "Kritik".',
          },
          diseaseConfidence: {
            type: Type.NUMBER,
            description: 'Hastalık şüphesi güven skoru (0-100 arası, sağlıklı ise 0).',
          },
        },
        required: [
          'species',
          'scientificName',
          'confidence',
          'bbox',
          'healthStatus',
          'suspectedDisease',
          'symptoms',
          'riskLevel',
          'diseaseConfidence',
        ],
      },
    },
    abnormalBehaviors: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Görüntüden gözlemlenebilen anormal duruş/davranış ipuçları (ör. yüzeyde soluma, yan yatma, sürüden ayrılma). Yoksa boş dizi.',
    },
    recommendedSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Önerilen kontrol, su kalitesi ölçümü ve veteriner inceleme adımları.',
    },
    aiSummary: {
      type: Type.STRING,
      description: 'Kısa, bilimsel, Türkçe görsel değerlendirme özeti. Kesin veteriner teşhisi olmadığını vurgular.',
    },
  },
  required: [
    'insufficientQuality',
    'qualityNote',
    'detections',
    'abnormalBehaviors',
    'recommendedSteps',
    'aiSummary',
  ],
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function normalizeHealthStatus(val: string): RawDetection['healthStatus'] {
  if (val === 'Hastalık Şüphesi') return 'Hastalık Şüphesi';
  if (val === 'Belirsiz') return 'Belirsiz';
  return 'Sağlıklı Görünüyor';
}

function normalizeRiskLevel(val: string): RawDetection['riskLevel'] {
  if (val === 'Kritik' || val === 'Yüksek' || val === 'Orta' || val === 'Düşük') {
    return val;
  }
  return 'Düşük';
}

export async function analyzeFishImageWithGemini(params: {
  imageBase64: string;
  mimeType: string;
  knownSpecies: string[];
  mode: 'photo' | 'video_frame' | 'live_camera';
  language?: 'tr' | 'en';
}): Promise<VisionAnalysisResponse> {
  const isEn = params.language === 'en';
  const { cleanBase64, normalizedMime } = sanitizeBase64Payload(params.imageBase64, params.mimeType);
  const ai = getGeminiClient();

  const speciesList = params.knownSpecies.slice(0, 40).join(', ');
  const isFastMode = params.mode === 'video_frame' || params.mode === 'live_camera';

  const systemInstruction = isEn
    ? `You are the Fish Disease Detection aquaculture monitoring and visual pre-screening engine.
Your tasks:
1. Detect every individual fish in the image and return accurate [ymin, xmin, ymax, xmax] bounding box coordinates normalized to 0-1000.
2. Known species library: ${speciesList}. Match detected fish to these species when appropriate, or provide the accurate English common name.
3. Only report external disease signs ACTUALLY visible in the image (Ichthyophthirius / White Spot, Saprolegnia / Fungal Infection, Columnaris, Fin Rot, Dropsy, Argulus / Fish Louse, Trichodina, Gill Diseases, Skin Lesions, Parasitic Infections).
4. NEVER hallucinate diseases on healthy-looking fish. If healthy, set healthStatus="Sağlıklı Görünüyor", suspectedDisease="Yok", riskLevel="Düşük", diseaseConfidence=0.
5. IMPORTANT: Always keep the enum fields healthStatus strictly one of ["Sağlıklı Görünüyor", "Hastalık Şüphesi", "Belirsiz"] and riskLevel strictly one of ["Düşük", "Orta", "Yüksek", "Kritik"].
6. If the image contains no fish, is severely blurry, or cannot be analyzed, set insufficientQuality=true and start qualityNote with "Insufficient Image / Unable to Analyze".
7. Do not issue a definitive veterinary diagnosis; frame findings as visual pre-screening observations. Write all descriptive text (species, suspectedDisease when present, symptoms, abnormalBehaviors, recommendedSteps, qualityNote, aiSummary) in clear, professional English.`
    : `Sen Fish Disease Detection su ürünleri izleme ve ön tarama görsel analiz motorusun.
Görevlerin:
1. Görüntüdeki her bir balığı ayrı ayrı tespit et ve [ymin, xmin, ymax, xmax] koordinatlarını 0-1000 ölçeğinde hassas biçimde belirle.
2. Bilinen tür kütüphanesi: ${speciesList}. Görüntüdeki balıkları mümkünse bu türlerle, farklıysa doğru Türkçe tür adıyla eşleştir.
3. Yalnızca görüntüde GERÇEKTEN gözlemlenebilen dış hastalık belirtilerini (Ichthyophthirius/Beyaz Benek, Saprolegnia/Mantar, Columnaris, Fin Rot/Yüzgeç Erimesi, Dropsy/Karın Şişliği, Argulus/Balık Biti, Trichodina, Solungaç Hastalıkları, Deri Lezyonları, Paraziter Enfeksiyonlar) raporla.
4. Sağlıklı görünen balıklara ASLA uydurma hastalık ekleme. Sağlıklı görünüyorsa healthStatus="Sağlıklı Görünüyor", suspectedDisease="Yok", riskLevel="Düşük", diseaseConfidence=0 olarak işaretle.
5. Görüntüde balık yoksa, aşırı bulanıksa veya analiz edilemeyecek kadar düşük kaliteliyse insufficientQuality=true yap ve qualityNote alanını "Yetersiz Görüntü / Analiz Edilemedi" ile başlat.
6. Kesin veteriner teşhisi koyma; her zaman görsel bulgulara dayalı ön değerlendirme dili kullan. Tüm metinleri açık ve profesyonel Türkçe yaz.`;

  const promptText = isEn
    ? isFastMode
      ? 'Detect all fish in this video/camera frame with bounding box coordinates, identify their species and visible external health indicators, and output strictly according to the JSON schema in English (keeping healthStatus and riskLevel canonical enum values).'
      : 'Carefully examine this fish photograph. Mark every fish individually with a bounding box, identify species distribution and any visible external disease signs with scientific restraint, and output strictly according to the JSON schema in English (keeping healthStatus and riskLevel canonical enum values).'
    : isFastMode
      ? 'Bu video/kamera karesindeki tüm balıkları bounding box koordinatlarıyla tespit et, türlerini ve görünür dış sağlık durumlarını JSON şemasına göre raporla.'
      : 'Bu balık fotoğrafını detaylı incele. Görüntüdeki tüm balıkları ayrı ayrı bounding box ile işaretle, tür dağılımını ve dış hastalık belirtilerini bilimsel ihtiyatla JSON şemasına uygun olarak analiz et.';

  const activeModel = getActiveGeminiModel();
  const response = await ai.models.generateContent({
    model: activeModel,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: normalizedMime,
            data: cleanBase64,
          },
        },
        { text: promptText },
      ],
    },
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: DETECTION_RESPONSE_SCHEMA,
      ...(supportsThinkingLevel(activeModel)
        ? {
            thinkingConfig: {
              thinkingLevel: isFastMode ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM,
            },
          }
        : {}),
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error(
      isEn ? 'AI vision service returned an empty response.' : 'Yapay zeka servisinden boş yanıt döndü.'
    );
  }

  let parsed: Partial<VisionAnalysisResponse>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      isEn
        ? 'Failed to parse AI response into the expected JSON format.'
        : 'Yapay zeka yanıtı beklenen JSON formatında çözümlenemedi.'
    );
  }

  const normalizedDetections: RawDetection[] = Array.isArray(parsed.detections)
    ? parsed.detections.slice(0, 60).map((d) => {
        const ymin = clamp(Number(d?.bbox?.ymin ?? 100), 0, 1000);
        const xmin = clamp(Number(d?.bbox?.xmin ?? 100), 0, 1000);
        const ymax = clamp(Number(d?.bbox?.ymax ?? ymin + 150), ymin + 10, 1000);
        const xmax = clamp(Number(d?.bbox?.xmax ?? xmin + 150), xmin + 10, 1000);
        const healthStatus = normalizeHealthStatus(String(d?.healthStatus ?? 'Sağlıklı Görünüyor'));
        const suspectedDisease =
          healthStatus === 'Sağlıklı Görünüyor'
            ? 'Yok'
            : String(
                d?.suspectedDisease ?? (isEn ? 'Suspected Visual Anomaly' : 'Görsel Anomali Şüphesi')
              ).slice(0, 120);

        return {
          species: String(
            d?.species ?? (isEn ? 'Unidentified Fish' : 'Tanımlanamayan Balık')
          ).slice(0, 80),
          scientificName: String(d?.scientificName ?? (isEn ? 'Unknown' : 'Bilinmiyor')).slice(0, 100),
          confidence: Math.round(clamp(Number(d?.confidence ?? 70), 0, 100)),
          bbox: { ymin, xmin, ymax, xmax },
          healthStatus,
          suspectedDisease,
          symptoms: Array.isArray(d?.symptoms)
            ? d.symptoms.slice(0, 8).map((s) => String(s).slice(0, 160))
            : [],
          riskLevel: healthStatus === 'Sağlıklı Görünüyor' ? 'Düşük' : normalizeRiskLevel(String(d?.riskLevel ?? 'Orta')),
          diseaseConfidence:
            healthStatus === 'Sağlıklı Görünüyor'
              ? 0
              : Math.round(clamp(Number(d?.diseaseConfidence ?? 65), 0, 100)),
        };
      })
    : [];

  return {
    insufficientQuality: Boolean(parsed.insufficientQuality),
    qualityNote: String(
      parsed.qualityNote ??
        (parsed.insufficientQuality
          ? isEn
            ? 'Insufficient Image / Unable to Analyze'
            : 'Yetersiz Görüntü / Analiz Edilemedi'
          : isEn
            ? 'Image quality is sufficient for visual pre-screening.'
            : 'Görüntü kalitesi görsel ön tarama için yeterli.')
    ).slice(0, 300),
    detections: normalizedDetections,
    abnormalBehaviors: Array.isArray(parsed.abnormalBehaviors)
      ? parsed.abnormalBehaviors.slice(0, 10).map((b) => String(b).slice(0, 200))
      : [],
    recommendedSteps: Array.isArray(parsed.recommendedSteps)
      ? parsed.recommendedSteps.slice(0, 8).map((r) => String(r).slice(0, 220))
      : [
          isEn
            ? 'Verify key water quality parameters (temperature, dissolved oxygen, pH, ammonia).'
            : 'Su parametrelerini (sıcaklık, çözünmüş oksijen, pH, amonyak) kontrol edin.',
        ],
    aiSummary: String(
      parsed.aiSummary ??
        (isEn
          ? 'Visual pre-screening completed. These results do not constitute a definitive veterinary diagnosis.'
          : 'Görsel ön değerlendirme tamamlandı. Bu sonuçlar kesin veteriner teşhisi değildir.')
    ).slice(0, 2200),
    modelEngine: 'Fish Disease Detection',
    disclaimer: isEn
      ? 'Important Notice: This analysis is an image-based AI pre-screening and does not replace a definitive veterinary diagnosis. Please consult an aquaculture specialist or veterinarian for suspected findings.'
      : 'Önemli Uyarı: Bu analiz görüntü tabanlı yapay zekâ ön taramasıdır; kesin veteriner teşhisi yerine geçmez. Şüpheli bulgularda su ürünleri mühendisi veya veteriner hekim kontrolü gereklidir.',
  };
}

export async function generateExecutiveReportSummary(payload: {
  periodLabel: string;
  totalSessions: number;
  totalUniqueFish: number;
  healthyFish: number;
  suspectedFish: number;
  topSpecies: { species: string; count: number }[];
  topDiseases: { disease: string; count: number; maxRisk: string }[];
  includesDemo: boolean;
  language?: 'tr' | 'en';
}): Promise<string> {
  const isEn = payload.language === 'en';
  const ai = getGeminiClient();

  const prompt = isEn
    ? `Prepare a concise, objective, scientific English executive summary (maximum 3 paragraphs) for aquaculture facility managers based on the Fish Disease Detection monitoring data below. Focus on visual observations and recommended operational checks without making a definitive veterinary diagnosis.
Period: ${payload.periodLabel}
Analysis Sessions: ${payload.totalSessions}
Total Unique Fish Observations: ${payload.totalUniqueFish}
Appearing Healthy: ${payload.healthyFish}
Suspected Disease: ${payload.suspectedFish}
Top Species: ${payload.topSpecies.map((s) => `${s.species} (${s.count})`).join(', ') || 'None'}
Suspected Disease Findings: ${payload.topDiseases.map((d) => `${d.disease} (${d.count} fish, Risk: ${d.maxRisk})`).join(', ') || 'None'}
Includes Demo Data: ${payload.includesDemo ? 'Yes (explicitly note in the report that demo records are included)' : 'No'}`
    : `Aşağıdaki Fish Disease Detection izleme verilerine dayanarak su ürünleri tesisi yöneticileri için kısa, nesnel ve bilimsel bir Türkçe yönetici özeti (maksimum 3 paragraf) hazırla. Kesin veteriner teşhisi koymadan görsel bulgular ve önerilen aksiyonlara odaklan.
Dönem: ${payload.periodLabel}
Analiz Oturumu Sayısı: ${payload.totalSessions}
Toplam Benzersiz Balık Gözlemi: ${payload.totalUniqueFish}
Sağlıklı Görünen: ${payload.healthyFish}
Hastalık Şüphesi Bulunan: ${payload.suspectedFish}
Öne Çıkan Türler: ${payload.topSpecies.map((s) => `${s.species} (${s.count})`).join(', ') || 'Yok'}
Tespit Edilen Şüpheli Bulgular: ${payload.topDiseases.map((d) => `${d.disease} (${d.count} balık, Risk: ${d.maxRisk})`).join(', ') || 'Şüpheli bulgu yok'}
Demo Verisi İçeriyor mu: ${payload.includesDemo ? 'Evet (raporda demo kayıtları dahil edildiğini açıkça belirt)' : 'Hayır'}`;

  const activeModel = getActiveGeminiModel();
  const response = await ai.models.generateContent({
    model: activeModel,
    contents: prompt,
    config: {
      systemInstruction: isEn
        ? 'You are an aquaculture health and biometric monitoring reporting assistant. Produce a plain, professional English executive summary in concise paragraphs without bullet points.'
        : 'Sen su ürünleri sağlığı ve biyometrik izleme raporlama asistanısın. Düz, profesyonel, maddesiz veya kısa paragraflı Türkçe yönetici özeti üret.',
      ...(supportsThinkingLevel(activeModel)
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : {}),
    },
  });

  return (
    response.text ??
    (isEn ? 'Unable to generate executive summary.' : 'Yönetici özeti oluşturulamadı.')
  ).trim();
}
