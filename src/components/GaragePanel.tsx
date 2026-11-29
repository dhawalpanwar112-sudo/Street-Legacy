import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Lightbulb,
  Lock,
  Play,
  RotateCw,
  Sparkles,
  Volume2,
  Wrench,
} from 'lucide-react';
import {
  CALIPER_COLORS,
  CAR_CATALOG,
  createDefaultCustomization,
  getEffectiveCarStats,
  PAINT_PALETTE,
  RIM_COLORS,
} from '../game/data/cars';
import {
  BodyKitStyle,
  CarCategory,
  CarCustomization,
  CarSpec,
  PaintFinish,
  PlayerSaveData,
  RimStyle,
  SpoilerStyle,
  TireCompound,
  WindowTint,
} from '../game/types';

interface GaragePanelProps {
  initialTab: 'garage' | 'cars';
  save: PlayerSaveData;
  previewCarId: string;
  onPreviewCar: (carId: string) => void;
  onSelectCar: (carId: string) => void;
  onBuyCar: (car: CarSpec) => void;
  onUpdateCustomization: (carId: string, next: CarCustomization, cost: number) => void;
  onRotateCamera: (deltaX: number, deltaY?: number) => void;
  onZoomCamera: (delta: number) => void;
  onSetCameraPreset: (angle: number, pitch?: number, autoRotate?: boolean, distance?: number) => void;
  onToggleTurntable: (spin: boolean) => void;
  onToggleHeadlights: (on: boolean) => void;
  onRevEngine: () => void;
  onDrive: () => void;
  onClose: () => void;
}

const CATEGORIES: Array<CarCategory | 'All'> = [
  'All',
  'Sports',
  'Muscle',
  'Supercar',
  'Hypercar',
  'SUV',
  'Off-Road',
  'Racing',
  'Motorcycle',
];

const UPGRADE_COSTS = [0, 6000, 14000, 26000];

const CAMERA_PRESETS: Array<{
  label: string;
  angle: number;
  pitch: number;
  auto: boolean;
  dist?: number;
}> = [
  { label: '360°', angle: 0.65, pitch: 0.22, auto: true },
  { label: 'Front', angle: 0.42, pitch: 0.16, auto: false },
  { label: 'Side', angle: 1.57, pitch: 0.14, auto: false },
  { label: 'Rear', angle: 2.68, pitch: 0.2, auto: false },
  { label: 'Wheels', angle: 1.15, pitch: 0.08, auto: false, dist: 4.3 },
  { label: 'Top', angle: 0.7, pitch: 0.72, auto: false, dist: 6.9 },
];

