/**
 * Model Data Kanvas Wiring Diagram & Mesin Simulasi Rangkaian DC / DOL / Timer / Sonoff
 * Dipisahkan sepenuhnya dari lapisan UI agar deterministik dan mudah diuji.
 */

export type CircuitComponentType =
  | 'dc_source'
  | 'ground'
  | 'resistor'
  | 'switch'
  | 'led_load'
  | 'mcb'
  | 'pb_start'
  | 'pb_stop'
  | 'contactor_coil'
  | 'contactor_contact'
  | 'timer_relay'
  | 'sonoff_switch'
  | 'ac_load';

export type CircuitOrientation = 0 | 90 | 180 | 270;
export type WireRole = 'auto' | 'power' | 'control' | 'neutral';
export type ResolvedWireRole = 'power' | 'control' | 'neutral';

export interface CircuitTerminalDef {
  id: string;
  label: string;
  polarity?: '+' | '-' | 'gnd' | 'coil' | 'com' | 'out';
}

export interface CircuitComponent {
  id: string;
  type: CircuitComponentType;
  label: string;
  gridX: number;
  gridY: number;
  orientation: CircuitOrientation;
  // Parameter Sumber
  voltageV?: number; // Untuk dc_source (default 5 V, atau 220 V untuk AC)
  supplyKind?: 'dc' | 'ac'; // Untuk dc_source: '+'/'-' vs 'L'/'N'
  // Parameter Hambatan / Beban
  resistanceOhm?: number; // Untuk resistor, led_load, ac_load
  loadMode?: 'led' | 'resistive'; // Untuk led_load
  loadKind?: 'motor' | 'lamp' | 'load'; // Untuk ac_load
  // Parameter Saklar / MCB / Push Button / Sonoff
  isOn?: boolean; // Untuk switch, mcb, sonoff_switch
  isPressed?: boolean; // Untuk pb_start (NO) dan pb_stop (NC)
  // Parameter Kontaktor & Kontak
  contactorTag?: string; // Misal 'K1' untuk menghubungkan koil & kontak
  contactRole?: 'aux_no' | 'aux_nc' | 'main_no'; // Untuk contactor_contact
  // Parameter Timer
  timerMode?: 'on_delay' | 'off_delay';
  timerContactMode?: 'no' | 'nc';
  delaySec?: number;
}

export interface CircuitWire {
  id: string;
  fromComponentId: string;
  fromTerminalId: string;
  toComponentId: string;
  toTerminalId: string;
  role?: WireRole;
}

export interface CircuitDiagramModel {
  gridCols: number;
  gridRows: number;
  components: CircuitComponent[];
  wires: CircuitWire[];
}

export interface TimerRuntimeState {
  phase: 'idle' | 'counting' | 'elapsed';
  elapsedSec: number;
  coilWasEnergized: boolean;
}

export interface SimulationRuntimeState {
  simTimeSec: number;
  coilStates: Record<string, boolean>; // contactorTag -> energized
  timerStates: Record<string, TimerRuntimeState>; // timer component id -> state
}

export type CircuitTestStatus = 'normal' | 'open_circuit' | 'short_circuit' | 'invalid';

export interface ComponentEvaluation {
  componentId: string;
  label: string;
  type: CircuitComponentType;
  currentA: number;
  voltageDropV: number;
  powerW: number;
  isEnergized: boolean;
  isLedLit: boolean;
  isContactClosed?: boolean;
  timerPhase?: 'idle' | 'counting' | 'elapsed';
  timerElapsedSec?: number;
  timerDelaySec?: number;
  isShorted: boolean;
  isOpenBlocker: boolean;
  statusNote: string;
}

export interface CircuitNodeVoltageSummary {
  netId: string;
  netLabel: string;
  voltageV: number;
  terminalNames: string[];
}

export interface CircuitTestResult {
  status: CircuitTestStatus;
  statusLabel: string;
  headline: string;
  details: string[];
  totalLoopCurrentA: number | null;
  equivalentResistanceOhm: number | null;
  sourceVoltageV: number | null;
  totalPowerW: number | null;
  activeWireIds: string[];
  shortedWireIds: string[];
  wireRoles: Record<string, ResolvedWireRole>;
  shortedComponentIds: string[];
  openSwitchIds: string[];
  componentResults: Record<string, ComponentEvaluation>;
  nodeVoltages: CircuitNodeVoltageSummary[];
}

export const GRID_COLS = 8;
export const GRID_ROWS = 6;
export const CELL_SIZE = 80;

export function createInitialSimulationState(): SimulationRuntimeState {
  return {
    simTimeSec: 0,
    coilStates: {},
    timerStates: {},
  };
}

export function getTerminalsForComponent(type: CircuitComponentType): CircuitTerminalDef[] {
  switch (type) {
    case 'dc_source':
      return [
        { id: 'pos', label: '+', polarity: '+' },
        { id: 'neg', label: '-', polarity: '-' },
      ];
    case 'ground':
      return [{ id: 'gnd', label: 'GND', polarity: 'gnd' }];
    case 'resistor':
      return [
        { id: 't1', label: '1' },
        { id: 't2', label: '2' },
      ];
    case 'switch':
      return [
        { id: 't1', label: '1' },
        { id: 't2', label: '2' },
      ];
    case 'led_load':
      return [
        { id: 'anode', label: '+', polarity: '+' },
        { id: 'cathode', label: '-', polarity: '-' },
      ];
    case 'mcb':
      return [
        { id: 't1', label: 'IN' },
        { id: 't2', label: 'OUT' },
      ];
    case 'pb_start':
      return [
        { id: 't1', label: '3' },
        { id: 't2', label: '4' },
      ];
    case 'pb_stop':
      return [
        { id: 't1', label: '1' },
        { id: 't2', label: '2' },
      ];
    case 'contactor_coil':
      return [
        { id: 'a1', label: 'A1', polarity: 'coil' },
        { id: 'a2', label: 'A2', polarity: 'coil' },
      ];
    case 'contactor_contact':
      return [
        { id: 't1', label: '13' },
        { id: 't2', label: '14' },
      ];
    case 'timer_relay':
      return [
        { id: 'a1', label: 'A1', polarity: 'coil' },
        { id: 'a2', label: 'A2', polarity: 'coil' },
        { id: 'com', label: '15', polarity: 'com' },
        { id: 'out', label: '18', polarity: 'out' },
      ];
    case 'sonoff_switch':
      return [
        { id: 't1', label: 'IN', polarity: 'com' },
        { id: 't2', label: 'OUT', polarity: 'out' },
      ];
    case 'ac_load':
      return [
        { id: 't1', label: 'L', polarity: '+' },
        { id: 't2', label: 'N', polarity: '-' },
      ];
  }
}

/**
 * Mengembalikan koordinat pusat terminal pada kanvas SVG berdasarkan posisi sel kisi dan orientasi komponen.
 */
export function getTerminalCanvasPosition(
  comp: CircuitComponent,
  terminalId: string,
  cellSize: number = CELL_SIZE
): { x: number; y: number } {
  const cx = comp.gridX * cellSize + cellSize / 2;
  const cy = comp.gridY * cellSize + cellSize / 2;
  const offset = cellSize * 0.38;

  if (comp.type === 'ground') {
    const local = { dx: 0, dy: -offset * 0.85 };
    const rot = rotatePoint(local.dx, local.dy, comp.orientation);
    return { x: cx + rot.dx, y: cy + rot.dy };
  }

  if (comp.type === 'timer_relay') {
    let local = { dx: -offset, dy: 0 };
    if (terminalId === 'a1') local = { dx: 0, dy: -offset };
    else if (terminalId === 'a2') local = { dx: 0, dy: offset };
    else if (terminalId === 'com') local = { dx: -offset, dy: 0 };
    else if (terminalId === 'out') local = { dx: offset, dy: 0 };
    const rot = rotatePoint(local.dx, local.dy, comp.orientation);
    return { x: cx + rot.dx, y: cy + rot.dy };
  }

  const terminals = getTerminalsForComponent(comp.type);
  const isFirst = terminals[0]?.id === terminalId;
  const local = isFirst ? { dx: -offset, dy: 0 } : { dx: offset, dy: 0 };
  const rot = rotatePoint(local.dx, local.dy, comp.orientation);
  return { x: cx + rot.dx, y: cy + rot.dy };
}

