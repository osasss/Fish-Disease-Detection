import type {
  AnalysisSession,
  DiseaseAlert,
  DiseaseReferenceInfo,
  FishSpeciesInfo,
} from '../types';
import type { Language } from '../services/i18n';
import {
  BUILTIN_SAMPLE_IMAGES_EN,
  buildLabeledDemoDatasetEn,
  DEFAULT_FISH_SPECIES_EN,
  PRIORITY_DISEASES_EN,
} from './catalogEn';

export function getBuiltinSampleImages(lang: Language) {
  return lang === 'en' ? BUILTIN_SAMPLE_IMAGES_EN : BUILTIN_SAMPLE_IMAGES;
}

export function getDefaultFishSpecies(lang: Language): FishSpeciesInfo[] {
  return lang === 'en' ? DEFAULT_FISH_SPECIES_EN : DEFAULT_FISH_SPECIES;
}

export function getPriorityDiseases(lang: Language): DiseaseReferenceInfo[] {
  return lang === 'en' ? PRIORITY_DISEASES_EN : PRIORITY_DISEASES;
}

export const BUILTIN_SAMPLE_IMAGES = [
  {
    id: 'sample_carp',
    title: 'Demo Örnek — Sazan ve Koi Tankı',
    description: 'Oksijenlendirilmiş tatlı su izleme tankında Sazan ve Koi bireyleri (5 balık).',
    url: '/src/assets/images/sample_carp_pond_1796709028793.jpg',
    speciesHint: 'Sazan, Koi',
  },
  {
    id: 'sample_trout',
    title: 'Demo Örnek — Gökkuşağı Alabalığı Kanalı',
    description: 'Berrak tatlı su yetiştiricilik kanalında yüzen Alabalık sürüsü (4 balık).',
    url: '/src/assets/images/sample_trout_tank_1796709029243.jpg',
    speciesHint: 'Alabalık',
  },
  {
    id: 'sample_seabass',
    title: 'Demo Örnek — Levrek ve Çipura Kafesi',
    description: 'Deniz kafes ortamında sürü halinde yüzen Levrek ve Çipura (6 balık).',
    url: '/src/assets/images/sample_seabass_cage_1796709035305.jpg',
    speciesHint: 'Levrek, Çipura',
  },
];

