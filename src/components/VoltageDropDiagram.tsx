import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  XOctagon,
} from 'lucide-react';
import {
  AmpacityWarningStatus,
  ConductorMaterial,
  ConductorTemperatureMode,
  formatEngineeringNumber,
  VoltageDropStatus,
  VoltageDropSystemMode,
} from '../core/electricalCalculations';

export type DiagramSection = 'source' | 'cable' | 'load';

export interface VoltageDropDiagramProps {
  mode: VoltageDropSystemMode;
  frequencyHz?: number;
  sourceVoltage: number;
  deltaV: number | null;
  deltaVPercent: number | null;
  vLoad: number | null;
  current: number;
  length: number;
  area: number;
  material: ConductorMaterial;
  temperatureMode?: ConductorTemperatureMode;
  resistivityUsed?: number | null;
  referenceKhaA?: number | null;
  ampacityStatus?: AmpacityWarningStatus | null;
  cosPhi: number;
  status: VoltageDropStatus | null;
  isValid: boolean;
  onSelectSection?: (section: DiagramSection) => void;
}

/**
 * Konfigurasi warna & label status batas toleransi jatuh tegangan (PUIL / IEC 60364).
 */
const STATUS_STYLE_MAP: Record<
  VoltageDropStatus,
  {
    label: string;
    strokeHex: string;
    containerClass: string;
    textClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  safe: {
    label: 'ΔV Aman ≤ 3%',
    strokeHex: '#059669',
    containerClass:
      'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  warning: {
    label: 'ΔV Perhatian 3–5%',
    strokeHex: '#D97706',
    containerClass:
      'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700',
    textClass: 'text-amber-700 dark:text-amber-300',
    icon: AlertTriangle,
  },
  critical: {
    label: 'ΔV Kritis > 5%',
    strokeHex: '#DC2626',
    containerClass:
      'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700',
    textClass: 'text-rose-700 dark:text-rose-300',
    icon: XOctagon,
  },
};

function safeFormat(value: number | null | undefined, decimals = 2): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '-';
  }
  return formatEngineeringNumber(value, decimals);
}

