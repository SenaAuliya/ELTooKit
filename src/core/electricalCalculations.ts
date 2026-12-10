/**
 * Modul Logika Perhitungan Murni (Pure Calculation Engine)
 * Electrical Engineering Toolkit
 *
 * Seluruh fungsi di file ini bersifat murni (deterministic, tanpa side-effect UI/DOM)
 * sehingga mudah diuji dengan unit test maupun dibungkus ke Android APK via Capacitor.
 */

import {
  CIRCUIT_TEMPLATES,
  createInitialSimulationState,
  evaluateDcCircuit,
  stepCircuitSimulation,
} from './dcCircuitSolver';
import {
  createInitialIndustrialSimState,
  INDUSTRIAL_TEMPLATES,
  stepIndustrialSimulation,
} from './industrialCircuitSolver';

export type CalculationResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; errors: Record<string, string> };

// ============================================================================
// KONSTANTA FISIKA & STANDAR TEKNIK ELEKTRO
// ============================================================================

/**
 * Spesifikasi material konduktor & resistivitas spesifik ρ (Ω·mm²/m)
 * - rho_20c: suhu acuan standar laboratorium 20 °C (IEC 60228 / PUIL)
 * - rho_operating: suhu kerja konduktor berbeban (~70–75 °C)
 */
export type ConductorMaterial = 'copper' | 'aluminum';
export type ConductorTemperatureMode = 'temp_20c' | 'operating';

export interface ConductorMaterialSpec {
  id: ConductorMaterial;
  name: string;
  symbol: 'Cu' | 'Al';
  rho_20c: number;
  rho_operating: number;
}

export const CONDUCTOR_MATERIALS: Record<ConductorMaterial, ConductorMaterialSpec> = {
  copper: {
    id: 'copper',
    name: 'Tembaga',
    symbol: 'Cu',
    rho_20c: 0.01724,
    rho_operating: 0.0208,
  },
  aluminum: {
    id: 'aluminum',
    name: 'Aluminium',
    symbol: 'Al',
    rho_20c: 0.02826,
    rho_operating: 0.034,
  },
};

export const CONDUCTOR_RESISTIVITY_20C = {
  copper: CONDUCTOR_MATERIALS.copper.rho_20c,
  aluminum: CONDUCTOR_MATERIALS.aluminum.rho_20c,
} as const;

export type VoltageDropSystemMode = 'dc' | 'ac1' | 'ac3';
export type VoltageDropStatus = 'safe' | 'warning' | 'critical';
export type AmpacityWarningStatus = 'within' | 'exceeded' | 'unlisted';

export interface StandardCableSpec {
  areaMm2: number;
  referenceKhaA: number;
}

/**
 * Daftar luas penampang kabel standar (mm²) beserta nilai KHA referensi awal (Ampere).
 * Catatan: Nilai KHA ini bersifat acuan awal/screening, bukan pengganti perhitungan
 * standar instalasi lengkap (PUIL / IEC 60364-5-52).
 */
export const STANDARD_CABLE_SPECS: readonly StandardCableSpec[] = [
  { areaMm2: 0.75, referenceKhaA: 8 },
  { areaMm2: 1.5, referenceKhaA: 14 },
  { areaMm2: 2.5, referenceKhaA: 18 },
  { areaMm2: 4, referenceKhaA: 24 },
  { areaMm2: 6, referenceKhaA: 32 },
  { areaMm2: 10, referenceKhaA: 45 },
  { areaMm2: 16, referenceKhaA: 60 },
  { areaMm2: 25, referenceKhaA: 80 },
  { areaMm2: 35, referenceKhaA: 100 },
  { areaMm2: 50, referenceKhaA: 125 },
  { areaMm2: 70, referenceKhaA: 160 },
  { areaMm2: 95, referenceKhaA: 195 },
  { areaMm2: 120, referenceKhaA: 225 },
] as const;

export const STANDARD_CABLE_SIZES_MM2 = STANDARD_CABLE_SPECS.map((c) => c.areaMm2);

export const KHA_SCREENING_DISCLAIMER =
  'Angka KHA pada aplikasi bersifat acuan awal/screening, bukan pengganti perhitungan standar instalasi lengkap (koreksi suhu ambien, metode pemasangan, maupun jumlah inti berbeban).';

export interface SystemPreset {
  id: string;
  name: string;
  shortLabel: string;
  systemMode: VoltageDropSystemMode;
  voltage: number;
  frequencyHz: number;
  defaultCosPhi: number;
  description: string;
}

export const SYSTEM_PRESETS: SystemPreset[] = [
  {
    id: 'pln-1p',
    name: 'Jaringan PLN 1-Fasa',
    shortLabel: '220 V · 50 Hz',
    systemMode: 'ac1',
    voltage: 220,
    frequencyHz: 50,
    defaultCosPhi: 0.85,
    description: 'Tegangan fasa-netral standar rumah tangga & komersial Indonesia.',
  },
  {
    id: 'pln-3p',
    name: 'Industri 3-Fasa',
    shortLabel: '380 V · 50 Hz',
    systemMode: 'ac3',
    voltage: 380,
    frequencyHz: 50,
    defaultCosPhi: 0.8,
    description: 'Tegangan line-to-line standar motor induksi & panel distribusi.',
  },
  {
    id: 'dc-24v',
    name: 'Sistem Kontrol DC',
    shortLabel: '24 V DC',
    systemMode: 'dc',
    voltage: 24,
    frequencyHz: 50,
    defaultCosPhi: 1.0,
    description: 'Catu daya panel PLC, aktuator, dan instrumentasi industri.',
  },
  {
    id: 'dc-48v',
    name: 'Telekomunikasi / Surya',
    shortLabel: '48 V DC',
    systemMode: 'dc',
    voltage: 48,
    frequencyHz: 50,
    defaultCosPhi: 1.0,
    description: 'Bus baterai inverter off-grid dan perangkat telekomunikasi.',
  },
];

// ============================================================================
// FUNGSI BANTU VALIDASI & FORMAT
// ============================================================================