export const DEFAULT_FISH_SPECIES: FishSpeciesInfo[] = [
  {
    id: 'sp_sazan',
    name: 'Sazan',
    scientificName: 'Cyprinus carpio',
    habitat: 'Tatlı Su',
    optimalTemp: '18–26 °C',
    optimalPh: '6.8–8.0',
    visualFeatures: 'Altın-kahverengi büyük pullar, ağız kenarında iki çift bıyık, uzun sırt yüzgeci.',
    commonDiseases: ['Ichthyophthirius (Beyaz Benek)', 'Saprolegnia (Mantar Enfeksiyonu)', 'Argulus (Balık Biti)', 'Dropsy (Karın Şişliği)'],
  },
  {
    id: 'sp_alabalik',
    name: 'Alabalık',
    scientificName: 'Oncorhynchus mykiss',
    habitat: 'Tatlı Su',
    optimalTemp: '10–16 °C',
    optimalPh: '6.5–7.8',
    visualFeatures: 'Gümüşi gövde, yan çizgi boyunca pembe-kızıl şerit, sırt ve kuyrukta siyah benekler.',
    commonDiseases: ['Saprolegnia (Mantar Enfeksiyonu)', 'Columnaris', 'Fin Rot (Yüzgeç Erimesi)', 'Solungaç Hastalıkları'],
  },
  {
    id: 'sp_levrek',
    name: 'Levrek',
    scientificName: 'Dicentrarchus labrax',
    habitat: 'Tuzlu Su',
    optimalTemp: '15–24 °C',
    optimalPh: '7.8–8.4',
    visualFeatures: 'Uzun gümüşi-gri aerodinamik gövde, iki ayrı sırt yüzgeci, solungaç kapağında koyu leke.',
    commonDiseases: ['Solungaç Hastalıkları', 'Paraziter Enfeksiyonlar', 'Deri Lezyonları', 'Fin Rot (Yüzgeç Erimesi)'],
  },
  {
    id: 'sp_cipura',
    name: 'Çipura',
    scientificName: 'Sparus aurata',
    habitat: 'Tuzlu Su',
    optimalTemp: '18–26 °C',
    optimalPh: '7.8–8.4',
    visualFeatures: 'Oval yüksek gövde, gözler arasında belirgin altın sarısı bant, solungaç kenarında siyah benek.',
    commonDiseases: ['Solungaç Hastalıkları', 'Paraziter Enfeksiyonlar', 'Deri Lezyonları'],
  },
  {
    id: 'sp_somon',
    name: 'Somon',
    scientificName: 'Salmo salar',
    habitat: 'Acı Su',
    optimalTemp: '8–14 °C',
    optimalPh: '6.8–8.0',
    visualFeatures: 'Mavimsi-gümüş sırt, yağ yüzgeci (adipoz), üst yarıda seyrek siyah lekeler.',
    commonDiseases: ['Saprolegnia (Mantar Enfeksiyonu)', 'Solungaç Hastalıkları', 'Paraziter Enfeksiyonlar'],
  },
  {
    id: 'sp_tilapia',
    name: 'Tilapia',
    scientificName: 'Oreochromis niloticus',
    habitat: 'Tatlı Su',
    optimalTemp: '24–30 °C',
    optimalPh: '6.5–8.5',
    visualFeatures: 'Yandan basık gövde, kuyruk yüzgecinde düzenli dikey koyu çizgiler, uzun sırt yüzgeci.',
    commonDiseases: ['Columnaris', 'Trichodina', 'Dropsy (Karın Şişliği)', 'Deri Lezyonları'],
  },
  {
    id: 'sp_japon',
    name: 'Japon Balığı',
    scientificName: 'Carassius auratus',
    habitat: 'Tatlı Su',
    optimalTemp: '18–23 °C',
    optimalPh: '7.0–7.8',
    visualFeatures: 'Parlak turuncu-altın veya beyaz-kırmızı gövde, bıyıksız ağız, çatallı veya tül kuyruk.',
    commonDiseases: ['Ichthyophthirius (Beyaz Benek)', 'Dropsy (Karın Şişliği)', 'Fin Rot (Yüzgeç Erimesi)', 'Argulus (Balık Biti)'],
  },
  {
    id: 'sp_koi',
    name: 'Koi',
    scientificName: 'Cyprinus rubrofuscus',
    habitat: 'Tatlı Su',
    optimalTemp: '15–25 °C',
    optimalPh: '7.0–8.2',
    visualFeatures: 'Belirgin beyaz, kırmızı, turuncu ve siyah desenler; ağız kenarında bıyıklar, güçlü gövde.',
    commonDiseases: ['Ichthyophthirius (Beyaz Benek)', 'Argulus (Balık Biti)', 'Deri Lezyonları', 'Saprolegnia (Mantar Enfeksiyonu)'],
  },
  {
    id: 'sp_beta',
    name: 'Beta',
    scientificName: 'Betta splendens',
    habitat: 'Tatlı Su',
    optimalTemp: '24–28 °C',
    optimalPh: '6.5–7.5',
    visualFeatures: 'Canlı mavi/kırmızı/mor tonlar, geniş akışkan sırt, anal ve kuyruk yüzgeçleri.',
    commonDiseases: ['Fin Rot (Yüzgeç Erimesi)', 'Ichthyophthirius (Beyaz Benek)', 'Dropsy (Karın Şişliği)'],
  },
  {
    id: 'sp_guppy',
    name: 'Guppy',
    scientificName: 'Poecilia reticulata',
    habitat: 'Tatlı Su',
    optimalTemp: '22–27 °C',
    optimalPh: '7.0–8.0',
    visualFeatures: 'Küçük ince gövde, erkeklerde yoğun renkli yelpaze kuyruk, dişilerde sade gümüş-gri ton.',
    commonDiseases: ['Ichthyophthirius (Beyaz Benek)', 'Fin Rot (Yüzgeç Erimesi)', 'Columnaris'],
  },
  {
    id: 'sp_hamsi',
    name: 'Hamsi',
    scientificName: 'Engraulis encrasicolus',
    habitat: 'Tuzlu Su',
    optimalTemp: '10–20 °C',
    optimalPh: '7.9–8.3',
    visualFeatures: 'İnce uzun gövde, çıkık üst çene, mavi-yeşil sırt ve parlak gümüşi yan şerit.',
    commonDiseases: ['Paraziter Enfeksiyonlar', 'Solungaç Hastalıkları'],
  },
  {
    id: 'sp_sardalya',
    name: 'Sardalya',
    scientificName: 'Sardina pilchardus',
    habitat: 'Tuzlu Su',
    optimalTemp: '12–22 °C',
    optimalPh: '7.9–8.3',
    visualFeatures: 'Gümüşi yan gövde, solungaç kapağında ışınsal oluklar, yan hat boyunca koyu nokta dizisi.',
    commonDiseases: ['Paraziter Enfeksiyonlar', 'Deri Lezyonları'],
  },
];

