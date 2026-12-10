import React from 'react';
import {
  CalculationResult,
  formatEngineeringNumber,
  TransformerOutput,
  TransformerSolveTarget,
} from '../core/electricalCalculations';

interface TransformerCalculatorPanelProps {
  solveTarget: TransformerSolveTarget;
  onSolveTargetChange: (target: TransformerSolveTarget) => void;
  primaryVoltageV: string;
  onPrimaryVoltageChange: (val: string) => void;
  secondaryVoltageV: string;
  onSecondaryVoltageChange: (val: string) => void;
  primaryTurns: string;
  onPrimaryTurnsChange: (val: string) => void;
  secondaryTurns: string;
  onSecondaryTurnsChange: (val: string) => void;
  primaryCurrentA: string;
  onPrimaryCurrentChange: (val: string) => void;
  secondaryCurrentA: string;
  onSecondaryCurrentChange: (val: string) => void;
  onApplyPreset: (preset: {
    solveTarget: TransformerSolveTarget;
    primaryVoltageV: string;
    secondaryVoltageV: string;
    primaryTurns: string;
    secondaryTurns: string;
    primaryCurrentA: string;
    secondaryCurrentA: string;
  }) => void;
  result: CalculationResult<TransformerOutput>;
}

const SOLVE_TARGET_OPTIONS: {
  id: TransformerSolveTarget;
  label: string;
  desc: string;
}[] = [
  { id: 'find_v2_i2', label: 'Cari V2 & I2', desc: 'Diketahui V1, N1, N2, I1' },
  { id: 'find_v1_i1', label: 'Cari V1 & I1', desc: 'Diketahui V2, N1, N2, I2' },
  { id: 'find_n2_i2', label: 'Cari N2 & I2', desc: 'Diketahui V1, V2, N1, I1' },
  { id: 'find_n1_i1', label: 'Cari N1 & I1', desc: 'Diketahui V1, V2, N2, I2' },
];