function isValidPositiveFinite(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function formatEngineeringNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

// ============================================================================
// MODUL 1: JATUH TEGANGAN (VOLTAGE DROP) & KABEL
// ============================================================================

export interface VoltageDropInput {
  mode: VoltageDropSystemMode;
  sourceVoltage: number; // V
  loadCurrent: number; // A
  cableLength: number; // m (panjang satu arah)
  crossSection: number; // mm²
  material: ConductorMaterial;
  temperatureMode?: ConductorTemperatureMode; // Default: 'temp_20c'
  powerFactor: number; // cos phi (0 < cos phi <= 1), diabaikan untuk mode DC
}

export interface AmpacityEvaluation {
  status: AmpacityWarningStatus;
  isStandardSize: boolean;
  referenceCableMm2: number | null;
  referenceKhaA: number | null;
  utilizationPercent: number | null;
  warningTitle: string;
  warningMessage: string;
}

export interface VoltageDropOutput {
  temperatureMode: ConductorTemperatureMode;
  resistivityUsed: number; // ρ yang digunakan (Ω·mm²/m)
  singleCoreResistanceOhm: number; // R = (ρ × L) / A
  voltageDropV: number; // ΔV dalam Volt
  voltageDropPercent: number; // %ΔV terhadap tegangan sumber
  receivingVoltageV: number; // Tegangan di ujung beban (Vs - ΔV)
  powerLossW: number; // Rugi daya disipasi pada kabel (Watt)
  status: VoltageDropStatus;
  statusLabel: string;
  statusDetail: string;
  ampacity: AmpacityEvaluation; // Peringatan kapasitas arus (KHA) terpisah dari ΔV%
  recommendedMinCrossSectionMm2: number; // Penampang minimum agar %ΔV <= 3%
  nearestStandardCableMm2: number | null; // Ukuran kabel standar terdekat >= minimum ΔV 3%
  recommendedCableBothMm2: number | null; // Ukuran kabel standar yang memenuhi ΔV <= 3% DAN KHA >= I
  formulaText: string;
}

/**
 * Mengevaluasi kecukupan kapasitas arus awal (KHA screening) secara terpisah dari batas jatuh tegangan.
 */
export function evaluateCableAmpacity(
  crossSectionMm2: number,
  loadCurrentA: number
): AmpacityEvaluation {
  const exactMatch = STANDARD_CABLE_SPECS.find(
    (spec) => Math.abs(spec.areaMm2 - crossSectionMm2) < 0.001
  );

  if (exactMatch) {
    const utilizationPercent = (loadCurrentA / exactMatch.referenceKhaA) * 100;
    if (loadCurrentA > exactMatch.referenceKhaA) {
      return {
        status: 'exceeded',
        isStandardSize: true,
        referenceCableMm2: exactMatch.areaMm2,
        referenceKhaA: exactMatch.referenceKhaA,
        utilizationPercent,
        warningTitle: 'Peringatan KHA: Arus Melampaui Acuan Awal',
        warningMessage: `Arus beban (${formatEngineeringNumber(loadCurrentA, 1)} A) melebihi KHA referensi awal kabel ${exactMatch.areaMm2} mm² (~${exactMatch.referenceKhaA} A). Perlu verifikasi terhadap standar instalasi/PUIL dan kondisi pemasangan aktual.`,
      };
    }

    return {
      status: 'within',
      isStandardSize: true,
      referenceCableMm2: exactMatch.areaMm2,
      referenceKhaA: exactMatch.referenceKhaA,
      utilizationPercent,
      warningTitle: 'Kapasitas Arus Dalam Batas Acuan Awal',
      warningMessage: `Arus beban (${formatEngineeringNumber(loadCurrentA, 1)} A) masih di bawah KHA referensi awal kabel ${exactMatch.areaMm2} mm² (~${exactMatch.referenceKhaA} A).`,
    };
  }

  // Penampang input manual di luar ukuran standar exact
  if (crossSectionMm2 < STANDARD_CABLE_SPECS[0].areaMm2) {
    const smallest = STANDARD_CABLE_SPECS[0];
    if (loadCurrentA > smallest.referenceKhaA) {
      return {
        status: 'exceeded',
        isStandardSize: false,
        referenceCableMm2: smallest.areaMm2,
        referenceKhaA: smallest.referenceKhaA,
        utilizationPercent: (loadCurrentA / smallest.referenceKhaA) * 100,
        warningTitle: 'Peringatan KHA: Penampang Kecil & Arus Tinggi',
        warningMessage: `Penampang manual (${formatEngineeringNumber(crossSectionMm2, 2)} mm²) lebih kecil dari ${smallest.areaMm2} mm² (~${smallest.referenceKhaA} A) dan arus (${formatEngineeringNumber(loadCurrentA, 1)} A) melampaui acuan tersebut.`,
      };
    }
    return {
      status: 'unlisted',
      isStandardSize: false,
      referenceCableMm2: null,
      referenceKhaA: null,
      utilizationPercent: null,
      warningTitle: 'Penampang Manual Di Bawah Tabel Standar',
      warningMessage: `Ukuran ${formatEngineeringNumber(crossSectionMm2, 2)} mm² berada di bawah daftar standar (0,75–120 mm²). Verifikasi KHA sesuai datasheet pabrikan.`,
    };
  }

  if (crossSectionMm2 > STANDARD_CABLE_SPECS[STANDARD_CABLE_SPECS.length - 1].areaMm2) {
    return {
      status: 'unlisted',
      isStandardSize: false,
      referenceCableMm2: null,
      referenceKhaA: null,
      utilizationPercent: null,
      warningTitle: 'Penampang Manual Di Atas Tabel Standar',
      warningMessage: `Ukuran ${formatEngineeringNumber(crossSectionMm2, 1)} mm² melebihi tabel acuan awal (maks 120 mm² / ~225 A). Rujuk tabel PUIL atau katalog kabel daya.`,
    };
  }

  // Penampang manual di antara 0.75 dan 120 mm²: bandingkan konservatif terhadap ukuran standar terdekat di bawahnya
  const nearestLower = [...STANDARD_CABLE_SPECS]
    .reverse()
    .find((spec) => spec.areaMm2 < crossSectionMm2);

  if (nearestLower) {
    const utilizationPercent = (loadCurrentA / nearestLower.referenceKhaA) * 100;
    if (loadCurrentA > nearestLower.referenceKhaA) {
      return {
        status: 'exceeded',
        isStandardSize: false,
        referenceCableMm2: nearestLower.areaMm2,
        referenceKhaA: nearestLower.referenceKhaA,
        utilizationPercent,
        warningTitle: 'Peringatan KHA (Penampang Manual)',
        warningMessage: `Ukuran manual ${formatEngineeringNumber(crossSectionMm2, 2)} mm² tidak tercantum di tabel standar; arus (${formatEngineeringNumber(loadCurrentA, 1)} A) melampaui acuan ukuran standar di bawahnya (${nearestLower.areaMm2} mm² ≈ ${nearestLower.referenceKhaA} A). Verifikasi standar instalasi aktual.`,
      };
    }
    return {
      status: 'within',
      isStandardSize: false,
      referenceCableMm2: nearestLower.areaMm2,
      referenceKhaA: nearestLower.referenceKhaA,
      utilizationPercent,
      warningTitle: 'Penampang Manual (Dalam Acuan Konservatif)',
      warningMessage: `Arus (${formatEngineeringNumber(loadCurrentA, 1)} A) masih di bawah acuan ukuran standar terdekat di bawahnya (${nearestLower.areaMm2} mm² ≈ ${nearestLower.referenceKhaA} A).`,
    };
  }

  return {
    status: 'unlisted',
    isStandardSize: false,
    referenceCableMm2: null,
    referenceKhaA: null,
    utilizationPercent: null,
    warningTitle: 'Penampang Manual',
    warningMessage: 'Verifikasi kapasitas hantar arus terhadap standar instalasi aktual.',
  };
}

/**
 * Menghitung jatuh tegangan (Voltage Drop) pada penghantar DC, AC 1-Fasa, dan AC 3-Fasa.
 *
 * Rumus teknik elektro:
 * - Resistansi satu penghantar: R = (ρ × L) / A  [Ω]
 *   dengan ρ dipilih menurut suhu 20 °C atau suhu kerja (~70–75 °C)
 * - DC:        ΔV = 2 × I × R = (2 × ρ × L × I) / A  [V]
 * - AC 1-Fasa: ΔV = 2 × I × R × cos(φ)  [V]
 * - AC 3-Fasa: ΔV = √3 × I × R × cos(φ)  [V]
 * - Persentase: %ΔV = (ΔV / Vs) × 100%
 *
 * Ambang batas toleransi jatuh tegangan (terpisah dari peringatan KHA):
 * - ≤ 3% : Aman
 * - > 3% s.d. ≤ 5% : Perlu Perhatian
 * - > 5% : Kritis
 */
export function calculateVoltageDrop(
  input: VoltageDropInput
): CalculationResult<VoltageDropOutput> {
  const errors: Record<string, string> = {};

  if (!isValidPositiveFinite(input.sourceVoltage)) {
    errors.sourceVoltage = 'Tegangan sumber harus lebih besar dari 0 V.';
  } else if (input.sourceVoltage > 150000) {
    errors.sourceVoltage = 'Tegangan sumber melebihi batas wajar kalkulator (maks 150 kV).';
  }

  if (!isValidPositiveFinite(input.loadCurrent)) {
    errors.loadCurrent = 'Arus beban harus lebih besar dari 0 A.';
  } else if (input.loadCurrent > 20000) {
    errors.loadCurrent = 'Arus beban melebihi batas wajar (maks 20.000 A).';
  }

  if (!isValidPositiveFinite(input.cableLength)) {
    errors.cableLength = 'Panjang kabel satu arah harus lebih besar dari 0 m.';
  } else if (input.cableLength > 50000) {
    errors.cableLength = 'Panjang kabel melebihi batas wajar (maks 50.000 m).';
  }

  if (!isValidPositiveFinite(input.crossSection)) {
    errors.crossSection = 'Luas penampang konduktor harus lebih besar dari 0 mm².';
  }

  const effectiveCosPhi = input.mode === 'dc' ? 1 : input.powerFactor;
  if (input.mode !== 'dc') {
    if (!Number.isFinite(input.powerFactor) || input.powerFactor <= 0 || input.powerFactor > 1) {
      errors.powerFactor = 'Faktor daya (cos φ) harus berada di antara 0,01 hingga 1,00.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: Object.values(errors)[0],
      errors,
    };
  }

  const temperatureMode: ConductorTemperatureMode = input.temperatureMode ?? 'temp_20c';
  const matSpec = CONDUCTOR_MATERIALS[input.material];
  const resistivityUsed =
    temperatureMode === 'operating' ? matSpec.rho_operating : matSpec.rho_20c;

  const singleCoreResistanceOhm = (resistivityUsed * input.cableLength) / input.crossSection;

  // Faktor pengali jalur arus: 2 untuk DC & AC 1-Fasa (fasa + balik), √3 untuk sistem 3-Fasa seimbang
  const phaseMultiplier = input.mode === 'ac3' ? Math.sqrt(3) : 2;
  const voltageDropV =
    phaseMultiplier * input.loadCurrent * singleCoreResistanceOhm * effectiveCosPhi;

  const voltageDropPercent = (voltageDropV / input.sourceVoltage) * 100;
  const receivingVoltageV = input.sourceVoltage - voltageDropV;

  // Rugi daya termal I²R pada seluruh penghantar aktif
  const conductorCount = input.mode === 'ac3' ? 3 : 2;
  const powerLossW = conductorCount * Math.pow(input.loadCurrent, 2) * singleCoreResistanceOhm;

  // Evaluasi status toleransi jatuh tegangan (ΔV%)
  let status: VoltageDropStatus = 'safe';
  let statusLabel = 'Aman (≤ 3%)';
  let statusDetail =
    'Jatuh tegangan memenuhi batas ideal PUIL/IEC untuk efisiensi dan keandalan beban.';

  if (voltageDropPercent > 5) {
    status = 'critical';
    statusLabel = 'Kritis (> 5%)';
    statusDetail =
      'Jatuh tegangan melampaui batas maksimum 5%. Perbesar luas penampang kabel atau pendekkan jalur.';
  } else if (voltageDropPercent > 3) {
    status = 'warning';
    statusLabel = 'Perlu Perhatian (3–5%)';
    statusDetail =
      'Berada di rentang 3–5%. Masih dalam batas atas saluran daya, namun melebihi batas ideal sirkuit penerangan (3%).';
  }

  // Evaluasi kapasitas arus (KHA) terpisah
  const ampacity = evaluateCableAmpacity(input.crossSection, input.loadCurrent);

  // Hitung penampang minimum agar %ΔV ≤ 3%
  const maxAllowedDropV = 0.03 * input.sourceVoltage;
  const recommendedMinCrossSectionMm2 =
    (phaseMultiplier * resistivityUsed * input.cableLength * input.loadCurrent * effectiveCosPhi) /
    maxAllowedDropV;

  const nearestStandardCableMm2 =
    STANDARD_CABLE_SIZES_MM2.find((size) => size >= recommendedMinCrossSectionMm2) ?? null;

  const recommendedCableBothMm2 =
    STANDARD_CABLE_SPECS.find(
      (spec) =>
        spec.areaMm2 >= recommendedMinCrossSectionMm2 && spec.referenceKhaA >= input.loadCurrent
    )?.areaMm2 ?? null;

  const formulaText =
    input.mode === 'dc'
      ? 'ΔV = (2 × ρ × L × I) / A'
      : input.mode === 'ac1'
        ? 'ΔV = (2 × ρ × L × I × cos φ) / A'
        : 'ΔV = (√3 × ρ × L × I × cos φ) / A';

  return {
    ok: true,
    data: {
      temperatureMode,
      resistivityUsed,
      singleCoreResistanceOhm,
      voltageDropV,
      voltageDropPercent,
      receivingVoltageV,
      powerLossW,
      status,
      statusLabel,
      statusDetail,
      ampacity,
      recommendedMinCrossSectionMm2,
      nearestStandardCableMm2,
      recommendedCableBothMm2,
      formulaText,
    },
  };
}

export type CableDeterminingFactor = 'voltage_drop' | 'ampacity' | 'both';

export interface CableRecommendationInput {
  mode: VoltageDropSystemMode;
  sourceVoltage: number;
  loadCurrent: number;
  cableLength: number;
  material: ConductorMaterial;
  temperatureMode?: ConductorTemperatureMode;
  powerFactor: number;
  maxDropPercent: number; // Batas toleransi ΔV% maksimum (mis. 3, 5, atau kustom)
}

export interface CableRecommendationCandidate {
  areaMm2: number;
  referenceKhaA: number;
  voltageDropV: number;
  voltageDropPercent: number;
  receivingVoltageV: number;
  determiningFactor: CableDeterminingFactor;
  determiningFactorLabel: string;
}

export interface CableRecommendationOutput {
  found: boolean;
  maxDropPercent: number;
  recommended: CableRecommendationCandidate | null;
  theoreticalMinAreaForVdMm2: number;
  minStandardAreaForVdMm2: number | null;
  minStandardAreaForKhaMm2: number | null;
  statusTitle: string;
  adviceList: string[];
}

/**
 * Mencari ukuran kabel standar minimum (0,75–120 mm²) yang memenuhi DUA syarat sekaligus:
 * 1. Jatuh tegangan aktual (%ΔV) <= maxDropPercent
 * 2. Arus beban (I) <= KHA referensi awal ukuran kabel tersebut
 *
 * Iterasi dilakukan berurutan dari penampang terkecil ke terbesar.
 */
export function recommendMinimumCableSize(
  input: CableRecommendationInput
): CalculationResult<CableRecommendationOutput> {
  const errors: Record<string, string> = {};

  if (!isValidPositiveFinite(input.sourceVoltage)) {
    errors.sourceVoltage = 'Tegangan sumber harus lebih besar dari 0 V.';
  }
  if (!isValidPositiveFinite(input.loadCurrent)) {
    errors.loadCurrent = 'Arus beban harus lebih besar dari 0 A.';
  }
  if (!isValidPositiveFinite(input.cableLength)) {
    errors.cableLength = 'Panjang kabel harus lebih besar dari 0 m.';
  }
  if (!Number.isFinite(input.maxDropPercent) || input.maxDropPercent <= 0 || input.maxDropPercent > 50) {
    errors.maxDropPercent = 'Batas jatuh tegangan maksimum harus berada di antara 0,1% hingga 50%.';
  }
  if (input.mode !== 'dc') {
    if (!Number.isFinite(input.powerFactor) || input.powerFactor <= 0 || input.powerFactor > 1) {
      errors.powerFactor = 'Faktor daya (cos φ) harus berada di antara 0,01 hingga 1,00.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: Object.values(errors)[0],
      errors,
    };
  }

  const temperatureMode: ConductorTemperatureMode = input.temperatureMode ?? 'temp_20c';
  const matSpec = CONDUCTOR_MATERIALS[input.material];
  const resistivity =
    temperatureMode === 'operating' ? matSpec.rho_operating : matSpec.rho_20c;
  const phaseMultiplier = input.mode === 'ac3' ? Math.sqrt(3) : 2;
  const effectiveCosPhi = input.mode === 'dc' ? 1 : input.powerFactor;

  const maxAllowedDropV = (input.maxDropPercent / 100) * input.sourceVoltage;
  const theoreticalMinAreaForVdMm2 =
    (phaseMultiplier * resistivity * input.cableLength * input.loadCurrent * effectiveCosPhi) /
    maxAllowedDropV;

  // Pastikan terurut dari penampang terkecil ke terbesar
  const sortedSpecs = [...STANDARD_CABLE_SPECS].sort((a, b) => a.areaMm2 - b.areaMm2);

  let minStandardAreaForVdMm2: number | null = null;
  let minStandardAreaForKhaMm2: number | null = null;
  let firstCombinedMatch: {
    areaMm2: number;
    referenceKhaA: number;
    voltageDropV: number;
    voltageDropPercent: number;
    receivingVoltageV: number;
  } | null = null;

  for (const spec of sortedSpecs) {
    const evalRes = calculateVoltageDrop({
      mode: input.mode,
      sourceVoltage: input.sourceVoltage,
      loadCurrent: input.loadCurrent,
      cableLength: input.cableLength,
      crossSection: spec.areaMm2,
      material: input.material,
      temperatureMode,
      powerFactor: effectiveCosPhi,
    });

    if (!evalRes.ok) continue;

    const passesVd = evalRes.data.voltageDropPercent <= input.maxDropPercent;
    const passesKha = input.loadCurrent <= spec.referenceKhaA;

    if (passesVd && minStandardAreaForVdMm2 === null) {
      minStandardAreaForVdMm2 = spec.areaMm2;
    }
    if (passesKha && minStandardAreaForKhaMm2 === null) {
      minStandardAreaForKhaMm2 = spec.areaMm2;
    }

    if (passesVd && passesKha && firstCombinedMatch === null) {
      firstCombinedMatch = {
        areaMm2: spec.areaMm2,
        referenceKhaA: spec.referenceKhaA,
        voltageDropV: evalRes.data.voltageDropV,
        voltageDropPercent: evalRes.data.voltageDropPercent,
        receivingVoltageV: evalRes.data.receivingVoltageV,
      };
    }
  }

  if (firstCombinedMatch) {
    let determiningFactor: CableDeterminingFactor = 'both';
    let determiningFactorLabel = 'Jatuh Tegangan & KHA Seimbang';

    if (
      minStandardAreaForVdMm2 !== null &&
      minStandardAreaForKhaMm2 !== null
    ) {
      if (minStandardAreaForVdMm2 > minStandardAreaForKhaMm2) {
        determiningFactor = 'voltage_drop';
        determiningFactorLabel = `Batas Jatuh Tegangan (ΔV ≤ ${formatEngineeringNumber(input.maxDropPercent, 1)}%)`;
      } else if (minStandardAreaForKhaMm2 > minStandardAreaForVdMm2) {
        determiningFactor = 'ampacity';
        determiningFactorLabel = 'Kapasitas Arus (KHA Referensi)';
      }
    }

    return {
      ok: true,
      data: {
        found: true,
        maxDropPercent: input.maxDropPercent,
        recommended: {
          ...firstCombinedMatch,
          determiningFactor,
          determiningFactorLabel,
        },
        theoreticalMinAreaForVdMm2,
        minStandardAreaForVdMm2,
        minStandardAreaForKhaMm2,
        statusTitle: `Rekomendasi Minimum: ${firstCombinedMatch.areaMm2} mm²`,
        adviceList: [],
      },
    };
  }

  // Kasus batas: tidak ada ukuran dalam daftar standar (0,75–120 mm²) yang memenuhi kedua syarat
  const adviceList: string[] = [];
  if (minStandardAreaForVdMm2 === null) {
    adviceList.push(
      `Untuk batas ΔV ≤ ${formatEngineeringNumber(input.maxDropPercent, 1)}%, dibutuhkan penampang teoritis sekitar ${formatEngineeringNumber(theoreticalMinAreaForVdMm2, 1)} mm² (di atas 120 mm²).`
    );
  }
  if (minStandardAreaForKhaMm2 === null) {
    adviceList.push(
      `Arus beban (${formatEngineeringNumber(input.loadCurrent, 1)} A) melampaui KHA acuan maksimum pada daftar standar (120 mm² ≈ 225 A).`
    );
  }
  adviceList.push(
    'Gunakan kabel berpenampang lebih besar (> 120 mm²) secara manual, paralelkan 2 atau lebih jalur penghantar per fasa, atau tinjau ulang jarak/tegangan sistem.'
  );

  return {
    ok: true,
    data: {
      found: false,
      maxDropPercent: input.maxDropPercent,
      recommended: null,
      theoreticalMinAreaForVdMm2,
      minStandardAreaForVdMm2,
      minStandardAreaForKhaMm2,
      statusTitle: 'Ukuran Melebihi Daftar Standar (> 120 mm²)',
      adviceList,
    },
  };
}

export interface VoltageDropSummaryParams {
  input: VoltageDropInput;
  result: CalculationResult<VoltageDropOutput>;
  recommendation: CalculationResult<CableRecommendationOutput>;
}

/**
 * Membentuk teks ringkasan perhitungan Voltage Drop beserta rekomendasi kabel minimum
 * secara deterministik dan aman (menolak data kosong/NaN/Infinity).
 */
export function formatVoltageDropSummaryText(
  params: VoltageDropSummaryParams
): CalculationResult<string> {
  const { input, result, recommendation } = params;

  if (!result.ok) {
    return {
      ok: false,
      message: 'Lengkapi input perhitungan yang valid terlebih dahulu sebelum menyalin atau membagikan ringkasan.',
      errors: result.errors,
    };
  }

  const out = result.data;
  const numericChecks = [
    input.sourceVoltage,
    input.loadCurrent,
    input.cableLength,
    input.crossSection,
    out.voltageDropV,
    out.voltageDropPercent,
    out.receivingVoltageV,
    out.resistivityUsed,
  ];
  if (numericChecks.some((val) => !Number.isFinite(val))) {
    return {
      ok: false,
      message: 'Data perhitungan tidak lengkap atau tidak valid (NaN/Infinity).',
      errors: { summary: 'Nilai numerik tidak valid.' },
    };
  }

  const modeLabel =
    input.mode === 'dc' ? 'DC' : input.mode === 'ac1' ? 'AC 1-Fasa' : 'AC 3-Fasa';
  const matSpec = CONDUCTOR_MATERIALS[input.material];
  const tempLabel =
    out.temperatureMode === 'operating' ? 'Suhu Kerja (~70–75 °C)' : '20 °C (Standar)';

  const lines: string[] = [
    'Ringkasan Perhitungan Voltage Drop',
    '==================================',
    '',
    'Parameter Input:',
    `- Mode Sistem       : ${modeLabel}`,
    `- Material & Suhu   : ${matSpec.name} (${matSpec.symbol}) · ρ = ${out.resistivityUsed} Ω·mm²/m (${tempLabel})`,
    `- Tegangan Sumber   : ${formatEngineeringNumber(input.sourceVoltage, 2).replace(/,00$/, '')} V`,
    `- Arus Beban (I)    : ${formatEngineeringNumber(input.loadCurrent, 2).replace(/,00$/, '')} A`,
    `- Panjang Kabel (L) : ${formatEngineeringNumber(input.cableLength, 2).replace(/,00$/, '')} m (satu arah)`,
    `- Penampang Aktif   : ${formatEngineeringNumber(input.crossSection, 2).replace(/,00$/, '')} mm²`,
  ];

  if (input.mode !== 'dc') {
    lines.push(`- Faktor Daya       : cos φ ${formatEngineeringNumber(input.powerFactor, 2)}`);
  }

  lines.push(
    '',
    'Hasil Kabel Aktif:',
    `- Jatuh Tegangan    : ${formatEngineeringNumber(out.voltageDropV, 2)} V (${formatEngineeringNumber(out.voltageDropPercent, 2)}%)`,
    `- Tegangan di Beban : ${formatEngineeringNumber(out.receivingVoltageV, 2)} V`,
    `- Status Toleransi  : ${out.statusLabel}`,
    `- Status KHA Awal   : ${out.ampacity.warningTitle}${
      out.ampacity.referenceKhaA !== null
        ? ` (Acuan ~${out.ampacity.referenceKhaA} A)`
        : ''
    }`
  );

  lines.push('', 'Rekomendasi Kabel Minimum:');
  if (!recommendation.ok) {
    lines.push(`- Batas ΔV% yang diuji belum valid (${recommendation.message}).`);
  } else if (recommendation.data.found && recommendation.data.recommended) {
    const rec = recommendation.data.recommended;
    lines.push(
      `- Batas Uji         : ΔV ≤ ${formatEngineeringNumber(recommendation.data.maxDropPercent, 1).replace(/,0$/, '')}%`,
      `- Ukuran Rekomendasi: ${rec.areaMm2} mm²`,
      `- ΔV% pada Ukuran   : ${formatEngineeringNumber(rec.voltageDropPercent, 2)}% (${formatEngineeringNumber(rec.voltageDropV, 2)} V)`,
      `- KHA Referensi     : ~${rec.referenceKhaA} A`,
      `- Faktor Penentu    : ${rec.determiningFactorLabel}`
    );
  } else {
    lines.push(
      `- Batas Uji         : ΔV ≤ ${formatEngineeringNumber(recommendation.data.maxDropPercent, 1).replace(/,0$/, '')}%`,
      `- Status            : ${recommendation.data.statusTitle}`,
      `- Kebutuhan Teoritis: ~${formatEngineeringNumber(recommendation.data.theoreticalMinAreaForVdMm2, 1)} mm² (melebihi daftar standar 0,75–120 mm²)`
    );
  }

  lines.push(
    '',
    'Catatan:',
    'Nilai KHA dan rekomendasi ukuran kabel bersifat acuan awal/screening, sehingga perlu disesuaikan dengan kondisi pemasangan aktual dan standar instalasi yang berlaku (PUIL / IEC).'
  );

  return {
    ok: true,
    data: lines.join('\n'),
  };
}

// ============================================================================
// MODUL 2: DAYA 3-FASA & PERBAIKAN FAKTOR DAYA
// ============================================================================

export type ThreePhaseInputMode = 'vi_cosphi' | 'ps_direct';

export interface ThreePhasePowerInput {
  inputMode: ThreePhaseInputMode;
  lineVoltageV: number; // Tegangan line-to-line (V_L)
  lineCurrentA?: number; // Arus saluran (I_L) - untuk mode vi_cosphi
  cosPhi?: number; // Faktor daya - untuk mode vi_cosphi
  activePowerKw?: number; // Daya aktif P (kW) - untuk mode ps_direct
  apparentPowerKva?: number; // Daya semu S (kVA) - untuk mode ps_direct
}

export interface ThreePhasePowerOutput {
  activePowerKw: number; // P (kW)
  reactivePowerKvar: number; // Q (kVAR)
  apparentPowerKva: number; // S (kVA)
  cosPhi: number; // Faktor daya (cos φ)
  sinPhi: number; // Faktor reaktif (sin φ)
  phaseAngleDeg: number; // Sudut fasa φ (derajat)
  lineCurrentA: number; // Arus saluran I_L (A)
}

/**
 * Menghitung besaran Daya 3-Fasa Seimbang:
 * - Mode V_L, I_L, cos φ:
 *   S = (√3 × V_L × I_L) / 1000  [kVA]
 *   P = S × cos(φ)               [kW]
 *   Q = S × sin(φ)               [kVAR], dengan sin(φ) = √(1 - cos²(φ))
 *
 * - Mode P & S langsung:
 *   cos(φ) = P / S
 *   Q = √(S² - P²)               [kVAR]
 *   I_L = (S × 1000) / (√3 × V_L) [A]
 */
export function calculateThreePhasePower(
  input: ThreePhasePowerInput
): CalculationResult<ThreePhasePowerOutput> {
  const errors: Record<string, string> = {};

  if (!isValidPositiveFinite(input.lineVoltageV)) {
    errors.lineVoltageV = 'Tegangan line-to-line (V_L) harus lebih besar dari 0 V.';
  }

  if (input.inputMode === 'vi_cosphi') {
    const current = input.lineCurrentA ?? NaN;
    const cosPhi = input.cosPhi ?? NaN;

    if (!isValidPositiveFinite(current)) {
      errors.lineCurrentA = 'Arus saluran (I_L) harus lebih besar dari 0 A.';
    }
    if (!Number.isFinite(cosPhi) || cosPhi <= 0 || cosPhi > 1) {
      errors.cosPhi = 'Faktor daya (cos φ) harus berada di antara 0,01 hingga 1,00.';
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, message: Object.values(errors)[0], errors };
    }

    const apparentPowerKva = (Math.sqrt(3) * input.lineVoltageV * current) / 1000;
    const activePowerKw = apparentPowerKva * cosPhi;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const reactivePowerKvar = apparentPowerKva * sinPhi;
    const phaseAngleDeg = (Math.acos(cosPhi) * 180) / Math.PI;

    return {
      ok: true,
      data: {
        activePowerKw,
        reactivePowerKvar,
        apparentPowerKva,
        cosPhi,
        sinPhi,
        phaseAngleDeg,
        lineCurrentA: current,
      },
    };
  }

  // Mode ps_direct: hitung cos phi, Q, dan arus dari P dan S
  const activeP = input.activePowerKw ?? NaN;
  const apparentS = input.apparentPowerKva ?? NaN;

  if (!isValidPositiveFinite(activeP)) {
    errors.activePowerKw = 'Daya aktif (P) harus lebih besar dari 0 kW.';
  }
  if (!isValidPositiveFinite(apparentS)) {
    errors.apparentPowerKva = 'Daya semu (S) harus lebih besar dari 0 kVA.';
  } else if (isValidPositiveFinite(activeP) && activeP > apparentS) {
    errors.activePowerKw = 'Daya aktif (P) tidak boleh lebih besar daripada daya semu (S).';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, message: Object.values(errors)[0], errors };
  }

  const cosPhi = activeP / apparentS;
  const reactivePowerKvar = Math.sqrt(Math.max(0, apparentS * apparentS - activeP * activeP));
  const sinPhi = reactivePowerKvar / apparentS;
  const phaseAngleDeg = (Math.acos(Math.min(1, cosPhi)) * 180) / Math.PI;
  const lineCurrentA = (apparentS * 1000) / (Math.sqrt(3) * input.lineVoltageV);

  return {
    ok: true,
    data: {
      activePowerKw: activeP,
      reactivePowerKvar,
      apparentPowerKva: apparentS,
      cosPhi,
      sinPhi,
      phaseAngleDeg,
      lineCurrentA,
    },
  };
}

