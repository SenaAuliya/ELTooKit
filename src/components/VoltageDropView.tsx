import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Info,
  RotateCcw,
  Share2,
  ShieldAlert,
  XOctagon,
} from 'lucide-react';
import {
  calculateVoltageDrop,
  CONDUCTOR_MATERIALS,
  ConductorMaterial,
  ConductorTemperatureMode,
  formatEngineeringNumber,
  formatVoltageDropSummaryText,
  KHA_SCREENING_DISCLAIMER,
  recommendMinimumCableSize,
  STANDARD_CABLE_SPECS,
  SystemPreset,
  VoltageDropSystemMode,
} from '../core/electricalCalculations';
import { copyTextToClipboard, shareSummaryText } from '../core/shareUtils';
import { ModuleCategory } from '../core/storage';
import { CableRecommendationCard } from './CableRecommendationCard';
import { DiagramSection, VoltageDropDiagram } from './VoltageDropDiagram';

interface VoltageDropViewProps {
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

export const VoltageDropView: React.FC<VoltageDropViewProps> = ({
  activePreset,
  onSaveHistory,
  initialPayload,
}) => {
  const [mode, setMode] = useState<VoltageDropSystemMode>(activePreset.systemMode);
  const [sourceVoltage, setSourceVoltage] = useState<string>(String(activePreset.voltage));
  const [loadCurrent, setLoadCurrent] = useState<string>('16');
  const [cableLength, setCableLength] = useState<string>('30');
  const [crossSection, setCrossSection] = useState<string>('2.5');
  const [material, setMaterial] = useState<ConductorMaterial>('copper');
  const [temperatureMode, setTemperatureMode] =
    useState<ConductorTemperatureMode>('temp_20c');
  const [powerFactor, setPowerFactor] = useState<string>(String(activePreset.defaultCosPhi));
  const [maxDropPercent, setMaxDropPercent] = useState<string>('3');
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'warning';
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (type: 'success' | 'warning', message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ type, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sinkronkan saat preset global diganti dari Beranda
  useEffect(() => {
    if (!initialPayload) {
      setMode(activePreset.systemMode);
      setSourceVoltage(String(activePreset.voltage));
      setPowerFactor(String(activePreset.defaultCosPhi));
    }
  }, [activePreset, initialPayload]);

  // Muat ulang input jika dibuka dari Riwayat
  useEffect(() => {
    if (initialPayload) {
      if (
        initialPayload.mode === 'dc' ||
        initialPayload.mode === 'ac1' ||
        initialPayload.mode === 'ac3'
      ) {
        setMode(initialPayload.mode);
      }
      if (initialPayload.sourceVoltage !== undefined) {
        setSourceVoltage(String(initialPayload.sourceVoltage));
      }
      if (initialPayload.loadCurrent !== undefined) {
        setLoadCurrent(String(initialPayload.loadCurrent));
      }
      if (initialPayload.cableLength !== undefined) {
        setCableLength(String(initialPayload.cableLength));
      }
      if (initialPayload.crossSection !== undefined) {
        setCrossSection(String(initialPayload.crossSection));
      }
      if (initialPayload.material === 'copper' || initialPayload.material === 'aluminum') {
        setMaterial(initialPayload.material);
      }
      if (
        initialPayload.temperatureMode === 'temp_20c' ||
        initialPayload.temperatureMode === 'operating'
      ) {
        setTemperatureMode(initialPayload.temperatureMode);
      }
      if (initialPayload.powerFactor !== undefined) {
        setPowerFactor(String(initialPayload.powerFactor));
      }
    }
  }, [initialPayload]);

  const parsedInput = useMemo(
    () => ({
      mode,
      sourceVoltage: parseFloat(sourceVoltage),
      loadCurrent: parseFloat(loadCurrent),
      cableLength: parseFloat(cableLength),
      crossSection: parseFloat(crossSection),
      material,
      temperatureMode,
      powerFactor: parseFloat(powerFactor),
    }),
    [
      mode,
      sourceVoltage,
      loadCurrent,
      cableLength,
      crossSection,
      material,
      temperatureMode,
      powerFactor,
    ]
  );

  const result = useMemo(() => calculateVoltageDrop(parsedInput), [parsedInput]);

  const recommendation = useMemo(
    () =>
      recommendMinimumCableSize({
        mode,
        sourceVoltage: parsedInput.sourceVoltage,
        loadCurrent: parsedInput.loadCurrent,
        cableLength: parsedInput.cableLength,
        material,
        temperatureMode,
        powerFactor: parsedInput.powerFactor,
        maxDropPercent: parseFloat(maxDropPercent),
      }),
    [mode, parsedInput, material, temperatureMode, maxDropPercent]
  );

  const handleReset = () => {
    setMode(activePreset.systemMode);
    setSourceVoltage(String(activePreset.voltage));
    setLoadCurrent('16');
    setCableLength('30');
    setCrossSection('2.5');
    setMaterial('copper');
    setTemperatureMode('temp_20c');
    setPowerFactor(String(activePreset.defaultCosPhi));
    setMaxDropPercent('3');
  };

  const handleSave = () => {
    if (!result.ok) return;
    const modeLabel = mode === 'dc' ? 'DC' : mode === 'ac1' ? 'AC 1-Fasa' : 'AC 3-Fasa';
    const matLabel = CONDUCTOR_MATERIALS[material].name;
    const tempText = temperatureMode === 'operating' ? '75 °C' : '20 °C';
    const khaNote =
      result.data.ampacity.status === 'exceeded' ? ' · KHA Terlampaui' : '';
    onSaveHistory({
      category: 'voltage_drop',
      moduleTitle: 'Jatuh Tegangan & Kabel',
      title: `${modeLabel} · ${sourceVoltage} V · ${loadCurrent} A · ${cableLength} m`,
      summary: `ΔV = ${formatEngineeringNumber(result.data.voltageDropV, 2)} V (${formatEngineeringNumber(result.data.voltageDropPercent, 2)}%) · ${crossSection} mm² ${matLabel} (${tempText}) · ${result.data.statusLabel}${khaNote}`,
      payload: parsedInput as unknown as Record<string, unknown>,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCopySummary = async () => {
    const summaryRes = formatVoltageDropSummaryText({
      input: parsedInput,
      result,
      recommendation,
    });
    if (!summaryRes.ok) {
      showToast('warning', summaryRes.message);
      return;
    }

    const copied = await copyTextToClipboard(summaryRes.data);
    if (copied) {
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
      showToast('success', 'Ringkasan disalin ke clipboard');
    } else {
      showToast('warning', 'Gagal mengakses clipboard pada perangkat ini.');
    }
  };

  const handleShareSummary = async () => {
    const summaryRes = formatVoltageDropSummaryText({
      input: parsedInput,
      result,
      recommendation,
    });
    if (!summaryRes.ok) {
      showToast('warning', summaryRes.message);
      return;
    }

    const outcome = await shareSummaryText({
      title: 'Ringkasan Perhitungan Voltage Drop',
      text: summaryRes.data,
    });

    if (outcome.status === 'shared') {
      showToast('success', 'Ringkasan berhasil dibagikan.');
    } else if (outcome.status === 'fallback_copied') {
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
      showToast(
        'success',
        'Menu bagikan bawaan tidak tersedia di peramban ini — ringkasan disalin ke clipboard.'
      );
    } else if (outcome.status === 'unsupported') {
      showToast('warning', 'Fitur bagikan maupun clipboard tidak didukung di lingkungan ini.');
    }
  };

  const barWidthPct = result.ok
    ? Math.min(100, (result.data.voltageDropPercent / 8) * 100)
    : 0;

  const handleDiagramSectionSelect = (section: DiagramSection) => {
    const targetId =
      section === 'source'
        ? 'vd-voltage'
        : section === 'cable'
          ? 'vd-area'
          : mode === 'dc'
            ? 'vd-current'
            : 'vd-cosphi';
    const el = document.getElementById(targetId);
    if (el) {
      el.focus();
    }
  };

  const activeCuRho =
    temperatureMode === 'operating'
      ? CONDUCTOR_MATERIALS.copper.rho_operating
      : CONDUCTOR_MATERIALS.copper.rho_20c;
  const activeAlRho =
    temperatureMode === 'operating'
      ? CONDUCTOR_MATERIALS.aluminum.rho_operating
      : CONDUCTOR_MATERIALS.aluminum.rho_20c;

  const currentNum = parseFloat(loadCurrent);
  const crossSectionNum = parseFloat(crossSection);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
            Modul 01 · Analisis Penghantar, Regulasi Tegangan & Screening KHA
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Jatuh Tegangan (Voltage Drop) & Kabel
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
            disabled={!result.ok}
            onClick={handleSave}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
            <span>{savedNotice ? 'Tersimpan' : 'Simpan ke Riwayat'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel Input (Kiri) */}
        <section className="lg:col-span-5 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
          {/* Mode Sistem */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Mode Sistem Kelistrikan
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'dc', label: 'DC' },
                  { id: 'ac1', label: 'AC 1-Fasa' },
                  { id: 'ac3', label: 'AC 3-Fasa' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === opt.id
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tegangan & Arus */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="vd-voltage"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Tegangan Sumber (V)
              </label>
              <input
                id="vd-voltage"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={sourceVoltage}
                onChange={(e) => setSourceVoltage(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.sourceVoltage && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.sourceVoltage}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="vd-current"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Arus Beban (A)
              </label>
              <input
                id="vd-current"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={loadCurrent}
                onChange={(e) => setLoadCurrent(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.loadCurrent && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.loadCurrent}
                </p>
              )}
            </div>
          </div>

          {/* Panjang Kabel & Cos Phi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="vd-length"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Panjang Kabel 1 Arah (m)
              </label>
              <input
                id="vd-length"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={cableLength}
                onChange={(e) => setCableLength(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {!result.ok && result.errors.cableLength && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {result.errors.cableLength}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="vd-cosphi"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Faktor Daya (cos φ)
              </label>
              <input
                id="vd-cosphi"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max="1"
                disabled={mode === 'dc'}
                value={mode === 'dc' ? '1.00' : powerFactor}
                onChange={(e) => setPowerFactor(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {mode === 'dc' ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Mode DC menggunakan faktor 1,00
                </p>
              ) : (
                !result.ok &&
                result.errors.powerFactor && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                    {result.errors.powerFactor}
                  </p>
                )
              )}
            </div>
          </div>

          {/* Material Konduktor & Mode Suhu Resistivitas */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Material Konduktor
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMaterial('copper')}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    material === 'copper'
                      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold">Tembaga (Cu)</div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    ρ = {activeCuRho} Ω·mm²/m
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMaterial('aluminum')}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    material === 'aluminum'
                      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold">Aluminium (Al)</div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    ρ = {activeAlRho} Ω·mm²/m
                  </div>
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Asumsi Suhu Resistivitas (ρ)
                </label>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {temperatureMode === 'operating' ? 'Suhu Beban' : 'Acuan Lab'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTemperatureMode('temp_20c')}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    temperatureMode === 'temp_20c'
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  20 °C (Standar)
                </button>
                <button
                  type="button"
                  onClick={() => setTemperatureMode('operating')}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    temperatureMode === 'operating'
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Kerja (~70–75 °C)
                </button>
              </div>
            </div>
          </div>

          {/* Luas Penampang Manual & Daftar Kabel Standar + KHA */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="vd-area"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Luas Penampang Konduktor (mm²)
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Pilih standar atau ketik manual
              </span>
            </div>
            <input
              id="vd-area"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={crossSection}
              onChange={(e) => setCrossSection(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {!result.ok && result.errors.crossSection && (
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                {result.errors.crossSection}
              </p>
            )}

            <div className="mt-2.5 grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {STANDARD_CABLE_SPECS.map((spec) => {
                const isActive =
                  Number.isFinite(crossSectionNum) &&
                  Math.abs(crossSectionNum - spec.areaMm2) < 0.001;
                const isOverloaded =
                  Number.isFinite(currentNum) &&
                  currentNum > 0 &&
                  currentNum > spec.referenceKhaA;
                return (
                  <button
                    key={spec.areaMm2}
                    type="button"
                    onClick={() => setCrossSection(String(spec.areaMm2))}
                    className={`min-h-[46px] px-2 py-1.5 rounded-lg border text-left transition-colors ${
                      isActive
                        ? isOverloaded
                          ? 'border-amber-600 dark:border-amber-400 bg-amber-600 text-white'
                          : 'border-sky-600 dark:border-sky-400 bg-sky-600 text-white'
                        : isOverloaded
                          ? 'border-amber-300/80 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 text-slate-800 dark:text-slate-200 hover:border-amber-400'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-mono font-semibold tabular-nums leading-tight">
                      {spec.areaMm2} mm²
                    </div>
                    <div
                      className={`text-[10px] font-mono tabular-nums leading-tight mt-0.5 ${
                        isActive
                          ? 'text-white/90'
                          : isOverloaded
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      ~{spec.referenceKhaA} A
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Panel Output (Kanan) */}
        <section className="lg:col-span-7 space-y-5">
          {/* Diagram Visual Interaktif */}
          <VoltageDropDiagram
            mode={mode}
            frequencyHz={activePreset.frequencyHz}
            sourceVoltage={parsedInput.sourceVoltage}
            deltaV={result.ok ? result.data.voltageDropV : null}
            deltaVPercent={result.ok ? result.data.voltageDropPercent : null}
            vLoad={result.ok ? result.data.receivingVoltageV : null}
            current={parsedInput.loadCurrent}
            length={parsedInput.cableLength}
            area={parsedInput.crossSection}
            material={material}
            temperatureMode={temperatureMode}
            resistivityUsed={result.ok ? result.data.resistivityUsed : null}
            referenceKhaA={result.ok ? result.data.ampacity.referenceKhaA : null}
            ampacityStatus={result.ok ? result.data.ampacity.status : null}
            cosPhi={parsedInput.powerFactor}
            status={result.ok ? result.data.status : null}
            isValid={result.ok}
            onSelectSection={handleDiagramSectionSelect}
          />

          {!result.ok ? (
            <div className="bg-white dark:bg-[#131822] border border-rose-300 dark:border-rose-800 rounded-2xl p-6 text-sm text-rose-700 dark:text-rose-300">
              <div className="font-semibold mb-1">Input Tidak Valid</div>
              <p>{result.message}</p>
            </div>
          ) : (
            <>
              {/* Kartu 1: Hasil Jatuh Tegangan & Batas Toleransi ΔV% */}
              <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Status Toleransi Jatuh Tegangan (ΔV%)
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      {result.data.status === 'safe' && (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                            {result.data.statusLabel}
                          </span>
                        </>
                      )}
                      {result.data.status === 'warning' && (
                        <>
                          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="text-base font-bold text-amber-700 dark:text-amber-400">
                            {result.data.statusLabel}
                          </span>
                        </>
                      )}
                      {result.data.status === 'critical' && (
                        <>
                          <XOctagon className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                          <span className="text-base font-bold text-rose-700 dark:text-rose-400">
                            {result.data.statusLabel}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                    <div>{result.data.formulaText}</div>
                    <div className="mt-0.5">
                      ρ = {result.data.resistivityUsed} Ω·mm²/m (
                      {result.data.temperatureMode === 'operating' ? '~70–75 °C' : '20 °C'})
                    </div>
                  </div>
                </div>

                {/* Angka Utama */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Jatuh Tegangan
                    </div>
                    <div className="text-2xl md:text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {formatEngineeringNumber(result.data.voltageDropV, 2)}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">
                        V
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Persentase (ΔV%)
                    </div>
                    <div
                      className={`text-2xl md:text-3xl font-mono font-bold tabular-nums mt-1 ${
                        result.data.status === 'safe'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : result.data.status === 'warning'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {formatEngineeringNumber(result.data.voltageDropPercent, 2)}
                      <span className="text-xs font-normal ml-0.5">%</span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Tegangan di Beban
                    </div>
                    <div className="text-xl md:text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {formatEngineeringNumber(result.data.receivingVoltageV, 2)}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">
                        V
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Rugi Daya Kabel
                    </div>
                    <div className="text-xl md:text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {formatEngineeringNumber(result.data.powerLossW, 1)}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">
                        W
                      </span>
                    </div>
                  </div>
                </div>

                {/* Skala Visual Batas 3% & 5% */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span>0%</span>
                    <span>Batas Ideal 3%</span>
                    <span>Batas Maks 5%</span>
                    <span>8%+</span>
                  </div>
                  <div className="relative h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        result.data.status === 'safe'
                          ? 'bg-emerald-500'
                          : result.data.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${barWidthPct}%` }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-400 dark:bg-slate-500"
                      style={{ left: '37.5%' }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-600 dark:bg-slate-300"
                      style={{ left: '62.5%' }}
                    />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pt-1 leading-relaxed">
                    {result.data.statusDetail}
                  </p>
                </div>
              </div>

              {/* Kartu 2: Evaluasi Kapasitas Arus (KHA) Terpisah */}
              <div
                className={`rounded-2xl border p-5 md:p-6 space-y-3 ${
                  result.data.ampacity.status === 'exceeded'
                    ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800'
                    : 'bg-white dark:bg-[#131822] border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {result.data.ampacity.status === 'exceeded' ? (
                      <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
                    ) : result.data.ampacity.status === 'within' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Info className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                    )}
                    <h2
                      className={`text-sm font-bold ${
                        result.data.ampacity.status === 'exceeded'
                          ? 'text-amber-900 dark:text-amber-200'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {result.data.ampacity.warningTitle}
                    </h2>
                  </div>

                  {result.data.ampacity.referenceKhaA !== null &&
                    result.data.ampacity.utilizationPercent !== null && (
                      <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                        Beban {formatEngineeringNumber(parsedInput.loadCurrent, 1)} A / ~
                        {result.data.ampacity.referenceKhaA} A (
                        {formatEngineeringNumber(result.data.ampacity.utilizationPercent, 0)}%)
                      </span>
                    )}
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {result.data.ampacity.warningMessage}
                </p>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800 leading-relaxed">
                  Catatan: {KHA_SCREENING_DISCLAIMER}
                </p>
              </div>

              {/* Kartu 3: Detail Teknis Penghantar */}
              <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Parameter Teknis Penghantar
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Resistansi 1 Penghantar (R)
                    </div>
                    <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {formatEngineeringNumber(result.data.singleCoreResistanceOhm, 4)} Ω
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Penampang Teoritis (ΔV ≤ 3%)
                    </div>
                    <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {formatEngineeringNumber(result.data.recommendedMinCrossSectionMm2, 2)} mm²
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Kartu 4: Rekomendasi Ukuran Kabel Minimum (Terintegrasi & Selalu Sinkron) */}
          <CableRecommendationCard
            maxDropPercentInput={maxDropPercent}
            onChangeMaxDropPercent={setMaxDropPercent}
            recommendation={recommendation}
            currentCrossSection={crossSectionNum}
            onApplySize={(areaMm2) => setCrossSection(String(areaMm2))}
          />

          {/* Kartu 5: Aksi Salin Ringkasan & Bagikan */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Ekspor Ringkasan Lapangan
              </div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                Salin atau bagikan hasil ΔV% beserta rekomendasi ukuran kabel dalam format teks rapi.
              </div>
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {copiedNotice ? (
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                )}
                <span>{copiedNotice ? 'Disalin' : 'Salin Ringkasan'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareSummary}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span>Bagikan</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Snackbar / Toast Umpan Balik */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-18 md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-50 px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2.5 text-xs font-medium transition-opacity ${
            toast.type === 'success'
              ? 'bg-slate-900 dark:bg-slate-800 border-slate-700 text-white'
              : 'bg-amber-50 dark:bg-amber-950 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          )}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}
    </div>
  );
};
