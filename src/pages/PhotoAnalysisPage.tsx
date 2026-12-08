import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Play,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { getBuiltinSampleImages } from '../data/catalog';
import { BoundingBoxOverlay } from '../components/BoundingBoxOverlay';
import { useLanguage } from '../services/i18n';
import {
  buildDiseaseFindingsFromDetections,
  buildSpeciesBreakdown,
  createSessionAndAlerts,
} from '../services/sessionBuilder';
import {
  analyzeImageViaApi,
  createCompactThumbnail,
  fileToDataUrl,
  mapRawDetections,
  urlToBase64,
  type ServerVisionResult,
} from '../services/visionClient';
import type {
  AnalysisSession,
  DiseaseAlert,
  FishDetection,
  SystemSettings,
} from '../types';

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

interface PhotoQueueItem {
  id: string;
  fileName: string;
  previewUrl: string;
  base64: string;
  mimeType: string;
  isSampleDemo: boolean;
  status: 'pending' | 'analyzing' | 'done' | 'error';
  error?: string;
  result?: ServerVisionResult;
  detections: FishDetection[];
  savedSessionId?: string;
}

interface PhotoAnalysisPageProps {
  ownerId: string;
  knownSpeciesNames: string[];
  settings: SystemSettings;
  onSessionCreated: (session: AnalysisSession, alerts: DiseaseAlert[]) => Promise<void>;
}