export type CapacitorConnectionType = 'delta' | 'star';

export interface PowerFactorCorrectionInput {
  activePowerKw: number; // P (kW)
  lineVoltageV: number; // V_L (V)
  frequencyHz: number; // f (Hz)
  initialCosPhi: number; // cos φ₁ awal
  targetCosPhi: number; // cos φ₂ target
  connection: CapacitorConnectionType;
}

export interface PowerFactorCorrectionOutput {
  initialReactiveKvar: number; // Q₁ = P × tan(φ₁)
  targetReactiveKvar: number; // Q₂ = P × tan(φ₂)
  requiredQcKvar: number; // Qc = P × (tan φ₁ - tan φ₂)
  initialApparentKva: number; // S₁ = P / cos φ₁
  targetApparentKva: number; // S₂ = P / cos φ₂
  initialCurrentA: number; // I₁ (A)
  targetCurrentA: number; // I₂ (A)
  currentReductionPercent: number; // Penghematan arus saluran (%)
  capacitancePerBranchUf: number; // Kapasitansi tiap lengan kapasitor (μF)
  totalThreePhaseCapacitanceUf: number; // Total 3 lengan (μF)
}

/**
 * Menghitung kebutuhan kapasitor bank untuk perbaikan faktor daya (Power Factor Correction):
 *
 * 1. Sudut fasa awal & target:
 *    φ₁ = arccos(cos φ₁),  φ₂ = arccos(cos φ₂)
 * 2. Kebutuhan daya reaktif kapasitor:
 *    Qc = P × (tan φ₁ - tan φ₂)  [kVAR]
 * 3. Estimasi kapasitansi tiap fasa/lengan pada tegangan V_L & frekuensi f:
 *    - Koneksi Delta (Δ, tegangan tiap kapasitor = V_L):
 *      C_Δ = (Qc × 1000) / (3 × 2π × f × V_L²) × 10⁶  [μF]
 *    - Koneksi Star (Y, tegangan tiap kapasitor = V_L / √3):
 *      C_Y = (Qc × 1000) / (2π × f × V_L²) × 10⁶  [μF]  (= 3 × C_Δ)
 */
