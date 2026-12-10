import React from 'react';
import {
  ArrowRight,
  Cable,
  CheckCircle2,
  CircuitBoard,
  Cpu,
  History,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import {
  MANUAL_VERIFICATION_CASES,
  SYSTEM_PRESETS,
  SystemPreset,
} from '../core/electricalCalculations';
import { HistoryRecord } from '../core/storage';
import { AppTab } from './Navbar';

interface DashboardViewProps {
  activePreset: SystemPreset;
  onSelectPreset: (preset: SystemPreset) => void;
  onNavigate: (tab: AppTab) => void;
  recentHistory: HistoryRecord[];
  onOpenVerification: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  activePreset,
  onSelectPreset,
  onNavigate,
  recentHistory,
  onOpenVerification,
}) => {
  const passedCount = MANUAL_VERIFICATION_CASES.filter((tc) => tc.verify().passed).length;

  return (
    <div className="space-y-8">
      {/* Ringkasan Utama & Preset Aktif */}
      <section className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
              Laboratorium & Lapangan · Standar IEC / PUIL
            </p>
            <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Perangkat Hitung Teknik Elektro Presisi
            </h1>
            <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Hitung jatuh tegangan konduktor, analisis segitiga daya 3-fasa beserta perbaikan
              faktor daya, kode warna resistor, dan resonansi LC secara akurat tanpa koneksi internet.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="text-left lg:text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Preset Sistem Aktif
              </div>
              <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {activePreset.shortLabel}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {activePreset.name} · cos φ {activePreset.defaultCosPhi.toFixed(2).replace('.', ',')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <History className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Riwayat ({recentHistory.length})</span>
            </button>
          </div>
        </div>

        {/* Pemilih Preset Cepat */}
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Preset Tegangan & Frekuensi Umum</span>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
              Menyesuaikan nilai awal pada modul Kabel & Daya 3-Fasa
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {SYSTEM_PRESETS.map((preset) => {
              const isSelected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className={`min-h-[56px] text-left p-3.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isSelected
                      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/80 dark:bg-sky-950/40 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {preset.shortLabel}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                    {preset.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3 Kartu Modul Utama */}
      <section aria-labelledby="modul-utama-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="modul-utama-heading"
            className="text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100"
          >
            Modul Perhitungan Utama
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Pilih modul untuk mulai menghitung
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Kartu Modul 1 */}
          <button
            type="button"
            onClick={() => onNavigate('voltage-drop')}
            className="group text-left bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 hover:border-sky-500 dark:hover:border-sky-400 rounded-2xl p-5 md:p-6 flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-700 dark:text-sky-300">
                <Cable className="w-5 h-5" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Modul 01 · DC / AC 1-Fasa / AC 3-Fasa
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Jatuh Tegangan & Kabel
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Evaluasi rugi tegangan pada penghantar tembaga atau aluminium beserta status batas
                toleransi 3% dan 5%.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>ΔV = k · ρ · L · I / A</span>
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-sky-700 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
                Buka <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </button>

          {/* Kartu Modul 2 */}
          <button
            type="button"
            onClick={() => onNavigate('three-phase')}
            className="group text-left bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 hover:border-sky-500 dark:hover:border-sky-400 rounded-2xl p-5 md:p-6 flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-700 dark:text-amber-300">
                <Zap className="w-5 h-5" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Modul 02 · kW / kVAR / kVA / cos φ
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Daya 3-Fasa & Faktor Daya
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Hitung daya aktif, reaktif, semu, serta kapasitas kapasitor bank (kVAR & µF) untuk
                perbaikan cos φ.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>Qc = P(tan φ₁ − tan φ₂)</span>
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-sky-700 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
                Buka <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </button>

          {/* Kartu Modul 3 */}
          <button
            type="button"
            onClick={() => onNavigate('passive')}
            className="group text-left bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 hover:border-sky-500 dark:hover:border-sky-400 rounded-2xl p-5 md:p-6 flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                <Cpu className="w-5 h-5" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Modul 03 · 4/5/6 Gelang · XL / XC / fr
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Resistor & Komponen Pasif
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Pembaca kode warna resistor 4–6 gelang interaktif serta kalkulator reaktansi dan
                frekuensi resonansi LC.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>fr = 1 / (2π√LC)</span>
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-sky-700 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
                Buka <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </button>

          {/* Kartu Modul 4: Kanvas & Uji Rangkaian DC */}
          <button
            type="button"
            onClick={() => onNavigate('circuit-lab')}
            className="group text-left bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 hover:border-sky-500 dark:hover:border-sky-400 rounded-2xl p-5 md:p-6 flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800 flex items-center justify-center text-violet-700 dark:text-violet-300">
                <CircuitBoard className="w-5 h-5" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Modul 04 · Busbar R/S/T/N · DOL · TOR · Timer · Sonoff
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Skematik Kontrol & Daya (3-Fasa & DC)
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Kanvas diagram kontrol industri dengan busbar R/S/T/N, simulasi DOL self-holding,
                TOR (95-96/97-98), Timer, Sonoff, Motor 3-Fasa, dan rangkaian DC.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>R/S/T/N · DOL · TOR · M 3P</span>
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-sky-700 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
                Buka <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Baris Bawah: Riwayat Terbaru & Verifikasi Rumus */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Riwayat Perhitungan Terbaru
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="min-h-[40px] px-3 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
              >
                Lihat Semua
              </button>
            </div>

            {recentHistory.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 border-t border-slate-100 dark:border-slate-800">
                Belum ada perhitungan tersimpan. Gunakan tombol &ldquo;Simpan ke Riwayat&rdquo; di
                modul mana saja untuk menyimpan catatan kerja Anda secara lokal.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                {recentHistory.slice(0, 3).map((item) => (
                  <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.moduleTitle} ·{' '}
                        {new Date(item.timestampIso).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        {item.summary}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {passedCount}/{MANUAL_VERIFICATION_CASES.length} Kasus Uji Manual Terverifikasi
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Verifikasi Rumus & Spesifikasi Teknis APK
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Seluruh fungsi perhitungan dipisahkan pada lapisan logika murni
              (<code className="font-mono text-xs">electricalCalculations.ts</code>) dan siap
              dibungkus menjadi Android APK menggunakan Capacitor tanpa mengubah logika inti.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Uji akurasi terhadap hitungan tangan
            </span>
            <button
              type="button"
              onClick={onOpenVerification}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Buka Uji Kasus
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
