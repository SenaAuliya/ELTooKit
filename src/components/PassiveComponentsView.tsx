import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Check, RotateCcw } from 'lucide-react';
import {
  calculateIdealTransformer,
  calculatePassiveFilter,
  calculateReactanceAndResonance,
  calculateResistorColorCode,
  CapacitanceUnit,
  DIGIT_COLORS,
  FIRST_DIGIT_COLORS,
  formatEngineeringNumber,
  formatOhms,
  FrequencyUnit,
  InductanceUnit,
  MULTIPLIER_COLORS,
  PassiveFilterFamily,
  PassiveFilterTopology,
  RESISTOR_COLOR_TABLE,
  ResistanceUnit,
  ResistorBandCount,
  ResistorColorKey,
  TEMP_COEFF_COLORS,
  TOLERANCE_COLORS,
  TransformerSolveTarget,
} from '../core/electricalCalculations';
import { ModuleCategory } from '../core/storage';
import { DeviceBuildGuidePanel } from './DeviceBuildGuidePanel';
import { PassiveFilterCalculatorPanel } from './PassiveFilterCalculatorPanel';
import { TransformerCalculatorPanel } from './TransformerCalculatorPanel';

interface PassiveComponentsViewProps {
  onSaveHistory: (record: {
    category: ModuleCategory;
    moduleTitle: string;
    title: string;
    summary: string;
    payload: Record<string, unknown>;
  }) => void;
  initialPayload?: Record<string, unknown> | null;
}

type PassiveSubTab = 'resistor' | 'reactance' | 'transformer' | 'filter' | 'guide';

