export type SourceType = 'photo' | 'video' | 'camera';
export type RiskLevel = 'Düşük' | 'Orta' | 'Yüksek' | 'Kritik';
export type SessionRiskLevel = RiskLevel | 'Belirsiz';
export type AlertStatus = 'Yeni' | 'İnceleniyor' | 'Kapatıldı';
export type HabitatType = 'Tatlı Su' | 'Tuzlu Su' | 'Acı Su';

export type PageId =
  | 'photo'
  | 'video'
  | 'camera'
  | 'species'
  | 'diseases'
  | 'timeline'
  | 'alerts'
  | 'history'
  | 'reports'
  | 'settings';

export interface BoundingBox {
  ymin: number; // 0..1000
  xmin: number; // 0..1000
  ymax: number; // 0..1000
  xmax: number; // 0..1000
}

export interface FishDetection {
  id: string;
  trackId?: number;
  species: string;
  scientificName: string;
  confidence: number; // 0..100
  bbox: BoundingBox;
  healthStatus: 'Sağlıklı Görünüyor' | 'Hastalık Şüphesi' | 'Belirsiz';
  suspectedDisease: string;
  symptoms: string[];
  riskLevel: RiskLevel;
  diseaseConfidence: number; // 0..100
  frameTimeSec?: number;
}

export interface SpeciesCountItem {
  species: string;
  scientificName?: string;
  count: number;
  avgConfidence: number;
  suspectedCount: number;
}

export interface DiseaseFinding {
  id: string;
  diseaseName: string;
  species: string;
  suspectedCount: number;
  symptoms: string[];
  confidence: number;
  riskLevel: RiskLevel;
  detectedAt: string;
  timeRangeLabel?: string;
  recommendedSteps: string[];
}

export interface TimelinePoint {
  timeLabel: string;
  secondsOffset: number;
  activeFishCount: number;
  uniqueFishCumulative: number;
  suspectedCount: number;
  dominantSpecies: string;
}

export interface AnalysisSession {
  id: string;
  ownerId: string;
  sourceType: SourceType;
  title: string;
  startedAt: string; // ISO string
  endedAt: string; // ISO string
  totalUniqueFish: number;
  healthyCount: number;
  suspectedDiseaseCount: number;
  insufficientQuality: boolean;
  overallRisk: SessionRiskLevel;
  speciesBreakdown: SpeciesCountItem[];
  diseaseFindings: DiseaseFinding[];
  detections: FishDetection[];
  timeline: TimelinePoint[];
  abnormalBehaviors: string[];
  aiSummary: string;
  modelEngine: string;
  thumbnailDataUrl?: string;
  isDemo: boolean;
  createdAtIso?: string;
}

export interface DiseaseAlert {
  id: string;
  ownerId: string;
  analysisId: string;
  diseaseName: string;
  speciesName: string;
  suspectedCount: number;
  riskLevel: RiskLevel;
  confidence: number;
  detectedAt: string;
  status: AlertStatus;
  symptoms: string[];
  recommendedSteps: string[];
  thumbnailDataUrl?: string;
  isDemo: boolean;
}

export interface FishSpeciesInfo {
  id: string;
  name: string;
  scientificName: string;
  habitat: HabitatType;
  optimalTemp: string;
  optimalPh: string;
  visualFeatures: string;
  commonDiseases: string[];
  isCustom?: boolean;
  ownerId?: string;
}

export interface DiseaseReferenceInfo {
  id: string;
  name: string;
  scientificOrAlt: string;
  category: 'Paraziter' | 'Mantar' | 'Bakteriyel' | 'Fizyolojik / Sistemik' | 'Çevresel / Klinik';
  typicalRisk: RiskLevel;
  visualSymptoms: string[];
  commonlyAffected: string[];
  inspectionSteps: string[];
}

export interface SystemSettings {
  confidenceThreshold: number; // 0.1..0.99
  iouThreshold: number; // 0.05..0.95
  maxTrackAge: number; // 1..30 frames
  cameraIntervalSec: number; // 1..60
  videoSampleIntervalSec: number; // 1..30
  alertMinRisk: RiskLevel;
  emailAlertWebhookReady: boolean;
  mobilePushReady: boolean;
}

export const DEFAULT_SETTINGS: SystemSettings = {
  confidenceThreshold: 0.45,
  iouThreshold: 0.25,
  maxTrackAge: 4,
  cameraIntervalSec: 4,
  videoSampleIntervalSec: 2,
  alertMinRisk: 'Orta',
  emailAlertWebhookReady: false,
  mobilePushReady: false,
};