export const VoltageDropDiagram: React.FC<VoltageDropDiagramProps> = ({
  mode,
  frequencyHz = 50,
  sourceVoltage,
  deltaV,
  deltaVPercent,
  vLoad,
  current,
  length,
  area,
  material,
  temperatureMode = 'temp_20c',
  resistivityUsed = null,
  referenceKhaA = null,
  ampacityStatus = null,
  cosPhi,
  status,
  isValid,
  onSelectSection,
}) => {
  const [selectedSection, setSelectedSection] = useState<DiagramSection | null>(null);

  const handleSectionClick = (section: DiagramSection) => {
    setSelectedSection((prev) => (prev === section ? null : section));
    onSelectSection?.(section);
  };

  const activeStatusStyle = isValid && status ? STATUS_STYLE_MAP[status] : null;
  const StatusIcon = activeStatusStyle?.icon;
  const conductorStroke = activeStatusStyle?.strokeHex ?? '#64748B';

  const tempLabel = temperatureMode === 'operating' ? '~70–75 °C' : '20 °C';
  const modeTitle =
    mode === 'dc'
      ? `Skematik DC · Suhu ${tempLabel}`
      : mode === 'ac1'
        ? `Skematik AC 1-Fasa (${safeFormat(frequencyHz, 0)} Hz) · ${tempLabel}`
        : `Skematik AC 3-Fasa (${safeFormat(frequencyHz, 0)} Hz) · ${tempLabel}`;

  const sourceVText =
    Number.isFinite(sourceVoltage) && sourceVoltage > 0
      ? `${safeFormat(sourceVoltage, 1)} V`
      : '- V';
  const loadVText = isValid && vLoad !== null ? `${safeFormat(vLoad, 2)} V` : '- V';
  const deltaVText = isValid && deltaV !== null ? `${safeFormat(deltaV, 2)} V` : '- V';
  const deltaVPctText =
    isValid && deltaVPercent !== null ? `${safeFormat(deltaVPercent, 2)}%` : '-%';
  const currentText =
    Number.isFinite(current) && current > 0 ? `${safeFormat(current, 1)} A` : '- A';
  const lengthText =
    Number.isFinite(length) && length > 0 ? `${safeFormat(length, 1)} m` : '- m';
  const areaText =
    Number.isFinite(area) && area > 0 ? `${safeFormat(area, 2).replace(/,00$/, '')} mm²` : '- mm²';
  const cosPhiText =
    mode === 'dc'
      ? '1,00'
      : Number.isFinite(cosPhi) && cosPhi > 0 && cosPhi <= 1
        ? safeFormat(cosPhi, 2)
        : '-';
  const matShort = material === 'copper' ? 'Cu' : 'Al';
  const khaText = referenceKhaA !== null ? `KHA ~${safeFormat(referenceKhaA, 0)} A` : '';

  return (
    <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-6 space-y-3.5">
      {/* Header Diagram */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Ilustrasi Skematik Aliran Tegangan
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {modeTitle}
            {resistivityUsed ? ` · ρ = ${resistivityUsed} Ω·mm²/m` : ''}
          </p>
        </div>

        {/* Indikator Status Terpisah: Toleransi ΔV% dan Peringatan KHA */}
        <div className="flex flex-wrap items-center gap-1.5">
          {activeStatusStyle && StatusIcon ? (
            <div
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${activeStatusStyle.containerClass} ${activeStatusStyle.textClass}`}
            >
              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{activeStatusStyle.label}</span>
            </div>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              Menunggu input valid
            </span>
          )}

          {isValid && ampacityStatus === 'exceeded' && (
            <div className="px-2.5 py-1 rounded-lg border bg-amber-50 dark:bg-amber-950/60 border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>KHA Terlampaui</span>
            </div>
          )}
        </div>
      </div>

      {/* Kanvas Diagram Skematik SVG Terpadu */}
      <div className="rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-2 md:p-3 overflow-hidden">
        <svg
          viewBox="0 0 640 220"
          className="w-full h-auto select-none"
          role="img"
          aria-label={`Diagram skematik jatuh tegangan mode ${mode}`}
        >
          <defs>
            <pattern id="eet-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="currentColor"
                className="text-slate-200/60 dark:text-slate-800/70"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="640" height="220" rx="8" fill="url(#eet-grid)" />

          {/* ================= ZONA 1: SUMBER (KIRI) ================= */}
          <g
            onClick={() => handleSectionClick('source')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleSectionClick('source');
            }}
          >
            <rect
              x="14"
              y="22"
              width="126"
              height="176"
              rx="10"
              className={
                selectedSection === 'source'
                  ? 'fill-sky-50/90 dark:fill-sky-950/50 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-white/90 dark:fill-[#161D29] stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={selectedSection === 'source' ? '2' : '1.2'}
            />
            <text
              x="77"
              y="42"
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[11px] font-sans font-semibold uppercase"
            >
              Sumber
            </text>

            {mode === 'dc' && (
              <g>
                <circle
                  cx="77"
                  cy="92"
                  r="24"
                  className="fill-sky-50 dark:fill-sky-950/60 stroke-sky-600 dark:stroke-sky-400"
                  strokeWidth="2"
                />
                <text
                  x="77"
                  y="87"
                  textAnchor="middle"
                  className="fill-rose-600 dark:fill-rose-400 text-[14px] font-mono font-bold"
                >
                  +
                </text>
                <line x1="69" y1="95" x2="85" y2="95" stroke="#64748B" strokeWidth="2" />
                <text
                  x="77"
                  y="110"
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-[13px] font-mono font-bold"
                >
                  −
                </text>
              </g>
            )}

            {mode === 'ac1' && (
              <g>
                <circle
                  cx="77"
                  cy="92"
                  r="24"
                  className="fill-sky-50 dark:fill-sky-950/60 stroke-sky-600 dark:stroke-sky-400"
                  strokeWidth="2"
                />
                <path
                  d="M 63 92 Q 70 80 77 92 T 91 92"
                  fill="none"
                  className="stroke-sky-700 dark:stroke-sky-300"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </g>
            )}

            {mode === 'ac3' && (
              <g>
                <circle
                  cx="77"
                  cy="92"
                  r="24"
                  className="fill-sky-50 dark:fill-sky-950/60 stroke-sky-600 dark:stroke-sky-400"
                  strokeWidth="2"
                />
                <text
                  x="77"
                  y="97"
                  textAnchor="middle"
                  className="fill-sky-700 dark:fill-sky-300 text-[15px] font-mono font-bold"
                >
                  3~
                </text>
              </g>
            )}

            <text
              x="77"
              y="138"
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-sans"
            >
              {mode === 'ac3' ? 'V_LL Sumber' : mode === 'dc' ? 'V_sumber DC' : 'V_sumber'}
            </text>
            <text
              x="77"
              y="158"
              textAnchor="middle"
              className="fill-slate-900 dark:fill-slate-100 text-[16px] font-mono font-bold tabular-nums"
            >
              {sourceVText}
            </text>
            <text
              x="77"
              y="180"
              textAnchor="middle"
              className="fill-slate-600 dark:fill-slate-400 text-[10.5px] font-mono"
            >
              {mode === 'dc' ? 'Polaritas + / −' : `${safeFormat(frequencyHz, 0)} Hz · cos φ ${cosPhiText}`}
            </text>
          </g>

          {/* ================= ZONA 2: JALUR KABEL & ΔV (TENGAH) ================= */}
          <g
            onClick={() => handleSectionClick('cable')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleSectionClick('cable');
            }}
          >
            <rect
              x="212"
              y="18"
              width="216"
              height="36"
              rx="8"
              className={
                selectedSection === 'cable'
                  ? 'fill-sky-50 dark:fill-sky-950/60 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-white dark:fill-[#161D29] stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={selectedSection === 'cable' ? '1.8' : '1.1'}
            />
            <text
              x="320"
              y="33"
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-sans font-medium"
            >
              Jatuh Tegangan (ΔV)
            </text>
            <text
              x="320"
              y="48"
              textAnchor="middle"
              fill={conductorStroke}
              className="text-[13px] font-mono font-bold tabular-nums"
            >
              {deltaVText} ({deltaVPctText})
            </text>

            {mode === 'dc' && (
              <g>
                <text
                  x="150"
                  y="74"
                  className="fill-rose-600 dark:fill-rose-400 text-[12px] font-mono font-bold"
                >
                  +
                </text>
                <line x1="140" y1="80" x2="262" y2="80" stroke={conductorStroke} strokeWidth="3" />
                <rect
                  x="262"
                  y="71"
                  width="116"
                  height="18"
                  rx="3"
                  className="fill-white dark:fill-slate-900"
                  stroke={conductorStroke}
                  strokeWidth="2.2"
                />
                <text
                  x="320"
                  y="83.5"
                  textAnchor="middle"
                  className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono font-semibold"
                >
                  R kabel ({matShort})
                </text>
                <line x1="378" y1="80" x2="500" y2="80" stroke={conductorStroke} strokeWidth="3" />
                <polygon points="214,74 228,80 214,86" fill={conductorStroke} />
                <polygon points="424,74 438,80 424,86" fill={conductorStroke} />
                <text
                  x="220"
                  y="68"
                  textAnchor="middle"
                  className={
                    isValid && ampacityStatus === 'exceeded'
                      ? 'fill-amber-700 dark:fill-amber-400 text-[11px] font-mono font-bold'
                      : 'fill-slate-700 dark:fill-slate-200 text-[11px] font-mono font-semibold'
                  }
                >
                  I = {currentText}
                </text>

                <text
                  x="150"
                  y="148"
                  className="fill-slate-500 dark:fill-slate-400 text-[12px] font-mono font-bold"
                >
                  −
                </text>
                <line
                  x1="140"
                  y1="136"
                  x2="500"
                  y2="136"
                  stroke="#64748B"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                <polygon points="330,130 314,136 330,142" fill="#64748B" />
              </g>
            )}

            {mode === 'ac1' && (
              <g>
                <text
                  x="150"
                  y="74"
                  className="fill-sky-700 dark:fill-sky-400 text-[11px] font-mono font-bold"
                >
                  L
                </text>
                <line x1="140" y1="80" x2="262" y2="80" stroke={conductorStroke} strokeWidth="3" />
                <rect
                  x="262"
                  y="71"
                  width="116"
                  height="18"
                  rx="3"
                  className="fill-white dark:fill-slate-900"
                  stroke={conductorStroke}
                  strokeWidth="2.2"
                />
                <text
                  x="320"
                  y="83.5"
                  textAnchor="middle"
                  className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono font-semibold"
                >
                  R kabel ({matShort})
                </text>
                <line x1="378" y1="80" x2="500" y2="80" stroke={conductorStroke} strokeWidth="3" />
                <polygon points="214,74 228,80 214,86" fill={conductorStroke} />
                <polygon points="424,74 438,80 424,86" fill={conductorStroke} />
                <text
                  x="220"
                  y="68"
                  textAnchor="middle"
                  className={
                    isValid && ampacityStatus === 'exceeded'
                      ? 'fill-amber-700 dark:fill-amber-400 text-[11px] font-mono font-bold'
                      : 'fill-slate-700 dark:fill-slate-200 text-[11px] font-mono font-semibold'
                  }
                >
                  I = {currentText}
                </text>

                <text
                  x="150"
                  y="148"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono font-bold"
                >
                  N
                </text>
                <line x1="140" y1="136" x2="500" y2="136" stroke="#64748B" strokeWidth="2.5" />
              </g>
            )}

            {mode === 'ac3' && (
              <g>
                <text
                  x="150"
                  y="75"
                  className="fill-slate-700 dark:fill-slate-300 text-[10px] font-mono font-bold"
                >
                  L1
                </text>
                <line x1="140" y1="80" x2="262" y2="80" stroke={conductorStroke} strokeWidth="2.6" />
                <rect
                  x="262"
                  y="71"
                  width="116"
                  height="18"
                  rx="3"
                  className="fill-white dark:fill-slate-900"
                  stroke={conductorStroke}
                  strokeWidth="2"
                />
                <text
                  x="320"
                  y="83.5"
                  textAnchor="middle"
                  className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono font-semibold"
                >
                  R kabel ({matShort})
                </text>
                <line x1="378" y1="80" x2="500" y2="80" stroke={conductorStroke} strokeWidth="2.6" />
                <polygon points="214,75 226,80 214,85" fill={conductorStroke} />
                <text
                  x="220"
                  y="68"
                  textAnchor="middle"
                  className={
                    isValid && ampacityStatus === 'exceeded'
                      ? 'fill-amber-700 dark:fill-amber-400 text-[11px] font-mono font-bold'
                      : 'fill-slate-700 dark:fill-slate-200 text-[11px] font-mono font-semibold'
                  }
                >
                  I = {currentText}
                </text>

                <text
                  x="150"
                  y="107"
                  className="fill-slate-700 dark:fill-slate-300 text-[10px] font-mono font-bold"
                >
                  L2
                </text>
                <line x1="140" y1="110" x2="500" y2="110" stroke={conductorStroke} strokeWidth="2.4" />
                <polygon points="315,105 327,110 315,115" fill={conductorStroke} />

                <text
                  x="150"
                  y="137"
                  className="fill-slate-700 dark:fill-slate-300 text-[10px] font-mono font-bold"
                >
                  L3
                </text>
                <line x1="140" y1="140" x2="500" y2="140" stroke={conductorStroke} strokeWidth="2.4" />
                <polygon points="315,135 327,140 315,145" fill={conductorStroke} />
              </g>
            )}

            {/* Label Spesifikasi Kabel & KHA di Bawah Penghantar */}
            <rect
              x="166"
              y="164"
              width="308"
              height="34"
              rx="8"
              className={
                isValid && ampacityStatus === 'exceeded'
                  ? 'fill-amber-50/95 dark:fill-amber-950/60 stroke-amber-400 dark:stroke-amber-700'
                  : 'fill-white/95 dark:fill-[#161D29] stroke-slate-200 dark:stroke-slate-700'
              }
              strokeWidth="1.2"
            />
            <text
              x="320"
              y="185"
              textAnchor="middle"
              className="fill-slate-700 dark:fill-slate-200 text-[11px] font-mono font-semibold tabular-nums"
            >
              L = {lengthText} · {areaText} {matShort}
              {khaText ? ` · ${khaText}` : ''}
            </text>
          </g>

          {/* ================= ZONA 3: BEBAN (KANAN) ================= */}
          <g
            onClick={() => handleSectionClick('load')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleSectionClick('load');
            }}
          >
            <rect
              x="500"
              y="22"
              width="126"
              height="176"
              rx="10"
              className={
                selectedSection === 'load'
                  ? 'fill-sky-50/90 dark:fill-sky-950/50 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-white/90 dark:fill-[#161D29] stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={selectedSection === 'load' ? '2' : '1.2'}
            />
            <text
              x="563"
              y="42"
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[11px] font-sans font-semibold uppercase"
            >
              Beban
            </text>

            <rect
              x="533"
              y="66"
              width="60"
              height="48"
              rx="6"
              className="fill-slate-100 dark:fill-slate-800"
              stroke={conductorStroke}
              strokeWidth="2"
            />
            <text
              x="563"
              y="94"
              textAnchor="middle"
              className="fill-slate-700 dark:fill-slate-200 text-[12px] font-mono font-bold"
            >
              {mode === 'ac3' ? 'M 3~' : 'LOAD'}
            </text>

            <text
              x="563"
              y="138"
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-sans"
            >
              {mode === 'ac3' ? 'V_beban (L-L)' : 'V_beban'}
            </text>
            <text
              x="563"
              y="158"
              textAnchor="middle"
              fill={isValid ? conductorStroke : undefined}
              className="fill-slate-900 dark:fill-slate-100 text-[16px] font-mono font-bold tabular-nums"
            >
              {loadVText}
            </text>
            <text
              x="563"
              y="180"
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
            >
              V_sumber − ΔV
            </text>
          </g>
        </svg>
      </div>

      {/* Ringkasan Singkat Bawah Diagram */}
      <div className="grid grid-cols-3 gap-2 text-center pt-1">
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">V Sumber</div>
          <div className="text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {sourceVText}
          </div>
        </div>
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Rugi ΔV</div>
          <div
            className="text-xs sm:text-sm font-mono font-bold tabular-nums"
            style={{ color: isValid ? conductorStroke : undefined }}
          >
            {deltaVText} ({deltaVPctText})
          </div>
        </div>
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">V Beban</div>
          <div className="text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {loadVText}
          </div>
        </div>
      </div>

      {selectedSection && (
        <div className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <span>
            {selectedSection === 'source' &&
              `Sumber (${modeTitle}): Tegangan masukan ${sourceVText}.`}
            {selectedSection === 'cable' &&
              `Kabel (${matShort} ${areaText}, ${lengthText}): Mengalirkan arus ${currentText} dengan jatuh tegangan ${deltaVText}${khaText ? ` (${khaText})` : ''}.`}
            {selectedSection === 'load' &&
              `Beban: Tegangan efektif tersisa ${loadVText} setelah dikurangi ΔV.`}
          </span>
          <button
            type="button"
            onClick={() => setSelectedSection(null)}
            className="text-sky-700 dark:text-sky-400 font-medium hover:underline whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}
    </div>
  );
};
