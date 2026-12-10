import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Cable,
  Check,
  CheckCircle2,
  Clock,
  MousePointerClick,
  Move,
  Play,
  Plus,
  Power,
  RotateCcw,
  RotateCw,
  Timer as TimerIcon,
  Trash2,
  Wifi,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CELL_SIZE,
  CIRCUIT_TEMPLATES,
  CircuitComponent,
  CircuitComponentType,
  CircuitDiagramModel,
  CircuitOrientation,
  CircuitTestResult,
  CircuitWire,
  createDefaultComponent,
  createInitialSimulationState,
  formatCircuitCurrent,
  formatCircuitOhms,
  getTerminalCanvasPosition,
  getTerminalsForComponent,
  GRID_COLS,
  GRID_ROWS,
  SimulationRuntimeState,
  stepCircuitSimulation,
  WireRole,
} from '../core/dcCircuitSolver';
import { ModuleCategory } from '../core/storage';
import { IndustrialControlCanvasView } from './IndustrialControlCanvasView';

interface CircuitLabViewProps {
  onSaveHistory: (record: {
    category: ModuleCategory;
    moduleTitle: string;
    title: string;
    summary: string;
    payload: Record<string, unknown>;
  }) => void;
  initialPayload?: Record<string, unknown> | null;
}

type InteractionMode = 'select' | 'wire' | 'move';
type PaletteFilter = 'all' | 'basic' | 'dol';

const PALETTE_ITEMS: {
  type: CircuitComponentType;
  label: string;
  shortHint: string;
  group: 'basic' | 'dol';
}[] = [
  { type: 'dc_source', label: 'Sumber V', shortHint: 'DC / AC 220V', group: 'basic' },
  { type: 'ground', label: 'Ground / N', shortHint: '0V Ref / Netral', group: 'basic' },
  { type: 'resistor', label: 'Resistor', shortHint: '220 Ω', group: 'basic' },
  { type: 'switch', label: 'Saklar', shortHint: 'ON / OFF', group: 'basic' },
  { type: 'led_load', label: 'LED / Beban', shortHint: '100 Ω', group: 'basic' },
  { type: 'mcb', label: 'MCB', shortHint: 'Pemutus ON/OFF', group: 'dol' },
  { type: 'pb_start', label: 'PB START', shortHint: 'Tombol NO (3-4)', group: 'dol' },
  { type: 'pb_stop', label: 'PB STOP', shortHint: 'Tombol NC (1-2)', group: 'dol' },
  { type: 'contactor_coil', label: 'Koil Kontaktor', shortHint: 'A1–A2 (K1)', group: 'dol' },
  { type: 'contactor_contact', label: 'Kontak K1', shortHint: 'Bantu / Utama', group: 'dol' },
  { type: 'timer_relay', label: 'Timer', shortHint: 'TON / TOF', group: 'dol' },
  { type: 'sonoff_switch', label: 'Sonoff Relay', shortHint: 'Smart Switch', group: 'dol' },
  { type: 'ac_load', label: 'Motor / Beban', shortHint: 'Beban AC/Daya', group: 'dol' },
];

function cloneDiagram(d: CircuitDiagramModel): CircuitDiagramModel {
  return {
    gridCols: d.gridCols,
    gridRows: d.gridRows,
    components: d.components.map((c) => ({ ...c })),
    wires: d.wires.map((w) => ({ ...w })),
  };
}

function buildOrthogonalPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (Math.abs(dx) < 2 || Math.abs(dy) < 2) {
    return `${x1},${y1} ${x2},${y2}`;
  }
  const midX = Math.round((x1 + x2) / 2);
  return `${x1},${y1} ${midX},${y1} ${midX},${y2} ${x2},${y2}`;
}

