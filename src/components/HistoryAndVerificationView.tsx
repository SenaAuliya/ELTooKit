import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Play,
  Trash2,
  XCircle,
} from 'lucide-react';
import { MANUAL_VERIFICATION_CASES } from '../core/electricalCalculations';
import { HistoryRecord, ModuleCategory } from '../core/storage';

interface HistoryAndVerificationViewProps {
  history: HistoryRecord[];
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
  onLoadRecord: (record: HistoryRecord) => void;
  defaultSubTab?: 'history' | 'verification';
}

export const HistoryAndVerificationView: React.FC<HistoryAndVerificationViewProps> = ({
  history,
  onDeleteRecord,
  onClearAll,
  onLoadRecord,
  defaultSubTab = 'history',
}) => {
  const [subTab, setSubTab] = useState<'history' | 'verification'>(defaultSubTab);
  const [filterCat, setFilterCat] = useState<'all' | ModuleCategory>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredHistory = useMemo(() => {
    if (filterCat === 'all') return history;
    return history.filter((item) => item.category === filterCat);
  }, [history, filterCat]);

  const verificationResults = useMemo(
    () =>
      MANUAL_VERIFICATION_CASES.map((tc) => ({
        ...tc,
        outcome: tc.verify(),
      })),
    []
  );

  const allPassed = verificationResults.every((r) => r.outcome.passed);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
            Modul 04 · Penyimpanan Lokal & Verifikasi Akurasi
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Riwayat & Uji Kasus Manual
          </h1>
        </div>
      </div>

      {/* Sub-tab */}
      <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            subTab === 'history'
              ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Riwayat Tersimpan ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('verification')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            subTab === 'verification'
              ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Kasus Uji Manual ({verificationResults.length})
        </button>
      </div>

      {subTab === 'history' ? (
        <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
          {/* Filter & Hapus Semua */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'voltage_drop', label: 'Jatuh Tegangan' },
                  { id: 'three_phase', label: 'Daya 3-Fasa' },
                  { id: 'pfc', label: 'Faktor Daya' },
                  { id: 'resistor', label: 'Resistor' },
                  { id: 'reactance', label: 'Reaktansi LC' },
                  { id: 'transformer', label: 'Transformator' },
                  { id: 'passive_filter', label: 'Filter RC/RL' },
                  { id: 'circuit_dc', label: 'Kanvas DC' },
                  { id: 'circuit_industrial', label: 'Kontrol & Daya 3P' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterCat(f.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    filterCat === f.id
                      ? 'bg-slate-900 dark:bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {history.length > 0 && (
              <div className="flex items-center gap-2">
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Konfirmasi Hapus Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Batal
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Bersihkan Riwayat</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Tidak ada riwayat perhitungan pada kategori ini.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hasil yang Anda simpan akan tersimpan secara lokal di perangkat (offline-ready).
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {item.moduleTitle} ·{' '}
                      {new Date(item.timestampIso).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </div>
                    <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      {item.summary}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadRecord(item)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>Muat</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Hapus riwayat ini"
                      onClick={() => onDeleteRecord(item.id)}
                      className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Sub-Tab B: Verifikasi Kasus Uji Manual */
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {allPassed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                )}
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {allPassed
                    ? `Seluruh ${verificationResults.length} Kasus Uji Hitungan Manual Lulus`
                    : 'Terdapat Kasus Uji yang Gagal'}
                </h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Dijalankan langsung terhadap fungsi murni di{' '}
                <code className="font-mono">src/core/electricalCalculations.ts</code>.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-700 dark:text-emerald-400">
              <Play className="w-3.5 h-3.5" />
              <span>Deterministik · 0 Dependensi UI</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {verificationResults.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {item.moduleName}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {item.title}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-mono font-semibold shrink-0 ${
                      item.outcome.passed
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {item.outcome.passed ? 'LULUS' : 'GAGAL'}
                  </span>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Diketahui:{' '}
                    </span>
                    <span className="font-mono">{item.givenSummary}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Target Manual:{' '}
                    </span>
                    <span className="font-mono">{item.expectedSummary}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Hasil Fungsi:{' '}
                    </span>
                    <span className="font-mono text-sky-700 dark:text-sky-400">
                      {item.outcome.computedSummary}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.outcome.toleranceDetail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
