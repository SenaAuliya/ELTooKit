/**
 * Model Data & Mesin Simulasi Skematik Kontrol-Daya Industri (3-Fasa + Busbar R/S/T/N)
 *
 * Fitur yang dimodelkan:
 * - Busbar horizontal R, S, T (solid) dan N / PE (dashed) di bagian atas kanvas.
 * - Jalur Daya (sisi kiri) & Jalur Kontrol (sisi kanan) pada grid snap-to-grid.
 * - MCB 3P (F0), MCB 1P/Sekring (F2), Kontaktor (Utama 1-3-5/2-4-6, Bantu 13-14, Koil A1-A2),
 *   TOR F1 (Daya + 95-96 NC + 97-98 NO + simulasi Trip), Push Button STOP (1-2 NC) & START (3-4 NO),
 *   Timer T0 (Koil A1-A2 + Kontak 1-4 / NO-NC + Idle/Counting/Timeout), Sonoff Relay (COM-NO),
 *   Motor 3-Fasa (U1/V1/W1/PE), dan Lampu Indikator / Beban 1-Fasa (X1-X2).
 * - Evaluasi iteratif fixed-point untuk self-holding DOL, deteksi hubung singkat (short),
 *   deteksi fasa hilang (phase loss), dan progres waktu timer.
 */

export type IndustrialRail = 'R' | 'S' | 'T' | 'N' | 'PE';

export type IndustrialComponentType =
  | 'mcb_3p'
  | 'mcb_1p'
  | 'contactor_main'
  | 'contactor_aux'
  | 'contactor_coil'
  | 'tor_power'
  | 'tor_nc'
  | 'tor_no'
  | 'pb_stop'
  | 'pb_start'
  | 'timer_coil'
  | 'timer_contact'
  | 'sonoff_relay'
  | 'motor_3p'
  | 'ac_lamp';

export type IndustrialOrientation = 0 | 90 | 180 | 270;

export interface IndustrialPinDef {
  id: string;
  label: string;
  /** Posisi relatif terhadap pusat komponen dalam satuan px (untuk grid cell default) */
  dx: number;
  dy: number;
}

export interface IndustrialComponent {
  id: string;
  type: IndustrialComponentType;
  label: string;
  /** Tag perangkat untuk menautkan koil & kontak (misal K1, F1, T0) */
  deviceTag?: string;
  gridX: number;
  gridY: number;
  orientation: IndustrialOrientation;
  /** Untuk MCB 3P, MCB 1P, Sonoff */
  isOn?: boolean;
  /** Untuk Push Button STOP / START */
  isPressed?: boolean;
  /** Untuk TOR (F1) */
  isTripped?: boolean;
  /** Untuk kontak bantu kontaktor / timer */
  contactKind?: 'no' | 'nc';
  /** Untuk Timer (T0) */
  timerMode?: 'on_delay' | 'off_delay';
  delaySec?: number;
  /** Untuk Lampu Indikator */
  lampColor?: 'green' | 'amber' | 'red' | 'sky';
}

export type IndustrialEndpoint =
  | { kind: 'busbar'; rail: IndustrialRail; tapX: number }
  | { kind: 'pin'; componentId: string; pinId: string };

export interface IndustrialWire {
  id: string;
  from: IndustrialEndpoint;
  to: IndustrialEndpoint;
}

export interface IndustrialDiagramModel {
  gridCols: number;
  gridRows: number;
  powerCols: number; // Batas kolom kiri untuk jalur daya (misal 0..2 = 3 kolom)
  components: IndustrialComponent[];
  wires: IndustrialWire[];
}

export interface IndustrialTimerState {
  phase: 'idle' | 'counting' | 'timeout';
  elapsedSec: number;
  coilWasEnergized: boolean;
}

export interface IndustrialSimulationState {
  simTimeSec: number;
  coilStates: Record<string, boolean>; // deviceTag (misal K1) -> energized
  timerStates: Record<string, IndustrialTimerState>; // deviceTag (misal T0) -> state
}

export type IndustrialOverallStatus = 'running' | 'standby' | 'tripped' | 'short_circuit' | 'fault';

export interface IndustrialComponentStatus {
  componentId: string;
  label: string;
  type: IndustrialComponentType;
  isEnergized: boolean;
  isContactClosed?: boolean;
  activePhases: IndustrialRail[];
  hasNeutralReturn: boolean;
  timerPhase?: 'idle' | 'counting' | 'timeout';
  timerElapsedSec?: number;
  timerDelaySec?: number;
  statusText: string;
}

export interface IndustrialWireStatus {
  wireId: string;
  isEnergized: boolean;
  isNeutralReturn: boolean;
  isShorted: boolean;
  phase: IndustrialRail | 'none';
}

export interface IndustrialSimulationResult {
  status: IndustrialOverallStatus;
  statusLabel: string;
  headline: string;
  details: string[];
  /** Ringkasan cepat status subsistem */
  dolHoldingActive: boolean;
  activeCoils: string[];
  trippedTors: string[];
  activeMotors: string[];
  shortCircuitFault: string | null;
  shortedWireIds: string[];
  activeWireIds: string[];
  wireStatuses: Record<string, IndustrialWireStatus>;
  componentStatuses: Record<string, IndustrialComponentStatus>;
}

// ============================================================================
// KONSTANTA TATA LETAK KANVAS INDUSTRI (BUSBAR ATAS + KIRI DAYA / KANAN KONTROL)
// ============================================================================

export const IND_GRID_COLS = 10;
export const IND_GRID_ROWS = 5;
export const IND_POWER_COLS = 3; // Kolom 0..2 = Jalur Daya (kiri), Kolom 3..9 = Jalur Kontrol (kanan)
export const IND_CELL_W = 106;
export const IND_CELL_H = 104;
export const IND_BUSBAR_HEIGHT = 132;

export const BUSBAR_RAILS: {
  rail: IndustrialRail;
  label: string;
  y: number;
  dashed: boolean;
  colorLight: string;
  colorDark: string;
}[] = [
  { rail: 'R', label: 'R (L1)', y: 26, dashed: false, colorLight: '#dc2626', colorDark: '#f87171' },
  { rail: 'S', label: 'S (L2)', y: 52, dashed: false, colorLight: '#d97706', colorDark: '#fbbf24' },
  { rail: 'T', label: 'T (L3)', y: 78, dashed: false, colorLight: '#0284c7', colorDark: '#38bdf8' },
  { rail: 'N', label: 'N (Netral)', y: 106, dashed: true, colorLight: '#0891b2', colorDark: '#22d3ee' },
];

export function getBusbarY(rail: IndustrialRail): number {
  if (rail === 'PE') {
    return IND_BUSBAR_HEIGHT + IND_GRID_ROWS * IND_CELL_H - 12;
  }
  return BUSBAR_RAILS.find((b) => b.rail === rail)?.y ?? 26;
}

export function isThreePhaseComponent(type: IndustrialComponentType): boolean {
  return (
    type === 'mcb_3p' ||
    type === 'contactor_main' ||
    type === 'tor_power' ||
    type === 'motor_3p'
  );
}

