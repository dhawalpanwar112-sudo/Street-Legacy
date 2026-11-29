import React, { useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Flag,
  Fuel,
  Home,
  MapPin,
  Navigation,
  ShoppingBag,
  Target,
  Wrench,
  X,
} from 'lucide-react';
import { RACE_EVENTS } from '../game/data/events';
import { STORY_MISSIONS } from '../game/data/missions';
import { SHOP_DEFINITIONS } from '../game/data/shops';
import { ROAD_SPLINE_POINTS, WORLD_HALF_SIZE, WORLD_LANDMARKS } from '../game/data/worldMap';
import { RaceEvent, ShopDefinition, StoryMission, WorldLandmark } from '../game/types';

interface WorldMapModalProps {
  playerX: number;
  playerZ: number;
  discoveredLandmarks: string[];
  completedEvents: string[];
  completedStoryMissions?: string[];
  policePositions?: Array<{ x: number; z: number }>;
  policeRoadblockPositions?: Array<{ x: number; z: number; yaw: number }>;
  wantedLevel?: number;
  activeNavTarget?: { x: number; z: number; label: string } | null;
  onFastTravel: (x: number, z: number) => void;
  onSetNavigation: (x: number, z: number, label: string) => void;
  onClearNavigation: () => void;
  onStartEvent: (eventId: string) => void;
  onStartStoryMission?: (missionId: string) => void;
  onBack?: () => void;
  onClose: () => void;
}