export const PRIORITY_DISEASES: DiseaseReferenceInfo[] = [
  {
    id: 'dis_ich',
    name: 'Ichthyophthirius (Beyaz Benek)',
    scientificOrAlt: 'Ichthyophthirius multifiliis',
    category: 'Paraziter',
    typicalRisk: 'Yüksek',
    visualSymptoms: [
      'Gövde, yüzgeç ve solungaçlarda tuz tanesi büyüklüğünde beyaz kistler',
      'Yüzgeçlerde sıkışma ve soluk mukus artışı',
      'Sürtünme ve huzursuz yüzme davranışı',
    ],
    commonlyAffected: ['Sazan', 'Koi', 'Japon Balığı', 'Alabalık', 'Guppy', 'Beta'],
    inspectionSteps: [
      'Şüpheli bireyleri karantina tankına ayırın.',
      'Su sıcaklığı dalgalanmalarını ve amonyak/nitrit seviyelerini ölçün.',
      'Mikroskobik deri kazıntısı doğrulaması için su ürünleri veteriner hekimine başvurun.',
    ],
  },
  {
    id: 'dis_saprolegnia',
    name: 'Saprolegnia (Mantar Enfeksiyonu)',
    scientificOrAlt: 'Saprolegniasis (Su Küfü)',
    category: 'Mantar',
    typicalRisk: 'Yüksek',
    visualSymptoms: [
      'Deri, yüzgeç veya yaralı dokuda pamuksu beyaz-gri ipliksi yapılar',
      'Doku etrafında kızarıklık veya matlaşma',
      'Halsizlik ve yem alımında azalma',
    ],
    commonlyAffected: ['Alabalık', 'Somon', 'Sazan', 'Koi'],
    inspectionSteps: [
      'Tank içi mekanik yaralanma veya ağ sürtünmesi kaynaklarını kontrol edin.',
      'Organik yük ve çözünmüş oksijen düzeylerini denetleyin.',
      'Veteriner onayı ile izole bakım protokolü uygulayın.',
    ],
  },
  {
    id: 'dis_columnaris',
    name: 'Columnaris',
    scientificOrAlt: 'Flavobacterium columnare',
    category: 'Bakteriyel',
    typicalRisk: 'Kritik',
    visualSymptoms: [
      'Sırt bölgesinde eyer şeklinde soluk/gri-beyaz lezyonlar',
      'Ağız çevresinde pamuksu görünümlü soluk doku',
      'Yüzgeç uçlarında hızlı aşınma ve solungaç nekrozu',
    ],
    commonlyAffected: ['Alabalık', 'Tilapia', 'Sazan', 'Guppy'],
    inspectionSteps: [
      'Stok yoğunluğunu ve yüksek su sıcaklığı stresini acilen gözden geçirin.',
      'Etkilenen havuzun ekipmanlarını diğer birimlerden izole edin.',
      'Bakteriyolojik teşhis için veteriner hekim örneklemesi planlayın.',
    ],
  },
  {
    id: 'dis_finrot',
    name: 'Fin Rot (Yüzgeç Erimesi)',
    scientificOrAlt: 'Bakteriyel Yüzgeç Çürümesi',
    category: 'Bakteriyel',
    typicalRisk: 'Orta',
    visualSymptoms: [
      'Kuyruk ve sırt yüzgeci kenarlarında yıpranma, parçalanma',
      'Yüzgeç kenarlarında beyazımsı veya kızarık şerit',
      'İleri aşamada yüzgeç ışınlarının kısalması',
    ],
    commonlyAffected: ['Beta', 'Japon Balığı', 'Guppy', 'Alabalık', 'Levrek'],
    inspectionSteps: [
      'Su kalitesini (amonyak, nitrit, nitrat, pH) acilen test edin.',
      'Bireyler arası agresif ısırma veya yüksek akıntı stresini değerlendirin.',
      'Kısmi su değişimi ve uzman incelemesi ile ilerlemeyi takip edin.',
    ],
  },
  {
    id: 'dis_dropsy',
    name: 'Dropsy (Karın Şişliği)',
    scientificOrAlt: 'İç Sıvı Birikimi / Assit Sendromu',
    category: 'Fizyolojik / Sistemik',
    typicalRisk: 'Kritik',
    visualSymptoms: [
      'Karın bölgesinde belirgin simetrik şişkinlik',
      'Pulların dışa doğru kabarması (çam kozalağı görünümü)',
      'Gözlerde dışa doğru çıkıklık (ekzoftalmus) ve hareketsizlik',
    ],
    commonlyAffected: ['Japon Balığı', 'Koi', 'Sazan', 'Beta', 'Tilapia'],
    inspectionSteps: [
      'Bireyi derhal gözlem tankına izole edin.',
      'Böbrek fonksiyonu veya sistemik bakteriyel enfeksiyon şüphesi için veteriner değerlendirmesi alın.',
      'Yem kalitesi ve nitrit/tuzluluk dengesini kontrol edin.',
    ],
  },
  {
    id: 'dis_argulus',
    name: 'Argulus (Balık Biti)',
    scientificOrAlt: 'Argulus foliaceus',
    category: 'Paraziter',
    typicalRisk: 'Orta',
    visualSymptoms: [
      'Deri veya yüzgeç üzerinde 3–8 mm boyutunda yassı disk biçimli parazitler',
      'Parazit tutunma noktalarında küçük kırmızı kanama odakları',
      'Ani sıçrama ve yüzeylere sürtünme',
    ],
    commonlyAffected: ['Sazan', 'Koi', 'Japon Balığı'],
    inspectionSteps: [
      'Yakın plan makro fotoğraf ile parazit yoğunluğunu belgeleyin.',
      'Sekonder mantar/bakteriyel enfeksiyon riskine karşı deri bütünlüğünü izleyin.',
      'Su ürünleri uzmanı kontrolünde havuz sanitasyon planı oluşturun.',
    ],
  },
  {
    id: 'dis_trichodina',
    name: 'Trichodina',
    scientificOrAlt: 'Trichodina spp.',
    category: 'Paraziter',
    typicalRisk: 'Orta',
    visualSymptoms: [
      'Vücut yüzeyinde mavimsi-gri bulanık aşırı mukus tabakası',
      'Solungaç hareketlerinde hızlanma ve yüzeyde toplanma',
      'Pullarda matlaşma ve donuk görünüm',
    ],
    commonlyAffected: ['Tilapia', 'Sazan', 'Levrek', 'Alabalık'],
    inspectionSteps: [
      'Organik madde birikimini ve filtrasyon verimliliğini denetleyin.',
      'Kesin doğrulama için solungaç/deri sürme preparatı mikroskop incelemesi yaptırın.',
    ],
  },
  {
    id: 'dis_gill',
    name: 'Solungaç Hastalıkları',
    scientificOrAlt: 'Bakteriyel / Çevresel Solungaç Anomalisi',
    category: 'Çevresel / Klinik',
    typicalRisk: 'Yüksek',
    visualSymptoms: [
      'Solungaç kapaklarının normalden geniş açılması ve hızlı soluma',
      'Solungaç lamellerinde solukluk, şişlik veya koyu lekelenme',
      'Su yüzeyinde hava almaya çalışma davranışı',
    ],
    commonlyAffected: ['Alabalık', 'Levrek', 'Çipura', 'Somon'],
    inspectionSteps: [
      'Çözünmüş oksijen (DO), sıcaklık ve serbest amonyak değerlerini anında ölçün.',
      'Havalandırma sistemlerini ve su akış debisini kontrol edin.',
      'Veteriner hekim tarafından solungaç biyopsisi/incelemesi planlayın.',
    ],
  },
  {
    id: 'dis_lesion',
    name: 'Deri Lezyonları',
    scientificOrAlt: 'Ülseratif / Hemorajik Deri Hasarı',
    category: 'Bakteriyel',
    typicalRisk: 'Yüksek',
    visualSymptoms: [
      'Gövdede açık kızarık yaralar, pul dökülmesi veya ülser odakları',
      'Yara çevresinde beyaz veya koyu renk değişimi',
      'Bölgesel kanlanma (hemoraji)',
    ],
    commonlyAffected: ['Koi', 'Sazan', 'Levrek', 'Çipura', 'Tilapia'],
    inspectionSteps: [
      'Lezyonlu bireyleri ayırarak sürü içi bulaş riskini azaltın.',
      'Tank yüzeylerindeki keskin kenar veya kafes ağı hasarını inceleyin.',
      'Mikrobiyolojik kültür için veteriner hekim desteği alın.',
    ],
  },
  {
    id: 'dis_parasite',
    name: 'Paraziter Enfeksiyonlar',
    scientificOrAlt: 'Genel Dış Parazit Şüphesi',
    category: 'Paraziter',
    typicalRisk: 'Orta',
    visualSymptoms: [
      'Deri ve yüzgeçlerde olağandışı noktasal oluşumlar veya tutunmuş organizmalar',
      'Aşırı mukus salgısı, soluk renklenme ve kaşınma hareketi',
      'Kilo kaybı ve sürüden ayrılma eğilimi',
    ],
    commonlyAffected: ['Levrek', 'Çipura', 'Somon', 'Hamsi', 'Sardalya', 'Sazan'],
    inspectionSteps: [
      'Su kaynağı giriş filtrelerini ve yeni eklenen balık karantina kayıtlarını kontrol edin.',
      'Etkilenen grubu yakından izleyerek zaman bazlı artış trendini kaydedin.',
      'Kesin tür tayini için laboratuvar incelemesi talep edin.',
    ],
  },
];