export function getIndustrialPins(comp: IndustrialComponent): IndustrialPinDef[] {
  const topY = -36;
  const botY = 36;
  const p3Left = -32;
  const p3Mid = 0;
  const p3Right = 32;

  switch (comp.type) {
    case 'mcb_3p':
    case 'contactor_main':
    case 'tor_power':
      return [
        { id: '1', label: '1', dx: p3Left, dy: topY },
        { id: '3', label: '3', dx: p3Mid, dy: topY },
        { id: '5', label: '5', dx: p3Right, dy: topY },
        { id: '2', label: '2', dx: p3Left, dy: botY },
        { id: '4', label: '4', dx: p3Mid, dy: botY },
        { id: '6', label: '6', dx: p3Right, dy: botY },
      ];
    case 'motor_3p':
      return [
        { id: 'U1', label: 'U1', dx: p3Left, dy: -34 },
        { id: 'V1', label: 'V1', dx: p3Mid, dy: -34 },
        { id: 'W1', label: 'W1', dx: p3Right, dy: -34 },
        { id: 'PE', label: 'PE', dx: -44, dy: 16 },
      ];
    case 'mcb_1p':
      return [
        { id: '1', label: '1', dx: 0, dy: topY },
        { id: '2', label: '2', dx: 0, dy: botY },
      ];
    case 'contactor_aux': {
      const isNc = comp.contactKind === 'nc';
      return [
        { id: isNc ? '21' : '13', label: isNc ? '21' : '13', dx: 0, dy: topY },
        { id: isNc ? '22' : '14', label: isNc ? '22' : '14', dx: 0, dy: botY },
      ];
    }
    case 'contactor_coil':
    case 'timer_coil':
      return [
        { id: 'A1', label: 'A1', dx: 0, dy: topY },
        { id: 'A2', label: 'A2', dx: 0, dy: botY },
      ];
    case 'tor_nc':
      return [
        { id: '95', label: '95', dx: 0, dy: topY },
        { id: '96', label: '96', dx: 0, dy: botY },
      ];
    case 'tor_no':
      return [
        { id: '97', label: '97', dx: 0, dy: topY },
        { id: '98', label: '98', dx: 0, dy: botY },
      ];
    case 'pb_stop':
      return [
        { id: '1', label: '1', dx: 0, dy: topY },
        { id: '2', label: '2', dx: 0, dy: botY },
      ];
    case 'pb_start':
      return [
        { id: '3', label: '3', dx: 0, dy: topY },
        { id: '4', label: '4', dx: 0, dy: botY },
      ];
    case 'timer_contact': {
      const isNc = comp.contactKind === 'nc';
      return [
        { id: '1', label: '1', dx: 0, dy: topY },
        { id: isNc ? '2' : '4', label: isNc ? '2' : '4', dx: 0, dy: botY },
      ];
    }
    case 'sonoff_relay':
      return [
        { id: 'COM', label: 'COM', dx: 0, dy: topY },
        { id: 'NO', label: 'NO', dx: 0, dy: botY },
      ];
    case 'ac_lamp':
      return [
        { id: 'X1', label: 'X1', dx: 0, dy: topY },
        { id: 'X2', label: 'X2', dx: 0, dy: botY },
      ];
  }
}

function rotateOffset(dx: number, dy: number, orientation: IndustrialOrientation): { dx: number; dy: number } {
  switch (orientation) {
    case 90:
      return { dx: -dy, dy: dx };
    case 180:
      return { dx: -dx, dy: -dy };
    case 270:
      return { dx: dy, dy: -dx };
    default:
      return { dx, dy };
  }
}

export function getComponentCenter(comp: IndustrialComponent): { cx: number; cy: number } {
  return {
    cx: comp.gridX * IND_CELL_W + IND_CELL_W / 2,
    cy: IND_BUSBAR_HEIGHT + comp.gridY * IND_CELL_H + IND_CELL_H / 2,
  };
}

export function getIndustrialPinPosition(
  comp: IndustrialComponent,
  pinId: string
): { x: number; y: number } {
  const { cx, cy } = getComponentCenter(comp);
  const pins = getIndustrialPins(comp);
  const pin = pins.find((p) => p.id === pinId) ?? pins[0];
  if (!pin) return { x: cx, y: cy };
  const rot = rotateOffset(pin.dx, pin.dy, isThreePhaseComponent(comp.type) ? 0 : comp.orientation);
  return { x: cx + rot.dx, y: cy + rot.dy };
}

export function getEndpointCanvasPosition(
  endpoint: IndustrialEndpoint,
  compMap: Map<string, IndustrialComponent>
): { x: number; y: number } | null {
  if (endpoint.kind === 'busbar') {
    return { x: endpoint.tapX, y: getBusbarY(endpoint.rail) };
  }
  const comp = compMap.get(endpoint.componentId);
  if (!comp) return null;
  return getIndustrialPinPosition(comp, endpoint.pinId);
}

export function createInitialIndustrialSimState(): IndustrialSimulationState {
  return {
    simTimeSec: 0,
    coilStates: {},
    timerStates: {},
  };
}

