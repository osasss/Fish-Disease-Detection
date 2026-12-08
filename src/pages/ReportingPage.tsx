import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../services/i18n';
import {
  exportReportToExcel,
  exportReportToPdf,
} from '../services/reportExport';
import { generateAiReportSummary } from '../services/visionClient';
import type { AnalysisSession, DiseaseAlert, SourceType } from '../types';

interface ReportingPageProps {
  sessions: AnalysisSession[];
  alerts: DiseaseAlert[];
}

export const ReportingPage: React.FC<ReportingPageProps> = ({ sessions, alerts }) => {
  const { lang, t, tRisk, fmtDateTime } = useLanguage();
  const [period, setPeriod] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | SourceType>('all');
  const [includeDemo, setIncludeDemo] = useState(true);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const periodLabelMap = {
    all: t('Tüm Kayıtlar', 'All Records'),
    today: t('Bugün (Son 24 Saat)', 'Today (Last 24 Hours)'),
    '7d': t('Son 7 Gün', 'Last 7 Days'),
    '30d': t('Son 30 Gün', 'Last 30 Days'),
  };

  const filtered = useMemo(() => {
    const now = Date.now();
    const cutoff =
      period === 'today'
        ? now - 24 * 3600_000
        : period === '7d'
          ? now - 7 * 24 * 3600_000
          : period === '30d'
            ? now - 30 * 24 * 3600_000
            : 0;

    const matchedSessions = sessions.filter((s) => {
      if (!includeDemo && s.isDemo) return false;
      if (sourceFilter !== 'all' && s.sourceType !== sourceFilter) return false;
      if (cutoff > 0 && new Date(s.startedAt).getTime() < cutoff) return false;
      return true;
    });

    const sessionIds = new Set(matchedSessions.map((s) => s.id));
    const matchedAlerts = alerts.filter((a) => {
      if (!includeDemo && a.isDemo) return false;
      if (sessionIds.size > 0 && !sessionIds.has(a.analysisId)) return false;
      return true;
    });

    const speciesMap = new Map<string, number>();
    const diseaseMap = new Map<string, { count: number; maxRisk: string }>();

    for (const s of matchedSessions) {
      for (const sp of s.speciesBreakdown) {
        speciesMap.set(sp.species, (speciesMap.get(sp.species) ?? 0) + sp.count);
      }
      for (const df of s.diseaseFindings) {
        const prev = diseaseMap.get(df.diseaseName) ?? { count: 0, maxRisk: df.riskLevel };
        prev.count += df.suspectedCount;
        diseaseMap.set(df.diseaseName, prev);
      }
    }

    return {
      sessions: matchedSessions,
      alerts: matchedAlerts,
      totalUniqueFish: matchedSessions.reduce((a, s) => a + s.totalUniqueFish, 0),
      healthyFish: matchedSessions.reduce((a, s) => a + s.healthyCount, 0),
      suspectedFish: matchedSessions.reduce((a, s) => a + s.suspectedDiseaseCount, 0),
      topSpecies: Array.from(speciesMap.entries())
        .map(([species, count]) => ({ species, count }))
        .sort((a, b) => b.count - a.count),
      topDiseases: Array.from(diseaseMap.entries())
        .map(([disease, v]) => ({ disease, count: v.count, maxRisk: v.maxRisk }))
        .sort((a, b) => b.count - a.count),
    };
  }, [sessions, alerts, period, sourceFilter, includeDemo]);

  const handleGenerateAiSummary = async () => {
    setSummaryError(null);
    setIsGeneratingSummary(true);
    try {
      const text = await generateAiReportSummary({
        periodLabel: periodLabelMap[period],
        totalSessions: filtered.sessions.length,
        totalUniqueFish: filtered.totalUniqueFish,
        healthyFish: filtered.healthyFish,
        suspectedFish: filtered.suspectedFish,
        topSpecies: filtered.topSpecies.slice(0, 8),
        topDiseases: filtered.topDiseases.slice(0, 8),
        includesDemo: includeDemo && filtered.sessions.some((s) => s.isDemo),
        language: lang,
      });
      setAiSummary(text);
    } catch (err) {
      setSummaryError(
        err instanceof Error
          ? err.message
          : t('Yönetici özeti oluşturulamadı.', 'Could not generate executive summary.')
      );
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Raporlama ve Dışa Aktarma', 'Reporting & Export')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {t(
              'Analiz geçmişi, tür dağılımı ve hastalık şüphelerini Excel (.xlsx) veya PDF formatında dışa aktarın.',
              'Export analysis history, species distributions, and suspected disease findings as Excel (.xlsx) or PDF.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filtered.sessions.length === 0}
            onClick={() =>
              exportReportToExcel({
                periodLabel: periodLabelMap[period],
                sessions: filtered.sessions,
                alerts: filtered.alerts,
                executiveSummary: aiSummary,
                lang,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {t('Excel (.xlsx) İndir', 'Download Excel (.xlsx)')}
          </button>
          <button
            type="button"
            disabled={filtered.sessions.length === 0}
            onClick={() =>
              exportReportToPdf({
                periodLabel: periodLabelMap[period],
                sessions: filtered.sessions,
                alerts: filtered.alerts,
                executiveSummary: aiSummary,
                lang,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[var(--av-primary)] rounded-md hover:bg-[var(--av-primary-hover)] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            {t('PDF Rapor İndir', 'Download PDF Report')}
          </button>
        </div>
      </div>

      {/* Report Scope Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t('Dönem Seçimi', 'Time Period')}
          </label>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="all">{t('Tüm Kayıtlar', 'All Records')}</option>
            <option value="today">{t('Son 24 Saat', 'Last 24 Hours')}</option>
            <option value="7d">{t('Son 7 Gün', 'Last 7 Days')}</option>
            <option value="30d">{t('Son 30 Gün', 'Last 30 Days')}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t('Analiz Kaynağı', 'Analysis Source')}
          </label>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as typeof sourceFilter)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="all">{t('Tüm Kaynaklar', 'All Sources')}</option>
            <option value="photo">{t('Yalnızca Fotoğraf', 'Photo Only')}</option>
            <option value="video">{t('Yalnızca Video', 'Video Only')}</option>
            <option value="camera">{t('Yalnızca Canlı Kamera', 'Live Camera Only')}</option>
          </select>
        </div>
        <div className="pt-4 md:pt-5">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => setIncludeDemo(e.target.checked)}
              className="rounded border-slate-300"
            />
            {t('Demo test kayıtlarını rapora dahil et', 'Include demo test records in report')}
          </label>
        </div>
      </div>

      {/* Gemini Executive Summary Generator */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--av-ink)]">
              {t(
                'Yapay Zekâ Destekli Yönetici Özeti (Gemini)',
                'AI-Assisted Executive Summary (Gemini)'
              )}
            </h3>
            <p className="text-xs text-slate-500">
              {t(
                'Seçili dönem verilerinden PDF ve Excel raporlarına eklenecek Türkçe teknik özet üretin.',
                'Generate an English technical summary from the selected period to embed into PDF and Excel exports.'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={isGeneratingSummary || filtered.sessions.length === 0}
            onClick={() => void handleGenerateAiSummary()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[var(--av-accent)] rounded-md hover:bg-[var(--av-accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            {isGeneratingSummary ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isGeneratingSummary
              ? t('Özet Hazırlanıyor...', 'Generating Summary...')
              : t('Yönetici Özeti Oluştur', 'Generate Executive Summary')}
          </button>
        </div>

        {summaryError && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
            {summaryError}
          </p>
        )}

        {aiSummary ? (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {aiSummary}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            {t(
              'Henüz yapay zekâ özeti oluşturulmadı. Dilerseniz doğrudan Excel veya PDF dışa aktarabilir, ya da önce özet üretebilirsiniz.',
              'No AI executive summary generated yet. You can export Excel or PDF directly, or generate a summary first.'
            )}
          </p>
        )}
      </div>

      {/* Report Preview Tables */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-[var(--av-ink)]">
            {t('Rapor Önizlemesi', 'Report Preview')} — {periodLabelMap[period]}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filtered.sessions.length} {t('oturum', 'sessions')} · {filtered.alerts.length}{' '}
            {t('uyarı', 'alerts')}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded">
            <p className="text-xs text-slate-500">{t('Analiz Oturumu', 'Analysis Sessions')}</p>
            <p className="text-xl font-mono font-semibold text-[var(--av-ink)] tabular-nums mt-0.5">
              {filtered.sessions.length}
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded">
            <p className="text-xs text-slate-500">{t('Toplam Gözlem', 'Total Observations')}</p>
            <p className="text-xl font-mono font-semibold text-[var(--av-ink)] tabular-nums mt-0.5">
              {filtered.totalUniqueFish}
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded">
            <p className="text-xs text-slate-500">{t('Sağlıklı Görünen', 'Appearing Healthy')}</p>
            <p className="text-xl font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
              {filtered.healthyFish}
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded">
            <p className="text-xs text-slate-500">{t('Hastalık Şüphesi', 'Suspected Disease')}</p>
            <p className="text-xl font-mono font-semibold text-rose-700 tabular-nums mt-0.5">
              {filtered.suspectedFish}
            </p>
          </div>
        </div>

        {filtered.sessions.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2 pr-3">{t('Başlık', 'Title')}</th>
                  <th className="py-2 px-3">{t('Tarih', 'Date')}</th>
                  <th className="py-2 px-3 text-right">{t('Balık', 'Fish')}</th>
                  <th className="py-2 px-3 text-right">{t('Şüpheli', 'Suspected')}</th>
                  <th className="py-2 pl-3">{t('Risk', 'Risk')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.sessions.slice(0, 15).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-3 font-medium text-[var(--av-ink)]">{s.title}</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-600">
                      {fmtDateTime(s.startedAt)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{s.totalUniqueFish}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-700">
                      {s.suspectedDiseaseCount}
                    </td>
                    <td className="py-2 pl-3 text-slate-700">{tRisk(s.overallRisk)}</td>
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
