import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Film,
  Loader2,
  Play,
  Save,
  Square,
  Upload,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BoundingBoxOverlay } from '../components/BoundingBoxOverlay';
import { useLanguage } from '../services/i18n';
import { createSessionAndAlerts } from '../services/sessionBuilder';
import { FishMultiObjectTracker } from '../services/tracking/fishTracker';
import {
  analyzeImageViaApi,
  createCompactThumbnail,
  mapRawDetections,
} from '../services/visionClient';
import type { ThemePalette } from '../services/theme';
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

const ALLOWED_VIDEO_EXT = /\.(mp4|mov|webm)$/i;
const MAX_VIDEO_BYTES = 120 * 1024 * 1024; // 120 MB

interface AnalyzedFrame {
  timeSec: number;
  timeLabel: string;
  detections: FishDetection[];
  uniqueCumulative: number;
  thumbnailUrl?: string;
}

interface VideoAnalysisPageProps {
  ownerId: string;
  knownSpeciesNames: string[];
  settings: SystemSettings;
  activePalette: ThemePalette;
  onSessionCreated: (session: AnalysisSession, alerts: DiseaseAlert[]) => Promise<void>;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VideoAnalysisPage: React.FC<VideoAnalysisPageProps> = ({
  ownerId,
  knownSpeciesNames,
  settings,
  activePalette,
  onSessionCreated,
}) => {
  const { lang, isEn, t, tRisk, tSpecies, tDisease, fmtPct } = useLanguage();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const abortRef = useRef(false);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [sampleIntervalSec, setSampleIntervalSec] = useState<number>(settings.videoSampleIntervalSec);
  const [maxFrames, setMaxFrames] = useState<number>(8);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [frames, setFrames] = useState<AnalyzedFrame[]>([]);
  const [activeFrameIdx, setActiveFrameIdx] = useState<number>(0);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [speciesBreakdown, setSpeciesBreakdown] = useState<SpeciesCountItem[]>([]);
  const [diseaseFindings, setDiseaseFindings] = useState<DiseaseFinding[]>([]);
  const [uniqueTotal, setUniqueTotal] = useState(0);
  const [abnormalBehaviors, setAbnormalBehaviors] = useState<string[]>([]);
  const [startedAtIso, setStartedAtIso] = useState<string>('');
  const [endedAtIso, setEndedAtIso] = useState<string>('');
  const [aiSummary, setAiSummary] = useState<string>('');
  const [sessionThumbnail, setSessionThumbnail] = useState<string>('');

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setSavedNotice(null);

    const validType =
      ALLOWED_VIDEO_EXT.test(file.name) ||
      ['video/mp4', 'video/quicktime', 'video/webm'].includes(file.type);
    if (!validType) {
      setErrorMsg(
        t(
          'Desteklenmeyen video formatı. Yalnızca MP4, MOV ve WEBM dosyaları yüklenebilir.',
          'Unsupported video format. Only MP4, MOV, and WEBM files are accepted.'
        )
      );
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setErrorMsg(
        t(
          'Video dosyası 120 MB boyut sınırını aşıyor. Lütfen daha kısa bir kayıt yükleyin.',
          'Video file exceeds the 120 MB limit. Please upload a shorter clip.'
        )
      );
      return;
    }

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const nextUrl = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(nextUrl);
    setFrames([]);
    setTimeline([]);
    setSpeciesBreakdown([]);
    setDiseaseFindings([]);
    setUniqueTotal(0);
    setAiSummary('');
  };