export function calculatePowerFactorCorrection(
  input: PowerFactorCorrectionInput
): CalculationResult<PowerFactorCorrectionOutput> {
  const errors: Record<string, string> = {};

  if (!isValidPositiveFinite(input.activePowerKw)) {
    errors.activePowerKw = 'Daya aktif (P) harus lebih besar dari 0 kW.';
  }
  if (!isValidPositiveFinite(input.lineVoltageV)) {
    errors.lineVoltageV = 'Tegangan line-to-line (V_L) harus lebih besar dari 0 V.';
  }
  if (!isValidPositiveFinite(input.frequencyHz)) {
    errors.frequencyHz = 'Frekuensi (f) harus lebih besar dari 0 Hz.';
  }
  if (
    !Number.isFinite(input.initialCosPhi) ||
    input.initialCosPhi <= 0 ||
    input.initialCosPhi >= 1
  ) {
    errors.initialCosPhi = 'cos φ awal harus di antara 0,01 dan < 1,00 untuk perbaikan.';
  }
  if (
    !Number.isFinite(input.targetCosPhi) ||
    input.targetCosPhi <= 0 ||
    input.targetCosPhi > 1
  ) {
    errors.targetCosPhi = 'cos φ target harus berada di antara 0,01 hingga 1,00.';
  } else if (
    Number.isFinite(input.initialCosPhi) &&
    input.targetCosPhi <= input.initialCosPhi
  ) {
    errors.targetCosPhi = 'cos φ target harus lebih besar daripada cos φ awal.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, message: Object.values(errors)[0], errors };
  }

  const phi1 = Math.acos(input.initialCosPhi);
  const phi2 = Math.acos(input.targetCosPhi);

  const initialReactiveKvar = input.activePowerKw * Math.tan(phi1);
  const targetReactiveKvar = input.activePowerKw * Math.tan(phi2);
  const requiredQcKvar = initialReactiveKvar - targetReactiveKvar;

  const initialApparentKva = input.activePowerKw / input.initialCosPhi;
  const targetApparentKva = input.activePowerKw / input.targetCosPhi;

  const initialCurrentA = (initialApparentKva * 1000) / (Math.sqrt(3) * input.lineVoltageV);
  const targetCurrentA = (targetApparentKva * 1000) / (Math.sqrt(3) * input.lineVoltageV);
  const currentReductionPercent = ((initialCurrentA - targetCurrentA) / initialCurrentA) * 100;

  // Hitung kapasitansi berdasarkan konfigurasi kapasitor bank 3-fasa
  const qcVar = requiredQcKvar * 1000;
  const omega = 2 * Math.PI * input.frequencyHz;
  const vSquared = input.lineVoltageV * input.lineVoltageV;

  // Delta: V_cap = V_L => C = Qc_var / (3 × ω × V_L²)
  // Star:  V_cap = V_L / √3 => C = Qc_var / (ω × V_L²)
  const capacitanceFaradsPerBranch =
    input.connection === 'delta' ? qcVar / (3 * omega * vSquared) : qcVar / (omega * vSquared);

  const capacitancePerBranchUf = capacitanceFaradsPerBranch * 1e6;
  const totalThreePhaseCapacitanceUf = capacitancePerBranchUf * 3;

  return {
    ok: true,
    data: {
      initialReactiveKvar,
      targetReactiveKvar,
      requiredQcKvar,
      initialApparentKva,
      targetApparentKva,
      initialCurrentA,
      targetCurrentA,
      currentReductionPercent,
      capacitancePerBranchUf,
      totalThreePhaseCapacitanceUf,
    },
  };
}

// ============================================================================
// MODUL 3A: KALKULATOR KODE WARNA RESISTOR (4, 5, DAN 6 GELANG)
// ============================================================================

export type ResistorBandCount = 4 | 5 | 6;

export type ResistorColorKey =
  | 'black'
  | 'brown'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'violet'
  | 'grey'
  | 'white'
  | 'gold'
  | 'silver';

export interface ResistorColorSpec {
  key: ResistorColorKey;
  labelId: string;
  hex: string;
  textHex: string;
  digit: number | null;
  multiplier: number | null;
  tolerancePercent: number | null;
  tempCoeffPpm: number | null;
}

export const RESISTOR_COLOR_TABLE: Record<ResistorColorKey, ResistorColorSpec> = {
  black: {
    key: 'black',
    labelId: 'Hitam',
    hex: '#1E293B',
    textHex: '#FFFFFF',
    digit: 0,
    multiplier: 1,
    tolerancePercent: null,
    tempCoeffPpm: 250,
  },
  brown: {
    key: 'brown',
    labelId: 'Cokelat',
    hex: '#78350F',
    textHex: '#FFFFFF',
    digit: 1,
    multiplier: 10,
    tolerancePercent: 1,
    tempCoeffPpm: 100,
  },
  red: {
    key: 'red',
    labelId: 'Merah',
    hex: '#DC2626',
    textHex: '#FFFFFF',
    digit: 2,
    multiplier: 100,
    tolerancePercent: 2,
    tempCoeffPpm: 50,
  },
  orange: {
    key: 'orange',
    labelId: 'Jingga',
    hex: '#EA580C',
    textHex: '#FFFFFF',
    digit: 3,
    multiplier: 1000,
    tolerancePercent: null,
    tempCoeffPpm: 15,
  },
  yellow: {
    key: 'yellow',
    labelId: 'Kuning',
    hex: '#EAB308',
    textHex: '#0F172A',
    digit: 4,
    multiplier: 10000,
    tolerancePercent: null,
    tempCoeffPpm: 25,
  },
  green: {
    key: 'green',
    labelId: 'Hijau',
    hex: '#16A34A',
    textHex: '#FFFFFF',
    digit: 5,
    multiplier: 100000,
    tolerancePercent: 0.5,
    tempCoeffPpm: 20,
  },
  blue: {
    key: 'blue',
    labelId: 'Biru',
    hex: '#2563EB',
    textHex: '#FFFFFF',
    digit: 6,
    multiplier: 1000000,
    tolerancePercent: 0.25,
    tempCoeffPpm: 10,
  },
  violet: {
    key: 'violet',
    labelId: 'Ungu',
    hex: '#7C3AED',
    textHex: '#FFFFFF',
    digit: 7,
    multiplier: 10000000,
    tolerancePercent: 0.1,
    tempCoeffPpm: 5,
  },
  grey: {
    key: 'grey',
    labelId: 'Abu-abu',
    hex: '#64748B',
    textHex: '#FFFFFF',
    digit: 8,
    multiplier: 100000000,
    tolerancePercent: 0.05,
    tempCoeffPpm: 1,
  },
  white: {
    key: 'white',
    labelId: 'Putih',
    hex: '#F8FAFC',
    textHex: '#0F172A',
    digit: 9,
    multiplier: 1000000000,
    tolerancePercent: null,
    tempCoeffPpm: null,
  },
  gold: {
    key: 'gold',
    labelId: 'Emas',
    hex: '#D97706',
    textHex: '#FFFFFF',
    digit: null,
    multiplier: 0.1,
    tolerancePercent: 5,
    tempCoeffPpm: null,
  },
  silver: {
    key: 'silver',
    labelId: 'Perak',
    hex: '#94A3B8',
    textHex: '#0F172A',
    digit: null,
    multiplier: 0.01,
    tolerancePercent: 10,
    tempCoeffPpm: null,
  },
};