const SVG_SIZE = 600;
function toSvg(v: number): number {
  return ((v + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * SVG_SIZE;
}
function fromSvg(px: number): number {
  return (px / SVG_SIZE) * (WORLD_HALF_SIZE * 2) - WORLD_HALF_SIZE;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  playerX,
  playerZ,
  discoveredLandmarks,
  completedEvents,
  completedStoryMissions = [],
  policePositions = [],
  policeRoadblockPositions = [],
  wantedLevel = 0,
  activeNavTarget,
  onFastTravel,
  onSetNavigation,
  onClearNavigation,
  onStartEvent,
  onStartStoryMission,
  onBack,
  onClose,
}) => {
  const [selectedEvent, setSelectedEvent] = useState<RaceEvent | null>(RACE_EVENTS[0]);
  const [selectedStory, setSelectedStory] = useState<StoryMission | null>(null);
  const [selectedLandmark, setSelectedLandmark] = useState<WorldLandmark | null>(null);
  const [selectedShop, setSelectedShop] = useState<ShopDefinition | null>(null);
  const [customPin, setCustomPin] = useState<{ x: number; z: number } | null>(null);
  const [directoryTab, setDirectoryTab] = useState<'shops' | 'missions'>('shops');

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * SVG_SIZE;
    const svgY = ((e.clientY - rect.top) / rect.height) * SVG_SIZE;
    const wx = Math.round(Math.max(-WORLD_HALF_SIZE + 50, Math.min(WORLD_HALF_SIZE - 50, fromSvg(svgX))));
    const wz = Math.round(Math.max(-WORLD_HALF_SIZE + 50, Math.min(WORLD_HALF_SIZE - 50, fromSvg(svgY))));
    setCustomPin({ x: wx, z: wz });
    setSelectedEvent(null);
    setSelectedStory(null);
    setSelectedLandmark(null);
    setSelectedShop(null);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex h-full max-h-[min(860px,92dvh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a0e17] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <button
              type="button"
              data-testid="map-back-btn"
              onClick={onBack ?? onClose}
              aria-label="Back"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-white truncate">
                SOLIS CITY WORLD MAP
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Tap a Mission, Shop, or Race — or click anywhere on the map for GPS &amp; Fast Travel
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeNavTarget && (
              <button
                type="button"
                onClick={onClearNavigation}
                className="min-h-[44px] rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
              >
                Clear GPS
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Map"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col lg:flex-row overflow-y-auto lg:overflow-hidden apex-scroll">
          {/* Interactive SVG Map */}
          <div className="relative flex-1 min-h-[260px] shrink-0 lg:shrink lg:min-h-0 flex items-center justify-center bg-[#070a10] p-4 overflow-hidden">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              onClick={handleSvgClick}
              className="h-full max-h-[540px] w-full max-w-[540px] rounded-xl border border-white/10 bg-[#0d141d] cursor-crosshair"
            >
              {/* Biome Background Zones */}
              <rect x={0} y={0} width={SVG_SIZE} height={175} fill="#182232" opacity={0.65} />
              <rect x={0} y={0} width={175} height={SVG_SIZE} fill="#3d2317" opacity={0.45} />
              <circle cx={toSvg(0)} cy={toSvg(0)} r={66} fill="#1e293b" opacity={0.85} />
              <circle cx={toSvg(1040)} cy={toSvg(-60)} r={62} fill="#1a2433" opacity={0.85} />

              {/* District Labels */}
              <text x={toSvg(0)} y={toSvg(0) - 46} textAnchor="middle" fill="#94a3b8" fontSize="11" fontWeight="600">
                SOLIS METRO
              </text>
              <text x={toSvg(240)} y={toSvg(-1320)} textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="600">
                ALPINE MOUNTAINS
              </text>
              <text x={toSvg(-1120)} y={toSvg(50)} textAnchor="middle" fill="#fdba74" fontSize="11" fontWeight="600">
                RED-ROCK DESERT
              </text>
              <text x={toSvg(1040)} y={toSvg(-380)} textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="600">
                APEX GP CIRCUIT
              </text>
              <text x={toSvg(120)} y={toSvg(1220)} textAnchor="middle" fill="#86efac" fontSize="11" fontWeight="600">
                MEADOWBROOK VALLEY
              </text>

              {/* Roads */}
              {ROAD_SPLINE_POINTS.map((road) => {
                const pts = road.points.map((p) => `${toSvg(p.x).toFixed(1)},${toSvg(p.z).toFixed(1)}`).join(' ');
                const Tag = road.closed ? 'polygon' : 'polyline';
                return (
                  <Tag
                    key={road.id}
                    points={pts}
                    fill="none"
                    stroke={
                      road.surface === 'circuit'
                        ? '#f59e0b'
                        : road.surface === 'dirt'
                        ? '#b45309'
                        : '#64748b'
                    }
                    strokeWidth={road.surface === 'circuit' ? 5 : 4}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Active GPS Line */}
              {activeNavTarget && (
                <line
                  x1={toSvg(playerX)}
                  y1={toSvg(playerZ)}
                  x2={toSvg(activeNavTarget.x)}
                  y2={toSvg(activeNavTarget.z)}
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  strokeDasharray="6 5"
                />
              )}

              {/* Landmarks */}
              {WORLD_LANDMARKS.filter((lm) => lm.type !== 'tactical_range').map((lm) => {
                const x = toSvg(lm.x);
                const y = toSvg(lm.z);
                const selected = selectedLandmark?.id === lm.id;
                if (lm.type === 'safehouse') {
                  return (
                    <g
                      key={lm.id}
                      data-testid={`map-landmark-${lm.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLandmark(lm);
                        setSelectedEvent(null);
                        setSelectedStory(null);
                        setSelectedShop(null);
                        setCustomPin(null);
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x - (selected ? 10 : 8)}
                        y={y - (selected ? 10 : 8)}
                        width={selected ? 20 : 16}
                        height={selected ? 20 : 16}
                        rx={3.5}
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth={selected ? 2.5 : 1.8}
                      />
                    </g>
                  );
                }
                return (
                  <g
                    key={lm.id}
                    data-testid={`map-landmark-${lm.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLandmark(lm);
                      setSelectedEvent(null);
                      setSelectedStory(null);
                      setSelectedShop(null);
                      setCustomPin(null);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={selected ? 11 : 7.5}
                      fill={
                        lm.type === 'garage'
                          ? '#0284c7'
                          : lm.type === 'gas_station'
                          ? '#059669'
                          : '#475569'
                      }
                      stroke="#ffffff"
                      strokeWidth={selected ? 2.5 : 1.5}
                    />
                  </g>
                );
              })}

              {/* Race Events */}
              {RACE_EVENTS.map((ev) => {
                const p0 = ev.waypoints[0];
                const x = toSvg(p0.x);
                const y = toSvg(p0.z);
                const active = selectedEvent?.id === ev.id;
                const done = completedEvents.includes(ev.id);
                return (
                  <g
                    key={ev.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEvent(ev);
                      setSelectedStory(null);
                      setSelectedLandmark(null);
                      setSelectedShop(null);
                      setCustomPin(null);
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 8}
                      y={y - 8}
                      width={16}
                      height={16}
                      rx={3.5}
                      fill={done ? '#10b981' : '#f59e0b'}
                      stroke={active ? '#ffffff' : '#090d16'}
                      strokeWidth={active ? 2.5 : 1.5}
                    />
                  </g>
                );
              })}

              {/* Open-World Story Missions */}
              {STORY_MISSIONS.map((m) => {
                const st = m.stages[0];
                if (!st) return null;
                let x = toSvg(m.giverX ?? st.x);
                let y = toSvg(m.giverZ ?? st.z);
                const overlapsPin = (px: number, py: number) =>
                  RACE_EVENTS.some((ev) => Math.hypot(toSvg(ev.waypoints[0].x) - px, toSvg(ev.waypoints[0].z) - py) < 15) ||
                  WORLD_LANDMARKS.some((lm) => Math.hypot(toSvg(lm.x) - px, toSvg(lm.z) - py) < 15) ||
                  SHOP_DEFINITIONS.some((shop) => Math.hypot(toSvg(shop.x) - px, toSvg(shop.z) - py) < 16);
                if (overlapsPin(x, y)) {
                  if (!overlapsPin(x - 16, y + 14)) {
                    x -= 16;
                    y += 14;
                  } else {
                    x += 16;
                    y -= 16;
                  }
                }
                const active = selectedStory?.id === m.id;
                const done = completedStoryMissions.includes(m.id);
                return (
                  <g
                    key={m.id}
                    data-testid={`map-mission-${m.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedStory(m);
                      setSelectedEvent(null);
                      setSelectedLandmark(null);
                      setSelectedShop(null);
                      setCustomPin(null);
                    }}
                    className="cursor-pointer"
                  >
                    <polygon
                      points={`${x},${y - 11} ${x + 11},${y} ${x},${y + 11} ${x - 11},${y}`}
                      fill={done ? '#10b981' : '#a855f7'}
                      stroke={active ? '#ffffff' : '#090d16'}
                      strokeWidth={active ? 2.5 : 1.5}
                    />
                  </g>
                );
              })}

              {/* Enterable City Shops (rendered above general landmarks so always clickable) */}
              {SHOP_DEFINITIONS.map((shop) => {
                const x = toSvg(shop.x);
                const y = toSvg(shop.z);
                const active = selectedShop?.id === shop.id;
                return (
                  <g
                    key={shop.id}
                    data-testid={`map-shop-${shop.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedShop(shop);
                      setSelectedLandmark(null);
                      setSelectedEvent(null);
                      setSelectedStory(null);
                      setCustomPin(null);
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 7.5}
                      y={y - 7.5}
                      width={15}
                      height={15}
                      rx={3}
                      fill={shop.accentColor}
                      stroke="#ffffff"
                      strokeWidth={active ? 2.5 : 1.4}
                    />
                    <circle cx={x} cy={y} r={2.2} fill="#090d16" className="pointer-events-none" />
                  </g>
                );
              })}

              {/* Tactical Range Landmark (rendered on top of downtown race icons so always clickable) */}
              {WORLD_LANDMARKS.filter((lm) => lm.type === 'tactical_range').map((lm) => {
                const x = toSvg(lm.x);
                const y = toSvg(lm.z);
                const selected = selectedLandmark?.id === lm.id;
                return (
                  <g
                    key={lm.id}
                    data-testid={`map-landmark-${lm.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLandmark(lm);
                      setSelectedEvent(null);
                      setSelectedStory(null);
                      setSelectedShop(null);
                      setCustomPin(null);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={selected ? 11 : 7.5}
                      fill="#e11d48"
                      stroke="#ffffff"
                      strokeWidth={selected ? 2.5 : 1.5}
                    />
                  </g>
                );
              })}

              {/* Active Police Units */}
              {policePositions.map((p, idx) => (
                <circle
                  key={`pol-${idx}`}
                  cx={toSvg(p.x)}
                  cy={toSvg(p.z)}
                  r={wantedLevel > 0 ? 6.5 : 5}
                  fill={wantedLevel > 0 ? '#ef4444' : '#3b82f6'}
                  stroke={wantedLevel > 0 ? '#3b82f6' : '#ffffff'}
                  strokeWidth={2}
                  className="pointer-events-none"
                />
              ))}

              {/* Active Police Roadblocks */}
              {policeRoadblockPositions.map((rb, idx) => {
                const rx = toSvg(rb.x);
                const ry = toSvg(rb.z);
                const deg = (-rb.yaw * 180) / Math.PI;
                return (
                  <rect
                    key={`rb-${idx}`}
                    x={rx - 10}
                    y={ry - 3.5}
                    width={20}
                    height={7}
                    rx={1.5}
                    transform={`rotate(${deg} ${rx} ${ry})`}
                    fill="#f59e0b"
                    stroke="#ef4444"
                    strokeWidth={2}
                    className="pointer-events-none"
                  />
                );
              })}

              {/* Custom Pin & Active GPS Marker */}
              {customPin && (
                <circle
                  cx={toSvg(customPin.x)}
                  cy={toSvg(customPin.z)}
                  r={8}
                  fill="#06b6d4"
                  stroke="#ffffff"
                  strokeWidth={2}
                  className="pointer-events-none"
                />
              )}
              {activeNavTarget && (
                <circle
                  cx={toSvg(activeNavTarget.x)}
                  cy={toSvg(activeNavTarget.z)}
                  r={11}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  className="pointer-events-none"
                />
              )}

              {/* Player Marker */}
              <circle
                cx={toSvg(playerX)}
                cy={toSvg(playerZ)}
                r={7}
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth={2.5}
                className="pointer-events-none"
              />
            </svg>

            {/* Legend */}
            <div className="absolute bottom-6 left-6 flex flex-wrap gap-3 rounded-lg border border-white/10 bg-[#090d16]/90 px-3 py-1.5 text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> You
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rotate-45 bg-purple-500" /> Story Mission
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Race
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Gas
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500 border border-white/80" /> Home &amp; Garage
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-600" /> Tuning Garage
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400 border border-white/70" /> Shop
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600 border border-white/70" /> Firing Range
              </span>
              {policePositions.length > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500 border border-blue-400" /> Police
                </span>
              )}
              {policeRoadblockPositions.length > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-4 rounded-sm bg-amber-500 border border-rose-500" /> Roadblock
                </span>
              )}
            </div>
          </div>

          {/* Right Inspector Panel */}
          <div className="w-full lg:w-80 shrink-0 lg:shrink lg:overflow-y-auto apex-scroll border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0d121c] p-5 flex flex-col justify-between">
            <div>
              {/* Quick City Directory Tabs (Shops & Buildings vs Story Missions) */}
              <div className="mb-4 rounded-xl border border-white/10 bg-[#111726] p-2.5">
                <div className="mb-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDirectoryTab('shops')}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      directoryTab === 'shops'
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <ShoppingBag className="h-3 w-3" />
                    <span>Buildings ({SHOP_DEFINITIONS.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectoryTab('missions')}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      directoryTab === 'missions'
                        ? 'border-purple-400/50 bg-purple-500/15 text-purple-200'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Target className="h-3 w-3" />
                    <span>Missions ({STORY_MISSIONS.length})</span>
                  </button>
                </div>

                {directoryTab === 'shops' ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {SHOP_DEFINITIONS.map((shop) => {
                        const isActive = selectedShop?.id === shop.id;
                        const shortLabel =
                          shop.kind === 'weapon_shop'
                            ? 'IRONCLAD ARMS'
                            : shop.kind === 'barber'
                            ? 'BARBERSHOP'
                            : shop.kind === 'apparel'
                            ? 'CLOTHING'
                            : shop.kind === 'safehouse'
                            ? 'METRO LOUNGE'
                            : shop.kind === 'civic'
                            ? 'PD PRECINCT'
                            : shop.name.split(' ').slice(0, 2).join(' ');
                        return (
                          <button
                            key={shop.id}
                            type="button"
                            data-testid={`map-quick-shop-${shop.id}`}
                            onClick={() => {
                              setSelectedShop(shop);
                              setSelectedLandmark(null);
                              setSelectedEvent(null);
                              setSelectedStory(null);
                              setCustomPin(null);
                            }}
                            className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold truncate transition cursor-pointer ${
                              isActive
                                ? 'border-white/50 bg-white/15 text-white'
                                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {shortLabel}
                          </button>
                        );
                      })}
                    </div>
                    {WORLD_LANDMARKS.filter((lm) => lm.type === 'safehouse' || lm.type === 'tactical_range').map((rangeLm) => (
                      <button
                        key={rangeLm.id}
                        type="button"
                        data-testid={`map-quick-${rangeLm.id}`}
                        onClick={() => {
                          setSelectedLandmark(rangeLm);
                          setSelectedShop(null);
                          setSelectedEvent(null);
                          setSelectedStory(null);
                          setCustomPin(null);
                        }}
                        className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                          selectedLandmark?.id === rangeLm.id
                            ? rangeLm.type === 'safehouse'
                              ? 'border-amber-400 bg-amber-500/25 text-white'
                              : 'border-rose-400 bg-rose-500/25 text-white'
                            : rangeLm.type === 'safehouse'
                            ? 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                            : 'border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
                        }`}
                      >
                        {rangeLm.type === 'safehouse' ? (
                          <Home className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <Target className="h-3.5 w-3.5 text-rose-400" />
                        )}
                        <span>
                          {rangeLm.type === 'safehouse'
                            ? 'Solis Residence & Personal Garage'
                            : `${rangeLm.name} (Weapons & NPCs)`}
                        </span>
                      </button>
                    ))}
                  </>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto apex-scroll">
                    {STORY_MISSIONS.map((m) => {
                      const isActive = selectedStory?.id === m.id;
                      const done = completedStoryMissions.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`map-quick-mission-${m.id}`}
                          onClick={() => {
                            setSelectedStory(m);
                            setSelectedShop(null);
                            setSelectedLandmark(null);
                            setSelectedEvent(null);
                            setCustomPin(null);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer ${
                            isActive
                              ? 'border-purple-400 bg-purple-500/20 text-white'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span className="font-semibold truncate">
                            {done ? '✓ ' : ''}
                            {m.title}
                          </span>
                          <span className="font-mono-num text-[10px] font-bold text-amber-300 shrink-0">
                            +{(m.rewardCredits / 1000).toFixed(0)}k CR
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            {selectedStory ? (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-400">
                    <Target className="h-3.5 w-3.5" />
                    <span>Story Mission · {selectedStory.district}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    {selectedStory.title}
                  </h3>
                  <div className="text-[11px] text-sky-300 mt-0.5">Contact: {selectedStory.giver}</div>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    {selectedStory.description}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#121826] p-3 text-xs">
                  <div>
                    <div className="text-slate-400">Reward</div>
                    <div className="font-mono-num font-bold text-amber-400">
                      +{selectedStory.rewardCredits.toLocaleString()} CR
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Objectives</div>
                    <div className="font-mono-num font-bold text-white">
                      {selectedStory.stages.length} Stages
                      {selectedStory.timeLimitSec ? ` · ${selectedStory.timeLimitSec}s` : ''}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#121826] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Mission Objectives
                  </div>
                  {selectedStory.stages.map((st, idx) => (
                    <div key={`${selectedStory.id}-st-${idx}`} className="flex items-start gap-2 text-[11px] text-slate-200">
                      <span className="font-mono-num font-bold text-purple-300 shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{st.label}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2">
                  {onStartStoryMission && (
                    <button
                      type="button"
                      onClick={() => onStartStoryMission(selectedStory.id)}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-purple-500 py-2.5 font-display text-sm font-bold text-white hover:bg-purple-400 transition cursor-pointer"
                    >
                      <Target className="h-4 w-4" />
                      <span>START MISSION</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onSetNavigation(
                        selectedStory.giverX ?? selectedStory.stages[0].x,
                        selectedStory.giverZ ?? selectedStory.stages[0].z,
                        selectedStory.title
                      )
                    }
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition cursor-pointer"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Set GPS Route</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onFastTravel(
                        selectedStory.giverX ?? selectedStory.stages[0].x,
                        selectedStory.giverZ ?? selectedStory.stages[0].z
                      )
                    }
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Fast Travel to Contact</span>
                  </button>
                </div>
              </div>
            ) : selectedEvent ? (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    {selectedEvent.mode.replace('_', ' ')} · {selectedEvent.district}
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    {selectedEvent.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    {selectedEvent.description}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#121826] p-3 text-xs">
                  <div>
                    <div className="text-slate-400">Reward</div>
                    <div className="font-mono-num font-bold text-amber-400">
                      {selectedEvent.rewardCredits.toLocaleString()} CR
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Laps / Rivals</div>
                    <div className="font-mono-num font-bold text-white">
                      {selectedEvent.laps} Lap · {selectedEvent.opponentsCount} AI
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onStartEvent(selectedEvent.id)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                  >
                    <Flag className="h-4 w-4" />
                    <span>START EVENT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSetNavigation(
                        selectedEvent.waypoints[0].x,
                        selectedEvent.waypoints[0].z,
                        selectedEvent.title
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition cursor-pointer"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Set GPS Route to Start</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onFastTravel(selectedEvent.waypoints[0].x, selectedEvent.waypoints[0].z)
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Fast Travel to Start</span>
                  </button>
                </div>
              </div>
            ) : selectedLandmark ? (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
                    {selectedLandmark.type === 'garage' ? (
                      <Wrench className="h-3.5 w-3.5" />
                    ) : selectedLandmark.type === 'gas_station' ? (
                      <Fuel className="h-3.5 w-3.5" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5" />
                    )}
                    <span>{selectedLandmark.type.replace('_', ' ')}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    {selectedLandmark.name}
                  </h3>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    {selectedLandmark.description}
                  </p>
                  <div className="mt-2 text-xs text-slate-400">
                    Status:{' '}
                    <span className="text-slate-200 font-medium">
                      {discoveredLandmarks.includes(selectedLandmark.id)
                        ? 'Discovered'
                        : 'Undiscovered (+4,000 CR on visit)'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSetNavigation(selectedLandmark.x, selectedLandmark.z, selectedLandmark.name)
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                  >
                    <Compass className="h-4 w-4" />
                    <span>SET GPS ROUTE</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFastTravel(selectedLandmark.x, selectedLandmark.z)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Fast Travel Here</span>
                  </button>
                </div>
              </div>
            ) : selectedShop ? (
              <div className="space-y-4">
                <div>
                  <div
                    className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
                    style={{ color: selectedShop.accentColor }}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>Enterable City Shop · {selectedShop.district}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    {selectedShop.name}
                  </h3>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Shopkeeper: {selectedShop.shopkeeperName} ({selectedShop.shopkeeperRole})
                  </div>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    {selectedShop.tagline}. Walk up to the double glass entrance, open the door, and browse{' '}
                    {selectedShop.kind === 'weapon_shop'
                      ? `4 firearms, live ammo packs, and ${selectedShop.items.length} tactical supplies`
                      : selectedShop.kind === 'barber'
                      ? '8 hairstyles, 8 hair colors, facial hair styles, and skin tones with live 3D preview'
                      : selectedShop.kind === 'apparel'
                      ? 'tops, jackets, pants, shorts, shoes, and eyewear with live 3D try-on'
                      : `${selectedShop.items.length} in-store items`}
                    .
                  </p>
                </div>

                <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#121826] p-3 text-xs">
                  {selectedShop.items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between text-slate-300">
                      <span className="truncate">{it.name}</span>
                      <span className="font-mono-num text-amber-300 font-semibold shrink-0">
                        {it.price === 0 ? 'FREE' : `${it.price.toLocaleString()} CR`}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const frontX = selectedShop.x + Math.sin(selectedShop.yaw) * (selectedShop.depth * 0.5 + 3.8);
                      const frontZ = selectedShop.z + Math.cos(selectedShop.yaw) * (selectedShop.depth * 0.5 + 3.8);
                      onSetNavigation(frontX, frontZ, selectedShop.name);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-emerald-400 transition cursor-pointer"
                  >
                    <Compass className="h-4 w-4" />
                    <span>SET GPS ROUTE TO SHOP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const frontX = selectedShop.x + Math.sin(selectedShop.yaw) * (selectedShop.depth * 0.5 + 3.8);
                      const frontZ = selectedShop.z + Math.cos(selectedShop.yaw) * (selectedShop.depth * 0.5 + 3.8);
                      onFastTravel(frontX, frontZ);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Fast Travel to Entrance</span>
                  </button>
                </div>
              </div>
            ) : customPin ? (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Custom Map Pin</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    Waypoint ({customPin.x}, {customPin.z})
                  </h3>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    Navigate manually with live compass &amp; mini-map GPS routing or fast travel straight to this spot.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSetNavigation(customPin.x, customPin.z, `Pin (${customPin.x}, ${customPin.z})`)
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                  >
                    <Compass className="h-4 w-4" />
                    <span>SET GPS ROUTE</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFastTravel(customPin.x, customPin.z)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Fast Travel Here</span>
                  </button>
                </div>
              </div>
            ) : null}
            </div>

            <div className="mt-6 border-t border-white/10 pt-3 text-xs text-slate-400">
              Discovered Landmarks:{' '}
              <span className="font-mono-num text-white font-semibold">
                {discoveredLandmarks.length} / {WORLD_LANDMARKS.length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