  const seekAndCapture = (video: HTMLVideoElement, timeSec: number): Promise<string> => {
    return new Promise((resolve, reject) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 960 / Math.max(1, video.videoWidth));
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error(t('Video karesi yakalanamadı.', 'Failed to capture video frame.')));
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      video.addEventListener('seeked', onSeeked, { once: true });
      video.currentTime = Math.min(Math.max(0, timeSec), Math.max(0.1, video.duration - 0.1));
    });
  };

  const runVideoAnalysis = async () => {
    const video = videoRef.current;
    if (!video || !videoFile) return;

    setErrorMsg(null);
    setSavedNotice(null);
    abortRef.current = false;
    setIsAnalyzing(true);
    video.pause();

    const startIso = new Date().toISOString();
    setStartedAtIso(startIso);

    const totalDur = Math.max(1, video.duration || durationSec || 5);
    const timestamps: number[] = [];
    for (let tSec = 0; tSec <= totalDur && timestamps.length < maxFrames; tSec += sampleIntervalSec) {
      timestamps.push(Number(tSec.toFixed(1)));
    }
    if (timestamps.length === 0) timestamps.push(0);

    setProgress({ current: 0, total: timestamps.length });

    const tracker = new FishMultiObjectTracker({
      iouThreshold: settings.iouThreshold,
      maxTrackAge: settings.maxTrackAge,
      confidenceThreshold: settings.confidenceThreshold,
    });

    const analyzedFrames: AnalyzedFrame[] = [];
    const timelinePoints: TimelinePoint[] = [];
    const behaviorSet = new Set<string>();
    const recommendedSet = new Set<string>();
    let firstThumb = '';
    const summaries: string[] = [];

    try {
      for (let idx = 0; idx < timestamps.length; idx++) {
        if (abortRef.current) break;
        const sec = timestamps[idx];
        setProgress({ current: idx + 1, total: timestamps.length });

        const frameDataUrl = await seekAndCapture(video, sec);
        if (!firstThumb) {
          firstThumb = await createCompactThumbnail(frameDataUrl, 400);
        }

        const base64 = frameDataUrl.split(',')[1] ?? '';
        const res = await analyzeImageViaApi({
          imageBase64: base64,
          mimeType: 'image/jpeg',
          knownSpecies: knownSpeciesNames,
          mode: 'video_frame',
          language: lang,
        });

        const rawDets = mapRawDetections(res.detections, `vf${idx}`);
        const trackedDets = tracker.update(rawDets, sec);
        const frameSuspected = trackedDets.filter((d) => d.healthStatus === 'Hastalık Şüphesi').length;

        res.abnormalBehaviors.forEach((b) => behaviorSet.add(b));
        res.recommendedSteps.forEach((r) => recommendedSet.add(r));
        if (res.aiSummary) summaries.push(res.aiSummary);

        const dominantSpecies = trackedDets[0]?.species ?? t('Tespit yok', 'No detection');
        const timeLabel = formatSec(sec);

        analyzedFrames.push({
          timeSec: sec,
          timeLabel,
          detections: trackedDets,
          uniqueCumulative: tracker.getUniqueCount(),
          thumbnailUrl: frameSuspected > 0 ? await createCompactThumbnail(frameDataUrl, 360) : undefined,
        });

        timelinePoints.push({
          timeLabel,
          secondsOffset: sec,
          activeFishCount: trackedDets.length,
          uniqueFishCumulative: tracker.getUniqueCount(),
          suspectedCount: frameSuspected,
          dominantSpecies,
        });

        setFrames([...analyzedFrames]);
        setActiveFrameIdx(analyzedFrames.length - 1);
        setTimeline([...timelinePoints]);
        setUniqueTotal(tracker.getUniqueCount());
        setSpeciesBreakdown(tracker.getSpeciesBreakdown());
      }

      const endIso = new Date().toISOString();
      setEndedAtIso(endIso);
      setSessionThumbnail(firstThumb);

      const uniqueTracks = tracker.getAllUniqueTracks();
      const diseaseMap = new Map<
        string,
        {
          diseaseName: string;
          species: string;
          count: number;
          symptoms: Set<string>;
          maxConfidence: number;
          maxRisk: RiskLevel;
          firstSec: number;
          lastSec: number;
        }
      >();
      const riskOrder: Record<RiskLevel, number> = { Düşük: 1, Orta: 2, Yüksek: 3, Kritik: 4 };

      for (const tr of uniqueTracks) {
        if (tr.healthStatus !== 'Hastalık Şüphesi') continue;
        const species = tracker.getDominantSpecies(tr);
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
          firstSec: tr.firstSeenSec,
          lastSec: tr.lastSeenSec,
        };
        prev.count += 1;
        tr.symptoms.forEach((s) => prev.symptoms.add(s));
        prev.maxConfidence = Math.max(prev.maxConfidence, tr.maxDiseaseConfidence || tr.maxConfidence);
        if (riskOrder[tr.maxRiskLevel] > riskOrder[prev.maxRisk]) prev.maxRisk = tr.maxRiskLevel;
        prev.firstSec = Math.min(prev.firstSec, tr.firstSeenSec);
        prev.lastSec = Math.max(prev.lastSec, tr.lastSeenSec);
        diseaseMap.set(key, prev);
      }

      const findings: DiseaseFinding[] = Array.from(diseaseMap.values()).map((entry, idx) => ({
        id: `vdf_${Date.now()}_${idx}`,
        diseaseName: entry.diseaseName,
        species: entry.species,
        suspectedCount: entry.count,
        symptoms: Array.from(entry.symptoms),
        confidence: Math.round(entry.maxConfidence),
        riskLevel: entry.maxRisk,
        detectedAt: endIso,
        timeRangeLabel: `${formatSec(entry.firstSec)} – ${formatSec(entry.lastSec)}`,
        recommendedSteps: Array.from(recommendedSet),
      }));

      setDiseaseFindings(findings);
      setAbnormalBehaviors(Array.from(behaviorSet));

      const finalSummary = isEn
        ? `Video analysis completed (${analyzedFrames.length} frames sampled). Multi-object tracking prevented duplicate counts across frames, identifying ${tracker.getUniqueCount()} unique fish. ${
            findings.length > 0
              ? `Suspected visual disease signs were recorded on ${findings.reduce((a, f) => a + f.suspectedCount, 0)} unique individual(s).`
              : 'No distinct external disease signs were detected across sampled frames.'
          } ${summaries[0] ? summaries[0] : ''}`
        : `Video analizi tamamlandı (${analyzedFrames.length} kare örneklendi). ByteTrack-esintili nesne takipçisi ile aynı balıkların tekrar sayılması engellenerek toplam ${tracker.getUniqueCount()} benzersiz balık belirlendi. ${
            findings.length > 0
              ? `${findings.reduce((a, f) => a + f.suspectedCount, 0)} benzersiz bireyde görsel hastalık şüphesi kaydedildi.`
              : 'İncelenen karelerde belirgin dış hastalık belirtisi saptanmadı.'
          } ${summaries[0] ? summaries[0] : ''}`;
      setAiSummary(finalSummary);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Video analizi sırasında bir hata oluştu.', 'An error occurred during video analysis.')
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveSession = async () => {
    if (!videoFile || frames.length === 0) return;
    const suspectedCount = diseaseFindings.reduce((a, f) => a + f.suspectedCount, 0);
    const healthyCount = Math.max(0, uniqueTotal - suspectedCount);

    const { session, alerts } = createSessionAndAlerts({
      ownerId,
      sourceType: 'video',
      title: `Video: ${videoFile.name}`,
      startedAt: startedAtIso || new Date().toISOString(),
      endedAt: endedAtIso || new Date().toISOString(),
      totalUniqueFish: uniqueTotal,
      healthyCount,
      suspectedDiseaseCount: suspectedCount,
      insufficientQuality: uniqueTotal === 0,
      speciesBreakdown,
      diseaseFindings,
      detections: frames[activeFrameIdx]?.detections ?? [],
      timeline,
      abnormalBehaviors,
      aiSummary,
      modelEngine: isEn
        ? 'Gemini 4 Multimodal + ByteTrack-Inspired IoU Tracker'
        : 'Gemini 4 Multimodal + ByteTrack-Esintili IoU Takipçi',
      thumbnailDataUrl: sessionThumbnail || undefined,
      settings,
      isDemo: false,
    });

    await onSessionCreated(session, alerts);
    setSavedNotice(
      t(
        'Video analiz oturumu ve varsa hastalık uyarıları başarıyla kaydedildi.',
        'Video analysis session and any generated disease alerts have been saved.'
      )
    );
  };

  const activeFrame = frames[activeFrameIdx];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Video Analizi ve Nesne Takibi', 'Video Analysis & Object Tracking')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {t(
              'MP4, MOV veya WEBM videolarını belirli zaman aralıklarında karelere ayırır. ByteTrack-esintili takipçi aynı balığı farklı karelerde tekrar saymaz.',
              'Extracts frames from MP4, MOV, or WEBM videos at configurable intervals. A ByteTrack-inspired tracker prevents double-counting the same fish across frames.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--av-ink)] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {t('Video Yükle', 'Upload Video')}
          </button>
          {isAnalyzing ? (
            <button
              type="button"
              onClick={() => {
                abortRef.current = true;
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 transition-colors cursor-pointer"
            >
              <Square className="w-4 h-4" />
              {t('Durdur', 'Stop')} ({progress.current}/{progress.total})
            </button>
          ) : (
            <button
              type="button"
              disabled={!videoUrl}
              onClick={() => void runVideoAnalysis()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[var(--av-accent)] rounded-md hover:bg-[var(--av-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {t('Kareleri Analiz Et', 'Analyze Frames')}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 flex items-center gap-2.5 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-sm text-emerald-800">
          {savedNotice}
        </div>
      )}

      {/* Sampling controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t('Kare Örnekleme Aralığı (saniye)', 'Frame Sampling Interval (seconds)')}
          </label>
          <select
            value={sampleIntervalSec}
            onChange={(e) => setSampleIntervalSec(Number(e.target.value))}
            disabled={isAnalyzing}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-[var(--av-ink)]"
          >
            <option value={1}>{t('Her 1 saniyede bir', 'Every 1 second')}</option>
            <option value={2}>{t('Her 2 saniyede bir (Önerilen)', 'Every 2 seconds (Recommended)')}</option>
            <option value={3}>{t('Her 3 saniyede bir', 'Every 3 seconds')}</option>
            <option value={5}>{t('Her 5 saniyede bir', 'Every 5 seconds')}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t('Maksimum Örnek Kare Sayısı', 'Maximum Sampled Frames')}
          </label>
          <select
            value={maxFrames}
            onChange={(e) => setMaxFrames(Number(e.target.value))}
            disabled={isAnalyzing}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-[var(--av-ink)]"
          >
            <option value={5}>{t('5 kare (Hızlı)', '5 frames (Fast)')}</option>
            <option value={8}>{t('8 kare (Dengeli)', '8 frames (Balanced)')}</option>
            <option value={12}>{t('12 kare (Detaylı)', '12 frames (Detailed)')}</option>
            <option value={20}>{t('20 kare (Uzun video)', '20 frames (Long video)')}</option>
          </select>
        </div>
        <div className="text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-[var(--av-ink)]">
            {t('Nesne Takip Parametreleri', 'Object Tracking Parameters')}
          </p>
          <p className="font-mono tabular-nums">
            {t('IoU Eşiği', 'IoU Threshold')}: {settings.iouThreshold} · {t('Maks. Kayıp Kare', 'Max Missed Frames')}:{' '}
            {settings.maxTrackAge}
          </p>
        </div>
      </div>

      {!videoUrl ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="bg-white border-2 border-dashed border-slate-300 hover:border-[var(--av-accent)] rounded-lg p-12 text-center cursor-pointer transition-colors"
        >
          <Film className="w-10 h-10 text-[var(--av-accent)] mx-auto mb-3" />
          <p className="text-sm font-semibold text-[var(--av-ink)]">
            {t('Analiz edilecek balık videosunu seçin', 'Select a fish video to analyze')}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {t('MP4, MOV veya WEBM · Maksimum dosya boyutu 120 MB', 'MP4, MOV, or WEBM · Maximum file size 120 MB')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Video Stage with Synchronized Bounding Boxes */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--av-ink)] truncate">{videoFile?.name}</p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {t('Süre', 'Duration')}: {formatSec(durationSec)} · {t('Örneklenen Kare', 'Sampled Frames')}:{' '}
                  {frames.length}
                </p>
              </div>
              {frames.length > 0 && !isAnalyzing && (
                <button
                  type="button"
                  onClick={() => void handleSaveSession()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--av-primary)] rounded-md hover:bg-[var(--av-primary-hover)] cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {t('Oturumu Kaydet', 'Save Session')}
                </button>
              )}
            </div>

            <div className="relative bg-[var(--av-stage)]">
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || 0)}
                className="w-full max-h-[420px] block mx-auto"
              />
              {activeFrame && (
                <div className="absolute inset-0 pointer-events-none">
                  <BoundingBoxOverlay detections={activeFrame.detections} showBoxes />
                </div>
              )}
            </div>

            {frames.length > 0 && (
              <div className="p-4 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-600 mb-2">
                  {t(
                    'Analiz Edilen Kareler (İncelemek için kare zamanına tıklayın)',
                    'Analyzed Frames (Click a timestamp to inspect)'
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {frames.map((f, idx) => (
                    <button
                      key={f.timeLabel}
                      type="button"
                      onClick={() => {
                        setActiveFrameIdx(idx);
                        if (videoRef.current) videoRef.current.currentTime = f.timeSec;
                      }}
                      className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                        idx === activeFrameIdx
                          ? 'bg-[var(--av-primary)] text-white border-[var(--av-primary)]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[var(--av-accent)]'
                      }`}
                    >
                      {f.timeLabel} ({f.detections.length})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Tracking Metrics, Timeline Chart, Disease Intervals */}
          <div className="xl:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-[var(--av-ink)]">
                  {t('Nesne Takip Özeti', 'Object Tracking Summary')}
                </h3>
                {isAnalyzing && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--av-accent)] font-mono">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {t('Kare', 'Frame')} {progress.current}/{progress.total}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <p className="text-[11px] text-slate-500">{t('Benzersiz Balık', 'Unique Fish')}</p>
                  <p className="text-2xl font-mono font-semibold text-[var(--av-ink)] tabular-nums mt-0.5">
                    {uniqueTotal}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <p className="text-[11px] text-slate-500">{t('Farklı Tür', 'Species')}</p>
                  <p className="text-2xl font-mono font-semibold text-[var(--av-accent)] tabular-nums mt-0.5">
                    {speciesBreakdown.length}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <p className="text-[11px] text-slate-500">{t('Hastalık Şüphesi', 'Suspected')}</p>
                  <p className="text-2xl font-mono font-semibold text-rose-700 tabular-nums mt-0.5">
                    {diseaseFindings.reduce((a, f) => a + f.suspectedCount, 0)}
                  </p>
                </div>
              </div>

              {speciesBreakdown.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500">
                    {t('Benzersiz Tür Dağılımı', 'Unique Species Breakdown')}
                  </p>
                  {speciesBreakdown.map((sp) => (
                    <div key={sp.species} className="flex items-center justify-between text-xs">
                      <span className="text-[var(--av-ink)] font-medium">{tSpecies(sp.species)}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {sp.count} {t('adet', 'fish')} · {t('Ort.', 'Avg.')} {fmtPct(sp.avgConfidence)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Time-interval chart */}
            {timeline.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-[var(--av-ink)] mb-1">
                  {t('Zaman Aralığına Göre Balık Sayısı', 'Fish Count Over Video Timeline')}
                </h3>
                <p className="text-xs text-slate-500 mb-3">
                  {t(
                    'Kare içi aktif tespit vs. kümülatif benzersiz takip ID sayısı',
                    'Active detections per frame vs. cumulative unique track IDs'
                  )}
                </p>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timeline}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="uniqueFishCumulative"
                        name={t('Benzersiz Toplam', 'Cumulative Unique')}
                        stroke={activePalette.chartPrimary}
                        fill={activePalette.chartPrimary}
                        fillOpacity={0.12}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="activeFishCount"
                        name={t('Karedeki Aktif', 'Active in Frame')}
                        stroke={activePalette.chartAccent}
                        fill={activePalette.chartAccent}
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Disease intervals */}
            {diseaseFindings.length > 0 && (
              <div className="bg-white border border-rose-200 rounded-lg p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-rose-800">
                  {t('Hastalık Belirtisi Görülen Zaman Aralıkları', 'Disease Detection Time Intervals')}
                </h3>
                {diseaseFindings.map((f) => (
                  <div key={f.id} className="p-3 bg-rose-50/60 border border-rose-100 rounded text-xs space-y-1">
                    <div className="flex items-center justify-between font-semibold text-rose-900">
                      <span>{tDisease(f.diseaseName)}</span>
                      <span className="font-mono tabular-nums">{f.timeRangeLabel}</span>
                    </div>
                    <p className="text-slate-700">
                      {t('Tür', 'Species')}: {tSpecies(f.species)} · {t('Şüpheli', 'Suspected')}: {f.suspectedCount}{' '}
                      {t('balık', 'fish')} · {t('Risk', 'Risk')}: {tRisk(f.riskLevel)} · {t('Güven', 'Conf.')}:{' '}
                      {fmtPct(f.confidence)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {aiSummary && (
              <div className="bg-white border border-slate-200 rounded-lg p-4 text-xs text-slate-700 leading-relaxed">
                <p className="font-semibold text-[var(--av-primary)] mb-1">
                  {t('Oturum Değerlendirmesi', 'Session Assessment')}
                </p>
                <p>{aiSummary}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
