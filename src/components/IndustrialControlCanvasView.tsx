import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Cable,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Hand,
  Maximize2,
  MousePointerClick,
  Move,
  Play,
  Plus,
  Power,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Timer as TimerIcon,
  Trash2,
  Wifi,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BUSBAR_RAILS,
  createDefaultIndustrialComponent,
  createInitialIndustrialSimState,
  getBusbarY,
  getComponentCenter,
  getEndpointCanvasPosition,
  getIndustrialPinPosition,
  getIndustrialPins,
  IND_BUSBAR_HEIGHT,
  IND_CELL_H,
  IND_CELL_W,
  IND_GRID_COLS,
  IND_GRID_ROWS,
  IND_POWER_COLS,
  INDUSTRIAL_TEMPLATES,
  IndustrialComponent,
  IndustrialComponentType,
  IndustrialDiagramModel,
  IndustrialEndpoint,
  IndustrialOrientation,
  IndustrialRail,
  IndustrialSimulationResult,
  IndustrialSimulationState,
  IndustrialWire,
  isThreePhaseComponent,
  stepIndustrialSimulation,
} from '../core/industrialCircuitSolver';
import { ModuleCategory } from '../core/storage';

interface IndustrialControlCanvasViewProps {
  onSaveHistory: (record: {
    category: ModuleCategory;
    moduleTitle: string;
    title: string;
    summary: string;
    payload: Record<string, unknown>;
  }) => void;
  initialPayload?: Record<string, unknown> | null;
}

type IndInteractionMode = 'select' | 'pan' | 'wire' | 'move';
type IndPaletteGroup = 'all' | 'power' | 'control';

const IND_PALETTE: {
  type: IndustrialComponentType;
  label: string;
  hint: string;
  group: 'power' | 'control';
}[] = [
  { type: 'mcb_3p', label: 'MCB 3P (F0)', hint: '1-3-5 / 2-4-6', group: 'power' },
  { type: 'contactor_main', label: 'Kontak Utama K', hint: '1-3-5 / 2-4-6', group: 'power' },
  { type: 'tor_power', label: 'TOR Daya (F1)', hint: '1-3-5 / 2-4-6', group: 'power' },
  { type: 'motor_3p', label: 'Motor 3-Fasa', hint: 'U1 V1 W1 + PE', group: 'power' },
  { type: 'mcb_1p', label: 'MCB Kontrol (F2)', hint: '1–2 (1-Fasa)', group: 'control' },
  { type: 'pb_stop', label: 'PB STOP (S0)', hint: 'NC 1–2', group: 'control' },
  { type: 'pb_start', label: 'PB START (S1)', hint: 'NO 3–4', group: 'control' },
  { type: 'contactor_aux', label: 'Kontak Bantu K', hint: 'NO 13–14 / NC', group: 'control' },
  { type: 'contactor_coil', label: 'Koil Kontaktor K', hint: 'A1–A2', group: 'control' },
  { type: 'tor_nc', label: 'TOR NC (95–96)', hint: 'Trip Buka', group: 'control' },
  { type: 'tor_no', label: 'TOR NO (97–98)', hint: 'Trip Tutup', group: 'control' },
  { type: 'timer_coil', label: 'Koil Timer (T0)', hint: 'A1–A2 + Detik', group: 'control' },
  { type: 'timer_contact', label: 'Kontak Timer T', hint: '1–4 (NO/NC)', group: 'control' },
  { type: 'sonoff_relay', label: 'Sonoff Relay', hint: 'COM–NO Smart', group: 'control' },
  { type: 'ac_lamp', label: 'Lampu / Beban', hint: 'X1–X2 AC', group: 'control' },
];

const SVG_W = IND_GRID_COLS * IND_CELL_W; // 1060
const SVG_H = IND_BUSBAR_HEIGHT + IND_GRID_ROWS * IND_CELL_H + 34; // 686

function cloneIndDiagram(d: IndustrialDiagramModel): IndustrialDiagramModel {
  return {
    gridCols: d.gridCols,
    gridRows: d.gridRows,
    powerCols: d.powerCols,
    components: d.components.map((c) => ({ ...c })),
    wires: d.wires.map((w) => ({
      id: w.id,
      from: { ...w.from },
      to: { ...w.to },
    })),
  };
}

function sameEndpoint(a: IndustrialEndpoint, b: IndustrialEndpoint): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'busbar' && b.kind === 'busbar') {
    return a.rail === b.rail && Math.abs(a.tapX - b.tapX) < 12;
  }
  if (a.kind === 'pin' && b.kind === 'pin') {
    return a.componentId === b.componentId && a.pinId === b.pinId;
  }
  return false;
}

function buildIndustrialWirePath(
  fromPos: { x: number; y: number },
  toPos: { x: number; y: number },
  fromEp: IndustrialEndpoint,
  toEp: IndustrialEndpoint
): string {
  const x1 = fromPos.x;
  const y1 = fromPos.y;
  const x2 = toPos.x;
  const y2 = toPos.y;

  if (Math.abs(x1 - x2) < 3) {
    return `${x1},${y1} ${x2},${y2}`;
  }

  // Busbar N return: keluar dari pin bawah (+14), belok ke tapX lalu lurus ke atas menuju rail N
  if (toEp.kind === 'busbar' && toEp.rail === 'N') {
    const dropY = Math.min(SVG_H - 34, y1 + 14);
    return `${x1},${y1} ${x1},${dropY} ${x2},${dropY} ${x2},${y2}`;
  }
  if (fromEp.kind === 'busbar' && fromEp.rail === 'N') {
    const dropY = Math.min(SVG_H - 34, y2 + 14);
    return `${x1},${y1} ${x1},${dropY} ${x2},${dropY} ${x2},${y2}`;
  }

  // Dari busbar R/S/T di atas menuju pin komponen
  if (fromEp.kind === 'busbar' && fromEp.rail !== 'PE') {
    const approachY = Math.max(y1 + 10, y2 - 14);
    return `${x1},${y1} ${x1},${approachY} ${x2},${approachY} ${x2},${y2}`;
  }
  if (toEp.kind === 'busbar' && toEp.rail !== 'PE') {
    const approachY = Math.max(y2 + 10, y1 - 14);
    return `${x1},${y1} ${x2},${y1 < y2 ? y1 : approachY} ${x2},${y2}`;
  }

  // PE di bawah
  if (fromEp.kind === 'busbar' && fromEp.rail === 'PE') {
    return `${x1},${y1} ${x1},${y2} ${x2},${y2}`;
  }
  if (toEp.kind === 'busbar' && toEp.rail === 'PE') {
    return `${x1},${y1} ${x2},${y1} ${x2},${y2}`;
  }

  // Pin ke Pin
  const midY = y2 >= y1 ? Math.round((y1 + y2) / 2) : y1 + 14;
  return `${x1},${y1} ${x1},${midY} ${x2},${midY} ${x2},${y2}`;
}

