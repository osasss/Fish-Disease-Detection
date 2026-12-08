import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CameraOff,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { BoundingBoxOverlay } from '../components/BoundingBoxOverlay';
import { useLanguage } from '../services/i18n';
import { createSessionAndAlerts } from '../services/sessionBuilder';
import { FishMultiObjectTracker } from '../services/tracking/fishTracker';
import {
  analyzeImageViaApi,
  createCompactThumbnail,
  mapRawDetections,
} from '../services/visionClient';
import type {
  AnalysisSession,
  DiseaseAlert,
  DiseaseFinding,
  FishDetection,
  RiskLevel,
  SpeciesCountItem,
  SystemSettings,
  TimelinePoint,
} from '../types';

interface LiveCameraPageProps {
  ownerId: string;
  knownSpeciesNames: string[];
  settings: SystemSettings;
  onSessionCreated: (session: AnalysisSession, alerts: DiseaseAlert[]) => Promise<void>;
}

export const LiveCameraPage: React.FC<LiveCameraPageProps> = ({
  ownerId,
  knownSpeciesNames,
  settings,
  onSessionCreated,
}) => {
  const { lang, isEn, t, tRisk, tSpecies, tDisease, fmtPct } = useLanguage();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const trackerRef = useRef<FishMultiObjectTracker>(
    new FishMultiObjectTracker({
      iouThreshold: settings.iouThreshold,
      maxTrackAge: settings.maxTrackAge,
      confidenceThreshold: settings.confidenceThreshold,
    })
  );
  const timelineRef = useRef<TimelinePoint[]>([]);
  const behaviorsRef = useRef<Set<string>>(new Set());
  const recommendedRef = useRef<Set<string>>(new Set());
  const startedAtRef = useRef<string>('');
  const sessionStartMsRef = useRef<number>(0);
  const lastThumbRef = useRef<string>('');
  const inFlightRef = useRef<boolean>(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [isAnalyzingFrame, setIsAnalyzingFrame] = useState(false);
  const [intervalSec, setIntervalSec] = useState<number>(settings.cameraIntervalSec);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [liveDetections, setLiveDetections] = useState<FishDetection[]>([]);
  const [uniqueCount, setUniqueCount] = useState<number>(0);
  const [speciesBreakdown, setSpeciesBreakdown] = useState<SpeciesCountItem[]>([]);
  const [framesAnalyzed, setFramesAnalyzed] = useState<number>(0);
  const [latestSummary, setLatestSummary] = useState<string>('');

  const captureAndAnalyze = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !streamRef.current || inFlightRef.current || video.readyState < 2) return;

    inFlightRef.current = true;
    setIsAnalyzingFrame(true);

    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 800 / Math.max(1, video.videoWidth));
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      const base64 = dataUrl.split(',')[1] ?? '';

      const res = await analyzeImageViaApi({
        imageBase64: base64,
        mimeType: 'image/jpeg',
        knownSpecies: knownSpeciesNames,
        mode: 'live_camera',
        language: lang,
      });

      const elapsedSec = Math.round((Date.now() - sessionStartMsRef.current) / 1000);
      const rawDets = mapRawDetections(res.detections, 'cam');
      const tracked = trackerRef.current.update(rawDets, elapsedSec);

      res.abnormalBehaviors.forEach((b) => behaviorsRef.current.add(b));
      res.recommendedSteps.forEach((r) => recommendedRef.current.add(r));

      const frameSuspected = tracked.filter((d) => d.healthStatus === 'Hastalık Şüphesi').length;
      if (!lastThumbRef.current || frameSuspected > 0) {
        lastThumbRef.current = await createCompactThumbnail(dataUrl, 380);
      }

      const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const ss = String(elapsedSec % 60).padStart(2, '0');
      timelineRef.current.push({
        timeLabel: `${mm}:${ss}`,
        secondsOffset: elapsedSec,
        activeFishCount: tracked.length,
        uniqueFishCumulative: trackerRef.current.getUniqueCount(),
        suspectedCount: frameSuspected,
        dominantSpecies: tracked[0]?.species ?? (lang === 'en' ? 'None' : 'Yok'),
      });

      setLiveDetections(tracked);
      setUniqueCount(trackerRef.current.getUniqueCount());
      setSpeciesBreakdown(trackerRef.current.getSpeciesBreakdown());
      setFramesAnalyzed((c) => c + 1);
      setLatestSummary(res.insufficientQuality ? res.qualityNote : res.aiSummary);
      setCameraError(null);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Live frame analysis failed.'
            : 'Canlı kare analizi başarısız oldu.'
      );
    } finally {
      inFlightRef.current = false;
      setIsAnalyzingFrame(false);
    }
  }, [knownSpeciesNames, lang]);

  const startCamera = async () => {
    setCameraError(null);
    setStatusNote(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        t(
          'Tarayıcınız kamera erişimini (MediaDevices API) desteklemiyor.',
          'Your browser does not support camera access (MediaDevices API).'
        )
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      trackerRef.current = new FishMultiObjectTracker({
        iouThreshold: settings.iouThreshold,
        maxTrackAge: settings.maxTrackAge,
        confidenceThreshold: settings.confidenceThreshold,
      });
      timelineRef.current = [];
      behaviorsRef.current = new Set();
      recommendedRef.current = new Set();
      lastThumbRef.current = '';
      startedAtRef.current = new Date().toISOString();
      sessionStartMsRef.current = Date.now();

      setLiveDetections([]);
      setUniqueCount(0);
      setSpeciesBreakdown([]);
      setFramesAnalyzed(0);
      setLatestSummary('');
      setIsStreaming(true);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? t(
              'Kamera izni reddedildi. Lütfen tarayıcı ayarlarından kamera erişimine izin verin.',
              'Camera permission denied. Please allow camera access in your browser settings.'
            )
          : t(
              'Kameraya erişilemedi. Bağlı bir kamera olduğundan emin olun.',
              'Unable to access camera. Make sure a camera is connected.'
            );
      setCameraError(msg);
    }
  };

  const stopCameraAndSave = async () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);

    if (framesAnalyzed === 0) return;

    const endedAt = new Date().toISOString();
    const tracks = trackerRef.current.getAllUniqueTracks();
    const riskOrder: Record<RiskLevel, number> = { Düşük: 1, Orta: 2, Yüksek: 3, Kritik: 4 };
    const diseaseMap = new Map<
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

    for (const tr of tracks) {
      if (tr.healthStatus !== 'Hastalık Şüphesi') continue;
      const species = trackerRef.current.getDominantSpecies(tr);
      const dName =
        tr.suspectedDisease && tr.suspectedDisease !== 'Yok'
          ? tr.suspectedDisease
          : t('Görsel Hastalık Şüphesi', 'Suspected Visual Disease');
      const key = `${dName}__${species}`;
      const prev = diseaseMap.get(key) ?? {
        diseaseName: dName,
        species,
        count: 0,
        symptoms: new Set<string>(),
        maxConfidence: 0,
        maxRisk: 'Düşük' as RiskLevel,
      };
      prev.count += 1;
      tr.symptoms.forEach((s) => prev.symptoms.add(s));
      prev.maxConfidence = Math.max(prev.maxConfidence, tr.maxDiseaseConfidence || tr.maxConfidence);
      if (riskOrder[tr.maxRiskLevel] > riskOrder[prev.maxRisk]) prev.maxRisk = tr.maxRiskLevel;
      diseaseMap.set(key, prev);
    }

    const findings: DiseaseFinding[] = Array.from(diseaseMap.values()).map((entry, idx) => ({
      id: `cdf_${Date.now()}_${idx}`,
      diseaseName: entry.diseaseName,
      species: entry.species,
      suspectedCount: entry.count,
      symptoms: Array.from(entry.symptoms),
      confidence: Math.round(entry.maxConfidence),
      riskLevel: entry.maxRisk,
      detectedAt: endedAt,
      recommendedSteps: Array.from(recommendedRef.current),
    }));

    const uniqueTotal = trackerRef.current.getUniqueCount();
    const suspectedTotal = findings.reduce((a, f) => a + f.suspectedCount, 0);
    const locale = isEn ? 'en-US' : 'tr-TR';

    const { session, alerts } = createSessionAndAlerts({
      ownerId,
      sourceType: 'camera',
      title: isEn
        ? `Live Camera Monitoring (${new Date(startedAtRef.current).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })})`
        : `Canlı Kamera İzleme (${new Date(startedAtRef.current).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })})`,
      startedAt: startedAtRef.current || endedAt,
      endedAt,
      totalUniqueFish: uniqueTotal,
      healthyCount: Math.max(0, uniqueTotal - suspectedTotal),
      suspectedDiseaseCount: suspectedTotal,
      insufficientQuality: uniqueTotal === 0,
      speciesBreakdown: trackerRef.current.getSpeciesBreakdown(),
      diseaseFindings: findings,
      detections: liveDetections,
      timeline: timelineRef.current,
      abnormalBehaviors: Array.from(behaviorsRef.current),
      aiSummary:
        latestSummary ||
        (isEn
          ? `Live camera session completed. ${framesAnalyzed} frame(s) analyzed and ${uniqueTotal} unique fish tracked.`
          : `Canlı kamera oturumu tamamlandı. ${framesAnalyzed} kare analiz edildi ve ${uniqueTotal} benzersiz balık takip edildi.`),
      modelEngine: isEn
        ? 'Gemini 4 Multimodal + Live Camera Object Tracking'
        : 'Gemini 4 Multimodal + Canlı Kamera Nesne Takibi',
      thumbnailDataUrl: lastThumbRef.current || undefined,
      settings,
      isDemo: false,
    });

    await onSessionCreated(session, alerts);
    setStatusNote(
      isEn
        ? `Live camera session (${new Date(startedAtRef.current).toLocaleTimeString(locale)} – ${new Date(endedAt).toLocaleTimeString(locale)}) saved successfully.`
        : `Canlı kamera oturumu (${new Date(startedAtRef.current).toLocaleTimeString(locale)} – ${new Date(endedAt).toLocaleTimeString(locale)}) başarıyla kaydedildi.`
    );
  };

  useEffect(() => {
    if (!isStreaming) return;
    const kickoff = window.setTimeout(() => void captureAndAnalyze(), 800);
    timerRef.current = window.setInterval(() => {
      void captureAndAnalyze();
    }, intervalSec * 1000);

    return () => {
      window.clearTimeout(kickoff);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isStreaming, intervalSec, captureAndAnalyze]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const liveSuspects = liveDetections.filter((d) => d.healthStatus === 'Hastalık Şüphesi');

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Canlı Kamera İzleme', 'Live Camera Monitoring')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {t(
              'Bilgisayar veya akvaryum gözlem kamerası üzerinden gerçek zamanlı balık tespiti, sayımı ve hastalık ön taraması yapın.',
              'Run real-time fish detection, counting, and external disease pre-screening via your webcam or tank observation camera.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <label htmlFor="cam-interval" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              {t('Analiz Sıklığı:', 'Analysis Interval:')}
            </label>
            <select
              id="cam-interval"
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white text-[var(--av-ink)]"
            >
              <option value={2}>{t('2 sn', '2 s')}</option>
              <option value={4}>{t('4 sn', '4 s')}</option>
              <option value={6}>{t('6 sn', '6 s')}</option>
              <option value={10}>{t('10 sn', '10 s')}</option>
              <option value={15}>{t('15 sn', '15 s')}</option>
            </select>
          </div>

          {!isStreaming ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[var(--av-accent)] rounded-md hover:bg-[var(--av-accent-hover)] transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              {t('Kamerayı Başlat', 'Start Camera')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void stopCameraAndSave()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 transition-colors cursor-pointer"
            >
              <CameraOff className="w-4 h-4" />
              {t('Durdur ve Kaydet', 'Stop & Save')}
            </button>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 flex items-center gap-2.5 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{cameraError}</span>
        </div>
      )}

      {statusNote && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-sm text-emerald-800">
          {statusNote}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--av-ink)]">
              {isStreaming ? t('Canlı Akış Aktif', 'Live Stream Active') : t('Kamera Beklemede', 'Camera Standby')}
            </span>
            <span className="font-mono tabular-nums text-slate-500">
              {isAnalyzingFrame ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--av-accent)]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t('Kare inceleniyor...', 'Analyzing frame...')}
                </span>
              ) : (
                `${t('Analiz edilen kare', 'Frames analyzed')}: ${framesAnalyzed}`
              )}
            </span>
          </div>

          <div className="relative bg-[var(--av-stage)] aspect-video flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-contain ${isStreaming ? 'block' : 'hidden'}`}
            />
            {!isStreaming && (
              <div className="text-center p-8 text-slate-300">
                <Camera className="w-10 h-10 mx-auto mb-3 text-[var(--av-accent)]" />
                <p className="text-sm font-medium text-white">
                  {t('Canlı izleme kapalı', 'Live monitoring inactive')}
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  {t(
                    'Kamerayı başlattığınızda tarayıcınız kamera erişim izni isteyecek ve seçtiğiniz aralıkta balık tespiti otomatik başlayacaktır.',
                    'When you start the camera, your browser will request permission and fish detection will run automatically at your selected interval.'
                  )}
                </p>
              </div>
            )}
            {isStreaming && (
              <div className="absolute inset-0 pointer-events-none">
                <BoundingBoxOverlay detections={liveDetections} showBoxes />
              </div>
            )}
          </div>
        </div>

        {/* Live Telemetry Side Panel */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--av-ink)]">
              {t('Gerçek Zamanlı İstatistikler', 'Real-Time Statistics')}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <p className="text-[11px] text-slate-500">{t('Anlık Karedeki Balık', 'Fish in Current Frame')}</p>
                <p className="text-2xl font-mono font-semibold text-[var(--av-accent)] tabular-nums mt-0.5">
                  {liveDetections.length}
                </p>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <p className="text-[11px] text-slate-500">{t('Benzersiz Takip Edilen', 'Unique Tracked')}</p>
                <p className="text-2xl font-mono font-semibold text-[var(--av-ink)] tabular-nums mt-0.5">
                  {uniqueCount}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500 mb-2">
                {t('Oturum Tür Dağılımı', 'Session Species Breakdown')}
              </p>
              {speciesBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400">{t('Henüz tespit yok.', 'No detections yet.')}</p>
              ) : (
                <div className="space-y-1.5">
                  {speciesBreakdown.map((sp) => (
                    <div key={sp.species} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--av-ink)]">{tSpecies(sp.species)}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {sp.count} {t('adet', 'fish')} ({fmtPct(sp.avgConfidence)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {liveSuspects.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-rose-800 font-semibold text-xs">
                <ShieldAlert className="w-4 h-4" />
                <span>{t('Canlı Hastalık Şüphesi Uyarısı', 'Live Suspected Disease Alert')}</span>
              </div>
              {liveSuspects.map((s) => (
                <div key={s.id} className="text-xs text-rose-900">
                  <span className="font-semibold">{tSpecies(s.species)}:</span> {tDisease(s.suspectedDisease)} (
                  {tRisk(s.riskLevel)} · {fmtPct(s.diseaseConfidence)})
                </div>
              ))}
            </div>
          )}

          {latestSummary && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 text-xs text-slate-700 leading-relaxed">
              <p className="font-semibold text-[var(--av-ink)] mb-1">
                {t('Son Kare Gözlemi', 'Latest Frame Observation')}
              </p>
              <p>{latestSummary}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
