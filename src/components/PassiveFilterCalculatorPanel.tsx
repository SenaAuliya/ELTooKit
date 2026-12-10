import React from 'react';
import {
  CalculationResult,
  CapacitanceUnit,
  formatEngineeringNumber,
  InductanceUnit,
  PassiveFilterFamily,
  PassiveFilterOutput,
  PassiveFilterTopology,
  ResistanceUnit,
} from '../core/electricalCalculations';

interface PassiveFilterCalculatorPanelProps {
  filterFamily: PassiveFilterFamily;
  onFilterFamilyChange: (family: PassiveFilterFamily) => void;
  topology: PassiveFilterTopology;
  onTopologyChange: (topology: PassiveFilterTopology) => void;
  resistanceValue: string;
  onResistanceValueChange: (val: string) => void;
  resistanceUnit: ResistanceUnit;
  onResistanceUnitChange: (unit: ResistanceUnit) => void;
  capacitanceValue: string;
  onCapacitanceValueChange: (val: string) => void;
  capacitanceUnit: CapacitanceUnit;
  onCapacitanceUnitChange: (unit: CapacitanceUnit) => void;
  inductanceValue: string;
  onInductanceValueChange: (val: string) => void;
  inductanceUnit: InductanceUnit;
  onInductanceUnitChange: (unit: InductanceUnit) => void;
  onApplyPreset: (preset: {
    filterFamily: PassiveFilterFamily;
    topology: PassiveFilterTopology;
    resistanceValue: string;
    resistanceUnit: ResistanceUnit;
    capacitanceValue?: string;
    capacitanceUnit?: CapacitanceUnit;
    inductanceValue?: string;
    inductanceUnit?: InductanceUnit;
  }) => void;
  result: CalculationResult<PassiveFilterOutput>;
}

function formatTimeConstant(sec: number): string {
  if (!Number.isFinite(sec)) return '—';
  if (sec < 1e-3) {
    return `${formatEngineeringNumber(sec * 1e6, 2)} µs`;
  }
  if (sec < 1) {
    return `${formatEngineeringNumber(sec * 1e3, 2)} ms`;
  }
  return `${formatEngineeringNumber(sec, 3)} s`;
}

