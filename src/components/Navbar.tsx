import React from 'react';
import {
  Cable,
  CircuitBoard,
  Cpu,
  History,
  Home,
  Moon,
  Sun,
  Zap,
} from 'lucide-react';

export type AppTab =
  | 'dashboard'
  | 'voltage-drop'
  | 'three-phase'
  | 'passive'
  | 'circuit-lab'
  | 'history';

interface NavbarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Beranda', mobileLabel: 'Beranda', icon: Home },
  { id: 'voltage-drop', label: 'Jatuh Tegangan', mobileLabel: 'Kabel', icon: Cable },
  { id: 'three-phase', label: 'Daya 3-Fasa', mobileLabel: '3-Fasa', icon: Zap },
  { id: 'passive', label: 'Komponen Pasif', mobileLabel: 'Pasif', icon: Cpu },
  { id: 'circuit-lab', label: 'Kanvas Skematik', mobileLabel: 'Skematik', icon: CircuitBoard },
  { id: 'history', label: 'Riwayat', mobileLabel: 'Riwayat', icon: History },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
}) => {
  return (
    <>
      {/* Top Bar: Kontrak 3-zona pada desktop, bar ringkas 48px pada mobile/tablet */}
      <header className="sticky top-0 z-30 h-12 lg:h-16 bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-6 lg:gap-8">
          {/* Zona 1: Wordmark satu baris */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="text-base lg:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md"
          >
            Electrical Engineering Toolkit
          </button>

          {/* Zona 2: Tautan navigasi desktop (single-line) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-5 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isActive
                      ? 'border-sky-600 dark:border-sky-400 text-sky-700 dark:text-sky-300 font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: 1 Aksi Utama (Pengalih Tema Terang/Gelap) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              className="min-h-[44px] min-w-[44px] lg:min-h-[40px] lg:px-4 lg:py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="hidden lg:inline">Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-sky-700" />
                  <span className="hidden lg:inline">Mode Gelap</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Bottom Tab Bar khusus mobile & tablet (< lg) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#111620]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-6 h-14 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 ${
                  isActive
                    ? 'text-sky-600 dark:text-sky-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] leading-none whitespace-nowrap truncate max-w-full">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
