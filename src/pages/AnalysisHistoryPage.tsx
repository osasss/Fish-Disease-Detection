import React, { useMemo, useState } from 'react';
import { Eye, Search, Trash2 } from 'lucide-react';
import { useLanguage } from '../services/i18n';
import type { AnalysisSession, SourceType } from '../types';

interface AnalysisHistoryPageProps {
  sessions: AnalysisSession[];
  onSelectSession: (session: AnalysisSession) => void;
  onDeleteSession: (sessionId: string) => Promise<void>;
}

export const AnalysisHistoryPage: React.FC<AnalysisHistoryPageProps> = ({
  sessions,
  onSelectSession,
  onDeleteSession,
}) => {
  const { t, tSource, tRisk, tSpecies, tDisease, fmtDateTime } = useLanguage();
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | SourceType>('all');
  const [dataFilter, setDataFilter] = useState<'all' | 'real' | 'demo'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (sourceFilter !== 'all' && s.sourceType !== sourceFilter) return false;
      if (dataFilter === 'real' && s.isDemo) return false;
      if (dataFilter === 'demo' && !s.isDemo) return false;
      if (q) {
        const matchTitle = s.title.toLowerCase().includes(q);
        const matchSpecies = s.speciesBreakdown.some(
          (sp) =>
            sp.species.toLowerCase().includes(q) ||
            tSpecies(sp.species).toLowerCase().includes(q)
        );
        const matchDisease = s.diseaseFindings.some(
          (d) =>
            d.diseaseName.toLowerCase().includes(q) ||
            tDisease(d.diseaseName).toLowerCase().includes(q)
        );
        return matchTitle || matchSpecies || matchDisease;
      }
      return true;
    });
  }, [sessions, search, sourceFilter, dataFilter, tSpecies, tDisease]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <h2 className="text-lg font-semibold text-[var(--av-ink)]">
          {t('Analiz Geçmişi', 'Analysis History')}
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          {t(
            'Fotoğraf, video ve canlı kamera analiz oturumlarını arayın, filtreleyin ve detaylı görsel kayıtları inceleyin.',
            'Search, filter, and inspect detailed visual records from photo, video, and live camera analysis sessions.'
          )}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'Oturum başlığı, balık türü veya hastalık ara...',
              'Search by session title, fish species, or disease...'
            )}
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['all', t('Tümü', 'All')],
                ['photo', t('Fotoğraf', 'Photo')],
                ['video', t('Video', 'Video')],
                ['camera', t('Kamera', 'Camera')],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSourceFilter(k)}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  sourceFilter === k ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['all', t('Hepsi', 'All')],
                ['real', t('Gerçek', 'Real')],
                ['demo', 'Demo'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDataFilter(k)}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  dataFilter === k ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {t(
              'Arama ve filtre kriterlerine uyan analiz oturumu bulunamadı.',
              'No analysis sessions matched your search and filter criteria.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-4">{t('Oturum', 'Session')}</th>
                  <th className="py-2.5 px-4">{t('Kaynak', 'Source')}</th>
                  <th className="py-2.5 px-4">{t('Başlangıç – Bitiş', 'Timestamp')}</th>
                  <th className="py-2.5 px-4">{t('Türler', 'Species')}</th>
                  <th className="py-2.5 px-4 text-right">{t('Balık', 'Fish')}</th>
                  <th className="py-2.5 px-4 text-right">{t('Şüpheli', 'Suspected')}</th>
                  <th className="py-2.5 px-4">{t('Risk', 'Risk')}</th>
                  <th className="py-2.5 px-4 text-right">{t('İşlem', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {s.thumbnailDataUrl && (
                          <img
                            src={s.thumbnailDataUrl}
                            alt={s.title}
                            referrerPolicy="no-referrer"
                            className="w-12 h-8 object-cover rounded border border-slate-200 shrink-0"
                          />
                        )}
                        <div>
                          <p className="font-medium text-[var(--av-ink)]">
                            {s.title}
                            {s.isDemo && (
                              <span className="ml-1.5 text-[11px] font-mono text-amber-700">DEMO</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{tSource(s.sourceType)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {fmtDateTime(s.startedAt)}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-[180px] truncate">
                      {s.speciesBreakdown
                        .map((sp) => `${tSpecies(sp.species)} (${sp.count})`)
                        .join(', ') || t('Tespit yok', 'No detections')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[var(--av-ink)]">
                      {s.totalUniqueFish}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-700">
                      {s.suspectedDiseaseCount}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          s.overallRisk === 'Kritik' || s.overallRisk === 'Yüksek'
                            ? 'font-semibold text-rose-700'
                            : s.overallRisk === 'Orta'
                              ? 'font-semibold text-amber-700'
                              : 'text-emerald-700 font-medium'
                        }
                      >
                        {tRisk(s.overallRisk)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectSession(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[var(--av-accent)] hover:bg-[var(--av-accent-soft)] rounded cursor-pointer mr-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t('Detay', 'Details')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteSession(s.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title={t('Oturumu sil', 'Delete session')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