export const FIRST_DIGIT_COLORS: ResistorColorKey[] = [
  'brown',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'violet',
  'grey',
  'white',
];

export const DIGIT_COLORS: ResistorColorKey[] = ['black', ...FIRST_DIGIT_COLORS];

export const MULTIPLIER_COLORS: ResistorColorKey[] = [
  'black',
  'brown',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'violet',
  'grey',
  'white',
  'gold',
  'silver',
];

export const TOLERANCE_COLORS: ResistorColorKey[] = [
  'brown',
  'red',
  'green',
  'blue',
  'violet',
  'grey',
  'gold',
  'silver',
];

export const TEMP_COEFF_COLORS: ResistorColorKey[] = [
  'black',
  'brown',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'violet',
  'grey',
];

export interface ResistorCalculationInput {
  bandCount: ResistorBandCount;
  bands: ResistorColorKey[]; // Panjang 4, 5, atau 6
}

export interface ResistorCalculationOutput {
  resistanceOhms: number;
  formattedResistance: string;
  tolerancePercent: number;
  minOhms: number;
  maxOhms: number;
  formattedRange: string;
  tempCoeffPpm: number | null; // Khusus 6 gelang
  significantDigits: number;
  multiplier: number;
}

export function formatResistanceOhms(ohms: number): string {
  if (!Number.isFinite(ohms)) return '—';
  if (ohms >= 1e9) {
    return `${parseFloat((ohms / 1e9).toFixed(3)).toLocaleString('id-ID')} GΩ`;
  }
  if (ohms >= 1e6) {
    return `${parseFloat((ohms / 1e6).toFixed(3)).toLocaleString('id-ID')} MΩ`;
  }
  if (ohms >= 1e3) {
    return `${parseFloat((ohms / 1e3).toFixed(3)).toLocaleString('id-ID')} kΩ`;
  }
  return `${parseFloat(ohms.toFixed(3)).toLocaleString('id-ID')} Ω`;
}

/**
 * Menghitung nilai resistansi, rentang toleransi, dan koefisien suhu (TCR)
 * berdasarkan kode warna IEC 60062 untuk resistor 4, 5, dan 6 gelang.
 *
 * - 4 Gelang: R = (D1 × 10 + D2) × Pengali  ± Toleransi
 * - 5 Gelang: R = (D1 × 100 + D2 × 10 + D3) × Pengali  ± Toleransi
 * - 6 Gelang: Sama dengan 5 Gelang + Gelang ke-6 sebagai koefisien suhu (ppm/K)
 */
export function calculateResistorColorCode(
  input: ResistorCalculationInput
): CalculationResult<ResistorCalculationOutput> {
  const expectedLength = input.bandCount;
  if (input.bands.length < expectedLength) {
    return {
      ok: false,
      message: `Konfigurasi resistor ${expectedLength} gelang membutuhkan ${expectedLength} warna.`,
      errors: { bands: 'Jumlah gelang warna tidak lengkap.' },
    };
  }

  const d1 = RESISTOR_COLOR_TABLE[input.bands[0]].digit;
  const d2 = RESISTOR_COLOR_TABLE[input.bands[1]].digit;

  if (d1 === null || d2 === null) {
    return {
      ok: false,
      message: 'Gelang digit tidak boleh menggunakan warna Emas atau Perak.',
      errors: { bands: 'Warna gelang digit tidak valid.' },
    };
  }

  let significantDigits = 0;
  let multiplierIndex = 2;
  let toleranceIndex = 3;

  if (input.bandCount === 4) {
    significantDigits = d1 * 10 + d2;
    multiplierIndex = 2;
    toleranceIndex = 3;
  } else {
    const d3 = RESISTOR_COLOR_TABLE[input.bands[2]].digit;
    if (d3 === null) {
      return {
        ok: false,
        message: 'Gelang digit ke-3 tidak boleh menggunakan warna Emas atau Perak.',
        errors: { bands: 'Warna gelang digit ke-3 tidak valid.' },
      };
    }
    significantDigits = d1 * 100 + d2 * 10 + d3;
    multiplierIndex = 3;
    toleranceIndex = 4;
  }

  const multiplier = RESISTOR_COLOR_TABLE[input.bands[multiplierIndex]].multiplier;
  const tolerancePercent = RESISTOR_COLOR_TABLE[input.bands[toleranceIndex]].tolerancePercent;

  if (multiplier === null) {
    return {
      ok: false,
      message: 'Warna pengali tidak valid.',
      errors: { multiplier: 'Pilih warna pengali yang valid.' },
    };
  }

  if (tolerancePercent === null) {
    return {
      ok: false,
      message: 'Warna toleransi tidak valid (gunakan Cokelat, Merah, Hijau, Biru, Ungu, Abu-abu, Emas, atau Perak).',
      errors: { tolerance: 'Warna toleransi tidak memiliki nilai standar.' },
    };
  }

  let tempCoeffPpm: number | null = null;
  if (input.bandCount === 6) {
    tempCoeffPpm = RESISTOR_COLOR_TABLE[input.bands[5]].tempCoeffPpm;
    if (tempCoeffPpm === null) {
      return {
        ok: false,
        message: 'Warna gelang ke-6 tidak memiliki nilai koefisien suhu (TCR) standar.',
        errors: { tempCoeff: 'Pilih warna TCR standar.' },
      };
    }
  }

  const resistanceOhms = significantDigits * multiplier;
  const delta = resistanceOhms * (tolerancePercent / 100);
  const minOhms = resistanceOhms - delta;
  const maxOhms = resistanceOhms + delta;

  return {
    ok: true,
    data: {
      resistanceOhms,
      formattedResistance: formatResistanceOhms(resistanceOhms),
      tolerancePercent,
      minOhms,
      maxOhms,
      formattedRange: `${formatResistanceOhms(minOhms)} – ${formatResistanceOhms(maxOhms)}`,
      tempCoeffPpm,
      significantDigits,
      multiplier,
    },
  };
}

// ============================================================================
// MODUL 3B: REAKTANSI INDUKTIF, KAPASITIF & FREKUENSI RESONANSI LC
// ============================================================================

export type InductanceUnit = 'uH' | 'mH' | 'H';
export type CapacitanceUnit = 'pF' | 'nF' | 'uF' | 'mF';
export type FrequencyUnit = 'Hz' | 'kHz' | 'MHz';

export const INDUCTANCE_MULTIPLIER: Record<InductanceUnit, number> = {
  uH: 1e-6,
  mH: 1e-3,
  H: 1,
};

export const CAPACITANCE_MULTIPLIER: Record<CapacitanceUnit, number> = {
  pF: 1e-12,
  nF: 1e-9,
  uF: 1e-6,
  mF: 1e-3,
};

export const FREQUENCY_MULTIPLIER: Record<FrequencyUnit, number> = {
  Hz: 1,
  kHz: 1e3,
  MHz: 1e6,
};

export interface ReactanceResonanceInput {
  inductanceValue: number;
  inductanceUnit: InductanceUnit;
  capacitanceValue: number;
  capacitanceUnit: CapacitanceUnit;
  frequencyValue: number;
  frequencyUnit: FrequencyUnit;
}

export interface ReactanceResonanceOutput {
  inductanceHenry: number;
  capacitanceFarad: number;
  frequencyHz: number;
  inductiveReactanceOhm: number; // X_L = 2πfL
  capacitiveReactanceOhm: number; // X_C = 1 / (2πfC)
  netSeriesReactanceOhm: number; // |X_L - X_C|
  resonantFrequencyHz: number; // f_r = 1 / (2π√(LC))
  formattedResonantFrequency: string;
  circuitBehavior: 'inductive' | 'capacitive' | 'resonant';
  circuitBehaviorLabel: string;
}

export function formatFrequencyHz(hz: number): string {
  if (!Number.isFinite(hz)) return '—';
  if (hz >= 1e6) {
    return `${(hz / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 3 })} MHz`;
  }
  if (hz >= 1e3) {
    return `${(hz / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 3 })} kHz`;
  }
  return `${hz.toLocaleString('id-ID', { maximumFractionDigits: 3 })} Hz`;
}

export function formatOhms(ohms: number): string {
  if (!Number.isFinite(ohms)) return '—';
  if (ohms >= 1e6) {
    return `${(ohms / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 3 })} MΩ`;
  }
  if (ohms >= 1e3) {
    return `${(ohms / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 3 })} kΩ`;
  }
  return `${ohms.toLocaleString('id-ID', { maximumFractionDigits: 3 })} Ω`;
}

/**
 * Menghitung reaktansi induktif (X_L), reaktansi kapasitif (X_C),
 * dan frekuensi resonansi LC (f_r):
 *
 * - Reaktansi Induktif:  X_L = 2π × f × L  [Ω]
 * - Reaktansi Kapasitif: X_C = 1 / (2π × f × C)  [Ω]
 * - Frekuensi Resonansi: f_r = 1 / (2π × √(L × C))  [Hz]
 */
export function calculateReactanceAndResonance(
  input: ReactanceResonanceInput
): CalculationResult<ReactanceResonanceOutput> {
  const errors: Record<string, string> = {};

  if (!isValidPositiveFinite(input.inductanceValue)) {
    errors.inductanceValue = 'Nilai induktansi (L) harus lebih besar dari 0.';
  }
  if (!isValidPositiveFinite(input.capacitanceValue)) {
    errors.capacitanceValue = 'Nilai kapasitansi (C) harus lebih besar dari 0.';
  }
  if (!isValidPositiveFinite(input.frequencyValue)) {
    errors.frequencyValue = 'Nilai frekuensi operasi (f) harus lebih besar dari 0.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, message: Object.values(errors)[0], errors };
  }

  const inductanceHenry = input.inductanceValue * INDUCTANCE_MULTIPLIER[input.inductanceUnit];
  const capacitanceFarad =
    input.capacitanceValue * CAPACITANCE_MULTIPLIER[input.capacitanceUnit];
  const frequencyHz = input.frequencyValue * FREQUENCY_MULTIPLIER[input.frequencyUnit];

  const omega = 2 * Math.PI * frequencyHz;
  const inductiveReactanceOhm = omega * inductanceHenry;
  const capacitiveReactanceOhm = 1 / (omega * capacitanceFarad);
  const netSeriesReactanceOhm = Math.abs(inductiveReactanceOhm - capacitiveReactanceOhm);

  const resonantFrequencyHz = 1 / (2 * Math.PI * Math.sqrt(inductanceHenry * capacitanceFarad));

  const relativeDiff =
    Math.abs(inductiveReactanceOhm - capacitiveReactanceOhm) /
    Math.max(inductiveReactanceOhm, capacitiveReactanceOhm);

  let circuitBehavior: 'inductive' | 'capacitive' | 'resonant' = 'inductive';
  let circuitBehaviorLabel = 'Dominan Induktif (X_L > X_C)';

  if (relativeDiff <= 0.01) {
    circuitBehavior = 'resonant';
    circuitBehaviorLabel = 'Mendekati / Kondisi Resonansi (X_L ≈ X_C)';
  } else if (capacitiveReactanceOhm > inductiveReactanceOhm) {
    circuitBehavior = 'capacitive';
    circuitBehaviorLabel = 'Dominan Kapasitif (X_C > X_L)';
  }

  return {
    ok: true,
    data: {
      inductanceHenry,
      capacitanceFarad,
      frequencyHz,
      inductiveReactanceOhm,
      capacitiveReactanceOhm,
      netSeriesReactanceOhm,
      resonantFrequencyHz,
      formattedResonantFrequency: formatFrequencyHz(resonantFrequencyHz),
      circuitBehavior,
      circuitBehaviorLabel,
    },
  };
}