function rotatePoint(
  dx: number,
  dy: number,
  orientation: CircuitOrientation
): { dx: number; dy: number } {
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

export function createDefaultComponent(
  type: CircuitComponentType,
  gridX: number,
  gridY: number,
  existingComponents: CircuitComponent[]
): CircuitComponent {
  const prefixMap: Record<CircuitComponentType, string> = {
    dc_source: 'V',
    ground: 'GND',
    resistor: 'R',
    switch: 'SW',
    led_load: 'L',
    mcb: 'MCB',
    pb_start: 'START',
    pb_stop: 'STOP',
    contactor_coil: 'K',
    contactor_contact: 'KT',
    timer_relay: 'T',
    sonoff_switch: 'SON',
    ac_load: 'M',
  };
  const prefix = prefixMap[type];
  let index = 1;
  while (existingComponents.some((c) => c.label === `${prefix}${index}`)) {
    index++;
  }
  const label = type === 'ground' && index === 1 ? 'GND' : `${prefix}${index}`;
  const id = `cmp_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const existingCoilTag =
    existingComponents.find((c) => c.type === 'contactor_coil')?.contactorTag ?? 'K1';

  switch (type) {
    case 'dc_source':
      return { id, type, label, gridX, gridY, orientation: 0, voltageV: 5, supplyKind: 'dc' };
    case 'ground':
      return { id, type, label, gridX, gridY, orientation: 0 };
    case 'resistor':
      return { id, type, label, gridX, gridY, orientation: 0, resistanceOhm: 220 };
    case 'switch':
      return { id, type, label, gridX, gridY, orientation: 0, isOn: true };
    case 'led_load':
      return {
        id,
        type,
        label,
        gridX,
        gridY,
        orientation: 0,
        resistanceOhm: 100,
        loadMode: 'led',
      };
    case 'mcb':
      return { id, type, label, gridX, gridY, orientation: 0, isOn: true };
    case 'pb_start':
      return { id, type, label, gridX, gridY, orientation: 0, isPressed: false };
    case 'pb_stop':
      return { id, type, label, gridX, gridY, orientation: 0, isPressed: false };
    case 'contactor_coil':
      return {
        id,
        type,
        label: `K${index}`,
        gridX,
        gridY,
        orientation: 90,
        contactorTag: `K${index}`,
      };
    case 'contactor_contact':
      return {
        id,
        type,
        label,
        gridX,
        gridY,
        orientation: 0,
        contactorTag: existingCoilTag,
        contactRole: 'aux_no',
      };
    case 'timer_relay':
      return {
        id,
        type,
        label,
        gridX,
        gridY,
        orientation: 0,
        timerMode: 'on_delay',
        timerContactMode: 'no',
        delaySec: 3,
      };
    case 'sonoff_switch':
      return { id, type, label, gridX, gridY, orientation: 0, isOn: false };
    case 'ac_load':
      return {
        id,
        type,
        label,
        gridX,
        gridY,
        orientation: 0,
        resistanceOhm: 120,
        loadKind: 'motor',
      };
  }
}

export function formatCircuitCurrent(amps: number): string {
  if (!Number.isFinite(amps)) return '—';
  const abs = Math.abs(amps);
  if (abs === 0) return '0 mA';
  if (abs < 1) {
    return `${(amps * 1000).toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} mA`;
  }
  return `${amps.toLocaleString('id-ID', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })} A`;
}

export function formatCircuitOhms(ohms: number): string {
  if (!Number.isFinite(ohms)) return '—';
  if (ohms >= 1e6) {
    return `${(ohms / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 })} MΩ`;
  }
  if (ohms >= 1e3) {
    return `${(ohms / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 2 })} kΩ`;
  }
  return `${ohms.toLocaleString('id-ID', { maximumFractionDigits: 2 })} Ω`;
}

class UnionFind {
  private parent: Map<string, string> = new Map();

  add(x: string): void {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
    }
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }

  connected(a: string, b: string): boolean {
    return this.find(a) === this.find(b);
  }
}

function terminalKey(componentId: string, terminalId: string): string {
  return `${componentId}::${terminalId}`;
}

interface ZeroEdge {
  to: string;
  wireId?: string;
  switchId?: string;
}

function findShortestZeroPath(
  start: string,
  targets: Set<string>,
  adj: Map<string, ZeroEdge[]>
): { found: boolean; wireIds: string[]; switchIds: string[] } {
  const queue: string[] = [start];
  const visited = new Set<string>([start]);
  const prev = new Map<string, { from: string; wireId?: string; switchId?: string }>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (targets.has(curr)) {
      const wireIds: string[] = [];
      const switchIds: string[] = [];
      let trace = curr;
      while (trace !== start) {
        const step = prev.get(trace);
        if (!step) break;
        if (step.wireId) wireIds.push(step.wireId);
        if (step.switchId) switchIds.push(step.switchId);
        trace = step.from;
      }
      return { found: true, wireIds, switchIds };
    }

    for (const edge of adj.get(curr) ?? []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        prev.set(edge.to, { from: curr, wireId: edge.wireId, switchId: edge.switchId });
        queue.push(edge.to);
      }
    }
  }

  return { found: false, wireIds: [], switchIds: [] };
}

function solveLinearSystem(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  if (n === 0) return [];
  const a = matrix.map((row, idx) => [...row, rhs[idx]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(a[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(a[row][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = row;
      }
    }

    if (maxVal < 1e-12 || !Number.isFinite(maxVal)) {
      return null;
    }

    if (maxRow !== col) {
      const tmp = a[col];
      a[col] = a[maxRow];
      a[maxRow] = tmp;
    }

    const pivot = a[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = a[row][col] / pivot;
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) {
        a[row][j] -= factor * a[col][j];
      }
    }
  }

  const sol = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = a[row][n];
    for (let col = row + 1; col < n; col++) {
      sum -= a[row][col] * sol[col];
    }
    sol[row] = sum / a[row][row];
    if (!Number.isFinite(sol[row])) return null;
  }
  return sol;
}

/**
 * Menentukan apakah elemen switching (saklar, MCB, tombol, Sonoff, kontak kontaktor, atau kontak timer)
 * sedang berada pada kondisi TERTUTUP (menghantar) atau TERBUKA.
 */
function isSwitchElementClosed(
  comp: CircuitComponent,
  coilStates: Record<string, boolean>,
  timerStates: Record<string, TimerRuntimeState>,
  timerCoilEnergizedMap: Record<string, boolean>
): boolean {
  switch (comp.type) {
    case 'switch':
      return comp.isOn !== false;
    case 'mcb':
      return comp.isOn !== false;
    case 'sonoff_switch':
      return comp.isOn === true;
    case 'pb_start':
      return comp.isPressed === true;
    case 'pb_stop':
      return comp.isPressed !== true;
    case 'contactor_contact': {
      const tag = (comp.contactorTag ?? 'K1').trim() || 'K1';
      const energized = Boolean(coilStates[tag]);
      return comp.contactRole === 'aux_nc' ? !energized : energized;
    }
    case 'timer_relay': {
      const tState = timerStates[comp.id];
      const mode = comp.timerMode ?? 'on_delay';
      const contactMode = comp.timerContactMode ?? 'no';
      let isActive = false;
      if (mode === 'on_delay') {
        isActive = tState?.phase === 'elapsed';
      } else {
        // Off-Delay: aktif saat koil aktif ATAU masih menghitung tunda lepas
        const coilOn = Boolean(timerCoilEnergizedMap[comp.id]);
        isActive = coilOn || tState?.phase === 'counting';
      }
      return contactMode === 'nc' ? !isActive : isActive;
    }
    default:
      return false;
  }
}

function resolveWireRoles(
  wires: CircuitWire[],
  compMap: Map<string, CircuitComponent>
): Record<string, ResolvedWireRole> {
  const roles: Record<string, ResolvedWireRole> = {};
  for (const w of wires) {
    if (w.role && w.role !== 'auto') {
      roles[w.id] = w.role;
      continue;
    }
    const c1 = compMap.get(w.fromComponentId);
    const c2 = compMap.get(w.toComponentId);
    if (!c1 || !c2) {
      roles[w.id] = 'control';
      continue;
    }

    const isNeutralEnd =
      c1.type === 'ground' ||
      c2.type === 'ground' ||
      (c1.type === 'dc_source' && w.fromTerminalId === 'neg') ||
      (c2.type === 'dc_source' && w.toTerminalId === 'neg') ||
      (c1.type === 'contactor_coil' && w.fromTerminalId === 'a2') ||
      (c2.type === 'contactor_coil' && w.toTerminalId === 'a2') ||
      (c1.type === 'timer_relay' && w.fromTerminalId === 'a2') ||
      (c2.type === 'timer_relay' && w.toTerminalId === 'a2') ||
      (c1.type === 'ac_load' && w.fromTerminalId === 't2') ||
      (c2.type === 'ac_load' && w.toTerminalId === 't2');

    if (isNeutralEnd) {
      roles[w.id] = 'neutral';
      continue;
    }

    const isControlComponent = (c: CircuitComponent) =>
      c.type === 'pb_start' ||
      c.type === 'pb_stop' ||
      c.type === 'contactor_coil' ||
      c.type === 'timer_relay' ||
      (c.type === 'contactor_contact' && c.contactRole !== 'main_no');

    if (isControlComponent(c1) || isControlComponent(c2)) {
      roles[w.id] = 'control';
      continue;
    }

    roles[w.id] = 'power';
  }
  return roles;
}

const COIL_IMPEDANCE_OHM = 500;
const TIMER_COIL_IMPEDANCE_OHM = 1000;
const SWITCH_CONTACT_OHM = 1e-4;

function getImpedanceComponentTerminals(
  comp: CircuitComponent
): { tA: string; tB: string; resistance: number } | null {
  if (comp.type === 'resistor') {
    return { tA: 't1', tB: 't2', resistance: comp.resistanceOhm ?? 0 };
  }
  if (comp.type === 'led_load') {
    return { tA: 'anode', tB: 'cathode', resistance: comp.resistanceOhm ?? 100 };
  }
  if (comp.type === 'ac_load') {
    return { tA: 't1', tB: 't2', resistance: comp.resistanceOhm ?? 120 };
  }
  if (comp.type === 'contactor_coil') {
    return { tA: 'a1', tB: 'a2', resistance: COIL_IMPEDANCE_OHM };
  }
  if (comp.type === 'timer_relay') {
    return { tA: 'a1', tB: 'a2', resistance: TIMER_COIL_IMPEDANCE_OHM };
  }
  return null;
}

function getSwitchingTerminals(comp: CircuitComponent): { tA: string; tB: string } | null {
  if (
    comp.type === 'switch' ||
    comp.type === 'mcb' ||
    comp.type === 'pb_start' ||
    comp.type === 'pb_stop' ||
    comp.type === 'contactor_contact' ||
    comp.type === 'sonoff_switch'
  ) {
    return { tA: 't1', tB: 't2' };
  }
  if (comp.type === 'timer_relay') {
    return { tA: 'com', tB: 'out' };
  }
  return null;
}

function buildEmptyEvaluations(
  components: CircuitComponent[],
  defaultNote: string,
  coilStates: Record<string, boolean>,
  timerStates: Record<string, TimerRuntimeState>
): Record<string, ComponentEvaluation> {
  const map: Record<string, ComponentEvaluation> = {};
  for (const c of components) {
    const swClosed = isSwitchElementClosed(c, coilStates, timerStates, {});
    let note = defaultNote;
    if (c.type === 'mcb') note = c.isOn === false ? 'MCB OFF (jalur diputus)' : defaultNote;
    else if (c.type === 'switch') note = c.isOn === false ? 'Saklar OFF (terputus)' : defaultNote;
    else if (c.type === 'pb_stop') note = c.isPressed ? 'STOP ditekan (terputus)' : defaultNote;
    else if (c.type === 'pb_start') note = c.isPressed ? 'START ditekan' : 'START lepas (NO)';
    else if (c.type === 'sonoff_switch') note = c.isOn ? 'Sonoff ON' : 'Sonoff OFF';
    else if (c.type === 'timer_relay') {
      const ts = timerStates[c.id];
      note = ts ? `Timer ${ts.phase}` : defaultNote;
    }

    map[c.id] = {
      componentId: c.id,
      label: c.label,
      type: c.type,
      currentA: 0,
      voltageDropV: 0,
      powerW: 0,
      isEnergized: false,
      isLedLit: false,
      isContactClosed: getSwitchingTerminals(c) ? swClosed : undefined,
      timerPhase: c.type === 'timer_relay' ? (timerStates[c.id]?.phase ?? 'idle') : undefined,
      timerElapsedSec: c.type === 'timer_relay' ? (timerStates[c.id]?.elapsedSec ?? 0) : undefined,
      timerDelaySec: c.type === 'timer_relay' ? (c.delaySec ?? 3) : undefined,
      isShorted: false,
      isOpenBlocker:
        (c.type === 'switch' && c.isOn === false) ||
        (c.type === 'mcb' && c.isOn === false) ||
        (c.type === 'pb_stop' && c.isPressed === true) ||
        (c.type === 'sonoff_switch' && c.isOn !== true),
      statusNote: note,
    };
  }
  return map;
}

interface SinglePassOutcome {
  status: CircuitTestStatus;
  headline: string;
  details: string[];
  totalLoopCurrentA: number | null;
  equivalentResistanceOhm: number | null;
  sourceVoltageV: number | null;
  totalPowerW: number | null;
  activeWireIds: string[];
  shortedWireIds: string[];
  shortedComponentIds: string[];
  componentResults: Record<string, ComponentEvaluation>;
  nodeVoltages: CircuitNodeVoltageSummary[];
  measuredCoils: Record<string, boolean>;
  measuredTimerCoils: Record<string, boolean>;
}

function evaluateSinglePass(
  diagram: CircuitDiagramModel,
  validWires: CircuitWire[],
  compMap: Map<string, CircuitComponent>,
  source: CircuitComponent,
  grounds: CircuitComponent[],
  coilStates: Record<string, boolean>,
  timerStates: Record<string, TimerRuntimeState>,
  timerCoilEnergizedMap: Record<string, boolean>
): SinglePassOutcome {
  const { components } = diagram;
  const sourceVoltage = source.voltageV ?? 0;

  // 1. Graf resistansi nol (kabel + saklar/MCB/kontak yang sedang menutup + semua GND)
  const zeroUf = new UnionFind();
  const zeroAdj = new Map<string, ZeroEdge[]>();
  const addZeroEdge = (u: string, v: string, meta: { wireId?: string; switchId?: string }) => {
    if (!zeroAdj.has(u)) zeroAdj.set(u, []);
    if (!zeroAdj.has(v)) zeroAdj.set(v, []);
    zeroAdj.get(u)!.push({ to: v, ...meta });
    zeroAdj.get(v)!.push({ to: u, ...meta });
    zeroUf.union(u, v);
  };

  for (const c of components) {
    for (const t of getTerminalsForComponent(c.type)) {
      zeroUf.add(terminalKey(c.id, t.id));
    }
  }

  const gndRefNode = terminalKey(grounds[0].id, 'gnd');
  for (let i = 1; i < grounds.length; i++) {
    addZeroEdge(gndRefNode, terminalKey(grounds[i].id, 'gnd'), {});
  }

  for (const w of validWires) {
    addZeroEdge(
      terminalKey(w.fromComponentId, w.fromTerminalId),
      terminalKey(w.toComponentId, w.toTerminalId),
      { wireId: w.id }
    );
  }

  for (const c of components) {
    const swTerms = getSwitchingTerminals(c);
    if (swTerms && isSwitchElementClosed(c, coilStates, timerStates, timerCoilEnergizedMap)) {
      addZeroEdge(terminalKey(c.id, swTerms.tA), terminalKey(c.id, swTerms.tB), {
        switchId: c.id,
      });
    }
  }

  // 2. Graf keterhubungan penuh (termasuk resistor, beban, koil kontaktor, koil timer)
  const fullUf = new UnionFind();
  for (const c of components) {
    for (const t of getTerminalsForComponent(c.type)) {
      fullUf.add(terminalKey(c.id, t.id));
    }
  }
  for (let i = 1; i < grounds.length; i++) {
    fullUf.union(gndRefNode, terminalKey(grounds[i].id, 'gnd'));
  }
  for (const w of validWires) {
    fullUf.union(
      terminalKey(w.fromComponentId, w.fromTerminalId),
      terminalKey(w.toComponentId, w.toTerminalId)
    );
  }
  for (const c of components) {
    const swTerms = getSwitchingTerminals(c);
    if (swTerms && isSwitchElementClosed(c, coilStates, timerStates, timerCoilEnergizedMap)) {
      fullUf.union(terminalKey(c.id, swTerms.tA), terminalKey(c.id, swTerms.tB));
    }
    const imp = getImpedanceComponentTerminals(c);
    if (imp) {
      fullUf.union(terminalKey(c.id, imp.tA), terminalKey(c.id, imp.tB));
    }
  }

  const srcPosKey = terminalKey(source.id, 'pos');
  const srcNegKey = terminalKey(source.id, 'neg');
  const gndTargetSet = new Set<string>([srcNegKey]);
  grounds.forEach((g) => gndTargetSet.add(terminalKey(g.id, 'gnd')));

  const negConnectedToGnd = fullUf.connected(srcNegKey, gndRefNode);
  const directShortToNeg = zeroUf.connected(srcPosKey, srcNegKey);
  const directShortToGnd = zeroUf.connected(srcPosKey, gndRefNode) && negConnectedToGnd;

  if (directShortToNeg || directShortToGnd) {
    const shortPath = findShortestZeroPath(srcPosKey, gndTargetSet, zeroAdj);
    const evals = buildEmptyEvaluations(
      components,
      'Terkena kondisi hubung singkat',
      coilStates,
      timerStates
    );
    evals[source.id] = {
      ...evals[source.id],
      isShorted: true,
      isEnergized: true,
      voltageDropV: sourceVoltage,
      statusNote: 'Short Circuit pada terminal (+/L)',
    };
    for (const swId of shortPath.switchIds) {
      if (evals[swId]) {
        evals[swId].isShorted = true;
        evals[swId].statusNote = 'Menutup jalur hubung singkat';
      }
    }
    for (const g of grounds) {
      if (evals[g.id]) {
        evals[g.id].isShorted = true;
        evals[g.id].statusNote = 'Menerima hubung singkat langsung';
      }
    }

    return {
      status: 'short_circuit',
      headline: 'Bahaya: Jalur suplai (+/L) terhubung langsung ke Ground/Netral tanpa beban atau koil',
      details: [
        'Resistansi jalur loop mendekati 0 Ω karena tidak melewati beban, resistor, maupun koil.',
        'Tambahkan beban/koil/resistor pada jalur tersebut atau periksa kembali kabel yang langsung menuju Ground/Netral.',
      ],
      totalLoopCurrentA: null,
      equivalentResistanceOhm: 0,
      sourceVoltageV: sourceVoltage,
      totalPowerW: null,
      activeWireIds: [],
      shortedWireIds: shortPath.wireIds,
      shortedComponentIds: [source.id, ...shortPath.switchIds, ...grounds.map((g) => g.id)],
      componentResults: evals,
      nodeVoltages: [],
      measuredCoils: {},
      measuredTimerCoils: {},
    };
  }

  const posConnectedToGnd = fullUf.connected(srcPosKey, gndRefNode);
  if (!negConnectedToGnd || !posConnectedToGnd) {
    const details: string[] = [];
    if (!negConnectedToGnd) {
      details.push(
        `Terminal balik (-/N) ${source.label} belum terhubung ke referensi Ground/Netral (0 V).`
      );
    }

    const offMcbs = components.filter((c) => c.type === 'mcb' && c.isOn === false);
    if (offMcbs.length > 0) {
      details.push(
        `MCB dalam posisi OFF (${offMcbs.map((m) => m.label).join(', ')}). Ubah MCB ke ON untuk mengalirkan suplai.`
      );
    }

    const pressedStops = components.filter((c) => c.type === 'pb_stop' && c.isPressed === true);
    if (pressedStops.length > 0) {
      details.push(
        `Push Button STOP (${pressedStops.map((s) => s.label).join(', ')}) sedang ditekan sehingga memutus jalur.`
      );
    }

    const offSonoffs = components.filter((c) => c.type === 'sonoff_switch' && c.isOn !== true);
    if (offSonoffs.length > 0) {
      details.push(
        `Saklar Sonoff (${offSonoffs.map((s) => s.label).join(', ')}) berada pada kondisi OFF.`
      );
    }

    const offSwitches = components.filter((c) => c.type === 'switch' && c.isOn === false);
    if (offSwitches.length > 0) {
      details.push(
        `Jalur terputus oleh saklar dalam kondisi OFF (${offSwitches.map((s) => s.label).join(', ')}).`
      );
    }

    const openStarts = components.filter((c) => c.type === 'pb_start' && c.isPressed !== true);
    if (openStarts.length > 0 && offMcbs.length === 0 && pressedStops.length === 0) {
      details.push(
        `Rangkaian dalam kondisi siaga (standby): ketuk tombol START (${openStarts.map((s) => s.label).join(', ')}) pada panel kontrol uji untuk memulai siklus.`
      );
    }

    if (details.length === 0) {
      details.push(
        `Belum ada jalur kabel lengkap dari terminal (+/L) ${source.label} melalui komponen menuju Ground/Netral.`
      );
    }

    return {
      status: 'open_circuit',
      headline: 'Rangkaian terbuka / siaga — belum ada arus mengalir (0 mA)',
      details,
      totalLoopCurrentA: 0,
      equivalentResistanceOhm: null,
      sourceVoltageV: sourceVoltage,
      totalPowerW: 0,
      activeWireIds: [],
      shortedWireIds: [],
      shortedComponentIds: [],
      componentResults: buildEmptyEvaluations(
        components,
        'Jalur terbuka (0 mA)',
        coilStates,
        timerStates
      ),
      nodeVoltages: [],
      measuredCoils: {},
      measuredTimerCoils: {},
    };
  }

  // 3. Modified Nodal Analysis (MNA) untuk komponen terhubung ke GND
  const wireUf = new UnionFind();
  for (const c of components) {
    for (const t of getTerminalsForComponent(c.type)) {
      wireUf.add(terminalKey(c.id, t.id));
    }
  }
  for (let i = 1; i < grounds.length; i++) {
    wireUf.union(gndRefNode, terminalKey(grounds[i].id, 'gnd'));
  }
  for (const w of validWires) {
    wireUf.union(
      terminalKey(w.fromComponentId, w.fromTerminalId),
      terminalKey(w.toComponentId, w.toTerminalId)
    );
  }

  const gndNet = wireUf.find(gndRefNode);
  const gndConnectedRoot = fullUf.find(gndRefNode);

  const netSet = new Set<string>();
  const netTerminalNames = new Map<string, string[]>();
  for (const c of components) {
    for (const t of getTerminalsForComponent(c.type)) {
      const tKey = terminalKey(c.id, t.id);
      if (fullUf.find(tKey) !== gndConnectedRoot) continue;
      const net = wireUf.find(tKey);
      netSet.add(net);
      if (!netTerminalNames.has(net)) netTerminalNames.set(net, []);
      netTerminalNames.get(net)!.push(`${c.label}(${t.label})`);
    }
  }

  const unknownNets = Array.from(netSet).filter((n) => n !== gndNet);
  const netIndex = new Map<string, number>();
  unknownNets.forEach((n, idx) => netIndex.set(n, idx));

  const nNodes = unknownNets.length;
  const dim = nNodes + 1;
  const A: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
  const b: number[] = new Array<number>(dim).fill(0);

  const stampConductance = (netA: string, netB: string, g: number) => {
    const idxA = netA === gndNet ? -1 : (netIndex.get(netA) ?? -1);
    const idxB = netB === gndNet ? -1 : (netIndex.get(netB) ?? -1);
    if (idxA >= 0) A[idxA][idxA] += g;
    if (idxB >= 0) A[idxB][idxB] += g;
    if (idxA >= 0 && idxB >= 0) {
      A[idxA][idxB] -= g;
      A[idxB][idxA] -= g;
    }
  };

  for (const c of components) {
    const imp = getImpedanceComponentTerminals(c);
    if (imp) {
      const k1 = terminalKey(c.id, imp.tA);
      const k2 = terminalKey(c.id, imp.tB);
      if (fullUf.find(k1) === gndConnectedRoot) {
        stampConductance(wireUf.find(k1), wireUf.find(k2), 1 / imp.resistance);
      }
    }

    const swTerms = getSwitchingTerminals(c);
    if (swTerms && isSwitchElementClosed(c, coilStates, timerStates, timerCoilEnergizedMap)) {
      const k1 = terminalKey(c.id, swTerms.tA);
      const k2 = terminalKey(c.id, swTerms.tB);
      if (fullUf.find(k1) === gndConnectedRoot) {
        stampConductance(wireUf.find(k1), wireUf.find(k2), 1 / SWITCH_CONTACT_OHM);
      }
    }
  }

  const posNet = wireUf.find(srcPosKey);
  const negNet = wireUf.find(srcNegKey);
  const posIdx = posNet === gndNet ? -1 : (netIndex.get(posNet) ?? -1);
  const negIdx = negNet === gndNet ? -1 : (netIndex.get(negNet) ?? -1);
  const srcVarIdx = nNodes;

  if (posIdx >= 0) {
    A[posIdx][srcVarIdx] += 1;
    A[srcVarIdx][posIdx] += 1;
  }
  if (negIdx >= 0) {
    A[negIdx][srcVarIdx] -= 1;
    A[srcVarIdx][negIdx] -= 1;
  }
  b[srcVarIdx] = sourceVoltage;

  const sol = solveLinearSystem(A, b);
  if (!sol) {
    return {
      status: 'invalid',
      headline: 'Terjadi kegagalan numerik saat menyelesaikan node rangkaian',
      details: ['Periksa kembali sambungan kabel agar tidak ada simpul terhubung tak terdefinisi.'],
      totalLoopCurrentA: null,
      equivalentResistanceOhm: null,
      sourceVoltageV: sourceVoltage,
      totalPowerW: null,
      activeWireIds: [],
      shortedWireIds: [],
      shortedComponentIds: [],
      componentResults: buildEmptyEvaluations(
        components,
        'Tidak terselesaikan',
        coilStates,
        timerStates
      ),
      nodeVoltages: [],
      measuredCoils: {},
      measuredTimerCoils: {},
    };
  }

  const getNetVoltage = (net: string): number | null => {
    if (net === gndNet) return 0;
    const idx = netIndex.get(net);
    return idx !== undefined ? sol[idx] : null;
  };

  const totalLoopCurrentA = Math.abs(sol[srcVarIdx]);
  const equivalentResistanceOhm =
    totalLoopCurrentA > 1e-9 ? sourceVoltage / totalLoopCurrentA : null;
  const totalPowerW = sourceVoltage * totalLoopCurrentA;

  const evals: Record<string, ComponentEvaluation> = {};
  const measuredCoils: Record<string, boolean> = {};
  const measuredTimerCoils: Record<string, boolean> = {};
  const details: string[] = [];
  let hasHighLedCurrentWarning = false;
  let hasUnconnectedComponents = false;

  for (const c of components) {
    if (c.type === 'dc_source') {
      evals[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        currentA: totalLoopCurrentA,
        voltageDropV: sourceVoltage,
        powerW: totalPowerW,
        isEnergized: totalLoopCurrentA > 1e-5,
        isLedLit: false,
        isShorted: false,
        isOpenBlocker: false,
        statusNote: `Suplai ${sourceVoltage} V · Arus keluaran ${formatCircuitCurrent(totalLoopCurrentA)}`,
      };
    } else if (c.type === 'ground') {
      evals[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        currentA: totalLoopCurrentA,
        voltageDropV: 0,
        powerW: 0,
        isEnergized: true,
        isLedLit: false,
        isShorted: false,
        isOpenBlocker: false,
        statusNote: 'Referensi 0,00 V terhubung',
      };
    } else if (c.type === 'contactor_coil') {
      const v1 = getNetVoltage(wireUf.find(terminalKey(c.id, 'a1')));
      const v2 = getNetVoltage(wireUf.find(terminalKey(c.id, 'a2')));
      const tag = (c.contactorTag ?? 'K1').trim() || 'K1';
      if (v1 === null || v2 === null) {
        hasUnconnectedComponents = true;
        measuredCoils[tag] = measuredCoils[tag] || false;
        evals[c.id] = {
          componentId: c.id,
          label: c.label,
          type: c.type,
          currentA: 0,
          voltageDropV: 0,
          powerW: 0,
          isEnergized: false,
          isLedLit: false,
          isShorted: false,
          isOpenBlocker: false,
          statusNote: `Koil ${tag} OFF (jalur kontrol terbuka)`,
        };
      } else {
        const vDrop = Math.abs(v1 - v2);
        const current = vDrop / COIL_IMPEDANCE_OHM;
        const energized = vDrop >= sourceVoltage * 0.25;
        measuredCoils[tag] = measuredCoils[tag] || energized;
        evals[c.id] = {
          componentId: c.id,
          label: c.label,
          type: c.type,
          currentA: current,
          voltageDropV: vDrop,
          powerW: vDrop * current,
          isEnergized: energized,
          isLedLit: energized,
          isShorted: false,
          isOpenBlocker: false,
          statusNote: energized
            ? `Koil ${tag} AKTIF (${vDrop.toFixed(1).replace('.', ',')} V)`
            : `Koil ${tag} OFF (tegangan < batas kerja)`,
        };
      }
    } else if (c.type === 'timer_relay') {
      const v1 = getNetVoltage(wireUf.find(terminalKey(c.id, 'a1')));
      const v2 = getNetVoltage(wireUf.find(terminalKey(c.id, 'a2')));
      const vCom = getNetVoltage(wireUf.find(terminalKey(c.id, 'com')));
      const vOut = getNetVoltage(wireUf.find(terminalKey(c.id, 'out')));

      const coilDrop = v1 !== null && v2 !== null ? Math.abs(v1 - v2) : 0;
      const coilOn = coilDrop >= sourceVoltage * 0.25;
      measuredTimerCoils[c.id] = coilOn;

      const closed = isSwitchElementClosed(c, coilStates, timerStates, timerCoilEnergizedMap);
      const contactCurrent =
        closed && vCom !== null && vOut !== null ? Math.abs(vCom - vOut) / SWITCH_CONTACT_OHM : 0;
      const tState = timerStates[c.id] ?? { phase: 'idle', elapsedSec: 0, coilWasEnergized: false };
      const delaySec = c.delaySec ?? 3;
      const phaseLabel =
        tState.phase === 'elapsed'
          ? 'Tercapai (Elapsed)'
          : tState.phase === 'counting'
            ? `Menghitung (${tState.elapsedSec.toFixed(1).replace('.', ',')}/${delaySec} dtk)`
            : coilOn
              ? 'Aktif (Siap)'
              : 'Idle';

      evals[c.id] = {
        componentId: c.id,
        label: c.label,
        type: c.type,
        currentA: coilDrop / TIMER_COIL_IMPEDANCE_OHM + contactCurrent,
        voltageDropV: coilDrop,
        powerW: (coilDrop * coilDrop) / TIMER_COIL_IMPEDANCE_OHM,
        isEnergized: coilOn || tState.phase === 'counting' || tState.phase === 'elapsed',
        isLedLit: tState.phase === 'elapsed' || (c.timerMode === 'off_delay' && closed),
        isContactClosed: closed,
        timerPhase: tState.phase,
        timerElapsedSec: tState.elapsedSec,
        timerDelaySec: delaySec,
        isShorted: false,
        isOpenBlocker: !closed,
        statusNote: `${c.timerMode === 'off_delay' ? 'Off-Delay' : 'On-Delay'} · ${phaseLabel} · Kontak ${
          closed ? 'TERTUTUP' : 'TERBUKA'
        }`,
      };
    } else if (
      c.type === 'switch' ||
      c.type === 'mcb' ||
      c.type === 'pb_start' ||
      c.type === 'pb_stop' ||
      c.type === 'contactor_contact' ||
      c.type === 'sonoff_switch'
    ) {
      const closed = isSwitchElementClosed(c, coilStates, timerStates, timerCoilEnergizedMap);
      if (!closed) {
        evals[c.id] = {
          componentId: c.id,
          label: c.label,
          type: c.type,
          currentA: 0,
          voltageDropV: 0,
          powerW: 0,
          isEnergized: false,
          isLedLit: false,
          isContactClosed: false,
          isShorted: false,
          isOpenBlocker: true,
          statusNote:
            c.type === 'mcb'
              ? 'MCB OFF (terputus)'
              : c.type === 'pb_stop'
                ? 'STOP ditekan (terputus)'
                : c.type === 'pb_start'
                  ? 'START lepas (terbuka)'
                  : c.type === 'sonoff_switch'
                    ? 'Sonoff OFF (terputus)'
                    : c.type === 'contactor_contact'
                      ? `Kontak ${c.contactorTag ?? 'K1'} TERBUKA`
                      : 'Saklar OFF (terputus)',
        };
      } else {
        const v1 = getNetVoltage(wireUf.find(terminalKey(c.id, 't1')));
        const v2 = getNetVoltage(wireUf.find(terminalKey(c.id, 't2')));
        if (v1 === null || v2 === null) {
          hasUnconnectedComponents = true;
          evals[c.id] = {
            componentId: c.id,
            label: c.label,
            type: c.type,
            currentA: 0,
            voltageDropV: 0,
            powerW: 0,
            isEnergized: false,
            isLedLit: false,
            isContactClosed: true,
            isShorted: false,
            isOpenBlocker: false,
            statusNote: 'Tertutup (belum masuk loop aktif)',
          };
        } else {
          const current = Math.abs(v1 - v2) / SWITCH_CONTACT_OHM;
          const energized = current > 1e-5;
          evals[c.id] = {
            componentId: c.id,
            label: c.label,
            type: c.type,
            currentA: current,
            voltageDropV: 0,
            powerW: 0,
            isEnergized: energized,
            isLedLit: false,
            isContactClosed: true,
            isShorted: false,
            isOpenBlocker: false,
            statusNote: energized
              ? `Tertutup · Mengalir ${formatCircuitCurrent(current)}`
              : 'Tertutup · Arus cabang 0 mA',
          };
        }
      }
    } else {
      // resistor, led_load, ac_load
      const imp = getImpedanceComponentTerminals(c)!;
      const vA = getNetVoltage(wireUf.find(terminalKey(c.id, imp.tA)));
      const vB = getNetVoltage(wireUf.find(terminalKey(c.id, imp.tB)));
      if (vA === null || vB === null) {
        hasUnconnectedComponents = true;
        evals[c.id] = {
          componentId: c.id,
          label: c.label,
          type: c.type,
          currentA: 0,
          voltageDropV: 0,
          powerW: 0,
          isEnergized: false,
          isLedLit: false,
          isShorted: false,
          isOpenBlocker: false,
          statusNote:
            c.type === 'resistor'
              ? 'Tidak terhubung ke loop aktif'
              : 'Mati / tidak mendapat suplai',
        };
      } else {
        const vDrop = Math.abs(vA - vB);
        const current = vDrop / imp.resistance;
        const power = vDrop * current;
        const isLit =
          c.type === 'led_load' || c.type === 'ac_load' ? current >= 0.001 : current > 1e-5;
        if (c.type === 'led_load' && isLit && c.loadMode !== 'resistive' && current > 0.03) {
          hasHighLedCurrentWarning = true;
        }
        evals[c.id] = {
          componentId: c.id,
          label: c.label,
          type: c.type,
          currentA: current,
          voltageDropV: vDrop,
          powerW: power,
          isEnergized: isLit,
          isLedLit: (c.type === 'led_load' || c.type === 'ac_load') && isLit,
          isShorted: false,
          isOpenBlocker: false,
          statusNote:
            c.type === 'resistor'
              ? isLit
                ? `Aktif (${formatCircuitCurrent(current)} · ${vDrop.toFixed(1).replace('.', ',')} V)`
                : 'Tidak ada arus mengalir'
              : isLit
                ? `${c.type === 'ac_load' ? 'BEBAN AKTIF' : 'MENYALA'} (${formatCircuitCurrent(current)} · ${vDrop.toFixed(1).replace('.', ',')} V)`
                : 'Mati (tegangan/arus 0)',
        };
      }
    }
  }

  // Tentukan kabel aktif
  const activeWireIds: string[] = [];
  for (const w of validWires) {
    const net = wireUf.find(terminalKey(w.fromComponentId, w.fromTerminalId));
    const v = getNetVoltage(net);
    if (v !== null && totalLoopCurrentA > 1e-5) {
      const cFrom = evals[w.fromComponentId];
      const cTo = evals[w.toComponentId];
      if ((cFrom && cFrom.currentA > 1e-5) || (cTo && cTo.currentA > 1e-5)) {
        activeWireIds.push(w.id);
      }
    }
  }

  details.push(
    `Loop tertutup terbentuk dari ${source.label} (${sourceVoltage} V) menuju referensi Ground/Netral (0 V).`,
    `Arus utama sebesar ${formatCircuitCurrent(totalLoopCurrentA)} dengan hambatan ekuivalen ${
      equivalentResistanceOhm !== null ? formatCircuitOhms(equivalentResistanceOhm) : '—'
    }.`
  );

  // Peringatan bantuan spesifik DOL (self-holding)
  const hasStartPb = components.some((c) => c.type === 'pb_start');
  const coils = components.filter((c) => c.type === 'contactor_coil');
  if (hasStartPb && coils.length > 0) {
    const missingSelfHold = coils.some((coil) => {
      const tag = (coil.contactorTag ?? 'K1').trim() || 'K1';
      return !components.some(
        (c) =>
          c.type === 'contactor_contact' &&
          (c.contactorTag ?? 'K1').trim() === tag &&
          c.contactRole !== 'main_no' &&
          c.contactRole !== 'aux_nc'
      );
    });
    if (missingSelfHold) {
      details.push(
        'Tips DOL: Rangkaian memiliki Push Button START dan Koil Kontaktor, tetapi belum memiliki Kontak Bantu NO pengunci (self-holding). Kontaktor akan mati saat tombol START dilepas.'
      );
    }
  }

  if (hasHighLedCurrentWarning) {
    details.push(
      'Catatan proteksi: Arus melalui LED melebihi 30 mA. Tambahkan resistor seri pembatas arus pada rangkaian fisik nyata.'
    );
  }
  if (hasUnconnectedComponents) {
    details.push(
      'Sebagian komponen pada kanvas berada pada cabang terbuka atau belum terhubung ke suplai aktif (0 mA).'
    );
  }

  const nodeVoltages: CircuitNodeVoltageSummary[] = [
    {
      netId: gndNet,
      netLabel: 'Node GND / Netral (0 V)',
      voltageV: 0,
      terminalNames: netTerminalNames.get(gndNet) ?? ['GND'],
    },
    ...unknownNets.map((netId, idx) => ({
      netId,
      netLabel: `Node N${idx + 1}`,
      voltageV: getNetVoltage(netId) ?? 0,
      terminalNames: netTerminalNames.get(netId) ?? [],
    })),
  ];

  return {
    status: 'normal',
    headline: `Rangkaian aktif · Arus total ${formatCircuitCurrent(totalLoopCurrentA)}`,
    details,
    totalLoopCurrentA,
    equivalentResistanceOhm,
    sourceVoltageV: sourceVoltage,
    totalPowerW,
    activeWireIds,
    shortedWireIds: [],
    shortedComponentIds: [],
    componentResults: evals,
    nodeVoltages,
    measuredCoils,
    measuredTimerCoils,
  };
}

/**
 * Mesin Simulasi Iteratif Rangkaian DC, DOL, Timer & Sonoff:
 * Mempertahankan status koil (self-holding) dan kemajuan waktu timer antar-langkah uji.
 */
export function stepCircuitSimulation(
  diagram: CircuitDiagramModel,
  prevState: SimulationRuntimeState,
  dtSec: number = 0
): { result: CircuitTestResult; nextState: SimulationRuntimeState } {
  const { components, wires } = diagram;
  const compMap = new Map<string, CircuitComponent>();
  components.forEach((c) => compMap.set(c.id, c));

  const validWires = wires.filter(
    (w) =>
      compMap.has(w.fromComponentId) &&
      compMap.has(w.toComponentId) &&
      !(w.fromComponentId === w.toComponentId && w.fromTerminalId === w.toTerminalId)
  );
  const wireRoles = resolveWireRoles(validWires, compMap);
  const openSwitchIds = components
    .filter(
      (c) =>
        (c.type === 'switch' && c.isOn === false) ||
        (c.type === 'mcb' && c.isOn === false) ||
        (c.type === 'pb_stop' && c.isPressed === true) ||
        (c.type === 'sonoff_switch' && c.isOn !== true)
    )
    .map((c) => c.id);

  const sources = components.filter((c) => c.type === 'dc_source');
  const grounds = components.filter((c) => c.type === 'ground');

  if (sources.length === 0) {
    return {
      result: {
        status: 'open_circuit',
        statusLabel: 'Open Circuit (Belum Ada Sumber)',
        headline: 'Tambahkan Sumber DC / AC untuk memulai rangkaian',
        details: ['Belum ada komponen Sumber Daya (V) pada kanvas wiring diagram.'],
        totalLoopCurrentA: null,
        equivalentResistanceOhm: null,
        sourceVoltageV: null,
        totalPowerW: null,
        activeWireIds: [],
        shortedWireIds: [],
        wireRoles,
        shortedComponentIds: [],
        openSwitchIds,
        componentResults: buildEmptyEvaluations(
          components,
          'Menunggu Sumber',
          {},
          prevState.timerStates
        ),
        nodeVoltages: [],
      },
      nextState: {
        simTimeSec: prevState.simTimeSec,
        coilStates: {},
        timerStates: {},
      },
    };
  }

  if (sources.length > 1) {
    return {
      result: {
        status: 'invalid',
        statusLabel: 'Konfigurasi Tidak Didukung',
        headline: 'Prototipe mendukung 1 Sumber utama',
        details: ['Terdapat lebih dari 1 komponen Sumber pada kanvas. Sisakan 1 Sumber utama.'],
        totalLoopCurrentA: null,
        equivalentResistanceOhm: null,
        sourceVoltageV: null,
        totalPowerW: null,
        activeWireIds: [],
        shortedWireIds: [],
        wireRoles,
        shortedComponentIds: [],
        openSwitchIds,
        componentResults: buildEmptyEvaluations(
          components,
          'Lebih dari 1 Sumber',
          {},
          prevState.timerStates
        ),
        nodeVoltages: [],
      },
      nextState: prevState,
    };
  }

  const source = sources[0];
  const sourceVoltage = source.voltageV ?? 0;
  if (!Number.isFinite(sourceVoltage) || sourceVoltage <= 0) {
    return {
      result: {
        status: 'invalid',
        statusLabel: 'Tegangan Sumber Tidak Valid',
        headline: 'Nilai tegangan sumber harus lebih besar dari 0 V',
        details: ['Periksa parameter Sumber dan pastikan nilai tegangan positif.'],
        totalLoopCurrentA: null,
        equivalentResistanceOhm: null,
        sourceVoltageV: null,
        totalPowerW: null,
        activeWireIds: [],
        shortedWireIds: [],
        wireRoles,
        shortedComponentIds: [],
        openSwitchIds,
        componentResults: buildEmptyEvaluations(
          components,
          'Tegangan tidak valid',
          {},
          prevState.timerStates
        ),
        nodeVoltages: [],
      },
      nextState: prevState,
    };
  }

  for (const c of components) {
    if (c.type === 'resistor' || c.type === 'led_load' || c.type === 'ac_load') {
      const r = c.resistanceOhm ?? 0;
      if (!Number.isFinite(r) || r <= 0) {
        return {
          result: {
            status: 'invalid',
            statusLabel: 'Nilai Hambatan Tidak Valid',
            headline: `Nilai hambatan ${c.label} harus lebih besar dari 0 Ω`,
            details: [`Ubah nilai hambatan ${c.label} menjadi angka positif (> 0 Ω).`],
            totalLoopCurrentA: null,
            equivalentResistanceOhm: null,
            sourceVoltageV: sourceVoltage,
            totalPowerW: null,
            activeWireIds: [],
            shortedWireIds: [],
            wireRoles,
            shortedComponentIds: [],
            openSwitchIds,
            componentResults: buildEmptyEvaluations(
              components,
              'Hambatan tidak valid',
              {},
              prevState.timerStates
            ),
            nodeVoltages: [],
          },
          nextState: prevState,
        };
      }
    }
  }

  if (grounds.length === 0) {
    return {
      result: {
        status: 'open_circuit',
        statusLabel: 'Open Circuit (Belum Ada Ground/Netral)',
        headline: 'Tambahkan Ground / Netral (0 V) untuk menutup rangkaian',
        details: [
          'Belum ada simbol Ground / Netral pada kanvas. Hubungkan sisi balik rangkaian dan terminal (-/N) sumber ke GND.',
        ],
        totalLoopCurrentA: 0,
        equivalentResistanceOhm: null,
        sourceVoltageV: sourceVoltage,
        totalPowerW: 0,
        activeWireIds: [],
        shortedWireIds: [],
        wireRoles,
        shortedComponentIds: [],
        openSwitchIds,
        componentResults: buildEmptyEvaluations(
          components,
          'Belum ada Ground/Netral',
          {},
          prevState.timerStates
        ),
        nodeVoltages: [],
      },
      nextState: {
        simTimeSec: prevState.simTimeSec,
        coilStates: {},
        timerStates: {},
      },
    };
  }

  // Salin state kerja koil & timer dari langkah sebelumnya (memungkinkan self-holding DOL)
  let workingCoils: Record<string, boolean> = { ...prevState.coilStates };
  const workingTimers: Record<string, TimerRuntimeState> = {};
  for (const c of components) {
    if (c.type === 'timer_relay') {
      workingTimers[c.id] = prevState.timerStates[c.id]
        ? { ...prevState.timerStates[c.id] }
        : { phase: 'idle', elapsedSec: 0, coilWasEnergized: false };
    }
  }
  let workingTimerCoils: Record<string, boolean> = {};
  for (const [tid, ts] of Object.entries(workingTimers)) {
    workingTimerCoils[tid] = ts.coilWasEnergized;
  }

  // Helper: jalankan iterasi fixed-point koil kontaktor hingga stabil
  const runFixedPoint = (): { outcome: SinglePassOutcome; oscillated: boolean } => {
    const seen = new Set<string>();
    let outcome = evaluateSinglePass(
      diagram,
      validWires,
      compMap,
      source,
      grounds,
      workingCoils,
      workingTimers,
      workingTimerCoils
    );

    for (let iter = 0; iter < 10; iter++) {
      if (outcome.status === 'short_circuit' || outcome.status === 'invalid') {
        return { outcome, oscillated: false };
      }

      const nextCoils: Record<string, boolean> = outcome.measuredCoils;
      const nextTimerCoils: Record<string, boolean> = outcome.measuredTimerCoils;

      const coilsChanged =
        Object.keys({ ...workingCoils, ...nextCoils }).some(
          (k) => Boolean(workingCoils[k]) !== Boolean(nextCoils[k])
        ) ||
        Object.keys({ ...workingTimerCoils, ...nextTimerCoils }).some(
          (k) => Boolean(workingTimerCoils[k]) !== Boolean(nextTimerCoils[k])
        );

      if (!coilsChanged) {
        return { outcome, oscillated: false };
      }

      const sig = JSON.stringify({ nextCoils, nextTimerCoils });
      if (seen.has(sig)) {
        return { outcome, oscillated: true };
      }
      seen.add(sig);

      workingCoils = { ...nextCoils };
      workingTimerCoils = { ...nextTimerCoils };

      outcome = evaluateSinglePass(
        diagram,
        validWires,
        compMap,
        source,
        grounds,
        workingCoils,
        workingTimers,
        workingTimerCoils
      );
    }

    return { outcome, oscillated: false };
  };

  let { outcome, oscillated } = runFixedPoint();

  // Perbarui progres Timer berdasarkan apakah koil timer terenergisasi & penambahan waktu dtSec
  let timerPhaseChanged = false;
  for (const c of components) {
    if (c.type !== 'timer_relay') continue;
    const tState = workingTimers[c.id];
    const delaySec = Math.max(0.1, c.delaySec ?? 3);
    const mode = c.timerMode ?? 'on_delay';
    const coilOn = Boolean(workingTimerCoils[c.id]);

    if (mode === 'on_delay') {
      if (coilOn) {
        if (tState.phase === 'idle') {
          tState.phase = 'counting';
          tState.elapsedSec = 0;
        }
        if (tState.phase === 'counting' && dtSec > 0) {
          tState.elapsedSec = Math.min(delaySec, tState.elapsedSec + dtSec);
          if (tState.elapsedSec >= delaySec) {
            tState.phase = 'elapsed';
            timerPhaseChanged = true;
          }
        }
        tState.coilWasEnergized = true;
      } else {
        if (tState.phase !== 'idle' || tState.elapsedSec > 0) {
          tState.phase = 'idle';
          tState.elapsedSec = 0;
          timerPhaseChanged = true;
        }
        tState.coilWasEnergized = false;
      }
    } else {
      // Off-Delay
      if (coilOn) {
        if (tState.phase !== 'idle' || !tState.coilWasEnergized) {
          timerPhaseChanged = true;
        }
        tState.phase = 'idle';
        tState.elapsedSec = 0;
        tState.coilWasEnergized = true;
      } else if (tState.coilWasEnergized) {
        if (tState.phase === 'idle') {
          tState.phase = 'counting';
          tState.elapsedSec = 0;
          timerPhaseChanged = true;
        }
        if (tState.phase === 'counting' && dtSec > 0) {
          tState.elapsedSec = Math.min(delaySec, tState.elapsedSec + dtSec);
          if (tState.elapsedSec >= delaySec) {
            tState.phase = 'elapsed';
            tState.coilWasEnergized = false;
            timerPhaseChanged = true;
          }
        }
      } else {
        tState.phase = 'idle';
      }
    }
  }

  // Jika kontak timer berubah setelah waktu terpenuhi, hitung ulang jaringan sekali lagi
  if (timerPhaseChanged) {
    const secondRun = runFixedPoint();
    outcome = secondRun.outcome;
    oscillated = oscillated || secondRun.oscillated;
  }

  // Sinkronkan status timer terbaru ke componentResults
  for (const c of components) {
    if (c.type === 'timer_relay' && outcome.componentResults[c.id]) {
      const ts = workingTimers[c.id];
      const delaySec = c.delaySec ?? 3;
      const closed = isSwitchElementClosed(c, workingCoils, workingTimers, workingTimerCoils);
      const phaseText =
        ts.phase === 'elapsed'
          ? 'Waktu Tercapai (Elapsed)'
          : ts.phase === 'counting'
            ? `Menghitung ${ts.elapsedSec.toFixed(1).replace('.', ',')}/${delaySec} dtk`
            : workingTimerCoils[c.id]
              ? 'Aktif (Siap)'
              : 'Idle';
      outcome.componentResults[c.id].timerPhase = ts.phase;
      outcome.componentResults[c.id].timerElapsedSec = ts.elapsedSec;
      outcome.componentResults[c.id].timerDelaySec = delaySec;
      outcome.componentResults[c.id].isContactClosed = closed;
      outcome.componentResults[c.id].isLedLit =
        ts.phase === 'elapsed' || (c.timerMode === 'off_delay' && closed);
      outcome.componentResults[c.id].statusNote = `${
        c.timerMode === 'off_delay' ? 'Off-Delay' : 'On-Delay'
      } · ${phaseText} · Kontak ${closed ? 'TERTUTUP' : 'TERBUKA'}`;
    }
  }

  const finalDetails = [...outcome.details];
  if (oscillated) {
    finalDetails.push(
      'Peringatan: Terdeteksi siklus osilasi kontak NC terhadap koilnya sendiri; simulasi dihentikan pada kondisi stabil terakhir.'
    );
  }

  const statusLabel =
    outcome.status === 'normal'
      ? 'Normal (Rangkaian Aktif)'
      : outcome.status === 'short_circuit'
        ? 'Short Circuit (Hubung Singkat)'
        : outcome.status === 'open_circuit'
          ? 'Open Circuit / Kondisi Siaga'
          : 'Konfigurasi Tidak Valid';

  return {
    result: {
      status: outcome.status,
      statusLabel,
      headline: outcome.headline,
      details: finalDetails,
      totalLoopCurrentA: outcome.totalLoopCurrentA,
      equivalentResistanceOhm: outcome.equivalentResistanceOhm,
      sourceVoltageV: outcome.sourceVoltageV,
      totalPowerW: outcome.totalPowerW,
      activeWireIds: outcome.activeWireIds,
      shortedWireIds: outcome.shortedWireIds,
      wireRoles,
      shortedComponentIds: outcome.shortedComponentIds,
      openSwitchIds,
      componentResults: outcome.componentResults,
      nodeVoltages: outcome.nodeVoltages,
    },
    nextState: {
      simTimeSec: prevState.simTimeSec + Math.max(0, dtSec),
      coilStates: workingCoils,
      timerStates: workingTimers,
    },
  };
}

/**
 * Wrapper kompatibilitas untuk pengujian statis/deterministik satu langkah tanpa state sebelumnya.
 */
export function evaluateDcCircuit(diagram: CircuitDiagramModel): CircuitTestResult {
  return stepCircuitSimulation(diagram, createInitialSimulationState(), 0).result;
}

export interface CircuitTemplatePreset {
  id: string;
  name: string;
  description: string;
  diagram: CircuitDiagramModel;
}

export const CIRCUIT_TEMPLATES: CircuitTemplatePreset[] = [
  {
    id: 'basic_led',
    name: 'LED + Resistor (Dasar DC)',
    description: 'Sumber 5 V, Saklar ON, Resistor 220 Ω, LED/Beban 100 Ω ke GND',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [
        {
          id: 'v1',
          type: 'dc_source',
          label: 'V1',
          gridX: 1,
          gridY: 1,
          orientation: 0,
          voltageV: 5,
          supplyKind: 'dc',
        },
        { id: 'sw1', type: 'switch', label: 'SW1', gridX: 3, gridY: 1, orientation: 0, isOn: true },
        {
          id: 'r1',
          type: 'resistor',
          label: 'R1',
          gridX: 5,
          gridY: 1,
          orientation: 0,
          resistanceOhm: 220,
        },
        {
          id: 'l1',
          type: 'led_load',
          label: 'L1',
          gridX: 5,
          gridY: 3,
          orientation: 180,
          resistanceOhm: 100,
          loadMode: 'led',
        },
        { id: 'gnd1', type: 'ground', label: 'GND', gridX: 1, gridY: 4, orientation: 0 },
      ],
      wires: [
        {
          id: 'w1',
          fromComponentId: 'v1',
          fromTerminalId: 'pos',
          toComponentId: 'sw1',
          toTerminalId: 't1',
        },
        {
          id: 'w2',
          fromComponentId: 'sw1',
          fromTerminalId: 't2',
          toComponentId: 'r1',
          toTerminalId: 't1',
        },
        {
          id: 'w3',
          fromComponentId: 'r1',
          fromTerminalId: 't2',
          toComponentId: 'l1',
          toTerminalId: 'anode',
        },
        {
          id: 'w4',
          fromComponentId: 'l1',
          fromTerminalId: 'cathode',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
        {
          id: 'w5',
          fromComponentId: 'v1',
          fromTerminalId: 'neg',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
      ],
    },
  },
  {
    id: 'open_switch',
    name: 'Uji Open Circuit (Saklar OFF)',
    description: 'Jalur terputus pada saklar SW1 dalam kondisi OFF',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [
        {
          id: 'v1',
          type: 'dc_source',
          label: 'V1',
          gridX: 1,
          gridY: 1,
          orientation: 0,
          voltageV: 12,
          supplyKind: 'dc',
        },
        { id: 'sw1', type: 'switch', label: 'SW1', gridX: 3, gridY: 1, orientation: 0, isOn: false },
        {
          id: 'r1',
          type: 'resistor',
          label: 'R1',
          gridX: 5,
          gridY: 1,
          orientation: 0,
          resistanceOhm: 1000,
        },
        {
          id: 'l1',
          type: 'led_load',
          label: 'L1',
          gridX: 5,
          gridY: 3,
          orientation: 180,
          resistanceOhm: 200,
          loadMode: 'led',
        },
        { id: 'gnd1', type: 'ground', label: 'GND', gridX: 1, gridY: 4, orientation: 0 },
      ],
      wires: [
        {
          id: 'w1',
          fromComponentId: 'v1',
          fromTerminalId: 'pos',
          toComponentId: 'sw1',
          toTerminalId: 't1',
        },
        {
          id: 'w2',
          fromComponentId: 'sw1',
          fromTerminalId: 't2',
          toComponentId: 'r1',
          toTerminalId: 't1',
        },
        {
          id: 'w3',
          fromComponentId: 'r1',
          fromTerminalId: 't2',
          toComponentId: 'l1',
          toTerminalId: 'anode',
        },
        {
          id: 'w4',
          fromComponentId: 'l1',
          fromTerminalId: 'cathode',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
        {
          id: 'w5',
          fromComponentId: 'v1',
          fromTerminalId: 'neg',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
      ],
    },
  },
  {
    id: 'short_circuit',
    name: 'Uji Short Circuit',
    description: 'Jalur (+) langsung menuju Ground tanpa resistor atau beban',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [
        {
          id: 'v1',
          type: 'dc_source',
          label: 'V1',
          gridX: 1,
          gridY: 1,
          orientation: 0,
          voltageV: 12,
          supplyKind: 'dc',
        },
        { id: 'sw1', type: 'switch', label: 'SW1', gridX: 4, gridY: 1, orientation: 0, isOn: true },
        { id: 'gnd1', type: 'ground', label: 'GND', gridX: 3, gridY: 4, orientation: 0 },
      ],
      wires: [
        {
          id: 'w1',
          fromComponentId: 'v1',
          fromTerminalId: 'pos',
          toComponentId: 'sw1',
          toTerminalId: 't1',
        },
        {
          id: 'w2',
          fromComponentId: 'sw1',
          fromTerminalId: 't2',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
        {
          id: 'w3',
          fromComponentId: 'v1',
          fromTerminalId: 'neg',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
      ],
    },
  },
  {
    id: 'parallel_branches',
    name: 'Rangkaian Paralel 2 Cabang',
    description: 'Pembagian arus 12 V pada dua cabang beban paralel',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [
        {
          id: 'v1',
          type: 'dc_source',
          label: 'V1',
          gridX: 1,
          gridY: 1,
          orientation: 0,
          voltageV: 12,
          supplyKind: 'dc',
        },
        {
          id: 'r1',
          type: 'resistor',
          label: 'R1',
          gridX: 4,
          gridY: 1,
          orientation: 0,
          resistanceOhm: 600,
        },
        {
          id: 'l1',
          type: 'led_load',
          label: 'L1',
          gridX: 4,
          gridY: 3,
          orientation: 0,
          resistanceOhm: 400,
          loadMode: 'led',
        },
        { id: 'gnd1', type: 'ground', label: 'GND', gridX: 6, gridY: 4, orientation: 0 },
      ],
      wires: [
        {
          id: 'w1',
          fromComponentId: 'v1',
          fromTerminalId: 'pos',
          toComponentId: 'r1',
          toTerminalId: 't1',
        },
        {
          id: 'w2',
          fromComponentId: 'v1',
          fromTerminalId: 'pos',
          toComponentId: 'l1',
          toTerminalId: 'anode',
        },
        {
          id: 'w3',
          fromComponentId: 'r1',
          fromTerminalId: 't2',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
        {
          id: 'w4',
          fromComponentId: 'l1',
          fromTerminalId: 'cathode',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
        {
          id: 'w5',
          fromComponentId: 'v1',
          fromTerminalId: 'neg',
          toComponentId: 'gnd1',
          toTerminalId: 'gnd',
        },
      ],
    },
  },
  {
    id: 'dol_starter',
    name: 'Starter Motor DOL (Self-Holding)',
    description: 'MCB, PB STOP (NC), PB START (NO) // Kontak Bantu K1 (NO), Koil K1, Kontak Utama & Motor',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [
        {
          id: 'v1',
          type: 'dc_source',
          label: 'V1',
          gridX: 0,
          gridY: 0,
          orientation: 0,
          voltageV: 220,
          supplyKind: 'ac',
        },
        { id: 'mcb1', type: 'mcb', label: 'MCB1', gridX: 2, gridY: 0, orientation: 0, isOn: true },
        {
          id: 'stop1',
          type: 'pb_stop',
          label: 'STOP',
          gridX: 3,
          gridY: 1,
          orientation: 0,
          isPressed: false,
        },
        {
          id: 'start1',
          type: 'pb_start',
          label: 'START',
          gridX: 5,
          gridY: 0,
          orientation: 0,
          isPressed: false,
        },
        {
          id: 'k1_aux',
          type: 'contactor_contact',
          label: 'K1(13-14)',
          gridX: 5,
          gridY: 2,
          orientation: 0,
          contactorTag: 'K1',
          contactRole: 'aux_no',
        },
        {
          id: 'k1_coil',
          type: 'contactor_coil',
          label: 'K1',
          gridX: 7,
          gridY: 1,
          orientation: 90,
          contactorTag: 'K1',
        },
        {
          id: 'k1_main',
          type: 'contactor_contact',
          label: 'K1(Utama)',
          gridX: 3,
          gridY: 4,
          orientation: 0,
          contactorTag: 'K1',
          contactRole: 'main_no',
        },
        {
          id: 'm1',
          type: 'ac_load',
          label: 'M1',
          gridX: 5,
          gridY: 4,
          orientation: 0,
          resistanceOhm: 110,
          loadKind: 'motor',
        },
        { id: 'gnd1', type: 'ground', label: 'N / GND', gridX: 0, gridY: 4, orientation: 0 },
      ],
      wires: [
        { id: 'dw1', fromComponentId: 'v1', fromTerminalId: 'pos', toComponentId: 'mcb1', toTerminalId: 't1', role: 'power' },
        { id: 'dw2', fromComponentId: 'mcb1', fromTerminalId: 't2', toComponentId: 'stop1', toTerminalId: 't1', role: 'control' },
        { id: 'dw3', fromComponentId: 'stop1', fromTerminalId: 't2', toComponentId: 'start1', toTerminalId: 't1', role: 'control' },
        { id: 'dw4', fromComponentId: 'stop1', fromTerminalId: 't2', toComponentId: 'k1_aux', toTerminalId: 't1', role: 'control' },
        { id: 'dw5', fromComponentId: 'start1', fromTerminalId: 't2', toComponentId: 'k1_coil', toTerminalId: 'a1', role: 'control' },
        { id: 'dw6', fromComponentId: 'k1_aux', fromTerminalId: 't2', toComponentId: 'k1_coil', toTerminalId: 'a1', role: 'control' },
        { id: 'dw7', fromComponentId: 'k1_coil', fromTerminalId: 'a2', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
        { id: 'dw8', fromComponentId: 'mcb1', fromTerminalId: 't2', toComponentId: 'k1_main', toTerminalId: 't1', role: 'power' },
        { id: 'dw9', fromComponentId: 'k1_main', fromTerminalId: 't2', toComponentId: 'm1', toTerminalId: 't1', role: 'power' },
        { id: 'dw10', fromComponentId: 'm1', fromTerminalId: 't2', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
        { id: 'dw11', fromComponentId: 'v1', fromTerminalId: 'neg', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
      ],
    },
  },
  {
    id: 'timer_on_delay',
    name: 'Timer On-Delay + Beban',
    description: 'MCB menyuplai Timer (3 dtk) lalu mengaktifkan Lampu/Motor saat waktu tercapai',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [
        {
          id: 'v1',
          type: 'dc_source',
          label: 'V1',
          gridX: 0,
          gridY: 1,
          orientation: 0,
          voltageV: 220,
          supplyKind: 'ac',
        },
        { id: 'mcb1', type: 'mcb', label: 'MCB1', gridX: 2, gridY: 1, orientation: 0, isOn: true },
        {
          id: 'tm1',
          type: 'timer_relay',
          label: 'T1',
          gridX: 4,
          gridY: 2,
          orientation: 0,
          timerMode: 'on_delay',
          timerContactMode: 'no',
          delaySec: 3,
        },
        {
          id: 'm1',
          type: 'ac_load',
          label: 'Lampu1',
          gridX: 6,
          gridY: 2,
          orientation: 0,
          resistanceOhm: 220,
          loadKind: 'lamp',
        },
        { id: 'gnd1', type: 'ground', label: 'N / GND', gridX: 1, gridY: 4, orientation: 0 },
      ],
      wires: [
        { id: 'tw1', fromComponentId: 'v1', fromTerminalId: 'pos', toComponentId: 'mcb1', toTerminalId: 't1', role: 'power' },
        { id: 'tw2', fromComponentId: 'mcb1', fromTerminalId: 't2', toComponentId: 'tm1', toTerminalId: 'a1', role: 'control' },
        { id: 'tw3', fromComponentId: 'mcb1', fromTerminalId: 't2', toComponentId: 'tm1', toTerminalId: 'com', role: 'power' },
        { id: 'tw4', fromComponentId: 'tm1', fromTerminalId: 'out', toComponentId: 'm1', toTerminalId: 't1', role: 'power' },
        { id: 'tw5', fromComponentId: 'tm1', fromTerminalId: 'a2', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
        { id: 'tw6', fromComponentId: 'm1', fromTerminalId: 't2', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
        { id: 'tw7', fromComponentId: 'v1', fromTerminalId: 'neg', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
      ],
    },
  },
  {
    id: 'sonoff_control',
    name: 'Kontrol Beban via Sonoff Relay',
    description: 'Modul Sonoff mengendalikan koil kontaktor / beban AC secara langsung',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [
        {
          id: 'v1',
          type: 'dc_source',
          label: 'V1',
          gridX: 0,
          gridY: 1,
          orientation: 0,
          voltageV: 220,
          supplyKind: 'ac',
        },
        { id: 'mcb1', type: 'mcb', label: 'MCB1', gridX: 2, gridY: 1, orientation: 0, isOn: true },
        {
          id: 'son1',
          type: 'sonoff_switch',
          label: 'SON1',
          gridX: 4,
          gridY: 1,
          orientation: 0,
          isOn: false,
        },
        {
          id: 'm1',
          type: 'ac_load',
          label: 'Beban1',
          gridX: 6,
          gridY: 1,
          orientation: 0,
          resistanceOhm: 150,
          loadKind: 'lamp',
        },
        { id: 'gnd1', type: 'ground', label: 'N / GND', gridX: 1, gridY: 4, orientation: 0 },
      ],
      wires: [
        { id: 'sw1', fromComponentId: 'v1', fromTerminalId: 'pos', toComponentId: 'mcb1', toTerminalId: 't1', role: 'power' },
        { id: 'sw2', fromComponentId: 'mcb1', fromTerminalId: 't2', toComponentId: 'son1', toTerminalId: 't1', role: 'control' },
        { id: 'sw3', fromComponentId: 'son1', fromTerminalId: 't2', toComponentId: 'm1', toTerminalId: 't1', role: 'power' },
        { id: 'sw4', fromComponentId: 'm1', fromTerminalId: 't2', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
        { id: 'sw5', fromComponentId: 'v1', fromTerminalId: 'neg', toComponentId: 'gnd1', toTerminalId: 'gnd', role: 'neutral' },
      ],
    },
  },
  {
    id: 'empty',
    name: 'Kanvas Kosong',
    description: 'Mulai menyusun rangkaian dari awal',
    diagram: {
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      components: [],
      wires: [],
    },
  },
];
