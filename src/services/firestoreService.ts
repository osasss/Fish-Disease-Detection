import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  AlertStatus,
  AnalysisSession,
  DiseaseAlert,
  FishSpeciesInfo,
  SystemSettings,
} from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

function requireDb() {
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampString(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > max ? s.slice(0, max) : s;
}

export async function ensureUserProfile(uid: string, displayName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(requireDb(), 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: clampString(displayName, 120, 'Fish Disease Detection Operatörü'),
        organization: 'Fish Disease Detection İzleme Birimi',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserAnalyses(uid: string): Promise<AnalysisSession[]> {
  const path = 'analyses';
  try {
    const q = query(collection(requireDb(), path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items: AnalysisSession[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        sourceType: data.sourceType ?? 'photo',
        title: String(data.title ?? 'Analiz Oturumu'),
        startedAt: String(data.startedAt ?? new Date().toISOString()),
        endedAt: String(data.endedAt ?? new Date().toISOString()),
        totalUniqueFish: Number(data.totalUniqueFish ?? 0),
        healthyCount: Number(data.healthyCount ?? 0),
        suspectedDiseaseCount: Number(data.suspectedDiseaseCount ?? 0),
        insufficientQuality: Boolean(data.insufficientQuality),
        overallRisk: data.overallRisk ?? 'Düşük',
        speciesBreakdown: Array.isArray(data.speciesBreakdown) ? data.speciesBreakdown : [],
        diseaseFindings: Array.isArray(data.diseaseFindings) ? data.diseaseFindings : [],
        detections: Array.isArray(data.detections) ? data.detections : [],
        timeline: Array.isArray(data.timeline) ? data.timeline : [],
        abnormalBehaviors: Array.isArray(data.abnormalBehaviors) ? data.abnormalBehaviors : [],
        aiSummary: String(data.aiSummary ?? ''),
        modelEngine: String(data.modelEngine ?? 'Fish Disease Detection'),
        thumbnailDataUrl: typeof data.thumbnailDataUrl === 'string' ? data.thumbnailDataUrl : undefined,
        isDemo: Boolean(data.isDemo),
      };
    });
    return items.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAnalysisSession(session: AnalysisSession): Promise<void> {
  const path = `analyses/${session.id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: session.ownerId,
      sourceType: session.sourceType,
      title: clampString(session.title, 160, 'Analiz Oturumu'),
      startedAt: clampString(session.startedAt, 40, new Date().toISOString()),
      endedAt: clampString(session.endedAt, 40, new Date().toISOString()),
      totalUniqueFish: Math.max(0, Math.min(10000, Math.round(session.totalUniqueFish))),
      healthyCount: Math.max(0, Math.min(10000, Math.round(session.healthyCount))),
      suspectedDiseaseCount: Math.max(0, Math.min(10000, Math.round(session.suspectedDiseaseCount))),
      insufficientQuality: Boolean(session.insufficientQuality),
      overallRisk: session.overallRisk,
      speciesBreakdown: session.speciesBreakdown.slice(0, 50),
      diseaseFindings: session.diseaseFindings.slice(0, 50),
      detections: session.detections.slice(0, 100),
      timeline: session.timeline.slice(0, 120),
      abnormalBehaviors: session.abnormalBehaviors.slice(0, 30).map((s) => clampString(s, 240)),
      aiSummary: clampString(session.aiSummary, 2500),
      modelEngine: clampString(session.modelEngine, 120, 'Fish Disease Detection'),
      isDemo: Boolean(session.isDemo),
      createdAt: serverTimestamp(),
    };
    if (session.thumbnailDataUrl && session.thumbnailDataUrl.length <= 175000) {
      payload.thumbnailDataUrl = session.thumbnailDataUrl;
    }
    await setDoc(doc(requireDb(), 'analyses', session.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnalysisSession(analysisId: string): Promise<void> {
  const path = `analyses/${analysisId}`;
  try {
    await deleteDoc(doc(requireDb(), 'analyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserAlerts(uid: string): Promise<DiseaseAlert[]> {
  const path = 'alerts';
  try {
    const q = query(collection(requireDb(), path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items: DiseaseAlert[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        analysisId: String(data.analysisId ?? ''),
        diseaseName: String(data.diseaseName ?? 'Hastalık Şüphesi'),
        speciesName: String(data.speciesName ?? 'Bilinmiyor'),
        suspectedCount: Number(data.suspectedCount ?? 1),
        riskLevel: data.riskLevel ?? 'Orta',
        confidence: Number(data.confidence ?? 0),
        detectedAt: String(data.detectedAt ?? new Date().toISOString()),
        status: data.status ?? 'Yeni',
        symptoms: Array.isArray(data.symptoms) ? data.symptoms : [],
        recommendedSteps: Array.isArray(data.recommendedSteps) ? data.recommendedSteps : [],
        thumbnailDataUrl: typeof data.thumbnailDataUrl === 'string' ? data.thumbnailDataUrl : undefined,
        isDemo: Boolean(data.isDemo),
      };
    });
    return items.sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDiseaseAlert(alert: DiseaseAlert): Promise<void> {
  const path = `alerts/${alert.id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: alert.ownerId,
      analysisId: alert.analysisId,
      diseaseName: clampString(alert.diseaseName, 140, 'Hastalık Şüphesi'),
      speciesName: clampString(alert.speciesName, 100, 'Bilinmiyor'),
      suspectedCount: Math.max(0, Math.min(10000, Math.round(alert.suspectedCount))),
      riskLevel: alert.riskLevel,
      confidence: Math.max(0, Math.min(100, Number(alert.confidence) || 0)),
      detectedAt: clampString(alert.detectedAt, 40, new Date().toISOString()),
      status: alert.status,
      symptoms: alert.symptoms.slice(0, 20).map((s) => clampString(s, 200)),
      recommendedSteps: alert.recommendedSteps.slice(0, 20).map((s) => clampString(s, 240)),
      isDemo: Boolean(alert.isDemo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (alert.thumbnailDataUrl && alert.thumbnailDataUrl.length <= 175000) {
      payload.thumbnailDataUrl = alert.thumbnailDataUrl;
    }
    await setDoc(doc(requireDb(), 'alerts', alert.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAlertStatus(alertId: string, status: AlertStatus): Promise<void> {
  const path = `alerts/${alertId}`;
  try {
    await updateDoc(doc(requireDb(), 'alerts', alertId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAlert(alertId: string): Promise<void> {
  const path = `alerts/${alertId}`;
  try {
    await deleteDoc(doc(requireDb(), 'alerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCustomSpecies(uid: string): Promise<FishSpeciesInfo[]> {
  const path = 'species';
  try {
    const q = query(collection(requireDb(), path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        name: String(data.name ?? ''),
        scientificName: String(data.scientificName ?? ''),
        habitat: data.habitat ?? 'Tatlı Su',
        optimalTemp: String(data.optimalTemp ?? ''),
        optimalPh: String(data.optimalPh ?? ''),
        visualFeatures: String(data.visualFeatures ?? ''),
        commonDiseases: Array.isArray(data.commonDiseases) ? data.commonDiseases : [],
        isCustom: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomSpecies(uid: string, species: FishSpeciesInfo): Promise<void> {
  const path = `species/${species.id}`;
  try {
    await setDoc(doc(requireDb(), 'species', species.id), {
      ownerId: uid,
      name: clampString(species.name, 100),
      scientificName: clampString(species.scientificName, 140),
      habitat: species.habitat,
      optimalTemp: clampString(species.optimalTemp, 40),
      optimalPh: clampString(species.optimalPh, 40),
      visualFeatures: clampString(species.visualFeatures, 400),
      commonDiseases: species.commonDiseases.slice(0, 15).map((s) => clampString(s, 120)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomSpecies(speciesId: string): Promise<void> {
  const path = `species/${speciesId}`;
  try {
    await deleteDoc(doc(requireDb(), 'species', speciesId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadSystemSettings(uid: string): Promise<SystemSettings> {
  const path = `settings/${uid}`;
  try {
    const snap = await getDoc(doc(requireDb(), 'settings', uid));
    if (!snap.exists()) return DEFAULT_SETTINGS;
    const data = snap.data();
    return {
      confidenceThreshold: Number(data.confidenceThreshold ?? DEFAULT_SETTINGS.confidenceThreshold),
      iouThreshold: Number(data.iouThreshold ?? DEFAULT_SETTINGS.iouThreshold),
      maxTrackAge: Number(data.maxTrackAge ?? DEFAULT_SETTINGS.maxTrackAge),
      cameraIntervalSec: Number(data.cameraIntervalSec ?? DEFAULT_SETTINGS.cameraIntervalSec),
      videoSampleIntervalSec: Number(data.videoSampleIntervalSec ?? DEFAULT_SETTINGS.videoSampleIntervalSec),
      alertMinRisk: data.alertMinRisk ?? DEFAULT_SETTINGS.alertMinRisk,
      emailAlertWebhookReady: Boolean(data.emailAlertWebhookReady),
      mobilePushReady: Boolean(data.mobilePushReady),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSystemSettings(uid: string, settings: SystemSettings): Promise<void> {
  const path = `settings/${uid}`;
  try {
    await setDoc(doc(requireDb(), 'settings', uid), {
      ownerId: uid,
      confidenceThreshold: Math.max(0.1, Math.min(0.99, Number(settings.confidenceThreshold))),
      iouThreshold: Math.max(0.05, Math.min(0.95, Number(settings.iouThreshold))),
      maxTrackAge: Math.max(1, Math.min(30, Math.round(settings.maxTrackAge))),
      cameraIntervalSec: Math.max(1, Math.min(60, Math.round(settings.cameraIntervalSec))),
      videoSampleIntervalSec: Math.max(1, Math.min(30, Math.round(settings.videoSampleIntervalSec))),
      alertMinRisk: settings.alertMinRisk,
      emailAlertWebhookReady: Boolean(settings.emailAlertWebhookReady),
      mobilePushReady: Boolean(settings.mobilePushReady),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