export const TransformerCalculatorPanel: React.FC<TransformerCalculatorPanelProps> = ({
  solveTarget,
  onSolveTargetChange,
  primaryVoltageV,
  onPrimaryVoltageChange,
  secondaryVoltageV,
  onSecondaryVoltageChange,
  primaryTurns,
  onPrimaryTurnsChange,
  secondaryTurns,
  onSecondaryTurnsChange,
  primaryCurrentA,
  onPrimaryCurrentChange,
  secondaryCurrentA,
  onSecondaryCurrentChange,
  onApplyPreset,
  result,
}) => {
  const showV1 = solveTarget !== 'find_v1_i1';
  const showV2 = solveTarget !== 'find_v2_i2';
  const showN1 = solveTarget !== 'find_n1_i1';
  const showN2 = solveTarget !== 'find_n2_i2';
  const showI1 = solveTarget === 'find_v2_i2' || solveTarget === 'find_n2_i2';
  const showI2 = solveTarget === 'find_v1_i1' || solveTarget === 'find_n1_i1';

  const typeAccentClass = result.ok
    ? result.data.transformerType === 'step_up'
      ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70'
      : result.data.transformerType === 'step_down'
        ? 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/70'
        : 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70'
    : 'text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Kolom Kiri: Input & Mode Variabel */}
      <section className="lg:col-span-5 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Pilih Variabel yang Ingin Dicari
          </span>
          <div className="grid grid-cols-2 gap-2">
            {SOLVE_TARGET_OPTIONS.map((opt) => {
              const active = solveTarget === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSolveTargetChange(opt.id)}
                  className={`min-h-[52px] p-2.5 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`text-xs font-semibold ${
                      active
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Preset Cepat */}
        <div>
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Preset Praktikum / Lapangan
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                onApplyPreset({
                  solveTarget: 'find_v2_i2',
                  primaryVoltageV: '220',
                  secondaryVoltageV: '24',
                  primaryTurns: '1100',
                  secondaryTurns: '120',
                  primaryCurrentA: '0.5',
                  secondaryCurrentA: '4.58',
                })
              }
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              220V → 24V (Step-Down)
            </button>
            <button
              type="button"
              onClick={() =>
                onApplyPreset({
                  solveTarget: 'find_n2_i2',
                  primaryVoltageV: '220',
                  secondaryVoltageV: '12',
                  primaryTurns: '1100',
                  secondaryTurns: '60',
                  primaryCurrentA: '0.3',
                  secondaryCurrentA: '5.5',
                })
              }
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              PSU 220V → 12V
            </button>
            <button
              type="button"
              onClick={() =>
                onApplyPreset({
                  solveTarget: 'find_v2_i2',
                  primaryVoltageV: '220',
                  secondaryVoltageV: '440',
                  primaryTurns: '500',
                  secondaryTurns: '1000',
                  primaryCurrentA: '4',
                  secondaryCurrentA: '2',
                })
              }
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              220V → 440V (Step-Up)
            </button>
          </div>
        </div>

        {/* Input Dinamis sesuai Target */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {showV1 && (
            <div>
              <label
                htmlFor="trafo-v1"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Tegangan Primer (V1) [V]
              </label>
              <input
                id="trafo-v1"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={primaryVoltageV}
                onChange={(e) => onPrimaryVoltageChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.primaryVoltageV && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.primaryVoltageV}
                </p>
              )}
            </div>
          )}

          {showV2 && (
            <div>
              <label
                htmlFor="trafo-v2"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Tegangan Sekunder (V2) [V]
              </label>
              <input
                id="trafo-v2"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={secondaryVoltageV}
                onChange={(e) => onSecondaryVoltageChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.secondaryVoltageV && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.secondaryVoltageV}
                </p>
              )}
            </div>
          )}

          {showN1 && (
            <div>
              <label
                htmlFor="trafo-n1"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Lilitan Primer (N1)
              </label>
              <input
                id="trafo-n1"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={primaryTurns}
                onChange={(e) => onPrimaryTurnsChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.primaryTurns && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.primaryTurns}
                </p>
              )}
            </div>
          )}

          {showN2 && (
            <div>
              <label
                htmlFor="trafo-n2"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Lilitan Sekunder (N2)
              </label>
              <input
                id="trafo-n2"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={secondaryTurns}
                onChange={(e) => onSecondaryTurnsChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.secondaryTurns && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.secondaryTurns}
                </p>
              )}
            </div>
          )}

          {showI1 && (
            <div>
              <label
                htmlFor="trafo-i1"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Arus Primer (I1) [A]
              </label>
              <input
                id="trafo-i1"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={primaryCurrentA}
                onChange={(e) => onPrimaryCurrentChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.primaryCurrentA && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.primaryCurrentA}
                </p>
              )}
            </div>
          )}

          {showI2 && (
            <div>
              <label
                htmlFor="trafo-i2"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Arus Sekunder (I2) [A]
              </label>
              <input
                id="trafo-i2"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={secondaryCurrentA}
                onChange={(e) => onSecondaryCurrentChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.secondaryCurrentA && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.secondaryCurrentA}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400 space-y-1">
          <div>V1 / V2 = N1 / N2 = I2 / I1</div>
          <div>Daya Ideal: S = V1 · I1 = V2 · I2 [VA]</div>
        </div>
      </section>

      {/* Kolom Kanan: Skematik & Hasil Transformator */}
      <section className="lg:col-span-7 space-y-5">
        {!result.ok ? (
          <div className="bg-white dark:bg-[#131822] border border-rose-300 dark:border-rose-800 rounded-2xl p-6 text-sm text-rose-700 dark:text-rose-300">
            <div className="font-semibold mb-1">Input Transformator Tidak Valid</div>
            <p>{result.message}</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-6">
            {/* Header Tipe Trafo & Rasio */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Klasifikasi & Rasio Lilitan (N1 : N2)
                </div>
                <div className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  Rasio {result.data.turnsRatioFormatted}
                </div>
              </div>
              <div
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${typeAccentClass}`}
              >
                {result.data.transformerTypeLabel}
              </div>
            </div>

            {/* Diagram Skematik Transformator Ideal */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
              <svg
                viewBox="0 0 380 128"
                className="w-full h-auto max-w-md mx-auto"
                role="img"
                aria-label="Diagram skematik transformator ideal primer dan sekunder"
              >
                {/* Sisi Primer */}
                <text
                  x="16"
                  y="22"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-semibold"
                >
                  PRIMER (Sisi Masuk)
                </text>
                <line x1="20" y1="36" x2="115" y2="36" stroke="#0284C7" strokeWidth="2" />
                <line x1="20" y1="98" x2="115" y2="98" stroke="#0284C7" strokeWidth="2" />
                {/* Kumparan Primer */}
                <path
                  d="M 115 36 C 132 36, 132 51, 115 51 C 132 51, 132 67, 115 67 C 132 67, 132 82, 115 82 C 132 82, 132 98, 115 98"
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="2.5"
                />
                <text
                  x="20"
                  y="60"
                  className="fill-slate-900 dark:fill-slate-100 text-[11px] font-mono font-bold"
                >
                  V1 = {formatEngineeringNumber(result.data.primaryVoltageV, 2)} V
                </text>
                <text
                  x="20"
                  y="75"
                  className="fill-sky-700 dark:fill-sky-400 text-[10px] font-mono"
                >
                  I1 = {formatEngineeringNumber(result.data.primaryCurrentA, 3)} A
                </text>
                <text
                  x="20"
                  y="116"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  N1 = {formatEngineeringNumber(result.data.primaryTurns, 1)} lilit
                </text>

                {/* Inti Besi Laminasi */}
                <line x1="178" y1="30" x2="178" y2="104" stroke="#64748B" strokeWidth="3" />
                <line x1="188" y1="30" x2="188" y2="104" stroke="#64748B" strokeWidth="3" />
                <text
                  x="183"
                  y="118"
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono font-semibold"
                >
                  {result.data.turnsRatioFormatted}
                </text>

                {/* Sisi Sekunder */}
                <text
                  x="252"
                  y="22"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-semibold"
                >
                  SEKUNDER (Keluaran)
                </text>
                <line x1="250" y1="36" x2="360" y2="36" stroke="#10B981" strokeWidth="2" />
                <line x1="250" y1="98" x2="360" y2="98" stroke="#10B981" strokeWidth="2" />
                {/* Kumparan Sekunder */}
                <path
                  d="M 250 36 C 233 36, 233 51, 250 51 C 233 51, 233 67, 250 67 C 233 67, 233 82, 250 82 C 233 82, 233 98, 250 98"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                />
                <text
                  x="266"
                  y="60"
                  className="fill-slate-900 dark:fill-slate-100 text-[11px] font-mono font-bold"
                >
                  V2 = {formatEngineeringNumber(result.data.secondaryVoltageV, 2)} V
                </text>
                <text
                  x="266"
                  y="75"
                  className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono"
                >
                  I2 = {formatEngineeringNumber(result.data.secondaryCurrentA, 3)} A
                </text>
                <text
                  x="266"
                  y="116"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  N2 = {formatEngineeringNumber(result.data.secondaryTurns, 1)} lilit
                </text>
              </svg>
            </div>

            {/* Grid Nilai Primer & Sekunder */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              <div
                className={`p-3.5 rounded-xl border ${
                  solveTarget === 'find_v1_i1'
                    ? 'border-sky-500/60 bg-sky-50/60 dark:bg-sky-950/30'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
                }`}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tegangan Primer (V1)
                </div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEngineeringNumber(result.data.primaryVoltageV, 2)} V
                </div>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  solveTarget === 'find_v2_i2'
                    ? 'border-sky-500/60 bg-sky-50/60 dark:bg-sky-950/30'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
                }`}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tegangan Sekunder (V2)
                </div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEngineeringNumber(result.data.secondaryVoltageV, 2)} V
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Daya Semu Ideal (S)
                </div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEngineeringNumber(result.data.apparentPowerVa, 2)} VA
                </div>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  solveTarget === 'find_n1_i1'
                    ? 'border-sky-500/60 bg-sky-50/60 dark:bg-sky-950/30'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
                }`}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Lilitan Primer (N1)
                </div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEngineeringNumber(result.data.primaryTurns, 1)}
                </div>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  solveTarget === 'find_n2_i2'
                    ? 'border-sky-500/60 bg-sky-50/60 dark:bg-sky-950/30'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
                }`}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Lilitan Sekunder (N2)
                </div>
                <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEngineeringNumber(result.data.secondaryTurns, 1)}
                </div>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  solveTarget === 'find_v2_i2' || solveTarget === 'find_n2_i2'
                    ? 'border-emerald-500/60 bg-emerald-50/50 dark:bg-emerald-950/25'
                    : 'border-sky-500/60 bg-sky-50/60 dark:bg-sky-950/30'
                }`}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Arus (I1 / I2)
                </div>
                <div className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                  {formatEngineeringNumber(result.data.primaryCurrentA, 3)} A /{' '}
                  {formatEngineeringNumber(result.data.secondaryCurrentA, 3)} A
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
              Catatan: Perhitungan mengasumsikan transformator ideal (efisiensi 100%, tanpa rugi inti
              dan rugi tembaga). Pada transformator nyata, sediakan margin daya sekitar 15–25%.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
