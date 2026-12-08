import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../services/i18n';
import type { AnalysisSession } from '../types';
import type { ThemePalette } from '../services/theme';

type TimePreset = '08-09' | '09-10' | '10-12' | 'daily' | 'weekly' | 'monthly' | 'custom';

interface TimeMonitoringPageProps {
  sessions: AnalysisSession[];
  activePalette: ThemePalette;
}

export const TimeMonitoringPage: React.FC<TimeMonitoringPageProps> = ({
  sessions,
  activePalette,
}) => {
  const { lang, isEn, t, tSpecies, tDisease } = useLanguage();

  const todayStr = new Date().toISOString().slice(0, 10);
  const [preset, setPreset] = useState<TimePreset>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [customStartHour, setCustomStartHour] = useState<number>(8);
  const [customEndHour, setCustomEndHour] = useState<number>(18);

  const rangeBounds = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    let startMs = base.getTime();
    let endMs = startMs + 24 * 3600_000;

    if (preset === '08-09') {
      startMs = new Date(`${selectedDate}T08:00:00`).getTime();
      endMs = new Date(`${selectedDate}T09:00:00`).getTime();
    } else if (preset === '09-10') {
      startMs = new Date(`${selectedDate}T09:00:00`).getTime();
      endMs = new Date(`${selectedDate}T10:00:00`).getTime();
    } else if (preset === '10-12') {
      startMs = new Date(`${selectedDate}T10:00:00`).getTime();
      endMs = new Date(`${selectedDate}T12:00:00`).getTime();
    } else if (preset === 'weekly') {
      endMs = base.getTime() + 24 * 3600_000;
      startMs = endMs - 7 * 24 * 3600_000;
    } else if (preset === 'monthly') {
      endMs = base.getTime() + 24 * 3600_000;
      startMs = endMs - 30 * 24 * 3600_000;
    } else if (preset === 'custom') {
      const sh = Math.max(0, Math.min(23, customStartHour));
      const eh = Math.max(sh + 1, Math.min(24, customEndHour));
      startMs = base.getTime() + sh * 3600_000;
      endMs = base.getTime() + eh * 3600_000;
    }

    const spanMs = Math.max(3600_000, endMs - startMs);
    return {
      startMs,
      endMs,
      prevStartMs: startMs - spanMs,
      prevEndMs: startMs,
    };
  }, [preset, selectedDate, customStartHour, customEndHour]);

  const analytics = useMemo(() => {
    const inRange = sessions.filter((s) => {
      const ts = new Date(s.startedAt).getTime();
      return ts >= rangeBounds.startMs && ts < rangeBounds.endMs;
    });
    const inPrevRange = sessions.filter((s) => {
      const ts = new Date(s.startedAt).getTime();
      return ts >= rangeBounds.prevStartMs && ts < rangeBounds.prevEndMs;
    });

    const peakUniqueFish = inRange.reduce((m, s) => Math.max(m, s.totalUniqueFish), 0);
    const avgUniqueFish =
      inRange.length > 0
        ? Math.round(inRange.reduce((a, s) => a + s.totalUniqueFish, 0) / inRange.length)
        : 0;
    const prevAvgUniqueFish =
      inPrevRange.length > 0
        ? Math.round(inPrevRange.reduce((a, s) => a + s.totalUniqueFish, 0) / inPrevRange.length)
        : 0;

    const deltaFish = avgUniqueFish - prevAvgUniqueFish;
    const deltaPct =
      prevAvgUniqueFish > 0 ? Math.round((deltaFish / prevAvgUniqueFish) * 100) : null;

    const suspectedPeak = inRange.reduce((m, s) => Math.max(m, s.suspectedDiseaseCount), 0);
    const suspectedAvg =
      inRange.length > 0
        ? Number((inRange.reduce((a, s) => a + s.suspectedDiseaseCount, 0) / inRange.length).toFixed(1))
        : 0;

    const prevDiseases = new Set<string>();
    inPrevRange.forEach((s) => s.diseaseFindings.forEach((d) => prevDiseases.add(tDisease(d.diseaseName))));

    const currentDiseasesMap = new Map<string, { name: string; count: number; isNew: boolean }>();
    const speciesMap = new Map<string, { species: string; peak: number; avgSum: number; sessions: number }>();
    const behaviors = new Set<string>();
    const hourlyBuckets = new Map<
      string,
      { label: string; avgFish: number; peakFish: number; suspectedMax: number; sumFish: number; count: number }
    >();

    for (const s of inRange) {
      s.abnormalBehaviors.forEach((b) => behaviors.add(b));
      for (const df of s.diseaseFindings) {
        const dName = tDisease(df.diseaseName);
        const entry = currentDiseasesMap.get(dName) ?? {
          name: dName,
          count: 0,
          isNew: !prevDiseases.has(dName),
        };
        entry.count = Math.max(entry.count, df.suspectedCount);
        currentDiseasesMap.set(dName, entry);
      }
      for (const sp of s.speciesBreakdown) {
        const spName = tSpecies(sp.species);
        const prev = speciesMap.get(spName) ?? { species: spName, peak: 0, avgSum: 0, sessions: 0 };
        prev.peak = Math.max(prev.peak, sp.count);
        prev.avgSum += sp.count;
        prev.sessions += 1;
        speciesMap.set(spName, prev);
      }

      const dt = new Date(s.startedAt);
      const label =
        preset === 'weekly' || preset === 'monthly'
          ? dt.toLocaleDateString(isEn ? 'en-US' : 'tr-TR', { day: '2-digit', month: '2-digit' })
          : `${String(dt.getHours()).padStart(2, '0')}:00`;
      const bucket = hourlyBuckets.get(label) ?? {
        label,
        avgFish: 0,
        peakFish: 0,
        suspectedMax: 0,
        sumFish: 0,
        count: 0,
      };
      bucket.count += 1;
      bucket.sumFish += s.totalUniqueFish;
      bucket.peakFish = Math.max(bucket.peakFish, s.totalUniqueFish);
      bucket.avgFish = Math.round(bucket.sumFish / bucket.count);
      bucket.suspectedMax = Math.max(bucket.suspectedMax, s.suspectedDiseaseCount);
      hourlyBuckets.set(label, bucket);
    }

    return {
      sessionCount: inRange.length,
      prevSessionCount: inPrevRange.length,
      peakUniqueFish,
      avgUniqueFish,
      deltaFish,
      deltaPct,
      suspectedPeak,
      suspectedAvg,
      speciesList: Array.from(speciesMap.values())
        .map((s) => ({
          species: s.species,
          peak: s.peak,
          avg: Math.round(s.avgSum / Math.max(1, s.sessions)),
        }))
        .sort((a, b) => b.peak - a.peak),
      diseasesList: Array.from(currentDiseasesMap.values()),
      behaviors: Array.from(behaviors),
      chartData: Array.from(hourlyBuckets.values()).sort((a, b) => a.label.localeCompare(b.label)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, rangeBounds, preset, lang]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Zaman Bazlı İzleme ve Karşılaştırma', 'Time-Based Monitoring & Comparison')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {t(
              'Farklı analiz oturumlarının balık sayıları hatalı şekilde üst üste toplanmaz; dönem bazlı ortalama ve en yüksek benzersiz gözlem ayrı hesaplanır.',
              'Fish counts from separate sessions are never erroneously summed; period average and peak unique observations are computed independently.'
            )}
          </p>
        </div>

        {/* Preset Buttons & Date/Hour Controls */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['08-09', '08:00–09:00'],
                ['09-10', '09:00–10:00'],
                ['10-12', '10:00–12:00'],
                ['daily', t('Günlük', 'Daily')],
                ['weekly', t('Haftalık', 'Weekly')],
                ['monthly', t('Aylık', 'Monthly')],
                ['custom', t('Özel Saat', 'Custom Hours')],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  preset === key ? 'bg-white text-[var(--av-ink)] shadow-xs' : 'text-slate-600 hover:text-[var(--av-ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white text-[var(--av-ink)]"
            />
            {preset === 'custom' && (
              <>
                <select
                  value={customStartHour}
                  onChange={(e) => setCustomStartHour(Number(e.target.value))}
                  className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">–</span>
                <select
                  value={customEndHour}
                  onChange={(e) => setCustomEndHour(Number(e.target.value))}
                  className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white"
                >
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">{t('Dönem Oturum Ort. Balık', 'Avg. Fish per Session')}</p>
          <p className="text-2xl font-mono font-semibold text-[var(--av-ink)] tabular-nums mt-1">
            {analytics.avgUniqueFish}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {t('Zirve tek oturum', 'Single-session peak')}: {analytics.peakUniqueFish} · {analytics.sessionCount}{' '}
            {t('oturum', 'session(s)')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">{t('Önceki Döneme Göre Değişim', 'Change vs. Prior Period')}</p>
          <div className="flex items-center gap-1.5 mt-1">
            {analytics.deltaFish > 0 ? (
              <ArrowUpRight className="w-5 h-5 text-emerald-600" />
            ) : analytics.deltaFish < 0 ? (
              <ArrowDownRight className="w-5 h-5 text-rose-600" />
            ) : (
              <Minus className="w-5 h-5 text-slate-400" />
            )}
            <span className="text-2xl font-mono font-semibold text-[var(--av-ink)] tabular-nums">
              {analytics.deltaFish > 0 ? `+${analytics.deltaFish}` : analytics.deltaFish}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {analytics.deltaPct !== null
              ? isEn
                ? `${analytics.deltaPct > 0 ? `+${analytics.deltaPct}` : analytics.deltaPct}% (Prior: ${analytics.prevSessionCount} session(s))`
                : `%${analytics.deltaPct > 0 ? `+${analytics.deltaPct}` : analytics.deltaPct} (Önceki: ${analytics.prevSessionCount} oturum)`
              : t('Önceki aralıkta karşılaştırma verisi yok', 'No baseline data in prior interval')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">{t('Hastalık Şüphesi (Zirve / Ort.)', 'Suspected Disease (Peak / Avg)')}</p>
          <p className="text-2xl font-mono font-semibold text-rose-700 tabular-nums mt-1">
            {analytics.suspectedPeak}
            <span className="text-sm font-normal text-slate-500 ml-1.5">/ {analytics.suspectedAvg}</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{t('Şüpheli balık sayısı', 'Suspected fish count')}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">{t('Yeni Tespit Edilen Hastalık', 'Newly Detected Diseases')}</p>
          <p className="text-2xl font-mono font-semibold text-amber-700 tabular-nums mt-1">
            {analytics.diseasesList.filter((d) => d.isNew).length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {t('Toplam bulgu türü', 'Total finding types')}: {analytics.diseasesList.length}
          </p>
        </div>
      </div>

      {/* Main Chart */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-[var(--av-ink)] mb-1">
          {t('Zaman Dilimlerine Göre Balık Sayısı ve Hastalık Şüphesi', 'Fish Count & Disease Suspicions by Interval')}
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          {t(
            'Oturumlar birbirine eklenmeden her zaman dilimi için zirve ve ortalama benzersiz sayım gösterilir',
            'Peak and average unique counts per time bucket without cross-session inflation'
          )}
        </p>
        <div className="h-72">
          {analytics.chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              {t(
                'Seçili tarih ve saat aralığında analiz oturumu bulunamadı. Farklı bir aralık veya "Haftalık" görünüm seçin.',
                'No analysis sessions found in the selected date/time range. Choose a different range or switch to Weekly view.'
              )}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="peakFish"
                  name={t('Zirve Benzersiz Balık', 'Peak Unique Fish')}
                  fill={activePalette.chartPrimary}
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="avgFish"
                  name={t('Oturum Ortalaması', 'Session Average')}
                  fill={activePalette.chartAccent}
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="suspectedMax"
                  name={t('Hastalık Şüphesi', 'Suspected Disease')}
                  fill="#DC2626"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Species Breakdown, Newly Detected Diseases, Abnormal Behaviors */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-[var(--av-ink)] mb-3">
            {t('Türlere Göre Dağılım', 'Breakdown by Species')}
          </h3>
          {analytics.speciesList.length === 0 ? (
            <p className="text-xs text-slate-400">
              {t('Bu zaman aralığında tür kaydı yok.', 'No species recorded in this period.')}
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.speciesList.map((sp) => (
                <div key={sp.species} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-medium text-[var(--av-ink)]">{sp.species}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {t('Zirve', 'Peak')}: {sp.peak} · {t('Ort', 'Avg')}: {sp.avg}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-[var(--av-ink)] mb-3">
            {t('Tespit Edilen Hastalık Şüpheleri', 'Detected Disease Suspicions')}
          </h3>
          {analytics.diseasesList.length === 0 ? (
            <p className="text-xs text-slate-400">
              {t('Bu aralıkta hastalık şüphesi görülmedi.', 'No disease suspicions detected in this interval.')}
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.diseasesList.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <div>
                    <span className="font-medium text-[var(--av-ink)]">{d.name}</span>
                    {d.isNew && (
                      <span className="ml-2 text-[11px] font-semibold text-rose-700">
                        {t('YENİ', 'NEW')}
                      </span>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-rose-700">
                    {d.count} {t('balık', 'fish')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-[var(--av-ink)] mb-3">
            {t('Anormal Davranış Gözlemleri', 'Abnormal Behavior Observations')}
          </h3>
          {analytics.behaviors.length === 0 ? (
            <p className="text-xs text-slate-400">
              {t('Bu aralıkta anormal davranış notu kaydedilmedi.', 'No abnormal behavior notes recorded in this interval.')}
            </p>
          ) : (
            <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-700">
              {analytics.behaviors.map((b, idx) => (
                <li key={idx}>{b}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
