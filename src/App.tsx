import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Activity,
  Bell,
  Camera,
  Clock,
  FileBarChart2,
  FileImage,
  Film,
  Fish,
  Globe,
  History,
  LogIn,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { SessionDetailModal } from './components/SessionDetailModal';
import { buildLabeledDemoDataset, getDefaultFishSpecies } from './data/catalog';
import { AlertCenterPage } from './pages/AlertCenterPage';
import { AnalysisHistoryPage } from './pages/AnalysisHistoryPage';
import { DiseaseAnalysisPage } from './pages/DiseaseAnalysisPage';
import { LiveCameraPage } from './pages/LiveCameraPage';
import { PhotoAnalysisPage } from './pages/PhotoAnalysisPage';
import { ReportingPage } from './pages/ReportingPage';
import { SettingsPage } from './pages/SettingsPage';
import { SpeciesLibraryPage } from './pages/SpeciesLibraryPage';
import { TimeMonitoringPage } from './pages/TimeMonitoringPage';
import { VideoAnalysisPage } from './pages/VideoAnalysisPage';
import { auth, googleProvider, isFirebaseConfigured } from './services/firebase';
import {
  deleteAlert,
  deleteAnalysisSession,
  deleteCustomSpecies,
  ensureUserProfile,
  loadCustomSpecies,
  loadSystemSettings,
  loadUserAlerts,
  loadUserAnalyses,
  saveAnalysisSession,
  saveCustomSpecies,
  saveDiseaseAlert,
  saveSystemSettings,
  updateAlertStatus,
} from './services/firestoreService';
import { useLanguage, type Language } from './services/i18n';
import {
  applyThemePalette,
  getPaletteById,
  getSavedPaletteId,
  THEME_PALETTES,
  type ThemePaletteId,
} from './services/theme';
import type {
  AlertStatus,
  AnalysisSession,
  DiseaseAlert,
  FishSpeciesInfo,
  PageId,
  SystemSettings,
} from './types';
import { DEFAULT_SETTINGS } from './types';

type NavGroupId = 'input' | 'records';

interface NavItem {
  id: PageId;
  labelTr: string;
  labelEn: string;
  group: NavGroupId;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'photo', labelTr: 'Fotoğraf Analizi', labelEn: 'Photo Analysis', group: 'input', icon: FileImage },
  { id: 'video', labelTr: 'Video Analizi', labelEn: 'Video Analysis', group: 'input', icon: Film },
  { id: 'camera', labelTr: 'Canlı Kamera', labelEn: 'Live Camera', group: 'input', icon: Camera },
  { id: 'species', labelTr: 'Balık Türleri', labelEn: 'Fish Species', group: 'records', icon: Fish },
  { id: 'diseases', labelTr: 'Hastalık Analizi', labelEn: 'Disease Analysis', group: 'records', icon: ShieldAlert },
  { id: 'timeline', labelTr: 'Zaman Bazlı İzleme', labelEn: 'Time Monitoring', group: 'records', icon: Clock },
  { id: 'alerts', labelTr: 'Bildirim Merkezi', labelEn: 'Alert Center', group: 'records', icon: Bell },
  { id: 'history', labelTr: 'Analiz Geçmişi', labelEn: 'Analysis History', group: 'records', icon: History },
  { id: 'reports', labelTr: 'Raporlama', labelEn: 'Reports', group: 'records', icon: FileBarChart2 },
  { id: 'settings', labelTr: 'Ayarlar', labelEn: 'Settings', group: 'records', icon: Settings },
];