export const IndustrialControlCanvasView: React.FC<IndustrialControlCanvasViewProps> = ({
  onSaveHistory,
  initialPayload,
}) => {
  const [diagram, setDiagram] = useState<IndustrialDiagramModel>(() =>
    cloneIndDiagram(INDUSTRIAL_TEMPLATES[0].diagram)
  );
  const [simState, setSimState] = useState<IndustrialSimulationState>(() =>
    createInitialIndustrialSimState()
  );
  const [simResult, setSimResult] = useState<IndustrialSimulationResult>(() => {
    return stepIndustrialSimulation(
      INDUSTRIAL_TEMPLATES[0].diagram,
      createInitialIndustrialSimState(),
      0
    ).result;
  });

  const [mode, setMode] = useState<IndInteractionMode>('select');
  const [paletteGroup, setPaletteGroup] = useState<IndPaletteGroup>('all');
  const [pendingType, setPendingType] = useState<IndustrialComponentType | null>(null);
  const [selectedCompId, setSelectedCompId] = useState<string | null>('k1_coil');
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [wireStart, setWireStart] = useState<IndustrialEndpoint | null>(null);

  // Pan & Zoom state (berbasis SVG viewBox agar tajam dan presisi sentuhan HP)
  const [viewBox, setViewBox] = useState<{ x: number; y: number; w: number; h: number }>({
    x: 0,
    y: 0,
    w: SVG_W,
    h: SVG_H,
  });
  const zoomRatio = Math.round((SVG_W / viewBox.w) * 100);

  const [actionHint, setActionHint] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const panRef = useRef<{
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const dragCompRef = useRef<{
    compId: string;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  // Muat payload dari riwayat jika ada
  useEffect(() => {
    if (
      initialPayload &&
      initialPayload.schema === 'industrial_v1' &&
      Array.isArray(initialPayload.components) &&
      Array.isArray(initialPayload.wires)
    ) {
      const loaded: IndustrialDiagramModel = {
        gridCols: Number(initialPayload.gridCols) || IND_GRID_COLS,
        gridRows: Number(initialPayload.gridRows) || IND_GRID_ROWS,
        powerCols: Number(initialPayload.powerCols) || IND_POWER_COLS,
        components: (initialPayload.components as IndustrialComponent[]).map((c) => ({ ...c })),
        wires: (initialPayload.wires as IndustrialWire[]).map((w) => ({
          id: w.id,
          from: { ...w.from },
          to: { ...w.to },
        })),
      };
      const init = stepIndustrialSimulation(loaded, createInitialIndustrialSimState(), 0);
      setDiagram(loaded);
      setSimState(init.nextState);
      setSimResult(init.result);
      setSelectedCompId(loaded.components[0]?.id ?? null);
      setSelectedWireId(null);
      setWireStart(null);
    }
  }, [initialPayload]);

  const compMap = useMemo(() => {
    const m = new Map<string, IndustrialComponent>();
    diagram.components.forEach((c) => m.set(c.id, c));
    return m;
  }, [diagram.components]);

  const selectedComp = useMemo(
    () => diagram.components.find((c) => c.id === selectedCompId) ?? null,
    [diagram.components, selectedCompId]
  );

  const selectedWire = useMemo(
    () => diagram.wires.find((w) => w.id === selectedWireId) ?? null,
    [diagram.wires, selectedWireId]
  );

  const filteredPalette = useMemo(() => {
    if (paletteGroup === 'all') return IND_PALETTE;
    return IND_PALETTE.filter((item) => item.group === paletteGroup);
  }, [paletteGroup]);

  // Daftar komponen kontrol cepat di panel uji HP
  const quickControls = useMemo(() => {
    return {
      mcbs: diagram.components.filter((c) => c.type === 'mcb_3p' || c.type === 'mcb_1p'),
      starts: diagram.components.filter((c) => c.type === 'pb_start'),
      stops: diagram.components.filter((c) => c.type === 'pb_stop'),
      tors: diagram.components.filter((c) => c.type === 'tor_power'),
      sonoffs: diagram.components.filter((c) => c.type === 'sonoff_relay'),
      timers: diagram.components.filter((c) => c.type === 'timer_coil'),
      motors: diagram.components.filter((c) => c.type === 'motor_3p'),
      lamps: diagram.components.filter((c) => c.type === 'ac_lamp'),
    };
  }, [diagram.components]);

  // Titik tap default di busbar agar mudah disentuh di layar HP
  const busbarTapAnchors = useMemo(() => {
    const xs = new Set<number>();
    xs.add(1 * IND_CELL_W + IND_CELL_W / 2 - 32);
    xs.add(1 * IND_CELL_W + IND_CELL_W / 2);
    xs.add(1 * IND_CELL_W + IND_CELL_W / 2 + 32);
    for (let col = 3; col < diagram.gridCols; col++) {
      xs.add(col * IND_CELL_W + IND_CELL_W / 2);
      xs.add(col * IND_CELL_W + IND_CELL_W / 2 + 32);
    }
    for (const w of diagram.wires) {
      if (w.from.kind === 'busbar') xs.add(w.from.tapX);
      if (w.to.kind === 'busbar') xs.add(w.to.tapX);
    }
    return Array.from(xs).sort((a, b) => a - b);
  }, [diagram.gridCols, diagram.wires]);

  const runSimulationStep = (
    nextDiag: IndustrialDiagramModel,
    stateToUse: IndustrialSimulationState,
    dtSec = 0
  ) => {
    const stepped = stepIndustrialSimulation(nextDiag, stateToUse, dtSec);
    setSimState(stepped.nextState);
    setSimResult(stepped.result);
    return stepped;
  };

  const applyDiagramAndStep = (nextDiag: IndustrialDiagramModel, dtSec = 0) => {
    setDiagram(nextDiag);
    runSimulationStep(nextDiag, simState, dtSec);
  };

  // Konversi koordinat client pointer -> SVG world point
  const clientToSvg = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const res = pt.matrixTransform(ctm.inverse());
    return { x: res.x, y: res.y };
  };

  // Aksi Zoom & Pan
  const handleZoom = (factor: number) => {
    setViewBox((prev) => {
      const nextW = Math.max(SVG_W / 2.2, Math.min(SVG_W * 1.35, prev.w / factor));
      const nextH = nextW * (SVG_H / SVG_W);
      const cx = prev.x + prev.w / 2;
      const cy = prev.y + prev.h / 2;
      return {
        x: cx - nextW / 2,
        y: cy - nextH / 2,
        w: nextW,
        h: nextH,
      };
    });
  };

  const handleResetView = () => {
    setViewBox({ x: 0, y: 0, w: SVG_W, h: SVG_H });
  };

  // Aksi Kontrol Simulasi Langsung
  const handleToggleMcbOrSonoff = (compId: string) => {
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) => {
        if (c.id !== compId) return c;
        const curr = c.type === 'sonoff_relay' ? Boolean(c.isOn) : c.isOn !== false;
        return { ...c, isOn: !curr };
      }),
    };
    applyDiagramAndStep(nextDiag, 0);
  };

  const handleToggleTorTrip = (tag: string) => {
    const currentlyTripped = diagram.components.some(
      (c) =>
        (c.type === 'tor_power' || c.type === 'tor_nc' || c.type === 'tor_no') &&
        (c.deviceTag ?? c.label) === tag &&
        c.isTripped
    );
    const nextTripped = !currentlyTripped;
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        (c.type === 'tor_power' || c.type === 'tor_nc' || c.type === 'tor_no') &&
        (c.deviceTag ?? c.label) === tag
          ? { ...c, isTripped: nextTripped }
          : c
      ),
    };
    applyDiagramAndStep(nextDiag, 0);
  };

  const handlePulseButton = (compId: string) => {
    const pressed: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === compId ? { ...c, isPressed: true } : c
      ),
    };
    const mid = stepIndustrialSimulation(pressed, simState, 0);

    const released: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === compId ? { ...c, isPressed: false } : c
      ),
    };
    setDiagram(released);
    runSimulationStep(released, mid.nextState, 0);
  };

  const handleToggleHoldButton = (compId: string) => {
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === compId ? { ...c, isPressed: !Boolean(c.isPressed) } : c
      ),
    };
    applyDiagramAndStep(nextDiag, 0);
  };

  const handleAdvanceTimer = (dtSec: number) => {
    runSimulationStep(diagram, simState, dtSec);
  };

  const handleCompleteTimers = () => {
    const maxDelay = Math.max(
      1,
      ...diagram.components
        .filter((c) => c.type === 'timer_coil')
        .map((c) => c.delaySec ?? 10)
    );
    runSimulationStep(diagram, simState, maxDelay);
  };

  const handleResetSim = () => {
    const resetDiag: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) => {
        if (c.type === 'pb_start' || c.type === 'pb_stop') return { ...c, isPressed: false };
        if (c.type === 'tor_power' || c.type === 'tor_nc' || c.type === 'tor_no') {
          return { ...c, isTripped: false };
        }
        return c;
      }),
    };
    setDiagram(resetDiag);
    runSimulationStep(resetDiag, createInitialIndustrialSimState(), 0);
    setActionHint('Simulasi kontrol-daya direset ke kondisi siaga awal.');
  };

  const handleLoadTemplate = (templateId: string) => {
    const tpl = INDUSTRIAL_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const cloned = cloneIndDiagram(tpl.diagram);
    const fresh = createInitialIndustrialSimState();
    const stepped = stepIndustrialSimulation(cloned, fresh, 0);
    setDiagram(cloned);
    setSimState(stepped.nextState);
    setSimResult(stepped.result);
    setSelectedCompId(cloned.components[0]?.id ?? null);
    setSelectedWireId(null);
    setWireStart(null);
    setPendingType(null);
    setMode('select');
    setActionHint(null);
    handleResetView();
  };

  const handleSave = () => {
    onSaveHistory({
      category: 'circuit_industrial',
      moduleTitle: 'Skematik Kontrol & Daya (3-Fasa)',
      title: `${simResult.statusLabel} (${diagram.components.length} komponen, ${diagram.wires.length} kabel)`,
      summary: simResult.headline,
      payload: {
        schema: 'industrial_v1',
        gridCols: diagram.gridCols,
        gridRows: diagram.gridRows,
        powerCols: diagram.powerCols,
        components: diagram.components,
        wires: diagram.wires,
      },
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  // Interaksi Grid, Busbar, dan Pin Tap-to-Connect
  const isCellOccupied = (gx: number, gy: number, ignoreId?: string) =>
    diagram.components.some((c) => c.gridX === gx && c.gridY === gy && c.id !== ignoreId);

  const handleGridTap = (gx: number, gy: number) => {
    if (pendingType) {
      if (isCellOccupied(gx, gy)) {
        setActionHint('Sel kisi tersebut sudah terisi komponen. Pilih sel lain.');
        return;
      }
      const created = createDefaultIndustrialComponent(pendingType, gx, gy, diagram.components);
      const nextDiag: IndustrialDiagramModel = {
        ...diagram,
        components: [...diagram.components, created],
      };
      setPendingType(null);
      setMode('select');
      setSelectedCompId(created.id);
      setSelectedWireId(null);
      setActionHint(null);
      applyDiagramAndStep(nextDiag, 0);
      return;
    }

    if (mode === 'move' && selectedCompId) {
      if (isCellOccupied(gx, gy, selectedCompId)) {
        setActionHint('Sel tujuan sudah ditempati komponen lain.');
        return;
      }
      const nextDiag: IndustrialDiagramModel = {
        ...diagram,
        components: diagram.components.map((c) =>
          c.id === selectedCompId ? { ...c, gridX: gx, gridY: gy } : c
        ),
      };
      setMode('select');
      setActionHint(null);
      applyDiagramAndStep(nextDiag, 0);
      return;
    }

    if (wireStart) {
      setWireStart(null);
      setActionHint(null);
      return;
    }

    setSelectedCompId(null);
    setSelectedWireId(null);
  };

  const completeWireConnection = (targetEp: IndustrialEndpoint) => {
    if (!wireStart) {
      setWireStart(targetEp);
      setMode('wire');
      setSelectedWireId(null);
      const startDesc =
        targetEp.kind === 'busbar'
          ? `Busbar ${targetEp.rail}`
          : `${compMap.get(targetEp.componentId)?.label ?? ''} (${targetEp.pinId})`;
      setActionHint(`Pin asal: ${startDesc}. Ketuk pin tujuan atau busbar untuk menyambungkan.`);
      return;
    }

    if (sameEndpoint(wireStart, targetEp)) {
      setWireStart(null);
      setActionHint(null);
      return;
    }

    const exists = diagram.wires.some(
      (w) =>
        (sameEndpoint(w.from, wireStart) && sameEndpoint(w.to, targetEp)) ||
        (sameEndpoint(w.from, targetEp) && sameEndpoint(w.to, wireStart))
    );

    if (exists) {
      setWireStart(null);
      setActionHint('Kabel pada pasangan terminal tersebut sudah terpasang.');
      return;
    }

    const newWire: IndustrialWire = {
      id: `iw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: wireStart,
      to: targetEp,
    };
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      wires: [...diagram.wires, newWire],
    };
    setWireStart(null);
    setSelectedWireId(newWire.id);
    setActionHint(null);
    applyDiagramAndStep(nextDiag, 0);
  };

  const handleBusbarTap = (e: React.PointerEvent, rail: IndustrialRail, presetX?: number) => {
    e.stopPropagation();
    if (mode === 'pan') return;
    let tapX = presetX;
    if (tapX === undefined) {
      const pt = clientToSvg(e.clientX, e.clientY);
      if (!pt) return;
      tapX = Math.max(40, Math.min(SVG_W - 24, Math.round(pt.x / 16) * 16));
    }
    completeWireConnection({ kind: 'busbar', rail, tapX });
  };

  const handlePinTap = (e: React.SyntheticEvent, compId: string, pinId: string) => {
    e.stopPropagation();
    if (mode === 'pan') return;
    completeWireConnection({ kind: 'pin', componentId: compId, pinId });
  };

  // Drag komponen atau Pan kanvas
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (mode === 'pan') {
      e.currentTarget.setPointerCapture(e.pointerId);
      panRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: viewBox.x,
        origY: viewBox.y,
      };
    }
  };

  const handleCompPointerDown = (e: React.PointerEvent, comp: IndustrialComponent) => {
    if (mode === 'pan') return;
    e.stopPropagation();
    if (pendingType || mode === 'wire' || wireStart) return;
    setSelectedCompId(comp.id);
    setSelectedWireId(null);
    dragCompRef.current = {
      compId: comp.id,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (panRef.current && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dxSvg = ((e.clientX - panRef.current.startClientX) / rect.width) * viewBox.w;
      const dySvg = ((e.clientY - panRef.current.startClientY) / rect.height) * viewBox.h;
      setViewBox((prev) => ({
        ...prev,
        x: Math.max(-160, Math.min(SVG_W - 160, panRef.current!.origX - dxSvg)),
        y: Math.max(-100, Math.min(SVG_H - 120, panRef.current!.origY - dySvg)),
      }));
      return;
    }

    if (dragCompRef.current) {
      const dist = Math.hypot(
        e.clientX - dragCompRef.current.startX,
        e.clientY - dragCompRef.current.startY
      );
      if (dist > 10) {
        dragCompRef.current.moved = true;
        const pt = clientToSvg(e.clientX, e.clientY);
        if (!pt) return;
        const gx = Math.max(0, Math.min(diagram.gridCols - 1, Math.floor(pt.x / IND_CELL_W)));
        const gy = Math.max(
          0,
          Math.min(diagram.gridRows - 1, Math.floor((pt.y - IND_BUSBAR_HEIGHT) / IND_CELL_H))
        );
        const targetId = dragCompRef.current.compId;
        if (!isCellOccupied(gx, gy, targetId)) {
          setDiagram((prev) => ({
            ...prev,
            components: prev.components.map((c) =>
              c.id === targetId ? { ...c, gridX: gx, gridY: gy } : c
            ),
          }));
        }
      }
    }
  };

  const handleSvgPointerUp = () => {
    panRef.current = null;
    if (dragCompRef.current?.moved) {
      runSimulationStep(diagram, simState, 0);
    }
    dragCompRef.current = null;
  };

  const handleDeleteSelectedComp = () => {
    if (!selectedComp) return;
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.filter((c) => c.id !== selectedComp.id),
      wires: diagram.wires.filter(
        (w) =>
          !(w.from.kind === 'pin' && w.from.componentId === selectedComp.id) &&
          !(w.to.kind === 'pin' && w.to.componentId === selectedComp.id)
      ),
    };
    setSelectedCompId(null);
    applyDiagramAndStep(nextDiag, 0);
  };

  const handleDeleteSelectedWire = () => {
    if (!selectedWire) return;
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      wires: diagram.wires.filter((w) => w.id !== selectedWire.id),
    };
    setSelectedWireId(null);
    applyDiagramAndStep(nextDiag, 0);
  };

  const handleRotateSelected = () => {
    if (!selectedComp || isThreePhaseComponent(selectedComp.type)) return;
    const nextOri = ((selectedComp.orientation + 90) % 360) as IndustrialOrientation;
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === selectedComp.id ? { ...c, orientation: nextOri } : c
      ),
    };
    applyDiagramAndStep(nextDiag, 0);
  };

  const updateSelectedField = (patch: Partial<IndustrialComponent>) => {
    if (!selectedComp) return;
    const nextDiag: IndustrialDiagramModel = {
      ...diagram,
      components: diagram.components.map((c) =>
        c.id === selectedComp.id ? { ...c, ...patch } : c
      ),
    };
    applyDiagramAndStep(nextDiag, 0);
  };

  const bannerTone =
    simResult.status === 'short_circuit' || simResult.status === 'fault'
      ? {
          box: 'border-rose-300 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/30',
          title: 'text-rose-800 dark:text-rose-300',
          icon: <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />,
        }
      : simResult.status === 'tripped'
        ? {
            box: 'border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/30',
            title: 'text-amber-800 dark:text-amber-300',
            icon: <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />,
          }
        : simResult.status === 'running'
          ? {
              box: 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/85 dark:bg-emerald-950/30',
              title: 'text-emerald-800 dark:text-emerald-300',
              icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />,
            }
          : {
              box: 'border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/60',
              title: 'text-slate-800 dark:text-slate-200',
              icon: <AlertTriangle className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />,
            };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
            Skematik Kontrol & Daya Industri · Busbar R / S / T / N · 3-Fasa
          </p>
          <h2 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            Diagram Kontrol & Daya (DOL, TOR, Timer, Sonoff, Motor 3P)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetSim}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Simulasi</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
            <span>{savedNotice ? 'Tersimpan' : 'Simpan Skematik'}</span>
          </button>
        </div>
      </div>

      {/* Pilihan Template Cepat */}
      <section className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Template Rangkaian Industri Siap Uji
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Sisi Kiri = Jalur Daya (3-Fasa) · Sisi Kanan = Jalur Kontrol (1-Fasa)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {INDUSTRIAL_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleLoadTemplate(tpl.id)}
              title={tpl.description}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:border-sky-500 dark:hover:border-sky-400 hover:bg-sky-50/70 dark:hover:bg-sky-950/30 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              {tpl.name}
            </button>
          ))}
        </div>
      </section>

      {/* Split Workspace: Kiri Kanvas + Kontrol Simulasi, Kanan Palette & Inspektor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-4">
          {/* Bar Mode Navigasi Sentuh HP + Pan/Zoom */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMode('select');
                  setPendingType(null);
                  setWireStart(null);
                  setActionHint(null);
                }}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  mode === 'select' && !pendingType
                    ? 'bg-slate-900 dark:bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <MousePointerClick className="w-4 h-4" />
                <span>Pilih / Geser</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('pan');
                  setPendingType(null);
                  setWireStart(null);
                  setActionHint('Mode Pan aktif: seret area kanvas untuk menggeser tampilan.');
                }}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  mode === 'pan'
                    ? 'bg-slate-900 dark:bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Hand className="w-4 h-4" />
                <span>Pan Kanvas</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('wire');
                  setPendingType(null);
                  setWireStart(null);
                  setActionHint('Mode Sambung Pin: ketuk busbar R/S/T/N atau pin asal, lalu pin tujuan.');
                }}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  mode === 'wire'
                    ? 'bg-sky-700 dark:bg-sky-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Cable className="w-4 h-4" />
                <span>Hubungkan Pin</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!selectedCompId) {
                    setActionHint('Pilih komponen terlebih dahulu lalu ketuk sel kisi tujuan.');
                    return;
                  }
                  setMode('move');
                  setPendingType(null);
                  setWireStart(null);
                  setActionHint('Ketuk sel kisi tujuan untuk memindahkan komponen terpilih.');
                }}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  mode === 'move'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Move className="w-4 h-4" />
                <span>Pindah Sel</span>
              </button>
            </div>

            {/* Kontrol Zoom Kanvas */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleZoom(1 / 1.2)}
                aria-label="Perkecil kanvas"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 px-1.5 min-w-[46px] text-center">
                {zoomRatio}%
              </span>
              <button
                type="button"
                onClick={() => handleZoom(1.2)}
                aria-label="Perbesar kanvas"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetView}
                className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Pas</span>
              </button>
            </div>
          </div>

          {actionHint && (
            <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/30 px-4 py-2.5 text-xs text-sky-900 dark:text-sky-200 flex items-center justify-between gap-3">
              <span>{actionHint}</span>
              <button
                type="button"
                onClick={() => {
                  setActionHint(null);
                  setPendingType(null);
                  setWireStart(null);
                  if (mode === 'move') setMode('select');
                }}
                className="font-semibold underline shrink-0"
              >
                Batal
              </button>
            </div>
          )}

          {/* KANVAS SKEMATIK SVG INDUSTRI (BUSBAR R/S/T/N + DAYA KIRI + KONTROL KANAN) */}
          <div className="bg-white dark:bg-[#0D131D] border border-slate-200 dark:border-slate-800 rounded-2xl p-2 sm:p-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                Jalur Solid: Fasa R / S / T & Kontrol · Garis Putus-putus: Netral (N) & PE
              </span>
              <span className="font-mono">
                {diagram.components.length} komponen · {diagram.wires.length} kabel
              </span>
            </div>

            <div className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D15]">
              <svg
                ref={svgRef}
                viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
                onPointerDown={handleSvgPointerDown}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
                className={`w-full h-auto max-h-[620px] select-none touch-none ${
                  mode === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                }`}
                role="img"
                aria-label="Kanvas skematik kontrol dan daya industri"
              >
                {/* Latar Belakang Zona Daya (Kiri) & Zona Kontrol (Kanan) */}
                <rect
                  x={0}
                  y={IND_BUSBAR_HEIGHT}
                  width={diagram.powerCols * IND_CELL_W}
                  height={diagram.gridRows * IND_CELL_H}
                  className="fill-amber-50/40 dark:fill-amber-950/10"
                />
                <rect
                  x={diagram.powerCols * IND_CELL_W}
                  y={IND_BUSBAR_HEIGHT}
                  width={(diagram.gridCols - diagram.powerCols) * IND_CELL_W}
                  height={diagram.gridRows * IND_CELL_H}
                  className="fill-sky-50/30 dark:fill-sky-950/10"
                />

                {/* Label Zona Daya & Kontrol */}
                <text
                  x={(diagram.powerCols * IND_CELL_W) / 2}
                  y={IND_BUSBAR_HEIGHT + 14}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  className="fill-amber-700 dark:fill-amber-400"
                >
                  JALUR DAYA (3-FASA)
                </text>
                <text
                  x={
                    diagram.powerCols * IND_CELL_W +
                    ((diagram.gridCols - diagram.powerCols) * IND_CELL_W) / 2
                  }
                  y={IND_BUSBAR_HEIGHT + 14}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  className="fill-sky-700 dark:fill-sky-400"
                >
                  JALUR KONTROL & OTOMASI (1-FASA)
                </text>

                {/* Garis pemisah vertikal Daya vs Kontrol */}
                <line
                  x1={diagram.powerCols * IND_CELL_W}
                  y1={IND_BUSBAR_HEIGHT}
                  x2={diagram.powerCols * IND_CELL_W}
                  y2={SVG_H - 26}
                  strokeDasharray="6 4"
                  strokeWidth={1.5}
                  className="stroke-slate-300 dark:stroke-slate-700"
                />

                {/* Kisi Snap-to-Grid */}
                {Array.from({ length: diagram.gridRows }).map((_, gy) =>
                  Array.from({ length: diagram.gridCols }).map((__, gx) => {
                    const cellX = gx * IND_CELL_W;
                    const cellY = IND_BUSBAR_HEIGHT + gy * IND_CELL_H;
                    const occupied = isCellOccupied(gx, gy);
                    const highlightCell = Boolean(pendingType || mode === 'move') && !occupied;
                    return (
                      <g key={`cell_${gx}_${gy}`}>
                        <rect
                          x={cellX}
                          y={cellY}
                          width={IND_CELL_W}
                          height={IND_CELL_H}
                          onClick={() => handleGridTap(gx, gy)}
                          className={`transition-colors ${
                            highlightCell
                              ? 'fill-sky-500/10 hover:fill-sky-500/20 stroke-sky-400/50 cursor-pointer'
                              : 'fill-transparent stroke-slate-200/70 dark:stroke-slate-800/70'
                          }`}
                          strokeWidth={1}
                        />
                        <circle
                          cx={cellX + IND_CELL_W / 2}
                          cy={cellY + IND_CELL_H / 2}
                          r={1.5}
                          className="fill-slate-300 dark:fill-slate-700 pointer-events-none"
                        />
                      </g>
                    );
                  })
                )}

                {/* BUSBAR SUMBER DI BAGIAN ATAS (R, S, T solid; N dashed) */}
                <rect
                  x={0}
                  y={0}
                  width={SVG_W}
                  height={IND_BUSBAR_HEIGHT}
                  className="fill-white/80 dark:fill-[#111826]/90"
                />
                {BUSBAR_RAILS.map((bar) => (
                  <g key={bar.rail}>
                    <text
                      x={10}
                      y={bar.y + 4}
                      fontSize={11}
                      fontWeight={700}
                      fontFamily="var(--font-mono)"
                      fill={bar.colorLight}
                    >
                      {bar.rail}
                    </text>
                    {/* Area sentuh lebar pada garis busbar */}
                    <line
                      x1={34}
                      y1={bar.y}
                      x2={SVG_W - 16}
                      y2={bar.y}
                      stroke="transparent"
                      strokeWidth={18}
                      onPointerDown={(e) => handleBusbarTap(e, bar.rail)}
                      className={mode === 'wire' || wireStart ? 'cursor-crosshair' : 'cursor-pointer'}
                    />
                    <line
                      x1={34}
                      y1={bar.y}
                      x2={SVG_W - 16}
                      y2={bar.y}
                      stroke={bar.colorLight}
                      strokeWidth={bar.dashed ? 2.5 : 3.2}
                      strokeDasharray={bar.dashed ? '8 5' : undefined}
                      className="pointer-events-none"
                    />
                    {/* Titik node sambung pada busbar */}
                    {busbarTapAnchors.map((tx) => {
                      const isOrigin =
                        wireStart?.kind === 'busbar' &&
                        wireStart.rail === bar.rail &&
                        Math.abs(wireStart.tapX - tx) < 4;
                      const isConnectedHere = diagram.wires.some(
                        (w) =>
                          (w.from.kind === 'busbar' &&
                            w.from.rail === bar.rail &&
                            Math.abs(w.from.tapX - tx) < 4) ||
                          (w.to.kind === 'busbar' &&
                            w.to.rail === bar.rail &&
                            Math.abs(w.to.tapX - tx) < 4)
                      );
                      const showNode =
                        isConnectedHere || isOrigin || mode === 'wire' || wireStart !== null;
                      if (!showNode) return null;
                      return (
                        <g
                          key={`tap_${bar.rail}_${tx}`}
                          onPointerDown={(e) => handleBusbarTap(e, bar.rail, tx)}
                          className="cursor-pointer"
                        >
                          <circle cx={tx} cy={bar.y} r={11} fill="transparent" />
                          <circle
                            cx={tx}
                            cy={bar.y}
                            r={isOrigin ? 5.5 : isConnectedHere ? 4 : 3.2}
                            fill={isOrigin ? '#0ea5e9' : bar.colorLight}
                            className="stroke-white dark:stroke-slate-900"
                            strokeWidth={1.5}
                          />
                        </g>
                      );
                    })}
                  </g>
                ))}

                {/* Rel PE (Protective Earth) di bagian bawah untuk motor 3-fasa */}
                <g>
                  <text
                    x={10}
                    y={getBusbarY('PE') + 4}
                    fontSize={10}
                    fontWeight={700}
                    fontFamily="var(--font-mono)"
                    className="fill-emerald-700 dark:fill-emerald-400"
                  >
                    PE
                  </text>
                  <line
                    x1={34}
                    y1={getBusbarY('PE')}
                    x2={diagram.powerCols * IND_CELL_W - 12}
                    y2={getBusbarY('PE')}
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    onPointerDown={(e) => handleBusbarTap(e, 'PE')}
                    className="cursor-pointer"
                  />
                </g>

                {/* LAPISAN KABEL PENGHUBUNG */}
                {diagram.wires.map((w) => {
                  const p1 = getEndpointCanvasPosition(w.from, compMap);
                  const p2 = getEndpointCanvasPosition(w.to, compMap);
                  if (!p1 || !p2) return null;

                  const ws = simResult.wireStatuses[w.id];
                  const isShorted = ws?.isShorted;
                  const isActive = ws?.isEnergized;
                  const isNeutral = ws?.isNeutralReturn;
                  const isSelected = selectedWireId === w.id;

                  let stroke = '#64748b';
                  if (isShorted) stroke = '#ef4444';
                  else if (isNeutral) stroke = '#0891b2';
                  else if (isActive) {
                    if (ws?.phase === 'R') stroke = '#e11d48';
                    else if (ws?.phase === 'S') stroke = '#d97706';
                    else if (ws?.phase === 'T') stroke = '#0284c7';
                    else stroke = '#10b981';
                  }

                  const points = buildIndustrialWirePath(p1, p2, w.from, w.to);

                  return (
                    <g
                      key={w.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (mode === 'pan') return;
                        setSelectedWireId(w.id);
                        setSelectedCompId(null);
                      }}
                      className="cursor-pointer"
                    >
                      <polyline
                        points={points}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={16}
                        strokeLinejoin="round"
                      />
                      {(isActive || isShorted || isSelected) && (
                        <polyline
                          points={points}
                          fill="none"
                          stroke={isSelected ? '#38bdf8' : stroke}
                          strokeOpacity={0.28}
                          strokeWidth={7}
                          strokeLinejoin="round"
                        />
                      )}
                      <polyline
                        points={points}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isSelected ? 3.5 : isActive || isShorted ? 3 : 2}
                        strokeDasharray={isNeutral ? '7 4' : undefined}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}

                {/* KOMPONEN BERPIN & SIMBOL INDUSTRI */}
                {diagram.components.map((comp) => {
                  const { cx, cy } = getComponentCenter(comp);
                  const isSelected = selectedCompId === comp.id;
                  const cs = simResult.componentStatuses[comp.id];
                  const pins = getIndustrialPins(comp);
                  const is3P = isThreePhaseComponent(comp.type);
                  const rot = is3P ? 0 : comp.orientation;

                  const closed = cs?.isContactClosed ?? false;
                  const energized = cs?.isEnergized ?? false;
                  const isTripped = Boolean(comp.isTripped) || (comp.deviceTag ? simResult.trippedTors.includes(comp.deviceTag) : false);

                  return (
                    <g key={comp.id}>
                      {/* Frame Seleksi Komponen */}
                      <g
                        transform={`translate(${cx}, ${cy}) rotate(${rot})`}
                        onPointerDown={(e) => handleCompPointerDown(e, comp)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (mode !== 'pan') {
                            setSelectedCompId(comp.id);
                            setSelectedWireId(null);
                          }
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={is3P ? -48 : -36}
                          y={-32}
                          width={is3P ? 96 : 72}
                          height={64}
                          rx={10}
                          className={`${
                            isSelected
                              ? 'fill-sky-500/12 stroke-sky-500'
                              : energized
                                ? 'fill-emerald-500/8 stroke-emerald-500/50'
                                : 'fill-white/90 dark:fill-slate-900/90 stroke-slate-300/80 dark:stroke-slate-700'
                          }`}
                          strokeWidth={isSelected ? 2 : 1.2}
                        />

                        {/* Simbol khusus per tipe komponen */}
                        {comp.type === 'mcb_3p' && (
                          <g>
                            {[-32, 0, 32].map((px) => (
                              <g key={px}>
                                <line x1={px} y1={-32} x2={px} y2={-12} stroke="#475569" strokeWidth={2} />
                                <line x1={px} y1={12} x2={px} y2={32} stroke="#475569" strokeWidth={2} />
                                <line
                                  x1={px}
                                  y1={12}
                                  x2={comp.isOn !== false ? px : px + 11}
                                  y2={-12}
                                  stroke={comp.isOn !== false ? '#059669' : '#dc2626'}
                                  strokeWidth={2.8}
                                  strokeLinecap="round"
                                />
                              </g>
                            ))}
                            <line
                              x1={-36}
                              y1={0}
                              x2={36}
                              y2={0}
                              stroke="#64748b"
                              strokeDasharray="3 2"
                              strokeWidth={1.3}
                            />
                            <text x={-44} y={4} fontSize={9} fontWeight={700} className="fill-slate-700 dark:fill-slate-200">
                              {comp.label}
                            </text>
                            <text x={36} y={4} fontSize={8} fontWeight={700} fill={comp.isOn !== false ? '#059669' : '#dc2626'}>
                              {comp.isOn !== false ? 'ON' : 'OFF'}
                            </text>
                          </g>
                        )}

                        {comp.type === 'mcb_1p' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-12} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={12} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            <line
                              x1={0}
                              y1={12}
                              x2={comp.isOn !== false ? 0 : 14}
                              y2={-12}
                              stroke={comp.isOn !== false ? '#059669' : '#dc2626'}
                              strokeWidth={3}
                              strokeLinecap="round"
                            />
                            <text x={-30} y={4} fontSize={9.5} fontWeight={700} className="fill-slate-800 dark:fill-slate-100">
                              {comp.label}
                            </text>
                            <text x={14} y={4} fontSize={8.5} fontWeight={700} fill={comp.isOn !== false ? '#059669' : '#dc2626'}>
                              {comp.isOn !== false ? 'ON' : 'OFF'}
                            </text>
                          </g>
                        )}

                        {comp.type === 'contactor_main' && (
                          <g>
                            {[-32, 0, 32].map((px) => (
                              <g key={px}>
                                <line x1={px} y1={-32} x2={px} y2={-11} stroke="#475569" strokeWidth={2} />
                                <line x1={px} y1={11} x2={px} y2={32} stroke="#475569" strokeWidth={2} />
                                <line
                                  x1={px}
                                  y1={11}
                                  x2={closed ? px : px + 11}
                                  y2={-11}
                                  stroke={closed ? '#0284c7' : '#64748b'}
                                  strokeWidth={2.8}
                                  strokeLinecap="round"
                                />
                              </g>
                            ))}
                            <line x1={-34} y1={0} x2={34} y2={0} stroke="#0284c7" strokeDasharray="3 2" strokeWidth={1.3} />
                            <text x={-44} y={4} fontSize={9.5} fontWeight={700} className="fill-sky-700 dark:fill-sky-300">
                              {comp.deviceTag ?? comp.label}
                            </text>
                          </g>
                        )}

                        {comp.type === 'contactor_aux' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-11} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={11} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            {comp.contactKind === 'nc' && (
                              <line x1={-6} y1={-11} x2={7} y2={-11} stroke="#475569" strokeWidth={2} />
                            )}
                            <line
                              x1={0}
                              y1={11}
                              x2={closed ? 0 : 14}
                              y2={-11}
                              stroke={closed ? '#0284c7' : '#64748b'}
                              strokeWidth={3}
                              strokeLinecap="round"
                            />
                            <text x={-30} y={4} fontSize={9.5} fontWeight={700} className="fill-sky-700 dark:fill-sky-300">
                              {comp.deviceTag ?? comp.label}
                            </text>
                            <text x={14} y={4} fontSize={8} fontWeight={600} className="fill-slate-500 dark:fill-slate-400">
                              {comp.contactKind === 'nc' ? 'NC' : 'NO'}
                            </text>
                          </g>
                        )}

                        {comp.type === 'contactor_coil' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-16} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={16} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            <rect
                              x={-20}
                              y={-16}
                              width={40}
                              height={32}
                              rx={4}
                              fill={energized ? '#10b981' : 'transparent'}
                              fillOpacity={energized ? 0.25 : 0}
                              stroke={energized ? '#059669' : '#475569'}
                              strokeWidth={2.2}
                            />
                            <text
                              x={0}
                              y={4}
                              textAnchor="middle"
                              fontSize={12}
                              fontWeight={800}
                              className={energized ? 'fill-emerald-700 dark:fill-emerald-300' : 'fill-slate-800 dark:fill-slate-100'}
                            >
                              {comp.deviceTag ?? comp.label}
                            </text>
                          </g>
                        )}

                        {comp.type === 'tor_power' && (
                          <g>
                            {[-32, 0, 32].map((px) => (
                              <g key={px}>
                                <path
                                  d={`M ${px} -32 L ${px} -10 L ${px - 6} -6 L ${px + 6} 6 L ${px} 10 L ${px} 32`}
                                  fill="none"
                                  stroke={isTripped ? '#dc2626' : '#d97706'}
                                  strokeWidth={2.2}
                                  strokeLinejoin="round"
                                />
                              </g>
                            ))}
                            <text x={-45} y={4} fontSize={9} fontWeight={700} fill={isTripped ? '#dc2626' : '#b45309'}>
                              {comp.deviceTag ?? comp.label}
                            </text>
                            <text x={18} y={24} fontSize={7.5} fontWeight={700} fill={isTripped ? '#dc2626' : '#64748b'}>
                              {isTripped ? 'TRIP' : 'TOR'}
                            </text>
                          </g>
                        )}

                        {(comp.type === 'tor_nc' || comp.type === 'tor_no') && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-11} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={11} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            {comp.type === 'tor_nc' && (
                              <line x1={-6} y1={-11} x2={7} y2={-11} stroke="#475569" strokeWidth={2} />
                            )}
                            <line
                              x1={0}
                              y1={11}
                              x2={closed ? 0 : 14}
                              y2={-11}
                              stroke={isTripped ? '#dc2626' : closed ? '#059669' : '#64748b'}
                              strokeWidth={2.8}
                              strokeLinecap="round"
                            />
                            <text x={-32} y={4} fontSize={9} fontWeight={700} fill={isTripped ? '#dc2626' : '#b45309'}>
                              {comp.deviceTag ?? comp.label}
                            </text>
                            <text x={13} y={4} fontSize={7.5} fontWeight={700} fill={isTripped ? '#dc2626' : '#64748b'}>
                              {isTripped ? 'TRIP' : comp.type === 'tor_nc' ? 'NC' : 'NO'}
                            </text>
                          </g>
                        )}

                        {comp.type === 'pb_stop' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-11} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={11} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            <line x1={-6} y1={-11} x2={7} y2={-11} stroke="#475569" strokeWidth={2} />
                            <line
                              x1={0}
                              y1={11}
                              x2={comp.isPressed ? 14 : 0}
                              y2={-11}
                              stroke="#dc2626"
                              strokeWidth={3}
                              strokeLinecap="round"
                            />
                            <text x={-31} y={4} fontSize={9.5} fontWeight={700} fill="#dc2626">
                              {comp.label}
                            </text>
                            <text x={13} y={4} fontSize={7.5} fontWeight={600} className="fill-slate-500">
                              STOP
                            </text>
                          </g>
                        )}

                        {comp.type === 'pb_start' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-11} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={11} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            <line
                              x1={0}
                              y1={11}
                              x2={comp.isPressed ? 0 : 14}
                              y2={-11}
                              stroke="#059669"
                              strokeWidth={3}
                              strokeLinecap="round"
                            />
                            <text x={-31} y={4} fontSize={9.5} fontWeight={700} fill="#059669">
                              {comp.label}
                            </text>
                            <text x={11} y={4} fontSize={7.5} fontWeight={600} className="fill-slate-500">
                              START
                            </text>
                          </g>
                        )}

                        {comp.type === 'timer_coil' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-18} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={18} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            <rect
                              x={-28}
                              y={-18}
                              width={56}
                              height={36}
                              rx={5}
                              fill={
                                cs?.timerPhase === 'timeout'
                                  ? '#10b981'
                                  : cs?.timerPhase === 'counting'
                                    ? '#f59e0b'
                                    : 'transparent'
                              }
                              fillOpacity={
                                cs?.timerPhase === 'timeout' || cs?.timerPhase === 'counting' ? 0.2 : 0
                              }
                              stroke={
                                cs?.timerPhase === 'timeout'
                                  ? '#059669'
                                  : cs?.timerPhase === 'counting'
                                    ? '#d97706'
                                    : '#475569'
                              }
                              strokeWidth={2}
                            />
                            <text
                              x={0}
                              y={-2}
                              textAnchor="middle"
                              fontSize={10}
                              fontWeight={800}
                              className="fill-slate-800 dark:fill-slate-100"
                            >
                              {comp.deviceTag ?? comp.label}
                            </text>
                            <text
                              x={0}
                              y={10}
                              textAnchor="middle"
                              fontSize={8}
                              fontWeight={700}
                              fill={cs?.timerPhase === 'timeout' ? '#059669' : '#d97706'}
                            >
                              {`${comp.delaySec ?? 10} DETIK`}
                            </text>
                          </g>
                        )}

                        {comp.type === 'timer_contact' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-11} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={11} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            <path d="M -8 -2 A 8 8 0 0 1 -8 10" fill="none" stroke="#d97706" strokeWidth={1.6} />
                            <line
                              x1={0}
                              y1={11}
                              x2={closed ? 0 : 14}
                              y2={-11}
                              stroke={closed ? '#059669' : '#d97706'}
                              strokeWidth={2.8}
                              strokeLinecap="round"
                            />
                            <text x={-31} y={4} fontSize={9.5} fontWeight={700} fill="#d97706">
                              {comp.deviceTag ?? comp.label}
                            </text>
                            <text x={14} y={4} fontSize={7.5} fontWeight={600} className="fill-slate-500">
                              TON
                            </text>
                          </g>
                        )}

                        {comp.type === 'sonoff_relay' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-16} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={16} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            <rect
                              x={-28}
                              y={-16}
                              width={56}
                              height={32}
                              rx={6}
                              fill={comp.isOn ? '#0284c7' : '#64748b'}
                              fillOpacity={comp.isOn ? 0.16 : 0.08}
                              stroke={comp.isOn ? '#0284c7' : '#64748b'}
                              strokeWidth={1.8}
                            />
                            <text
                              x={0}
                              y={-2}
                              textAnchor="middle"
                              fontSize={8.5}
                              fontWeight={800}
                              fill={comp.isOn ? '#0284c7' : '#64748b'}
                            >
                              {comp.label}
                            </text>
                            <text
                              x={0}
                              y={10}
                              textAnchor="middle"
                              fontSize={8}
                              fontWeight={700}
                              fill={comp.isOn ? '#059669' : '#64748b'}
                            >
                              {comp.isOn ? 'ON' : 'OFF'}
                            </text>
                          </g>
                        )}

                        {comp.type === 'motor_3p' && (
                          <g>
                            <line x1={-32} y1={-32} x2={-32} y2={-16} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={-32} x2={0} y2={-22} stroke="#475569" strokeWidth={2} />
                            <line x1={32} y1={-32} x2={32} y2={-16} stroke="#475569" strokeWidth={2} />
                            <line x1={-44} y1={16} x2={-22} y2={16} stroke="#10b981" strokeWidth={2} />
                            <circle
                              cx={0}
                              cy={6}
                              r={23}
                              fill={energized ? '#10b981' : 'transparent'}
                              fillOpacity={energized ? 0.2 : 0}
                              stroke={energized ? '#059669' : '#475569'}
                              strokeWidth={2.4}
                            />
                            <text
                              x={0}
                              y={5}
                              textAnchor="middle"
                              fontSize={11}
                              fontWeight={800}
                              className={energized ? 'fill-emerald-700 dark:fill-emerald-300' : 'fill-slate-800 dark:fill-slate-100'}
                            >
                              {comp.label}
                            </text>
                            <text
                              x={0}
                              y={17}
                              textAnchor="middle"
                              fontSize={8.5}
                              fontWeight={700}
                              className="fill-slate-500 dark:fill-slate-400"
                            >
                              3~
                            </text>
                          </g>
                        )}

                        {comp.type === 'ac_lamp' && (
                          <g>
                            <line x1={0} y1={-32} x2={0} y2={-16} stroke="#475569" strokeWidth={2} />
                            <line x1={0} y1={16} x2={0} y2={32} stroke="#475569" strokeWidth={2} />
                            {(() => {
                              const cHex =
                                comp.lampColor === 'red'
                                  ? '#ef4444'
                                  : comp.lampColor === 'sky'
                                    ? '#0ea5e9'
                                    : comp.lampColor === 'amber'
                                      ? '#f59e0b'
                                      : '#10b981';
                              return (
                                <>
                                  <circle
                                    cx={0}
                                    cy={0}
                                    r={16}
                                    fill={energized ? cHex : 'transparent'}
                                    fillOpacity={energized ? 0.35 : 0}
                                    stroke={energized ? cHex : '#475569'}
                                    strokeWidth={2.2}
                                  />
                                  <line x1={-11} y1={-11} x2={11} y2={11} stroke={energized ? cHex : '#64748b'} strokeWidth={1.8} />
                                  <line x1={-11} y1={11} x2={11} y2={-11} stroke={energized ? cHex : '#64748b'} strokeWidth={1.8} />
                                  <text x={20} y={4} fontSize={9.5} fontWeight={700} fill={energized ? cHex : '#64748b'}>
                                    {comp.label}
                                  </text>
                                </>
                              );
                            })()}
                          </g>
                        )}
                      </g>

                      {/* Pin Terminal + Nomor Terminal (Selalu besar & mudah diketuk di HP) */}
                      {pins.map((pin) => {
                        const pos = getIndustrialPinPosition(comp, pin.id);
                        const isOrigin =
                          wireStart?.kind === 'pin' &&
                          wireStart.componentId === comp.id &&
                          wireStart.pinId === pin.id;
                        return (
                          <g
                            key={`${comp.id}_${pin.id}`}
                            onPointerDown={(e) => handlePinTap(e, comp.id, pin.id)}
                            className="cursor-crosshair"
                          >
                            <circle cx={pos.x} cy={pos.y} r={14} fill="transparent" />
                            {isOrigin && (
                              <circle
                                cx={pos.x}
                                cy={pos.y}
                                r={9}
                                fill="none"
                                stroke="#0ea5e9"
                                strokeWidth={2}
                              />
                            )}
                            <circle
                              cx={pos.x}
                              cy={pos.y}
                              r={isOrigin ? 5.5 : 4.2}
                              fill={isOrigin ? '#0ea5e9' : '#f8fafc'}
                              stroke={isOrigin ? '#0284c7' : '#475569'}
                              strokeWidth={1.8}
                            />
                            <text
                              x={pos.x + (pin.id === 'PE' ? -10 : 7)}
                              y={pos.y + (pin.dy < 0 ? -4 : 11)}
                              textAnchor={pin.id === 'PE' ? 'end' : 'start'}
                              fontSize={8.5}
                              fontWeight={700}
                              fontFamily="var(--font-mono)"
                              className="fill-slate-600 dark:fill-slate-300 pointer-events-none"
                            >
                              {pin.label}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* PANEL KONTROL UJI SIMULASI LANGSUNG (RAMAH LAYAR SENTUH HP) */}
          <section className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Panel Uji Simulasi Kontrol & Daya
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Waktu simulasi: {simState.simTimeSec.toFixed(1).replace('.', ',')} dtk
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Tombol START & STOP DOL */}
              {(quickControls.starts.length > 0 || quickControls.stops.length > 0) && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Push Button DOL (START NO & STOP NC)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quickControls.starts.map((st) => (
                      <React.Fragment key={st.id}>
                        <button
                          type="button"
                          onClick={() => handlePulseButton(st.id)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Tekan {st.label} (Pulse)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleHoldButton(st.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                            st.isPressed
                              ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {st.isPressed ? `Lepas ${st.label}` : `Tahan ${st.label}`}
                        </button>
                      </React.Fragment>
                    ))}
                    {quickControls.stops.map((sp) => (
                      <React.Fragment key={sp.id}>
                        <button
                          type="button"
                          onClick={() => handlePulseButton(sp.id)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>Tekan {sp.label} (STOP)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleHoldButton(sp.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                            sp.isPressed
                              ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {sp.isPressed ? `Lepas ${sp.label}` : `Tahan ${sp.label}`}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* MCB, TOR Trip & Sonoff */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  MCB Proteksi, Trip TOR & Sonoff Relay
                </div>
                <div className="flex flex-wrap gap-2">
                  {quickControls.mcbs.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleToggleMcbOrSonoff(m.id)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                        m.isOn !== false
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          : 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {m.label} ({m.type === 'mcb_3p' ? '3P' : '1P'}): {m.isOn !== false ? 'ON' : 'OFF'}
                    </button>
                  ))}

                  {quickControls.tors.map((tor) => {
                    const tag = tor.deviceTag ?? tor.label;
                    const tripped = simResult.trippedTors.includes(tag);
                    return (
                      <button
                        key={tor.id}
                        type="button"
                        onClick={() => handleToggleTorTrip(tag)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                          tripped
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{tripped ? `Reset TOR ${tag}` : `Simulasi Trip TOR ${tag}`}</span>
                      </button>
                    );
                  })}

                  {quickControls.sonoffs.map((sn) => (
                    <button
                      key={sn.id}
                      type="button"
                      onClick={() => handleToggleMcbOrSonoff(sn.id)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                        sn.isOn
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      <span>{sn.label}: {sn.isOn ? 'ON' : 'OFF'}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Kontrol Timer */}
            {quickControls.timers.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <TimerIcon className="w-4 h-4" />
                    <span>Simulasi Timer Tertunda</span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs font-mono tabular-nums text-amber-800 dark:text-amber-300">
                    {quickControls.timers.map((t) => {
                      const cs = simResult.componentStatuses[t.id];
                      const phaseText =
                        cs?.timerPhase === 'timeout'
                          ? 'TIMEOUT'
                          : cs?.timerPhase === 'counting'
                            ? `COUNTING ${(cs.timerElapsedSec ?? 0).toFixed(1).replace('.', ',')}/${t.delaySec ?? 10}s`
                            : 'IDLE';
                      return (
                        <span key={t.id}>
                          {t.deviceTag ?? t.label}: {phaseText}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleAdvanceTimer(1)}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>+1 Detik</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdvanceTimer(5)}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap"
                  >
                    +5 Detik
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteTimers}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Selesaikan Delay (Timeout)
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* RINGKASAN STATUS LOGIKA & PERINGATAN */}
          <section className={`border rounded-2xl p-4 sm:p-5 space-y-4 ${bannerTone.box}`}>
            <div className="flex items-start gap-3">
              {bannerTone.icon}
              <div>
                <div className={`text-sm font-bold ${bannerTone.title}`}>
                  {simResult.statusLabel}
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-0.5">
                  {simResult.headline}
                </p>
              </div>
            </div>

            {/* Kartu Ringkasan 4 Subsistem */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Status DOL</div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {simResult.dolHoldingActive
                    ? 'Holding Terkunci'
                    : simResult.activeCoils.length > 0
                      ? `Aktif (${simResult.activeCoils.join(', ')})`
                      : 'Siaga / OFF'}
                </div>
              </div>
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Motor 3-Fasa</div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {simResult.activeMotors.length > 0
                    ? `Berputar (${simResult.activeMotors.join(', ')})`
                    : 'Berhenti'}
                </div>
              </div>
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">TOR (F1)</div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {simResult.trippedTors.length > 0
                    ? `TRIP (${simResult.trippedTors.join(', ')})`
                    : 'Normal (95-96 Tutup)'}
                </div>
              </div>
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Sonoff & Lampu</div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {quickControls.lamps.filter((l) => simResult.componentStatuses[l.id]?.isEnergized).length}{' '}
                  / {quickControls.lamps.length} Nyala
                </div>
              </div>
            </div>

            {simResult.details.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                {simResult.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* KOLOM KANAN: PALETTE SIMBOL INDUSTRI & INSPEKTOR KOMPONEN */}
        <div className="xl:col-span-4 space-y-5">
          {/* Palette Komponen Berpin */}
          <section className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Palette Simbol Industri
              </h3>
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-800">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'power', label: 'Daya' },
                    { id: 'control', label: 'Kontrol' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPaletteGroup(tab.id)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      paletteGroup === tab.id
                        ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2">
              {filteredPalette.map((item) => {
                const active = pendingType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => {
                      if (active) {
                        setPendingType(null);
                        setActionHint(null);
                      } else {
                        setPendingType(item.type);
                        setMode('select');
                        setWireStart(null);
                        setActionHint(`Ketuk sel kisi kosong pada kanvas untuk menaruh ${item.label}.`);
                      }
                    }}
                    className={`min-h-[46px] p-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-100'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </span>
                      <Plus className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Inspektor Komponen & Kabel Terpilih */}
          <section className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Inspektor & Parameter Komponen
            </h3>

            {selectedWire && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Kabel Terpilih
                </div>
                <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                  Status:{' '}
                  {simResult.wireStatuses[selectedWire.id]?.isShorted
                    ? 'SHORT CIRCUIT'
                    : simResult.wireStatuses[selectedWire.id]?.isEnergized
                      ? `Bertegangan (Fasa ${simResult.wireStatuses[selectedWire.id]?.phase})`
                      : simResult.wireStatuses[selectedWire.id]?.isNeutralReturn
                        ? 'Jalur Netral / Return (Dashed)'
                        : 'Tidak Bertegangan'}
                </div>
                <button
                  type="button"
                  onClick={handleDeleteSelectedWire}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus Kabel</span>
                </button>
              </div>
            )}

            {selectedComp ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {selectedComp.label}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      ({selectedComp.gridX}, {selectedComp.gridY})
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {simResult.componentStatuses[selectedComp.id]?.statusText ?? '—'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Label
                    </label>
                    <input
                      type="text"
                      value={selectedComp.label}
                      maxLength={10}
                      onChange={(e) => updateSelectedField({ label: e.target.value })}
                      className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  {(selectedComp.type === 'contactor_coil' ||
                    selectedComp.type === 'contactor_aux' ||
                    selectedComp.type === 'contactor_main' ||
                    selectedComp.type === 'tor_power' ||
                    selectedComp.type === 'tor_nc' ||
                    selectedComp.type === 'tor_no' ||
                    selectedComp.type === 'timer_coil' ||
                    selectedComp.type === 'timer_contact') && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        ID Tautan (Tag)
                      </label>
                      <input
                        type="text"
                        value={selectedComp.deviceTag ?? ''}
                        maxLength={8}
                        onChange={(e) => updateSelectedField({ deviceTag: e.target.value.toUpperCase() })}
                        className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>

                {(selectedComp.type === 'contactor_aux' || selectedComp.type === 'timer_contact') && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateSelectedField({ contactKind: 'no' })}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                        selectedComp.contactKind !== 'nc'
                          ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Kontak NO
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedField({ contactKind: 'nc' })}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                        selectedComp.contactKind === 'nc'
                          ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Kontak NC
                    </button>
                  </div>
                )}

                {selectedComp.type === 'timer_coil' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updateSelectedField({ timerMode: 'on_delay' })}
                        className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                          selectedComp.timerMode !== 'off_delay'
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        On-Delay
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSelectedField({ timerMode: 'off_delay' })}
                        className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                          selectedComp.timerMode === 'off_delay'
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Off-Delay
                      </button>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Durasi Timer (detik)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        step={1}
                        value={selectedComp.delaySec ?? 10}
                        onChange={(e) =>
                          updateSelectedField({ delaySec: Math.max(1, Number(e.target.value) || 10) })
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {selectedComp.type === 'ac_lamp' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Warna Lampu Indikator
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'green', label: 'Hijau' },
                          { id: 'sky', label: 'Biru' },
                          { id: 'amber', label: 'Kuning' },
                          { id: 'red', label: 'Merah' },
                        ] as const
                      ).map((lc) => (
                        <button
                          key={lc.id}
                          type="button"
                          onClick={() => updateSelectedField({ lampColor: lc.id })}
                          className={`min-h-[36px] rounded-lg border text-[11px] font-semibold ${
                            (selectedComp.lampColor ?? 'green') === lc.id
                              ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {lc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  {!isThreePhaseComponent(selectedComp.type) && (
                    <button
                      type="button"
                      onClick={handleRotateSelected}
                      className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Putar 90°</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDeleteSelectedComp}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            ) : (
              !selectedWire && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ketuk simbol atau kabel di kanvas untuk mengubah tag, durasi timer, warna lampu,
                  atau menghapus elemen.
                </p>
              )
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
