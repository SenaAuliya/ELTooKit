import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import {
  CableRecommendationOutput,
  CalculationResult,
  formatEngineeringNumber,
  KHA_SCREENING_DISCLAIMER,
} from '../core/electricalCalculations';

interface CableRecommendationCardProps {
  maxDropPercentInput: string;
  onChangeMaxDropPercent: (value: string) => void;
  recommendation: CalculationResult<CableRecommendationOutput>;
  currentCrossSection: number;
  onApplySize: (areaMm2: number) => void;
}

export const CableRecommendationCard: React.FC<CableRecommendationCardProps> = ({
  maxDropPercentInput,
  onChangeMaxDropPercent,
  recommendation,
  currentCrossSection,
  onApplySize,
}) => {
  const parsedMaxDrop = parseFloat(maxDropPercentInput);
  const isPreset3 = Number.isFinite(parsedMaxDrop) && Math.abs(parsedMaxDrop - 3) < 0.001;
  const isPreset5 = Number.isFinite(parsedMaxDrop) && Math.abs(parsedMaxDrop - 5) < 0.001;

  return (
    <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-4">
      {/* Header & Pemilih Batas ΔV% Maksimum */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-700 dark:text-sky-400 shrink-0 mt-0.5">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Rekomendasi Ukuran Kabel Minimum
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Memenuhi syarat ΔV% maks & kapasitas arus (KHA) sekaligus
            </p>
          </div>
        </div>

        {/* Pilihan cepat 3% / 5% + input kustom */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeMaxDropPercent('3')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
              isPreset3
                ? 'border-sky-600 dark:border-sky-400 bg-sky-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
            }`}
          >
            3%
          </button>
          <button
            type="button"
            onClick={() => onChangeMaxDropPercent('5')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
              isPreset5
                ? 'border-sky-600 dark:border-sky-400 bg-sky-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
            }`}
          >
            5%
          </button>
          <div className="relative flex items-center">
            <input
              aria-label="Batas maksimum jatuh tegangan kustom (%)"
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0.1"
              max="50"
              value={maxDropPercentInput}
              onChange={(e) => onChangeMaxDropPercent(e.target.value)}
              className="w-20 min-h-[38px] pl-2.5 pr-6 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <span className="absolute right-2 text-[11px] font-mono text-slate-400 pointer-events-none">
              %
            </span>
          </div>
        </div>
      </div>

      {/* Konten Hasil Rekomendasi */}
      {!recommendation.ok ? (
        <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-3.5">
          {recommendation.message}
        </div>
      ) : recommendation.data.found && recommendation.data.recommended ? (
        (() => {
          const rec = recommendation.data.recommended;
          const isAlreadyApplied =
            Number.isFinite(currentCrossSection) &&
            Math.abs(currentCrossSection - rec.areaMm2) < 0.001;

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800">
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    Ukuran Rekomendasi
                  </div>
                  <div className="text-xl font-mono font-bold tabular-nums text-sky-700 dark:text-sky-300 mt-0.5">
                    {rec.areaMm2} mm²
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    ΔV% pada Ukuran Ini
                  </div>
                  <div className="text-base font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {formatEngineeringNumber(rec.voltageDropPercent, 2)}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    ({formatEngineeringNumber(rec.voltageDropV, 2)} V)
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    KHA Referensi Awal
                  </div>
                  <div className="text-base font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    ~{rec.referenceKhaA} A
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Acuan screening
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Faktor Penentu
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                    {rec.determiningFactorLabel}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    Kabel standar terkecil yang memenuhi batas ΔV ≤{' '}
                    <strong className="font-mono">
                      {formatEngineeringNumber(recommendation.data.maxDropPercent, 1)}%
                    </strong>{' '}
                    dan KHA acuan awal.
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isAlreadyApplied}
                  onClick={() => onApplySize(rec.areaMm2)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    isAlreadyApplied
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                      : 'bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white'
                  }`}
                >
                  {isAlreadyApplied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Ukuran Aktif ({rec.areaMm2} mm²)</span>
                    </>
                  ) : (
                    <>
                      <span>Terapkan Ukuran ({rec.areaMm2} mm²)</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })()
      ) : (
        /* Tidak ada ukuran dalam daftar standar (0,75–120 mm²) yang memenuhi kedua syarat */
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-800 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 text-sm font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{recommendation.data.statusTitle}</span>
          </div>
          <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
            {recommendation.data.adviceList.map((advice, i) => (
              <li key={i}>{advice}</li>
            ))}
          </ul>
          <div className="pt-1">
            <button
              type="button"
              onClick={() =>
                onApplySize(
                  Math.max(
                    120,
                    Math.ceil(recommendation.data.theoreticalMinAreaForVdMm2 / 10) * 10
                  )
                )
              }
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <span>
                Uji Penampang Kustom (
                {Math.max(
                  120,
                  Math.ceil(recommendation.data.theoreticalMinAreaForVdMm2 / 10) * 10
                )}{' '}
                mm²)
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
        Catatan: {KHA_SCREENING_DISCLAIMER}
      </p>
    </div>
  );
};
