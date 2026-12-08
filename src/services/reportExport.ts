import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AnalysisSession, DiseaseAlert } from '../types';
import {
  formatDateTimeLocalized,
  formatPercent,
  translateAlertStatus,
  translateDiseaseName,
  translateRiskLevel,
  translateSourceType,
  translateSpeciesName,
  type Language,
} from './i18n';

/**
 * Converts Turkish diacritics to clean Latin equivalents for built-in jsPDF Helvetica font
 * so PDF output never renders garbled characters.
 */
function toPdfSafeText(input: string): string {
  return input
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/—/g, '-')
    .replace(/–/g, '-');
}

export function formatDateTimeTR(iso: string, lang: Language = 'tr'): string {
  return formatDateTimeLocalized(iso, lang);
}

export function exportReportToExcel(params: {
  periodLabel: string;
  sessions: AnalysisSession[];
  alerts: DiseaseAlert[];
  executiveSummary?: string;
  lang?: Language;
}) {
  const lang: Language = params.lang ?? 'tr';
  const isEn = lang === 'en';
  const wb = XLSX.utils.book_new();

  const totalUniqueFish = params.sessions.reduce((acc, s) => acc + s.totalUniqueFish, 0);
  const totalHealthy = params.sessions.reduce((acc, s) => acc + s.healthyCount, 0);
  const totalSuspected = params.sessions.reduce((acc, s) => acc + s.suspectedDiseaseCount, 0);
  const demoCount = params.sessions.filter((s) => s.isDemo).length;

  const summaryRows = isEn
    ? [
        ['Fish Disease Detection — Aquaculture Monitoring & Disease Early Warning Report'],
        ['Period', params.periodLabel],
        ['Report Generated At', formatDateTimeLocalized(new Date().toISOString(), lang)],
        ['Total Analysis Sessions', params.sessions.length],
        ['Demo Records Included', demoCount],
        ['Session-Based Unique Fish Total', totalUniqueFish],
        ['Appearing Healthy Fish', totalHealthy],
        ['Suspected Disease Fish', totalSuspected],
        ['Related Alerts Count', params.alerts.length],
        [''],
        ['Executive Summary', params.executiveSummary || 'Automated statistical summary.'],
        [
          'Scientific Disclaimer',
          'This report contains image-based AI pre-screening results and does not constitute a definitive veterinary diagnosis.',
        ],
      ]
    : [
        ['Fish Disease Detection — Su Ürünleri İzleme ve Hastalık Erken Uyarı Raporu'],
        ['Dönem', params.periodLabel],
        ['Rapor Oluşturma Tarihi', formatDateTimeLocalized(new Date().toISOString(), lang)],
        ['Toplam Analiz Oturumu', params.sessions.length],
        ['Demo Kayıt Sayısı', demoCount],
        ['Oturum Bazlı Benzersiz Balık Toplamı', totalUniqueFish],
        ['Sağlıklı Görünen Balık', totalHealthy],
        ['Hastalık Şüphesi Bulunan Balık', totalSuspected],
        ['İlgili Uyarı Sayısı', params.alerts.length],
        [''],
        ['Yönetici Özeti', params.executiveSummary || 'Otomatik istatistiksel özet.'],
        [
          'Bilimsel Uyarı',
          'Bu rapor görüntü tabanlı yapay zekâ ön tarama sonuçlarını içerir; kesin veteriner teşhisi değildir.',
        ],
      ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, isEn ? 'Summary' : 'Ozet');

  const sessionRows = params.sessions.map((s) =>
    isEn
      ? {
          SessionID: s.id,
          Title: s.title,
          Source: translateSourceType(s.sourceType, lang),
          DataType: s.isDemo ? 'DEMO' : 'Real Analysis',
          StartedAt: formatDateTimeLocalized(s.startedAt, lang),
          EndedAt: formatDateTimeLocalized(s.endedAt, lang),
          UniqueFish: s.totalUniqueFish,
          Healthy: s.healthyCount,
          SuspectedDisease: s.suspectedDiseaseCount,
          OverallRisk: translateRiskLevel(s.overallRisk, lang),
          InsufficientImage: s.insufficientQuality ? 'Yes' : 'No',
          ModelEngine: s.modelEngine,
        }
      : {
          OturumID: s.id,
          Baslik: s.title,
          Kaynak: translateSourceType(s.sourceType, lang),
          VeriTipi: s.isDemo ? 'DEMO' : 'Gerçek Analiz',
          Baslangic: formatDateTimeLocalized(s.startedAt, lang),
          Bitis: formatDateTimeLocalized(s.endedAt, lang),
          BenzersizBalik: s.totalUniqueFish,
          Saglikli: s.healthyCount,
          HastalikSuphesi: s.suspectedDiseaseCount,
          GenelRisk: s.overallRisk,
          YetersizGoruntu: s.insufficientQuality ? 'Evet' : 'Hayır',
          ModelMotoru: s.modelEngine,
        }
  );
  const wsSessions = XLSX.utils.json_to_sheet(
    sessionRows.length > 0
      ? sessionRows
      : [isEn ? { Info: 'No analysis records for the selected period.' } : { Bilgi: 'Seçili dönemde analiz kaydı yok.' }]
  );
  XLSX.utils.book_append_sheet(wb, wsSessions, isEn ? 'Analysis_Sessions' : 'Analiz_Oturumlari');

  // Species aggregation
  const speciesMap = new Map<string, { count: number; suspected: number; confSum: number; entries: number }>();
  for (const s of params.sessions) {
    for (const sp of s.speciesBreakdown) {
      const displaySpecies = translateSpeciesName(sp.species, lang);
      const prev = speciesMap.get(displaySpecies) ?? { count: 0, suspected: 0, confSum: 0, entries: 0 };
      prev.count += sp.count;
      prev.suspected += sp.suspectedCount;
      prev.confSum += sp.avgConfidence;
      prev.entries += 1;
      speciesMap.set(displaySpecies, prev);
    }
  }
  const speciesRows = Array.from(speciesMap.entries()).map(([species, v]) =>
    isEn
      ? {
          Species: species,
          TotalCount: v.count,
          SuspectedDisease: v.suspected,
          AvgConfidence: formatPercent(v.confSum / Math.max(1, v.entries), lang),
        }
      : {
          Tur: species,
          ToplamAdet: v.count,
          HastalikSuphesi: v.suspected,
          OrtalamaGuvenSkoru: formatPercent(v.confSum / Math.max(1, v.entries), lang),
        }
  );
  const wsSpecies = XLSX.utils.json_to_sheet(
    speciesRows.length > 0
      ? speciesRows
      : [isEn ? { Info: 'No species data available.' } : { Bilgi: 'Tür verisi bulunamadı.' }]
  );
  XLSX.utils.book_append_sheet(wb, wsSpecies, isEn ? 'Species_Distribution' : 'Tur_Dagilimi');

  // Disease alerts
  const alertRows = params.alerts.map((a) =>
    isEn
      ? {
          AlertID: a.id,
          SuspectedDisease: translateDiseaseName(a.diseaseName, lang),
          Species: translateSpeciesName(a.speciesName, lang),
          SuspectedCount: a.suspectedCount,
          RiskLevel: translateRiskLevel(a.riskLevel, lang),
          Confidence: formatPercent(a.confidence, lang),
          DetectedAt: formatDateTimeLocalized(a.detectedAt, lang),
          Status: translateAlertStatus(a.status, lang),
          DataType: a.isDemo ? 'DEMO' : 'Real',
        }
      : {
          UyariID: a.id,
          HastalikSuphesi: a.diseaseName,
          BalikTuru: a.speciesName,
          SupheliAdet: a.suspectedCount,
          RiskSeviyesi: a.riskLevel,
          GuvenSkoru: formatPercent(a.confidence, lang),
          TespitZamani: formatDateTimeLocalized(a.detectedAt, lang),
          Durum: a.status,
          VeriTipi: a.isDemo ? 'DEMO' : 'Gerçek',
        }
  );
  const wsAlerts = XLSX.utils.json_to_sheet(
    alertRows.length > 0
      ? alertRows
      : [isEn ? { Info: 'No alerts for the selected period.' } : { Bilgi: 'Seçili dönemde uyarı kaydı yok.' }]
  );
  XLSX.utils.book_append_sheet(wb, wsAlerts, isEn ? 'Disease_Alerts' : 'Hastalik_Uyarilari');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    isEn ? `Fish_Disease_Detection_Report_${stamp}.xlsx` : `Fish_Disease_Detection_Rapor_${stamp}.xlsx`
  );
}