export function createDefaultIndustrialComponent(
  type: IndustrialComponentType,
  gridX: number,
  gridY: number,
  existing: IndustrialComponent[]
): IndustrialComponent {
  const prefixMap: Record<IndustrialComponentType, string> = {
    mcb_3p: 'F',
    mcb_1p: 'F',
    contactor_main: 'K',
    contactor_aux: 'K',
    contactor_coil: 'K',
    tor_power: 'F',
    tor_nc: 'F',
    tor_no: 'F',
    pb_stop: 'S',
    pb_start: 'S',
    timer_coil: 'T',
    timer_contact: 'T',
    sonoff_relay: 'SON',
    motor_3p: 'M',
    ac_lamp: 'H',
  };
  const prefix = prefixMap[type];
  let idx = type === 'mcb_3p' || type === 'pb_stop' || type === 'timer_coil' ? 0 : 1;
  while (existing.some((c) => c.label === `${prefix}${idx}`)) {
    idx++;
  }
  const label = `${prefix}${idx}`;
  const id = `ind_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const existingKTag = existing.find((c) => c.type === 'contactor_coil')?.deviceTag ?? 'K1';
  const existingFTag = existing.find((c) => c.type === 'tor_power')?.deviceTag ?? 'F1';
  const existingTTag = existing.find((c) => c.type === 'timer_coil')?.deviceTag ?? 'T0';

  switch (type) {
    case 'mcb_3p':
      return { id, type, label, gridX, gridY, orientation: 0, isOn: true };
    case 'mcb_1p':
      return { id, type, label, gridX, gridY, orientation: 0, isOn: true };
    case 'contactor_main':
      return { id, type, label: existingKTag, deviceTag: existingKTag, gridX, gridY, orientation: 0 };
    case 'contactor_aux':
      return {
        id,
        type,
        label: existingKTag,
        deviceTag: existingKTag,
        gridX,
        gridY,
        orientation: 0,
        contactKind: 'no',
      };
    case 'contactor_coil':
      return { id, type, label, deviceTag: label, gridX, gridY, orientation: 0 };
    case 'tor_power':
      return { id, type, label, deviceTag: label, gridX, gridY, orientation: 0, isTripped: false };
    case 'tor_nc':
      return { id, type, label: existingFTag, deviceTag: existingFTag, gridX, gridY, orientation: 0 };
    case 'tor_no':
      return { id, type, label: existingFTag, deviceTag: existingFTag, gridX, gridY, orientation: 0 };
    case 'pb_stop':
      return { id, type, label, gridX, gridY, orientation: 0, isPressed: false };
    case 'pb_start':
      return { id, type, label, gridX, gridY, orientation: 0, isPressed: false };
    case 'timer_coil':
      return {
        id,
        type,
        label,
        deviceTag: label,
        gridX,
        gridY,
        orientation: 0,
        timerMode: 'on_delay',
        delaySec: 10,
      };
    case 'timer_contact':
      return {
        id,
        type,
        label: existingTTag,
        deviceTag: existingTTag,
        gridX,
        gridY,
        orientation: 0,
        contactKind: 'no',
      };
    case 'sonoff_relay':
      return { id, type, label, gridX, gridY, orientation: 0, isOn: false };
    case 'motor_3p':
      return { id, type, label, gridX, gridY, orientation: 0 };
    case 'ac_lamp':
      return { id, type, label, gridX, gridY, orientation: 0, lampColor: 'green' };
  }
}

// ============================================================================
// GRAF SIMULASI POTENSIAL & LOGIKA KONTROL-DAYA
// ============================================================================

function endpointKey(ep: IndustrialEndpoint): string {
  if (ep.kind === 'busbar') {
    return `bus::${ep.rail}`;
  }
  return `pin::${ep.componentId}::${ep.pinId}`;
}

interface ConductiveEdge {
  to: string;
  wireId?: string;
}

function findShortestConductivePath(
  start: string,
  target: string,
  adj: Map<string, ConductiveEdge[]>
): string[] {
  const queue: string[] = [start];
  const visited = new Set<string>([start]);
  const prev = new Map<string, { from: string; wireId?: string }>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === target) {
      const wireIds: string[] = [];
      let trace = curr;
      while (trace !== start) {
        const step = prev.get(trace);
        if (!step) break;
        if (step.wireId) wireIds.push(step.wireId);
        trace = step.from;
      }
      return wireIds;
    }
    for (const edge of adj.get(curr) ?? []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        prev.set(edge.to, { from: curr, wireId: edge.wireId });
        queue.push(edge.to);
      }
    }
  }
  return [];
}

function getTrippedTorTags(components: IndustrialComponent[]): Set<string> {
  const tripped = new Set<string>();
  for (const c of components) {
    if ((c.type === 'tor_power' || c.type === 'tor_nc' || c.type === 'tor_no') && c.isTripped) {
      tripped.add((c.deviceTag ?? c.label ?? 'F1').trim() || 'F1');
    }
  }
  return tripped;
}

function getClosedInternalBridges(
  comp: IndustrialComponent,
  coilStates: Record<string, boolean>,
  timerStates: Record<string, IndustrialTimerState>,
  timerCoilEnergizedMap: Record<string, boolean>,
  trippedTors: Set<string>,
  timerModeByTag: Record<string, 'on_delay' | 'off_delay'>
): [string, string][] {
  const tag = (comp.deviceTag ?? comp.label ?? '').trim();

  switch (comp.type) {
    case 'mcb_3p':
      return comp.isOn !== false
        ? [
            ['1', '2'],
            ['3', '4'],
            ['5', '6'],
          ]
        : [];
    case 'mcb_1p':
      return comp.isOn !== false ? [['1', '2']] : [];
    case 'contactor_main':
      return coilStates[tag || 'K1']
        ? [
            ['1', '2'],
            ['3', '4'],
            ['5', '6'],
          ]
        : [];
    case 'contactor_aux': {
      const energized = Boolean(coilStates[tag || 'K1']);
      const isNc = comp.contactKind === 'nc';
      const closed = isNc ? !energized : energized;
      return closed ? [[isNc ? '21' : '13', isNc ? '22' : '14']] : [];
    }
    case 'tor_power':
      return [
        ['1', '2'],
        ['3', '4'],
        ['5', '6'],
      ];
    case 'tor_nc':
      return !trippedTors.has(tag || 'F1') ? [['95', '96']] : [];
    case 'tor_no':
      return trippedTors.has(tag || 'F1') ? [['97', '98']] : [];
    case 'pb_stop':
      return comp.isPressed !== true ? [['1', '2']] : [];
    case 'pb_start':
      return comp.isPressed === true ? [['3', '4']] : [];
    case 'sonoff_relay':
      return comp.isOn === true ? [['COM', 'NO']] : [];
    case 'timer_contact': {
      const tTag = tag || 'T0';
      const tState = timerStates[tTag];
      const mode = timerModeByTag[tTag] ?? 'on_delay';
      const isNc = comp.contactKind === 'nc';
      const active =
        mode === 'on_delay'
          ? tState?.phase === 'timeout'
          : Boolean(timerCoilEnergizedMap[tTag]) || tState?.phase === 'counting';
      const closed = isNc ? !active : active;
      return closed ? [['1', isNc ? '2' : '4']] : [];
    }
    default:
      return [];
  }
}

interface SinglePassAnalysis {
  shortFault: string | null;
  shortedWireIds: string[];
  nodePhases: Map<string, Set<IndustrialRail>>;
  measuredCoils: Record<string, boolean>;
  measuredTimerCoils: Record<string, boolean>;
  componentStatuses: Record<string, IndustrialComponentStatus>;
  wireStatuses: Record<string, IndustrialWireStatus>;
  activeWireIds: string[];
  activeMotors: string[];
}

function analyzeIndustrialPass(
  diagram: IndustrialDiagramModel,
  compMap: Map<string, IndustrialComponent>,
  coilStates: Record<string, boolean>,
  timerStates: Record<string, IndustrialTimerState>,
  timerCoilEnergizedMap: Record<string, boolean>,
  trippedTors: Set<string>,
  timerModeByTag: Record<string, 'on_delay' | 'off_delay'>
): SinglePassAnalysis {
  const adj = new Map<string, ConductiveEdge[]>();
  const addEdge = (u: string, v: string, wireId?: string) => {
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u)!.push({ to: v, wireId });
    adj.get(v)!.push({ to: u, wireId });
  };

  for (const w of diagram.wires) {
    const kA = endpointKey(w.from);
    const kB = endpointKey(w.to);
    if (kA !== kB) {
      addEdge(kA, kB, w.id);
    }
  }

  for (const c of diagram.components) {
    const bridges = getClosedInternalBridges(
      c,
      coilStates,
      timerStates,
      timerCoilEnergizedMap,
      trippedTors,
      timerModeByTag
    );
    for (const [pA, pB] of bridges) {
      addEdge(`pin::${c.id}::${pA}`, `pin::${c.id}::${pB}`);
    }
  }

  // BFS per rail untuk mengetahui rail apa saja yang mencapai setiap node
  const rails: IndustrialRail[] = ['R', 'S', 'T', 'N', 'PE'];
  const nodePhases = new Map<string, Set<IndustrialRail>>();
  const markNode = (k: string, rail: IndustrialRail) => {
    if (!nodePhases.has(k)) nodePhases.set(k, new Set());
    nodePhases.get(k)!.add(rail);
  };

  for (const rail of rails) {
    const start = `bus::${rail}`;
    const q: string[] = [start];
    const visited = new Set<string>([start]);
    markNode(start, rail);

    while (q.length > 0) {
      const curr = q.shift()!;
      for (const edge of adj.get(curr) ?? []) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          markNode(edge.to, rail);
          q.push(edge.to);
        }
      }
    }
  }

  // Cek hubung singkat (Short Circuit): dua rail daya/netral berbeda terhubung langsung tanpa beban/koil
  const powerRails: IndustrialRail[] = ['R', 'S', 'T', 'N'];
  let shortFault: string | null = null;
  let shortedWireIds: string[] = [];

  for (let i = 0; i < powerRails.length && !shortFault; i++) {
    for (let j = i + 1; j < powerRails.length; j++) {
      const rA = powerRails[i];
      const rB = powerRails[j];
      if (nodePhases.get(`bus::${rB}`)?.has(rA)) {
        shortFault =
          rB === 'N' || rA === 'N'
            ? `Hubung singkat langsung antara Fasa ${rA === 'N' ? rB : rA} dan Netral (N) tanpa beban/koil.`
            : `Hubung singkat antar-fasa langsung (${rA}–${rB}) tanpa beban motor/koil.`;
        shortedWireIds = findShortestConductivePath(`bus::${rA}`, `bus::${rB}`, adj);
        break;
      }
    }
  }

  const getPinPhases = (compId: string, pinId: string): IndustrialRail[] =>
    Array.from(nodePhases.get(`pin::${compId}::${pinId}`) ?? []);
  const livePhaseOf = (arr: IndustrialRail[]): IndustrialRail | null =>
    arr.find((r) => r === 'R' || r === 'S' || r === 'T') ?? null;
  const hasNeutral = (arr: IndustrialRail[]): boolean => arr.includes('N');

  const measuredCoils: Record<string, boolean> = {};
  const measuredTimerCoils: Record<string, boolean> = {};
  const componentStatuses: Record<string, IndustrialComponentStatus> = {};
  const activeMotors: string[] = [];

  for (const c of diagram.components) {
    const tag = (c.deviceTag ?? c.label ?? '').trim();
    const bridges = getClosedInternalBridges(
      c,
      coilStates,
      timerStates,
      timerCoilEnergizedMap,
      trippedTors,
      timerModeByTag
    );

    if (shortFault) {
      componentStatuses[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        isEnergized: false,
        isContactClosed: bridges.length > 0,
        activePhases: [],
        hasNeutralReturn: false,
        statusText: 'Trip akibat Short Circuit',
      };
      continue;
    }

    if (c.type === 'contactor_coil') {
      const pA1 = getPinPhases(c.id, 'A1');
      const pA2 = getPinPhases(c.id, 'A2');
      const f1 = livePhaseOf(pA1);
      const f2 = livePhaseOf(pA2);
      const energized =
        (f1 !== null && hasNeutral(pA2)) ||
        (f2 !== null && hasNeutral(pA1)) ||
        (f1 !== null && f2 !== null && f1 !== f2);

      const kTag = tag || 'K1';
      measuredCoils[kTag] = measuredCoils[kTag] || energized;
      componentStatuses[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        isEnergized: energized,
        activePhases: [f1, f2].filter((x): x is IndustrialRail => x !== null),
        hasNeutralReturn: hasNeutral(pA1) || hasNeutral(pA2),
        statusText: energized
          ? `Koil ${kTag} AKTIF (Mengunci kontak utama & 13-14)`
          : f1 || f2
            ? `Koil ${kTag} OFF (Menunggu jalur Netral N)`
            : `Koil ${kTag} OFF (Siaga)`,
      };
    } else if (c.type === 'timer_coil') {
      const pA1 = getPinPhases(c.id, 'A1');
      const pA2 = getPinPhases(c.id, 'A2');
      const f1 = livePhaseOf(pA1);
      const f2 = livePhaseOf(pA2);
      const energized =
        (f1 !== null && hasNeutral(pA2)) ||
        (f2 !== null && hasNeutral(pA1)) ||
        (f1 !== null && f2 !== null && f1 !== f2);

      const tTag = tag || 'T0';
      measuredTimerCoils[tTag] = measuredTimerCoils[tTag] || energized;
      const tState = timerStates[tTag] ?? { phase: 'idle', elapsedSec: 0, coilWasEnergized: false };
      componentStatuses[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        isEnergized: energized,
        activePhases: [f1, f2].filter((x): x is IndustrialRail => x !== null),
        hasNeutralReturn: hasNeutral(pA1) || hasNeutral(pA2),
        timerPhase: tState.phase,
        timerElapsedSec: tState.elapsedSec,
        timerDelaySec: c.delaySec ?? 10,
        statusText:
          tState.phase === 'timeout'
            ? `Timeout (${c.delaySec ?? 10} dtk tercapai)`
            : tState.phase === 'counting'
              ? `Menghitung ${tState.elapsedSec.toFixed(1).replace('.', ',')}/${c.delaySec ?? 10} dtk`
              : energized
                ? 'Koil Timer Aktif'
                : 'Timer Idle',
      };
    } else if (c.type === 'motor_3p') {
      const uPhase = livePhaseOf(getPinPhases(c.id, 'U1'));
      const vPhase = livePhaseOf(getPinPhases(c.id, 'V1'));
      const wPhase = livePhaseOf(getPinPhases(c.id, 'W1'));
      const peConnected = getPinPhases(c.id, 'PE').includes('PE');
      const distinctPhases = new Set([uPhase, vPhase, wPhase].filter((p): p is IndustrialRail => p !== null));
      const full3Phase =
        distinctPhases.has('R') && distinctPhases.has('S') && distinctPhases.has('T');
      const partialPhase = distinctPhases.size > 0 && !full3Phase;

      if (full3Phase) activeMotors.push(c.label);

      componentStatuses[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        isEnergized: full3Phase,
        activePhases: Array.from(distinctPhases),
        hasNeutralReturn: peConnected,
        statusText: full3Phase
          ? `Motor 3-Fasa AKTIF (${[uPhase, vPhase, wPhase].join('/')})`
          : partialPhase
            ? `Peringatan Fasa Hilang! Hanya ada ${Array.from(distinctPhases).join(', ')}`
            : 'Motor Berhenti (Menunggu suplai R-S-T)',
      };
    } else if (c.type === 'ac_lamp') {
      const p1 = getPinPhases(c.id, 'X1');
      const p2 = getPinPhases(c.id, 'X2');
      const f1 = livePhaseOf(p1);
      const f2 = livePhaseOf(p2);
      const lit = (f1 !== null && hasNeutral(p2)) || (f2 !== null && hasNeutral(p1));
      componentStatuses[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        isEnergized: lit,
        activePhases: [f1, f2].filter((x): x is IndustrialRail => x !== null),
        hasNeutralReturn: hasNeutral(p1) || hasNeutral(p2),
        statusText: lit ? `MENYALA (Fasa ${f1 ?? f2}–N)` : 'Mati',
      };
    } else {
      // Elemen saklar / proteksi / kontak
      const closed = bridges.length > 0;
      const pins = getIndustrialPins(c);
      const phasesFound = new Set<IndustrialRail>();
      let neutralFound = false;
      for (const p of pins) {
        for (const r of getPinPhases(c.id, p.id)) {
          if (r === 'N' || r === 'PE') neutralFound = true;
          else phasesFound.add(r);
        }
      }
      const isLive = closed && phasesFound.size > 0;
      let statusText = closed ? 'Tertutup (Menghantar)' : 'Terbuka (Memutus)';
      if (c.type === 'tor_nc') {
        statusText = trippedTors.has(tag || 'F1') ? 'TRIP — Kontak 95-96 TERBUKA' : 'Normal (95-96 Tertutup)';
      } else if (c.type === 'tor_no') {
        statusText = trippedTors.has(tag || 'F1') ? 'TRIP — Kontak 97-98 MENUTUP' : 'Siaga (97-98 Terbuka)';
      } else if (c.type === 'tor_power') {
        statusText = trippedTors.has(tag || 'F1')
          ? 'OVERLOAD TRIP (Memutus kontrol 95-96)'
          : isLive
            ? 'Normal · Menyalurkan R/S/T'
            : 'Normal · Siaga';
      } else if (c.type === 'sonoff_relay') {
        statusText = c.isOn ? 'Sonoff ON (COM–NO Tertutup)' : 'Sonoff OFF (COM–NO Terbuka)';
      } else if (c.type === 'mcb_3p' || c.type === 'mcb_1p') {
        statusText = c.isOn !== false ? 'MCB ON' : 'MCB OFF (Memutus aliran)';
      }

      componentStatuses[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        isEnergized: isLive,
        isContactClosed: closed,
        activePhases: Array.from(phasesFound),
        hasNeutralReturn: neutralFound,
        statusText,
      };
    }
  }

  // Evaluasi status tiap kabel (fasa aktif vs netral dashed vs short)
  const wireStatuses: Record<string, IndustrialWireStatus> = {};
  const activeWireIds: string[] = [];
  const shortedSet = new Set(shortedWireIds);

  for (const w of diagram.wires) {
    const kA = endpointKey(w.from);
    const kB = endpointKey(w.to);
    const rA = nodePhases.get(kA) ?? new Set<IndustrialRail>();
    const rB = nodePhases.get(kB) ?? new Set<IndustrialRail>();

    const isShorted = shortedSet.has(w.id);
    const combined = new Set<IndustrialRail>([...rA, ...rB]);
    const livePhase = (['R', 'S', 'T'] as IndustrialRail[]).find((r) => combined.has(r)) ?? 'none';

    const touchesNeutral =
      combined.has('N') ||
      combined.has('PE') ||
      (w.from.kind === 'busbar' && (w.from.rail === 'N' || w.from.rail === 'PE')) ||
      (w.to.kind === 'busbar' && (w.to.rail === 'N' || w.to.rail === 'PE')) ||
      (w.from.kind === 'pin' && (w.from.pinId === 'A2' || w.from.pinId === 'X2' || w.from.pinId === 'PE')) ||
      (w.to.kind === 'pin' && (w.to.pinId === 'A2' || w.to.pinId === 'X2' || w.to.pinId === 'PE'));

    const isEnergized = !shortFault && livePhase !== 'none';
    if (isEnergized) activeWireIds.push(w.id);

    wireStatuses[w.id] = {
      wireId: w.id,
      isEnergized,
      isNeutralReturn: touchesNeutral && livePhase === 'none',
      isShorted,
      phase: isEnergized ? livePhase : touchesNeutral ? 'N' : 'none',
    };
  }

  // Pastikan wireStatuses untuk semua kabel di compMap juga aman
  void compMap;

  return {
    shortFault,
    shortedWireIds,
    nodePhases,
    measuredCoils,
    measuredTimerCoils,
    componentStatuses,
    wireStatuses,
    activeWireIds,
    activeMotors,
  };
}

/**
 * Menjalankan simulasi logika kontrol & daya industri secara iteratif:
 * - Mempertahankan state self-holding koil kontaktor
 * - Memajukan waktu timer (Idle -> Counting -> Timeout)
 * - Mendeteksi trip TOR, MCB OFF, Sonoff ON/OFF, Motor 3-Fasa, dan Short Circuit
 */
export function stepIndustrialSimulation(
  diagram: IndustrialDiagramModel,
  prevState: IndustrialSimulationState,
  dtSec: number = 0
): { result: IndustrialSimulationResult; nextState: IndustrialSimulationState } {
  const compMap = new Map<string, IndustrialComponent>();
  diagram.components.forEach((c) => compMap.set(c.id, c));

  const trippedTors = getTrippedTorTags(diagram.components);

  const timerCoils = diagram.components.filter((c) => c.type === 'timer_coil');
  const timerModeByTag: Record<string, 'on_delay' | 'off_delay'> = {};
  const timerDelayByTag: Record<string, number> = {};
  for (const tc of timerCoils) {
    const tag = (tc.deviceTag ?? tc.label ?? 'T0').trim() || 'T0';
    timerModeByTag[tag] = tc.timerMode ?? 'on_delay';
    timerDelayByTag[tag] = Math.max(0.5, tc.delaySec ?? 10);
  }

  let workingCoils: Record<string, boolean> = { ...prevState.coilStates };
  const workingTimers: Record<string, IndustrialTimerState> = {};
  for (const tc of timerCoils) {
    const tag = (tc.deviceTag ?? tc.label ?? 'T0').trim() || 'T0';
    workingTimers[tag] = prevState.timerStates[tag]
      ? { ...prevState.timerStates[tag] }
      : { phase: 'idle', elapsedSec: 0, coilWasEnergized: false };
  }
  let workingTimerCoils: Record<string, boolean> = {};
  for (const [tTag, ts] of Object.entries(workingTimers)) {
    workingTimerCoils[tTag] = ts.coilWasEnergized;
  }

  const runFixedPoint = () => {
    const seen = new Set<string>();
    let pass = analyzeIndustrialPass(
      diagram,
      compMap,
      workingCoils,
      workingTimers,
      workingTimerCoils,
      trippedTors,
      timerModeByTag
    );

    for (let iter = 0; iter < 12; iter++) {
      if (pass.shortFault) {
        return { pass, oscillated: false };
      }

      const nextCoils = pass.measuredCoils;
      const nextTimerCoils = pass.measuredTimerCoils;
      const changed =
        Object.keys({ ...workingCoils, ...nextCoils }).some(
          (k) => Boolean(workingCoils[k]) !== Boolean(nextCoils[k])
        ) ||
        Object.keys({ ...workingTimerCoils, ...nextTimerCoils }).some(
          (k) => Boolean(workingTimerCoils[k]) !== Boolean(nextTimerCoils[k])
        );

      if (!changed) {
        return { pass, oscillated: false };
      }

      const sig = JSON.stringify({ nextCoils, nextTimerCoils });
      if (seen.has(sig)) {
        return { pass, oscillated: true };
      }
      seen.add(sig);

      workingCoils = { ...nextCoils };
      workingTimerCoils = { ...nextTimerCoils };
      pass = analyzeIndustrialPass(
        diagram,
        compMap,
        workingCoils,
        workingTimers,
        workingTimerCoils,
        trippedTors,
        timerModeByTag
      );
    }

    return { pass, oscillated: false };
  };

  let { pass, oscillated } = runFixedPoint();

  // Perbarui timer jika tidak sedang short circuit
  let timerChanged = false;
  if (!pass.shortFault) {
    for (const tTag of Object.keys(workingTimers)) {
      const tState = workingTimers[tTag];
      const delaySec = timerDelayByTag[tTag] ?? 10;
      const mode = timerModeByTag[tTag] ?? 'on_delay';
      const coilOn = Boolean(workingTimerCoils[tTag]);

      if (mode === 'on_delay') {
        if (coilOn) {
          if (tState.phase === 'idle') {
            tState.phase = 'counting';
            tState.elapsedSec = 0;
            timerChanged = true;
          }
          if (tState.phase === 'counting' && dtSec > 0) {
            tState.elapsedSec = Math.min(delaySec, tState.elapsedSec + dtSec);
            if (tState.elapsedSec >= delaySec) {
              tState.phase = 'timeout';
              timerChanged = true;
            }
          }
          tState.coilWasEnergized = true;
        } else {
          if (tState.phase !== 'idle' || tState.elapsedSec > 0) {
            tState.phase = 'idle';
            tState.elapsedSec = 0;
            timerChanged = true;
          }
          tState.coilWasEnergized = false;
        }
      } else {
        // Off-Delay
        if (coilOn) {
          if (tState.phase !== 'idle' || !tState.coilWasEnergized) {
            timerChanged = true;
          }
          tState.phase = 'idle';
          tState.elapsedSec = 0;
          tState.coilWasEnergized = true;
        } else if (tState.coilWasEnergized) {
          if (tState.phase === 'idle') {
            tState.phase = 'counting';
            tState.elapsedSec = 0;
            timerChanged = true;
          }
          if (tState.phase === 'counting' && dtSec > 0) {
            tState.elapsedSec = Math.min(delaySec, tState.elapsedSec + dtSec);
            if (tState.elapsedSec >= delaySec) {
              tState.phase = 'timeout';
              tState.coilWasEnergized = false;
              timerChanged = true;
            }
          }
        } else {
          tState.phase = 'idle';
        }
      }
    }
  }

  if (timerChanged) {
    const secondRun = runFixedPoint();
    pass = secondRun.pass;
    oscillated = oscillated || secondRun.oscillated;
  }

  // Sinkronkan status timer terbaru pada componentStatuses
  for (const c of diagram.components) {
    if (c.type === 'timer_coil') {
      const tTag = (c.deviceTag ?? c.label ?? 'T0').trim() || 'T0';
      const ts = workingTimers[tTag];
      if (ts && pass.componentStatuses[c.id]) {
        const delaySec = c.delaySec ?? 10;
        pass.componentStatuses[c.id].timerPhase = ts.phase;
        pass.componentStatuses[c.id].timerElapsedSec = ts.elapsedSec;
        pass.componentStatuses[c.id].timerDelaySec = delaySec;
        pass.componentStatuses[c.id].statusText =
          ts.phase === 'timeout'
            ? `Timeout (${delaySec} dtk tercapai)`
            : ts.phase === 'counting'
              ? `Menghitung ${ts.elapsedSec.toFixed(1).replace('.', ',')}/${delaySec} dtk`
              : pass.componentStatuses[c.id].isEnergized
                ? 'Timer Aktif'
                : 'Timer Idle';
      }
    }
  }

  const activeCoils = Object.entries(workingCoils)
    .filter(([, on]) => on)
    .map(([tag]) => tag);

  // Cek apakah holding aktif (koil aktif saat tombol START tidak ditekan)
  const anyStartPressed = diagram.components.some((c) => c.type === 'pb_start' && c.isPressed);
  const dolHoldingActive = activeCoils.length > 0 && !anyStartPressed;

  const details: string[] = [];
  let status: IndustrialOverallStatus = 'standby';
  let statusLabel = 'Siaga (Standby)';
  let headline = 'Sistem kontrol dalam posisi siaga. Tekan START (S1) atau aktifkan Sonoff untuk menguji.';

  const phaseLossMotors = Object.values(pass.componentStatuses).filter(
    (cs) => cs.type === 'motor_3p' && !cs.isEnergized && cs.activePhases.length > 0
  );

  if (pass.shortFault) {
    status = 'short_circuit';
    statusLabel = 'Hubung Singkat (Short Circuit)';
    headline = pass.shortFault;
    details.push(
      'Segera periksa jalur kabel berwarna merah pada kanvas agar fasa tidak terhubung langsung ke netral atau antar-fasa.'
    );
  } else if (trippedTors.size > 0) {
    status = 'tripped';
    statusLabel = `TOR Trip (${Array.from(trippedTors).join(', ')})`;
    headline = `Thermal Overload Relay ${Array.from(trippedTors).join(', ')} dalam kondisi TRIP — kontak 95-96 terbuka memutus kontrol.`;
    details.push(
      'Kontak bantu NO (97-98) menutup untuk menyalakan indikator alarm overload. Reset TOR untuk mengembalikan jalur kontrol.'
    );
  } else if (phaseLossMotors.length > 0) {
    status = 'fault';
    statusLabel = 'Peringatan Fasa Hilang (Phase Loss)';
    headline = `${phaseLossMotors.map((m) => m.label).join(', ')} tidak menerima 3 fasa lengkap (R, S, T).`;
    details.push(
      ...phaseLossMotors.map(
        (m) => `${m.label}: hanya menerima fasa ${m.activePhases.join(', ')}. Periksa MCB 3P atau kontak utama kontaktor.`
      )
    );
  } else if (pass.activeMotors.length > 0 || activeCoils.length > 0) {
    status = 'running';
    statusLabel = dolHoldingActive ? 'Aktif · DOL Self-Holding' : 'Rangkaian Aktif';
    headline =
      pass.activeMotors.length > 0
        ? `Motor ${pass.activeMotors.join(', ')} berputar (suplai R/S/T lengkap)${
            dolHoldingActive ? ' dengan penguncian DOL aktif.' : '.'
          }`
        : `Koil kontrol ${activeCoils.join(', ')} aktif${dolHoldingActive ? ' (Self-Holding terkunci).' : '.'}`;
  }

  // Informasi tambahan kontekstual
  const offMcbs = diagram.components.filter(
    (c) => (c.type === 'mcb_3p' || c.type === 'mcb_1p') && c.isOn === false
  );
  if (offMcbs.length > 0 && !pass.shortFault) {
    details.push(`MCB posisi OFF: ${offMcbs.map((m) => m.label).join(', ')} memutus aliran.`);
  }

  const pressedStops = diagram.components.filter((c) => c.type === 'pb_stop' && c.isPressed);
  if (pressedStops.length > 0) {
    details.push(`Push Button STOP (${pressedStops.map((s) => s.label).join(', ')}) sedang ditekan.`);
  }

  if (oscillated) {
    details.push('Catatan: siklus osilasi kontak NC dihentikan otomatis pada kondisi stabil terakhir.');
  }

  return {
    result: {
      status,
      statusLabel,
      headline,
      details,
      dolHoldingActive,
      activeCoils,
      trippedTors: Array.from(trippedTors),
      activeMotors: pass.activeMotors,
      shortCircuitFault: pass.shortFault,
      shortedWireIds: pass.shortedWireIds,
      activeWireIds: pass.activeWireIds,
      wireStatuses: pass.wireStatuses,
      componentStatuses: pass.componentStatuses,
    },
    nextState: {
      simTimeSec: prevState.simTimeSec + Math.max(0, dtSec),
      coilStates: pass.shortFault ? {} : workingCoils,
      timerStates: pass.shortFault ? {} : workingTimers,
    },
  };
}

// ============================================================================
// TEMPLATE DIAGRAM INDUSTRI SIAP PAKAI (DAYA DI KIRI, KONTROL DI KANAN)
// ============================================================================

export interface IndustrialTemplate {
  id: string;
  name: string;
  description: string;
  diagram: IndustrialDiagramModel;
}

/**
 * Helper koordinat x untuk pin 3-fasa pada kolom daya (col 1 -> x = 159)
 */
const PWR_COL = 1;
const PWR_CX = PWR_COL * IND_CELL_W + IND_CELL_W / 2; // 159
const pX1 = PWR_CX - 32; // 127 (R / pin 1)
const pX3 = PWR_CX;      // 159 (S / pin 3)
const pX5 = PWR_CX + 32; // 191 (T / pin 5)

const colX = (col: number) => col * IND_CELL_W + IND_CELL_W / 2;

export const INDUSTRIAL_TEMPLATES: IndustrialTemplate[] = [
  {
    id: 'dol_full_industrial',
    name: 'DOL 3-Fasa + TOR + Timer + Sonoff (Lengkap)',
    description:
      'Sisi kiri jalur daya 3-fasa (F0, K1, F1 TOR, M1 3P); sisi kanan jalur kontrol (F2, 95-96, S0, S1//13-14, K1, T0 10 dtk, Sonoff, Alarm)',
    diagram: {
      gridCols: IND_GRID_COLS,
      gridRows: IND_GRID_ROWS,
      powerCols: IND_POWER_COLS,
      components: [
        // --- SISI KIRI: JALUR DAYA (Kolom 1) ---
        { id: 'f0', type: 'mcb_3p', label: 'F0', gridX: PWR_COL, gridY: 0, orientation: 0, isOn: true },
        { id: 'k1_main', type: 'contactor_main', label: 'K1', deviceTag: 'K1', gridX: PWR_COL, gridY: 1, orientation: 0 },
        { id: 'f1_pwr', type: 'tor_power', label: 'F1', deviceTag: 'F1', gridX: PWR_COL, gridY: 2, orientation: 0, isTripped: false },
        { id: 'm1', type: 'motor_3p', label: 'M1', gridX: PWR_COL, gridY: 3, orientation: 0 },

        // --- SISI KANAN: JALUR KONTROL (Kolom 3..9) ---
        // Rung 1: F2 -> TOR 95-96 -> S0 STOP -> S1 START -> K1 A1-A2
        { id: 'f2', type: 'mcb_1p', label: 'F2', gridX: 4, gridY: 0, orientation: 0, isOn: true },
        { id: 'f1_nc', type: 'tor_nc', label: 'F1', deviceTag: 'F1', gridX: 4, gridY: 1, orientation: 0, isTripped: false },
        { id: 's0', type: 'pb_stop', label: 'S0', gridX: 4, gridY: 2, orientation: 0, isPressed: false },
        { id: 's1', type: 'pb_start', label: 'S1', gridX: 4, gridY: 3, orientation: 0, isPressed: false },
        { id: 'k1_coil', type: 'contactor_coil', label: 'K1', deviceTag: 'K1', gridX: 4, gridY: 4, orientation: 0 },

        // Rung 2: Kontak bantu holding K1 (13-14) paralel dengan S1
        { id: 'k1_hold', type: 'contactor_aux', label: 'K1', deviceTag: 'K1', gridX: 5, gridY: 3, orientation: 0, contactKind: 'no' },

        // Rung 3: Timer T0 (10 DETIK) disuplai saat K1 holding aktif
        { id: 't0_coil', type: 'timer_coil', label: 'T0', deviceTag: 'T0', gridX: 6, gridY: 4, orientation: 0, timerMode: 'on_delay', delaySec: 10 },

        // Rung 4: Kontak Timer T0 (1-4) -> Lampu Indikator H1 (Selesai tunda)
        { id: 't0_no', type: 'timer_contact', label: 'T0', deviceTag: 'T0', gridX: 7, gridY: 2, orientation: 0, contactKind: 'no' },
        { id: 'h1', type: 'ac_lamp', label: 'H1', gridX: 7, gridY: 4, orientation: 0, lampColor: 'green' },

        // Rung 5: Modul Sonoff (SON1) -> Lampu/Beban Kontrol H2
        { id: 'son1', type: 'sonoff_relay', label: 'SON1', gridX: 8, gridY: 2, orientation: 0, isOn: false },
        { id: 'h2', type: 'ac_lamp', label: 'H2', gridX: 8, gridY: 4, orientation: 0, lampColor: 'sky' },

        // Rung 6: Kontak TOR NO (97-98) -> Lampu Alarm Trip H3
        { id: 'f1_no', type: 'tor_no', label: 'F1', deviceTag: 'F1', gridX: 9, gridY: 2, orientation: 0, isTripped: false },
        { id: 'h3', type: 'ac_lamp', label: 'H3', gridX: 9, gridY: 4, orientation: 0, lampColor: 'red' },
      ],
      wires: [
        // Daya 3-Fasa dari Busbar R, S, T -> F0 -> K1 Utama -> F1 TOR -> M1 Motor 3P
        { id: 'wp1', from: { kind: 'busbar', rail: 'R', tapX: pX1 }, to: { kind: 'pin', componentId: 'f0', pinId: '1' } },
        { id: 'wp2', from: { kind: 'busbar', rail: 'S', tapX: pX3 }, to: { kind: 'pin', componentId: 'f0', pinId: '3' } },
        { id: 'wp3', from: { kind: 'busbar', rail: 'T', tapX: pX5 }, to: { kind: 'pin', componentId: 'f0', pinId: '5' } },

        { id: 'wp4', from: { kind: 'pin', componentId: 'f0', pinId: '2' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '1' } },
        { id: 'wp5', from: { kind: 'pin', componentId: 'f0', pinId: '4' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '3' } },
        { id: 'wp6', from: { kind: 'pin', componentId: 'f0', pinId: '6' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '5' } },

        { id: 'wp7', from: { kind: 'pin', componentId: 'k1_main', pinId: '2' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '1' } },
        { id: 'wp8', from: { kind: 'pin', componentId: 'k1_main', pinId: '4' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '3' } },
        { id: 'wp9', from: { kind: 'pin', componentId: 'k1_main', pinId: '6' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '5' } },

        { id: 'wp10', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '2' }, to: { kind: 'pin', componentId: 'm1', pinId: 'U1' } },
        { id: 'wp11', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '4' }, to: { kind: 'pin', componentId: 'm1', pinId: 'V1' } },
        { id: 'wp12', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '6' }, to: { kind: 'pin', componentId: 'm1', pinId: 'W1' } },
        { id: 'wp13', from: { kind: 'busbar', rail: 'PE', tapX: PWR_CX - 44 }, to: { kind: 'pin', componentId: 'm1', pinId: 'PE' } },

        // Kontrol DOL: R -> F2 -> F1(95-96) -> S0(1-2) -> S1(3-4) // K1(13-14) -> K1(A1-A2) -> N
        { id: 'wc1', from: { kind: 'busbar', rail: 'R', tapX: colX(4) }, to: { kind: 'pin', componentId: 'f2', pinId: '1' } },
        { id: 'wc2', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'pin', componentId: 'f1_nc', pinId: '95' } },
        { id: 'wc3', from: { kind: 'pin', componentId: 'f1_nc', pinId: '96' }, to: { kind: 'pin', componentId: 's0', pinId: '1' } },
        { id: 'wc4', from: { kind: 'pin', componentId: 's0', pinId: '2' }, to: { kind: 'pin', componentId: 's1', pinId: '3' } },
        { id: 'wc5', from: { kind: 'pin', componentId: 's0', pinId: '2' }, to: { kind: 'pin', componentId: 'k1_hold', pinId: '13' } },
        { id: 'wc6', from: { kind: 'pin', componentId: 's1', pinId: '4' }, to: { kind: 'pin', componentId: 'k1_coil', pinId: 'A1' } },
        { id: 'wc7', from: { kind: 'pin', componentId: 'k1_hold', pinId: '14' }, to: { kind: 'pin', componentId: 'k1_coil', pinId: 'A1' } },
        { id: 'wc8', from: { kind: 'pin', componentId: 'k1_coil', pinId: 'A2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(3) + 28 } },

        // Timer T0 ikut terpicu saat K1 holding aktif -> A2 ke N
        { id: 'wc9', from: { kind: 'pin', componentId: 'k1_hold', pinId: '14' }, to: { kind: 'pin', componentId: 't0_coil', pinId: 'A1' } },
        { id: 'wc10', from: { kind: 'pin', componentId: 't0_coil', pinId: 'A2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(6) + 32 } },

        // Kontak Timer T0 (1-4) disuplai dari output F2 -> Lampu H1 -> N
        { id: 'wc11', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'pin', componentId: 't0_no', pinId: '1' } },
        { id: 'wc12', from: { kind: 'pin', componentId: 't0_no', pinId: '4' }, to: { kind: 'pin', componentId: 'h1', pinId: 'X1' } },
        { id: 'wc13', from: { kind: 'pin', componentId: 'h1', pinId: 'X2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(7) + 32 } },

        // Sonoff SON1 disuplai dari F2 -> Lampu H2 -> N
        { id: 'wc14', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'pin', componentId: 'son1', pinId: 'COM' } },
        { id: 'wc15', from: { kind: 'pin', componentId: 'son1', pinId: 'NO' }, to: { kind: 'pin', componentId: 'h2', pinId: 'X1' } },
        { id: 'wc16', from: { kind: 'pin', componentId: 'h2', pinId: 'X2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(8) + 32 } },

        // Alarm Trip TOR 97-98 disuplai dari F2 -> Lampu Merah H3 -> N
        { id: 'wc17', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'pin', componentId: 'f1_no', pinId: '97' } },
        { id: 'wc18', from: { kind: 'pin', componentId: 'f1_no', pinId: '98' }, to: { kind: 'pin', componentId: 'h3', pinId: 'X1' } },
        { id: 'wc19', from: { kind: 'pin', componentId: 'h3', pinId: 'X2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(9) + 32 } },
      ],
    },
  },
  {
    id: 'dol_standard_motor',
    name: 'DOL Motor 3-Fasa Standar (F0, F2, F1, S0, S1, K1)',
    description: 'Diagram dasar pengasutan langsung motor 3-fasa tanpa timer dan modul tambahan',
    diagram: {
      gridCols: IND_GRID_COLS,
      gridRows: IND_GRID_ROWS,
      powerCols: IND_POWER_COLS,
      components: [
        { id: 'f0', type: 'mcb_3p', label: 'F0', gridX: PWR_COL, gridY: 0, orientation: 0, isOn: true },
        { id: 'k1_main', type: 'contactor_main', label: 'K1', deviceTag: 'K1', gridX: PWR_COL, gridY: 1, orientation: 0 },
        { id: 'f1_pwr', type: 'tor_power', label: 'F1', deviceTag: 'F1', gridX: PWR_COL, gridY: 2, orientation: 0, isTripped: false },
        { id: 'm1', type: 'motor_3p', label: 'M1', gridX: PWR_COL, gridY: 3, orientation: 0 },

        { id: 'f2', type: 'mcb_1p', label: 'F2', gridX: 5, gridY: 0, orientation: 0, isOn: true },
        { id: 'f1_nc', type: 'tor_nc', label: 'F1', deviceTag: 'F1', gridX: 5, gridY: 1, orientation: 0 },
        { id: 's0', type: 'pb_stop', label: 'S0', gridX: 5, gridY: 2, orientation: 0, isPressed: false },
        { id: 's1', type: 'pb_start', label: 'S1', gridX: 5, gridY: 3, orientation: 0, isPressed: false },
        { id: 'k1_coil', type: 'contactor_coil', label: 'K1', deviceTag: 'K1', gridX: 5, gridY: 4, orientation: 0 },
        { id: 'k1_hold', type: 'contactor_aux', label: 'K1', deviceTag: 'K1', gridX: 6, gridY: 3, orientation: 0, contactKind: 'no' },
      ],
      wires: [
        { id: 'dw1', from: { kind: 'busbar', rail: 'R', tapX: pX1 }, to: { kind: 'pin', componentId: 'f0', pinId: '1' } },
        { id: 'dw2', from: { kind: 'busbar', rail: 'S', tapX: pX3 }, to: { kind: 'pin', componentId: 'f0', pinId: '3' } },
        { id: 'dw3', from: { kind: 'busbar', rail: 'T', tapX: pX5 }, to: { kind: 'pin', componentId: 'f0', pinId: '5' } },
        { id: 'dw4', from: { kind: 'pin', componentId: 'f0', pinId: '2' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '1' } },
        { id: 'dw5', from: { kind: 'pin', componentId: 'f0', pinId: '4' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '3' } },
        { id: 'dw6', from: { kind: 'pin', componentId: 'f0', pinId: '6' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '5' } },
        { id: 'dw7', from: { kind: 'pin', componentId: 'k1_main', pinId: '2' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '1' } },
        { id: 'dw8', from: { kind: 'pin', componentId: 'k1_main', pinId: '4' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '3' } },
        { id: 'dw9', from: { kind: 'pin', componentId: 'k1_main', pinId: '6' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '5' } },
        { id: 'dw10', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '2' }, to: { kind: 'pin', componentId: 'm1', pinId: 'U1' } },
        { id: 'dw11', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '4' }, to: { kind: 'pin', componentId: 'm1', pinId: 'V1' } },
        { id: 'dw12', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '6' }, to: { kind: 'pin', componentId: 'm1', pinId: 'W1' } },
        { id: 'dw13', from: { kind: 'busbar', rail: 'PE', tapX: PWR_CX - 44 }, to: { kind: 'pin', componentId: 'm1', pinId: 'PE' } },

        { id: 'dc1', from: { kind: 'busbar', rail: 'R', tapX: colX(5) }, to: { kind: 'pin', componentId: 'f2', pinId: '1' } },
        { id: 'dc2', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'pin', componentId: 'f1_nc', pinId: '95' } },
        { id: 'dc3', from: { kind: 'pin', componentId: 'f1_nc', pinId: '96' }, to: { kind: 'pin', componentId: 's0', pinId: '1' } },
        { id: 'dc4', from: { kind: 'pin', componentId: 's0', pinId: '2' }, to: { kind: 'pin', componentId: 's1', pinId: '3' } },
        { id: 'dc5', from: { kind: 'pin', componentId: 's0', pinId: '2' }, to: { kind: 'pin', componentId: 'k1_hold', pinId: '13' } },
        { id: 'dc6', from: { kind: 'pin', componentId: 's1', pinId: '4' }, to: { kind: 'pin', componentId: 'k1_coil', pinId: 'A1' } },
        { id: 'dc7', from: { kind: 'pin', componentId: 'k1_hold', pinId: '14' }, to: { kind: 'pin', componentId: 'k1_coil', pinId: 'A1' } },
        { id: 'dc8', from: { kind: 'pin', componentId: 'k1_coil', pinId: 'A2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(4) } },
      ],
    },
  },
  {
    id: 'sonoff_timer_industrial',
    name: 'Otomasi Sonoff + Timer 10 Detik + Kontaktor',
    description: 'Sonoff mengaktifkan Timer T0 (10 dtk) untuk menunda aktivasi koil Kontaktor K1 & Motor',
    diagram: {
      gridCols: IND_GRID_COLS,
      gridRows: IND_GRID_ROWS,
      powerCols: IND_POWER_COLS,
      components: [
        { id: 'f0', type: 'mcb_3p', label: 'F0', gridX: PWR_COL, gridY: 0, orientation: 0, isOn: true },
        { id: 'k1_main', type: 'contactor_main', label: 'K1', deviceTag: 'K1', gridX: PWR_COL, gridY: 1, orientation: 0 },
        { id: 'f1_pwr', type: 'tor_power', label: 'F1', deviceTag: 'F1', gridX: PWR_COL, gridY: 2, orientation: 0, isTripped: false },
        { id: 'm1', type: 'motor_3p', label: 'M1', gridX: PWR_COL, gridY: 3, orientation: 0 },

        { id: 'f2', type: 'mcb_1p', label: 'F2', gridX: 4, gridY: 0, orientation: 0, isOn: true },
        { id: 'son1', type: 'sonoff_relay', label: 'SON1', gridX: 4, gridY: 2, orientation: 0, isOn: false },
        { id: 't0_coil', type: 'timer_coil', label: 'T0', deviceTag: 'T0', gridX: 4, gridY: 4, orientation: 0, timerMode: 'on_delay', delaySec: 10 },
        { id: 't0_no', type: 'timer_contact', label: 'T0', deviceTag: 'T0', gridX: 6, gridY: 2, orientation: 0, contactKind: 'no' },
        { id: 'k1_coil', type: 'contactor_coil', label: 'K1', deviceTag: 'K1', gridX: 6, gridY: 4, orientation: 0 },
      ],
      wires: [
        { id: 'swp1', from: { kind: 'busbar', rail: 'R', tapX: pX1 }, to: { kind: 'pin', componentId: 'f0', pinId: '1' } },
        { id: 'swp2', from: { kind: 'busbar', rail: 'S', tapX: pX3 }, to: { kind: 'pin', componentId: 'f0', pinId: '3' } },
        { id: 'swp3', from: { kind: 'busbar', rail: 'T', tapX: pX5 }, to: { kind: 'pin', componentId: 'f0', pinId: '5' } },
        { id: 'swp4', from: { kind: 'pin', componentId: 'f0', pinId: '2' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '1' } },
        { id: 'swp5', from: { kind: 'pin', componentId: 'f0', pinId: '4' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '3' } },
        { id: 'swp6', from: { kind: 'pin', componentId: 'f0', pinId: '6' }, to: { kind: 'pin', componentId: 'k1_main', pinId: '5' } },
        { id: 'swp7', from: { kind: 'pin', componentId: 'k1_main', pinId: '2' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '1' } },
        { id: 'swp8', from: { kind: 'pin', componentId: 'k1_main', pinId: '4' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '3' } },
        { id: 'swp9', from: { kind: 'pin', componentId: 'k1_main', pinId: '6' }, to: { kind: 'pin', componentId: 'f1_pwr', pinId: '5' } },
        { id: 'swp10', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '2' }, to: { kind: 'pin', componentId: 'm1', pinId: 'U1' } },
        { id: 'swp11', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '4' }, to: { kind: 'pin', componentId: 'm1', pinId: 'V1' } },
        { id: 'swp12', from: { kind: 'pin', componentId: 'f1_pwr', pinId: '6' }, to: { kind: 'pin', componentId: 'm1', pinId: 'W1' } },
        { id: 'swp13', from: { kind: 'busbar', rail: 'PE', tapX: PWR_CX - 44 }, to: { kind: 'pin', componentId: 'm1', pinId: 'PE' } },

        { id: 'swc1', from: { kind: 'busbar', rail: 'R', tapX: colX(4) }, to: { kind: 'pin', componentId: 'f2', pinId: '1' } },
        { id: 'swc2', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'pin', componentId: 'son1', pinId: 'COM' } },
        { id: 'swc3', from: { kind: 'pin', componentId: 'son1', pinId: 'NO' }, to: { kind: 'pin', componentId: 't0_coil', pinId: 'A1' } },
        { id: 'swc4', from: { kind: 'pin', componentId: 't0_coil', pinId: 'A2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(4) + 36 } },
        { id: 'swc5', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'pin', componentId: 't0_no', pinId: '1' } },
        { id: 'swc6', from: { kind: 'pin', componentId: 't0_no', pinId: '4' }, to: { kind: 'pin', componentId: 'k1_coil', pinId: 'A1' } },
        { id: 'swc7', from: { kind: 'pin', componentId: 'k1_coil', pinId: 'A2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(6) + 36 } },
      ],
    },
  },
  {
    id: 'industrial_short_test',
    name: 'Uji Hubung Singkat (Short R ke N)',
    description: 'Simulasi deteksi gangguan ketika Fasa R terhubung langsung ke Netral melalui MCB',
    diagram: {
      gridCols: IND_GRID_COLS,
      gridRows: IND_GRID_ROWS,
      powerCols: IND_POWER_COLS,
      components: [
        { id: 'f2', type: 'mcb_1p', label: 'F2', gridX: 4, gridY: 1, orientation: 0, isOn: true },
      ],
      wires: [
        { id: 'sh1', from: { kind: 'busbar', rail: 'R', tapX: colX(4) }, to: { kind: 'pin', componentId: 'f2', pinId: '1' } },
        { id: 'sh2', from: { kind: 'pin', componentId: 'f2', pinId: '2' }, to: { kind: 'busbar', rail: 'N', tapX: colX(5) } },
      ],
    },
  },
  {
    id: 'industrial_empty',
    name: 'Kanvas Kosong (Busbar R / S / T / N)',
    description: 'Mulai merangkai diagram kontrol & daya dari awal dengan busbar atas siap sambung',
    diagram: {
      gridCols: IND_GRID_COLS,
      gridRows: IND_GRID_ROWS,
      powerCols: IND_POWER_COLS,
      components: [],
      wires: [],
    },
  },
];
