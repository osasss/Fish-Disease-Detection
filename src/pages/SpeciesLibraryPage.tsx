import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { makeSafeId } from '../services/firestoreService';
import { useLanguage } from '../services/i18n';
import type { FishSpeciesInfo, HabitatType } from '../types';

interface SpeciesLibraryPageProps {
  allSpecies: FishSpeciesInfo[];
  onAddSpecies: (species: FishSpeciesInfo) => Promise<void>;
  onDeleteCustomSpecies: (speciesId: string) => Promise<void>;
}

export const SpeciesLibraryPage: React.FC<SpeciesLibraryPageProps> = ({
  allSpecies,
  onAddSpecies,
  onDeleteCustomSpecies,
}) => {
  const { isEn, t, tHabitat } = useLanguage();

  const [searchQuery, setSearchQuery] = useState('');
  const [habitatFilter, setHabitatFilter] = useState<'Tümü' | HabitatType>('Tümü');
  const [showAddForm, setShowAddForm] = useState(false);

  const [name, setName] = useState('');
  const [scientificName, setScientificName] = useState('');
  const [habitat, setHabitat] = useState<HabitatType>('Tatlı Su');
  const [optimalTemp, setOptimalTemp] = useState('16–24 °C');
  const [optimalPh, setOptimalPh] = useState('6.8–7.8');
  const [visualFeatures, setVisualFeatures] = useState('');
  const [commonDiseasesInput, setCommonDiseasesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSpecies.filter((sp) => {
      const matchesHabitat = habitatFilter === 'Tümü' || sp.habitat === habitatFilter;
      const matchesQuery =
        !q ||
        sp.name.toLowerCase().includes(q) ||
        sp.scientificName.toLowerCase().includes(q) ||
        sp.visualFeatures.toLowerCase().includes(q);
      return matchesHabitat && matchesQuery;
    });
  }, [allSpecies, searchQuery, habitatFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || !scientificName.trim() || !visualFeatures.trim()) {
      setFormError(
        t(
          'Tür adı, bilimsel adı ve görsel tanıma özellikleri zorunludur.',
          'Species name, scientific name, and visual features are required.'
        )
      );
      return;
    }

    setSaving(true);
    try {
      const commonDiseases = commonDiseasesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await onAddSpecies({
        id: makeSafeId('sp'),
        name: name.trim(),
        scientificName: scientificName.trim(),
        habitat,
        optimalTemp: optimalTemp.trim() || t('Belirtilmedi', 'Not specified'),
        optimalPh: optimalPh.trim() || t('Belirtilmedi', 'Not specified'),
        visualFeatures: visualFeatures.trim(),
        commonDiseases:
          commonDiseases.length > 0
            ? commonDiseases
            : [t('Genel Dış Parazit İzleme', 'General Ectoparasite Monitoring')],
        isCustom: true,
      });

      setName('');
      setScientificName('');
      setVisualFeatures('');
      setCommonDiseasesInput('');
      setShowAddForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t('Yeni tür kaydedilemedi.', 'Failed to save new species.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--av-ink)]">
            {t('Balık Türleri Kütüphanesi', 'Fish Species Library')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {isEn
              ? `${allSpecies.length} species registered. Custom species you add are automatically included in the AI recognition list.`
              : `Toplam ${allSpecies.length} tür kayıtlıdır. Yeni eklediğiniz özel türler analiz sırasında yapay zekâ tanıma listesine otomatik dahil edilir.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[var(--av-accent)] rounded-md hover:bg-[var(--av-accent-hover)] transition-colors cursor-pointer shrink-0"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAddForm ? t('Formu Kapat', 'Close Form') : t('Yeni Tür Ekle', 'Add New Species')}
        </button>
      </div>

      {/* Add Species Form */}
      {showAddForm && (
        <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--av-ink)]">
            {t('Yeni Balık Türü Tanımla', 'Define New Fish Species')}
          </h3>
          {formError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t('Tür Adı *', 'Species Name *')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('Örn. Yayın Balığı', 'e.g. Wels Catfish')}
                maxLength={100}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t('Bilimsel Adı *', 'Scientific Name *')}
              </label>
              <input
                type="text"
                value={scientificName}
                onChange={(e) => setScientificName(e.target.value)}
                placeholder={t('Örn. Silurus glanis', 'e.g. Silurus glanis')}
                maxLength={140}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t('Yaşam Ortamı', 'Habitat')}
              </label>
              <select
                value={habitat}
                onChange={(e) => setHabitat(e.target.value as HabitatType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="Tatlı Su">{tHabitat('Tatlı Su')}</option>
                <option value="Tuzlu Su">{tHabitat('Tuzlu Su')}</option>
                <option value="Acı Su">{tHabitat('Acı Su')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t('Optimal Sıcaklık', 'Optimal Temperature')}
              </label>
              <input
                type="text"
                value={optimalTemp}
                onChange={(e) => setOptimalTemp(e.target.value)}
                maxLength={40}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t('Optimal pH', 'Optimal pH')}
              </label>
              <input
                type="text"
                value={optimalPh}
                onChange={(e) => setOptimalPh(e.target.value)}
                maxLength={40}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t('Sık Görülen Hastalıklar (virgülle ayırın)', 'Common Diseases (comma-separated)')}
              </label>
              <input
                type="text"
                value={commonDiseasesInput}
                onChange={(e) => setCommonDiseasesInput(e.target.value)}
                placeholder={t('Beyaz Benek, Saprolegnia', 'White Spot, Saprolegnia')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t('Ayırt Edici Görsel Özellikler *', 'Distinctive Visual Features *')}
            </label>
            <textarea
              rows={2}
              value={visualFeatures}
              onChange={(e) => setVisualFeatures(e.target.value)}
              maxLength={400}
              placeholder={t(
                'Gövde şekli, renk, yüzgeç yapısı ve görsel tanıma ipuçları...',
                'Body shape, coloration, fin structure, and visual identification cues...'
              )}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[var(--av-primary)] rounded-md hover:bg-[var(--av-primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {saving ? t('Kaydediliyor...', 'Saving...') : t('Türü Kütüphaneye Ekle', 'Add Species to Library')}
            </button>
          </div>
        </form>
      )}

      {/* Search & Habitat Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Tür adı, bilimsel ad veya özellik ara...', 'Search species, scientific name, or traits...')}
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start sm:self-auto">
          {(['Tümü', 'Tatlı Su', 'Tuzlu Su', 'Acı Su'] as const).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHabitatFilter(h)}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                habitatFilter === h
                  ? 'bg-white text-[var(--av-ink)] shadow-xs'
                  : 'text-slate-600 hover:text-[var(--av-ink)]'
              }`}
            >
              {h === 'Tümü' ? t('Tümü', 'All') : tHabitat(h)}
            </button>
          ))}
        </div>
      </div>

      {/* Species Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((sp) => (
          <div key={sp.id} className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--av-ink)]">{sp.name}</h3>
                  <p className="text-xs text-slate-500 italic">{sp.scientificName}</p>
                </div>
                {sp.isCustom && (
                  <button
                    type="button"
                    onClick={() => void onDeleteCustomSpecies(sp.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title={t('Özel türü sil', 'Delete custom species')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                {tHabitat(sp.habitat)} · {sp.optimalTemp} · pH {sp.optimalPh}
                {sp.isCustom ? ` · ${t('Özel Tür', 'Custom')}` : ''}
              </div>

              <p className="mt-3 text-xs text-slate-700 leading-relaxed">{sp.visualFeatures}</p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-500 mb-1">
                {t('İzlenen Öncelikli Riskler', 'Monitored Priority Risks')}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {sp.commonDiseases.join(' · ')}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
