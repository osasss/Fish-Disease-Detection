import type { BoundingBox, FishDetection, RiskLevel } from '../types';

export interface ServerVisionResult {
  insufficientQuality: boolean;
  qualityNote: string;
  detections: {
    species: string;
    scientificName: string;
    confidence: number;
    bbox: BoundingBox;
    healthStatus: 'Sağlıklı Görünüyor' | 'Hastalık Şüphesi' | 'Belirsiz';
    suspectedDisease: string;
    symptoms: string[];
    riskLevel: RiskLevel;
    diseaseConfidence: number;
  }[];
  abnormalBehaviors: string[];
  recommendedSteps: string[];
  aiSummary: string;
  modelEngine: string;
  disclaimer: string;
}

export interface SystemCapabilityStatus {
  service: string;
  visionEngine: {
    geminiConfigured: boolean;
    geminiModel: string;
    customYoloAttached: boolean;
    trackerAlgorithm: string;
    veterinaryCertification: boolean;
  };
}

export async function fetchSystemStatus(): Promise<SystemCapabilityStatus> {
  const res = await fetch('/api/system/status');
  if (!res.ok) {
    throw new Error('Sistem durumu alınamadı.');
  }
  return res.json();
}

export async function analyzeImageViaApi(params: {
  imageBase64: string;
  mimeType: string;
  knownSpecies: string[];
  mode: 'photo' | 'video_frame' | 'live_camera';
  language?: 'tr' | 'en';
}): Promise<ServerVisionResult> {
  const res = await fetch('/api/analyze/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error ??
        (params.language === 'en' ? 'Image analysis failed.' : 'Görüntü analizi başarısız oldu.')
    );
  }
  return data;
}

export async function generateAiReportSummary(payload: {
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
  const res = await fetch('/api/report/summary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error ??
        (payload.language === 'en'
          ? 'Failed to generate AI executive summary.'
          : 'Yapay zeka rapor özeti oluşturulamadı.')
    );
  }
  return String(data.summary ?? '');
}

/**
 * Resize and compress any image data URL or image element to a compact JPEG thumbnail
 * (<= 140KB) safe for Firestore document persistence.
 */
export async function createCompactThumbnail(sourceUrl: string, maxWidth = 420): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.min(1, maxWidth / Math.max(1, img.width));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.62);
      resolve(dataUrl.length <= 165000 ? dataUrl : '');
    };
    img.onerror = () => resolve('');
    img.src = sourceUrl;
  });
}

export async function urlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Örnek görüntü yüklenemedi.');
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? '');
      const mimeType = blob.type || 'image/jpeg';
      const base64 = result.split(',')[1] ?? '';
      resolve({ base64, mimeType });
    };
    reader.onerror = () => reject(new Error('Görüntü okunamadı.'));
    reader.readAsDataURL(blob);
  });
}

export function fileToDataUrl(file: File): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result ?? '');
      const base64 = dataUrl.split(',')[1] ?? '';
      resolve({ dataUrl, base64, mimeType: file.type || 'image/jpeg' });
    };
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}

export function mapRawDetections(raw: ServerVisionResult['detections'], prefix = 'det'): FishDetection[] {
  return raw.map((d, i) => ({
    id: `${prefix}_${Date.now()}_${i}`,
    species: d.species,
    scientificName: d.scientificName,
    confidence: d.confidence,
    bbox: d.bbox,
    healthStatus: d.healthStatus,
    suspectedDisease: d.suspectedDisease,
    symptoms: d.symptoms,
    riskLevel: d.riskLevel,
    diseaseConfidence: d.diseaseConfidence,
  }));
}