export default function App() {
  const { lang, isEn, setLang, t, tDisease } = useLanguage();

  const [activePage, setActivePage] = useState<PageId>('photo');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<AnalysisSession[]>(() => {
    if (isFirebaseConfigured) return [];
    try {
      const raw = window.localStorage.getItem('aquavision_local_sessions');
      return raw ? (JSON.parse(raw) as AnalysisSession[]) : [];
    } catch {
      return [];
    }
  });
  const [alerts, setAlerts] = useState<DiseaseAlert[]>(() => {
    if (isFirebaseConfigured) return [];
    try {
      const raw = window.localStorage.getItem('aquavision_local_alerts');
      return raw ? (JSON.parse(raw) as DiseaseAlert[]) : [];
    } catch {
      return [];
    }
  });
  const [customSpecies, setCustomSpecies] = useState<FishSpeciesInfo[]>(() => {
    if (isFirebaseConfigured) return [];
    try {
      const raw = window.localStorage.getItem('aquavision_local_species');
      return raw ? (JSON.parse(raw) as FishSpeciesInfo[]) : [];
    } catch {
      return [];
    }
  });
  const [settings, setSettings] = useState<SystemSettings>(() => {
    if (isFirebaseConfigured) return DEFAULT_SETTINGS;
    try {
      const raw = window.localStorage.getItem('aquavision_local_settings');
      return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<SystemSettings>) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [selectedSession, setSelectedSession] = useState<AnalysisSession | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [paletteId, setPaletteId] = useState<ThemePaletteId>(() => getSavedPaletteId());
  const activePalette = useMemo(() => getPaletteById(paletteId), [paletteId]);

  useEffect(() => {
    applyThemePalette(paletteId);
  }, [paletteId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 4500);
  };

  const handleChangePalette = (nextId: ThemePaletteId) => {
    setPaletteId(nextId);
    const pal = applyThemePalette(nextId);
    const palName = isEn ? pal.nameEn : pal.name;
    showToast(
      isEn
        ? `Color palette updated to "${palName}".`
        : `Renk paleti "${palName}" olarak güncellendi.`
    );
  };

  const handleChangeLanguage = (nextLang: Language) => {
    if (nextLang === lang) return;
    setLang(nextLang);
    showToast(
      nextLang === 'en'
        ? 'Language switched to English.'
        : 'Uygulama dili Türkçe olarak değiştirildi.'
    );
  };

  useEffect(() => {
    if (!isFirebaseConfigured) {
      try {
        window.localStorage.setItem('aquavision_local_sessions', JSON.stringify(sessions.slice(0, 60)));
        window.localStorage.setItem('aquavision_local_alerts', JSON.stringify(alerts.slice(0, 100)));
        window.localStorage.setItem('aquavision_local_species', JSON.stringify(customSpecies));
        window.localStorage.setItem('aquavision_local_settings', JSON.stringify(settings));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [sessions, alerts, customSpecies, settings]);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setIsLoadingData(true);
        try {
          await ensureUserProfile(nextUser.uid, nextUser.displayName || 'Fish Disease Detection Operator');
          const [loadedSessions, loadedAlerts, loadedSpecies, loadedSettings] = await Promise.all([
            loadUserAnalyses(nextUser.uid),
            loadUserAlerts(nextUser.uid),
            loadCustomSpecies(nextUser.uid),
            loadSystemSettings(nextUser.uid),
          ]);
          setSessions(loadedSessions);
          setAlerts(loadedAlerts);
          setCustomSpecies(loadedSpecies);
          setSettings(loadedSettings);
        } catch (err) {
          console.error('Data load error:', err);
          setAuthError(
            t(
              'Veritabanı bağlantısı sırasında bir sorun oluştu.',
              'An issue occurred while connecting to the database.'
            )
          );
        } finally {
          setIsLoadingData(false);
        }
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allSpecies = useMemo(
    () => [...getDefaultFishSpecies(lang), ...customSpecies],
    [lang, customSpecies]
  );

  const knownSpeciesNames = useMemo(
    () => allSpecies.map((s) => s.name),
    [allSpecies]
  );

  const openAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'Yeni').length,
    [alerts]
  );

  const ownerId = user?.uid ?? 'guest_local';

  const handleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast(
        t(
          'Google hesabı ile giriş yapıldı. Analizleriniz Firebase Firestore üzerinde güvenle saklanır.',
          'Signed in with Google. Your analyses are securely synced with Firebase Firestore.'
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('Giriş yapılamadı.', 'Sign-in failed.');
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
    setSessions([]);
    setAlerts([]);
    setCustomSpecies([]);
    setSettings(DEFAULT_SETTINGS);
    showToast(t('Oturum kapatıldı.', 'Signed out.'));
  };

  const handleSessionCreated = async (session: AnalysisSession, newAlerts: DiseaseAlert[]) => {
    if (user) {
      await saveAnalysisSession(session);
      for (const a of newAlerts) {
        await saveDiseaseAlert(a);
      }
    }
    setSessions((prev) => [session, ...prev]);
    if (newAlerts.length > 0) {
      setAlerts((prev) => [...newAlerts, ...prev]);
      showToast(
        isEn
          ? `${newAlerts.length} new suspected disease alert(s) created (${tDisease(newAlerts[0].diseaseName)}).`
          : `${newAlerts.length} yeni hastalık şüphesi uyarısı oluşturuldu (${newAlerts[0].diseaseName}).`
      );
    } else {
      showToast(t('Analiz oturumu kaydedildi.', 'Analysis session saved.'));
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (user) {
      await deleteAnalysisSession(sessionId);
    }
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    showToast(t('Analiz oturumu silindi.', 'Analysis session deleted.'));
  };

  const handleUpdateAlertStatus = async (alertId: string, nextStatus: AlertStatus) => {
    if (user) {
      await updateAlertStatus(alertId, nextStatus);
    }
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status: nextStatus } : a)));
  };

  const handleDeleteAlert = async (alertId: string) => {
    if (user) {
      await deleteAlert(alertId);
    }
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
  };

  const handleAddSpecies = async (species: FishSpeciesInfo) => {
    if (user) {
      await saveCustomSpecies(user.uid, species);
    }
    setCustomSpecies((prev) => [species, ...prev]);
    showToast(
      isEn
        ? `${species.name} added to the species library.`
        : `${species.name} balık türü kütüphaneye eklendi.`
    );
  };

  const handleDeleteCustomSpecies = async (speciesId: string) => {
    if (user) {
      await deleteCustomSpecies(speciesId);
    }
    setCustomSpecies((prev) => prev.filter((s) => s.id !== speciesId));
  };

  const handleSaveSettings = async (next: SystemSettings) => {
    if (user) {
      await saveSystemSettings(user.uid, next);
    }
    setSettings(next);
  };

  const handleLoadDemoData = async () => {
    const demo = buildLabeledDemoDataset(ownerId, lang);
    if (user) {
      for (const s of demo.sessions) {
        await saveAnalysisSession(s);
      }
      for (const a of demo.alerts) {
        await saveDiseaseAlert(a);
      }
    }
    setSessions((prev) => [...demo.sessions, ...prev]);
    setAlerts((prev) => [...demo.alerts, ...prev]);
    showToast(
      t(
        'Etiketli DEMO test verileri yüklendi (4 oturum, 3 uyarı).',
        'Labeled DEMO test data loaded (4 sessions, 3 alerts).'
      )
    );
  };

  const handleClearDemoData = async () => {
    const demoSessions = sessions.filter((s) => s.isDemo);
    const demoAlerts = alerts.filter((a) => a.isDemo);
    if (user) {
      for (const a of demoAlerts) {
        await deleteAlert(a.id);
      }
      for (const s of demoSessions) {
        await deleteAnalysisSession(s.id);
      }
    }
    setSessions((prev) => prev.filter((s) => !s.isDemo));
    setAlerts((prev) => prev.filter((a) => !a.isDemo));
    showToast(t('Tüm demo test kayıtları temizlendi.', 'All demo test records cleared.'));
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];
  const groupLabels: Record<NavGroupId, string> = {
    input: t('Analiz Girişi', 'Analysis Input'),
    records: t('Kayıt & Yönetim', 'Records & Management'),
  };

  const renderNavGroups = (closeDrawer?: () => void) => {
    const groups: NavGroupId[] = ['input', 'records'];
    return (
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label={t('Ana menü', 'Main menu')}>
        {groups.map((grp) => (
          <div key={grp}>
            <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">{groupLabels[grp]}</p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === grp).map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                const label = isEn ? item.labelEn : item.labelTr;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActivePage(item.id);
                      closeDrawer?.();
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--av-accent)] text-white font-medium'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    {item.id === 'alerts' && openAlertsCount > 0 && (
                      <span className="text-xs font-mono tabular-nums font-semibold text-rose-200">
                        {openAlertsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    );
  };

  const renderSidebarFooter = () => (
    <div className="p-4 border-t border-white/10 text-xs text-slate-300 space-y-3">
      {/* Quick Language Switcher */}
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
          <Globe className="w-3.5 h-3.5" />
          {t('Dil', 'Language')}
        </span>
        <div
          className="inline-flex items-center p-0.5 bg-white/10 rounded-md"
          role="group"
          aria-label={t('Dil seçimi', 'Language selector')}
        >
          <button
            type="button"
            onClick={() => handleChangeLanguage('tr')}
            className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              lang === 'tr' ? 'bg-[var(--av-accent)] text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            TR
          </button>
          <button
            type="button"
            onClick={() => handleChangeLanguage('en')}
            className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              lang === 'en' ? 'bg-[var(--av-accent)] text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            EN
          </button>
        </div>
      </div>

      {/* Quick Palette Switcher */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-slate-400">{t('Renk Paleti', 'Color Palette')}</span>
        <div className="flex items-center gap-1.5" role="group" aria-label={t('Renk paleti seçimi', 'Color palette selector')}>
          {THEME_PALETTES.map((p) => {
            const pName = isEn ? p.nameEn : p.name;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleChangePalette(p.id)}
                title={pName}
                aria-label={pName}
                style={{ backgroundColor: p.swatches[1] }}
                className={`w-4 h-4 rounded-sm cursor-pointer transition-transform ${
                  p.id === paletteId
                    ? 'ring-2 ring-white ring-offset-1 ring-offset-[var(--av-primary)] scale-110'
                    : 'opacity-75 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>
      </div>

      {!isFirebaseConfigured ? (
        <p className="text-[11px] text-slate-300 leading-relaxed">
          {t(
            'Yerel mod etkin (veriler tarayıcıda saklanır). Bulut senkronizasyonu için .env dosyasına Firebase ekleyin.',
            'Local mode active (saved in browser). Add Firebase credentials in .env for cloud sync.'
          )}
        </p>
      ) : !authReady ? (
        <p className="text-slate-400">{t('Oturum kontrol ediliyor...', 'Checking session...')}</p>
      ) : user ? (
        <div className="space-y-2">
          <div className="truncate">
            <p className="font-medium text-white truncate">
              {user.displayName || t('Operatör', 'Operator')}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t('Çıkış Yap', 'Sign Out')}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {t(
              'Bulut veritabanı (Firestore) senkronizasyonu için giriş yapın.',
              'Sign in to sync records with Firebase Firestore.'
            )}
          </p>
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--av-primary)] bg-white hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            {t('Google ile Giriş Yap', 'Sign In with Google')}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--av-bg)] text-[var(--av-ink)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[var(--av-primary)] text-white border-r border-[var(--av-primary-border)]">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-white/10 shrink-0">
          <Activity className="w-5 h-5 text-[var(--av-accent-bright)] shrink-0" />
          <span className="text-[15px] font-bold tracking-tight whitespace-nowrap">Fish Disease Detection</span>
        </div>

        {renderNavGroups()}
        {renderSidebarFooter()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[var(--av-primary)]/60"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-[var(--av-primary)] text-white flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-white/10">
              <span className="font-bold text-base">Fish Disease Detection</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
                aria-label={t('Menüyü kapat', 'Close menu')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavGroups(() => setMobileMenuOpen(false))}
            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-[var(--av-ink)]"
              aria-label={t('Menüyü aç', 'Open menu')}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Fish Disease Detection</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-[var(--av-ink)] truncate">
                {isEn ? activeNav.labelEn : activeNav.labelTr}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isFirebaseConfigured && !user && authReady && (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--av-ink)] bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                {t('Bulut Kaydı İçin Giriş Yap', 'Sign In for Cloud Sync')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActivePage('photo')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[var(--av-primary)] rounded-md hover:bg-[var(--av-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('Yeni Analiz', 'New Analysis')}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto space-y-4">
          {authError && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800 flex items-center justify-between">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-rose-600 hover:underline cursor-pointer"
              >
                {t('Kapat', 'Dismiss')}
              </button>
            </div>
          )}

          {toastMsg && (
            <div className="bg-[var(--av-primary)] text-white rounded-lg px-4 py-3 text-xs flex items-center justify-between gap-4">
              <span>{toastMsg}</span>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-[var(--av-accent-bright)] hover:underline cursor-pointer shrink-0"
              >
                {t('Tamam', 'OK')}
              </button>
            </div>
          )}

          {isLoadingData ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-500">
              {t('Firebase Firestore kayıtları yükleniyor...', 'Loading Firebase Firestore records...')}
            </div>
          ) : (
            <>
              {activePage === 'photo' && (
                <PhotoAnalysisPage
                  ownerId={ownerId}
                  knownSpeciesNames={knownSpeciesNames}
                  settings={settings}
                  onSessionCreated={handleSessionCreated}
                />
              )}
              {activePage === 'video' && (
                <VideoAnalysisPage
                  ownerId={ownerId}
                  knownSpeciesNames={knownSpeciesNames}
                  settings={settings}
                  activePalette={activePalette}
                  onSessionCreated={handleSessionCreated}
                />
              )}
              {activePage === 'camera' && (
                <LiveCameraPage
                  ownerId={ownerId}
                  knownSpeciesNames={knownSpeciesNames}
                  settings={settings}
                  onSessionCreated={handleSessionCreated}
                />
              )}
              {activePage === 'species' && (
                <SpeciesLibraryPage
                  allSpecies={allSpecies}
                  onAddSpecies={handleAddSpecies}
                  onDeleteCustomSpecies={handleDeleteCustomSpecies}
                />
              )}
              {activePage === 'diseases' && <DiseaseAnalysisPage sessions={sessions} />}
              {activePage === 'timeline' && (
                <TimeMonitoringPage sessions={sessions} activePalette={activePalette} />
              )}
              {activePage === 'alerts' && (
                <AlertCenterPage
                  alerts={alerts}
                  onUpdateStatus={handleUpdateAlertStatus}
                  onDeleteAlert={handleDeleteAlert}
                />
              )}
              {activePage === 'history' && (
                <AnalysisHistoryPage
                  sessions={sessions}
                  onSelectSession={setSelectedSession}
                  onDeleteSession={handleDeleteSession}
                />
              )}
              {activePage === 'reports' && (
                <ReportingPage sessions={sessions} alerts={alerts} />
              )}
              {activePage === 'settings' && (
                <SettingsPage
                  settings={settings}
                  paletteId={paletteId}
                  onChangePalette={handleChangePalette}
                  onChangeLanguage={handleChangeLanguage}
                  onSaveSettings={handleSaveSettings}
                  onLoadDemoData={handleLoadDemoData}
                  onClearDemoData={handleClearDemoData}
                  demoCount={sessions.filter((s) => s.isDemo).length}
                  isSignedIn={Boolean(user)}
                />
              )}
            </>
          )}
        </main>
      </div>

      <SessionDetailModal session={selectedSession} onClose={() => setSelectedSession(null)} />
    </div>
  );
}