export const CircuitLabView: React.FC<CircuitLabViewProps> = ({
  onSaveHistory,
  initialPayload,
}) => {
  const [diagram, setDiagram] = useState<CircuitDiagramModel>(() =>
    cloneDiagram(CIRCUIT_TEMPLATES[0].diagram)
  );
  const [simState, setSimState] = useState<SimulationRuntimeState>(() =>
    createInitialSimulationState()
  );
  const [testResult, setTestResult] = useState<CircuitTestResult | null>(() => {
    const init = stepCircuitSimulation(CIRCUIT_TEMPLATES[0].diagram, createInitialSimulationState(), 0);
    return init.result;
  });
  const [isTestStale, setIsTestStale] = useState<boolean>(false);

  const [workspaceMode, setWorkspaceMode] = useState<'industrial' | 'dc'>(() =>
    initialPayload?.schema === 'industrial_v1' || !initialPayload ? 'industrial' : 'dc'
  );
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('select');
  const [paletteFilter, setPaletteFilter] = useState<PaletteFilter>('all');
  const [pendingPaletteType, setPendingPaletteType] = useState<CircuitComponentType | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>('v1');
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [wireStart, setWireStart] = useState<{ componentId: string; terminalId: string } | null>(
    null
  );

  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [actionHint, setActionHint] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragInfoRef = useRef<{
    componentId: string;
    startClientX: number;
    startClientY: number;
    hasDragged: boolean;
  } | null>(null);

  useEffect(() => {
    if (initialPayload && initialPayload.schema === 'industrial_v1') {
      setWorkspaceMode('industrial');
      return;
    }
    if (
      initialPayload &&
      Array.isArray(initialPayload.components) &&
      Array.isArray(initialPayload.wires)
    ) {
      setWorkspaceMode('dc');
      const loaded: CircuitDiagramModel = {
        gridCols: Number(initialPayload.gridCols) || GRID_COLS,
        gridRows: Number(initialPayload.gridRows) || GRID_ROWS,
        components: (initialPayload.components as CircuitComponent[]).map((c) => ({ ...c })),
        wires: (initialPayload.wires as CircuitWire[]).map((w) => ({ ...w })),
      };
      const freshState = createInitialSimulationState();
      const stepped = stepCircuitSimulation(loaded, freshState, 0);
      setDiagram(loaded);
      setSimState(stepped.nextState);
      setTestResult(stepped.result);
      setSelectedComponentId(loaded.components[0]?.id ?? null);
      setSelectedWireId(null);
      setWireStart(null);
      setPendingPaletteType(null);
      setIsTestStale(false);
    }
  }, [initialPayload]);

  const markDiagramModified = () => {
    if (testResult !== null) {
      setIsTestStale(true);
    }
  };

  const selectedComponent = useMemo(
    () => diagram.components.find((c) => c.id === selectedComponentId) ?? null,
    [diagram.components, selectedComponentId]
  );

  const selectedWire = useMemo(
    () => diagram.wires.find((w) => w.id === selectedWireId) ?? null,
    [diagram.wires, selectedWireId]
  );

  const filteredPalette = useMemo(() => {
    if (paletteFilter === 'all') return PALETTE_ITEMS;
    return PALETTE_ITEMS.filter((item) => item.group === paletteFilter);
  }, [paletteFilter]);

  const runLiveStep = (nextDiagram: CircuitDiagramModel, nextSimState: SimulationRuntimeState, dtSec = 0) => {
    const stepped = stepCircuitSimulation(nextDiagram, nextSimState, dtSec);
    setSimState(stepped.nextState);
    setTestResult(stepped.result);
    setIsTestStale(false);
    return stepped;
  };

  const handleRunTest = () => {
    runLiveStep(diagram, simState, 0);
    setActionHint(null);
  };

  const handleResetSimulation = () => {
    // Kembalikan semua push button ke posisi lepas, koil mati, timer ke idle
    const resetDiagram: CircuitDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.type === 'pb_start' || c.type === 'pb_stop' ? { ...c, isPressed: false } : c
      ),
    };
    const freshState = createInitialSimulationState();
    setDiagram(resetDiagram);
    runLiveStep(resetDiagram, freshState, 0);
    setActionHint('Simulasi direset ke kondisi awal (koil mati, timer idle, tombol dilepas).');
  };

  const handleResetTest = () => {
    setSimState(createInitialSimulationState());
    setTestResult(null);
    setIsTestStale(false);
    setActionHint('Hasil uji dibersihkan. Ketuk "Uji Rangkaian" untuk menjalankan evaluasi.');
  };

  const handleLoadTemplate = (templateId: string) => {
    const tpl = CIRCUIT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const cloned = cloneDiagram(tpl.diagram);
    const freshState = createInitialSimulationState();
    setDiagram(cloned);
    setSelectedComponentId(cloned.components[0]?.id ?? null);
    setSelectedWireId(null);
    setWireStart(null);
    setPendingPaletteType(null);
    setInteractionMode('select');
    if (cloned.components.length > 0) {
      const stepped = stepCircuitSimulation(cloned, freshState, 0);
      setSimState(stepped.nextState);
      setTestResult(stepped.result);
    } else {
      setSimState(freshState);
      setTestResult(null);
    }
    setIsTestStale(false);
    setActionHint(null);
  };

  const handleSave = () => {
    const evaluated =
      testResult ?? stepCircuitSimulation(diagram, simState, 0).result;
    onSaveHistory({
      category: 'circuit_dc',
      moduleTitle: 'Kanvas & Simulasi Rangkaian',
      title: `${evaluated.statusLabel} (${diagram.components.length} komponen, ${diagram.wires.length} kabel)`,
      summary:
        evaluated.totalLoopCurrentA !== null
          ? `V=${evaluated.sourceVoltageV ?? 0} V · I=${formatCircuitCurrent(evaluated.totalLoopCurrentA)} · Req=${
              evaluated.equivalentResistanceOhm !== null
                ? formatCircuitOhms(evaluated.equivalentResistanceOhm)
                : '—'
            }`
          : evaluated.headline,
      payload: {
        gridCols: diagram.gridCols,
        gridRows: diagram.gridRows,
        components: diagram.components,
        wires: diagram.wires,
      },
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  // Aksi Kontrol Uji Langsung untuk Mobile (MCB, START Pulse/Hold, STOP, Sonoff, Timer)
  const handleToggleBinaryControl = (compId: string) => {
    const nextDiagram: CircuitDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) => {
        if (c.id !== compId) return c;
        if (c.type === 'mcb' || c.type === 'switch' || c.type === 'sonoff_switch') {
          const currentOn = c.type === 'sonoff_switch' ? Boolean(c.isOn) : c.isOn !== false;
          return { ...c, isOn: !currentOn };
        }
        return c;
      }),
    };
    setDiagram(nextDiagram);
    runLiveStep(nextDiagram, simState, 0);
  };

  const handleToggleButtonHold = (compId: string) => {
    const nextDiagram: CircuitDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === compId ? { ...c, isPressed: !Boolean(c.isPressed) } : c
      ),
    };
    setDiagram(nextDiagram);
    runLiveStep(nextDiagram, simState, 0);
  };

  const handlePulsePushButton = (compId: string) => {
    // 1. Tekan sesaat
    const pressedDiagram: CircuitDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === compId ? { ...c, isPressed: true } : c
      ),
    };
    const midStep = stepCircuitSimulation(pressedDiagram, simState, 0);

    // 2. Lepas kembali (uji apakah self-holding kontaktor bertahan atau STOP memutus)
    const releasedDiagram: CircuitDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === compId ? { ...c, isPressed: false } : c
      ),
    };
    setDiagram(releasedDiagram);
    runLiveStep(releasedDiagram, midStep.nextState, 0);
  };

  const handleAdvanceTime = (dtSec: number) => {
    runLiveStep(diagram, simState, dtSec);
  };

  const handleTriggerAllTimers = () => {
    const maxDelay = Math.max(
      1,
      ...diagram.components
        .filter((c) => c.type === 'timer_relay')
        .map((c) => c.delaySec ?? 3)
    );
    runLiveStep(diagram, simState, maxDelay);
  };

  const isCellOccupied = (gx: number, gy: number, ignoreId?: string) =>
    diagram.components.some((c) => c.gridX === gx && c.gridY === gy && c.id !== ignoreId);

  const handleGridCellTap = (gx: number, gy: number) => {
    if (pendingPaletteType) {
      if (isCellOccupied(gx, gy)) {
        setActionHint('Sel kisi tersebut sudah terisi komponen. Pilih sel lain yang kosong.');
        return;
      }
      const created = createDefaultComponent(pendingPaletteType, gx, gy, diagram.components);
      setDiagram((prev) => ({
        ...prev,
        components: [...prev.components, created],
      }));
      setSelectedComponentId(created.id);
      setSelectedWireId(null);
      setPendingPaletteType(null);
      setInteractionMode('select');
      setActionHint(null);
      markDiagramModified();
      return;
    }

    if (interactionMode === 'move' && selectedComponentId) {
      if (isCellOccupied(gx, gy, selectedComponentId)) {
        setActionHint('Sel tujuan sudah ditempati komponen lain.');
        return;
      }
      setDiagram((prev) => ({
        ...prev,
        components: prev.components.map((c) =>
          c.id === selectedComponentId ? { ...c, gridX: gx, gridY: gy } : c
        ),
      }));
      setInteractionMode('select');
      setActionHint(null);
      markDiagramModified();
      return;
    }

    if (wireStart) {
      setWireStart(null);
      setActionHint(null);
      return;
    }

    setSelectedComponentId(null);
    setSelectedWireId(null);
  };

  const handleTerminalTap = (e: React.SyntheticEvent, componentId: string, terminalId: string) => {
    e.stopPropagation();
    if (!wireStart) {
      setWireStart({ componentId, terminalId });
      setInteractionMode('wire');
      setPendingPaletteType(null);
      setSelectedWireId(null);
      const comp = diagram.components.find((c) => c.id === componentId);
      setActionHint(
        `Terminal awal dipilih (${comp?.label ?? ''} · ${terminalId}). Ketuk terminal tujuan untuk menyambung kabel.`
      );
      return;
    }

    if (wireStart.componentId === componentId && wireStart.terminalId === terminalId) {
      setWireStart(null);
      setActionHint(null);
      return;
    }

    if (wireStart.componentId === componentId) {
      setActionHint('Pilih terminal pada komponen lain untuk menyambungkan kabel.');
      return;
    }

    const duplicate = diagram.wires.some(
      (w) =>
        (w.fromComponentId === wireStart.componentId &&
          w.fromTerminalId === wireStart.terminalId &&
          w.toComponentId === componentId &&
          w.toTerminalId === terminalId) ||
        (w.toComponentId === wireStart.componentId &&
          w.toTerminalId === wireStart.terminalId &&
          w.fromComponentId === componentId &&
          w.fromTerminalId === terminalId)
    );

    if (duplicate) {
      setWireStart(null);
      setActionHint('Kedua terminal tersebut sudah tersambung oleh kabel.');
      return;
    }

    const newWire: CircuitWire = {
      id: `wire_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fromComponentId: wireStart.componentId,
      fromTerminalId: wireStart.terminalId,
      toComponentId: componentId,
      toTerminalId: terminalId,
      role: 'auto',
    };

    setDiagram((prev) => ({
      ...prev,
      wires: [...prev.wires, newWire],
    }));
    setWireStart(null);
    setSelectedWireId(newWire.id);
    setSelectedComponentId(null);
    setActionHint(null);
    markDiagramModified();
  };

  const handleUpdateComponent = (id: string, patch: Partial<CircuitComponent>) => {
    setDiagram((prev) => ({
      ...prev,
      components: prev.components.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
    markDiagramModified();
  };

  const handleUpdateWireRole = (wireId: string, role: WireRole) => {
    setDiagram((prev) => ({
      ...prev,
      wires: prev.wires.map((w) => (w.id === wireId ? { ...w, role } : w)),
    }));
    if (testResult) {
      const updated = {
        ...diagram,
        wires: diagram.wires.map((w) => (w.id === wireId ? { ...w, role } : w)),
      };
      runLiveStep(updated, simState, 0);
    }
  };

  const handleRotateComponent = (id: string) => {
    const comp = diagram.components.find((c) => c.id === id);
    if (!comp) return;
    const nextOrientation = ((comp.orientation + 90) % 360) as CircuitOrientation;
    handleUpdateComponent(id, { orientation: nextOrientation });
  };

  const handleDeleteComponent = (id: string) => {
    setDiagram((prev) => ({
      ...prev,
      components: prev.components.filter((c) => c.id !== id),
      wires: prev.wires.filter((w) => w.fromComponentId !== id && w.toComponentId !== id),
    }));
    if (selectedComponentId === id) setSelectedComponentId(null);
    if (wireStart?.componentId === id) setWireStart(null);
    markDiagramModified();
  };

  const handleDeleteWire = (wireId: string) => {
    setDiagram((prev) => ({
      ...prev,
      wires: prev.wires.filter((w) => w.id !== wireId),
    }));
    if (selectedWireId === wireId) setSelectedWireId(null);
    markDiagramModified();
  };

  const handleComponentPointerDown = (e: React.PointerEvent, comp: CircuitComponent) => {
    if (pendingPaletteType || interactionMode === 'wire') return;
    e.stopPropagation();
    dragInfoRef.current = {
      componentId: comp.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasDragged: false,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    const info = dragInfoRef.current;
    if (!info || !svgRef.current) return;
    const dist = Math.hypot(e.clientX - info.startClientX, e.clientY - info.startClientY);
    if (dist > 12) info.hasDragged = true;
    if (!info.hasDragged) return;

    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * (diagram.gridCols * CELL_SIZE);
    const relY = ((e.clientY - rect.top) / rect.height) * (diagram.gridRows * CELL_SIZE);
    const gx = Math.max(0, Math.min(diagram.gridCols - 1, Math.floor(relX / CELL_SIZE)));
    const gy = Math.max(0, Math.min(diagram.gridRows - 1, Math.floor(relY / CELL_SIZE)));

    if (!isCellOccupied(gx, gy, info.componentId)) {
      setDiagram((prev) => {
        const target = prev.components.find((c) => c.id === info.componentId);
        if (!target || (target.gridX === gx && target.gridY === gy)) return prev;
        return {
          ...prev,
          components: prev.components.map((c) =>
            c.id === info.componentId ? { ...c, gridX: gx, gridY: gy } : c
          ),
        };
      });
      markDiagramModified();
    }
  };

  const handleCanvasPointerUp = () => {
    dragInfoRef.current = null;
  };

  const getComponentSummaryLabel = (c: CircuitComponent, ev?: CircuitTestResult['componentResults'][string]) => {
    if (c.type === 'dc_source') return `${c.voltageV ?? 0}V ${c.supplyKind === 'ac' ? 'AC' : 'DC'}`;
    if (c.type === 'ground') return '0 V';
    if (c.type === 'resistor') return formatCircuitOhms(c.resistanceOhm ?? 0);
    if (c.type === 'switch') return c.isOn !== false ? 'ON' : 'OFF';
    if (c.type === 'mcb') return c.isOn !== false ? 'MCB ON' : 'MCB OFF';
    if (c.type === 'pb_start') return c.isPressed ? 'DITEKAN' : 'NO';
    if (c.type === 'pb_stop') return c.isPressed ? 'DITEKAN' : 'NC';
    if (c.type === 'contactor_coil') return ev?.isEnergized ? `${c.contactorTag ?? 'K1'} ON` : 'A1-A2';
    if (c.type === 'contactor_contact') {
      const role = c.contactRole === 'main_no' ? 'Utama' : c.contactRole === 'aux_nc' ? 'NC' : 'NO';
      return `${c.contactorTag ?? 'K1'} ${role}`;
    }
    if (c.type === 'timer_relay') {
      if (ev?.timerPhase === 'counting') {
        return `${(ev.timerElapsedSec ?? 0).toFixed(0)}/${c.delaySec ?? 3}s`;
      }
      if (ev?.timerPhase === 'elapsed') return 'TERCAPAI';
      return `${c.delaySec ?? 3}s ${c.timerMode === 'off_delay' ? 'TOF' : 'TON'}`;
    }
    if (c.type === 'sonoff_switch') return c.isOn ? 'ON' : 'OFF';
    if (c.type === 'ac_load') return ev?.isLedLit ? 'AKTIF' : formatCircuitOhms(c.resistanceOhm ?? 120);
    return formatCircuitOhms(c.resistanceOhm ?? 100);
  };

  const statusTone = useMemo(() => {
    if (!testResult) return null;
    if (testResult.status === 'normal') {
      return {
        box: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200',
        title: 'text-emerald-700 dark:text-emerald-400',
        Icon: CheckCircle2,
      };
    }
    if (testResult.status === 'open_circuit') {
      return {
        box: 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/70 text-amber-900 dark:text-amber-200',
        title: 'text-amber-700 dark:text-amber-400',
        Icon: AlertTriangle,
      };
    }
    return {
      box: 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/70 text-rose-900 dark:text-rose-200',
      title: 'text-rose-700 dark:text-rose-400',
      Icon: XCircle,
    };
  }, [testResult]);

  // Daftar komponen yang memiliki kontrol interaktif langsung saat simulasi di HP
  const interactiveControls = useMemo(
    () =>
      diagram.components.filter(
        (c) =>
          c.type === 'mcb' ||
          c.type === 'pb_start' ||
          c.type === 'pb_stop' ||
          c.type === 'sonoff_switch' ||
          c.type === 'switch' ||
          c.type === 'timer_relay'
      ),
    [diagram.components]
  );

  const hasTimerComponent = diagram.components.some((c) => c.type === 'timer_relay');

  return (
    <div className="space-y-6">
      {/* Pemilih Mode Kanvas: Industri (Busbar R/S/T/N Daya-Kontrol) vs DC Dasar */}
      <div className="inline-flex p-1 rounded-xl bg-slate-200/75 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setWorkspaceMode('industrial')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            workspaceMode === 'industrial'
              ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Diagram Kontrol & Daya (R / S / T / N)
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceMode('dc')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            workspaceMode === 'dc'
              ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Kanvas Rangkaian DC & Dasar
        </button>
      </div>

      {workspaceMode === 'industrial' ? (
        <IndustrialControlCanvasView
          onSaveHistory={onSaveHistory}
          initialPayload={initialPayload}
        />
      ) : (
        <>
          {/* Header & Aksi Utama */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
            Modul 04 · Simulasi Rangkaian DC, Starter DOL, Timer & Smart Relay
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Kanvas Wiring & Uji Rangkaian
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunTest}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            <span>Uji Rangkaian</span>
          </button>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Simulasi</span>
          </button>
          <button
            type="button"
            onClick={handleResetTest}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium whitespace-nowrap"
          >
            Reset Uji
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={diagram.components.length === 0}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
            <span>{savedNotice ? 'Tersimpan' : 'Simpan'}</span>
          </button>
        </div>
      </div>

      {/* Template Rangkaian Cepat */}
      <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Template Rangkaian Siap Uji (DC Dasar, DOL, Timer, Sonoff)
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
            Ketuk template untuk mencoba logika langsung
          </span>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-2">
            {CIRCUIT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleLoadTemplate(tpl.id)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:border-sky-500 dark:hover:border-sky-400 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
              >
                {tpl.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tata Letak Utama */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri (7/12): Palette, Mode Toolbar, Kanvas Snap-to-Grid */}
        <section className="lg:col-span-7 space-y-4">
          {/* Palette Komponen & Mode Interaksi */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setInteractionMode('select');
                    setPendingPaletteType(null);
                    setWireStart(null);
                    setActionHint(null);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    interactionMode === 'select' && !pendingPaletteType
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  <span>Pilih / Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInteractionMode('wire');
                    setPendingPaletteType(null);
                    setActionHint('Mode Kabel: Ketuk terminal awal lalu ketuk terminal tujuan.');
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    interactionMode === 'wire'
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Cable className="w-3.5 h-3.5" />
                  <span>Sambung Kabel</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedComponentId}
                  onClick={() => {
                    if (!selectedComponentId) return;
                    setInteractionMode('move');
                    setPendingPaletteType(null);
                    setWireStart(null);
                    setActionHint(
                      `Mode Pindah: Ketuk sel kisi kosong untuk memindahkan ${selectedComponent?.label ?? 'komponen'}.`
                    );
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-40 ${
                    interactionMode === 'move'
                      ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>Pindah Sel</span>
                </button>
              </div>

              {/* Filter Kategori Palette */}
              <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'basic', label: 'Dasar DC' },
                    { id: 'dol', label: 'DOL/Timer/Sonoff' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPaletteFilter(f.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      paletteFilter === f.id
                        ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Palette Komponen */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {filteredPalette.map((item) => {
                const isActive = pendingPaletteType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => {
                      if (isActive) {
                        setPendingPaletteType(null);
                        setActionHint(null);
                      } else {
                        setPendingPaletteType(item.type);
                        setWireStart(null);
                        setInteractionMode('select');
                        setActionHint(
                          `Tempatkan ${item.label}: Ketuk sel kisi yang kosong pada kanvas.`
                        );
                      }
                    }}
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-left transition-colors ${
                      isActive
                        ? 'border-sky-600 dark:border-sky-400 bg-sky-50 dark:bg-sky-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[11px] font-semibold truncate ${
                          isActive
                            ? 'text-sky-700 dark:text-sky-300'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.label}
                      </span>
                      <Plus className="w-3 h-3 text-slate-400 shrink-0" />
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.shortHint}
                    </div>
                  </button>
                );
              })}
            </div>

            {actionHint && (
              <div className="px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 text-xs text-sky-900 dark:text-sky-200">
                {actionHint}
              </div>
            )}
          </div>

          {/* Kanvas Wiring Diagram SVG */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 md:p-4">
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1119]">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${diagram.gridCols * CELL_SIZE} ${diagram.gridRows * CELL_SIZE}`}
                className="w-full h-auto select-none touch-manipulation"
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                role="img"
                aria-label="Kanvas wiring diagram rangkaian DC, DOL, Timer, dan Sonoff"
              >
                {/* Sel Kisi Snap-to-Grid */}
                {Array.from({ length: diagram.gridRows }).map((_, gy) =>
                  Array.from({ length: diagram.gridCols }).map((__, gx) => {
                    const occupied = isCellOccupied(gx, gy);
                    const canPlaceHere =
                      (Boolean(pendingPaletteType) || interactionMode === 'move') && !occupied;
                    return (
                      <g key={`cell-${gx}-${gy}`}>
                        <rect
                          x={gx * CELL_SIZE}
                          y={gy * CELL_SIZE}
                          width={CELL_SIZE}
                          height={CELL_SIZE}
                          fill={canPlaceHere ? 'rgba(14, 165, 233, 0.05)' : 'transparent'}
                          stroke="currentColor"
                          className="text-slate-200/80 dark:text-slate-800/80 cursor-pointer"
                          strokeWidth="0.8"
                          onClick={() => handleGridCellTap(gx, gy)}
                        />
                        <circle
                          cx={gx * CELL_SIZE + CELL_SIZE / 2}
                          cy={gy * CELL_SIZE + CELL_SIZE / 2}
                          r={canPlaceHere ? 2.5 : 1.2}
                          className={
                            canPlaceHere
                              ? 'fill-sky-500/60 pointer-events-none'
                              : 'fill-slate-300 dark:fill-slate-700 pointer-events-none'
                          }
                        />
                      </g>
                    );
                  })
                )}

                {/* Lapisan Kabel dengan Pewarnaan Jalur Daya / Kontrol / Netral */}
                {diagram.wires.map((wire) => {
                  const fromComp = diagram.components.find((c) => c.id === wire.fromComponentId);
                  const toComp = diagram.components.find((c) => c.id === wire.toComponentId);
                  if (!fromComp || !toComp) return null;

                  const p1 = getTerminalCanvasPosition(fromComp, wire.fromTerminalId);
                  const p2 = getTerminalCanvasPosition(toComp, wire.toTerminalId);
                  const pts = buildOrthogonalPath(p1.x, p1.y, p2.x, p2.y);

                  const isShorted = testResult?.shortedWireIds.includes(wire.id) ?? false;
                  const isActive = testResult?.activeWireIds.includes(wire.id) ?? false;
                  const isSelected = selectedWireId === wire.id;
                  const role = testResult?.wireRoles[wire.id] ?? (wire.role === 'auto' || !wire.role ? 'control' : wire.role);

                  let strokeColor = '#64748B';
                  let strokeWidth = 2.6;
                  if (isShorted) {
                    strokeColor = '#EF4444';
                    strokeWidth = 4.2;
                  } else if (role === 'power') {
                    strokeColor = isActive ? '#EA580C' : '#C2410C';
                    strokeWidth = isActive ? 3.6 : 2.5;
                  } else if (role === 'neutral') {
                    strokeColor = isActive ? '#2563EB' : '#64748B';
                    strokeWidth = isActive ? 3.2 : 2.4;
                  } else {
                    // control
                    strokeColor = isActive ? '#06B6D4' : '#0E7490';
                    strokeWidth = isActive ? 3.2 : 2.4;
                  }

                  return (
                    <g
                      key={wire.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedWireId(wire.id);
                        setSelectedComponentId(null);
                      }}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <polyline
                          points={pts}
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity="0.5"
                        />
                      )}
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={role === 'control' && !isActive && !isShorted ? '5 3' : undefined}
                      />
                      <polyline
                        points={pts}
                        fill="none"
                        stroke="transparent"
                        strokeWidth="18"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                })}

                {/* Lapisan Komponen */}
                {diagram.components.map((comp) => {
                  const cx = comp.gridX * CELL_SIZE + CELL_SIZE / 2;
                  const cy = comp.gridY * CELL_SIZE + CELL_SIZE / 2;
                  const isSelected = selectedComponentId === comp.id;
                  const evalItem = testResult?.componentResults[comp.id];
                  const isShorted = evalItem?.isShorted ?? false;
                  const isEnergized = evalItem?.isEnergized ?? false;
                  const isLedLit = evalItem?.isLedLit ?? false;
                  const isOpenBlocker = evalItem?.isOpenBlocker ?? false;
                  const isContactClosed = evalItem?.isContactClosed ?? false;

                  let accentStroke = '#334155';
                  if (isShorted) accentStroke = '#EF4444';
                  else if (isOpenBlocker) accentStroke = '#D97706';
                  else if (isEnergized) accentStroke = '#0284C7';

                  const terminals = getTerminalsForComponent(comp.type);

                  return (
                    <g
                      key={comp.id}
                      onPointerDown={(e) => handleComponentPointerDown(e, comp)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (pendingPaletteType) return;
                        setSelectedComponentId(comp.id);
                        setSelectedWireId(null);
                      }}
                      className="cursor-pointer"
                    >
                      {(isSelected || isShorted || isEnergized) && (
                        <rect
                          x={comp.gridX * CELL_SIZE + 4}
                          y={comp.gridY * CELL_SIZE + 4}
                          width={CELL_SIZE - 8}
                          height={CELL_SIZE - 8}
                          rx="10"
                          fill={
                            isShorted
                              ? 'rgba(239, 68, 68, 0.12)'
                              : isEnergized
                                ? 'rgba(16, 185, 129, 0.08)'
                                : 'rgba(14, 165, 233, 0.08)'
                          }
                          stroke={isShorted ? '#EF4444' : isSelected ? '#0284C7' : '#10B981'}
                          strokeWidth={isSelected ? '2' : '1.2'}
                          strokeDasharray={isSelected ? undefined : '3 3'}
                        />
                      )}

                      <g transform={`translate(${cx}, ${cy}) rotate(${comp.orientation})`}>
                        {/* 1. Sumber DC / AC */}
                        {comp.type === 'dc_source' && (
                          <g>
                            <line x1="-30" y1="0" x2="-9" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="9" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            {comp.supplyKind === 'ac' ? (
                              <>
                                <circle
                                  cx="0"
                                  cy="0"
                                  r="13"
                                  fill="#FFFFFF"
                                  stroke="#EA580C"
                                  strokeWidth="2.4"
                                />
                                <path
                                  d="M -7 0 Q -3.5 -6, 0 0 T 7 0"
                                  fill="none"
                                  stroke="#EA580C"
                                  strokeWidth="2"
                                />
                                <text x="-22" y="-8" fontSize="9" fontWeight="bold" fill="#EA580C">
                                  L
                                </text>
                                <text x="16" y="-8" fontSize="9" fontWeight="bold" fill="#2563EB">
                                  N
                                </text>
                              </>
                            ) : (
                              <>
                                <line x1="-8" y1="-14" x2="-8" y2="14" stroke="#0284C7" strokeWidth="3.2" />
                                <line x1="0" y1="-8" x2="0" y2="8" stroke="#64748B" strokeWidth="2.8" />
                                <line x1="7" y1="-12" x2="7" y2="12" stroke="#0284C7" strokeWidth="2" opacity="0.6" />
                                <text x="-21" y="-8" fontSize="11" fontWeight="bold" fill="#DC2626">
                                  +
                                </text>
                                <text x="16" y="-8" fontSize="11" fontWeight="bold" fill="#64748B">
                                  −
                                </text>
                              </>
                            )}
                          </g>
                        )}

                        {/* 2. Ground / Netral */}
                        {comp.type === 'ground' && (
                          <g>
                            <line x1="0" y1="-27" x2="0" y2="-2" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="-15" y1="-2" x2="15" y2="-2" stroke="#2563EB" strokeWidth="2.8" />
                            <line x1="-9" y1="5" x2="9" y2="5" stroke="#2563EB" strokeWidth="2.4" />
                            <line x1="-4" y1="12" x2="4" y2="12" stroke="#2563EB" strokeWidth="2.2" />
                          </g>
                        )}

                        {/* 3. Resistor */}
                        {comp.type === 'resistor' && (
                          <g>
                            <line x1="-30" y1="0" x2="-17" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="17" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <rect
                              x="-17"
                              y="-8"
                              width="34"
                              height="16"
                              rx="3"
                              fill="#FFFFFF"
                              stroke={isEnergized ? '#0284C7' : '#475569'}
                              strokeWidth="2.2"
                            />
                            <line x1="-9" y1="-8" x2="-9" y2="8" stroke="#DC2626" strokeWidth="2" />
                            <line x1="-1" y1="-8" x2="-1" y2="8" stroke="#D97706" strokeWidth="2" />
                            <line x1="7" y1="-8" x2="7" y2="8" stroke="#0284C7" strokeWidth="2" />
                          </g>
                        )}

                        {/* 4. Saklar Dasar */}
                        {comp.type === 'switch' && (
                          <g>
                            <line x1="-30" y1="0" x2="-12" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="12" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <circle cx="-12" cy="0" r="3.2" fill={accentStroke} />
                            <circle cx="12" cy="0" r="3.2" fill={accentStroke} />
                            {comp.isOn !== false ? (
                              <line
                                x1="-12"
                                y1="0"
                                x2="12"
                                y2="0"
                                stroke={isShorted ? '#EF4444' : '#10B981'}
                                strokeWidth="3.2"
                              />
                            ) : (
                              <line x1="-12" y1="0" x2="9" y2="-14" stroke="#D97706" strokeWidth="3" />
                            )}
                          </g>
                        )}

                        {/* 5. LED / Beban DC */}
                        {comp.type === 'led_load' && (
                          <g>
                            <line x1="-30" y1="0" x2="-14" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="14" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            {isLedLit && <circle cx="0" cy="0" r="20" fill="rgba(250, 204, 21, 0.35)" />}
                            <circle
                              cx="0"
                              cy="0"
                              r="13"
                              fill={isLedLit ? '#FDE047' : '#FFFFFF'}
                              stroke={isLedLit ? '#CA8A04' : isShorted ? '#EF4444' : '#475569'}
                              strokeWidth="2.2"
                            />
                            <polygon points="-5,-5 -5,5 5,0" fill={isLedLit ? '#EA580C' : '#64748B'} />
                            <line
                              x1="5"
                              y1="-5"
                              x2="5"
                              y2="5"
                              stroke={isLedLit ? '#EA580C' : '#475569'}
                              strokeWidth="2"
                            />
                          </g>
                        )}

                        {/* 6. MCB / Pemutus Arus */}
                        {comp.type === 'mcb' && (
                          <g>
                            <line x1="-30" y1="0" x2="-14" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="14" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <rect
                              x="-14"
                              y="-12"
                              width="28"
                              height="24"
                              rx="4"
                              fill="#FFFFFF"
                              stroke={comp.isOn !== false ? '#0284C7' : '#D97706'}
                              strokeWidth="2.2"
                            />
                            {comp.isOn !== false ? (
                              <line x1="-8" y1="0" x2="8" y2="0" stroke="#10B981" strokeWidth="3" />
                            ) : (
                              <line x1="-8" y1="2" x2="6" y2="-8" stroke="#D97706" strokeWidth="3" />
                            )}
                          </g>
                        )}

                        {/* 7. Push Button START (NO) */}
                        {comp.type === 'pb_start' && (
                          <g>
                            <line x1="-30" y1="0" x2="-11" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="11" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <circle cx="-11" cy="0" r="3" fill={accentStroke} />
                            <circle cx="11" cy="0" r="3" fill={accentStroke} />
                            <line
                              x1="-11"
                              y1={comp.isPressed ? 0 : -8}
                              x2="11"
                              y2={comp.isPressed ? 0 : -8}
                              stroke="#10B981"
                              strokeWidth="3"
                            />
                            <line
                              x1="0"
                              y1={comp.isPressed ? -8 : -16}
                              x2="0"
                              y2={comp.isPressed ? 0 : -8}
                              stroke="#10B981"
                              strokeWidth="2.2"
                            />
                          </g>
                        )}

                        {/* 8. Push Button STOP (NC) */}
                        {comp.type === 'pb_stop' && (
                          <g>
                            <line x1="-30" y1="0" x2="-11" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="11" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <circle cx="-11" cy="0" r="3" fill={accentStroke} />
                            <circle cx="11" cy="0" r="3" fill={accentStroke} />
                            <line
                              x1="-11"
                              y1={comp.isPressed ? 10 : 2}
                              x2="11"
                              y2={comp.isPressed ? 10 : 2}
                              stroke="#EF4444"
                              strokeWidth="3"
                            />
                            <line
                              x1="0"
                              y1={comp.isPressed ? -4 : -12}
                              x2="0"
                              y2={comp.isPressed ? 10 : 2}
                              stroke="#EF4444"
                              strokeWidth="2.2"
                            />
                          </g>
                        )}

                        {/* 9. Koil Kontaktor (A1-A2) */}
                        {comp.type === 'contactor_coil' && (
                          <g>
                            <line x1="-30" y1="0" x2="-14" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="14" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <rect
                              x="-14"
                              y="-11"
                              width="28"
                              height="22"
                              rx="3"
                              fill={isEnergized ? '#BAE6FD' : '#FFFFFF'}
                              stroke={isEnergized ? '#0284C7' : '#475569'}
                              strokeWidth="2.4"
                            />
                            <line
                              x1="-14"
                              y1="11"
                              x2="14"
                              y2="-11"
                              stroke={isEnergized ? '#0284C7' : '#94A3B8'}
                              strokeWidth="1.8"
                            />
                          </g>
                        )}

                        {/* 10. Kontak Bantu / Utama Kontaktor */}
                        {comp.type === 'contactor_contact' && (
                          <g>
                            <line x1="-30" y1="0" x2="-10" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="10" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="-10" y1="-11" x2="-10" y2="11" stroke={accentStroke} strokeWidth="2.5" />
                            <line x1="10" y1="-11" x2="10" y2="11" stroke={accentStroke} strokeWidth="2.5" />
                            {isContactClosed ? (
                              <line x1="-10" y1="0" x2="10" y2="0" stroke="#10B981" strokeWidth="3.2" />
                            ) : comp.contactRole === 'aux_nc' ? (
                              <line x1="-12" y1="10" x2="12" y2="-10" stroke="#D97706" strokeWidth="2.4" />
                            ) : null}
                          </g>
                        )}

                        {/* 11. Timer On-Delay / Off-Delay (4 Terminal) */}
                        {comp.type === 'timer_relay' && (
                          <g>
                            <line x1="0" y1="-30" x2="0" y2="-16" stroke={accentStroke} strokeWidth="2" />
                            <line x1="0" y1="16" x2="0" y2="30" stroke={accentStroke} strokeWidth="2" />
                            <line x1="-30" y1="0" x2="-16" y2="0" stroke={accentStroke} strokeWidth="2" />
                            <line x1="16" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2" />
                            <rect
                              x="-16"
                              y="-16"
                              width="32"
                              height="32"
                              rx="5"
                              fill={
                                evalItem?.timerPhase === 'elapsed'
                                  ? '#D1FAE5'
                                  : evalItem?.timerPhase === 'counting'
                                    ? '#FEF3C7'
                                    : '#FFFFFF'
                              }
                              stroke={
                                evalItem?.timerPhase === 'elapsed'
                                  ? '#10B981'
                                  : evalItem?.timerPhase === 'counting'
                                    ? '#D97706'
                                    : '#475569'
                              }
                              strokeWidth="2.2"
                            />
                            <circle cx="0" cy="0" r="8" fill="none" stroke="#0284C7" strokeWidth="1.6" />
                            <line x1="0" y1="0" x2="0" y2="-5" stroke="#0284C7" strokeWidth="1.8" />
                            <line x1="0" y1="0" x2="4" y2="2" stroke="#0284C7" strokeWidth="1.8" />
                          </g>
                        )}

                        {/* 12. Modul Sonoff Smart Switch */}
                        {comp.type === 'sonoff_switch' && (
                          <g>
                            <line x1="-30" y1="0" x2="-16" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="16" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <rect
                              x="-16"
                              y="-12"
                              width="32"
                              height="24"
                              rx="6"
                              fill={comp.isOn ? '#ECFDF5' : '#FFFFFF'}
                              stroke={comp.isOn ? '#10B981' : '#475569'}
                              strokeWidth="2.2"
                            />
                            <path
                              d="M -6 -2 Q 0 -7, 6 -2"
                              fill="none"
                              stroke={comp.isOn ? '#0284C7' : '#94A3B8'}
                              strokeWidth="1.8"
                            />
                            <path
                              d="M -3 2 Q 0 -1, 3 2"
                              fill="none"
                              stroke={comp.isOn ? '#0284C7' : '#94A3B8'}
                              strokeWidth="1.8"
                            />
                            <circle cx="0" cy="6" r="2.2" fill={comp.isOn ? '#10B981' : '#94A3B8'} />
                          </g>
                        )}

                        {/* 13. Beban AC / Motor */}
                        {comp.type === 'ac_load' && (
                          <g>
                            <line x1="-30" y1="0" x2="-15" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            <line x1="15" y1="0" x2="30" y2="0" stroke={accentStroke} strokeWidth="2.4" />
                            {isLedLit && <circle cx="0" cy="0" r="21" fill="rgba(16, 185, 129, 0.28)" />}
                            <circle
                              cx="0"
                              cy="0"
                              r="15"
                              fill={isLedLit ? '#D1FAE5' : '#FFFFFF'}
                              stroke={isLedLit ? '#10B981' : isShorted ? '#EF4444' : '#475569'}
                              strokeWidth="2.4"
                            />
                            {comp.loadKind === 'lamp' ? (
                              <>
                                <line x1="-8" y1="-8" x2="8" y2="8" stroke={isLedLit ? '#CA8A04' : '#64748B'} strokeWidth="2" />
                                <line x1="8" y1="-8" x2="-8" y2="8" stroke={isLedLit ? '#CA8A04' : '#64748B'} strokeWidth="2" />
                              </>
                            ) : (
                              <text
                                x="0"
                                y="4"
                                textAnchor="middle"
                                fontSize="13"
                                fontWeight="bold"
                                fill={isLedLit ? '#047857' : '#475569'}
                              >
                                M
                              </text>
                            )}
                          </g>
                        )}
                      </g>

                      {/* Label Tegak Komponen */}
                      <text
                        x={cx}
                        y={comp.gridY * CELL_SIZE + 15}
                        textAnchor="middle"
                        className="fill-slate-800 dark:fill-slate-100 text-[9.5px] font-mono font-bold pointer-events-none"
                      >
                        {comp.label}
                      </text>
                      <text
                        x={cx}
                        y={comp.gridY * CELL_SIZE + CELL_SIZE - 6}
                        textAnchor="middle"
                        className={`text-[9px] font-mono font-semibold pointer-events-none ${
                          isLedLit || (comp.type === 'contactor_coil' && isEnergized)
                            ? 'fill-emerald-600 dark:fill-emerald-400'
                            : isShorted
                              ? 'fill-rose-600 dark:fill-rose-400'
                              : 'fill-slate-600 dark:fill-slate-300'
                        }`}
                      >
                        {getComponentSummaryLabel(comp, evalItem)}
                      </text>

                      {/* Pin Terminal + Hitbox Besar */}
                      {terminals.map((term) => {
                        const pos = getTerminalCanvasPosition(comp, term.id);
                        const isStart =
                          wireStart?.componentId === comp.id && wireStart?.terminalId === term.id;
                        const pinColor =
                          term.polarity === '+'
                            ? '#EA580C'
                            : term.polarity === 'gnd'
                              ? '#2563EB'
                              : '#0284C7';
                        return (
                          <g
                            key={term.id}
                            onClick={(e) => handleTerminalTap(e, comp.id, term.id)}
                            className="cursor-crosshair"
                          >
                            {isStart && (
                              <circle
                                cx={pos.x}
                                cy={pos.y}
                                r="11"
                                fill="rgba(245, 158, 11, 0.25)"
                                stroke="#F59E0B"
                                strokeWidth="2"
                              />
                            )}
                            <circle
                              cx={pos.x}
                              cy={pos.y}
                              r="4.8"
                              fill="#FFFFFF"
                              stroke={isStart ? '#F59E0B' : pinColor}
                              strokeWidth="2.2"
                            />
                            <circle cx={pos.x} cy={pos.y} r="13" fill="transparent" />
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Legenda Warna Kabel & Status */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-1">
              <span>Ketuk terminal → terminal untuk menyambung kabel</span>
              <div className="flex flex-wrap items-center gap-3 font-mono">
                <span className="text-orange-600 dark:text-orange-400">● Daya/Fasa</span>
                <span className="text-cyan-600 dark:text-cyan-400">● Kontrol</span>
                <span className="text-blue-600 dark:text-blue-400">● Netral/GND</span>
                <span className="text-rose-600 dark:text-rose-400">● Short</span>
              </div>
            </div>
          </div>

          {/* Editor Parameter Komponen / Kabel Terpilih */}
          {(selectedComponent || selectedWire) && (
            <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
              {selectedComponent ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Editor Parameter Komponen
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {selectedComponent.label}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRotateComponent(selectedComponent.id)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Putar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInteractionMode('move');
                          setPendingPaletteType(null);
                          setActionHint(
                            `Ketuk sel kisi kosong untuk memindahkan ${selectedComponent.label}.`
                          );
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Move className="w-3.5 h-3.5" />
                        <span>Pindah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteComponent(selectedComponent.id)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>

                  {selectedComponent.type === 'dc_source' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="edit-dc-v"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                          >
                            Tegangan Sumber (V)
                          </label>
                          <input
                            id="edit-dc-v"
                            type="number"
                            inputMode="decimal"
                            step="any"
                            min="0"
                            value={selectedComponent.voltageV ?? ''}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              handleUpdateComponent(selectedComponent.id, {
                                voltageV: Number.isFinite(v) ? v : 0,
                              });
                            }}
                            className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Jenis Suplai
                          </span>
                          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateComponent(selectedComponent.id, { supplyKind: 'dc' })
                              }
                              className={`min-h-[34px] rounded-lg text-xs font-semibold ${
                                selectedComponent.supplyKind !== 'ac'
                                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              DC (+ / −)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateComponent(selectedComponent.id, {
                                  supplyKind: 'ac',
                                  voltageV: selectedComponent.voltageV === 5 ? 220 : selectedComponent.voltageV,
                                })
                              }
                              className={`min-h-[34px] rounded-lg text-xs font-semibold ${
                                selectedComponent.supplyKind === 'ac'
                                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              AC (L / N)
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[5, 12, 24, 220].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              handleUpdateComponent(selectedComponent.id, { voltageV: v })
                            }
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-mono font-medium"
                          >
                            {v} V
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(selectedComponent.type === 'resistor' ||
                    selectedComponent.type === 'led_load' ||
                    selectedComponent.type === 'ac_load') && (
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <label
                          htmlFor="edit-r-ohm"
                          className="text-xs font-semibold text-slate-700 dark:text-slate-300 sm:w-44"
                        >
                          Nilai Hambatan / Beban (Ω)
                        </label>
                        <input
                          id="edit-r-ohm"
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          value={selectedComponent.resistanceOhm ?? ''}
                          onChange={(e) => {
                            const r = parseFloat(e.target.value);
                            handleUpdateComponent(selectedComponent.id, {
                              resistanceOhm: Number.isFinite(r) ? r : 0,
                            });
                          }}
                          className="flex-1 min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm tabular-nums"
                        />
                      </div>
                      {selectedComponent.type === 'ac_load' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Jenis Beban:
                          </span>
                          {(
                            [
                              { id: 'motor', label: 'Motor (M)' },
                              { id: 'lamp', label: 'Lampu Indikator' },
                              { id: 'load', label: 'Beban Umum' },
                            ] as const
                          ).map((k) => (
                            <button
                              key={k.id}
                              type="button"
                              onClick={() =>
                                handleUpdateComponent(selectedComponent.id, { loadKind: k.id })
                              }
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium ${
                                (selectedComponent.loadKind ?? 'motor') === k.id
                                  ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {k.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {[100, 220, 470, 1000, 4700].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() =>
                              handleUpdateComponent(selectedComponent.id, { resistanceOhm: r })
                            }
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-mono font-medium"
                          >
                            {formatCircuitOhms(r)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(selectedComponent.type === 'switch' ||
                    selectedComponent.type === 'mcb' ||
                    selectedComponent.type === 'sonoff_switch') && (
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {selectedComponent.type === 'mcb'
                            ? 'Status MCB (Pemutus Arus)'
                            : selectedComponent.type === 'sonoff_switch'
                              ? 'Status Relay Sonoff'
                              : 'Status Saklar'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          ON menyambungkan jalur; OFF memutus jalur rangkaian.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateComponent(selectedComponent.id, {
                            isOn:
                              selectedComponent.type === 'sonoff_switch'
                                ? !selectedComponent.isOn
                                : selectedComponent.isOn === false,
                          })
                        }
                        className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-mono font-bold transition-colors whitespace-nowrap ${
                          (selectedComponent.type === 'sonoff_switch'
                            ? Boolean(selectedComponent.isOn)
                            : selectedComponent.isOn !== false)
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-amber-500 hover:bg-amber-600 text-white'
                        }`}
                      >
                        {(selectedComponent.type === 'sonoff_switch'
                          ? Boolean(selectedComponent.isOn)
                          : selectedComponent.isOn !== false)
                          ? 'ON (Tertutup)'
                          : 'OFF (Terbuka)'}
                      </button>
                    </div>
                  )}

                  {(selectedComponent.type === 'pb_start' ||
                    selectedComponent.type === 'pb_stop') && (
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {selectedComponent.type === 'pb_start'
                            ? 'Push Button START (NO)'
                            : 'Push Button STOP (NC)'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Gunakan panel Kontrol Uji Langsung di kanan untuk Pulse START/STOP.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateComponent(selectedComponent.id, {
                            isPressed: !Boolean(selectedComponent.isPressed),
                          })
                        }
                        className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                      >
                        {selectedComponent.isPressed ? 'Lepas Tombol' : 'Tekan Tombol'}
                      </button>
                    </div>
                  )}

                  {selectedComponent.type === 'contactor_coil' && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <label
                        htmlFor="edit-coil-tag"
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300 sm:w-44"
                      >
                        Kode Tag Kontaktor (mis. K1)
                      </label>
                      <input
                        id="edit-coil-tag"
                        type="text"
                        value={selectedComponent.contactorTag ?? 'K1'}
                        onChange={(e) =>
                          handleUpdateComponent(selectedComponent.id, {
                            contactorTag: e.target.value.toUpperCase(),
                            label: e.target.value.toUpperCase() || 'K1',
                          })
                        }
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm"
                      />
                    </div>
                  )}

                  {selectedComponent.type === 'contactor_contact' && (
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <label
                          htmlFor="edit-contact-tag"
                          className="text-xs font-semibold text-slate-700 dark:text-slate-300 sm:w-44"
                        >
                          Terhubung ke Koil Tag
                        </label>
                        <input
                          id="edit-contact-tag"
                          type="text"
                          value={selectedComponent.contactorTag ?? 'K1'}
                          onChange={(e) =>
                            handleUpdateComponent(selectedComponent.id, {
                              contactorTag: e.target.value.toUpperCase(),
                            })
                          }
                          className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { id: 'aux_no', label: 'Kontak Bantu NO (13-14 · Holding)' },
                            { id: 'main_no', label: 'Kontak Utama NO (L1-T1 · Daya)' },
                            { id: 'aux_nc', label: 'Kontak Bantu NC (11-12)' },
                          ] as const
                        ).map((role) => (
                          <button
                            key={role.id}
                            type="button"
                            onClick={() =>
                              handleUpdateComponent(selectedComponent.id, {
                                contactRole: role.id,
                              })
                            }
                            className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium ${
                              (selectedComponent.contactRole ?? 'aux_no') === role.id
                                ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {role.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedComponent.type === 'timer_relay' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor="edit-timer-delay"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                          >
                            Durasi Tunda (detik)
                          </label>
                          <input
                            id="edit-timer-delay"
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            min="0.5"
                            value={selectedComponent.delaySec ?? 3}
                            onChange={(e) => {
                              const d = parseFloat(e.target.value);
                              handleUpdateComponent(selectedComponent.id, {
                                delaySec: Number.isFinite(d) && d > 0 ? d : 1,
                              });
                            }}
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm"
                          />
                        </div>
                        <div>
                          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Mode Timer
                          </span>
                          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateComponent(selectedComponent.id, { timerMode: 'on_delay' })
                              }
                              className={`min-h-[32px] rounded-lg text-[11px] font-semibold ${
                                (selectedComponent.timerMode ?? 'on_delay') === 'on_delay'
                                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              On-Delay
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateComponent(selectedComponent.id, { timerMode: 'off_delay' })
                              }
                              className={`min-h-[32px] rounded-lg text-[11px] font-semibold ${
                                selectedComponent.timerMode === 'off_delay'
                                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              Off-Delay
                            </button>
                          </div>
                        </div>
                        <div>
                          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Kontak Output (15-18)
                          </span>
                          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateComponent(selectedComponent.id, { timerContactMode: 'no' })
                              }
                              className={`min-h-[32px] rounded-lg text-[11px] font-semibold ${
                                (selectedComponent.timerContactMode ?? 'no') === 'no'
                                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              NO
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateComponent(selectedComponent.id, { timerContactMode: 'nc' })
                              }
                              className={`min-h-[32px] rounded-lg text-[11px] font-semibold ${
                                selectedComponent.timerContactMode === 'nc'
                                  ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              NC
                            </button>
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Terminal Timer: Atas (A1) & Bawah (A2) = suplai koil timer · Kiri (15) &
                        Kanan (18) = kontak output timer.
                      </p>
                    </div>
                  )}

                  {selectedComponent.type === 'ground' && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Ground / Netral menjadi titik referensi 0,00 V untuk menutup rangkaian daya
                      maupun kontrol.
                    </p>
                  )}
                </>
              ) : (
                selectedWire && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Kabel Penghubung Terpilih
                        </div>
                        <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {diagram.components.find((c) => c.id === selectedWire.fromComponentId)
                            ?.label ?? '?'}
                          ({selectedWire.fromTerminalId}) ↔{' '}
                          {diagram.components.find((c) => c.id === selectedWire.toComponentId)
                            ?.label ?? '?'}
                          ({selectedWire.toTerminalId})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteWire(selectedWire.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Hapus Kabel</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mr-1">
                        Warna Jalur:
                      </span>
                      {(
                        [
                          { id: 'auto', label: 'Otomatis' },
                          { id: 'power', label: 'Daya / Fasa' },
                          { id: 'control', label: 'Kontrol' },
                          { id: 'neutral', label: 'Netral / GND' },
                        ] as const
                      ).map((wr) => (
                        <button
                          key={wr.id}
                          type="button"
                          onClick={() => handleUpdateWireRole(selectedWire.id, wr.id)}
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                            (selectedWire.role ?? 'auto') === wr.id
                              ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {wr.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </section>

        {/* Kolom Kanan (5/12): Kontrol Uji Langsung HP & Hasil Simulasi */}
        <section className="lg:col-span-5 space-y-5">
          {/* Panel Kontrol Simulasi Langsung di HP */}
          {interactiveControls.length > 0 && (
            <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Power className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Kontrol Uji Langsung (Sentuh HP)</span>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  t = {simState.simTimeSec.toFixed(1).replace('.', ',')} dtk
                </span>
              </div>

              <div className="space-y-2.5">
                {interactiveControls.map((c) => {
                  const ev = testResult?.componentResults[c.id];
                  if (c.type === 'mcb' || c.type === 'switch') {
                    const isOn = c.isOn !== false;
                    return (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {c.label} ({c.type === 'mcb' ? 'MCB' : 'Saklar'})
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleBinaryControl(c.id)}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold whitespace-nowrap ${
                            isOn
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-amber-500 hover:bg-amber-600 text-white'
                          }`}
                        >
                          {isOn ? 'ON → Matikan' : 'OFF → Nyalakan'}
                        </button>
                      </div>
                    );
                  }

                  if (c.type === 'sonoff_switch') {
                    const isOn = Boolean(c.isOn);
                    return (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                          <Wifi className={`w-3.5 h-3.5 ${isOn ? 'text-emerald-500' : 'text-slate-400'}`} />
                          <span>{c.label} (Sonoff)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleBinaryControl(c.id)}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold whitespace-nowrap ${
                            isOn
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-slate-700 hover:bg-slate-800 text-white'
                          }`}
                        >
                          Sonoff: {isOn ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    );
                  }

                  if (c.type === 'pb_start') {
                    return (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {c.label} (PB START NO)
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePulsePushButton(c.id)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Pulse START
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleButtonHold(c.id)}
                            className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                              c.isPressed
                                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {c.isPressed ? 'Lepas' : 'Tahan'}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  if (c.type === 'pb_stop') {
                    return (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="text-xs font-mono font-semibold text-rose-700 dark:text-rose-400">
                          {c.label} (PB STOP NC)
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePulsePushButton(c.id)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Pulse STOP
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleButtonHold(c.id)}
                            className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                              c.isPressed
                                ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {c.isPressed ? 'Lepas' : 'Tahan'}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  // timer_relay
                  return (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                          <TimerIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          <span>
                            {c.label} ({c.timerMode === 'off_delay' ? 'TOF' : 'TON'} ·{' '}
                            {c.delaySec ?? 3}s)
                          </span>
                        </div>
                        <span className="text-[11px] font-mono font-semibold text-sky-700 dark:text-sky-400">
                          {ev?.timerPhase === 'elapsed'
                            ? 'Tercapai'
                            : ev?.timerPhase === 'counting'
                              ? `${(ev.timerElapsedSec ?? 0).toFixed(1)} / ${c.delaySec ?? 3}s`
                              : 'Idle'}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {hasTimerComponent && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAdvanceTime(1)}
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Maju +1 dtk</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTriggerAllTimers}
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Trigger Timeout
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Panel Hasil Simulasi & Status */}
          {!testResult ? (
            <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-slate-800 dark:text-slate-100">
                <Zap className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h2 className="text-base font-bold">Siap Menguji Rangkaian</h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Susun komponen DC dasar, DOL, Timer, atau Sonoff pada kanvas lalu ketuk{' '}
                <strong>Uji Rangkaian</strong> untuk menjalankan simulasi keterhubungan,
                self-holding, dan perhitungan arus.
              </p>
              <button
                type="button"
                onClick={handleRunTest}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>Jalankan Uji Rangkaian Sekarang</span>
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
              {isTestStale && (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <span>Diagram diubah setelah uji terakhir.</span>
                  <button
                    type="button"
                    onClick={handleRunTest}
                    className="font-semibold underline whitespace-nowrap"
                  >
                    Uji Ulang
                  </button>
                </div>
              )}

              {statusTone && (
                <div className={`p-4 rounded-xl border space-y-1.5 ${statusTone.box}`}>
                  <div className={`flex items-center gap-2 text-sm font-bold ${statusTone.title}`}>
                    <statusTone.Icon className="w-5 h-5 shrink-0" />
                    <span>{testResult.statusLabel}</span>
                  </div>
                  <p className="text-xs font-medium">{testResult.headline}</p>
                </div>
              )}

              {/* Ringkasan Angka Utama */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Arus Total (I)
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {testResult.totalLoopCurrentA !== null
                      ? formatCircuitCurrent(testResult.totalLoopCurrentA)
                      : 'Short'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Hambatan Ekuivalen
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {testResult.equivalentResistanceOhm !== null
                      ? formatCircuitOhms(testResult.equivalentResistanceOhm)
                      : 'Terbuka (∞)'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tegangan Suplai (V)
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {testResult.sourceVoltageV !== null
                      ? `${testResult.sourceVoltageV.toLocaleString('id-ID')} V`
                      : '—'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Daya Total (P)
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {testResult.totalPowerW !== null
                      ? testResult.totalPowerW < 1
                        ? `${(testResult.totalPowerW * 1000).toFixed(1).replace('.', ',')} mW`
                        : `${testResult.totalPowerW.toFixed(2).replace('.', ',')} W`
                      : '—'}
                  </div>
                </div>
              </div>

              {/* Catatan Diagnosis */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Diagnosis & Tips Rangkaian
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {testResult.details.map((msg, idx) => (
                    <li
                      key={idx}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 leading-relaxed"
                    >
                      {msg}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Status per Komponen */}
              {diagram.components.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Status Blok & Komponen
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
                    {diagram.components.map((comp) => {
                      const ev = testResult.componentResults[comp.id];
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => {
                            setSelectedComponentId(comp.id);
                            setSelectedWireId(null);
                          }}
                          className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900/40 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-3 text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
                              {comp.label}{' '}
                              <span className="font-sans font-normal text-slate-500 dark:text-slate-400">
                                ({getComponentSummaryLabel(comp, ev)})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                              {ev?.statusNote ?? '—'}
                            </div>
                          </div>
                          {ev && ev.voltageDropV > 0 && comp.type !== 'dc_source' && (
                            <span className="text-xs font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-400 shrink-0">
                              {ev.voltageDropV.toFixed(1).replace('.', ',')} V
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
        </>
      )}
    </div>
  );
};