export const PassiveFilterCalculatorPanel: React.FC<PassiveFilterCalculatorPanelProps> = ({
  filterFamily,
  onFilterFamilyChange,
  topology,
  onTopologyChange,
  resistanceValue,
  onResistanceValueChange,
  resistanceUnit,
  onResistanceUnitChange,
  capacitanceValue,
  onCapacitanceValueChange,
  capacitanceUnit,
  onCapacitanceUnitChange,
  inductanceValue,
  onInductanceValueChange,
  inductanceUnit,
  onInductanceUnitChange,
  onApplyPreset,
  result,
}) => {
  const isRc = filterFamily === 'rc';
  const isLowPass = topology === 'low_pass';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Kolom Kiri: Konfigurasi & Input R, C/L */}
      <section className="lg:col-span-5 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
        {/* Pilihan Keluarga Filter (RC vs RL) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Jenis Rangkaian
            </span>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onFilterFamilyChange('rc')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  isRc
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Filter RC
              </button>
              <button
                type="button"
                onClick={() => onFilterFamilyChange('rl')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  !isRc
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Filter RL
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Respons Frekuensi
            </span>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onTopologyChange('low_pass')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  isLowPass
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Low-Pass
              </button>
              <button
                type="button"
                onClick={() => onTopologyChange('high_pass')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  !isLowPass
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                High-Pass
              </button>
            </div>
          </div>
        </div>

        {/* Preset Laboratorium */}
        <div>
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Preset Rangkaian Umum
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                onApplyPreset({
                  filterFamily: 'rc',
                  topology: 'low_pass',
                  resistanceValue: '1',
                  resistanceUnit: 'kOhm',
                  capacitanceValue: '100',
                  capacitanceUnit: 'nF',
                })
              }
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              RC LPF 1 kΩ + 100 nF
            </button>
            <button
              type="button"
              onClick={() =>
                onApplyPreset({
                  filterFamily: 'rc',
                  topology: 'high_pass',
                  resistanceValue: '10',
                  resistanceUnit: 'kOhm',
                  capacitanceValue: '1',
                  capacitanceUnit: 'uF',
                })
              }
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              RC HPF DC-Block 10 kΩ + 1 µF
            </button>
            <button
              type="button"
              onClick={() =>
                onApplyPreset({
                  filterFamily: 'rl',
                  topology: 'low_pass',
                  resistanceValue: '100',
                  resistanceUnit: 'Ohm',
                  inductanceValue: '10',
                  inductanceUnit: 'mH',
                })
              }
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              RL LPF 100 Ω + 10 mH
            </button>
          </div>
        </div>

        {/* Input Resistansi R */}
        <div>
          <label
            htmlFor="filter-r"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Resistansi (R)
          </label>
          <div className="flex gap-2">
            <input
              id="filter-r"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={resistanceValue}
              onChange={(e) => onResistanceValueChange(e.target.value)}
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <select
              aria-label="Satuan Resistansi"
              value={resistanceUnit}
              onChange={(e) => onResistanceUnitChange(e.target.value as ResistanceUnit)}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm"
            >
              <option value="Ohm">Ω</option>
              <option value="kOhm">kΩ</option>
              <option value="MOhm">MΩ</option>
            </select>
          </div>
          {!result.ok && result.errors.resistanceValue && (
            <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
              {result.errors.resistanceValue}
            </p>
          )}
        </div>

        {/* Input C atau L sesuai jenis filter */}
        {isRc ? (
          <div>
            <label
              htmlFor="filter-c"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Kapasitansi (C)
            </label>
            <div className="flex gap-2">
              <input
                id="filter-c"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={capacitanceValue}
                onChange={(e) => onCapacitanceValueChange(e.target.value)}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <select
                aria-label="Satuan Kapasitansi"
                value={capacitanceUnit}
                onChange={(e) => onCapacitanceUnitChange(e.target.value as CapacitanceUnit)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm"
              >
                <option value="pF">pF</option>
                <option value="nF">nF</option>
                <option value="uF">µF</option>
                <option value="mF">mF</option>
              </select>
            </div>
            {!result.ok && result.errors.capacitanceValue && (
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                {result.errors.capacitanceValue}
              </p>
            )}
          </div>
        ) : (
          <div>
            <label
              htmlFor="filter-l"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Induktansi (L)
            </label>
            <div className="flex gap-2">
              <input
                id="filter-l"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={inductanceValue}
                onChange={(e) => onInductanceValueChange(e.target.value)}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <select
                aria-label="Satuan Induktansi"
                value={inductanceUnit}
                onChange={(e) => onInductanceUnitChange(e.target.value as InductanceUnit)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm"
              >
                <option value="uH">µH</option>
                <option value="mH">mH</option>
                <option value="H">H</option>
              </select>
            </div>
            {!result.ok && result.errors.inductanceValue && (
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                {result.errors.inductanceValue}
              </p>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400 space-y-1">
          {isRc ? (
            <>
              <div>fc = 1 / (2π · R · C) [Hz]</div>
              <div>τ = R · C [s]</div>
            </>
          ) : (
            <>
              <div>fc = R / (2π · L) [Hz]</div>
              <div>τ = L / R [s]</div>
            </>
          )}
        </div>
      </section>

      {/* Kolom Kanan: Skematik, Frekuensi Cutoff & Perilaku Sinyal */}
      <section className="lg:col-span-7 space-y-5">
        {!result.ok ? (
          <div className="bg-white dark:bg-[#131822] border border-rose-300 dark:border-rose-800 rounded-2xl p-6 text-sm text-rose-700 dark:text-rose-300">
            <div className="font-semibold mb-1">Input Filter Tidak Valid</div>
            <p>{result.message}</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-6">
            {/* Hasil Utama fc */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Frekuensi Cutoff -3 dB (fc) · {isRc ? 'RC' : 'RL'}{' '}
                  {isLowPass ? 'Low-Pass' : 'High-Pass'}
                </div>
                <div className="text-3xl font-mono font-bold tabular-nums text-sky-700 dark:text-sky-400 mt-1">
                  {result.data.formattedCutoffFrequency}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Konstanta Waktu (τ)</div>
                <div className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                  {formatTimeConstant(result.data.timeConstantSec)}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  ωc = {formatEngineeringNumber(result.data.angularCutoffRadSec, 1)} rad/s
                </div>
              </div>
            </div>

            {/* Skematik Rangkaian & Kurva Respons */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Skematik Rangkaian */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Topologi {isRc ? 'Filter RC' : 'Filter RL'}{' '}
                  {isLowPass ? 'Low-Pass' : 'High-Pass'}
                </div>
                <svg
                  viewBox="0 0 240 112"
                  className="w-full h-auto"
                  role="img"
                  aria-label="Skematik topologi filter pasif"
                >
                  {/* Vin & Vout node */}
                  <circle cx="24" cy="34" r="3.5" fill="#0284C7" />
                  <text
                    x="14"
                    y="24"
                    className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono font-semibold"
                  >
                    Vin
                  </text>
                  <line x1="27" y1="34" x2="62" y2="34" stroke="#64748B" strokeWidth="2" />

                  {/* Komponen Seri (atas) */}
                  {(isRc && isLowPass) || (!isRc && !isLowPass) ? (
                    /* R seri */
                    <>
                      <rect
                        x="62"
                        y="26"
                        width="56"
                        height="16"
                        rx="3"
                        fill="none"
                        stroke="#0284C7"
                        strokeWidth="2"
                      />
                      <text
                        x="90"
                        y="18"
                        textAnchor="middle"
                        className="fill-sky-700 dark:fill-sky-400 text-[10px] font-mono font-bold"
                      >
                        R = {resistanceValue} {resistanceUnit === 'Ohm' ? 'Ω' : resistanceUnit === 'kOhm' ? 'kΩ' : 'MΩ'}
                      </text>
                    </>
                  ) : isRc && !isLowPass ? (
                    /* C seri (RC High-Pass) */
                    <>
                      <line x1="62" y1="34" x2="84" y2="34" stroke="#64748B" strokeWidth="2" />
                      <line x1="84" y1="22" x2="84" y2="46" stroke="#0284C7" strokeWidth="2.5" />
                      <line x1="94" y1="22" x2="94" y2="46" stroke="#0284C7" strokeWidth="2.5" />
                      <line x1="94" y1="34" x2="118" y2="34" stroke="#64748B" strokeWidth="2" />
                      <text
                        x="90"
                        y="16"
                        textAnchor="middle"
                        className="fill-sky-700 dark:fill-sky-400 text-[10px] font-mono font-bold"
                      >
                        C = {capacitanceValue} {capacitanceUnit === 'uF' ? 'µF' : capacitanceUnit}
                      </text>
                    </>
                  ) : (
                    /* L seri (RL Low-Pass) */
                    <>
                      <path
                        d="M 62 34 C 66 22, 74 22, 76 34 C 80 22, 88 22, 90 34 C 94 22, 102 22, 104 34 C 108 22, 114 22, 118 34"
                        fill="none"
                        stroke="#0284C7"
                        strokeWidth="2.3"
                      />
                      <text
                        x="90"
                        y="16"
                        textAnchor="middle"
                        className="fill-sky-700 dark:fill-sky-400 text-[10px] font-mono font-bold"
                      >
                        L = {inductanceValue} {inductanceUnit === 'uH' ? 'µH' : inductanceUnit}
                      </text>
                    </>
                  )}

                  {/* Garis ke node Vout */}
                  <line x1="118" y1="34" x2="210" y2="34" stroke="#64748B" strokeWidth="2" />
                  <circle cx="152" cy="34" r="3" fill="#0284C7" />
                  <circle cx="212" cy="34" r="3.5" fill="#10B981" />
                  <text
                    x="198"
                    y="24"
                    className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono font-semibold"
                  >
                    Vout
                  </text>

                  {/* Cabang Shunt ke GND */}
                  <line x1="152" y1="34" x2="152" y2="52" stroke="#64748B" strokeWidth="2" />
                  {isRc && isLowPass ? (
                    /* C shunt */
                    <>
                      <line x1="140" y1="52" x2="164" y2="52" stroke="#10B981" strokeWidth="2.5" />
                      <line x1="140" y1="60" x2="164" y2="60" stroke="#10B981" strokeWidth="2.5" />
                      <line x1="152" y1="60" x2="152" y2="86" stroke="#64748B" strokeWidth="2" />
                      <text
                        x="170"
                        y="60"
                        className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono font-bold"
                      >
                        C = {capacitanceValue} {capacitanceUnit === 'uF' ? 'µF' : capacitanceUnit}
                      </text>
                    </>
                  ) : !isRc && !isLowPass ? (
                    /* L shunt (RL High-Pass) */
                    <>
                      <path
                        d="M 152 52 C 164 55, 164 61, 152 63 C 164 66, 164 72, 152 74 C 164 76, 164 81, 152 84"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="2.2"
                      />
                      <text
                        x="170"
                        y="70"
                        className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono font-bold"
                      >
                        L = {inductanceValue} {inductanceUnit === 'uH' ? 'µH' : inductanceUnit}
                      </text>
                    </>
                  ) : (
                    /* R shunt */
                    <>
                      <rect
                        x="145"
                        y="52"
                        width="14"
                        height="28"
                        rx="2"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="2"
                      />
                      <line x1="152" y1="80" x2="152" y2="86" stroke="#64748B" strokeWidth="2" />
                      <text
                        x="166"
                        y="69"
                        className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono font-bold"
                      >
                        R = {resistanceValue} {resistanceUnit === 'Ohm' ? 'Ω' : resistanceUnit === 'kOhm' ? 'kΩ' : 'MΩ'}
                      </text>
                    </>
                  )}

                  {/* Rel Ground bawah */}
                  <line x1="24" y1="86" x2="212" y2="86" stroke="#64748B" strokeWidth="2" />
                  <text
                    x="24"
                    y="101"
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                  >
                    GND
                  </text>
                </svg>
              </div>

              {/* Kurva Respons Frekuensi Ideal (-3 dB di fc) */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Kurva Amplitudo Ideal (Titik -3 dB)
                </div>
                <svg
                  viewBox="0 0 240 112"
                  className="w-full h-auto"
                  role="img"
                  aria-label="Kurva respons frekuensi filter pasif orde satu"
                >
                  {/* Sumbu */}
                  <line x1="28" y1="18" x2="28" y2="90" stroke="#94A3B8" strokeWidth="1.2" />
                  <line x1="28" y1="90" x2="224" y2="90" stroke="#94A3B8" strokeWidth="1.2" />
                  {/* Garis -3 dB dan fc */}
                  <line
                    x1="28"
                    y1="42"
                    x2="126"
                    y2="42"
                    stroke="#0284C7"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <line
                    x1="126"
                    y1="42"
                    x2="126"
                    y2="90"
                    stroke="#0284C7"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  {/* Kurva LPF atau HPF */}
                  {isLowPass ? (
                    <path
                      d="M 30 28 L 96 28 Q 118 29, 126 42 L 218 88"
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="2.5"
                    />
                  ) : (
                    <path
                      d="M 30 88 L 126 42 Q 134 29, 156 28 L 218 28"
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="2.5"
                    />
                  )}
                  <circle cx="126" cy="42" r="4" fill="#F59E0B" />
                  <text
                    x="126"
                    y="104"
                    textAnchor="middle"
                    className="fill-sky-700 dark:fill-sky-400 text-[9px] font-mono font-bold"
                  >
                    fc = {result.data.formattedCutoffFrequency}
                  </text>
                  <text
                    x="133"
                    y="40"
                    className="fill-amber-700 dark:fill-amber-400 text-[9px] font-mono font-semibold"
                  >
                    -3 dB (70,7%)
                  </text>
                  <text
                    x="6"
                    y="31"
                    className="fill-slate-500 dark:fill-slate-400 text-[8px] font-mono"
                  >
                    0dB
                  </text>
                </svg>
              </div>
            </div>

            {/* Penjelasan Perilaku Sinyal */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Perilaku Sinyal terhadap Frekuensi Cutoff ({result.data.formattedCutoffFrequency})
              </div>
              <div className="grid grid-cols-1 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
                  {result.data.belowCutoffBehavior}
                </div>
                <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/60 text-sky-900 dark:text-sky-200 leading-relaxed">
                  {result.data.atCutoffBehavior}
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
                  {result.data.aboveCutoffBehavior}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