export function exportReportToPdf(params: {
  periodLabel: string;
  sessions: AnalysisSession[];
  alerts: DiseaseAlert[];
  executiveSummary?: string;
  lang?: Language;
}) {
  const lang: Language = params.lang ?? 'tr';
  const isEn = lang === 'en';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  // Deep emerald header banner
  doc.setFillColor(10, 36, 34);
  doc.rect(0, 0, 595, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('Fish Disease Detection', 40, 38);
  doc.setFontSize(10);
  doc.setTextColor(153, 246, 228);
  doc.text(
    toPdfSafeText(
      isEn
        ? 'Intelligent Fish Monitoring & Disease Early Warning Report'
        : 'Akilli Balik Izleme ve Hastalik Erken Uyari Raporu'
    ),
    40,
    56
  );
  doc.setTextColor(226, 232, 240);
  doc.text(
    toPdfSafeText(
      isEn
        ? `Period: ${params.periodLabel}  |  Generated: ${formatDateTimeLocalized(new Date().toISOString(), lang)}`
        : `Donem: ${params.periodLabel}  |  Tarih: ${formatDateTimeLocalized(new Date().toISOString(), lang)}`
    ),
    40,
    72
  );

  const totalUniqueFish = params.sessions.reduce((acc, s) => acc + s.totalUniqueFish, 0);
  const totalHealthy = params.sessions.reduce((acc, s) => acc + s.healthyCount, 0);
  const totalSuspected = params.sessions.reduce((acc, s) => acc + s.suspectedDiseaseCount, 0);

  let y = 108;
  doc.setTextColor(10, 36, 34);
  doc.setFontSize(12);
  doc.text(isEn ? '1. Summary Metrics' : '1. Ozet Metrikler', 40, y);
  y += 14;

  autoTable(doc, {
    startY: y,
    head: [isEn ? ['Metric', 'Value'] : ['Metrik', 'Deger']],
    body: isEn
      ? [
          ['Total Analysis Sessions', String(params.sessions.length)],
          ['Session-Based Unique Fish', String(totalUniqueFish)],
          ['Appearing Healthy Fish', String(totalHealthy)],
          ['Suspected Disease Fish', String(totalSuspected)],
          ['Recorded Alerts', String(params.alerts.length)],
        ]
      : [
          ['Toplam Analiz Oturumu', String(params.sessions.length)],
          ['Oturum Bazli Benzersiz Balik', String(totalUniqueFish)],
          ['Saglikli Gorunen Balik', String(totalHealthy)],
          ['Hastalik Suphesi Bulunan Balik', String(totalSuspected)],
          ['Aktif/Kayitli Uyari Sayisi', String(params.alerts.length)],
        ],
    headStyles: { fillColor: [10, 36, 34], textColor: [255, 255, 255] },
    styles: { fontSize: 9 },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 110;
  y += 22;

  if (params.executiveSummary) {
    doc.setFontSize(12);
    doc.setTextColor(10, 36, 34);
    doc.text(isEn ? '2. Executive Summary' : '2. Yonetici Ozeti', 40, y);
    y += 14;
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(toPdfSafeText(params.executiveSummary), 515);
    doc.text(wrapped, 40, y);
    y += wrapped.length * 13 + 16;
  }

  doc.setFontSize(12);
  doc.setTextColor(10, 36, 34);
  doc.text(isEn ? '3. Analysis Sessions' : '3. Analiz Oturumlari', 40, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    head: [
      isEn
        ? ['Title', 'Source', 'Date', 'Fish', 'Suspected', 'Risk']
        : ['Baslik', 'Kaynak', 'Tarih', 'Balik', 'Supheli', 'Risk'],
    ],
    body: params.sessions.slice(0, 25).map((s) => [
      toPdfSafeText(s.title.slice(0, 38)),
      toPdfSafeText(translateSourceType(s.sourceType, lang)),
      formatDateTimeLocalized(s.startedAt, lang),
      String(s.totalUniqueFish),
      String(s.suspectedDiseaseCount),
      toPdfSafeText(translateRiskLevel(s.overallRisk, lang)),
    ]),
    headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255] },
    styles: { fontSize: 8.5 },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 100;
  y += 22;

  if (params.alerts.length > 0) {
    if (y > 680) {
      doc.addPage();
      y = 50;
    }
    doc.setFontSize(12);
    doc.setTextColor(10, 36, 34);
    doc.text(isEn ? '4. Suspected Disease Alerts' : '4. Hastalik Suphesi Uyarilari', 40, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      head: [
        isEn
          ? ['Disease / Symptom', 'Species', 'Count', 'Risk', 'Conf.', 'Status']
          : ['Hastalik / Belirti', 'Tur', 'Adet', 'Risk', 'Guven', 'Durum'],
      ],
      body: params.alerts.slice(0, 20).map((a) => [
        toPdfSafeText(translateDiseaseName(a.diseaseName, lang).slice(0, 34)),
        toPdfSafeText(translateSpeciesName(a.speciesName, lang)),
        String(a.suspectedCount),
        toPdfSafeText(translateRiskLevel(a.riskLevel, lang)),
        formatPercent(a.confidence, lang),
        toPdfSafeText(translateAlertStatus(a.status, lang)),
      ]),
      headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 },
      margin: { left: 40, right: 40 },
    });
  }

  // Disclaimer footer on last page
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    toPdfSafeText(
      isEn
        ? 'Scientific Notice: Fish Disease Detection outputs are visual pre-screening results and do not replace a veterinary diagnosis.'
        : 'Bilimsel Uyari: Fish Disease Detection sonuclari gorsel on taramadir; kesin veteriner teshisi yerine gecmez.'
    ),
    40,
    pageHeight - 24
  );

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(
    isEn ? `Fish_Disease_Detection_Report_${stamp}.pdf` : `Fish_Disease_Detection_Rapor_${stamp}.pdf`
  );
}
