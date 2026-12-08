import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AlertStatus,
  DiseaseReferenceInfo,
  FishDetection,
  HabitatType,
  RiskLevel,
  SessionRiskLevel,
  SourceType,
} from '../types';

export type Language = 'tr' | 'en';

const STORAGE_KEY = 'aquavision_language';

export function getSavedLanguage(): Language {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'en' || raw === 'tr') return raw;
  } catch {
    // ignore storage errors
  }
  return 'tr';
}

export function saveLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

const SPECIES_EN_MAP: Record<string, string> = {
  Sazan: 'Common Carp',
  Alabalık: 'Rainbow Trout',
  Levrek: 'European Sea Bass',
  Çipura: 'Gilthead Seabream',
  Somon: 'Atlantic Salmon',
  Tilapia: 'Nile Tilapia',
  'Japon Balığı': 'Goldfish',
  'Japon balığı': 'Goldfish',
  Koi: 'Koi Carp',
  Beta: 'Betta',
  Guppy: 'Guppy',
  Hamsi: 'European Anchovy',
  Sardalya: 'European Sardine',
  'Tanımlanamayan Balık': 'Unidentified Fish',
  Yok: 'None',
  'Tespit yok': 'No detection',
};

const DISEASE_EN_MAP: Record<string, string> = {
  'Ichthyophthirius (Beyaz Benek)': 'Ichthyophthirius (White Spot / Ich)',
  'Saprolegnia (Mantar Enfeksiyonu)': 'Saprolegnia (Fungal Infection)',
  Columnaris: 'Columnaris',
  'Fin Rot (Yüzgeç Erimesi)': 'Fin Rot',
  'Dropsy (Karın Şişliği)': 'Dropsy (Abdominal Swelling)',
  'Argulus (Balık Biti)': 'Argulus (Fish Louse)',
  Trichodina: 'Trichodina',
  'Solungaç Hastalıkları': 'Gill Diseases',
  'Deri Lezyonları': 'Skin Lesions',
  'Paraziter Enfeksiyonlar': 'Parasitic Infections',
  'Görsel Hastalık Şüphesi': 'Suspected Visual Disease',
  'Görsel Anomali Şüphesi': 'Suspected Visual Anomaly',
  Yok: 'None',
};

export function translateRiskLevel(risk: SessionRiskLevel | RiskLevel, lang: Language): string {
  if (lang === 'tr') return risk;
  switch (risk) {
    case 'Düşük':
      return 'Low';
    case 'Orta':
      return 'Medium';
    case 'Yüksek':
      return 'High';
    case 'Kritik':
      return 'Critical';
    case 'Belirsiz':
      return 'Uncertain';
    default:
      return risk;
  }
}

export function translateAlertStatus(status: AlertStatus, lang: Language): string {
  if (lang === 'tr') return status;
  switch (status) {
    case 'Yeni':
      return 'New';
    case 'İnceleniyor':
      return 'Reviewing';
    case 'Kapatıldı':
      return 'Closed';
    default:
      return status;
  }
}

export function translateHabitat(habitat: HabitatType, lang: Language): string {
  if (lang === 'tr') return habitat;
  switch (habitat) {
    case 'Tatlı Su':
      return 'Freshwater';
    case 'Tuzlu Su':
      return 'Saltwater';
    case 'Acı Su':
      return 'Brackish';
    default:
      return habitat;
  }
}

export function translateHealthStatus(
  status: FishDetection['healthStatus'],
  lang: Language
): string {
  if (lang === 'tr') return status;
  switch (status) {
    case 'Sağlıklı Görünüyor':
      return 'Appears Healthy';
    case 'Hastalık Şüphesi':
      return 'Suspected Disease';
    case 'Belirsiz':
      return 'Uncertain';
    default:
      return status;
  }
}

export function translateSourceType(source: SourceType, lang: Language): string {
  if (lang === 'tr') {
    return source === 'photo' ? 'Fotoğraf' : source === 'video' ? 'Video' : 'Canlı Kamera';
  }
  return source === 'photo' ? 'Photo' : source === 'video' ? 'Video' : 'Live Camera';
}

export function translateDiseaseCategory(
  category: DiseaseReferenceInfo['category'],
  lang: Language
): string {
  if (lang === 'tr') return category;
  switch (category) {
    case 'Paraziter':
      return 'Parasitic';
    case 'Mantar':
      return 'Fungal';
    case 'Bakteriyel':
      return 'Bacterial';
    case 'Fizyolojik / Sistemik':
      return 'Physiological / Systemic';
    case 'Çevresel / Klinik':
      return 'Environmental / Clinical';
    default:
      return category;
  }
}

export function translateSpeciesName(name: string, lang: Language): string {
  if (lang === 'tr') return name;
  return SPECIES_EN_MAP[name] ?? name;
}

export function translateDiseaseName(name: string, lang: Language): string {
  if (lang === 'tr') return name;
  return DISEASE_EN_MAP[name] ?? name;
}

export function formatDateTimeLocalized(iso: string, lang: Language): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPercent(value: number, lang: Language): string {
  const rounded = Math.round(value);
  return lang === 'tr' ? `%${rounded}` : `${rounded}%`;
}

interface LanguageContextValue {
  lang: Language;
  isEn: boolean;
  setLang: (next: Language) => void;
  t: (trText: string, enText: string) => string;
  tRisk: (risk: SessionRiskLevel | RiskLevel) => string;
  tAlertStatus: (status: AlertStatus) => string;
  tHabitat: (habitat: HabitatType) => string;
  tHealth: (status: FishDetection['healthStatus']) => string;
  tSource: (source: SourceType) => string;
  tCategory: (category: DiseaseReferenceInfo['category']) => string;
  tSpecies: (name: string) => string;
  tDisease: (name: string) => string;
  fmtDateTime: (iso: string) => string;
  fmtPct: (val: number) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => getSavedLanguage());

  useEffect(() => {
    saveLanguage(lang);
  }, [lang]);

  const setLang = (next: Language) => {
    setLangState(next);
    saveLanguage(next);
  };

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isEn: lang === 'en',
      setLang,
      t: (trText, enText) => (lang === 'en' ? enText : trText),
      tRisk: (risk) => translateRiskLevel(risk, lang),
      tAlertStatus: (status) => translateAlertStatus(status, lang),
      tHabitat: (habitat) => translateHabitat(habitat, lang),
      tHealth: (status) => translateHealthStatus(status, lang),
      tSource: (source) => translateSourceType(source, lang),
      tCategory: (category) => translateDiseaseCategory(category, lang),
      tSpecies: (name) => translateSpeciesName(name, lang),
      tDisease: (name) => translateDiseaseName(name, lang),
      fmtDateTime: (iso) => formatDateTimeLocalized(iso, lang),
      fmtPct: (val) => formatPercent(val, lang),
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
