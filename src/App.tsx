import React, { useEffect, useState } from 'react';
import { CircuitLabView } from './components/CircuitLabView';
import { DashboardView } from './components/DashboardView';
import { HistoryAndVerificationView } from './components/HistoryAndVerificationView';
import { AppTab, Navbar } from './components/Navbar';
import { PassiveComponentsView } from './components/PassiveComponentsView';
import { ThreePhasePowerView } from './components/ThreePhasePowerView';
import { VoltageDropView } from './components/VoltageDropView';
import { SYSTEM_PRESETS, SystemPreset } from './core/electricalCalculations';
import {
  appendHistoryRecord,
  clearAllHistory,
  deleteHistoryRecord,
  HistoryRecord,
  loadActivePresetId,
  loadHistory,
  loadThemePreference,
  ModuleCategory,
  saveActivePresetId,
  saveThemePreference,
} from './core/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [historySubTab, setHistorySubTab] = useState<'history' | 'verification'>('history');

  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activePresetId, setActivePresetId] = useState<string>(() => loadActivePresetId());
  const [history, setHistory] = useState<HistoryRecord[]>(() => loadHistory());

  const [loadedPayloads, setLoadedPayloads] = useState<{
    voltageDrop: Record<string, unknown> | null;
    threePhase: Record<string, unknown> | null;
    passive: Record<string, unknown> | null;
    circuitLab: Record<string, unknown> | null;
  }>({
    voltageDrop: null,
    threePhase: null,
    passive: null,
    circuitLab: null,
  });

  // Sinkronkan kelas .dark pada root <html> untuk Tailwind v4
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  const activePreset: SystemPreset =
    SYSTEM_PRESETS.find((p) => p.id === activePresetId) ?? SYSTEM_PRESETS[0];

  const handleSelectPreset = (preset: SystemPreset) => {
    setActivePresetId(preset.id);
    saveActivePresetId(preset.id);
    // Reset payload riwayat yang sedang dimuat agar kalkulator mengikuti preset baru
    setLoadedPayloads({ voltageDrop: null, threePhase: null, passive: null, circuitLab: null });
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSaveHistory = (record: {
    category: ModuleCategory;
    moduleTitle: string;
    title: string;
    summary: string;
    payload: Record<string, unknown>;
  }) => {
    const updated = appendHistoryRecord(record);
    setHistory(updated);
  };

  const handleDeleteRecord = (id: string) => {
    setHistory(deleteHistoryRecord(id));
  };

  const handleClearAllHistory = () => {
    setHistory(clearAllHistory());
  };

  const handleLoadRecord = (record: HistoryRecord) => {
    if (record.category === 'voltage_drop') {
      setLoadedPayloads((prev) => ({ ...prev, voltageDrop: record.payload }));
      setActiveTab('voltage-drop');
    } else if (record.category === 'three_phase' || record.category === 'pfc') {
      setLoadedPayloads((prev) => ({ ...prev, threePhase: record.payload }));
      setActiveTab('three-phase');
    } else if (record.category === 'circuit_dc' || record.category === 'circuit_industrial') {
      setLoadedPayloads((prev) => ({ ...prev, circuitLab: record.payload }));
      setActiveTab('circuit-lab');
    } else {
      setLoadedPayloads((prev) => ({ ...prev, passive: record.payload }));
      setActiveTab('passive');
    }
  };

  const handleNavigate = (tab: AppTab) => {
    if (tab === 'history') {
      setHistorySubTab('history');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenVerification = () => {
    setHistorySubTab('verification');
    setActiveTab('history');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleNavigate}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 pt-6 pb-24 lg:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            activePreset={activePreset}
            onSelectPreset={handleSelectPreset}
            onNavigate={handleNavigate}
            recentHistory={history}
            onOpenVerification={handleOpenVerification}
          />
        )}

        {activeTab === 'voltage-drop' && (
          <VoltageDropView
            activePreset={activePreset}
            onSaveHistory={handleSaveHistory}
            initialPayload={loadedPayloads.voltageDrop}
          />
        )}

        {activeTab === 'three-phase' && (
          <ThreePhasePowerView
            activePreset={activePreset}
            onSaveHistory={handleSaveHistory}
            initialPayload={loadedPayloads.threePhase}
          />
        )}

        {activeTab === 'passive' && (
          <PassiveComponentsView
            onSaveHistory={handleSaveHistory}
            initialPayload={loadedPayloads.passive}
          />
        )}

        {activeTab === 'circuit-lab' && (
          <CircuitLabView
            onSaveHistory={handleSaveHistory}
            initialPayload={loadedPayloads.circuitLab}
          />
        )}

        {activeTab === 'history' && (
          <HistoryAndVerificationView
            key={historySubTab}
            history={history}
            onDeleteRecord={handleDeleteRecord}
            onClearAll={handleClearAllHistory}
            onLoadRecord={handleLoadRecord}
            defaultSubTab={historySubTab}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 py-5 px-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <span>Electrical Engineering Toolkit · Prototipe React + TypeScript (Siap Capacitor APK)</span>
          <span>Penyimpanan Lokal Offline · Referensi PUIL & IEC 60062 / 60228</span>
        </div>
      </footer>
    </div>
  );
}