export function buildLabeledDemoDataset(
  ownerId: string,
  lang: Language = 'tr'
): {
  sessions: AnalysisSession[];
  alerts: DiseaseAlert[];
} {
  if (lang === 'en') {
    return buildLabeledDemoDatasetEn(ownerId);
  }
  const now = new Date();
  const makeIsoOffset = (hoursAgo: number, minutesOffset = 0) => {
    const d = new Date(now.getTime() - hoursAgo * 3600_000 + minutesOffset * 60_000);
    return d.toISOString();
  };

  const s1Id = `demo_anl_${Date.now()}_01`;
  const s2Id = `demo_anl_${Date.now()}_02`;
  const s3Id = `demo_anl_${Date.now()}_03`;
  const s4Id = `demo_anl_${Date.now()}_04`;

  const sessions: AnalysisSession[] = [
    {
      id: s1Id,
      ownerId,
      sourceType: 'photo',
      title: '[DEMO] Havuz A-1 Sabah Sazan & Koi Kontrolü',
      startedAt: makeIsoOffset(5, 10),
      endedAt: makeIsoOffset(5, 11),
      totalUniqueFish: 5,
      healthyCount: 4,
      suspectedDiseaseCount: 1,
      insufficientQuality: false,
      overallRisk: 'Yüksek',
      speciesBreakdown: [
        { species: 'Koi', scientificName: 'Cyprinus rubrofuscus', count: 3, avgConfidence: 93, suspectedCount: 0 },
        { species: 'Sazan', scientificName: 'Cyprinus carpio', count: 2, avgConfidence: 91, suspectedCount: 1 },
      ],
      diseaseFindings: [
        {
          id: 'df_demo_1',
          diseaseName: 'Ichthyophthirius (Beyaz Benek)',
          species: 'Sazan',
          suspectedCount: 1,
          symptoms: ['Sırt yüzgeci çevresinde küçük beyaz noktacıklar (Demo test kaydı)'],
          confidence: 88,
          riskLevel: 'Yüksek',
          detectedAt: makeIsoOffset(5, 10),
          recommendedSteps: [
            'Demo kaydıdır — Gerçek tespit için kendi balık fotoğrafınızı yükleyin.',
            'Şüpheli bireyi karantina tankına alarak su sıcaklığını dengeleyin.',
          ],
        },
      ],
      detections: [
        {
          id: 'det_d1_1',
          species: 'Koi',
          scientificName: 'Cyprinus rubrofuscus',
          confidence: 94,
          bbox: { ymin: 260, xmin: 95, ymax: 590, xmax: 455 },
          healthStatus: 'Sağlıklı Görünüyor',
          suspectedDisease: 'Yok',
          symptoms: [],
          riskLevel: 'Düşük',
          diseaseConfidence: 0,
        },
        {
          id: 'det_d1_2',
          species: 'Sazan',
          scientificName: 'Cyprinus carpio',
          confidence: 91,
          bbox: { ymin: 580, xmin: 180, ymax: 890, xmax: 560 },
          healthStatus: 'Hastalık Şüphesi',
          suspectedDisease: 'Ichthyophthirius (Beyaz Benek)',
          symptoms: ['Dış yüzeyde beyaz benek şüphesi (Demo verisi)'],
          riskLevel: 'Yüksek',
          diseaseConfidence: 88,
        },
      ],
      timeline: [
        { timeLabel: '00:00', secondsOffset: 0, activeFishCount: 5, uniqueFishCumulative: 5, suspectedCount: 1, dominantSpecies: 'Koi' },
      ],
      abnormalBehaviors: ['Tek bireyde tabana yakın durgunluk (Demo kaydı)'],
      aiSummary:
        'Bu kayıt sistemin dashboard, grafik ve uyarı akışını göstermek için oluşturulan DEMO test verisidir. 5 bireyden 1 Sazan bireyinde örnek Beyaz Benek şüphesi işaretlenmiştir.',
      modelEngine: 'DEMO TEST VERİSİ (Eğitilmiş Veteriner Modeli Değildir)',
      thumbnailDataUrl: BUILTIN_SAMPLE_IMAGES[0].url,
      isDemo: true,
    },
    {
      id: s2Id,
      ownerId,
      sourceType: 'video',
      title: '[DEMO] Kanal B-2 Alabalık Video Taraması',
      startedAt: makeIsoOffset(3, 15),
      endedAt: makeIsoOffset(3, 18),
      totalUniqueFish: 12,
      healthyCount: 10,
      suspectedDiseaseCount: 2,
      insufficientQuality: false,
      overallRisk: 'Orta',
      speciesBreakdown: [
        { species: 'Alabalık', scientificName: 'Oncorhynchus mykiss', count: 12, avgConfidence: 94, suspectedCount: 2 },
      ],
      diseaseFindings: [
        {
          id: 'df_demo_2',
          diseaseName: 'Fin Rot (Yüzgeç Erimesi)',
          species: 'Alabalık',
          suspectedCount: 2,
          symptoms: ['Kuyruk yüzgeci kenarında hafif yıpranma şüphesi (Demo kaydı)'],
          confidence: 79,
          riskLevel: 'Orta',
          detectedAt: makeIsoOffset(3, 16),
          timeRangeLabel: '00:08 – 00:18',
          recommendedSteps: ['Su amonyak/nitrit testlerini yenileyin ve yüzgeç kenarlarını 24 saat sonra tekrar görüntüleyin.'],
        },
      ],
      detections: [],
      timeline: [
        { timeLabel: '00:00', secondsOffset: 0, activeFishCount: 4, uniqueFishCumulative: 4, suspectedCount: 0, dominantSpecies: 'Alabalık' },
        { timeLabel: '00:08', secondsOffset: 8, activeFishCount: 6, uniqueFishCumulative: 8, suspectedCount: 1, dominantSpecies: 'Alabalık' },
        { timeLabel: '00:16', secondsOffset: 16, activeFishCount: 5, uniqueFishCumulative: 11, suspectedCount: 2, dominantSpecies: 'Alabalık' },
        { timeLabel: '00:24', secondsOffset: 24, activeFishCount: 4, uniqueFishCumulative: 12, suspectedCount: 2, dominantSpecies: 'Alabalık' },
      ],
      abnormalBehaviors: [],
      aiSummary:
        'DEMO video izleme oturumu: Nesne takip algoritması ile 12 benzersiz Alabalık sayıldı. 00:08–00:18 aralığında 2 bireyde örnek Fin Rot ön uyarısı kaydedildi.',
      modelEngine: 'DEMO TEST VERİSİ + ByteTrack-Esintili Takipçi',
      thumbnailDataUrl: BUILTIN_SAMPLE_IMAGES[1].url,
      isDemo: true,
    },
    {
      id: s3Id,
      ownerId,
      sourceType: 'camera',
      title: '[DEMO] Deniz Kafesi C-4 Canlı Kamera Oturumu',
      startedAt: makeIsoOffset(1, 30),
      endedAt: makeIsoOffset(1, 35),
      totalUniqueFish: 18,
      healthyCount: 18,
      suspectedDiseaseCount: 0,
      insufficientQuality: false,
      overallRisk: 'Düşük',
      speciesBreakdown: [
        { species: 'Levrek', scientificName: 'Dicentrarchus labrax', count: 10, avgConfidence: 92, suspectedCount: 0 },
        { species: 'Çipura', scientificName: 'Sparus aurata', count: 8, avgConfidence: 90, suspectedCount: 0 },
      ],
      diseaseFindings: [],
      detections: [],
      timeline: [
        { timeLabel: '00:00', secondsOffset: 0, activeFishCount: 6, uniqueFishCumulative: 6, suspectedCount: 0, dominantSpecies: 'Levrek' },
        { timeLabel: '00:20', secondsOffset: 20, activeFishCount: 7, uniqueFishCumulative: 13, suspectedCount: 0, dominantSpecies: 'Levrek' },
        { timeLabel: '00:40', secondsOffset: 40, activeFishCount: 5, uniqueFishCumulative: 18, suspectedCount: 0, dominantSpecies: 'Çipura' },
      ],
      abnormalBehaviors: [],
      aiSummary:
        'DEMO canlı kamera oturumu: 10 Levrek ve 8 Çipura benzersiz olarak izlendi. Gözlemlenen karelerde dış hastalık belirtisi saptanmadı.',
      modelEngine: 'DEMO TEST VERİSİ + Canlı İzleme',
      thumbnailDataUrl: BUILTIN_SAMPLE_IMAGES[2].url,
      isDemo: true,
    },
    {
      id: s4Id,
      ownerId,
      sourceType: 'photo',
      title: '[DEMO] Havuz A-2 Öğlen Kontrolü (Kritik Uyarı Örneği)',
      startedAt: makeIsoOffset(0, -35),
      endedAt: makeIsoOffset(0, -34),
      totalUniqueFish: 9,
      healthyCount: 6,
      suspectedDiseaseCount: 3,
      insufficientQuality: false,
      overallRisk: 'Kritik',
      speciesBreakdown: [
        { species: 'Sazan', scientificName: 'Cyprinus carpio', count: 9, avgConfidence: 92, suspectedCount: 3 },
      ],
      diseaseFindings: [
        {
          id: 'df_demo_3',
          diseaseName: 'Saprolegnia (Mantar Enfeksiyonu)',
          species: 'Sazan',
          suspectedCount: 3,
          symptoms: ['Sırt bölgesinde pamuksu beyaz-gri katman (Demo kaydı)', 'Yüzgeç tabanında matlaşma'],
          confidence: 91,
          riskLevel: 'Kritik',
          detectedAt: makeIsoOffset(0, -35),
          recommendedSteps: [
            'Etkilenen 3 bireyi acilen karantina havuzuna ayırın.',
            'Çözünmüş oksijen ve organik yük değerlerini ölçerek veteriner hekim çağırın.',
          ],
        },
      ],
      detections: [],
      timeline: [
        { timeLabel: '00:00', secondsOffset: 0, activeFishCount: 9, uniqueFishCumulative: 9, suspectedCount: 3, dominantSpecies: 'Sazan' },
      ],
      abnormalBehaviors: ['Yüzeye yakın yavaş hareket (Demo kaydı)'],
      aiSummary:
        'DEMO kritik uyarı örneği: 9 Sazan bireyinden 3 adedinde Saprolegnia benzeri pamuksu doku şüphesi simüle edilmiştir. Gerçek analizleriniz ayrı olarak etiketlenir.',
      modelEngine: 'DEMO TEST VERİSİ (Eğitilmiş Veteriner Modeli Değildir)',
      thumbnailDataUrl: BUILTIN_SAMPLE_IMAGES[0].url,
      isDemo: true,
    },
  ];

  const alerts: DiseaseAlert[] = [
    {
      id: `demo_alt_${Date.now()}_01`,
      ownerId,
      analysisId: s4Id,
      diseaseName: 'Saprolegnia (Mantar Enfeksiyonu)',
      speciesName: 'Sazan',
      suspectedCount: 3,
      riskLevel: 'Kritik',
      confidence: 91,
      detectedAt: makeIsoOffset(0, -35),
      status: 'Yeni',
      symptoms: ['Sırt bölgesinde pamuksu beyaz-gri katman (Demo)', 'Yüzgeç tabanında matlaşma'],
      recommendedSteps: [
        'Şüpheli bireyleri karantinaya alın.',
        'Veteriner hekim kontrolü ve su kalitesi ölçümü yapın.',
      ],
      thumbnailDataUrl: BUILTIN_SAMPLE_IMAGES[0].url,
      isDemo: true,
    },
    {
      id: `demo_alt_${Date.now()}_02`,
      ownerId,
      analysisId: s1Id,
      diseaseName: 'Ichthyophthirius (Beyaz Benek)',
      speciesName: 'Sazan',
      suspectedCount: 1,
      riskLevel: 'Yüksek',
      confidence: 88,
      detectedAt: makeIsoOffset(5, 10),
      status: 'İnceleniyor',
      symptoms: ['Sırt yüzgeci çevresinde küçük beyaz noktacıklar (Demo)'],
      recommendedSteps: [
        'Su sıcaklığı dalgalanmalarını kontrol edin.',
        'Mikroskobik doğrulama planlayın.',
      ],
      thumbnailDataUrl: BUILTIN_SAMPLE_IMAGES[0].url,
      isDemo: true,
    },
    {
      id: `demo_alt_${Date.now()}_03`,
      ownerId,
      analysisId: s2Id,
      diseaseName: 'Fin Rot (Yüzgeç Erimesi)',
      speciesName: 'Alabalık',
      suspectedCount: 2,
      riskLevel: 'Orta',
      confidence: 79,
      detectedAt: makeIsoOffset(3, 16),
      status: 'Yeni',
      symptoms: ['Kuyruk yüzgeci kenarında hafif yıpranma şüphesi (Demo)'],
      recommendedSteps: ['Amonyak ve nitrit değerlerini kontrol edin.'],
      thumbnailDataUrl: BUILTIN_SAMPLE_IMAGES[1].url,
      isDemo: true,
    },
  ];

  return { sessions, alerts };
}
