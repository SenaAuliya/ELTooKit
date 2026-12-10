import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Check, RotateCcw } from 'lucide-react';
import {
  calculatePowerFactorCorrection,
  calculateThreePhasePower,
  CapacitorConnectionType,
  formatEngineeringNumber,
  SystemPreset,
  ThreePhaseInputMode,
} from '../core/electricalCalculations';
import { ModuleCategory } from '../core/storage';

interface ThreePhasePowerViewProps {
  activePreset: SystemPreset;
  onSaveHistory: (record: {
    category: ModuleCategory;
    moduleTitle: string;
    title: string;
    summary: string;
    payload: Record<string, unknown>;
  }) => void;
  initialPayload?: Record<string, unknown> | null;
}

export const ThreePhasePowerView: React.FC<ThreePhasePowerViewProps> = ({
  activePreset,
  onSaveHistory,
  initialPayload,
}) => {
  const [subTab, setSubTab] = useState<'power' | 'pfc'>('power');

  // State Bagian A: Analisis Daya 3-Fasa
  const [inputMode, setInputMode] = useState<ThreePhaseInputMode>('vi_cosphi');
  const [lineVoltage, setLineVoltage] = useState<string>(
    activePreset.systemMode === 'ac3' ? String(activePreset.voltage) : '380'
  );
  const [lineCurrent, setLineCurrent] = useState<string>('50');
  const [cosPhi, setCosPhi] = useState<string>('0.8');
  const [directActiveP, setDirectActiveP] = useState<string>('26.33');
  const [directApparentS, setDirectApparentS] = useState<string>('32.91');

  // State Bagian B: Perbaikan Faktor Daya
  const [pfcPowerKw, setPfcPowerKw] = useState<string>('100');
  const [pfcVoltageV, setPfcVoltageV] = useState<string>(
    activePreset.systemMode === 'ac3' ? String(activePreset.voltage) : '380'
  );
  const [pfcFreqHz, setPfcFreqHz] = useState<string>(String(activePreset.frequencyHz));
  const [initialCosPhi, setInitialCosPhi] = useState<string>('0.7');
  const [targetCosPhi, setTargetCosPhi] = useState<string>('0.95');
  const [capConnection, setCapConnection] = useState<CapacitorConnectionType>('delta');

  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!initialPayload) {
      const v3p = activePreset.systemMode === 'ac3' ? String(activePreset.voltage) : '380';
      setLineVoltage(v3p);
      setPfcVoltageV(v3p);
      setPfcFreqHz(String(activePreset.frequencyHz));
    }
  }, [activePreset, initialPayload]);

  useEffect(() => {
    if (initialPayload) {
      if (initialPayload.subTab === 'pfc') {
        setSubTab('pfc');
        if (initialPayload.activePowerKw !== undefined)
          setPfcPowerKw(String(initialPayload.activePowerKw));
        if (initialPayload.lineVoltageV !== undefined)
          setPfcVoltageV(String(initialPayload.lineVoltageV));
        if (initialPayload.frequencyHz !== undefined)
          setPfcFreqHz(String(initialPayload.frequencyHz));
        if (initialPayload.initialCosPhi !== undefined)
          setInitialCosPhi(String(initialPayload.initialCosPhi));
        if (initialPayload.targetCosPhi !== undefined)
          setTargetCosPhi(String(initialPayload.targetCosPhi));
        if (initialPayload.connection === 'delta' || initialPayload.connection === 'star')
          setCapConnection(initialPayload.connection);
      } else {
        setSubTab('power');
        if (initialPayload.inputMode === 'vi_cosphi' || initialPayload.inputMode === 'ps_direct') {
          setInputMode(initialPayload.inputMode);
        }
        if (initialPayload.lineVoltageV !== undefined)
          setLineVoltage(String(initialPayload.lineVoltageV));
        if (initialPayload.lineCurrentA !== undefined)
          setLineCurrent(String(initialPayload.lineCurrentA));
        if (initialPayload.cosPhi !== undefined) setCosPhi(String(initialPayload.cosPhi));
        if (initialPayload.activePowerKw !== undefined)
          setDirectActiveP(String(initialPayload.activePowerKw));
        if (initialPayload.apparentPowerKva !== undefined)
          setDirectApparentS(String(initialPayload.apparentPowerKva));
      }
    }
  }, [initialPayload]);

  const powerInput = useMemo(
    () => ({
      inputMode,
      lineVoltageV: parseFloat(lineVoltage),
      lineCurrentA: parseFloat(lineCurrent),
      cosPhi: parseFloat(cosPhi),
      activePowerKw: parseFloat(directActiveP),
      apparentPowerKva: parseFloat(directApparentS),
    }),
    [inputMode, lineVoltage, lineCurrent, cosPhi, directActiveP, directApparentS]
  );

  const powerResult = useMemo(() => calculateThreePhasePower(powerInput), [powerInput]);

  const pfcInput = useMemo(
    () => ({
      activePowerKw: parseFloat(pfcPowerKw),
      lineVoltageV: parseFloat(pfcVoltageV),
      frequencyHz: parseFloat(pfcFreqHz),
      initialCosPhi: parseFloat(initialCosPhi),
      targetCosPhi: parseFloat(targetCosPhi),
      connection: capConnection,
    }),
    [pfcPowerKw, pfcVoltageV, pfcFreqHz, initialCosPhi, targetCosPhi, capConnection]
  );

  const pfcResult = useMemo(() => calculatePowerFactorCorrection(pfcInput), [pfcInput]);

  const handleSave = () => {
    if (subTab === 'power' && powerResult.ok) {
      onSaveHistory({
        category: 'three_phase',
        moduleTitle: 'Daya 3-Fasa',
        title: `V_L ${lineVoltage} V · I_L ${formatEngineeringNumber(powerResult.data.lineCurrentA, 1)} A · cos φ ${formatEngineeringNumber(powerResult.data.cosPhi, 2)}`,
        summary: `P = ${formatEngineeringNumber(powerResult.data.activePowerKw, 2)} kW · Q = ${formatEngineeringNumber(powerResult.data.reactivePowerKvar, 2)} kVAR · S = ${formatEngineeringNumber(powerResult.data.apparentPowerKva, 2)} kVA`,
        payload: { subTab: 'power', ...powerInput },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } else if (subTab === 'pfc' && pfcResult.ok) {
      onSaveHistory({
        category: 'pfc',
        moduleTitle: 'Perbaikan Faktor Daya',
        title: `P ${pfcPowerKw} kW · cos φ ${initialCosPhi} → ${targetCosPhi} (${capConnection === 'delta' ? 'Delta' : 'Star'})`,
        summary: `Qc = ${formatEngineeringNumber(pfcResult.data.requiredQcKvar, 2)} kVAR · C = ${formatEngineeringNumber(pfcResult.data.capacitancePerBranchUf, 2)} μF/lengan`,
        payload: { subTab: 'pfc', ...pfcInput },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  const handleReset = () => {
    if (subTab === 'power') {
      setInputMode('vi_cosphi');
      setLineVoltage('380');
      setLineCurrent('50');
      setCosPhi('0.8');
      setDirectActiveP('26.33');
      setDirectApparentS('32.91');
    } else {
      setPfcPowerKw('100');
      setPfcVoltageV('380');
      setPfcFreqHz(String(activePreset.frequencyHz));
      setInitialCosPhi('0.7');
      setTargetCosPhi('0.95');
      setCapConnection('delta');
    }
  };

  // Geometri Segitiga Daya SVG
  const triangleCoords = useMemo(() => {
    if (!powerResult.ok) return null;
    const p = powerResult.data.activePowerKw;
    const q = powerResult.data.reactivePowerKvar;
    const maxDim = Math.max(p, q, 1);
    const scale = 150 / maxDim;
    const x0 = 36;
    const y0 = 185;
    const px = x0 + Math.max(24, p * scale);
    const qy = y0 - Math.max(12, q * scale);
    return { x0, y0, px, qy };
  }, [powerResult]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
            Modul 02 · Sistem Tenaga 3-Fasa & Kompensasi Reaktif
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Daya 3-Fasa & Faktor Daya
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={subTab === 'power' ? !powerResult.ok : !pfcResult.ok}
            onClick={handleSave}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
            <span>{savedNotice ? 'Tersimpan' : 'Simpan ke Riwayat'}</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigasi Segmented */}
      <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('power')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            subTab === 'power'
              ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Daya 3-Fasa (P, Q, S, cos φ)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('pfc')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            subTab === 'pfc'
              ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Perbaikan Faktor Daya (Qc & µF)
        </button>
      </div>

      {subTab === 'power' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Input Daya 3-Fasa */}
          <section className="lg:col-span-5 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Metode Perhitungan
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setInputMode('vi_cosphi')}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    inputMode === 'vi_cosphi'
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Dari V_L, I_L & cos φ
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('ps_direct')}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    inputMode === 'ps_direct'
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Dari P (kW) & S (kVA)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="tp-vl"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Tegangan Line-to-Line V_L (V)
              </label>
              <input
                id="tp-vl"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={lineVoltage}
                onChange={(e) => setLineVoltage(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!powerResult.ok && powerResult.errors.lineVoltageV && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {powerResult.errors.lineVoltageV}
                </p>
              )}
            </div>

            {inputMode === 'vi_cosphi' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tp-il"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Arus Saluran I_L (A)
                  </label>
                  <input
                    id="tp-il"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={lineCurrent}
                    onChange={(e) => setLineCurrent(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {!powerResult.ok && powerResult.errors.lineCurrentA && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                      {powerResult.errors.lineCurrentA}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="tp-cosphi"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Faktor Daya (cos φ)
                  </label>
                  <input
                    id="tp-cosphi"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    max="1"
                    value={cosPhi}
                    onChange={(e) => setCosPhi(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {!powerResult.ok && powerResult.errors.cosPhi && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                      {powerResult.errors.cosPhi}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tp-p"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Daya Aktif P (kW)
                  </label>
                  <input
                    id="tp-p"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={directActiveP}
                    onChange={(e) => setDirectActiveP(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {!powerResult.ok && powerResult.errors.activePowerKw && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                      {powerResult.errors.activePowerKw}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="tp-s"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Daya Semu S (kVA)
                  </label>
                  <input
                    id="tp-s"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={directApparentS}
                    onChange={(e) => setDirectApparentS(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {!powerResult.ok && powerResult.errors.apparentPowerKva && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                      {powerResult.errors.apparentPowerKva}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400 space-y-1">
              <div>S = (√3 × V_L × I_L) / 1000 [kVA]</div>
              <div>P = S × cos φ [kW] · Q = S × sin φ [kVAR]</div>
            </div>
          </section>

          {/* Output Daya 3-Fasa & Segitiga Daya */}
          <section className="lg:col-span-7 space-y-5">
            {!powerResult.ok ? (
              <div className="bg-white dark:bg-[#131822] border border-rose-300 dark:border-rose-800 rounded-2xl p-6 text-sm text-rose-700 dark:text-rose-300">
                <div className="font-semibold mb-1">Input Tidak Valid</div>
                <p>{powerResult.message}</p>
              </div>
            ) : (
              <>
                <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Daya Aktif (P)
                      </div>
                      <div className="text-2xl font-mono font-bold tabular-nums text-sky-700 dark:text-sky-400 mt-1">
                        {formatEngineeringNumber(powerResult.data.activePowerKw, 2)}
                        <span className="text-xs font-normal text-slate-500 ml-1">kW</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Daya Reaktif (Q)
                      </div>
                      <div className="text-2xl font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400 mt-1">
                        {formatEngineeringNumber(powerResult.data.reactivePowerKvar, 2)}
                        <span className="text-xs font-normal text-slate-500 ml-1">kVAR</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Daya Semu (S)
                      </div>
                      <div className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                        {formatEngineeringNumber(powerResult.data.apparentPowerKva, 2)}
                        <span className="text-xs font-normal text-slate-500 ml-1">kVA</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Faktor Daya (cos φ)
                      </div>
                      <div className="text-2xl font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                        {formatEngineeringNumber(powerResult.data.cosPhi, 3)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3 text-xs font-mono text-slate-600 dark:text-slate-300">
                    <div>
                      Sudut Fasa φ:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatEngineeringNumber(powerResult.data.phaseAngleDeg, 2)}°
                      </strong>
                    </div>
                    <div>
                      sin φ:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatEngineeringNumber(powerResult.data.sinPhi, 3)}
                      </strong>
                    </div>
                    <div>
                      Arus I_L:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatEngineeringNumber(powerResult.data.lineCurrentA, 2)} A
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Diagram Segitiga Daya SVG */}
                {triangleCoords && (
                  <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Visualisasi Segitiga Daya (Power Triangle)
                      </h2>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        S² = P² + Q²
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 320 215"
                      className="w-full max-w-md mx-auto h-auto"
                      role="img"
                      aria-label="Diagram Segitiga Daya P, Q, dan S"
                    >
                      {/* Sisi P (Horizontal) */}
                      <line
                        x1={triangleCoords.x0}
                        y1={triangleCoords.y0}
                        x2={triangleCoords.px}
                        y2={triangleCoords.y0}
                        stroke="#0284C7"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      {/* Sisi Q (Vertikal) */}
                      <line
                        x1={triangleCoords.px}
                        y1={triangleCoords.y0}
                        x2={triangleCoords.px}
                        y2={triangleCoords.qy}
                        stroke="#D97706"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      {/* Sisi S (Hipotenusa) */}
                      <line
                        x1={triangleCoords.x0}
                        y1={triangleCoords.y0}
                        x2={triangleCoords.px}
                        y2={triangleCoords.qy}
                        stroke="currentColor"
                        className="text-slate-800 dark:text-slate-200"
                        strokeWidth="2.5"
                        strokeDasharray="5 3"
                      />
                      {/* Sudut siku-siku */}
                      <polyline
                        points={`${triangleCoords.px - 10},${triangleCoords.y0} ${triangleCoords.px - 10},${triangleCoords.y0 - 10} ${triangleCoords.px},${triangleCoords.y0 - 10}`}
                        fill="none"
                        stroke="#94A3B8"
                        strokeWidth="1.2"
                      />
                      {/* Label P */}
                      <text
                        x={(triangleCoords.x0 + triangleCoords.px) / 2}
                        y={triangleCoords.y0 + 18}
                        textAnchor="middle"
                        className="fill-sky-700 dark:fill-sky-400 text-[11px] font-mono font-semibold"
                      >
                        P = {formatEngineeringNumber(powerResult.data.activePowerKw, 2)} kW
                      </text>
                      {/* Label Q */}
                      <text
                        x={triangleCoords.px + 8}
                        y={(triangleCoords.y0 + triangleCoords.qy) / 2}
                        className="fill-amber-700 dark:fill-amber-400 text-[11px] font-mono font-semibold"
                      >
                        Q = {formatEngineeringNumber(powerResult.data.reactivePowerKvar, 2)} kVAR
                      </text>
                      {/* Label S */}
                      <text
                        x={(triangleCoords.x0 + triangleCoords.px) / 2 - 12}
                        y={(triangleCoords.y0 + triangleCoords.qy) / 2 - 10}
                        textAnchor="end"
                        className="fill-slate-800 dark:fill-slate-200 text-[11px] font-mono font-semibold"
                      >
                        S = {formatEngineeringNumber(powerResult.data.apparentPowerKva, 2)} kVA
                      </text>
                      {/* Label Sudut Phi */}
                      <text
                        x={triangleCoords.x0 + 22}
                        y={triangleCoords.y0 - 8}
                        className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono"
                      >
                        φ={formatEngineeringNumber(powerResult.data.phaseAngleDeg, 1)}°
                      </text>
                    </svg>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      ) : (
        /* Sub-Tab B: Perbaikan Faktor Daya */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pfc-p"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Daya Aktif Beban P (kW)
                </label>
                <input
                  id="pfc-p"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={pfcPowerKw}
                  onChange={(e) => setPfcPowerKw(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {!pfcResult.ok && pfcResult.errors.activePowerKw && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                    {pfcResult.errors.activePowerKw}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pfc-v"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Tegangan Line V_L (V)
                </label>
                <input
                  id="pfc-v"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={pfcVoltageV}
                  onChange={(e) => setPfcVoltageV(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {!pfcResult.ok && pfcResult.errors.lineVoltageV && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                    {pfcResult.errors.lineVoltageV}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="pfc-c1"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  cos φ Awal
                </label>
                <input
                  id="pfc-c1"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max="0.99"
                  value={initialCosPhi}
                  onChange={(e) => setInitialCosPhi(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {!pfcResult.ok && pfcResult.errors.initialCosPhi && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                    {pfcResult.errors.initialCosPhi}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pfc-c2"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  cos φ Target
                </label>
                <input
                  id="pfc-c2"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.02"
                  max="1"
                  value={targetCosPhi}
                  onChange={(e) => setTargetCosPhi(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {!pfcResult.ok && pfcResult.errors.targetCosPhi && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                    {pfcResult.errors.targetCosPhi}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pfc-f"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Frekuensi (Hz)
                </label>
                <input
                  id="pfc-f"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="1"
                  value={pfcFreqHz}
                  onChange={(e) => setPfcFreqHz(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {!pfcResult.ok && pfcResult.errors.frequencyHz && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                    {pfcResult.errors.frequencyHz}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Koneksi Kapasitor Bank 3-Fasa
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCapConnection('delta')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    capConnection === 'delta'
                      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Delta (Δ) — Standar 380V
                </button>
                <button
                  type="button"
                  onClick={() => setCapConnection('star')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    capConnection === 'star'
                      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Star (Y) — Tegangan Fasa
                </button>
              </div>
            </div>
          </section>

          <section className="lg:col-span-7 space-y-5">
            {!pfcResult.ok ? (
              <div className="bg-white dark:bg-[#131822] border border-rose-300 dark:border-rose-800 rounded-2xl p-6 text-sm text-rose-700 dark:text-rose-300">
                <div className="font-semibold mb-1">Input Tidak Valid</div>
                <p>{pfcResult.message}</p>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Kebutuhan Daya Reaktif Kapasitor (Qc)
                    </div>
                    <div className="text-3xl font-mono font-bold tabular-nums text-sky-700 dark:text-sky-400 mt-1">
                      {formatEngineeringNumber(pfcResult.data.requiredQcKvar, 2)}
                      <span className="text-sm font-normal text-slate-500 ml-1.5">kVAR</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Estimasi Kapasitansi ({capConnection === 'delta' ? 'Per Lengan Δ' : 'Per Lengan Y'})
                    </div>
                    <div className="text-3xl font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                      {formatEngineeringNumber(pfcResult.data.capacitancePerBranchUf, 2)}
                      <span className="text-sm font-normal text-slate-500 ml-1.5">µF</span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      Total 3 lengan: {formatEngineeringNumber(pfcResult.data.totalThreePhaseCapacitanceUf, 2)} µF
                    </div>
                  </div>
                </div>

                {/* Tabel Perbandingan Sebelum & Sesudah Kompensasi */}
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                    Perbandingan Sebelum & Sesudah Kompensasi
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs md:text-sm text-left">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2 pr-4 font-medium">Parameter</th>
                          <th className="py-2 px-3 font-medium">Sebelum (cos φ₁)</th>
                          <th className="py-2 pl-3 font-medium">Sesudah (cos φ₂)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                        <tr>
                          <td className="py-2.5 pr-4 font-sans text-slate-600 dark:text-slate-300">
                            Daya Reaktif (Q)
                          </td>
                          <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">
                            {formatEngineeringNumber(pfcResult.data.initialReactiveKvar, 2)} kVAR
                          </td>
                          <td className="py-2.5 pl-3 text-emerald-700 dark:text-emerald-400 font-semibold">
                            {formatEngineeringNumber(pfcResult.data.targetReactiveKvar, 2)} kVAR
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 pr-4 font-sans text-slate-600 dark:text-slate-300">
                            Daya Semu (S)
                          </td>
                          <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">
                            {formatEngineeringNumber(pfcResult.data.initialApparentKva, 2)} kVA
                          </td>
                          <td className="py-2.5 pl-3 text-emerald-700 dark:text-emerald-400 font-semibold">
                            {formatEngineeringNumber(pfcResult.data.targetApparentKva, 2)} kVA
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 pr-4 font-sans text-slate-600 dark:text-slate-300">
                            Arus Saluran (I_L)
                          </td>
                          <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">
                            {formatEngineeringNumber(pfcResult.data.initialCurrentA, 2)} A
                          </td>
                          <td className="py-2.5 pl-3 text-emerald-700 dark:text-emerald-400 font-semibold">
                            {formatEngineeringNumber(pfcResult.data.targetCurrentA, 2)} A (−
                            {formatEngineeringNumber(pfcResult.data.currentReductionPercent, 1)}%)
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