// ============================================================================
// MODUL 3C: KALKULATOR TRANSFORMATOR IDEAL (STEP-UP / STEP-DOWN)
// ============================================================================

export type TransformerSolveTarget =
  | 'find_v2_i2' // Diketahui V1, N1, N2, I1 -> Cari V2 & I2
  | 'find_v1_i1' // Diketahui V2, N1, N2, I2 -> Cari V1 & I1
  | 'find_n2_i2' // Diketahui V1, V2, N1, I1 -> Cari N2 & I2
  | 'find_n1_i1'; // Diketahui V1, V2, N2, I2 -> Cari N1 & I1

export type TransformerType = 'step_up' | 'step_down' | 'isolation';

export interface TransformerInput {
  solveTarget: TransformerSolveTarget;
  primaryVoltageV?: number; // V1
  secondaryVoltageV?: number; // V2
  primaryTurns?: number; // N1
  secondaryTurns?: number; // N2
  primaryCurrentA?: number; // I1
  secondaryCurrentA?: number; // I2
}

export interface TransformerOutput {
  primaryVoltageV: number;
  secondaryVoltageV: number;
  primaryTurns: number;
  secondaryTurns: number;
  primaryCurrentA: number;
  secondaryCurrentA: number;
  apparentPowerVa: number; // S = V1 × I1 = V2 × I2
  turnsRatio: number; // a = N1 / N2
  turnsRatioFormatted: string; // Mis. "9,17 : 1" atau "1 : 2,00"
  transformerType: TransformerType;
  transformerTypeLabel: string;
}

/**
 * Menghitung parameter Transformator Ideal berdasarkan hukum konservasi fluks & daya:
 *   V1 / V2 = N1 / N2 = I2 / I1
 *   S = V1 × I1 = V2 × I2  [VA]
 */
export function calculateIdealTransformer(
  input: TransformerInput
): CalculationResult<TransformerOutput> {
  const errors: Record<string, string> = {};

  let v1 = 0;
  let v2 = 0;
  let n1 = 0;
  let n2 = 0;
  let i1 = 0;
  let i2 = 0;

  if (input.solveTarget === 'find_v2_i2') {
    if (!isValidPositiveFinite(input.primaryVoltageV ?? NaN))
      errors.primaryVoltageV = 'Tegangan primer (V1) harus lebih besar dari 0 V.';
    if (!isValidPositiveFinite(input.primaryTurns ?? NaN))
      errors.primaryTurns = 'Jumlah lilitan primer (N1) harus lebih besar dari 0.';
    if (!isValidPositiveFinite(input.secondaryTurns ?? NaN))
      errors.secondaryTurns = 'Jumlah lilitan sekunder (N2) harus lebih besar dari 0.';
    if (!isValidPositiveFinite(input.primaryCurrentA ?? NaN))
      errors.primaryCurrentA = 'Arus primer (I1) harus lebih besar dari 0 A.';

    if (Object.keys(errors).length > 0) {
      return { ok: false, message: Object.values(errors)[0], errors };
    }

    v1 = input.primaryVoltageV!;
    n1 = input.primaryTurns!;
    n2 = input.secondaryTurns!;
    i1 = input.primaryCurrentA!;
    v2 = v1 * (n2 / n1);
    i2 = i1 * (n1 / n2);
  } else if (input.solveTarget === 'find_v1_i1') {
    if (!isValidPositiveFinite(input.secondaryVoltageV ?? NaN))
      errors.secondaryVoltageV = 'Tegangan sekunder (V2) harus lebih besar dari 0 V.';
    if (!isValidPositiveFinite(input.primaryTurns ?? NaN))
      errors.primaryTurns = 'Jumlah lilitan primer (N1) harus lebih besar dari 0.';
    if (!isValidPositiveFinite(input.secondaryTurns ?? NaN))
      errors.secondaryTurns = 'Jumlah lilitan sekunder (N2) harus lebih besar dari 0.';
    if (!isValidPositiveFinite(input.secondaryCurrentA ?? NaN))
      errors.secondaryCurrentA = 'Arus sekunder (I2) harus lebih besar dari 0 A.';

    if (Object.keys(errors).length > 0) {
      return { ok: false, message: Object.values(errors)[0], errors };
    }

    v2 = input.secondaryVoltageV!;
    n1 = input.primaryTurns!;
    n2 = input.secondaryTurns!;
    i2 = input.secondaryCurrentA!;
    v1 = v2 * (n1 / n2);
    i1 = i2 * (n2 / n1);
  } else if (input.solveTarget === 'find_n2_i2') {
    if (!isValidPositiveFinite(input.primaryVoltageV ?? NaN))
      errors.primaryVoltageV = 'Tegangan primer (V1) harus lebih besar dari 0 V.';
    if (!isValidPositiveFinite(input.secondaryVoltageV ?? NaN))
      errors.secondaryVoltageV = 'Tegangan sekunder (V2) harus lebih besar dari 0 V.';
    if (!isValidPositiveFinite(input.primaryTurns ?? NaN))
      errors.primaryTurns = 'Jumlah lilitan primer (N1) harus lebih besar dari 0.';
    if (!isValidPositiveFinite(input.primaryCurrentA ?? NaN))
      errors.primaryCurrentA = 'Arus primer (I1) harus lebih besar dari 0 A.';

    if (Object.keys(errors).length > 0) {
      return { ok: false, message: Object.values(errors)[0], errors };
    }

    v1 = input.primaryVoltageV!;
    v2 = input.secondaryVoltageV!;
    n1 = input.primaryTurns!;
    i1 = input.primaryCurrentA!;
    n2 = n1 * (v2 / v1);
    i2 = i1 * (v1 / v2);
  } else {
    // find_n1_i1
    if (!isValidPositiveFinite(input.primaryVoltageV ?? NaN))
      errors.primaryVoltageV = 'Tegangan primer (V1) harus lebih besar dari 0 V.';
    if (!isValidPositiveFinite(input.secondaryVoltageV ?? NaN))
      errors.secondaryVoltageV = 'Tegangan sekunder (V2) harus lebih besar dari 0 V.';
    if (!isValidPositiveFinite(input.secondaryTurns ?? NaN))
      errors.secondaryTurns = 'Jumlah lilitan sekunder (N2) harus lebih besar dari 0.';
    if (!isValidPositiveFinite(input.secondaryCurrentA ?? NaN))
      errors.secondaryCurrentA = 'Arus sekunder (I2) harus lebih besar dari 0 A.';

    if (Object.keys(errors).length > 0) {
      return { ok: false, message: Object.values(errors)[0], errors };
    }

    v1 = input.primaryVoltageV!;
    v2 = input.secondaryVoltageV!;
    n2 = input.secondaryTurns!;
    i2 = input.secondaryCurrentA!;
    n1 = n2 * (v1 / v2);
    i1 = i2 * (v2 / v1);
  }

  const apparentPowerVa = v1 * i1;
  const turnsRatio = n1 / n2;

  let transformerType: TransformerType = 'isolation';
  let transformerTypeLabel = 'Rasio 1 : 1 (Trafo Isolasi)';

  if (Math.abs(v2 - v1) / v1 > 0.0005) {
    if (v2 > v1) {
      transformerType = 'step_up';
      transformerTypeLabel = 'Step-Up (Penaik Tegangan)';
    } else {
      transformerType = 'step_down';
      transformerTypeLabel = 'Step-Down (Penurun Tegangan)';
    }
  }

  const turnsRatioFormatted =
    turnsRatio >= 1
      ? `${formatEngineeringNumber(turnsRatio, 2)} : 1`
      : `1 : ${formatEngineeringNumber(1 / turnsRatio, 2)}`;

  return {
    ok: true,
    data: {
      primaryVoltageV: v1,
      secondaryVoltageV: v2,
      primaryTurns: n1,
      secondaryTurns: n2,
      primaryCurrentA: i1,
      secondaryCurrentA: i2,
      apparentPowerVa,
      turnsRatio,
      turnsRatioFormatted,
      transformerType,
      transformerTypeLabel,
    },
  };
}

// ============================================================================
// MODUL 3D: KALKULATOR FILTER PASIF RC & RL (FREKUENSI CUTOFF fc)
// ============================================================================

export type PassiveFilterFamily = 'rc' | 'rl';
export type PassiveFilterTopology = 'low_pass' | 'high_pass';
export type ResistanceUnit = 'Ohm' | 'kOhm' | 'MOhm';

export const RESISTANCE_MULTIPLIER: Record<ResistanceUnit, number> = {
  Ohm: 1,
  kOhm: 1e3,
  MOhm: 1e6,
};

export interface PassiveFilterInput {
  filterFamily: PassiveFilterFamily;
  topology: PassiveFilterTopology;
  resistanceValue: number;
  resistanceUnit: ResistanceUnit;
  capacitanceValue?: number;
  capacitanceUnit?: CapacitanceUnit;
  inductanceValue?: number;
  inductanceUnit?: InductanceUnit;
}

export interface PassiveFilterOutput {
  resistanceOhm: number;
  reactiveComponentSI: number; // Farad (RC) atau Henry (RL)
  cutoffFrequencyHz: number;
  formattedCutoffFrequency: string;
  timeConstantSec: number; // τ = R×C atau L/R
  angularCutoffRadSec: number; // ωc = 2π×fc
  formulaText: string;
  belowCutoffBehavior: string;
  atCutoffBehavior: string;
  aboveCutoffBehavior: string;
}

/**
 * Menghitung frekuensi cutoff (-3 dB) untuk filter pasif orde-1 RC dan RL:
 * - Filter RC (Low-Pass / High-Pass): fc = 1 / (2π × R × C)  [Hz], τ = R × C [s]
 * - Filter RL (Low-Pass / High-Pass): fc = R / (2π × L)      [Hz], τ = L / R [s]
 */
