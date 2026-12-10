/**
 * Lapisan Penyimpanan Lokal (Local Persistence Layer)
 * Menggunakan localStorage agar riwayat dan preferensi tema tetap tersimpan offline
 * di browser maupun di WebView APK Android (Capacitor).
 */

export type ModuleCategory =
  | 'voltage_drop'
  | 'three_phase'
  | 'pfc'
  | 'resistor'
  | 'reactance'
  | 'transformer'
  | 'passive_filter'
  | 'circuit_dc'
  | 'circuit_industrial';

export interface HistoryRecord {
  id: string;
  category: ModuleCategory;
  moduleTitle: string;
  title: string;
  summary: string;
  timestampIso: string;
  payload: Record<string, unknown>;
}

const HISTORY_STORAGE_KEY = 'eet_calculation_history_v1';
const THEME_STORAGE_KEY = 'eet_theme_mode_v1';
const PRESET_STORAGE_KEY = 'eet_active_preset_v1';

export function loadHistory(): HistoryRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveHistory(records: HistoryRecord[]): void {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records.slice(0, 100)));
  } catch {
    // Abaikan jika storage penuh pada mode privat
  }
}

export function appendHistoryRecord(
  record: Omit<HistoryRecord, 'id' | 'timestampIso'>
): HistoryRecord[] {
  const existing = loadHistory();
  const newItem: HistoryRecord = {
    ...record,
    id: `calc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestampIso: new Date().toISOString(),
  };
  const updated = [newItem, ...existing].slice(0, 100);
  saveHistory(updated);
  return updated;
}

export function deleteHistoryRecord(id: string): HistoryRecord[] {
  const updated = loadHistory().filter((item) => item.id !== id);
  saveHistory(updated);
  return updated;
}

export function clearAllHistory(): HistoryRecord[] {
  saveHistory([]);
  return [];
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Abaikan jika gagal menulis storage
  }
}

export function loadActivePresetId(): string {
  try {
    return window.localStorage.getItem(PRESET_STORAGE_KEY) ?? 'pln-1p';
  } catch {
    return 'pln-1p';
  }
}

export function saveActivePresetId(presetId: string): void {
  try {
    window.localStorage.setItem(PRESET_STORAGE_KEY, presetId);
  } catch {
    // Abaikan jika gagal menulis storage
  }
}
