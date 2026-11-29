import React, { useEffect, useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Camera,
  Car,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  DoorOpen,
  Heart,
  Home,
  Lightbulb,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Navigation,
  Pause,
  RotateCcw,
  RotateCw,
  Shield,
  ShoppingBag,
  Star,
  Sun,
  Swords,
  Target,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { SHOP_DEFINITIONS } from '../game/data/shops';
import { WEAPON_SPECS } from '../game/data/weapons';
import { getBiomeName, ROAD_SPLINE_POINTS, WORLD_HALF_SIZE, WORLD_LANDMARKS } from '../game/data/worldMap';
import { InputManager } from '../game/input/InputManager';
import { HudTelemetry, MobileControlMode, TimeOfDay, WeatherType } from '../game/types';
import { MobileControls } from './MobileControls';

interface DrivingHudProps {
  telemetry: HudTelemetry;
  input: InputManager;
  credits?: number;
  creditDelta?: { amount: number; key: number } | null;
  showTouchControls: boolean;
  mobileControlMode: MobileControlMode;
  muted: boolean;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onCycleWeather: () => void;
  onCycleTime: () => void;
  onOpenPause: () => void;
  onOpenMap: () => void;
  onResetCar: () => void;
  onToggleEnterExit: () => void;
  onHonk: () => void;
  onInteractShop?: () => void;
  onStepShop?: (shopId: string, entering: boolean) => void;
  onExitShop?: (shopId: string) => void;
  onInteractEstate?: () => void;
  onOpenPersonalGarage?: () => void;
  onReturnVehicleToGarage?: () => void;
  onTalkNpc?: () => void;
  onOpenWeapons?: () => void;
  onReloadWeapon?: () => void;
  onToggleAim?: () => void;
  onStartNearbyStoryMission?: (missionId: string) => void;
  onAbandonStoryMission?: () => void;
  onClearNavigation?: () => void;
  showPerfMonitor?: boolean;
  onTogglePerfMonitor?: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

export const DrivingHud: React.FC<DrivingHudProps> = ({
  telemetry,
  input,
  credits = 0,
  creditDelta = null,
  showTouchControls,
  mobileControlMode,
  muted,
  weather,
  timeOfDay,
  onToggleMute,
  onCycleCamera,
  onCycleWeather,
  onCycleTime,
  onOpenPause,
  onOpenMap,
  onResetCar,
  onToggleEnterExit,
  onHonk,
  onInteractShop,
  onStepShop,
  onExitShop,
  onInteractEstate,
  onOpenPersonalGarage,
  onReturnVehicleToGarage,
  onTalkNpc,
  onOpenWeapons,
  onReloadWeapon,
  onToggleAim,
  onStartNearbyStoryMission,
  onAbandonStoryMission,
  onClearNavigation,
  showPerfMonitor = false,
  onTogglePerfMonitor,
}) => {
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);
  const roadBitmapRef = useRef<HTMLCanvasElement | null>(null);

  // Pre-render static road splines once into an offscreen bitmap
  useEffect(() => {
    const off = document.createElement('canvas');
    const dim = 900;
    off.width = dim;
    off.height = dim;
    const octx = off.getContext('2d');
    if (octx) {
      const worldSpan = WORLD_HALF_SIZE * 2;
      const pxPerM = dim / worldSpan;
      for (const road of ROAD_SPLINE_POINTS) {
        octx.beginPath();
        road.points.forEach((pt, idx) => {
          const rx = (pt.x + WORLD_HALF_SIZE) * pxPerM;
          const ry = (pt.z + WORLD_HALF_SIZE) * pxPerM;
          if (idx === 0) octx.moveTo(rx, ry);
          else octx.lineTo(rx, ry);
        });
        if (road.closed) octx.closePath();
        octx.strokeStyle =
          road.surface === 'circuit'
            ? '#f59e0b'
            : road.surface === 'dirt'
            ? '#a16207'
            : '#475569';
        octx.lineWidth = Math.max(2, road.width * pxPerM * 1.15);
        octx.lineCap = 'round';
        octx.lineJoin = 'round';
        octx.stroke();
      }
    }
    roadBitmapRef.current = off;
  }, []);

  // Draw crisp real-time Mini-Map radar
  useEffect(() => {
    const canvas = miniMapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 132;
    const half = size * 0.5;
    const scale = 0.14; // 1 meter -> 0.14 px (~940m span visible)
    const worldSpan = WORLD_HALF_SIZE * 2;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Radar background
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, size, size);

    // Rotate map around player heading so Up = forward
    ctx.translate(half, half);
    ctx.rotate(telemetry.playerHeading);

    const px = telemetry.playerX;
    const pz = telemetry.playerZ;

    if (roadBitmapRef.current) {
      ctx.drawImage(
        roadBitmapRef.current,
        (-WORLD_HALF_SIZE - px) * scale,
        (-WORLD_HALF_SIZE - pz) * scale,
        worldSpan * scale,
        worldSpan * scale
      );
    }

    // Parked vehicles available to drive
    for (const pv of telemetry.parkedVehiclePositions) {
      const vx = (pv.x - px) * scale;
      const vy = (pv.z - pz) * scale;
      ctx.fillStyle = pv.vehicleType === 'motorcycle' ? '#f97316' : '#cbd5e1';
      ctx.fillRect(vx - 1.8, vy - 1.8, 3.6, 3.6);
    }

    // Landmarks
    for (const lm of WORLD_LANDMARKS) {
      const lx = (lm.x - px) * scale;
      const ly = (lm.z - pz) * scale;
      if (lm.type === 'safehouse') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(lx - 3.6, ly - 3.6, 7.2, 7.2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(lx - 3.6, ly - 3.6, 7.2, 7.2);
        continue;
      }
      ctx.fillStyle =
        lm.type === 'garage'
          ? '#38bdf8'
          : lm.type === 'gas_station'
          ? '#10b981'
          : '#f59e0b';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enterable City Shops
    for (const shop of SHOP_DEFINITIONS) {
      const sx = (shop.x - px) * scale;
      const sy = (shop.z - pz) * scale;
      ctx.fillStyle = shop.accentColor;
      ctx.fillRect(sx - 3.2, sy - 3.2, 6.4, 6.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - 3.2, sy - 3.2, 6.4, 6.4);
    }

    // 3D NPC Mission Giver Contacts
    for (const mg of telemetry.missionGiverPositions) {
      const mx = (mg.x - px) * scale;
      const my = (mg.z - pz) * scale;
      ctx.fillStyle = mg.completed ? '#10b981' : '#a855f7';
      ctx.beginPath();
      ctx.moveTo(mx, my - 4.2);
      ctx.lineTo(mx + 4.2, my);
      ctx.lineTo(mx, my + 4.2);
      ctx.lineTo(mx - 4.2, my);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // AI race opponents
    for (const opp of telemetry.opponentPositions) {
      const ox = (opp.x - px) * scale;
      const oy = (opp.z - pz) * scale;
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Police Roadblock Barricades
    for (const rb of telemetry.policeRoadblockPositions ?? []) {
      const rx = (rb.x - px) * scale;
      const ry = (rb.z - pz) * scale;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(-rb.yaw);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-5.5, -1.6, 11, 3.2);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1;
      ctx.strokeRect(-5.5, -1.6, 11, 3.2);
      ctx.restore();
    }

    // Active Police Cruisers + Directional Sight Cones when Wanted
    for (const pol of telemetry.policePositions) {
      const ex = (pol.x - px) * scale;
      const ey = (pol.z - pz) * scale;
      if (telemetry.wantedLevel > 0 && typeof pol.yaw === 'number') {
        const fx = Math.sin(pol.yaw);
        const fz = Math.cos(pol.yaw);
        const coneAngle = Math.atan2(fz, fx);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.arc(ex, ey, 14.5, coneAngle - 0.42, coneAngle + 0.42);
        ctx.closePath();
        ctx.fillStyle = pol.spotted
          ? 'rgba(239, 68, 68, 0.24)'
          : 'rgba(56, 189, 248, 0.16)';
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = pol.sirenPhase > 0 ? '#ef4444' : '#3b82f6';
      ctx.beginPath();
      ctx.arc(ex, ey, pol.unitType === 'enforcer' ? 4.2 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Police Officers on Foot
    for (const off of telemetry.policeOfficerPositions ?? []) {
      const ox = (off.x - px) * scale;
      const oy = (off.z - pz) * scale;
      ctx.fillStyle = off.chasing ? '#fb7185' : '#60a5fa';
      ctx.fillRect(ox - 1.6, oy - 1.6, 3.2, 3.2);
    }

    // Active Checkpoint, Story Objective, or GPS Destination
    if (telemetry.nextWaypointX !== null && telemetry.nextWaypointZ !== null) {
      const wx = (telemetry.nextWaypointX - px) * scale;
      const wy = (telemetry.nextWaypointZ - pz) * scale;
      if (!telemetry.activeEventId && telemetry.navTargetLabel) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = telemetry.activeStoryMission ? '#c084fc' : '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = telemetry.activeEventId
        ? '#fbbf24'
        : telemetry.activeStoryMission
        ? '#a855f7'
        : '#38bdf8';
      ctx.beginPath();
      ctx.arc(wx, wy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.restore();

    // Player center directional triangle (always pointing up)
    ctx.fillStyle = telemetry.controlMode === 'on_foot' ? '#10b981' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(half, half - 6);
    ctx.lineTo(half - 4.5, half + 5);
    ctx.lineTo(half + 4.5, half + 5);
    ctx.closePath();
    ctx.fill();
  }, [
    telemetry.playerX,
    telemetry.playerZ,
    telemetry.playerHeading,
    telemetry.nextWaypointX,
    telemetry.nextWaypointZ,
    telemetry.opponentPositions,
    telemetry.policePositions,
    telemetry.policeRoadblockPositions,
    telemetry.policeOfficerPositions,
    telemetry.wantedLevel,
    telemetry.parkedVehiclePositions,
    telemetry.missionGiverPositions,
    telemetry.controlMode,
    telemetry.activeEventId,
    telemetry.activeStoryMission,
    telemetry.navTargetLabel,
  ]);

  const rpmRatio = Math.min(1, Math.max(0, telemetry.rpm / telemetry.maxRpm));
  const biomeName = getBiomeName(telemetry.playerX, telemetry.playerZ);
  const canExitFreeRoam = telemetry.controlMode === 'driving' && !telemetry.activeEventId;
  const ws = telemetry.weaponState;
  const equippedSpec = ws.equippedWeaponId ? WEAPON_SPECS[ws.equippedWeaponId] : null;
  const equippedAmmo = ws.equippedWeaponId ? ws.inventory[ws.equippedWeaponId] : null;
  const isSniperScope =
    telemetry.controlMode === 'on_foot' &&
    telemetry.onFootCameraMode === 'first_person' &&
    ws.equippedWeaponId === 'sniper_rifle' &&
    ws.isAiming;

  return (
    <>
      {/* 10x Sniper Optic Scope Overlay (1P Sniper ADS) */}
      {isSniperScope && (
        <div
          data-testid="sniper-scope-overlay"
          className="pointer-events-none fixed inset-0 z-[5] flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, transparent 29%, rgba(5, 8, 14, 0.96) 31%, #05080e 100%)',
          }}
        >
          <div className="relative h-[58vmin] w-[58vmin] rounded-full border-2 border-slate-500/70">
            <div className="absolute left-0 right-0 top-1/2 h-px bg-slate-300/75" />
            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-300/75" />
            <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded bg-[#090d16]/85 px-2.5 py-0.5 font-mono-num text-[10px] font-bold tracking-widest text-sky-300">
              10× OPTIC · LSR-50
            </div>
          </div>
        </div>
      )}

      {/* Dynamic On-Foot Crosshair & Hitmarker */}
      {telemetry.controlMode === 'on_foot' && !isSniperScope && (
        <div
          data-testid="combat-crosshair"
          className="pointer-events-none fixed inset-0 z-[5] flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            <div
              className={`h-1.5 w-1.5 rounded-full ${
                ws.isAiming ? 'bg-amber-400' : 'bg-white/90'
              }`}
            />
            {equippedSpec && (
              <>
                <div
                  className="absolute h-0.5 w-2.5 bg-white/85"
                  style={{ transform: `translateX(${-(ws.crosshairSpreadPx + 5)}px)` }}
                />
                <div
                  className="absolute h-0.5 w-2.5 bg-white/85"
                  style={{ transform: `translateX(${ws.crosshairSpreadPx + 5}px)` }}
                />
                <div
                  className="absolute w-0.5 h-2.5 bg-white/85"
                  style={{ transform: `translateY(${-(ws.crosshairSpreadPx + 5)}px)` }}
                />
                <div
                  className="absolute w-0.5 h-2.5 bg-white/85"
                  style={{ transform: `translateY(${ws.crosshairSpreadPx + 5}px)` }}
                />
              </>
            )}
            {ws.hitmarkerType !== 'none' && (
              <div
                data-testid="combat-hitmarker"
                className={`absolute h-6 w-6 ${
                  ws.hitmarkerType === 'kill'
                    ? 'text-rose-500'
                    : ws.hitmarkerType === 'headshot'
                    ? 'text-amber-400'
                    : 'text-white'
                }`}
              >
                <div className="absolute left-1/2 top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-current" />
                <div className="absolute left-1/2 top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-current" />
              </div>
            )}

            {/* Center-Screen Tactical Reload Progress Indicator */}
            {ws.isReloading && (
              <div
                data-testid="reload-progress-indicator"
                className="absolute top-9 flex flex-col items-center gap-1 rounded-lg border border-emerald-400/40 bg-[#090d16]/90 px-3 py-1.5 shadow-lg min-w-[144px]"
              >
                <div className="flex w-full items-center justify-between gap-2 text-[10px] font-display font-bold tracking-wider text-emerald-300">
                  <span>{ws.reloadStageLabel || 'RELOADING'}</span>
                  <span className="font-mono-num">{Math.round(ws.reloadProgress * 100)}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${Math.round(ws.reloadProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Low-Ammo / Out-of-Ammo Prompt */}
            {!ws.isReloading &&
              equippedSpec &&
              equippedAmmo &&
              equippedAmmo.mag <= Math.max(1, Math.floor(equippedSpec.magSize * 0.25)) && (
                <div className="absolute top-9 rounded-md border border-amber-400/45 bg-[#090d16]/88 px-2.5 py-0.5 font-display text-[10px] font-bold tracking-wider text-amber-300 whitespace-nowrap">
                  {equippedAmmo.mag === 0 && equippedAmmo.reserve === 0
                    ? 'NO AMMO'
                    : equippedAmmo.reserve > 0
                    ? '[R] RELOAD'
                    : 'LOW AMMO'}
                </div>
              )}
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* TOP ROW: Mini-map | Race/Police/Story Telemetry | Quick Controls */}
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 sm:gap-3">
          {/* Top-Left: Mobile-Friendly Back Arrow + Mini-Map + District */}
          <div className="flex flex-col items-start gap-1.5 shrink-0">
            <div className="flex items-start gap-2">
              <button
                type="button"
                data-testid="hud-back-btn"
                onClick={onOpenPause}
                aria-label="Open Pause Menu"
                title="Pause / Back (Esc)"
                className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-[#090d16]/90 text-white shadow-xl hover:border-amber-400/60 hover:bg-amber-500 hover:text-slate-950 active:scale-95 transition cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="pointer-events-auto relative flex items-center justify-center rounded-full border-2 border-white/15 bg-[#090d16]/90 p-1 shadow-xl">
                <canvas
                  ref={miniMapRef}
                  width={132}
                  height={132}
                  onClick={onOpenMap}
                  title="Open World Map"
                  className="hud-minimap-canvas h-20 w-20 sm:h-32 sm:w-32 rounded-full cursor-pointer"
                />
                <button
                  type="button"
                  onClick={onOpenMap}
                  aria-label="Open World Map"
                  className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#111624] text-slate-200 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
                >
                  <MapIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="hud-hide-short rounded-md border border-white/10 bg-[#090d16]/85 px-2.5 py-1 text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
              <Compass className="h-3 w-3 text-amber-400" />
              <span>{biomeName}</span>
            </div>
            <div
              data-testid="hud-wallet-badge"
              className="rounded-md border border-amber-400/35 bg-[#090d16]/88 px-2.5 py-1 text-[11px] font-mono-num font-bold text-amber-300 flex items-center gap-1.5"
            >
              <Coins className="h-3 w-3 text-amber-400" />
              <span>{credits.toLocaleString()} CR</span>
              {creditDelta && (
                <span
                  key={creditDelta.key}
                  data-testid="hud-credit-delta"
                  className={`font-mono-num text-[10px] font-bold ${
                    creditDelta.amount > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {creditDelta.amount > 0 ? '+' : ''}
                  {creditDelta.amount.toLocaleString()} CR
                </span>
              )}
            </div>
          </div>

          {/* Top-Center: Wanted Stars / Police Dispatch / Race Status / Story Objective / Prompts */}
          <div className="order-last sm:order-none w-full sm:w-auto sm:min-w-0 flex flex-col items-center gap-1.5">
            {/* Wanted Stars & Pursuit Status Bar */}
            {telemetry.wantedLevel > 0 && (
              <div
                data-testid="hud-wanted-panel"
                className={`flex flex-col items-center gap-1 rounded-xl border bg-[#090d16]/94 px-3 py-1.5 shadow-xl ${
                  telemetry.wantedEvading
                    ? 'border-sky-400/60'
                    : telemetry.bustedProgress > 0.1
                    ? 'border-rose-500/80'
                    : 'border-rose-500/50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-display font-bold uppercase tracking-wider mr-0.5 whitespace-nowrap ${
                      telemetry.bustedProgress > 0.1
                        ? 'text-rose-400'
                        : telemetry.wantedEvading
                        ? telemetry.policeEvadeReason === 'hidden_interior'
                          ? 'text-emerald-300'
                          : 'text-sky-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {telemetry.bustedProgress > 0.1
                      ? 'BUSTED IMMINENT'
                      : telemetry.wantedEvading
                      ? telemetry.policeEvadeReason === 'hidden_interior'
                        ? 'HIDDEN INDOORS'
                        : 'EVADING POLICE'
                      : 'WANTED'}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((starIdx) => (
                      <Star
                        key={starIdx}
                        data-testid={`hud-wanted-star-${starIdx}`}
                        className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                          starIdx <= telemetry.wantedLevel
                            ? telemetry.wantedEvading
                              ? 'fill-sky-400 text-sky-400'
                              : 'fill-amber-400 text-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  {(telemetry.policeUnitCount ?? telemetry.policePositions.length) > 0 && (
                    <span className="font-mono-num text-[10px] font-semibold text-slate-400 ml-0.5 whitespace-nowrap">
                      · {telemetry.policeUnitCount ?? telemetry.policePositions.length}U
                    </span>
                  )}
                </div>
                {telemetry.bustedProgress > 0.05 && (
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 transition-all duration-75"
                      style={{ width: `${Math.round(telemetry.bustedProgress * 100)}%` }}
                    />
                  </div>
                )}
                {telemetry.wantedEvading && (
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        telemetry.policeEvadeReason === 'hidden_interior'
                          ? 'bg-emerald-400'
                          : 'bg-sky-400'
                      }`}
                      style={{ width: `${Math.round(telemetry.wantedEvadeProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Police Dispatch & Escape Alert Banner */}
            {telemetry.policeAlertText && (
              <div
                data-testid="hud-police-alert"
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[11px] font-display font-bold tracking-wide shadow-lg ${
                  telemetry.wantedLevel === 0
                    ? 'border-emerald-400/55 bg-emerald-950/90 text-emerald-200'
                    : telemetry.wantedEvading
                    ? 'border-sky-400/50 bg-[#0b1322]/92 text-sky-200'
                    : 'border-rose-500/55 bg-rose-950/90 text-rose-100'
                }`}
              >
                <Shield
                  className={`h-3.5 w-3.5 shrink-0 ${
                    telemetry.wantedLevel === 0
                      ? 'text-emerald-400'
                      : telemetry.wantedEvading
                      ? 'text-sky-400'
                      : 'text-rose-400'
                  }`}
                />
                <span className="truncate max-w-[260px] sm:max-w-[340px]">
                  {telemetry.policeAlertText}
                </span>
              </div>
            )}

            {/* Active Story Mission Card */}
            {telemetry.activeStoryMission && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-purple-500/45 bg-[#0b101d]/92 px-3.5 py-2 shadow-xl text-xs">
                <Target className="h-4 w-4 text-purple-400 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-white truncate">
                      {telemetry.activeStoryMission.title}
                    </span>
                    <span className="font-mono-num text-[10px] text-purple-300 shrink-0">
                      {telemetry.activeStoryMission.stageIndex + 1}/{telemetry.activeStoryMission.totalStages}
                    </span>
                    {telemetry.activeStoryMission.timeRemainingSec !== null && (
                      <span className="font-mono-num text-[10px] text-amber-300 shrink-0">
                        {formatTime(telemetry.activeStoryMission.timeRemainingSec)}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {telemetry.activeStoryMission.stageLabel}
                    {telemetry.nextWaypointDistM !== null ? ` · ${telemetry.nextWaypointDistM} m` : ''}
                  </div>
                </div>
                {onAbandonStoryMission && (
                  <button
                    type="button"
                    onClick={onAbandonStoryMission}
                    className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-white/10 cursor-pointer shrink-0"
                  >
                    Abort
                  </button>
                )}
              </div>
            )}

            {/* Nearby Story Mission Prompt (hidden on foot while talking right beside Mission Giver to prevent stacked duplicate banners) */}
            {telemetry.nearbyStoryMission &&
              onStartNearbyStoryMission &&
              !(telemetry.controlMode === 'on_foot' && telemetry.npcInteraction?.kind === 'mission_giver') && (
                <button
                  type="button"
                  onClick={() => onStartNearbyStoryMission(telemetry.nearbyStoryMission!.id)}
                  className="pointer-events-auto flex min-h-[40px] items-center gap-2 rounded-xl border border-purple-400/55 bg-purple-950/90 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-900 transition shadow-lg cursor-pointer"
                >
                  <Target className="h-4 w-4 text-purple-300 shrink-0" />
                  <span>
                    Start Mission: {telemetry.nearbyStoryMission.title} (+
                    {telemetry.nearbyStoryMission.rewardCredits.toLocaleString()} CR)
                  </span>
                </button>
              )}

            {/* Race Event Status */}
            {telemetry.activeEventId && (
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 rounded-xl border border-white/15 bg-[#090d16]/90 px-3 py-1.5 sm:px-4 sm:py-2 shadow-xl">
                {telemetry.totalRacers > 1 && (
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">Pos</span>
                    <span className="font-mono-num font-display text-base sm:text-lg font-bold text-amber-400">
                      {telemetry.position}/{telemetry.totalRacers}
                    </span>
                  </div>
                )}
                {telemetry.totalLaps > 1 && (
                  <div className="flex flex-col items-center border-l border-white/10 pl-3 sm:pl-4">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">Lap</span>
                    <span className="font-mono-num font-display text-base sm:text-lg font-bold text-white">
                      {telemetry.lap}/{telemetry.totalLaps}
                    </span>
                  </div>
                )}
                <div className="flex flex-col items-center border-l border-white/10 pl-3 sm:pl-4">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">
                    {telemetry.activeMode === 'drift' ? 'Time Left' : 'Time'}
                  </span>
                  <span className="font-mono-num text-sm sm:text-base font-bold text-slate-100">
                    {telemetry.activeMode === 'drift' && telemetry.targetTimeSec > 0
                      ? formatTime(Math.max(0, telemetry.targetTimeSec - telemetry.elapsedTimeSec))
                      : formatTime(telemetry.elapsedTimeSec)}
                  </span>
                </div>
                {telemetry.activeMode === 'drift' && (
                  <div className="flex flex-col items-center border-l border-white/10 pl-3 sm:pl-4">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">Drift Goal</span>
                    <span className="font-mono-num text-sm sm:text-base font-bold text-sky-400">
                      {telemetry.totalDriftPoints.toLocaleString()} / {telemetry.targetDriftScore.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Next Checkpoint Directional Bearing & Distance */}
            {telemetry.activeEventId &&
              telemetry.raceState === 'racing' &&
              telemetry.nextWaypointDistM !== null &&
              telemetry.nextWaypointBearingRad !== null && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-[#090d16]/88 px-3 py-1 text-xs shadow-lg">
                  <Navigation
                    className="h-3.5 w-3.5 text-amber-400 shrink-0"
                    style={{
                      transform: `rotate(${(-telemetry.nextWaypointBearingRad * 180) / Math.PI}deg)`,
                    }}
                  />
                  <span className="font-mono-num font-semibold text-white">
                    {telemetry.nextWaypointDistM} m
                  </span>
                  <span className="text-[10px] text-slate-400">
                    CP {telemetry.checkpointIndex + 1}/{telemetry.totalCheckpoints}
                  </span>
                </div>
              )}

            {/* Free-Roam GPS Route Banner */}
            {!telemetry.activeEventId &&
              !telemetry.activeStoryMission &&
              telemetry.navTargetLabel &&
              telemetry.nextWaypointDistM !== null &&
              telemetry.nextWaypointBearingRad !== null && (
                <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-sky-400/40 bg-[#090d16]/90 px-3 py-1 text-xs shadow-lg">
                  <Navigation
                    className="h-3.5 w-3.5 text-sky-400 shrink-0"
                    style={{
                      transform: `rotate(${(-telemetry.nextWaypointBearingRad * 180) / Math.PI}deg)`,
                    }}
                  />
                  <span className="font-semibold text-sky-200 truncate max-w-[160px]">
                    {telemetry.navTargetLabel}
                  </span>
                  <span className="font-mono-num text-white">
                    {telemetry.nextWaypointDistM >= 1000
                      ? `${(telemetry.nextWaypointDistM / 1000).toFixed(1)} km`
                      : `${telemetry.nextWaypointDistM} m`}
                  </span>
                  {onClearNavigation && (
                    <button
                      type="button"
                      onClick={onClearNavigation}
                      className="ml-1 text-[10px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}

            {/* Inside Home Estate Room Banner */}
            {telemetry.insideEstateRoom && (
              <div
                data-testid="inside-estate-banner"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-[#090d16]/92 px-3.5 py-1.5 text-xs shadow-lg"
              >
                <Home className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="font-display font-bold tracking-wide text-white">
                  HOME · {telemetry.insideEstateRoom.toUpperCase()}
                </span>
                {telemetry.insideEstateZone === 'garage' && onOpenPersonalGarage && (
                  <button
                    type="button"
                    data-testid="hud-personal-garage-btn"
                    onClick={onOpenPersonalGarage}
                    className="flex min-h-[36px] items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 py-1 font-display text-[11px] font-bold text-sky-200 hover:bg-sky-500/35 active:scale-95 transition cursor-pointer"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Select Car / Garage</span>
                  </button>
                )}
              </div>
            )}

            {/* Inside Shop Status Banner + Persistent Exit Shop */}
            {telemetry.insideShop && (
              <div
                data-testid="inside-shop-banner"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#090d16]/92 px-3.5 py-1.5 text-xs shadow-lg"
              >
                <ShoppingBag
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: telemetry.insideShop.accentColor }}
                />
                <span className="font-display font-bold tracking-wide text-white">
                  INSIDE: {telemetry.insideShop.name}
                </span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-sky-300">
                  {telemetry.onFootCameraMode === 'first_person' ? '1P VIEW' : '3P VIEW'}
                </span>
                {(onExitShop || onStepShop) && (
                  <button
                    type="button"
                    data-testid="hud-exit-shop-btn"
                    onClick={() =>
                      onExitShop
                        ? onExitShop(telemetry.insideShop!.id)
                        : onStepShop?.(telemetry.insideShop!.id, false)
                    }
                    className="flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 font-display text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35 active:scale-95 transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Exit Shop</span>
                  </button>
                )}
              </div>
            )}

            {/* Interactive Home Estate Door / Wardrobe / Garage Bay Prompt */}
            {telemetry.controlMode === 'on_foot' && telemetry.estateInteraction && (
              <div
                data-testid="estate-interaction-banner"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-[#0b101d]/95 px-3.5 py-2 text-xs shadow-xl"
              >
                {onInteractEstate && (
                  <button
                    type="button"
                    data-testid="hud-estate-interact-btn"
                    onClick={onInteractEstate}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-display text-xs font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                  >
                    {telemetry.estateInteraction.action === 'wardrobe' ? (
                      <ShoppingBag className="h-3.5 w-3.5" />
                    ) : telemetry.estateInteraction.action === 'garage_terminal' ||
                      telemetry.estateInteraction.action === 'garage_car' ? (
                      <Wrench className="h-3.5 w-3.5" />
                    ) : (
                      <DoorOpen className="h-3.5 w-3.5" />
                    )}
                    <span>{telemetry.estateInteraction.promptText}</span>
                  </button>
                )}
                {telemetry.estateInteraction.action === 'garage_car' && onOpenPersonalGarage && (
                  <button
                    type="button"
                    onClick={onOpenPersonalGarage}
                    className="flex items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 font-display text-xs font-bold text-sky-200 hover:bg-sky-500/35 transition cursor-pointer"
                  >
                    <Car className="h-3.5 w-3.5" />
                    <span>Select Car</span>
                  </button>
                )}
              </div>
            )}

            {/* Interactive Shop Door & Counter Prompt */}
            {telemetry.controlMode === 'on_foot' && telemetry.shopInteraction && (
              <div
                data-testid="shop-interaction-banner"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-[#0b101d]/95 px-3.5 py-2 text-xs shadow-xl"
              >
                <button
                  type="button"
                  onClick={onInteractShop}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-display text-xs font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                >
                  {telemetry.shopInteraction.action === 'counter' ? (
                    <ShoppingBag className="h-3.5 w-3.5" />
                  ) : (
                    <DoorOpen className="h-3.5 w-3.5" />
                  )}
                  <span>{telemetry.shopInteraction.promptText}</span>
                </button>

                {telemetry.shopInteraction.nearDoor && onStepShop && (
                  <button
                    type="button"
                    onClick={() =>
                      onStepShop(
                        telemetry.shopInteraction!.shopId,
                        !telemetry.shopInteraction!.insideShop
                      )
                    }
                    className="flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-3 py-1.5 font-display text-xs font-bold text-emerald-200 hover:bg-emerald-500/35 transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>
                      {telemetry.shopInteraction.insideShop ? 'Exit Shop' : 'Enter Shop'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Interactive NPC Dialogue Prompt */}
            {telemetry.controlMode === 'on_foot' && telemetry.npcInteraction && onTalkNpc && (
              <div
                data-testid="npc-interaction-banner"
                className="pointer-events-auto flex items-center gap-2 rounded-xl border border-sky-400/50 bg-[#0b101d]/95 px-3.5 py-2 text-xs shadow-xl"
              >
                <button
                  type="button"
                  onClick={onTalkNpc}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 font-display text-xs font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>{telemetry.npcInteraction.promptText}</span>
                </button>
              </div>
            )}

            {/* Enter Vehicle Prompt when On-Foot */}
            {telemetry.controlMode === 'on_foot' && telemetry.nearbyVehicle && (
              <button
                type="button"
                onClick={onToggleEnterExit}
                className="pointer-events-auto flex items-center gap-2 rounded-lg border border-emerald-400/60 bg-emerald-950/90 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900 transition shadow-lg cursor-pointer"
              >
                <Car className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>
                  [F] {telemetry.nearbyVehicle.occupied ? 'Hijack' : 'Enter'}{' '}
                  {telemetry.nearbyVehicle.label}
                </span>
              </button>
            )}

            {/* Wrong Way Alert */}
            {telemetry.wrongWay && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/80 bg-rose-950/90 px-4 py-1.5 text-xs font-display font-bold tracking-widest text-rose-200 shadow-lg">
                <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
                <span>WRONG WAY</span>
              </div>
            )}

            {/* Live Drift Combo Banner */}
            {(telemetry.isDrifting || telemetry.driftScoreCurrent > 0) && (
              <div className="rounded-lg border border-amber-400/50 bg-[#0f131f]/90 px-4 py-1.5 text-center shadow-lg">
                <div className="font-display text-xs font-bold tracking-wider text-amber-400">
                  DRIFT ×{telemetry.driftMultiplier}
                </div>
                <div className="font-mono-num text-xl font-bold text-white">
                  +{Math.round(telemetry.driftScoreCurrent * telemetry.driftMultiplier).toLocaleString()}
                </div>
              </div>
            )}

            {/* Target Practice NPC Live Health Bar */}
            {telemetry.controlMode === 'on_foot' && ws.activeTarget && (
              <div
                data-testid="target-npc-hud"
                className="flex flex-col gap-1 rounded-xl border border-rose-500/45 bg-[#090d16]/92 px-3.5 py-2 shadow-xl min-w-[220px]"
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-display font-bold text-white">
                    {ws.activeTarget.name}
                  </span>
                  <span className="font-mono-num text-[11px] font-bold text-rose-300">
                    {ws.activeTarget.health}/{ws.activeTarget.maxHealth} HP
                    {ws.activeTarget.lastDamage > 0
                      ? ` · -${ws.activeTarget.lastDamage}${
                          ws.activeTarget.wasHeadshot ? ' CRIT' : ''
                        }`
                      : ''}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      ws.activeTarget.health / ws.activeTarget.maxHealth > 0.5
                        ? 'bg-emerald-400'
                        : ws.activeTarget.health / ws.activeTarget.maxHealth > 0.25
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{
                      width: `${Math.round(
                        (ws.activeTarget.health / Math.max(1, ws.activeTarget.maxHealth)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Notification Toast */}
            {telemetry.notificationText && (
              <div className="rounded-lg border border-sky-400/40 bg-[#0b1220]/92 px-4 py-1.5 text-xs font-semibold text-sky-200 shadow-lg">
                {telemetry.notificationText}
              </div>
            )}
          </div>

          {/* Top-Right: Quick Action Buttons */}
          <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 sm:gap-1.5 max-w-[240px] sm:max-w-none shrink-0">
            {telemetry.vehicleOutsideGarage && !telemetry.activeEventId && onReturnVehicleToGarage && (
              <button
                type="button"
                data-testid="hud-return-garage-btn"
                onClick={onReturnVehicleToGarage}
                title="Return Vehicle to Personal Garage"
                className="flex h-11 sm:h-10 items-center gap-1.5 rounded-lg border border-amber-400/40 bg-[#090d16]/88 px-2.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition cursor-pointer whitespace-nowrap"
              >
                <Home className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Return Garage</span>
              </button>
            )}
            {canExitFreeRoam && !showTouchControls && (
              <button
                type="button"
                onClick={onToggleEnterExit}
                title="Exit Vehicle (F)"
                className="flex h-10 items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-[#090d16]/88 px-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Exit (F)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCycleCamera}
              title={
                telemetry.controlMode === 'on_foot'
                  ? `Camera: ${telemetry.onFootCameraMode === 'first_person' ? 'First-Person' : 'Third-Person'} (C)`
                  : `Camera: ${telemetry.cameraMode} (C)`
              }
              className="flex h-11 min-w-[44px] sm:h-10 sm:min-w-0 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#090d16]/88 px-2.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition cursor-pointer"
            >
              <Camera className="h-4 w-4 text-sky-400" />
              <span className="hidden sm:inline capitalize">
                {telemetry.controlMode === 'on_foot'
                  ? telemetry.onFootCameraMode === 'first_person'
                    ? '1P View'
                    : '3P View'
                  : telemetry.cameraMode}
              </span>
            </button>
            <button
              type="button"
              onClick={onCycleTime}
              title={`Time: ${timeOfDay}`}
              className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#090d16]/88 text-amber-300 hover:bg-white/10 transition cursor-pointer"
            >
              <Sun className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onCycleWeather}
              title={`Weather: ${weather}`}
              className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#090d16]/88 text-sky-300 hover:bg-white/10 transition cursor-pointer"
            >
              <CloudRain className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => input.triggerAction('headlights')}
              title="Toggle Headlights (H)"
              className={`flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#090d16]/88 hover:bg-white/10 transition cursor-pointer ${
                telemetry.headlightsOn ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              <Lightbulb className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onResetCar}
              title={telemetry.controlMode === 'on_foot' ? 'Return to Plaza (R)' : 'Reset Vehicle (R)'}
              className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#090d16]/88 text-slate-300 hover:bg-white/10 transition cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#090d16]/88 text-slate-300 hover:bg-white/10 transition cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {onTogglePerfMonitor && (
              <button
                type="button"
                data-testid="hud-perf-toggle-btn"
                onClick={onTogglePerfMonitor}
                title="Toggle Developer Performance Monitor (F3)"
                className={`flex h-11 min-w-[44px] sm:h-10 sm:min-w-0 items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-mono-num font-bold transition cursor-pointer ${
                  showPerfMonitor
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-300'
                    : 'border-white/15 bg-[#090d16]/88 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">PERF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPause}
              title="Pause (Esc)"
              className="flex h-11 min-w-[44px] sm:h-10 sm:min-w-0 items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-[#090d16]/90 px-2.5 sm:px-3 text-xs font-semibold text-amber-300 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
            >
              <Pause className="h-4 w-4" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </div>

        {/* CENTER COUNTDOWN OVERLAY */}
        {telemetry.raceState === 'countdown' && (
          <div className="flex items-center justify-center">
            <div className="font-display text-7xl font-bold tracking-tight text-amber-400 drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
              {telemetry.countdownValue > 0 ? telemetry.countdownValue : 'GO!'}
            </div>
          </div>
        )}

        {/* BOTTOM ROW: Controls hint (left) & Speedometer / On-Foot Status (right) */}
        <div className="flex items-end justify-between">
          {!showTouchControls ? (
            <div className="hidden md:flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#090d16]/82 px-3 py-1.5 text-[11px] text-slate-300">
              {telemetry.controlMode === 'on_foot' ? (
                <>
                  <span>WASD Move</span>
                  <span className="text-slate-600">·</span>
                  <span>LMB Shoot</span>
                  <span className="text-slate-600">·</span>
                  <span>RMB / V Aim</span>
                  <span className="text-slate-600">·</span>
                  <span>R Reload</span>
                  <span className="text-slate-600">·</span>
                  <span>Tab / 1-4 Weapons</span>
                  <span className="text-slate-600">·</span>
                  <span>C 1P/3P</span>
                  <span className="text-slate-600">·</span>
                  <span>F Vehicle</span>
                </>
              ) : (
                <>
                  <span>WASD / Arrows Drive</span>
                  <span className="text-slate-600">·</span>
                  <span>Space Handbrake</span>
                  <span className="text-slate-600">·</span>
                  <span>Shift Nitro</span>
                  <span className="text-slate-600">·</span>
                  <span>G Horn</span>
                  <span className="text-slate-600">·</span>
                  <span>F Exit</span>
                  <span className="text-slate-600">·</span>
                  <span>C Camera</span>
                </>
              )}
            </div>
          ) : (
            <div />
          )}

          {telemetry.controlMode === 'on_foot' ? (
            <div
              className={`pointer-events-auto flex flex-col gap-1.5 sm:gap-2 ${
                showTouchControls ? 'hud-landscape-bottom mb-44 sm:mb-46' : ''
              }`}
            >
              {/* Equipped Weapon & Ammunition HUD Card */}
              <div
                data-testid="weapon-ammo-hud"
                className="rounded-2xl border border-white/12 bg-[#090d16]/90 px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-2xl min-w-[178px] sm:min-w-[206px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      {equippedSpec ? `[${equippedSpec.slotKey}] ${equippedSpec.category}` : 'No Weapon Equipped'}
                    </div>
                    <div className="font-display text-xs font-bold text-white truncate">
                      {equippedSpec ? equippedSpec.name : 'Unarmed'}
                    </div>
                  </div>
                  {equippedSpec && equippedAmmo && (
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-lg font-bold leading-none text-amber-300">
                        {equippedAmmo.mag}
                        <span className="text-xs text-slate-400"> / {equippedAmmo.reserve}</span>
                      </div>
                    </div>
                  )}
                </div>

                {ws.isReloading && (
                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between text-[9px] font-display font-bold tracking-wider text-emerald-300">
                      <span>{ws.reloadStageLabel || 'RELOADING'}</span>
                      <span className="font-mono-num">{Math.round(ws.reloadProgress * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-75"
                        style={{ width: `${Math.round(ws.reloadProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between gap-1.5">
                  {onOpenWeapons && (
                    <button
                      type="button"
                      data-testid="hud-weapons-btn"
                      onClick={onOpenWeapons}
                      className="flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[10px] font-display font-bold text-amber-200 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
                    >
                      <Swords className="h-3 w-3" />
                      <span>Arsenal ({ws.unlockedWeaponIds.length}/4)</span>
                    </button>
                  )}
                  {equippedSpec && onReloadWeapon && (
                    <button
                      type="button"
                      data-testid="hud-reload-btn"
                      onClick={onReloadWeapon}
                      className="flex min-h-[34px] items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-display font-bold text-emerald-200 hover:bg-emerald-500 hover:text-slate-950 transition cursor-pointer"
                    >
                      <RotateCw className="h-3 w-3" />
                      <span>R</span>
                    </button>
                  )}
                  {equippedSpec && onToggleAim && (
                    <button
                      type="button"
                      data-testid="hud-aim-btn"
                      onClick={onToggleAim}
                      className={`flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-display font-bold transition cursor-pointer ${
                        ws.isAiming
                          ? 'border-amber-300 bg-amber-500 text-slate-950'
                          : 'border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-400 hover:text-slate-950'
                      }`}
                    >
                      <Crosshair className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Player Vitals & KOs */}
              <div className="rounded-2xl border border-white/12 bg-[#090d16]/90 px-3 py-2 sm:px-4 sm:py-3 shadow-2xl min-w-[164px] sm:min-w-[206px]">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  {!showTouchControls ? (
                    <span className="flex items-center gap-1 text-amber-300">
                      <Coins className="h-3 w-3" />
                      <span className="font-mono-num">{credits.toLocaleString()} CR</span>
                    </span>
                  ) : (
                    <span className="text-[9px] text-slate-400">VITALS</span>
                  )}
                  <span className="font-mono-num text-slate-200">
                    {ws.eliminationsCount} KOs · {telemetry.speedKmh} km/h
                  </span>
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <div className="flex items-center gap-2">
                    <Heart className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all duration-100 ${
                          telemetry.playerHealth > 35 ? 'bg-emerald-400' : 'bg-rose-500'
                        }`}
                        style={{ width: `${telemetry.playerHealth}%` }}
                      />
                    </div>
                  </div>
                  {telemetry.playerArmor > 0 && (
                    <div className="flex items-center gap-2">
                      <Shield className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-sky-400 transition-all duration-100"
                          style={{ width: `${telemetry.playerArmor}%` }}
                        />
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Zap className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-amber-400 transition-all duration-75"
                        style={{ width: `${telemetry.playerStamina}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-2xl border border-white/12 bg-[#090d16]/90 px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-2xl ${
                showTouchControls ? 'hud-landscape-bottom mb-36 sm:mb-40' : ''
              }`}
            >
              <div className="flex items-center gap-4">
                {/* Gear Indicator */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-white/12 bg-[#121826] px-3 py-1.5 min-w-[46px]">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">Gear</span>
                  <span className="font-display font-mono-num text-2xl font-bold text-amber-400 leading-none mt-0.5">
                    {telemetry.gear}
                  </span>
                </div>

                {/* Speed & RPM bar */}
                <div className="flex flex-col min-w-[128px]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display font-mono-num text-4xl font-bold text-white leading-none">
                      {telemetry.speedKmh}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">KM/H</span>
                  </div>

                  {/* RPM Segmented Bar */}
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-75 ${
                        rpmRatio > 0.85 ? 'bg-rose-500' : rpmRatio > 0.6 ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${Math.round(rpmRatio * 100)}%` }}
                    />
                  </div>

                  {/* Nitro Bar */}
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-[9px] font-semibold uppercase tracking-wider text-sky-400">
                      N2O
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all duration-75 ${
                          telemetry.isBoosting ? 'bg-white' : 'bg-sky-400'
                        }`}
                        style={{ width: `${telemetry.nitro}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Touch Controls */}
      {showTouchControls && (
        <MobileControls
          input={input}
          mode={mobileControlMode}
          controlMode={telemetry.controlMode}
          onFootCameraMode={telemetry.onFootCameraMode}
          canEnterVehicle={Boolean(telemetry.nearbyVehicle)}
          canExitVehicle={canExitFreeRoam}
          nearbyVehicleLabel={telemetry.nearbyVehicle?.label || null}
          insideShop={telemetry.insideShop}
          shopInteraction={telemetry.shopInteraction}
          npcInteraction={telemetry.npcInteraction}
          nearbyStoryMission={telemetry.nearbyStoryMission}
          insideEstateZone={telemetry.insideEstateZone}
          estateInteraction={telemetry.estateInteraction}
          vehicleOutsideGarage={telemetry.vehicleOutsideGarage}
          weaponState={telemetry.weaponState}
          onSwitchCamera={onCycleCamera}
          onToggleEnterExit={onToggleEnterExit}
          onHonk={onHonk}
          onInteractShop={onInteractShop}
          onStepShop={onStepShop}
          onExitShop={onExitShop}
          onInteractEstate={onInteractEstate}
          onOpenPersonalGarage={onOpenPersonalGarage}
          onTalkNpc={onTalkNpc}
          onStartNearbyMission={onStartNearbyStoryMission}
          onOpenWeapons={onOpenWeapons}
          onReloadWeapon={onReloadWeapon}
          onToggleAim={onToggleAim}
        />
      )}
    </>
  );
};