export const GaragePanel: React.FC<GaragePanelProps> = ({
  initialTab,
  save,
  previewCarId,
  onPreviewCar,
  onSelectCar,
  onBuyCar,
  onUpdateCustomization,
  onRotateCamera,
  onZoomCamera,
  onSetCameraPreset,
  onToggleTurntable,
  onToggleHeadlights,
  onRevEngine,
  onDrive,
  onClose,
}) => {
  const [tab, setTab] = useState<'garage' | 'cars'>(initialTab);
  const [category, setCategory] = useState<CarCategory | 'All'>('All');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'owned' | 'locked'>('all');
  const [tuneSection, setTuneSection] = useState<'visual' | 'performance'>('visual');
  const [mobileSpecsOpen, setMobileSpecsOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [turntableSpin, setTurntableSpin] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);

  const activeCar = useMemo(
    () => CAR_CATALOG.find((c) => c.id === previewCarId) || CAR_CATALOG[0],
    [previewCarId]
  );
  const isOwned = save.unlockedCarIds.includes(activeCar.id);
  const isEquipped = save.selectedCarId === activeCar.id;
  const custom = save.customizations[activeCar.id] || createDefaultCustomization(activeCar);
  const stats = getEffectiveCarStats(activeCar, custom);
  const canAffordActive = save.credits >= activeCar.price;

  const filteredCars = useMemo(() => {
    return CAR_CATALOG.filter((c) => {
      if (category !== 'All' && c.category !== category) return false;
      const owned = save.unlockedCarIds.includes(c.id);
      if (ownershipFilter === 'owned' && !owned) return false;
      if (ownershipFilter === 'locked' && owned) return false;
      return true;
    });
  }, [category, ownershipFilter, save.unlockedCarIds]);

  const applyVisual = (patch: Partial<CarCustomization>, cost = 0) => {
    if (!isOwned || save.credits < cost) return;
    onUpdateCustomization(activeCar.id, { ...custom, ...patch }, cost);
  };

  const upgradePart = (
    key: 'engineLevel' | 'suspensionLevel' | 'brakesLevel' | 'transmissionLevel'
  ) => {
    if (!isOwned) return;
    const current = custom[key];
    if (current >= 3) return;
    const cost = UPGRADE_COSTS[current + 1];
    if (save.credits < cost) return;
    onUpdateCustomization(activeCar.id, { ...custom, [key]: current + 1 }, cost);
  };

  const handleToggleSpin = () => {
    const next = !turntableSpin;
    setTurntableSpin(next);
    onToggleTurntable(next);
  };

  const handleToggleLights = () => {
    const next = !headlightsOn;
    setHeadlightsOn(next);
    onToggleHeadlights(next);
  };

  const hpPerTon = Math.round((stats.horsepower / activeCar.weightKg) * 1000);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
      {/* 360° Drag & Wheel Zoom Area for inspecting the 3D showroom */}
      <div
        className="pointer-events-auto absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
        onWheel={(e) => {
          onZoomCamera(e.deltaY);
        }}
        onPointerDown={(e) => {
          let lastX = e.clientX;
          let lastY = e.clientY;
          const onMove = (ev: PointerEvent) => {
            onRotateCamera(ev.clientX - lastX, ev.clientY - lastY);
            lastX = ev.clientX;
            lastY = ev.clientY;
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        }}
      />

      {/* Top Header */}
      <div className="pointer-events-auto relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#090c14]/92 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-testid="garage-back-btn"
            onClick={onClose}
            aria-label="Back"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-1 rounded-lg bg-[#121724] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setTab('garage')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'garage'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Garage &amp; Tuning</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('cars')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'cars'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                Dealership ({save.unlockedCarIds.length}/{CAR_CATALOG.length})
              </span>
            </button>
          </div>
        </div>

        {/* Showroom Interactive Controls + Credits + Primary Action */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#121724] p-1">
            <button
              type="button"
              onClick={handleToggleLights}
              title="Toggle Showroom Headlights"
              className={`flex items-center gap-1 rounded px-2 sm:px-2.5 py-1 text-[11px] font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                headlightsOn ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lights</span>
            </button>
            <button
              type="button"
              onClick={handleToggleSpin}
              title="Toggle Turntable Spin"
              className={`flex items-center gap-1 rounded px-2 sm:px-2.5 py-1 text-[11px] font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                turntableSpin ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Spin</span>
            </button>
            <button
              type="button"
              onClick={onRevEngine}
              title="Preview Engine Sound"
              className="flex items-center gap-1 rounded px-2 sm:px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Rev</span>
            </button>
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-[#121724] px-3 py-1.5 font-mono-num text-xs font-bold text-amber-400 whitespace-nowrap shrink-0">
            {save.credits.toLocaleString()} CR
          </div>

          {isOwned ? (
            <button
              type="button"
              onClick={() => {
                if (!isEquipped) onSelectCar(activeCar.id);
                onDrive();
              }}
              className="flex items-center gap-2 rounded-lg bg-amber-500 px-3.5 sm:px-4 py-2 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>
                {isEquipped
                  ? activeCar.vehicleType === 'motorcycle'
                    ? 'RIDE BIKE'
                    : 'DRIVE CAR'
                  : 'SELECT & DRIVE'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canAffordActive}
              onClick={() => onBuyCar(activeCar)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-bold tracking-wider transition whitespace-nowrap shrink-0 ${
                canAffordActive
                  ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>UNLOCK · {activeCar.price.toLocaleString()} CR</span>
            </button>
          )}
        </div>
      </div>

      {/* Middle Showroom Stage Overlay (never pushes bottom dock off-screen on 720p laptops) */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-end justify-start overflow-y-auto pointer-events-none">
        {/* Mobile/Tablet Compact Presets & Specs Toggle (< lg) */}
        <div className="pointer-events-auto w-full flex flex-wrap items-center justify-between gap-2 px-4 pt-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSpecsOpen((prev) => !prev)}
            className="rounded-lg border border-white/15 bg-[#090c14]/90 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            {activeCar.name} · {stats.horsepower} HP {mobileSpecsOpen ? '▲' : '▼'}
          </button>
          <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#090c14]/90 p-1 text-[10px] overflow-x-auto max-w-full">
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onSetCameraPreset(p.angle, p.pitch, p.auto, p.dist)}
                className="rounded px-2 py-1 font-medium text-slate-200 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Spec Card + Showroom Camera Presets (scrollable if viewport height is tight) */}
        <div
          className={`pointer-events-auto relative z-10 self-end mx-4 my-2 lg:m-3 w-76 max-h-[calc(100%-1rem)] overflow-y-auto apex-scroll rounded-xl border border-white/12 bg-[#090c14]/92 p-3.5 shadow-2xl ${
            mobileSpecsOpen ? 'block' : dockCollapsed ? 'hidden' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-amber-400">
            <span>
              {activeCar.manufacturer} · {activeCar.category} · {activeCar.drivetrain}
            </span>
            <span className="font-mono-num text-slate-400">{activeCar.year}</span>
          </div>
          <h3 className="font-display text-xl font-bold text-white mt-0.5">{activeCar.name}</h3>
          <div className="flex items-center justify-between text-[11px] text-sky-300 font-medium mt-0.5">
            <span>Inspired by {activeCar.inspiredBy}</span>
            {!isOwned && <span className="text-amber-300">Preview</span>}
          </div>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{activeCar.description}</p>

          <div className="mt-3 grid grid-cols-4 gap-1.5 border-y border-white/10 py-2.5 text-center">
            <div>
              <div className="text-[10px] text-slate-400">Power</div>
              <div className="font-mono-num text-xs font-bold text-white">{stats.horsepower}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Torque</div>
              <div className="font-mono-num text-xs font-bold text-white">{stats.torqueNm}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Weight</div>
              <div className="font-mono-num text-xs font-bold text-white">{activeCar.weightKg}kg</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">HP/Ton</div>
              <div className="font-mono-num text-xs font-bold text-amber-300">{hpPerTon}</div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono-num text-slate-400">
            <span>
              {activeCar.dimensions.length.toFixed(2)}m × {activeCar.dimensions.width.toFixed(2)}m ×{' '}
              {activeCar.dimensions.height.toFixed(2)}m
            </span>
            <span>WB {activeCar.dimensions.wheelbase.toFixed(2)}m</span>
          </div>

          <div className="mt-2.5 space-y-2 text-xs">
            {[
              {
                label: 'Top Speed',
                val: `${stats.maxSpeedKmh} km/h`,
                pct: (stats.maxSpeedKmh / 450) * 100,
                bonus: stats.maxSpeedKmh - activeCar.maxSpeedKmh,
              },
              {
                label: '0–100 km/h',
                val: `${stats.acceleration0to100}s`,
                pct: Math.max(15, 100 - stats.acceleration0to100 * 14),
                bonus: Number((activeCar.acceleration0to100 - stats.acceleration0to100).toFixed(1)),
              },
              {
                label: 'Handling',
                val: `${stats.handlingRating}/100`,
                pct: stats.handlingRating,
                bonus: stats.handlingRating - activeCar.handlingRating,
              },
              {
                label: 'Braking',
                val: `${stats.brakingRating}/100`,
                pct: stats.brakingRating,
                bonus: stats.brakingRating - activeCar.brakingRating,
              },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-400">{row.label}</span>
                  <span className="font-mono-num font-semibold text-slate-100">
                    {row.val}
                    {row.bonus > 0 && (
                      <span className="ml-1 text-emerald-400">
                        (+{row.bonus}
                        {row.label === '0–100 km/h' ? 's' : ''})
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, row.pct)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/10 hidden lg:grid grid-cols-3 gap-1 text-[10px]">
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onSetCameraPreset(p.angle, p.pitch, p.auto, p.dist)}
                className="rounded bg-white/8 py-1 font-medium text-slate-200 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer whitespace-nowrap"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Collapsible Bottom Dock */}
      <div className="pointer-events-auto relative z-10 shrink-0 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#090c14]/94 px-4 py-1 text-[11px] font-semibold text-slate-300 hover:text-white transition cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show Showroom Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide Panel (Inspect 3D Car)</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full border-t border-white/12 bg-[#090c14]/94 p-4 sm:px-6 max-h-[42vh] overflow-y-auto apex-scroll">
            {tab === 'cars' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          category === cat
                            ? 'bg-amber-500 text-slate-950'
                            : 'border border-white/10 bg-[#121724] text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#121724] p-1 text-[11px]">
                    {(
                      [
                        ['all', 'All'],
                        ['owned', 'Owned'],
                        ['locked', 'Locked'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setOwnershipFilter(id)}
                        className={`rounded px-2.5 py-1 font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                          ownershipFilter === id
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {filteredCars.map((car) => {
                    const owned = save.unlockedCarIds.includes(car.id);
                    const equipped = save.selectedCarId === car.id;
                    const previewing = previewCarId === car.id;
                    const canAfford = save.credits >= car.price;
                    return (
                      <div
                        key={car.id}
                        onClick={() => onPreviewCar(car.id)}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 transition cursor-pointer ${
                          previewing
                            ? 'border-amber-400 bg-[#161c2c]'
                            : equipped
                            ? 'border-emerald-400/60 bg-[#121926]'
                            : 'border-white/10 bg-[#101420] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>
                              {car.category} · {car.drivetrain}
                            </span>
                            <span className="font-mono-num">{car.horsepower} HP</span>
                          </div>
                          <div className="font-display text-sm font-bold text-white mt-0.5">
                            {car.manufacturer} {car.name}
                          </div>
                          <div className="text-[10px] text-sky-300/90 mt-0.5">{car.inspiredBy}</div>
                          <div className="mt-1.5 flex items-center gap-2 text-[11px] font-mono-num text-slate-300">
                            <span>{car.maxSpeedKmh} km/h</span>
                            <span className="text-slate-600">·</span>
                            <span>0-100 {car.acceleration0to100}s</span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-1.5">
                          {owned ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectCar(car.id);
                              }}
                              className={`w-full flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                                equipped
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-white/10 text-white hover:bg-white/20'
                              }`}
                            >
                              {equipped ? (
                                <>
                                  <Check className="h-3.5 w-3.5" /> Selected
                                </>
                              ) : car.vehicleType === 'motorcycle' ? (
                                'Select Bike'
                              ) : (
                                'Select Car'
                              )}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPreviewCar(car.id);
                                }}
                                title="Preview in 3D Showroom"
                                className={`flex items-center justify-center rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                  previewing
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                                    : 'bg-white/8 text-slate-200 hover:bg-white/15'
                                }`}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onBuyCar(car);
                                }}
                                className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold font-mono-num transition ${
                                  canAfford
                                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Lock className="h-3 w-3" />
                                <span>Buy {car.price.toLocaleString()}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTuneSection('visual')}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        tuneSection === 'visual'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#121724] text-slate-300 border border-white/10'
                      }`}
                    >
                      Paint, Wheels &amp; Aero
                    </button>
                    <button
                      type="button"
                      onClick={() => setTuneSection('performance')}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        tuneSection === 'performance'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#121724] text-slate-300 border border-white/10'
                      }`}
                    >
                      Performance Upgrades
                    </button>
                  </div>

                  {!isOwned ? (
                    <span className="text-xs text-amber-300 font-medium">
                      Unlock {activeCar.name} in Dealership to customize and drive
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 hidden sm:inline">
                      Drag viewport to orbit 360° · Scroll to zoom
                    </span>
                  )}
                </div>

                {tuneSection === 'visual' ? (
                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs ${
                      !isOwned ? 'opacity-55 pointer-events-none' : ''
                    }`}
                  >
                    {/* Paint, Finish & Window Tint */}
                    <div className="rounded-xl border border-white/10 bg-[#101420] p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">Body Paint &amp; Tint</span>
                        <label
                          className="flex items-center gap-1.5 text-[11px] text-sky-300 cursor-pointer"
                          title="Custom Color Picker"
                        >
                          <span>Custom</span>
                          <input
                            type="color"
                            value={custom.paintColor}
                            onChange={(e) => applyVisual({ paintColor: e.target.value })}
                            className="h-5 w-6 rounded border border-white/20 bg-transparent cursor-pointer"
                          />
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PAINT_PALETTE.map((p) => (
                          <button
                            key={p.hex}
                            type="button"
                            title={p.name}
                            onClick={() => applyVisual({ paintColor: p.hex })}
                            className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                              custom.paintColor === p.hex ? 'border-white scale-110' : 'border-white/20'
                            }`}
                            style={{ backgroundColor: p.hex }}
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {(['metallic', 'gloss', 'matte', 'satin'] as PaintFinish[]).map((fin) => (
                          <button
                            key={fin}
                            type="button"
                            onClick={() => applyVisual({ paintFinish: fin })}
                            className={`rounded-md py-1 capitalize font-medium cursor-pointer ${
                              custom.paintFinish === fin
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {fin}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1 pt-0.5">
                        {(
                          [
                            ['clear', 'Clear Glass'],
                            ['smoke', 'Smoke Tint'],
                            ['dark', 'Limo Tint'],
                          ] as Array<[WindowTint, string]>
                        ).map(([tid, label]) => (
                          <button
                            key={tid}
                            type="button"
                            onClick={() => applyVisual({ windowTint: tid })}
                            className={`rounded-md py-1 text-[10px] font-medium cursor-pointer ${
                              (custom.windowTint || 'smoke') === tid
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Rims & Brake Calipers */}
                    <div className="rounded-xl border border-white/10 bg-[#101420] p-3 space-y-2.5">
                      <div className="font-semibold text-slate-200">Wheels &amp; Brake Calipers</div>
                      <div className="grid grid-cols-2 gap-1">
                        {(
                          [
                            ['multispoke', 'Multi-Spoke'],
                            ['yspoke', 'Y-Spoke M'],
                            ['deepdish', 'Deep Dish'],
                            ['turbine', 'Aero Turbine'],
                            ['rally', 'Forged Rally'],
                            ['carbon5', 'Carbon 5'],
                            ['centerlock', 'Centerlock'],
                          ] as Array<[RimStyle, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyVisual({ rimStyle: id })}
                            className={`rounded-md px-2 py-1 text-left text-[11px] font-medium cursor-pointer ${
                              custom.rimStyle === id
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10px] text-slate-400">Rims</span>
                        <div className="flex gap-1.5">
                          {RIM_COLORS.map((rc) => (
                            <button
                              key={rc.hex}
                              type="button"
                              title={rc.name}
                              onClick={() => applyVisual({ rimColor: rc.hex })}
                              className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                                custom.rimColor === rc.hex ? 'border-amber-400 scale-110' : 'border-white/20'
                              }`}
                              style={{ backgroundColor: rc.hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">Calipers</span>
                        <div className="flex gap-1.5">
                          {CALIPER_COLORS.map((cc) => (
                            <button
                              key={cc.hex}
                              type="button"
                              title={cc.name}
                              onClick={() => applyVisual({ caliperColor: cc.hex })}
                              className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                                (custom.caliperColor || '#dc2626') === cc.hex
                                  ? 'border-white scale-110'
                                  : 'border-white/20'
                              }`}
                              style={{ backgroundColor: cc.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Tires */}
                    <div className="rounded-xl border border-white/10 bg-[#101420] p-3 space-y-2.5">
                      <div className="font-semibold text-slate-200">Tire Compound</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            ['street', 'Street Sport'],
                            ['semislick', 'Semi-Slick'],
                            ['offroad', 'Off-Road'],
                            ['drift', 'Drift Spec'],
                          ] as Array<[TireCompound, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyVisual({ tireCompound: id })}
                            className={`rounded-md px-2 py-2 font-medium cursor-pointer ${
                              custom.tireCompound === id
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                        Semi-Slick boosts cornering grip (+12%). Off-Road maximizes gravel &amp; dune traction.
                      </p>
                    </div>

                    {/* Spoiler & Body Kit */}
                    <div className="rounded-xl border border-white/10 bg-[#101420] p-3 space-y-2.5">
                      <div className="font-semibold text-slate-200">Aero &amp; Body Kit</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            ['none', 'No Wing'],
                            ['ducktail', 'Ducktail'],
                            ['gtwing', 'GT Carbon Wing'],
                            ['bajarack', 'Baja Rack'],
                          ] as Array<[SpoilerStyle, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyVisual({ spoilerStyle: id })}
                            className={`rounded-md px-2 py-1 font-medium cursor-pointer ${
                              custom.spoilerStyle === id
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5 pt-1">
                        {(
                          [
                            ['stock', 'Stock'],
                            ['street', 'Street Kit'],
                            ['widebody', 'Widebody'],
                          ] as Array<[BodyKitStyle, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyVisual({ bodyKit: id })}
                            className={`flex-1 rounded-md py-1.5 font-medium cursor-pointer ${
                              custom.bodyKit === id
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs ${
                      !isOwned ? 'opacity-55 pointer-events-none' : ''
                    }`}
                  >
                    {(
                      [
                        ['engineLevel', 'Engine & ECU', '+11% HP / +4.5% Top Speed'],
                        ['suspensionLevel', 'Coilover Suspension', '+7% Cornering Stability'],
                        ['brakesLevel', 'Carbon Brakes', '+12% Stopping Power'],
                        ['transmissionLevel', '6-Speed Sequential', '+6% Shift & Accel'],
                      ] as const
                    ).map(([key, label, desc]) => {
                      const lvl = custom[key];
                      const nextCost = lvl < 3 ? UPGRADE_COSTS[lvl + 1] : 0;
                      const affordable = save.credits >= nextCost;
                      return (
                        <div
                          key={key}
                          className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#101420] p-3.5"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">{label}</span>
                              <span className="font-mono-num text-amber-400 font-bold">LVL {lvl}/3</span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">{desc}</p>
                            <div className="mt-2.5 flex gap-1">
                              {[1, 2, 3].map((step) => (
                                <div
                                  key={step}
                                  className={`h-1.5 flex-1 rounded-full ${
                                    lvl >= step ? 'bg-amber-400' : 'bg-slate-800'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={lvl >= 3 || !affordable}
                            onClick={() => upgradePart(key)}
                            className={`mt-3 w-full rounded-lg py-1.5 font-mono-num font-semibold transition ${
                              lvl >= 3
                                ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                                : affordable
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {lvl >= 3 ? 'MAXED' : `Upgrade · ${nextCost.toLocaleString()} CR`}
                          </button>
                        </div>
                      );
                    })}

                    <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#101420] p-3.5">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">Nitrous System</span>
                          <span className="font-mono-num text-sky-400 font-bold">
                            {custom.nitroInstalled ? 'ACTIVE' : 'OFF'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">
                          Press Shift or Nitro button for +16% top speed burst.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyVisual({ nitroInstalled: !custom.nitroInstalled })}
                        className={`mt-3 w-full rounded-lg py-1.5 font-semibold transition cursor-pointer ${
                          custom.nitroInstalled
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        {custom.nitroInstalled ? 'Equipped (Toggle)' : 'Enable Nitro'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