export const PhotoAnalysisPage: React.FC<PhotoAnalysisPageProps> = ({
  ownerId,
  knownSpeciesNames,
  settings,
  onSessionCreated,
}) => {
  const { lang, isEn, t, tHealth, tRisk, tSpecies, tDisease, fmtPct } = useLanguage();
  const sampleImages = getBuiltinSampleImages(lang);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [queue, setQueue] = useState<PhotoQueueItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedDetectionId, setSelectedDetectionId] = useState<string | null>(null);
  const [showBoxes, setShowBoxes] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isBatchRunning, setIsBatchRunning] = useState(false);

  const activeItem = queue.find((item) => item.id === activeId) ?? queue[0] ?? null;

  const handleFiles = async (files: FileList | File[]) => {
    setValidationError(null);
    const list = Array.from(files);
    if (list.length === 0) return;

    const newItems: PhotoQueueItem[] = [];
    const errors: string[] = [];

    for (const file of list.slice(0, 10)) {
      if (!ALLOWED_EXTENSIONS.test(file.name) && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        errors.push(
          isEn
            ? `${file.name}: Only JPG, JPEG, PNG, and WEBP formats are supported.`
            : `${file.name}: Yalnızca JPG, JPEG, PNG ve WEBP formatları desteklenir.`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(
          isEn
            ? `${file.name}: File size exceeds the 10 MB limit.`
            : `${file.name}: Dosya boyutu 10 MB sınırını aşıyor.`
        );
        continue;
      }
      try {
        const { dataUrl, base64, mimeType } = await fileToDataUrl(file);
        newItems.push({
          id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name,
          previewUrl: dataUrl,
          base64,
          mimeType,
          isSampleDemo: false,
          status: 'pending',
          detections: [],
        });
      } catch {
        errors.push(isEn ? `${file.name}: Unable to read file.` : `${file.name}: Dosya okunamadı.`);
      }
    }

    if (errors.length > 0) {
      setValidationError(errors.join(' '));
    }

    if (newItems.length > 0) {
      setQueue((prev) => [...newItems, ...prev]);
      setActiveId(newItems[0].id);
    }
  };

  const addSampleImage = async (sample: (typeof sampleImages)[number]) => {
    setValidationError(null);
    try {
      const { base64, mimeType } = await urlToBase64(sample.url);
      const item: PhotoQueueItem = {
        id: `ph_sample_${Date.now()}`,
        fileName: sample.title,
        previewUrl: sample.url,
        base64,
        mimeType,
        isSampleDemo: true,
        status: 'pending',
        detections: [],
      };
      setQueue((prev) => [item, ...prev]);
      setActiveId(item.id);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : t('Örnek görsel yüklenemedi.', 'Failed to load sample image.')
      );
    }
  };

  const runSingleAnalysis = async (item: PhotoQueueItem) => {
    const startedAt = new Date().toISOString();
    setQueue((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, status: 'analyzing', error: undefined } : q))
    );

    try {
      const result = await analyzeImageViaApi({
        imageBase64: item.base64,
        mimeType: item.mimeType,
        knownSpecies: knownSpeciesNames,
        mode: 'photo',
        language: lang,
      });

      const minConfPct = Math.round(settings.confidenceThreshold * 100);
      const detections = mapRawDetections(result.detections, 'phdet').filter(
        (d) => d.confidence >= minConfPct
      );
      const endedAt = new Date().toISOString();

      const speciesBreakdown = buildSpeciesBreakdown(detections);
      const diseaseFindings = buildDiseaseFindingsFromDetections(
        detections,
        endedAt,
        result.recommendedSteps
      );
      const suspectedCount = detections.filter((d) => d.healthStatus === 'Hastalık Şüphesi').length;
      const healthyCount = Math.max(0, detections.length - suspectedCount);
      const thumbnailDataUrl = await createCompactThumbnail(item.previewUrl, 400);

      const { session, alerts } = createSessionAndAlerts({
        ownerId,
        sourceType: 'photo',
        title: item.fileName,
        startedAt,
        endedAt,
        totalUniqueFish: detections.length,
        healthyCount,
        suspectedDiseaseCount: suspectedCount,
        insufficientQuality: result.insufficientQuality,
        speciesBreakdown,
        diseaseFindings,
        detections,
        timeline: [
          {
            timeLabel: '00:00',
            secondsOffset: 0,
            activeFishCount: detections.length,
            uniqueFishCumulative: detections.length,
            suspectedCount,
            dominantSpecies: speciesBreakdown[0]?.species ?? t('Yok', 'None'),
          },
        ],
        abnormalBehaviors: result.abnormalBehaviors,
        aiSummary: result.insufficientQuality
          ? `${result.qualityNote} ${result.aiSummary}`
          : result.aiSummary,
        modelEngine: result.modelEngine,
        thumbnailDataUrl: thumbnailDataUrl || undefined,
        settings,
        isDemo: item.isSampleDemo,
      });

      await onSessionCreated(session, alerts);

      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'done', result, detections, savedSessionId: session.id }
            : q
        )
      );
      setActiveId(item.id);
      setSelectedDetectionId(detections[0]?.id ?? null);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : t('Fotoğraf analizi sırasında hata oluştu.', 'An error occurred during photo analysis.');
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'error', error: msg } : q))
      );
    }
  };

  const analyzeAllPending = async () => {
    const pendingItems = queue.filter((q) => q.status === 'pending' || q.status === 'error');
    if (pendingItems.length === 0) return;
    setIsBatchRunning(true);
    for (const item of pendingItems) {
      await runSingleAnalysis(item);
    }
    setIsBatchRunning(false);
  };

  const removeItem = (id: string) => {
    setQueue((prev) => prev.filter((q) => q.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setSelectedDetectionId(null);
    }
  };

  const selectedDetection =
    activeItem?.detections.find((d) => d.id === selectedDetectionId) ?? null;

  return (
    <div className="space-y-6">
      {/* Top scientific notice */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Fotoğraf Tabanlı Balık & Hastalık Analizi', 'Photo-Based Fish & Disease Analysis')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {t(
              'JPG, JPEG, PNG veya WEBP formatında tekli ya da çoklu görsel yükleyin. Her balık bounding box ile işaretlenir, türü ve olası dış hastalık belirtileri güven skoruyla raporlanır.',
              'Upload one or multiple JPG, JPEG, PNG, or WEBP images. Each fish is marked with a bounding box, and species plus visible external disease signs are reported with confidence scores.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--av-ink)] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-4 h-4" />
            {t('Fotoğraf Seç', 'Select Photos')}
          </button>
          <button
            type="button"
            disabled={isBatchRunning || !queue.some((q) => q.status === 'pending' || q.status === 'error')}
            onClick={analyzeAllPending}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[var(--av-accent)] rounded-md hover:bg-[var(--av-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            {isBatchRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {t('Bekleyenleri Analiz Et', 'Analyze Pending')}
          </button>
        </div>
      </div>

      {/* Upload dropzone + sample photos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`lg:col-span-2 border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-[var(--av-accent)] bg-[var(--av-accent-soft)]'
              : 'border-slate-300 bg-white hover:border-[var(--av-accent)]/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload className="w-8 h-8 text-[var(--av-accent)] mb-3" />
          <p className="text-sm font-semibold text-[var(--av-ink)]">
            {t(
              'Balık fotoğraflarını buraya sürükleyip bırakın veya dosya seçin',
              'Drag and drop fish photos here or click to browse files'
            )}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              'JPG, JPEG, PNG, WEBP · Dosya başına en fazla 10 MB · Tek seferde 10 görsele kadar çoklu yükleme',
              'JPG, JPEG, PNG, WEBP · Up to 10 MB per file · Batch upload up to 10 images at once'
            )}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-3">
              {t('Hızlı Test — Örnek Su Ürünleri Görselleri (Demo)', 'Quick Test — Sample Aquaculture Photos (Demo)')}
            </p>
            <div className="space-y-2.5">
              {sampleImages.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => void addSampleImage(sample)}
                  className="w-full flex items-center gap-3 p-2 rounded-md border border-slate-200 hover:border-[var(--av-accent)] hover:bg-slate-50 transition-colors text-left cursor-pointer"
                >
                  <img
                    src={sample.url}
                    alt={sample.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-11 object-cover rounded shrink-0 bg-slate-100"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--av-ink)] truncate">{sample.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{sample.speciesHint}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100">
            {t(
              'Örnek görseller gerçek Gemini görsel analiz motoruyla işlenir ve geçmişte Demo olarak işaretlenir.',
              'Sample photos are analyzed by the live Gemini vision engine and tagged as Demo in history.'
            )}
          </p>
        </div>
      </div>

      {validationError && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 flex items-start gap-2.5 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Workspace Stage: Queue + Visual Inspection Canvas + Detections Table */}
      {queue.length > 0 && activeItem && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Uploaded Queue List */}
          <div className="xl:col-span-3 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--av-ink)]">
                {t('Görsel Kuyruğu', 'Image Queue')} ({queue.length})
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {queue.map((item) => {
                const isSelected = item.id === activeItem.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setActiveId(item.id);
                      setSelectedDetectionId(item.detections[0]?.id ?? null);
                    }}
                    className={`p-3 flex items-center gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[var(--av-accent-soft)]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.fileName}
                      referrerPolicy="no-referrer"
                      className="w-14 h-10 object-cover rounded border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--av-ink)] truncate">{item.fileName}</p>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                        {item.status === 'pending' && <span>{t('Analiz bekliyor', 'Pending analysis')}</span>}
                        {item.status === 'analyzing' && (
                          <span className="text-[var(--av-accent)] font-medium">
                            {t('Analiz ediliyor...', 'Analyzing...')}
                          </span>
                        )}
                        {item.status === 'done' && (
                          <span className="text-emerald-700 font-mono tabular-nums">
                            {item.detections.length} {t('balık', 'fish')}
                          </span>
                        )}
                        {item.status === 'error' && <span className="text-rose-600">{t('Hata', 'Error')}</span>}
                        {item.isSampleDemo && (
                          <>
                            <span>·</span>
                            <span>Demo</span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeItem(item.id);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title={t('Kuyruktan kaldır', 'Remove from queue')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center & Right: Bounding Box Canvas & Structured Results */}
          <div className="xl:col-span-9 space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--av-ink)]">{activeItem.fileName}</h3>
                  <p className="text-xs text-slate-500">
                    {activeItem.status === 'done'
                      ? isEn
                        ? `${activeItem.detections.length} fish detected · Click a bounding box to inspect individual findings`
                        : `${activeItem.detections.length} balık tespit edildi · Kutu seçerek bireysel bulguları inceleyin`
                      : t('Analizi başlatmak için sağdaki butona tıklayın', 'Click the button on the right to start analysis')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBoxes((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    {showBoxes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {showBoxes ? t('Kutuları Gizle', 'Hide Boxes') : t('Kutuları Göster', 'Show Boxes')}
                  </button>
                  <button
                    type="button"
                    disabled={activeItem.status === 'analyzing'}
                    onClick={() => void runSingleAnalysis(activeItem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[var(--av-primary)] rounded-md hover:bg-[var(--av-primary-hover)] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {activeItem.status === 'analyzing' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {t('Analiz Ediliyor...', 'Analyzing...')}
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        {activeItem.status === 'done'
                          ? t('Yeniden Analiz Et', 'Re-Analyze')
                          : t('Analizi Başlat', 'Start Analysis')}
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="relative bg-[var(--av-stage)] flex items-center justify-center max-h-[520px] overflow-hidden">
                <div className="relative inline-block max-w-full">
                  <img
                    src={activeItem.previewUrl}
                    alt={activeItem.fileName}
                    referrerPolicy="no-referrer"
                    className="block max-h-[500px] w-auto object-contain"
                  />
                  <BoundingBoxOverlay
                    detections={activeItem.detections}
                    selectedId={selectedDetectionId}
                    onSelect={(det) => setSelectedDetectionId(det.id)}
                    showBoxes={showBoxes}
                  />
                </div>
              </div>

              {activeItem.error && (
                <div className="p-4 bg-rose-50 border-t border-rose-200 text-sm text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{activeItem.error}</span>
                </div>
              )}

              {activeItem.result && (
                <div className="p-5 border-t border-slate-200 space-y-5">
                  {activeItem.result.insufficientQuality && (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md text-sm text-amber-900">
                      <span className="font-semibold">
                        {t('Yetersiz Görüntü / Analiz Edilemedi: ', 'Insufficient Image / Unable to Analyze: ')}
                      </span>
                      {activeItem.result.qualityNote}
                    </div>
                  )}

                  {/* Summary Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <p className="text-xs text-slate-500">{t('Tespit Edilen Balık', 'Detected Fish')}</p>
                      <p className="text-2xl font-mono font-semibold text-[var(--av-ink)] tabular-nums mt-0.5">
                        {activeItem.detections.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{t('Farklı Tür', 'Distinct Species')}</p>
                      <p className="text-2xl font-mono font-semibold text-[var(--av-accent)] tabular-nums mt-0.5">
                        {buildSpeciesBreakdown(activeItem.detections).length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{t('Sağlıklı Görünen', 'Appears Healthy')}</p>
                      <p className="text-2xl font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                        {activeItem.detections.filter((d) => d.healthStatus === 'Sağlıklı Görünüyor').length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{t('Hastalık Şüphesi', 'Suspected Disease')}</p>
                      <p className="text-2xl font-mono font-semibold text-rose-700 tabular-nums mt-0.5">
                        {activeItem.detections.filter((d) => d.healthStatus === 'Hastalık Şüphesi').length}
                      </p>
                    </div>
                  </div>

                  {/* AI Interpretation & Scientific Disclaimer */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-[var(--av-ink)]">
                      {t('Görsel Değerlendirme Özeti', 'Visual Assessment Summary')}
                    </h4>
                    <p className="text-sm text-slate-700 leading-relaxed">{activeItem.result.aiSummary}</p>
                    <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded p-2.5">
                      {activeItem.result.disclaimer}
                    </p>
                  </div>

                  {/* Selected Fish Detail Inspector */}
                  {selectedDetection && (
                    <div className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-md">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          {selectedDetection.healthStatus === 'Hastalık Şüphesi' ? (
                            <ShieldAlert className="w-4 h-4 text-rose-600" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          )}
                          <span className="text-sm font-semibold text-[var(--av-ink)]">
                            {t('Seçili Birey', 'Selected Fish')}: {tSpecies(selectedDetection.species)}
                          </span>
                          <span className="text-xs text-slate-500 italic">
                            ({selectedDetection.scientificName})
                          </span>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-600">
                          {t('Güven', 'Confidence')}: {fmtPct(selectedDetection.confidence)} ·{' '}
                          {t('Konum', 'Position')}: [{Math.round(selectedDetection.bbox.xmin)},{' '}
                          {Math.round(selectedDetection.bbox.ymin)}]
                        </span>
                      </div>
                      <div className="text-xs text-slate-700 space-y-1">
                        <p>
                          <span className="font-medium">{t('Durum', 'Status')}:</span>{' '}
                          {tHealth(selectedDetection.healthStatus)} ·{' '}
                          <span className="font-medium">{t('Risk Seviyesi', 'Risk Level')}:</span>{' '}
                          {tRisk(selectedDetection.riskLevel)}
                          {selectedDetection.suspectedDisease !== 'Yok' && (
                            <>
                              {' '}
                              · <span className="font-medium">{t('Şüpheli Bulgu', 'Suspected Finding')}:</span>{' '}
                              {tDisease(selectedDetection.suspectedDisease)} ({fmtPct(selectedDetection.diseaseConfidence)})
                            </>
                          )}
                        </p>
                        {selectedDetection.symptoms.length > 0 && (
                          <p>
                            <span className="font-medium">{t('Gözlenen Belirtiler', 'Observed Symptoms')}:</span>{' '}
                            {selectedDetection.symptoms.join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Per-Fish Detections Table */}
                  {activeItem.detections.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                            <th className="py-2 pr-3">{t('Balık Türü', 'Fish Species')}</th>
                            <th className="py-2 px-3 text-right">{t('Güven', 'Confidence')}</th>
                            <th className="py-2 px-3">{t('Konum (0-1000)', 'Location (0-1000)')}</th>
                            <th className="py-2 px-3">{t('Sağlık Durumu', 'Health Status')}</th>
                            <th className="py-2 pl-3">{t('Şüpheli Belirti / Risk', 'Suspected Sign / Risk')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {activeItem.detections.map((d) => (
                            <tr
                              key={d.id}
                              onClick={() => setSelectedDetectionId(d.id)}
                              className={`cursor-pointer transition-colors ${
                                selectedDetectionId === d.id ? 'bg-[var(--av-accent-soft)]' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2.5 pr-3">
                                <span className="font-medium text-[var(--av-ink)]">{tSpecies(d.species)}</span>
                                <span className="block text-[11px] text-slate-500 italic">{d.scientificName}</span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                {fmtPct(d.confidence)}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                                ({Math.round(d.bbox.xmin)},{Math.round(d.bbox.ymin)})–({Math.round(d.bbox.xmax)},{Math.round(d.bbox.ymax)})
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={
                                    d.healthStatus === 'Hastalık Şüphesi'
                                      ? 'font-semibold text-rose-700'
                                      : d.healthStatus === 'Belirsiz'
                                        ? 'font-medium text-amber-700'
                                        : 'text-emerald-700 font-medium'
                                  }
                                >
                                  {tHealth(d.healthStatus)}
                                </span>
                              </td>
                              <td className="py-2.5 pl-3 text-slate-700">
                                {d.suspectedDisease === 'Yok'
                                  ? t('Bulgu yok · Düşük', 'No findings · Low')
                                  : `${tDisease(d.suspectedDisease)} · ${tRisk(d.riskLevel)} (${fmtPct(d.diseaseConfidence)})`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Recommended inspection steps */}
                  {activeItem.result.recommendedSteps.length > 0 && (
                    <div className="pt-2 border-t border-slate-100">
                      <h4 className="text-xs font-semibold text-slate-500 mb-2">
                        {t('Önerilen Kontrol ve İnceleme Adımları', 'Recommended Inspection Steps')}
                      </h4>
                      <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                        {activeItem.result.recommendedSteps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