export function calculatePassiveFilter(
  input: PassiveFilterInput
): CalculationResult<PassiveFilterOutput> {
  const errors: Record<string, string> = {};

  if (!isValidPositiveFinite(input.resistanceValue)) {
    errors.resistanceValue = 'Nilai resistansi (R) harus lebih besar dari 0.';
  }

  if (input.filterFamily === 'rc') {
    if (!isValidPositiveFinite(input.capacitanceValue ?? NaN)) {
      errors.capacitanceValue = 'Nilai kapasitansi (C) harus lebih besar dari 0.';
    }
  } else {
    if (!isValidPositiveFinite(input.inductanceValue ?? NaN)) {
      errors.inductanceValue = 'Nilai induktansi (L) harus lebih besar dari 0.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, message: Object.values(errors)[0], errors };
  }

  const resistanceOhm = input.resistanceValue * RESISTANCE_MULTIPLIER[input.resistanceUnit];

  let reactiveComponentSI = 0;
  let cutoffFrequencyHz = 0;
  let timeConstantSec = 0;
  let formulaText = '';

  if (input.filterFamily === 'rc') {
    const capUnit = input.capacitanceUnit ?? 'uF';
    reactiveComponentSI = input.capacitanceValue! * CAPACITANCE_MULTIPLIER[capUnit];
    cutoffFrequencyHz = 1 / (2 * Math.PI * resistanceOhm * reactiveComponentSI);
    timeConstantSec = resistanceOhm * reactiveComponentSI;
    formulaText = 'fc = 1 / (2π · R · C)';
  } else {
    const indUnit = input.inductanceUnit ?? 'mH';
    reactiveComponentSI = input.inductanceValue! * INDUCTANCE_MULTIPLIER[indUnit];
    cutoffFrequencyHz = resistanceOhm / (2 * Math.PI * reactiveComponentSI);
    timeConstantSec = reactiveComponentSI / resistanceOhm;
    formulaText = 'fc = R / (2π · L)';
  }

  const angularCutoffRadSec = 2 * Math.PI * cutoffFrequencyHz;

  const isLowPass = input.topology === 'low_pass';
  const belowCutoffBehavior = isLowPass
    ? 'Di bawah fc (f < fc): Sinyal dilewatkan dengan redaman sangat kecil (daerah passband, penguatan mendekati 0 dB).'
    : 'Di bawah fc (f < fc): Sinyal frekuensi rendah dan komponen DC ditahan/diredam dengan kemiringan -20 dB/dekade.';

  const atCutoffBehavior =
    'Tepat pada fc (f = fc): Amplitudo sinyal keluaran turun menjadi 70,7% (-3 dB) dari amplitudo masukan, dengan pergeseran fasa 45°.';

  const aboveCutoffBehavior = isLowPass
    ? 'Di atas fc (f > fc): Sinyal frekuensi tinggi mulai diredam oleh rangkaian dengan kemiringan -20 dB/dekade (-6 dB/oktaf).'
    : 'Di atas fc (f > fc): Sinyal frekuensi tinggi dilewatkan menuju keluaran dengan redaman minimal (daerah passband).';

  return {
    ok: true,
    data: {
      resistanceOhm,
      reactiveComponentSI,
      cutoffFrequencyHz,
      formattedCutoffFrequency: formatFrequencyHz(cutoffFrequencyHz),
      timeConstantSec,
      angularCutoffRadSec,
      formulaText,
      belowCutoffBehavior,
      atCutoffBehavior,
      aboveCutoffBehavior,
    },
  };
}

// ============================================================================
// KASUS UJI VERIFIKASI HITUNGAN MANUAL (DETERMINISTIC TEST SUITE)
// ============================================================================

export interface ManualVerificationCase {
  id: string;
  moduleName: string;
  title: string;
  givenSummary: string;
  expectedSummary: string;
  verify: () => {
    passed: boolean;
    computedSummary: string;
    toleranceDetail: string;
  };
}

export const MANUAL_VERIFICATION_CASES: ManualVerificationCase[] = [
  {
    id: 'tc-vd-1p',
    moduleName: 'Jatuh Tegangan',
    title: 'Uji 1: AC 1-Fasa Tembaga 2,5 mm² (Kondisi Aman)',
    givenSummary: 'Vs = 220 V, I = 16 A, L = 30 m, A = 2,5 mm², Cu 20 °C (ρ = 0,01724), cos φ = 0,85',
    expectedSummary: 'ΔV = 5,627 V | %ΔV = 2,56% | Status: Aman (≤ 3%) · KHA ~18 A (Aman)',
    verify: () => {
      const res = calculateVoltageDrop({
        mode: 'ac1',
        sourceVoltage: 220,
        loadCurrent: 16,
        cableLength: 30,
        crossSection: 2.5,
        material: 'copper',
        temperatureMode: 'temp_20c',
        powerFactor: 0.85,
      });
      if (!res.ok) {
        return { passed: false, computedSummary: res.message, toleranceDetail: 'Gagal validasi' };
      }
      const expectedV = 5.627136;
      const expectedPct = 2.557789;
      const passed =
        Math.abs(res.data.voltageDropV - expectedV) < 0.002 &&
        Math.abs(res.data.voltageDropPercent - expectedPct) < 0.01 &&
        res.data.status === 'safe' &&
        res.data.ampacity.status === 'within';
      return {
        passed,
        computedSummary: `ΔV = ${res.data.voltageDropV.toFixed(3)} V | %ΔV = ${res.data.voltageDropPercent.toFixed(2)}% | Status: ${res.data.statusLabel}`,
        toleranceDetail: `Selisih terhadap hitungan manual: ${Math.abs(res.data.voltageDropV - expectedV).toExponential(2)} V`,
      };
    },
  },
  {
    id: 'tc-vd-3p',
    moduleName: 'Jatuh Tegangan',
    title: 'Uji 2: AC 3-Fasa Aluminium 16 mm² (Kondisi Kritis > 5%)',
    givenSummary: 'Vs = 380 V, I = 60 A, L = 150 m, A = 16 mm², Al 20 °C (ρ = 0,02826), cos φ = 0,80',
    expectedSummary: 'ΔV = 22,026 V | %ΔV = 5,80% | Status: Kritis (> 5%) · KHA ~60 A (Batas)',
    verify: () => {
      const res = calculateVoltageDrop({
        mode: 'ac3',
        sourceVoltage: 380,
        loadCurrent: 60,
        cableLength: 150,
        crossSection: 16,
        material: 'aluminum',
        temperatureMode: 'temp_20c',
        powerFactor: 0.8,
      });
      if (!res.ok) {
        return { passed: false, computedSummary: res.message, toleranceDetail: 'Gagal validasi' };
      }
      const expectedV = 22.026486;
      const expectedPct = 5.796444;
      const passed =
        Math.abs(res.data.voltageDropV - expectedV) < 0.005 &&
        Math.abs(res.data.voltageDropPercent - expectedPct) < 0.01 &&
        res.data.status === 'critical' &&
        res.data.ampacity.status === 'within';
      return {
        passed,
        computedSummary: `ΔV = ${res.data.voltageDropV.toFixed(3)} V | %ΔV = ${res.data.voltageDropPercent.toFixed(2)}% | Status: ${res.data.statusLabel}`,
        toleranceDetail: `Selisih terhadap hitungan manual: ${Math.abs(res.data.voltageDropV - expectedV).toExponential(2)} V`,
      };
    },
  },
  {
    id: 'tc-3p-power',
    moduleName: 'Daya 3-Fasa',
    title: 'Uji 3: Segitiga Daya 3-Fasa (380 V, 50 A, cos φ 0,80)',
    givenSummary: 'V_L = 380 V, I_L = 50 A, cos φ = 0,80',
    expectedSummary: 'S = 32,91 kVA | P = 26,33 kW | Q = 19,75 kVAR',
    verify: () => {
      const res = calculateThreePhasePower({
        inputMode: 'vi_cosphi',
        lineVoltageV: 380,
        lineCurrentA: 50,
        cosPhi: 0.8,
      });
      if (!res.ok) {
        return { passed: false, computedSummary: res.message, toleranceDetail: 'Gagal validasi' };
      }
      const passed =
        Math.abs(res.data.apparentPowerKva - 32.908965) < 0.01 &&
        Math.abs(res.data.activePowerKw - 26.327172) < 0.01 &&
        Math.abs(res.data.reactivePowerKvar - 19.745379) < 0.01;
      return {
        passed,
        computedSummary: `S = ${res.data.apparentPowerKva.toFixed(2)} kVA | P = ${res.data.activePowerKw.toFixed(2)} kW | Q = ${res.data.reactivePowerKvar.toFixed(2)} kVAR`,
        toleranceDetail: `Sesuai segitiga daya 3-4-5 (cos φ = 0,8; sin φ = 0,6)`,
      };
    },
  },
  {
    id: 'tc-pfc',
    moduleName: 'Perbaikan Faktor Daya',
    title: 'Uji 4: Kapasitor Bank 100 kW (cos φ 0,70 → 0,95 pada 380 V / 50 Hz)',
    givenSummary: 'P = 100 kW, V_L = 380 V, f = 50 Hz, cos φ₁ = 0,70 → cos φ₂ = 0,95, Koneksi Delta',
    expectedSummary: 'Qc = 69,15 kVAR | C_Δ = 508,12 μF per lengan',
    verify: () => {
      const res = calculatePowerFactorCorrection({
        activePowerKw: 100,
        lineVoltageV: 380,
        frequencyHz: 50,
        initialCosPhi: 0.7,
        targetCosPhi: 0.95,
        connection: 'delta',
      });
      if (!res.ok) {
        return { passed: false, computedSummary: res.message, toleranceDetail: 'Gagal validasi' };
      }
      const passed =
        Math.abs(res.data.requiredQcKvar - 69.152) < 0.02 &&
        Math.abs(res.data.capacitancePerBranchUf - 508.12) < 0.1;
      return {
        passed,
        computedSummary: `Qc = ${res.data.requiredQcKvar.toFixed(2)} kVAR | C_Δ = ${res.data.capacitancePerBranchUf.toFixed(2)} μF per lengan`,
        toleranceDetail: `Penurunan arus saluran: ${res.data.currentReductionPercent.toFixed(2)}%`,
      };
    },
  },
  {
    id: 'tc-resistor',
    moduleName: 'Komponen Pasif',
    title: 'Uji 5: Resistor 4 Gelang (Merah-Ungu-Jingga-Emas) & 6 Gelang',
    givenSummary: '4 Gelang: Merah, Ungu, Jingga, Emas | 6 Gelang: Cokelat, Hitam, Hitam, Merah, Cokelat, Biru',
    expectedSummary: '27 kΩ ±5% & 10 kΩ ±1% (10 ppm/K)',
    verify: () => {
      const r4 = calculateResistorColorCode({
        bandCount: 4,
        bands: ['red', 'violet', 'orange', 'gold'],
      });
      const r6 = calculateResistorColorCode({
        bandCount: 6,
        bands: ['brown', 'black', 'black', 'red', 'brown', 'blue'],
      });
      if (!r4.ok || !r6.ok) {
        return { passed: false, computedSummary: 'Error validasi', toleranceDetail: 'Gagal' };
      }
      const passed =
        r4.data.resistanceOhms === 27000 &&
        r4.data.tolerancePercent === 5 &&
        r6.data.resistanceOhms === 10000 &&
        r6.data.tolerancePercent === 1 &&
        r6.data.tempCoeffPpm === 10;
      return {
        passed,
        computedSummary: `${r4.data.formattedResistance} ±${r4.data.tolerancePercent}% & ${r6.data.formattedResistance} ±${r6.data.tolerancePercent}% (${r6.data.tempCoeffPpm} ppm/K)`,
        toleranceDetail: 'Tepat 0% galat terhadap tabel IEC 60062',
      };
    },
  },
  {
    id: 'tc-lc',
    moduleName: 'Komponen Pasif',
    title: 'Uji 6: Reaktansi & Resonansi LC (10 mH, 10 μF, 500 Hz)',
    givenSummary: 'L = 10 mH, C = 10 μF, f = 500 Hz',
    expectedSummary: 'X_L = 31,42 Ω | X_C = 31,83 Ω | f_r = 503,29 Hz',
    verify: () => {
      const res = calculateReactanceAndResonance({
        inductanceValue: 10,
        inductanceUnit: 'mH',
        capacitanceValue: 10,
        capacitanceUnit: 'uF',
        frequencyValue: 500,
        frequencyUnit: 'Hz',
      });
      if (!res.ok) {
        return { passed: false, computedSummary: res.message, toleranceDetail: 'Gagal' };
      }
      const passed =
        Math.abs(res.data.inductiveReactanceOhm - 31.4159) < 0.01 &&
        Math.abs(res.data.capacitiveReactanceOhm - 31.831) < 0.01 &&
        Math.abs(res.data.resonantFrequencyHz - 503.292) < 0.05;
      return {
        passed,
        computedSummary: `X_L = ${res.data.inductiveReactanceOhm.toFixed(2)} Ω | X_C = ${res.data.capacitiveReactanceOhm.toFixed(2)} Ω | f_r = ${res.data.resonantFrequencyHz.toFixed(2)} Hz`,
        toleranceDetail: 'Validasi batas pembagian nol & satuan mikro/mili akurat',
      };
    },
  },
  {
    id: 'tc-trafo',
    moduleName: 'Transformator Ideal',
    title: 'Uji 7: Trafo Step-Down 220 V → 24 V (1100 : 120 lilitan)',
    givenSummary: 'V1 = 220 V, N1 = 1100, N2 = 120, I1 = 0,5 A',
    expectedSummary: 'V2 = 24,00 V | I2 = 4,58 A | Rasio 9,17 : 1 (Step-Down)',
    verify: () => {
      const res = calculateIdealTransformer({
        solveTarget: 'find_v2_i2',
        primaryVoltageV: 220,
        primaryTurns: 1100,
        secondaryTurns: 120,
        primaryCurrentA: 0.5,
      });
      if (!res.ok) {
        return { passed: false, computedSummary: res.message, toleranceDetail: 'Gagal' };
      }
      const passed =
        Math.abs(res.data.secondaryVoltageV - 24) < 0.01 &&
        Math.abs(res.data.secondaryCurrentA - 4.5833) < 0.01 &&
        res.data.transformerType === 'step_down';
      return {
        passed,
        computedSummary: `V2 = ${res.data.secondaryVoltageV.toFixed(2)} V | I2 = ${res.data.secondaryCurrentA.toFixed(2)} A | ${res.data.transformerTypeLabel}`,
        toleranceDetail: `Daya semu S = ${res.data.apparentPowerVa.toFixed(1)} VA`,
      };
    },
  },
  {
    id: 'tc-filter',
    moduleName: 'Filter Pasif RC/RL',
    title: 'Uji 8: Filter Low-Pass RC (R = 10 kΩ, C = 100 nF)',
    givenSummary: 'Filter RC Low-Pass: R = 10 kΩ, C = 100 nF',
    expectedSummary: 'fc = 159,15 Hz | τ = 1,00 ms',
    verify: () => {
      const res = calculatePassiveFilter({
        filterFamily: 'rc',
        topology: 'low_pass',
        resistanceValue: 10,
        resistanceUnit: 'kOhm',
        capacitanceValue: 100,
        capacitanceUnit: 'nF',
      });
      if (!res.ok) {
        return { passed: false, computedSummary: res.message, toleranceDetail: 'Gagal' };
      }
      const passed = Math.abs(res.data.cutoffFrequencyHz - 159.155) < 0.05;
      return {
        passed,
        computedSummary: `fc = ${res.data.cutoffFrequencyHz.toFixed(2)} Hz | τ = ${(res.data.timeConstantSec * 1000).toFixed(2)} ms`,
        toleranceDetail: 'Sesuai rumus fc = 1 / (2π·R·C)',
      };
    },
  },
  {
    id: 'tc-dc-circuit',
    moduleName: 'Kanvas & Uji Rangkaian DC',
    title: 'Uji 9: Loop DC 5 V (R = 220 Ω + LED 100 Ω), Open & Short Circuit',
    givenSummary: 'Normal: 5 V, SW ON, R=220 Ω, LED=100 Ω | Open: SW OFF | Short: (+) ke GND',
    expectedSummary: 'Normal I = 15,63 mA (LED NYALA) | Open = 0 mA | Short = terdeteksi',
    verify: () => {
      const normalRes = evaluateDcCircuit(CIRCUIT_TEMPLATES[0].diagram);
      const openRes = evaluateDcCircuit(CIRCUIT_TEMPLATES[1].diagram);
      const shortRes = evaluateDcCircuit(CIRCUIT_TEMPLATES[2].diagram);

      const expectedNormalI = 5 / 320;
      const passed =
        normalRes.status === 'normal' &&
        normalRes.totalLoopCurrentA !== null &&
        Math.abs(normalRes.totalLoopCurrentA - expectedNormalI) < 0.0002 &&
        normalRes.componentResults['l1']?.isLedLit === true &&
        openRes.status === 'open_circuit' &&
        shortRes.status === 'short_circuit';

      return {
        passed,
        computedSummary: `Normal I = ${
          normalRes.totalLoopCurrentA !== null
            ? `${(normalRes.totalLoopCurrentA * 1000).toFixed(2)} mA`
            : '—'
        } | Open: ${openRes.status} | Short: ${shortRes.status}`,
        toleranceDetail: 'Verifikasi Hukum Ohm loop seri + deteksi graf Open & Short Circuit',
      };
    },
  },
  {
    id: 'tc-dol-timer-sonoff',
    moduleName: 'Simulasi DOL, Timer & Sonoff',
    title: 'Uji 10: Self-Holding DOL, Timer On-Delay (3 dtk) & Sonoff Switch',
    givenSummary: 'DOL: Pulse START -> Lepas -> STOP | Timer: T=3s -> +3s | Sonoff: OFF -> ON',
    expectedSummary: 'DOL K1 terkunci & dilepas STOP | Timer elapsed=true | Sonoff beban ON',
    verify: () => {
      const dolTpl = CIRCUIT_TEMPLATES.find((t) => t.id === 'dol_starter');
      const timerTpl = CIRCUIT_TEMPLATES.find((t) => t.id === 'timer_on_delay');
      const sonoffTpl = CIRCUIT_TEMPLATES.find((t) => t.id === 'sonoff_control');
      if (!dolTpl || !timerTpl || !sonoffTpl) {
        return { passed: false, computedSummary: 'Template tidak ditemukan', toleranceDetail: 'Gagal' };
      }

      // 1. Uji DOL Self-Holding
      const dolInit = stepCircuitSimulation(dolTpl.diagram, createInitialSimulationState(), 0);
      const dolPressed = {
        ...dolTpl.diagram,
        components: dolTpl.diagram.components.map((c) =>
          c.id === 'start1' ? { ...c, isPressed: true } : c
        ),
      };
      const dolAfterStart = stepCircuitSimulation(dolPressed, dolInit.nextState, 0);
      const dolLatched = stepCircuitSimulation(dolTpl.diagram, dolAfterStart.nextState, 0);
      const dolStopPressed = {
        ...dolTpl.diagram,
        components: dolTpl.diagram.components.map((c) =>
          c.id === 'stop1' ? { ...c, isPressed: true } : c
        ),
      };
      const dolAfterStop = stepCircuitSimulation(dolStopPressed, dolLatched.nextState, 0);
      const dolUnlatched = stepCircuitSimulation(dolTpl.diagram, dolAfterStop.nextState, 0);

      const dolPassed =
        !dolInit.nextState.coilStates['K1'] &&
        dolAfterStart.nextState.coilStates['K1'] === true &&
        dolLatched.nextState.coilStates['K1'] === true &&
        dolLatched.result.componentResults['m1']?.isEnergized === true &&
        dolLatched.result.componentResults['m1']?.isLedLit === true &&
        !dolAfterStop.nextState.coilStates['K1'] &&
        !dolUnlatched.nextState.coilStates['K1'] &&
        dolUnlatched.result.componentResults['m1']?.isEnergized === false;

      // 2. Uji Timer On-Delay
      const timerInit = stepCircuitSimulation(timerTpl.diagram, createInitialSimulationState(), 0);
      const timerMid = stepCircuitSimulation(timerTpl.diagram, timerInit.nextState, 1.5);
      const timerDone = stepCircuitSimulation(timerTpl.diagram, timerMid.nextState, 1.5);
      const timerPassed =
        timerInit.result.componentResults['tm1']?.timerPhase === 'counting' &&
        timerInit.result.componentResults['m1']?.isEnergized === false &&
        timerDone.result.componentResults['tm1']?.timerPhase === 'elapsed' &&
        timerDone.result.componentResults['m1']?.isEnergized === true;

      // 3. Uji Sonoff ON/OFF
      const sonoffOff = stepCircuitSimulation(sonoffTpl.diagram, createInitialSimulationState(), 0);
      const sonoffOnDiagram = {
        ...sonoffTpl.diagram,
        components: sonoffTpl.diagram.components.map((c) =>
          c.id === 'son1' ? { ...c, isOn: true } : c
        ),
      };
      const sonoffOn = stepCircuitSimulation(sonoffOnDiagram, createInitialSimulationState(), 0);
      const sonoffPassed =
        sonoffOff.result.componentResults['m1']?.isEnergized === false &&
        sonoffOn.result.componentResults['m1']?.isEnergized === true;

      const passed = dolPassed && timerPassed && sonoffPassed;
      return {
        passed,
        computedSummary: `DOL Hold: ${dolPassed ? 'OK' : 'Gagal'} | Timer 3s: ${
          timerPassed ? 'OK' : 'Gagal'
        } | Sonoff: ${sonoffPassed ? 'OK' : 'Gagal'}`,
        toleranceDetail: 'Verifikasi iterasi state DOL self-holding, Timer On-Delay, & Sonoff',
      };
    },
  },
  {
    id: 'tc-industrial-dol-tor',
    moduleName: 'Skematik Kontrol & Daya (3-Fasa)',
    title: 'Uji 11: DOL 3P + TOR Trip (95-96/97-98) + Timer 10s + Sonoff + Short R-N',
    givenSummary: 'Busbar R/S/T/N: START -> Holding M1 3P -> Timer 10s -> TOR Trip -> Short R-N',
    expectedSummary: 'M1 aktif saat holding, H1 menyala setelah 10s, H3 menyala saat TOR trip, Short terdeteksi',
    verify: () => {
      const fullTpl = INDUSTRIAL_TEMPLATES.find((t) => t.id === 'dol_full_industrial');
      const shortTpl = INDUSTRIAL_TEMPLATES.find((t) => t.id === 'industrial_short_test');
      if (!fullTpl || !shortTpl) {
        return { passed: false, computedSummary: 'Template industri hilang', toleranceDetail: 'Gagal' };
      }

      const d0 = fullTpl.diagram;
      const s0 = stepIndustrialSimulation(d0, createInitialIndustrialSimState(), 0);
      const dStart = {
        ...d0,
        components: d0.components.map((c) => (c.id === 's1' ? { ...c, isPressed: true } : c)),
      };
      const sStart = stepIndustrialSimulation(dStart, s0.nextState, 0);
      const sHold = stepIndustrialSimulation(d0, sStart.nextState, 0);
      const sTimeout = stepIndustrialSimulation(d0, sHold.nextState, 10);

      // Uji Sonoff ON
      const dSonoffOn = {
        ...d0,
        components: d0.components.map((c) => (c.id === 'son1' ? { ...c, isOn: true } : c)),
      };
      const sSonoff = stepIndustrialSimulation(dSonoffOn, sTimeout.nextState, 0);

      // Uji TOR F1 Trip (95-96 memutus kontrol & M1 berhenti, 97-98 menyalakan H3)
      const dTorTrip = {
        ...dSonoffOn,
        components: dSonoffOn.components.map((c) =>
          c.deviceTag === 'F1' ? { ...c, isTripped: true } : c
        ),
      };
      const sTripped = stepIndustrialSimulation(dTorTrip, sSonoff.nextState, 0);

      // Uji Short Circuit R-N
      const sShort = stepIndustrialSimulation(shortTpl.diagram, createInitialIndustrialSimState(), 0);

      const holdOk =
        !s0.result.dolHoldingActive &&
        sHold.result.dolHoldingActive &&
        sHold.result.componentStatuses['m1']?.isEnergized === true;
      const timerOk =
        sTimeout.result.componentStatuses['t0_coil']?.timerPhase === 'timeout' &&
        sTimeout.result.componentStatuses['h1']?.isEnergized === true;
      const sonoffOk = sSonoff.result.componentStatuses['h2']?.isEnergized === true;
      const torOk =
        sTripped.result.status === 'tripped' &&
        sTripped.result.componentStatuses['m1']?.isEnergized === false &&
        sTripped.result.componentStatuses['h3']?.isEnergized === true;
      const shortOk = sShort.result.status === 'short_circuit';

      const passed = holdOk && timerOk && sonoffOk && torOk && shortOk;
      return {
        passed,
        computedSummary: `DOL 3P: ${holdOk ? 'OK' : 'Gagal'} | Timer 10s: ${
          timerOk ? 'OK' : 'Gagal'
        } | Sonoff: ${sonoffOk ? 'OK' : 'Gagal'} | TOR Trip: ${
          torOk ? 'OK' : 'Gagal'
        } | Short: ${shortOk ? 'OK' : 'Gagal'}`,
        toleranceDetail: 'Verifikasi busbar R/S/T/N, self-holding K1, M 3P, TOR 95-96/97-98, Timer & Short',
      };
    },
  },
];
