export type ThemePaletteId = 'emerald' | 'cobalt' | 'coral' | 'navy';

export interface ThemePalette {
  id: ThemePaletteId;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  swatches: [string, string, string];
  vars: {
    bg: string;
    ink: string;
    primary: string;
    primaryHover: string;
    primaryBorder: string;
    accent: string;
    accentHover: string;
    accentBright: string;
    accentSoft: string;
    accentBorder: string;
    stage: string;
  };
  chartColors: string[];
  chartPrimary: string;
  chartAccent: string;
  bboxHealthy: string;
}

export const THEME_PALETTES: ThemePalette[] = [
  {
    id: 'emerald',
    name: 'Derin Deniz Yeşili & Zümrüt',
    nameEn: 'Deep Sea Green & Emerald',
    description: 'Biyo-araştırma ve oşinografi odaklı derin çam-yeşili ve zümrüt paleti.',
    descriptionEn: 'Bio-research and oceanography inspired deep pine-teal and emerald palette.',
    swatches: ['#0A2422', '#0F766E', '#2DD4BF'],
    vars: {
      bg: '#F4F8F7',
      ink: '#0C2220',
      primary: '#0A2422',
      primaryHover: '#123835',
      primaryBorder: '#163F3B',
      accent: '#0F766E',
      accentHover: '#115E59',
      accentBright: '#2DD4BF',
      accentSoft: '#F0FDFA',
      accentBorder: '#99F6E4',
      stage: '#071615',
    },
    chartColors: ['#0A2422', '#0F766E', '#14B8A6', '#047857', '#0E7490', '#334155'],
    chartPrimary: '#0A2422',
    chartAccent: '#0F766E',
    bboxHealthy: '#14B8A6',
  },
  {
    id: 'cobalt',
    name: 'Atlantik Kobalt & Arduvaz',
    nameEn: 'Atlantic Cobalt & Slate',
    description: 'Yüksek kontrastlı koyu arduvaz ve hassas kobalt mavi izleme paleti.',
    descriptionEn: 'High-contrast dark slate and precision cobalt blue monitoring palette.',
    swatches: ['#0F172A', '#1D4ED8', '#60A5FA'],
    vars: {
      bg: '#F5F7FB',
      ink: '#0F172A',
      primary: '#0F172A',
      primaryHover: '#1E293B',
      primaryBorder: '#1E293B',
      accent: '#1D4ED8',
      accentHover: '#1E40AF',
      accentBright: '#60A5FA',
      accentSoft: '#EFF6FF',
      accentBorder: '#BFDBFE',
      stage: '#090E1A',
    },
    chartColors: ['#0F172A', '#1D4ED8', '#2563EB', '#0284C7', '#475569', '#64748B'],
    chartPrimary: '#0F172A',
    chartAccent: '#1D4ED8',
    bboxHealthy: '#3B82F6',
  },
  {
    id: 'coral',
    name: 'Volkanik Antrasit & Mercan',
    nameEn: 'Volcanic Charcoal & Coral',
    description: 'Sıcak mercan vurgulu modern antrasit laboratuvar arayüzü.',
    descriptionEn: 'Modern charcoal laboratory interface with warm reef-coral accents.',
    swatches: ['#18181B', '#C2410C', '#FB923C'],
    vars: {
      bg: '#F8F7F5',
      ink: '#18181B',
      primary: '#18181B',
      primaryHover: '#27272A',
      primaryBorder: '#27272A',
      accent: '#C2410C',
      accentHover: '#9A3412',
      accentBright: '#FB923C',
      accentSoft: '#FFF7ED',
      accentBorder: '#FED7AA',
      stage: '#111113',
    },
    chartColors: ['#18181B', '#C2410C', '#EA580C', '#0F766E', '#52525B', '#71717A'],
    chartPrimary: '#18181B',
    chartAccent: '#C2410C',
    bboxHealthy: '#EA580C',
  },
  {
    id: 'navy',
    name: 'Klasik Lacivert & Turkuaz',
    nameEn: 'Classic Navy & Cyan',
    description: 'Geleneksel denizcilik laciverti ve turkuaz vurgu paleti.',
    descriptionEn: 'Traditional maritime navy and cyan accent palette.',
    swatches: ['#0B1E3B', '#0891B2', '#22D3EE'],
    vars: {
      bg: '#F5F8FC',
      ink: '#0B1E3B',
      primary: '#0B1E3B',
      primaryHover: '#132F5B',
      primaryBorder: '#16325C',
      accent: '#0891B2',
      accentHover: '#0E7490',
      accentBright: '#22D3EE',
      accentSoft: '#F0F9FF',
      accentBorder: '#A5F3FC',
      stage: '#081224',
    },
    chartColors: ['#0B1E3B', '#0891B2', '#0E7490', '#1D4ED8', '#0F766E', '#334155'],
    chartPrimary: '#0B1E3B',
    chartAccent: '#0891B2',
    bboxHealthy: '#06B6D4',
  },
];

const STORAGE_KEY = 'aquavision_theme_palette';

export function getSavedPaletteId(): ThemePaletteId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) as ThemePaletteId | null;
    if (raw && THEME_PALETTES.some((p) => p.id === raw)) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'emerald';
}

export function getPaletteById(id: ThemePaletteId): ThemePalette {
  return THEME_PALETTES.find((p) => p.id === id) ?? THEME_PALETTES[0];
}

export function applyThemePalette(id: ThemePaletteId): ThemePalette {
  const palette = getPaletteById(id);
  const root = document.documentElement;
  root.style.setProperty('--av-bg', palette.vars.bg);
  root.style.setProperty('--av-ink', palette.vars.ink);
  root.style.setProperty('--av-primary', palette.vars.primary);
  root.style.setProperty('--av-primary-hover', palette.vars.primaryHover);
  root.style.setProperty('--av-primary-border', palette.vars.primaryBorder);
  root.style.setProperty('--av-accent', palette.vars.accent);
  root.style.setProperty('--av-accent-hover', palette.vars.accentHover);
  root.style.setProperty('--av-accent-bright', palette.vars.accentBright);
  root.style.setProperty('--av-accent-soft', palette.vars.accentSoft);
  root.style.setProperty('--av-accent-border', palette.vars.accentBorder);
  root.style.setProperty('--av-stage', palette.vars.stage);
  root.style.setProperty('--av-bbox-healthy', palette.bboxHealthy);

  try {
    window.localStorage.setItem(STORAGE_KEY, palette.id);
  } catch {
    // ignore storage errors
  }
  return palette;
}
