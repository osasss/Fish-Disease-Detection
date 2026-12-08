import type {
  AnalysisSession,
  DiseaseAlert,
  DiseaseFinding,
  FishDetection,
  RiskLevel,
  SessionRiskLevel,
  SourceType,
  SpeciesCountItem,
  SystemSettings,
  TimelinePoint,
} from '../types';
import { makeSafeId } from './firestoreService';

const RISK_PRIORITY: Record<RiskLevel, number> = {
  Düşük: 1,
  Orta: 2,
  Yüksek: 3,
  Kritik: 4,
};

export function meetsAlertRiskThreshold(risk: RiskLevel, minRisk: RiskLevel): boolean {
  return RISK_PRIORITY[risk] >= RISK_PRIORITY[minRisk];
}

export function buildSpeciesBreakdown(detections: FishDetection[]): SpeciesCountItem[] {
  const map = new Map<
    string,
    { scientificName: string; count: number; confSum: number; suspectedCount: number }
  >();

  for (const d of detections) {
    const prev = map.get(d.species) ?? {
      scientificName: d.scientificName,
      count: 0,
      confSum: 0,
      suspectedCount: 0,
    };
    prev.count += 1;
    prev.confSum += d.confidence;
    if (d.healthStatus === 'Hastalık Şüphesi') {
      prev.suspectedCount += 1;
    }
    map.set(d.species, prev);
  }

  return Array.from(map.entries())
    .map(([species, v]) => ({
      species,
      scientificName: v.scientificName,
      count: v.count,
      avgConfidence: Math.round(v.confSum / Math.max(1, v.count)),
      suspectedCount: v.suspectedCount,
    }))
    .sort((a, b) => b.count - a.count);
}

export function buildDiseaseFindingsFromDetections(
  detections: FishDetection[],
  detectedAt: string,
  recommendedSteps: string[],
  timeRangeLabel?: string
): DiseaseFinding[] {
  const map = new Map<
    string,
    {
      diseaseName: string;
      species: string;
      count: number;
      symptoms: Set<string>;
      maxConfidence: number;
      maxRisk: RiskLevel;
    }
  >();

  for (const d of detections) {
    if (d.healthStatus !== 'Hastalık Şüphesi') continue;
    const diseaseName = d.suspectedDisease && d.suspectedDisease !== 'Yok'
      ? d.suspectedDisease
      : 'Görsel Hastalık Şüphesi';
    const key = `${diseaseName}__${d.species}`;
    const prev = map.get(key) ?? {
      diseaseName,
      species: d.species,
      count: 0,
      symptoms: new Set<string>(),
      maxConfidence: 0,
      maxRisk: 'Düşük' as RiskLevel,
    };
    prev.count += 1;
    d.symptoms.forEach((s) => prev.symptoms.add(s));
    prev.maxConfidence = Math.max(prev.maxConfidence, d.diseaseConfidence || d.confidence);
    if (RISK_PRIORITY[d.riskLevel] > RISK_PRIORITY[prev.maxRisk]) {
      prev.maxRisk = d.riskLevel;
    }
    map.set(key, prev);
  }

  return Array.from(map.values()).map((entry, idx) => ({
    id: `df_${Date.now()}_${idx}`,
    diseaseName: entry.diseaseName,
    species: entry.species,
    suspectedCount: entry.count,
    symptoms: Array.from(entry.symptoms),
    confidence: Math.round(entry.maxConfidence),
    riskLevel: entry.maxRisk,
    detectedAt,
    timeRangeLabel,
    recommendedSteps: recommendedSteps.length > 0
      ? recommendedSteps
      : ['Şüpheli bireyleri izole ederek su parametrelerini ve veteriner incelemesini planlayın.'],
  }));
}

export function computeOverallRisk(
  findings: DiseaseFinding[],
  insufficientQuality: boolean
): SessionRiskLevel {
  if (insufficientQuality && findings.length === 0) return 'Belirsiz';
  if (findings.length === 0) return 'Düşük';
  let max: RiskLevel = 'Düşük';
  for (const f of findings) {
    if (RISK_PRIORITY[f.riskLevel] > RISK_PRIORITY[max]) {
      max = f.riskLevel;
    }
  }
  return max;
}

export function createSessionAndAlerts(params: {
  ownerId: string;
  sourceType: SourceType;
  title: string;
  startedAt: string;
  endedAt: string;
  totalUniqueFish: number;
  healthyCount: number;
  suspectedDiseaseCount: number;
  insufficientQuality: boolean;
  speciesBreakdown: SpeciesCountItem[];
  diseaseFindings: DiseaseFinding[];
  detections: FishDetection[];
  timeline: TimelinePoint[];
  abnormalBehaviors: string[];
  aiSummary: string;
  modelEngine: string;
  thumbnailDataUrl?: string;
  settings: SystemSettings;
  isDemo?: boolean;
}): { session: AnalysisSession; alerts: DiseaseAlert[] } {
  const analysisId = makeSafeId('anl');
  const overallRisk = computeOverallRisk(params.diseaseFindings, params.insufficientQuality);

  const session: AnalysisSession = {
    id: analysisId,
    ownerId: params.ownerId,
    sourceType: params.sourceType,
    title: params.title,
    startedAt: params.startedAt,
    endedAt: params.endedAt,
    totalUniqueFish: Math.max(0, Math.round(params.totalUniqueFish)),
    healthyCount: Math.max(0, Math.round(params.healthyCount)),
    suspectedDiseaseCount: Math.max(0, Math.round(params.suspectedDiseaseCount)),
    insufficientQuality: params.insufficientQuality,
    overallRisk,
    speciesBreakdown: params.speciesBreakdown,
    diseaseFindings: params.diseaseFindings,
    detections: params.detections,
    timeline: params.timeline,
    abnormalBehaviors: params.abnormalBehaviors,
    aiSummary: params.aiSummary,
    modelEngine: params.modelEngine,
    thumbnailDataUrl: params.thumbnailDataUrl,
    isDemo: Boolean(params.isDemo),
  };

  const alerts: DiseaseAlert[] = params.diseaseFindings
    .filter((f) => meetsAlertRiskThreshold(f.riskLevel, params.settings.alertMinRisk))
    .map((f) => ({
      id: makeSafeId('alt'),
      ownerId: params.ownerId,
      analysisId,
      diseaseName: f.diseaseName,
      speciesName: f.species,
      suspectedCount: Math.max(1, Math.round(f.suspectedCount)),
      riskLevel: f.riskLevel,
      confidence: Math.round(f.confidence),
      detectedAt: f.detectedAt,
      status: 'Yeni',
      symptoms: f.symptoms.length > 0 ? f.symptoms : ['Görsel anomali ön bulgusu'],
      recommendedSteps: f.recommendedSteps,
      thumbnailDataUrl: params.thumbnailDataUrl,
      isDemo: Boolean(params.isDemo),
    }));

  return { session, alerts };
}
