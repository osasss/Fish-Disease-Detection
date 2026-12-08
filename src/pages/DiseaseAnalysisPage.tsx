import React, { useMemo, useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { getPriorityDiseases } from '../data/catalog';
import { useLanguage } from '../services/i18n';
import type { AnalysisSession, RiskLevel } from '../types';

interface DiseaseAnalysisPageProps {
  sessions: AnalysisSession[];
}

export const DiseaseAnalysisPage: React.FC<DiseaseAnalysisPageProps> = ({ sessions }) => {
  const { lang, t, tRisk, tCategory, tSpecies, tDisease, fmtDateTime, fmtPct } = useLanguage();
  const priorityDiseases = getPriorityDiseases(lang);

  const [tab, setTab] = useState<'findings' | 'catalog'>('findings');
  const [riskFilter, setRiskFilter] = useState<'Tümü' | RiskLevel>('Tümü');

  const allFindings = useMemo(() => {
    const items: {
      id: string;
      sessionId: string;
      sessionTitle: string;
      sourceType: AnalysisSession['sourceType'];
      diseaseName: string;
      species: string;
      suspectedCount: number;
      symptoms: string[];
      confidence: number;
      riskLevel: RiskLevel;
      detectedAt: string;
      timeRangeLabel?: string;
      recommendedSteps: string[];
      thumbnailDataUrl?: string;
      isDemo: boolean;
    }[] = [];

    for (const s of sessions) {
      for (const f of s.diseaseFindings) {
        items.push({
          ...f,
          sessionId: s.id,
          sessionTitle: s.title,
          sourceType: s.sourceType,
          thumbnailDataUrl: s.thumbnailDataUrl,
          isDemo: s.isDemo,
        });
      }
    }

    return items
      .filter((item) => riskFilter === 'Tümü' || item.riskLevel === riskFilter)
      .sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime());
  }, [sessions, riskFilter]);

  const insufficientSessions = useMemo(
    () => sessions.filter((s) => s.insufficientQuality),
    [sessions]
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Hastalık Tespit ve Referans Modülü', 'Disease Detection & Reference Module')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {t(
              'Görsel ön taramalarda işaretlenen hastalık şüpheleri ve 10 öncelikli balık hastalığının dış belirti rehberi.',
              'Suspected disease findings flagged during visual screenings and an external symptom guide for 10 priority fish diseases.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start md:self-auto">
          <button
            type="button"
            onClick={() => setTab('findings')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'findings' ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600'
            }`}
          >
            {t('Tespit Edilen Şüpheler', 'Detected Suspicions')} ({allFindings.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'catalog' ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600'
            }`}
          >
            {t('10 Öncelikli Hastalık Rehberi', '10 Priority Diseases Guide')}
          </button>
        </div>
      </div>

      {/* Mandatory Veterinary Disclaimer */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <p>
          <span className="font-semibold">
            {t('Klinik Sorumluluk Notu: ', 'Clinical Responsibility Notice: ')}
          </span>
          {t(
            'Fish Disease Detection görüntü üzerinden kesin veteriner teşhisi koymaz. Tüm kayıtlar görsel bulgulara dayalı hastalık şüphesi ve güven skoru olarak raporlanır. Belirsiz veya bulanık görüntülerde "Yetersiz Görüntü / Analiz Edilemedi" sonucu üretilir.',
            'Fish Disease Detection does not issue definitive veterinary diagnoses from imagery. All entries are reported as visual disease suspicions with confidence scores. Blurry or inconclusive images return "Insufficient Image / Unable to Analyze".'
          )}
        </p>
      </div>

      {tab === 'findings' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['Tümü', 'Kritik', 'Yüksek', 'Orta', 'Düşük'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRiskFilter(r)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    riskFilter === r ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {r === 'Tümü' ? t('Tümü', 'All') : tRisk(r)}
                </button>
              ))}
            </div>
            {insufficientSessions.length > 0 && (
              <span className="text-xs text-amber-800">
                {t('Yetersiz Görüntü / Analiz Edilemedi kaydı', 'Insufficient Image / Unable to Analyze')}:{' '}
                {insufficientSessions.length} {t('oturum', 'session(s)')}
              </span>
            )}
          </div>

          {allFindings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
              {t(
                'Seçili filtreye uygun hastalık şüphesi kaydı bulunamadı.',
                'No suspected disease findings match the selected filter.'
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {allFindings.map((item) => (
                <div
                  key={`${item.sessionId}_${item.id}`}
                  className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
                >
                  {item.thumbnailDataUrl && (
                    <div className="lg:col-span-3">
                      <img
                        src={item.thumbnailDataUrl}
                        alt={tDisease(item.diseaseName)}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-video object-cover rounded border border-slate-200 bg-slate-100"
                      />
                    </div>
                  )}
                  <div className={item.thumbnailDataUrl ? 'lg:col-span-9 space-y-3' : 'lg:col-span-12 space-y-3'}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <ShieldAlert
                            className={`w-4 h-4 ${
                              item.riskLevel === 'Kritik' || item.riskLevel === 'Yüksek'
                                ? 'text-rose-600'
                                : 'text-amber-600'
                            }`}
                          />
                          <h3 className="text-base font-semibold text-[var(--av-ink)]">
                            {tDisease(item.diseaseName)}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {t('Etkilenen Tür', 'Affected Species')}:{' '}
                          <span className="font-medium text-[var(--av-ink)]">{tSpecies(item.species)}</span> ·{' '}
                          {t('Şüpheli', 'Suspected')}:{' '}
                          <span className="font-mono tabular-nums font-medium text-[var(--av-ink)]">
                            {item.suspectedCount} {t('balık', 'fish')}
                          </span>{' '}
                          · {t('Güven Skoru', 'Confidence')}:{' '}
                          <span className="font-mono tabular-nums font-semibold text-[var(--av-ink)]">
                            {fmtPct(item.confidence)}
                          </span>{' '}
                          · {t('Oturum', 'Session')}: {item.sessionTitle}
                          {item.isDemo ? ' · DEMO' : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-xs font-semibold ${
                            item.riskLevel === 'Kritik' || item.riskLevel === 'Yüksek'
                              ? 'text-rose-700'
                              : item.riskLevel === 'Orta'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {t('Risk Seviyesi', 'Risk Level')}: {tRisk(item.riskLevel)}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                          {fmtDateTime(item.detectedAt)}
                          {item.timeRangeLabel ? ` · ${t('Kare', 'Range')}: ${item.timeRangeLabel}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
                      <div>
                        <p className="font-semibold text-slate-500 mb-1">
                          {t('Tespit Edilen Görsel Belirtiler', 'Observed Visual Symptoms')}
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {(item.symptoms.length > 0
                            ? item.symptoms
                            : [t('Görsel anomali ön bulgusu', 'Preliminary visual anomaly finding')]
                          ).map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-500 mb-1">
                          {t('Önerilen Kontrol ve İnceleme Adımları', 'Recommended Inspection Steps')}
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {item.recommendedSteps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {priorityDiseases.map((d) => (
            <div key={d.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--av-ink)]">{d.name}</h3>
                  <p className="text-xs text-slate-500">
                    {d.scientificOrAlt} · {tCategory(d.category)}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    d.typicalRisk === 'Kritik' || d.typicalRisk === 'Yüksek'
                      ? 'text-rose-700'
                      : 'text-amber-700'
                  }`}
                >
                  {t('Tipik Risk', 'Typical Risk')}: {tRisk(d.typicalRisk)}
                </span>
              </div>

              <div className="text-xs space-y-2">
                <div>
                  <p className="font-semibold text-slate-500 mb-1">
                    {t('Dış Görsel Belirtiler', 'External Visual Symptoms')}
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {d.visualSymptoms.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 mb-1">
                    {t('Önerilen Kontrol Adımları', 'Recommended Inspection Steps')}
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {d.inspectionSteps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                  {t('Sık Görülen Türler', 'Commonly Affected Species')}: {d.commonlyAffected.join(', ')}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
