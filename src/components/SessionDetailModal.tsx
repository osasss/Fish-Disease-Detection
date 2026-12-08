import React from 'react';
import { X } from 'lucide-react';
import { BoundingBoxOverlay } from './BoundingBoxOverlay';
import { useLanguage } from '../services/i18n';
import type { AnalysisSession } from '../types';

interface SessionDetailModalProps {
  session: AnalysisSession | null;
  onClose: () => void;
}

export const SessionDetailModal: React.FC<SessionDetailModalProps> = ({ session, onClose }) => {
  const { t, tRisk, tSpecies, tDisease, fmtDateTime, fmtPct } = useLanguage();

  if (!session) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--av-primary)]/60 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4 z-10">
          <div>
            <h3 className="text-base font-semibold text-[var(--av-ink)]">
              {session.title}
              {session.isDemo && <span className="ml-2 text-xs font-mono text-amber-700">DEMO</span>}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {fmtDateTime(session.startedAt)} – {fmtDateTime(session.endedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            aria-label={t('Kapat', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {session.thumbnailDataUrl && (
            <div className="relative bg-[var(--av-stage)] rounded overflow-hidden flex items-center justify-center max-h-[380px]">
              <div className="relative inline-block max-w-full">
                <img
                  src={session.thumbnailDataUrl}
                  alt={session.title}
                  referrerPolicy="no-referrer"
                  className="block max-h-[360px] w-auto object-contain"
                />
                {session.detections.length > 0 && (
                  <BoundingBoxOverlay detections={session.detections} showBoxes />
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <p className="text-[11px] text-slate-500">{t('Benzersiz Balık', 'Unique Fish')}</p>
              <p className="text-xl font-mono font-semibold text-[var(--av-ink)] tabular-nums">
                {session.totalUniqueFish}
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <p className="text-[11px] text-slate-500">{t('Sağlıklı Görünen', 'Appears Healthy')}</p>
              <p className="text-xl font-mono font-semibold text-emerald-700 tabular-nums">
                {session.healthyCount}
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <p className="text-[11px] text-slate-500">{t('Hastalık Şüphesi', 'Suspected Disease')}</p>
              <p className="text-xl font-mono font-semibold text-rose-700 tabular-nums">
                {session.suspectedDiseaseCount}
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <p className="text-[11px] text-slate-500">{t('Genel Risk', 'Overall Risk')}</p>
              <p className="text-xl font-semibold text-[var(--av-ink)]">{tRisk(session.overallRisk)}</p>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-500 mb-1">
              {t('Görsel Analiz Özeti', 'Visual Analysis Summary')}
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed">{session.aiSummary}</p>
          </div>

          {session.speciesBreakdown.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">
                {t('Tür Dağılımı', 'Species Distribution')}
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                {session.speciesBreakdown.map((sp) => (
                  <div key={sp.species} className="px-3 py-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--av-ink)]">{tSpecies(sp.species)}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {sp.count} {t('adet', 'fish')} · {t('Ort. Güven', 'Avg. Conf.')} {fmtPct(sp.avgConfidence)} ·{' '}
                      {t('Şüpheli', 'Suspected')}: {sp.suspectedCount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {session.diseaseFindings.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-rose-700 mb-2">
                {t('Hastalık Şüphesi Bulguları', 'Suspected Disease Findings')}
              </h4>
              <div className="space-y-2">
                {session.diseaseFindings.map((df) => (
                  <div key={df.id} className="p-3 bg-rose-50/70 border border-rose-200 rounded text-xs space-y-1">
                    <p className="font-semibold text-rose-900">
                      {tDisease(df.diseaseName)} · {tSpecies(df.species)} ({df.suspectedCount}{' '}
                      {t('balık', 'fish')} · {t('Risk', 'Risk')}: {tRisk(df.riskLevel)} · {fmtPct(df.confidence)})
                    </p>
                    {df.symptoms.length > 0 && (
                      <p className="text-slate-700">
                        {t('Belirtiler', 'Symptoms')}: {df.symptoms.join(', ')}
                      </p>
                    )}
                    {df.recommendedSteps.length > 0 && (
                      <p className="text-slate-700">
                        {t('Öneriler', 'Recommendations')}: {df.recommendedSteps.join(' ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
