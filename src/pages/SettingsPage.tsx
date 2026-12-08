import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Database, Globe, Palette, Save, Trash2 } from 'lucide-react';
import { isFirebaseConfigured } from '../services/firebase';
import { useLanguage, type Language } from '../services/i18n';
import { fetchSystemStatus, type SystemCapabilityStatus } from '../services/visionClient';
import { THEME_PALETTES, type ThemePaletteId } from '../services/theme';
import type { RiskLevel, SystemSettings } from '../types';

interface SettingsPageProps {
  settings: SystemSettings;
  paletteId: ThemePaletteId;
  onChangePalette: (id: ThemePaletteId) => void;
  onChangeLanguage: (lang: Language) => void;
  onSaveSettings: (next: SystemSettings) => Promise<void>;
  onLoadDemoData: () => Promise<void>;
  onClearDemoData: () => Promise<void>;
  demoCount: number;
  isSignedIn: boolean;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  paletteId,
  onChangePalette,
  onChangeLanguage,
  onSaveSettings,
  onLoadDemoData,
  onClearDemoData,
  demoCount,
  isSignedIn,
}) => {
  const { lang, isEn, t } = useLanguage();
  const [draft, setDraft] = useState<SystemSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [sysStatus, setSysStatus] = useState<SystemCapabilityStatus | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    fetchSystemStatus()
      .then(setSysStatus)
      .catch(() => setSysStatus(null));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveSettings(draft);
      setSavedMsg(
        isSignedIn
          ? t(
              'Ayarlar Firebase Firestore hesabınıza kaydedildi.',
              'Settings saved to your Firebase Firestore account.'
            )
          : !isFirebaseConfigured
            ? t(
                'Ayarlar yerel tarayıcı deposuna kaydedildi.',
                'Settings saved to local browser storage.'
              )
            : t(
                'Ayarlar mevcut oturum için güncellendi (kalıcı bulut kaydı için Google ile giriş yapın).',
                'Settings updated for the current session (sign in with Google for persistent cloud storage).'
              )
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <h2 className="text-lg font-semibold text-[var(--av-ink)]">
          {t('Sistem Ayarları ve Model Mimarisi', 'System Settings & Model Architecture')}
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          {t(
            'Uygulama dili, görünüm renk paleti, tespit eşikleri, nesne takip parametreleri, uyarı politikaları ve yapay zekâ mimarisi durumu.',
            'Application language, color palette, detection thresholds, object tracking parameters, alert policies, and AI engine status.'
          )}
        </p>
      </div>

      {/* Application Language Switcher */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[var(--av-accent)]" />
          <h3 className="text-sm font-semibold text-[var(--av-ink)]">
            {t('Uygulama Dili / Language', 'Application Language')}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              {
                id: 'tr' as Language,
                code: 'TR',
                title: 'Türkçe',
                desc: 'Arayüz, kütüphane, yapay zekâ analiz çıktıları ve Excel/PDF raporları Türkçe.',
              },
              {
                id: 'en' as Language,
                code: 'EN',
                title: 'English',
                desc: 'Interface, catalogs, AI vision findings, and Excel/PDF reports in English.',
              },
            ]
          ).map((item) => {
            const active = lang === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeLanguage(item.id)}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--av-accent)] bg-[var(--av-accent-soft)]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[var(--av-ink)]">
                    <span className="font-mono text-[var(--av-accent)] mr-1.5">{item.code}</span>
                    {item.title}
                  </span>
                  {active && (
                    <span className="text-[11px] font-semibold text-[var(--av-accent)]">
                      {t('Aktif', 'Active')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Theme Palette Switcher */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[var(--av-accent)]" />
          <h3 className="text-sm font-semibold text-[var(--av-ink)]">
            {t('Arayüz Renk Paleti', 'Interface Color Palette')}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {THEME_PALETTES.map((p) => {
            const active = p.id === paletteId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangePalette(p.id)}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--av-accent)] bg-[var(--av-accent-soft)]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2.5">
                  {p.swatches.map((hex) => (
                    <span
                      key={hex}
                      style={{ backgroundColor: hex }}
                      className="w-5 h-5 rounded-sm border border-black/10"
                    />
                  ))}
                  {active && (
                    <span className="ml-auto text-[11px] font-semibold text-[var(--av-accent)]">
                      {t('Aktif', 'Active')}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[var(--av-ink)]">
                  {isEn ? p.nameEn : p.name}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  {isEn ? p.descriptionEn : p.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Model Architecture Status */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[var(--av-accent)]" />
          <h3 className="text-sm font-semibold text-[var(--av-ink)]">
            {t('Görme ve Nesne Tespit Katmanı Mimarisi', 'Vision & Object Detection Architecture')}
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded space-y-1">
            <p className="font-semibold text-[var(--av-ink)]">
              {t('1. Gemini Multimodal Yorumlama', '1. Gemini Multimodal Vision')}
            </p>
            <p className="text-slate-600">
              {t('Durum:', 'Status:')}{' '}
              <span className="font-semibold text-emerald-700">
                {sysStatus?.visionEngine.geminiConfigured
                  ? t('Sunucuda Aktif', 'Active on Server')
                  : t('Sunucu Yapılandırması Bekleniyor', 'Awaiting Server Configuration')}
              </span>
            </p>
            <p className="text-slate-500 font-mono">
              Model: {sysStatus?.visionEngine.geminiModel ?? 'gemini-4-hydrogen'}
            </p>
            <p className="text-slate-600 pt-1">
              {t(
                'Görsel yorumlama, tür desteği, belirti açıklaması ve rapor üretimi sunucu tarafında çalışır.',
                'Visual inspection, species assistance, symptom summaries, and report generation run server-side.'
              )}
            </p>
          </div>
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded space-y-1">
            <p className="font-semibold text-[var(--av-ink)]">
              {t('2. Özel YOLO / ONNX Tespit Katmanı', '2. Custom YOLO / ONNX Detector Layer')}
            </p>
            <p className="text-slate-600">
              {t('Durum:', 'Status:')}{' '}
              <span className="font-semibold text-amber-700">
                {sysStatus?.visionEngine.customYoloAttached
                  ? t('Harici Servis Bağlı', 'External Service Connected')
                  : t('Ağırlık Dosyası Beklemede', 'Weights Pending')}
              </span>
            </p>
            <p className="text-slate-500 font-mono">
              {t('Klasör:', 'Folder:')} /models/weights/
            </p>
            <p className="text-slate-600 pt-1">
              {t(
                'Doğrulanmış veteriner veri setiyle eğitilmiş YOLO/ONNX modeli eklendiğinde DETECTOR_API_URL üzerinden bağlanabilir.',
                'A custom YOLO/ONNX model trained on validated veterinary datasets can be attached via DETECTOR_API_URL.'
              )}
            </p>
          </div>
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded space-y-1">
            <p className="font-semibold text-[var(--av-ink)]">
              {t('3. Nesne Takip Algoritması', '3. Object Tracking Algorithm')}
            </p>
            <p className="text-slate-600">
              {t('Durum:', 'Status:')}{' '}
              <span className="font-semibold text-emerald-700">{t('Aktif', 'Active')}</span>
            </p>
            <p className="text-slate-500 font-mono">
              {t('ByteTrack-Esintili IoU + Merkez', 'ByteTrack-Inspired IoU + Centroid')}
            </p>
            <p className="text-slate-600 pt-1">
              {t(
                'Video ve canlı kamera karelerinde aynı balığın tekrar sayılmasını önler.',
                'Prevents recounting the same individual fish across sequential video and live camera frames.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Configurable Parameters Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
      >
        <h3 className="text-sm font-semibold text-[var(--av-ink)]">
          {t('Analiz, Takip ve Bildirim Parametreleri', 'Analysis, Tracking & Alert Parameters')}
        </h3>

        {savedMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('Minimum Güven Skoru Eşiği', 'Minimum Confidence Threshold')} (
              {Math.round(draft.confidenceThreshold * 100)}%)
            </label>
            <input
              type="range"
              min={0.2}
              max={0.95}
              step={0.05}
              value={draft.confidenceThreshold}
              onChange={(e) => setDraft({ ...draft, confidenceThreshold: Number(e.target.value) })}
              className="w-full accent-[var(--av-accent)]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              {t(
                'Bu değerin altındaki tespitler gürültü olarak filtrelenir.',
                'Detections below this confidence threshold are filtered out as noise.'
              )}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('Nesne Takip IoU Eşiği', 'Object Tracking IoU Threshold')} (
              {draft.iouThreshold.toFixed(2)})
            </label>
            <input
              type="range"
              min={0.1}
              max={0.7}
              step={0.05}
              value={draft.iouThreshold}
              onChange={(e) => setDraft({ ...draft, iouThreshold: Number(e.target.value) })}
              className="w-full accent-[var(--av-accent)]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              {t(
                'Ardışık karelerde aynı balığı eşleştirmek için kesişim eşiği.',
                'Overlap threshold for matching the same fish across consecutive frames.'
              )}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('Maksimum Kayıp Kare Tamponu', 'Max Missed Frame Buffer')} ({draft.maxTrackAge}{' '}
              {t('kare', 'frames')})
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={draft.maxTrackAge}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  maxTrackAge: Math.max(1, Math.min(20, Number(e.target.value) || 4)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('Varsayılan Canlı Kamera Sıklığı (sn)', 'Default Live Camera Interval (sec)')}
            </label>
            <input
              type="number"
              min={2}
              max={30}
              value={draft.cameraIntervalSec}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cameraIntervalSec: Math.max(2, Math.min(30, Number(e.target.value) || 4)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('Varsayılan Video Örnekleme Aralığı (sn)', 'Default Video Sampling Interval (sec)')}
            </label>
            <input
              type="number"
              min={1}
              max={15}
              value={draft.videoSampleIntervalSec}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  videoSampleIntervalSec: Math.max(1, Math.min(15, Number(e.target.value) || 2)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('Otomatik Uyarı Minimum Risk Seviyesi', 'Auto-Alert Minimum Risk Level')}
            </label>
            <select
              value={draft.alertMinRisk}
              onChange={(e) => setDraft({ ...draft, alertMinRisk: e.target.value as RiskLevel })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="Düşük">{t('Düşük ve üzeri', 'Low and above')}</option>
              <option value="Orta">
                {t('Orta ve üzeri (Önerilen)', 'Medium and above (Recommended)')}
              </option>
              <option value="Yüksek">{t('Yüksek ve Kritik', 'High and Critical')}</option>
              <option value="Kritik">{t('Yalnızca Kritik', 'Critical Only')}</option>
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-6 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.emailAlertWebhookReady}
              onChange={(e) => setDraft({ ...draft, emailAlertWebhookReady: e.target.checked })}
            />
            {t(
              'E-posta bildirim şeması etkin (harici SMTP entegrasyonuna hazır)',
              'Email notification schema enabled (ready for external SMTP integration)'
            )}
          </label>
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.mobilePushReady}
              onChange={(e) => setDraft({ ...draft, mobilePushReady: e.target.checked })}
            />
            {t(
              'Mobil Push (FCM) bildirim şeması etkin',
              'Mobile Push (FCM) notification schema enabled'
            )}
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[var(--av-primary)] rounded-md hover:bg-[var(--av-primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving
              ? t('Kaydediliyor...', 'Saving...')
              : t('Ayarları Kaydet', 'Save Settings')}
          </button>
        </div>
      </form>

      {/* Demo Dataset Management */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[var(--av-ink)]">
            {t('Test ve Demo Veri Yönetimi', 'Test & Demo Data Management')}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {t(
              `Grafik ve raporları test etmek için açıkça DEMO etiketli örnek oturumlar yükleyebilir veya tek tıkla temizleyebilirsiniz. Şu an ${demoCount} demo kaydı mevcut.`,
              `Load clearly labeled DEMO sample sessions to test charts and reports, or clear them in one click. Currently ${demoCount} demo record(s) loaded.`
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onLoadDemoData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--av-ink)] bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            {t('Demo Verisi Yükle', 'Load Demo Data')}
          </button>
          {demoCount > 0 && (
            <button
              type="button"
              onClick={() => void onClearDemoData()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('Demo Kayıtlarını Temizle', 'Clear Demo Records')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