export const PassiveComponentsView: React.FC<PassiveComponentsViewProps> = ({
  onSaveHistory,
  initialPayload,
}) => {
  const [subTab, setSubTab] = useState<PassiveSubTab>('resistor');

  // State Resistor
  const [bandCount, setBandCount] = useState<ResistorBandCount>(4);
  const [bands, setBands] = useState<ResistorColorKey[]>([
    'red',
    'violet',
    'orange',
    'gold',
    'brown',
    'blue',
  ]);
  const [activeBandIndex, setActiveBandIndex] = useState<number>(0);

  // State Reaktansi & Resonansi LC
  const [inductanceValue, setInductanceValue] = useState<string>('10');
  const [inductanceUnit, setInductanceUnit] = useState<InductanceUnit>('mH');
  const [capacitanceValue, setCapacitanceValue] = useState<string>('10');
  const [capacitanceUnit, setCapacitanceUnit] = useState<CapacitanceUnit>('uF');
  const [frequencyValue, setFrequencyValue] = useState<string>('500');
  const [frequencyUnit, setFrequencyUnit] = useState<FrequencyUnit>('Hz');

  // State Transformator Ideal
  const [trafoSolveTarget, setTrafoSolveTarget] = useState<TransformerSolveTarget>('find_v2_i2');
  const [trafoV1, setTrafoV1] = useState<string>('220');
  const [trafoV2, setTrafoV2] = useState<string>('24');
  const [trafoN1, setTrafoN1] = useState<string>('1100');
  const [trafoN2, setTrafoN2] = useState<string>('120');
  const [trafoI1, setTrafoI1] = useState<string>('0.5');
  const [trafoI2, setTrafoI2] = useState<string>('4.58');

  // State Filter Pasif RC & RL
  const [filterFamily, setFilterFamily] = useState<PassiveFilterFamily>('rc');
  const [filterTopology, setFilterTopology] = useState<PassiveFilterTopology>('low_pass');
  const [filterResistanceValue, setFilterResistanceValue] = useState<string>('1');
  const [filterResistanceUnit, setFilterResistanceUnit] = useState<ResistanceUnit>('kOhm');
  const [filterCapacitanceValue, setFilterCapacitanceValue] = useState<string>('100');
  const [filterCapacitanceUnit, setFilterCapacitanceUnit] = useState<CapacitanceUnit>('nF');
  const [filterInductanceValue, setFilterInductanceValue] = useState<string>('10');
  const [filterInductanceUnit, setFilterInductanceUnit] = useState<InductanceUnit>('mH');

  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (initialPayload) {
      if (initialPayload.subTab === 'reactance') {
        setSubTab('reactance');
        if (initialPayload.inductanceValue !== undefined)
          setInductanceValue(String(initialPayload.inductanceValue));
        if (initialPayload.inductanceUnit)
          setInductanceUnit(initialPayload.inductanceUnit as InductanceUnit);
        if (initialPayload.capacitanceValue !== undefined)
          setCapacitanceValue(String(initialPayload.capacitanceValue));
        if (initialPayload.capacitanceUnit)
          setCapacitanceUnit(initialPayload.capacitanceUnit as CapacitanceUnit);
        if (initialPayload.frequencyValue !== undefined)
          setFrequencyValue(String(initialPayload.frequencyValue));
        if (initialPayload.frequencyUnit)
          setFrequencyUnit(initialPayload.frequencyUnit as FrequencyUnit);
      } else if (initialPayload.subTab === 'resistor') {
        setSubTab('resistor');
        if (
          initialPayload.bandCount === 4 ||
          initialPayload.bandCount === 5 ||
          initialPayload.bandCount === 6
        ) {
          setBandCount(initialPayload.bandCount);
        }
        if (Array.isArray(initialPayload.bands)) {
          setBands(initialPayload.bands as ResistorColorKey[]);
        }
      } else if (initialPayload.subTab === 'transformer') {
        setSubTab('transformer');
        if (initialPayload.solveTarget)
          setTrafoSolveTarget(initialPayload.solveTarget as TransformerSolveTarget);
        if (initialPayload.primaryVoltageV !== undefined)
          setTrafoV1(String(initialPayload.primaryVoltageV));
        if (initialPayload.secondaryVoltageV !== undefined)
          setTrafoV2(String(initialPayload.secondaryVoltageV));
        if (initialPayload.primaryTurns !== undefined)
          setTrafoN1(String(initialPayload.primaryTurns));
        if (initialPayload.secondaryTurns !== undefined)
          setTrafoN2(String(initialPayload.secondaryTurns));
        if (initialPayload.primaryCurrentA !== undefined)
          setTrafoI1(String(initialPayload.primaryCurrentA));
        if (initialPayload.secondaryCurrentA !== undefined)
          setTrafoI2(String(initialPayload.secondaryCurrentA));
      } else if (initialPayload.subTab === 'filter') {
        setSubTab('filter');
        if (initialPayload.filterFamily)
          setFilterFamily(initialPayload.filterFamily as PassiveFilterFamily);
        if (initialPayload.topology)
          setFilterTopology(initialPayload.topology as PassiveFilterTopology);
        if (initialPayload.resistanceValue !== undefined)
          setFilterResistanceValue(String(initialPayload.resistanceValue));
        if (initialPayload.resistanceUnit)
          setFilterResistanceUnit(initialPayload.resistanceUnit as ResistanceUnit);
        if (initialPayload.capacitanceValue !== undefined)
          setFilterCapacitanceValue(String(initialPayload.capacitanceValue));
        if (initialPayload.capacitanceUnit)
          setFilterCapacitanceUnit(initialPayload.capacitanceUnit as CapacitanceUnit);
        if (initialPayload.inductanceValue !== undefined)
          setFilterInductanceValue(String(initialPayload.inductanceValue));
        if (initialPayload.inductanceUnit)
          setFilterInductanceUnit(initialPayload.inductanceUnit as InductanceUnit);
      } else if (initialPayload.subTab === 'guide') {
        setSubTab('guide');
      }
    }
  }, [initialPayload]);

  const handleBandCountChange = (count: ResistorBandCount) => {
    setBandCount(count);
    if (activeBandIndex >= count) setActiveBandIndex(0);
    // Pastikan nilai default gelang valid saat berpindah dari 4 -> 5/6 gelang
    if (count === 4) {
      setBands(['red', 'violet', 'orange', 'gold', 'brown', 'blue']);
    } else {
      setBands(['brown', 'black', 'black', 'red', 'brown', 'blue']);
    }
  };

  const activeBandsSlice = useMemo(() => bands.slice(0, bandCount), [bands, bandCount]);

  const resistorResult = useMemo(
    () => calculateResistorColorCode({ bandCount, bands: activeBandsSlice }),
    [bandCount, activeBandsSlice]
  );

  const reactanceInput = useMemo(
    () => ({
      inductanceValue: parseFloat(inductanceValue),
      inductanceUnit,
      capacitanceValue: parseFloat(capacitanceValue),
      capacitanceUnit,
      frequencyValue: parseFloat(frequencyValue),
      frequencyUnit,
    }),
    [
      inductanceValue,
      inductanceUnit,
      capacitanceValue,
      capacitanceUnit,
      frequencyValue,
      frequencyUnit,
    ]
  );

  const reactanceResult = useMemo(
    () => calculateReactanceAndResonance(reactanceInput),
    [reactanceInput]
  );

  const transformerInput = useMemo(
    () => ({
      solveTarget: trafoSolveTarget,
      primaryVoltageV: parseFloat(trafoV1),
      secondaryVoltageV: parseFloat(trafoV2),
      primaryTurns: parseFloat(trafoN1),
      secondaryTurns: parseFloat(trafoN2),
      primaryCurrentA: parseFloat(trafoI1),
      secondaryCurrentA: parseFloat(trafoI2),
    }),
    [trafoSolveTarget, trafoV1, trafoV2, trafoN1, trafoN2, trafoI1, trafoI2]
  );

  const transformerResult = useMemo(
    () => calculateIdealTransformer(transformerInput),
    [transformerInput]
  );

  const filterInput = useMemo(
    () => ({
      filterFamily,
      topology: filterTopology,
      resistanceValue: parseFloat(filterResistanceValue),
      resistanceUnit: filterResistanceUnit,
      capacitanceValue: parseFloat(filterCapacitanceValue),
      capacitanceUnit: filterCapacitanceUnit,
      inductanceValue: parseFloat(filterInductanceValue),
      inductanceUnit: filterInductanceUnit,
    }),
    [
      filterFamily,
      filterTopology,
      filterResistanceValue,
      filterResistanceUnit,
      filterCapacitanceValue,
      filterCapacitanceUnit,
      filterInductanceValue,
      filterInductanceUnit,
    ]
  );

  const filterResult = useMemo(() => calculatePassiveFilter(filterInput), [filterInput]);

  const bandRoleMeta = useMemo(() => {
    if (bandCount === 4) {
      return [
        { label: 'Digit 1', allowed: FIRST_DIGIT_COLORS },
        { label: 'Digit 2', allowed: DIGIT_COLORS },
        { label: 'Pengali', allowed: MULTIPLIER_COLORS },
        { label: 'Toleransi', allowed: TOLERANCE_COLORS },
      ];
    }
    if (bandCount === 5) {
      return [
        { label: 'Digit 1', allowed: FIRST_DIGIT_COLORS },
        { label: 'Digit 2', allowed: DIGIT_COLORS },
        { label: 'Digit 3', allowed: DIGIT_COLORS },
        { label: 'Pengali', allowed: MULTIPLIER_COLORS },
        { label: 'Toleransi', allowed: TOLERANCE_COLORS },
      ];
    }
    return [
      { label: 'Digit 1', allowed: FIRST_DIGIT_COLORS },
      { label: 'Digit 2', allowed: DIGIT_COLORS },
      { label: 'Digit 3', allowed: DIGIT_COLORS },
      { label: 'Pengali', allowed: MULTIPLIER_COLORS },
      { label: 'Toleransi', allowed: TOLERANCE_COLORS },
      { label: 'TCR (ppm/K)', allowed: TEMP_COEFF_COLORS },
    ];
  }, [bandCount]);

  const handleSelectColorForActiveBand = (color: ResistorColorKey) => {
    setBands((prev) => {
      const next = [...prev];
      next[activeBandIndex] = color;
      return next;
    });
  };

  const handleReset = () => {
    if (subTab === 'resistor') {
      handleBandCountChange(bandCount);
      setActiveBandIndex(0);
    } else if (subTab === 'reactance') {
      setInductanceValue('10');
      setInductanceUnit('mH');
      setCapacitanceValue('10');
      setCapacitanceUnit('uF');
      setFrequencyValue('500');
      setFrequencyUnit('Hz');
    } else if (subTab === 'transformer') {
      setTrafoSolveTarget('find_v2_i2');
      setTrafoV1('220');
      setTrafoV2('24');
      setTrafoN1('1100');
      setTrafoN2('120');
      setTrafoI1('0.5');
      setTrafoI2('4.58');
    } else if (subTab === 'filter') {
      setFilterFamily('rc');
      setFilterTopology('low_pass');
      setFilterResistanceValue('1');
      setFilterResistanceUnit('kOhm');
      setFilterCapacitanceValue('100');
      setFilterCapacitanceUnit('nF');
      setFilterInductanceValue('10');
      setFilterInductanceUnit('mH');
    }
  };

  const canSaveActiveTab =
    (subTab === 'resistor' && resistorResult.ok) ||
    (subTab === 'reactance' && reactanceResult.ok) ||
    (subTab === 'transformer' && transformerResult.ok) ||
    (subTab === 'filter' && filterResult.ok);

  const handleSave = () => {
    if (subTab === 'resistor' && resistorResult.ok) {
      const colorNames = activeBandsSlice
        .map((c) => RESISTOR_COLOR_TABLE[c].labelId)
        .join(' - ');
      const tcrText =
        resistorResult.data.tempCoeffPpm !== null
          ? ` · ${resistorResult.data.tempCoeffPpm} ppm/K`
          : '';
      onSaveHistory({
        category: 'resistor',
        moduleTitle: `Resistor ${bandCount} Gelang`,
        title: `${resistorResult.data.formattedResistance} ±${resistorResult.data.tolerancePercent}%${tcrText}`,
        summary: `Gelang: ${colorNames} · Rentang ${resistorResult.data.formattedRange}`,
        payload: { subTab: 'resistor', bandCount, bands: activeBandsSlice },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } else if (subTab === 'reactance' && reactanceResult.ok) {
      onSaveHistory({
        category: 'reactance',
        moduleTitle: 'Reaktansi & Resonansi LC',
        title: `L=${inductanceValue}${inductanceUnit} · C=${capacitanceValue}${capacitanceUnit} · f=${frequencyValue}${frequencyUnit}`,
        summary: `XL = ${formatOhms(reactanceResult.data.inductiveReactanceOhm)} · XC = ${formatOhms(reactanceResult.data.capacitiveReactanceOhm)} · fr = ${reactanceResult.data.formattedResonantFrequency}`,
        payload: { subTab: 'reactance', ...reactanceInput },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } else if (subTab === 'transformer' && transformerResult.ok) {
      const d = transformerResult.data;
      onSaveHistory({
        category: 'transformer',
        moduleTitle: 'Transformator Ideal',
        title: `${formatEngineeringNumber(d.primaryVoltageV, 1)} V → ${formatEngineeringNumber(d.secondaryVoltageV, 1)} V (${d.transformerTypeLabel})`,
        summary: `N1:N2 = ${d.turnsRatioFormatted} · I1=${formatEngineeringNumber(d.primaryCurrentA, 2)} A · I2=${formatEngineeringNumber(d.secondaryCurrentA, 2)} A · S=${formatEngineeringNumber(d.apparentPowerVa, 1)} VA`,
        payload: {
          subTab: 'transformer',
          solveTarget: trafoSolveTarget,
          primaryVoltageV: trafoV1,
          secondaryVoltageV: trafoV2,
          primaryTurns: trafoN1,
          secondaryTurns: trafoN2,
          primaryCurrentA: trafoI1,
          secondaryCurrentA: trafoI2,
        },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } else if (subTab === 'filter' && filterResult.ok) {
      const d = filterResult.data;
      const topoLabel = filterTopology === 'low_pass' ? 'Low-Pass' : 'High-Pass';
      const familyLabel = filterFamily === 'rc' ? 'RC' : 'RL';
      const reactiveLabel =
        filterFamily === 'rc'
          ? `C=${filterCapacitanceValue}${filterCapacitanceUnit === 'uF' ? 'µF' : filterCapacitanceUnit}`
          : `L=${filterInductanceValue}${filterInductanceUnit === 'uH' ? 'µH' : filterInductanceUnit}`;
      const rUnitLabel =
        filterResistanceUnit === 'Ohm' ? 'Ω' : filterResistanceUnit === 'kOhm' ? 'kΩ' : 'MΩ';
      onSaveHistory({
        category: 'passive_filter',
        moduleTitle: `Filter ${familyLabel} ${topoLabel}`,
        title: `fc = ${d.formattedCutoffFrequency} (R=${filterResistanceValue}${rUnitLabel}, ${reactiveLabel})`,
        summary: `${d.formulaText} · ωc=${formatEngineeringNumber(d.angularCutoffRadSec, 1)} rad/s`,
        payload: {
          subTab: 'filter',
          filterFamily,
          topology: filterTopology,
          resistanceValue: filterResistanceValue,
          resistanceUnit: filterResistanceUnit,
          capacitanceValue: filterCapacitanceValue,
          capacitanceUnit: filterCapacitanceUnit,
          inductanceValue: filterInductanceValue,
          inductanceUnit: filterInductanceUnit,
        },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  // Posisi X tiap gelang warna pada ilustrasi SVG resistor
  const bandPositionsX =
    bandCount === 4
      ? [95, 130, 165, 225]
      : bandCount === 5
        ? [88, 120, 152, 184, 232]
        : [84, 113, 142, 171, 208, 240];

  const currentRole = bandRoleMeta[activeBandIndex] ?? bandRoleMeta[0];

  const formatMultiplierBadge = (mult: number | null) => {
    if (mult === null) return '';
    if (mult >= 1e9) return '×1G';
    if (mult >= 1e6) return `×${mult / 1e6}M`;
    if (mult >= 1e3) return `×${mult / 1e3}k`;
    return `×${mult}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
            Modul 03 · Identifikasi Komponen & Rangkaian AC Pasif
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Resistor & Komponen Pasif
          </h1>
        </div>
        {subTab !== 'guide' && (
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
              disabled={!canSaveActiveTab}
              onClick={handleSave}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {savedNotice ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{savedNotice ? 'Tersimpan' : 'Simpan ke Riwayat'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-Navigasi 5 Tab Komponen Pasif */}
      <div className="overflow-x-auto pb-1 -mx-1 px-1">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
          {(
            [
              { id: 'resistor', label: 'Kode Warna Resistor' },
              { id: 'reactance', label: 'Reaktansi & Resonansi LC' },
              { id: 'transformer', label: 'Transformator Ideal' },
              { id: 'filter', label: 'Filter RC & RL' },
              { id: 'guide', label: 'Komponen Pembuatan Alat' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'resistor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ilustrasi Resistor & Hasil Nilai (Kanan di desktop, atas di mobile) */}
          <section className="lg:col-span-5 space-y-5">
            <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Jumlah Gelang Warna
                </span>
                <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {([4, 5, 6] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleBandCountChange(cnt)}
                      className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-mono font-semibold transition-colors ${
                        bandCount === cnt
                          ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual Resistor SVG */}
              <div className="py-3 px-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <svg
                  viewBox="0 0 320 96"
                  className="w-full h-auto max-w-sm mx-auto"
                  role="img"
                  aria-label="Visualisasi gelang warna resistor"
                >
                  {/* Kaki kawat tembaga */}
                  <line x1="10" y1="48" x2="310" y2="48" stroke="#94A3B8" strokeWidth="6" />
                  {/* Badan resistor */}
                  <rect
                    x="58"
                    y="20"
                    width="204"
                    height="56"
                    rx="14"
                    fill={bandCount === 4 ? '#E7D3B0' : '#93C5FD'}
                    stroke={bandCount === 4 ? '#B69B72' : '#3B82F6'}
                    strokeWidth="2"
                  />
                  {/* Gelang warna */}
                  {activeBandsSlice.map((colorKey, idx) => {
                    const spec = RESISTOR_COLOR_TABLE[colorKey];
                    const xPos = bandPositionsX[idx];
                    const isFocused = idx === activeBandIndex;
                    return (
                      <g
                        key={idx}
                        onClick={() => setActiveBandIndex(idx)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={xPos}
                          y="20"
                          width="13"
                          height="56"
                          fill={spec.hex}
                          stroke={isFocused ? '#0284C7' : 'rgba(15,23,42,0.2)'}
                          strokeWidth={isFocused ? '2.5' : '0.8'}
                        />
                        {isFocused && (
                          <circle cx={xPos + 6.5} cy="86" r="3.5" fill="#0284C7" />
                        )}
                      </g>
                    );
                  })}
                </svg>
                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 mt-1">
                  Ketuk gelang pada gambar atau pilih tab gelang di sebelah untuk mengganti warna
                </p>
              </div>

              {/* Hasil Pembacaan */}
              {resistorResult.ok ? (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Nilai Resistansi Nominal
                    </div>
                    <div className="text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {resistorResult.data.formattedResistance}
                      <span className="text-lg font-semibold text-sky-700 dark:text-sky-400 ml-2">
                        ±{resistorResult.data.tolerancePercent}%
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-slate-500 dark:text-slate-400 font-sans">
                        Rentang Toleransi
                      </div>
                      <div className="text-slate-900 dark:text-slate-100 font-semibold mt-0.5">
                        {resistorResult.data.formattedRange}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-slate-500 dark:text-slate-400 font-sans">
                        Koefisien Suhu (TCR)
                      </div>
                      <div className="text-slate-900 dark:text-slate-100 font-semibold mt-0.5">
                        {resistorResult.data.tempCoeffPpm !== null
                          ? `${resistorResult.data.tempCoeffPpm} ppm/K`
                          : 'Khusus 6 gelang'}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-rose-600 dark:text-rose-400">
                  {resistorResult.message}
                </div>
              )}
            </div>
          </section>

          {/* Pemilih Warna per Gelang */}
          <section className="lg:col-span-7 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Pilih Gelang yang Diubah
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {bandRoleMeta.map((role, idx) => {
                  const colorSpec = RESISTOR_COLOR_TABLE[bands[idx]];
                  const isActive = activeBandIndex === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveBandIndex(idx)}
                      className={`min-h-[54px] p-2.5 rounded-xl border text-left transition-colors ${
                        isActive
                          ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {idx + 1}. {role.label}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/20 shrink-0"
                          style={{ backgroundColor: colorSpec.hex }}
                        />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {colorSpec.labelId}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                Warna Tersedia untuk Gelang {activeBandIndex + 1} ({currentRole.label})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {currentRole.allowed.map((colorKey) => {
                  const spec = RESISTOR_COLOR_TABLE[colorKey];
                  const isSelected = bands[activeBandIndex] === colorKey;

                  let valueHint = '';
                  if (currentRole.label.startsWith('Digit')) {
                    valueHint = `Angka ${spec.digit}`;
                  } else if (currentRole.label === 'Pengali') {
                    valueHint = formatMultiplierBadge(spec.multiplier);
                  } else if (currentRole.label === 'Toleransi') {
                    valueHint = `±${spec.tolerancePercent}%`;
                  } else {
                    valueHint = `${spec.tempCoeffPpm} ppm/K`;
                  }

                  return (
                    <button
                      key={colorKey}
                      type="button"
                      onClick={() => handleSelectColorForActiveBand(colorKey)}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'border-sky-600 dark:border-sky-400 ring-2 ring-sky-500/30 bg-sky-50/50 dark:bg-sky-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md border border-black/20 shrink-0"
                          style={{ backgroundColor: spec.hex }}
                        />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {spec.labelId}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {valueHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      ) : subTab === 'reactance' ? (
        /* Sub-Tab B: Reaktansi & Resonansi LC */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
            {/* Induktansi L */}
            <div>
              <label
                htmlFor="lc-l"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Induktansi (L)
              </label>
              <div className="flex gap-2">
                <input
                  id="lc-l"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={inductanceValue}
                  onChange={(e) => setInductanceValue(e.target.value)}
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <select
                  aria-label="Satuan Induktansi"
                  value={inductanceUnit}
                  onChange={(e) => setInductanceUnit(e.target.value as InductanceUnit)}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm"
                >
                  <option value="uH">µH</option>
                  <option value="mH">mH</option>
                  <option value="H">H</option>
                </select>
              </div>
              {!reactanceResult.ok && reactanceResult.errors.inductanceValue && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {reactanceResult.errors.inductanceValue}
                </p>
              )}
            </div>

            {/* Kapasitansi C */}
            <div>
              <label
                htmlFor="lc-c"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Kapasitansi (C)
              </label>
              <div className="flex gap-2">
                <input
                  id="lc-c"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={capacitanceValue}
                  onChange={(e) => setCapacitanceValue(e.target.value)}
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <select
                  aria-label="Satuan Kapasitansi"
                  value={capacitanceUnit}
                  onChange={(e) => setCapacitanceUnit(e.target.value as CapacitanceUnit)}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm"
                >
                  <option value="pF">pF</option>
                  <option value="nF">nF</option>
                  <option value="uF">µF</option>
                  <option value="mF">mF</option>
                </select>
              </div>
              {!reactanceResult.ok && reactanceResult.errors.capacitanceValue && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {reactanceResult.errors.capacitanceValue}
                </p>
              )}
            </div>

            {/* Frekuensi f */}
            <div>
              <label
                htmlFor="lc-f"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Frekuensi Operasi (f)
              </label>
              <div className="flex gap-2">
                <input
                  id="lc-f"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={frequencyValue}
                  onChange={(e) => setFrequencyValue(e.target.value)}
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <select
                  aria-label="Satuan Frekuensi"
                  value={frequencyUnit}
                  onChange={(e) => setFrequencyUnit(e.target.value as FrequencyUnit)}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-sm"
                >
                  <option value="Hz">Hz</option>
                  <option value="kHz">kHz</option>
                  <option value="MHz">MHz</option>
                </select>
              </div>
              {!reactanceResult.ok && reactanceResult.errors.frequencyValue && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {reactanceResult.errors.frequencyValue}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400 space-y-1">
              <div>X_L = 2π · f · L [Ω]</div>
              <div>X_C = 1 / (2π · f · C) [Ω]</div>
              <div>f_r = 1 / (2π · √(L · C)) [Hz]</div>
            </div>
          </section>

          <section className="lg:col-span-7 space-y-5">
            {!reactanceResult.ok ? (
              <div className="bg-white dark:bg-[#131822] border border-rose-300 dark:border-rose-800 rounded-2xl p-6 text-sm text-rose-700 dark:text-rose-300">
                <div className="font-semibold mb-1">Input Tidak Valid</div>
                <p>{reactanceResult.message}</p>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Reaktansi Induktif (X_L)
                    </div>
                    <div className="text-2xl font-mono font-bold tabular-nums text-sky-700 dark:text-sky-400 mt-1">
                      {formatOhms(reactanceResult.data.inductiveReactanceOhm)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Reaktansi Kapasitif (X_C)
                    </div>
                    <div className="text-2xl font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400 mt-1">
                      {formatOhms(reactanceResult.data.capacitiveReactanceOhm)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Frekuensi Resonansi (f_r)
                    </div>
                    <div className="text-2xl font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                      {reactanceResult.data.formattedResonantFrequency}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Reaktansi Seri Bersih |X_L − X_C|
                    </div>
                    <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {formatOhms(reactanceResult.data.netSeriesReactanceOhm)}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Karakteristik Rangkaian pada f
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {reactanceResult.data.circuitBehaviorLabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Ingin menguji kondisi resonansi? Setel frekuensi operasi ke{' '}
                    <strong className="font-mono">
                      {reactanceResult.data.formattedResonantFrequency}
                    </strong>
                    .
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFrequencyValue(reactanceResult.data.resonantFrequencyHz.toFixed(3));
                      setFrequencyUnit('Hz');
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium whitespace-nowrap shrink-0 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
                  >
                    Setel ke f_r
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : subTab === 'transformer' ? (
        <TransformerCalculatorPanel
          solveTarget={trafoSolveTarget}
          onSolveTargetChange={setTrafoSolveTarget}
          primaryVoltageV={trafoV1}
          onPrimaryVoltageChange={setTrafoV1}
          secondaryVoltageV={trafoV2}
          onSecondaryVoltageChange={setTrafoV2}
          primaryTurns={trafoN1}
          onPrimaryTurnsChange={setTrafoN1}
          secondaryTurns={trafoN2}
          onSecondaryTurnsChange={setTrafoN2}
          primaryCurrentA={trafoI1}
          onPrimaryCurrentChange={setTrafoI1}
          secondaryCurrentA={trafoI2}
          onSecondaryCurrentChange={setTrafoI2}
          onApplyPreset={(preset) => {
            setTrafoSolveTarget(preset.solveTarget);
            setTrafoV1(preset.primaryVoltageV);
            setTrafoV2(preset.secondaryVoltageV);
            setTrafoN1(preset.primaryTurns);
            setTrafoN2(preset.secondaryTurns);
            setTrafoI1(preset.primaryCurrentA);
            setTrafoI2(preset.secondaryCurrentA);
          }}
          result={transformerResult}
        />
      ) : subTab === 'filter' ? (
        <PassiveFilterCalculatorPanel
          filterFamily={filterFamily}
          onFilterFamilyChange={setFilterFamily}
          topology={filterTopology}
          onTopologyChange={setFilterTopology}
          resistanceValue={filterResistanceValue}
          onResistanceValueChange={setFilterResistanceValue}
          resistanceUnit={filterResistanceUnit}
          onResistanceUnitChange={setFilterResistanceUnit}
          capacitanceValue={filterCapacitanceValue}
          onCapacitanceValueChange={setFilterCapacitanceValue}
          capacitanceUnit={filterCapacitanceUnit}
          onCapacitanceUnitChange={setFilterCapacitanceUnit}
          inductanceValue={filterInductanceValue}
          onInductanceValueChange={setFilterInductanceValue}
          inductanceUnit={filterInductanceUnit}
          onInductanceUnitChange={setFilterInductanceUnit}
          onApplyPreset={(preset) => {
            setFilterFamily(preset.filterFamily);
            setFilterTopology(preset.topology);
            setFilterResistanceValue(preset.resistanceValue);
            setFilterResistanceUnit(preset.resistanceUnit);
            if (preset.capacitanceValue !== undefined)
              setFilterCapacitanceValue(preset.capacitanceValue);
            if (preset.capacitanceUnit) setFilterCapacitanceUnit(preset.capacitanceUnit);
            if (preset.inductanceValue !== undefined)
              setFilterInductanceValue(preset.inductanceValue);
            if (preset.inductanceUnit) setFilterInductanceUnit(preset.inductanceUnit);
          }}
          result={filterResult}
        />
      ) : (
        <DeviceBuildGuidePanel />
      )}
    </div>
  );
};
