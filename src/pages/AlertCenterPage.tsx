import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Eye,
  Mail,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../services/i18n';
import type { AlertStatus, DiseaseAlert, RiskLevel } from '../types';

interface AlertCenterPageProps {
  alerts: DiseaseAlert[];
  onUpdateStatus: (alertId: string, nextStatus: AlertStatus) => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
}

export const AlertCenterPage: React.FC<AlertCenterPageProps> = ({
  alerts,
  onUpdateStatus,
  onDeleteAlert,
}) => {
  const { isEn, t, tRisk, tAlertStatus, tSpecies, tDisease, fmtDateTime, fmtPct } = useLanguage();

  const [statusFilter, setStatusFilter] = useState<'Tümü' | AlertStatus>('Tümü');
  const [riskFilter, setRiskFilter] = useState<'Tümü' | RiskLevel>('Tümü');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      const sOk = statusFilter === 'Tümü' || a.status === statusFilter;
      const rOk = riskFilter === 'Tümü' || a.riskLevel === riskFilter;
      return sOk && rOk;
    });
  }, [alerts, statusFilter, riskFilter]);

  const counts = useMemo(
    () => ({
      newCount: alerts.filter((a) => a.status === 'Yeni').length,
      reviewingCount: alerts.filter((a) => a.status === 'İnceleniyor').length,
      closedCount: alerts.filter((a) => a.status === 'Kapatıldı').length,
    }),
    [alerts]
  );

  const handleTransition = async (alertId: string, status: AlertStatus) => {
    setUpdatingId(alertId);
    try {
      await onUpdateStatus(alertId, status);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Bildirim Merkezi ve Erken Uyarılar', 'Alert Center & Early Warnings')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {t(
              'Hastalık şüphesi veya yüksek risk tespit edildiğinde otomatik üretilen bildirimler ve durum takibi.',
              'Automatically generated notifications and workflow status tracking whenever disease suspicion or elevated risk is detected.'
            )}
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600 flex items-center gap-3 shrink-0">
          <span>
            {tAlertStatus('Yeni')}: <strong className="text-rose-700">{counts.newCount}</strong>
          </span>
          <span>·</span>
          <span>
            {tAlertStatus('İnceleniyor')}: <strong className="text-amber-700">{counts.reviewingCount}</strong>
          </span>
          <span>·</span>
          <span>
            {tAlertStatus('Kapatıldı')}: <strong className="text-emerald-700">{counts.closedCount}</strong>
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(['Tümü', 'Yeni', 'İnceleniyor', 'Kapatıldı'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600'
              }`}
            >
              {st === 'Tümü' ? t('Tümü', 'All') : tAlertStatus(st)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(['Tümü', 'Kritik', 'Yüksek', 'Orta', 'Düşük'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRiskFilter(r)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                riskFilter === r ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600'
              }`}
            >
              {r === 'Tümü' ? t('Tümü', 'All') : tRisk(r)}
            </button>
          ))}
        </div>
      </div>

      {/* Alerts List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <Bell className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-[var(--av-ink)]">
            {t('Gösterilecek bildirim bulunmuyor', 'No alerts to display')}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              'Analizler sırasında hastalık şüphesi tespit edildiğinde erken uyarı bildirimleri burada listelenir.',
              'Early warning notifications will appear here whenever suspected disease signs are flagged during analysis.'
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((alert) => {
            const isCritical = alert.riskLevel === 'Kritik' || alert.riskLevel === 'Yüksek';
            const isClosed = alert.status === 'Kapatıldı';
            const displayDisease = tDisease(alert.diseaseName);
            const displaySpecies = tSpecies(alert.speciesName);

            return (
              <div
                key={alert.id}
                className={`bg-white border rounded-lg p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start ${
                  isCritical && !isClosed ? 'border-rose-300' : 'border-slate-200'
                }`}
              >
                {alert.thumbnailDataUrl && (
                  <div className="lg:col-span-3">
                    <img
                      src={alert.thumbnailDataUrl}
                      alt={`${displaySpecies} — ${displayDisease}`}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-cover rounded border border-slate-200 bg-slate-100"
                    />
                  </div>
                )}

                <div className={alert.thumbnailDataUrl ? 'lg:col-span-9 space-y-3' : 'lg:col-span-12 space-y-3'}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className={`w-4 h-4 ${isCritical ? 'text-rose-600' : 'text-amber-600'}`}
                        />
                        <h3 className="text-sm font-bold text-[var(--av-ink)]">
                          {alert.riskLevel === 'Kritik'
                            ? t('KRİTİK UYARI', 'CRITICAL ALERT')
                            : t('HASTALIK ŞÜPHESİ UYARISI', 'SUSPECTED DISEASE ALERT')}{' '}
                          — {displayDisease}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {isEn
                          ? `Suspected ${displayDisease} detected.`
                          : `${displayDisease} şüphesi tespit edildi.`}
                        {alert.isDemo ? t(' (DEMO test bildirimi)', ' (DEMO test alert)') : ''}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-mono tabular-nums text-slate-500">
                        {fmtDateTime(alert.detectedAt)}
                      </p>
                      <p
                        className={`font-semibold mt-0.5 ${
                          alert.status === 'Yeni'
                            ? 'text-rose-700'
                            : alert.status === 'İnceleniyor'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {t('Durum', 'Status')}: {tAlertStatus(alert.status)}
                      </p>
                    </div>
                  </div>

                  {/* Structured Key-Value Details */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded p-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">{t('Balık Türü', 'Fish Species')}</span>
                      <span className="font-semibold text-[var(--av-ink)]">{displaySpecies}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">{t('Şüpheli Balık Sayısı', 'Suspected Count')}</span>
                      <span className="font-mono tabular-nums font-semibold text-[var(--av-ink)]">
                        {alert.suspectedCount}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">{t('Risk Seviyesi', 'Risk Level')}</span>
                      <span
                        className={`font-semibold ${
                          isCritical ? 'text-rose-700' : 'text-amber-700'
                        }`}
                      >
                        {tRisk(alert.riskLevel)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">{t('Güven Skoru', 'Confidence Score')}</span>
                      <span className="font-mono tabular-nums font-semibold text-[var(--av-ink)]">
                        {fmtPct(alert.confidence)}
                      </span>
                    </div>
                  </div>

                  {alert.symptoms.length > 0 && (
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-600">{t('Belirtiler: ', 'Symptoms: ')}</span>
                      {alert.symptoms.join(' · ')}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      {alert.status === 'Yeni' && (
                        <button
                          type="button"
                          disabled={updatingId === alert.id}
                          onClick={() => void handleTransition(alert.id, 'İnceleniyor')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--av-ink)] bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 cursor-pointer disabled:opacity-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {t('İncelemeye Al', 'Start Review')}
                        </button>
                      )}
                      {alert.status !== 'Kapatıldı' && (
                        <button
                          type="button"
                          disabled={updatingId === alert.id}
                          onClick={() => void handleTransition(alert.id, 'Kapatıldı')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t('Kapatıldı Olarak İşaretle', 'Mark as Closed')}
                        </button>
                      )}
                      {alert.status === 'Kapatıldı' && (
                        <span className="text-xs text-slate-500">
                          {t(
                            'Bu bildirim kapatılmıştır (kayıt bütünlüğü için durum kilitli).',
                            'This alert is closed (status locked for audit integrity).'
                          )}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteAlert(alert.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-500 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t('Sil', 'Delete')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Extensible Notification Channels Infrastructure Note */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-[var(--av-ink)] mb-2">
          {t('Bildirim Dağıtım Kanalları Altyapısı', 'Alert Delivery Channel Infrastructure')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded">
            <div className="flex items-center gap-2 font-semibold text-[var(--av-ink)] mb-1">
              <Bell className="w-4 h-4 text-[var(--av-accent)]" />
              {t('Uygulama İçi Bildirim', 'In-App Notifications')}
            </div>
            <p className="text-slate-600">
              {t(
                'Aktif · Tüm hastalık şüpheleri anında kaydedilir ve durum takibi yapılır.',
                'Active · All disease suspicions are recorded immediately with status tracking.'
              )}
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded">
            <div className="flex items-center gap-2 font-semibold text-[var(--av-ink)] mb-1">
              <Mail className="w-4 h-4 text-slate-500" />
              {t('E-Posta (SMTP / Webhook)', 'Email (SMTP / Webhook)')}
            </div>
            <p className="text-slate-600">
              {t(
                'Altyapı hazır · Harici SMTP veya Cloud Functions bağlandığında etkinleştirilebilir.',
                'Schema ready · Can be activated once external SMTP or Cloud Functions are connected.'
              )}
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded">
            <div className="flex items-center gap-2 font-semibold text-[var(--av-ink)] mb-1">
              <Smartphone className="w-4 h-4 text-slate-500" />
              {t('Mobil Push (FCM)', 'Mobile Push (FCM)')}
            </div>
            <p className="text-slate-600">
              {t(
                'Altyapı hazır · Firebase Cloud Messaging token entegrasyonuna uygun şema.',
                'Schema ready · Compatible with Firebase Cloud Messaging device token delivery.'
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
