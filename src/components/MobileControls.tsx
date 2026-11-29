import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Car,
  Crosshair,
  DoorOpen,
  Flame,
  Home,
  LogOut,
  MessageSquare,
  Octagon,
  RotateCw,
  ShoppingBag,
  Swords,
  Target,
  Volume2,
  Wrench,
  Zap,
} from 'lucide-react';
import { InputManager } from '../game/input/InputManager';
import {
  EstateInteractionState,
  EstateZone,
  MobileControlMode,
  NpcInteractionState,
  OnFootCameraMode,
  PlayerControlMode,
  ShopInteractionState,
  WeaponHudState,
} from '../game/types';

interface MobileControlsProps {
  input: InputManager;
  mode: MobileControlMode;
  controlMode: PlayerControlMode;
  onFootCameraMode?: OnFootCameraMode;
  canEnterVehicle: boolean;
  canExitVehicle: boolean;
  nearbyVehicleLabel?: string | null;
  insideShop?: { id: string; name: string } | null;
  shopInteraction?: ShopInteractionState | null;
  npcInteraction?: NpcInteractionState | null;
  nearbyStoryMission?: { id: string; title: string; giver: string; rewardCredits: number } | null;
  insideEstateZone?: EstateZone | null;
  estateInteraction?: EstateInteractionState | null;
  vehicleOutsideGarage?: boolean;
  weaponState?: WeaponHudState;
  onSwitchCamera: () => void;
  onToggleEnterExit: () => void;
  onHonk: () => void;
  onInteractShop?: () => void;
  onStepShop?: (shopId: string, entering: boolean) => void;
  onExitShop?: (shopId: string) => void;
  onInteractEstate?: () => void;
  onOpenPersonalGarage?: () => void;
  onTalkNpc?: () => void;
  onStartNearbyMission?: (missionId: string) => void;
  onOpenWeapons?: () => void;
  onReloadWeapon?: () => void;
  onToggleAim?: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  input,
  mode,
  controlMode,
  onFootCameraMode = 'third_person',
  canEnterVehicle,
  canExitVehicle,
  nearbyVehicleLabel,
  insideShop,
  shopInteraction,
  npcInteraction,
  nearbyStoryMission,
  insideEstateZone,
  estateInteraction,
  vehicleOutsideGarage,
  weaponState,
  onSwitchCamera,
  onToggleEnterExit,
  onHonk,
  onInteractShop,
  onStepShop,
  onExitShop,
  onInteractEstate,
  onOpenPersonalGarage,
  onTalkNpc,
  onStartNearbyMission,
  onOpenWeapons,
  onReloadWeapon,
  onToggleAim,
}) => {
  const [wheelAngle, setWheelAngle] = useState(0);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const lastWheelPointerAngleRef = useRef<number | null>(null);
  const wheelAngleRef = useRef(0);
  const wheelPointerIdRef = useRef<number | null>(null);

  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const shootPointerIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);
  const [shooting, setShooting] = useState(false);

  const leftPressedRef = useRef(false);
  const rightPressedRef = useRef(false);

  useEffect(() => {
    return () => {
      leftPressedRef.current = false;
      rightPressedRef.current = false;
      shootPointerIdRef.current = null;
      input.touchState.throttle = 0;
      input.touchState.brake = 0;
      input.touchState.steer = 0;
      input.touchState.handbrake = false;
      input.touchState.nitro = false;
      input.touchJoystick.x = 0;
      input.touchJoystick.y = 0;
      input.touchJoystick.sprint = false;
      input.touchJoystick.jump = false;
      input.touchCombat.fire = false;
      input.touchCombat.justFired = false;
      setShooting(false);
    };
  }, [input, mode, controlMode]);

  const syncSteerButtons = () => {
    const l = leftPressedRef.current ? 1 : 0;
    const r = rightPressedRef.current ? 1 : 0;
    input.touchState.steer = l - r;
  };

  const setLeft = (down: boolean) => {
    leftPressedRef.current = down;
    syncSteerButtons();
  };

  const setRight = (down: boolean) => {
    rightPressedRef.current = down;
    syncSteerButtons();
  };

  const safeSetPointerCapture = (el: EventTarget & Element, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic events lacking active native pointer id
    }
  };

  // Virtual Analog Joystick Handlers
  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    if (!joyRef.current) return;
    const rect = joyRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(24, rect.width * 0.36);
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clampedDist : 0;

    setJoyKnob({ x: kx, y: ky });
    input.touchJoystick.x = kx / maxR; // +right, -left
    input.touchJoystick.y = -(ky / maxR); // +up, -down
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    joyPointerIdRef.current = e.pointerId;
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    input.touchJoystick.x = 0;
    input.touchJoystick.y = 0;
  };

  // Virtual Wheel Handlers
  const getPointerAngle = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!wheelRef.current) return 0;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    return Math.atan2(e.clientX - cx, -(e.clientY - cy));
  };

  const handleWheelDown = (e: React.PointerEvent<HTMLDivElement>) => {
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    wheelPointerIdRef.current = e.pointerId;
    const pointerAngle = getPointerAngle(e);
    lastWheelPointerAngleRef.current = pointerAngle;
    const clamped = Math.max(-1.25, Math.min(1.25, pointerAngle * 0.5));
    wheelAngleRef.current = clamped;
    setWheelAngle(clamped);
    input.touchState.steer = -(clamped / 1.25);
  };

  const handleWheelMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId || lastWheelPointerAngleRef.current === null) {
      return;
    }
    const nextPointerAngle = getPointerAngle(e);
    let delta = nextPointerAngle - lastWheelPointerAngleRef.current;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    lastWheelPointerAngleRef.current = nextPointerAngle;

    const clamped = Math.max(-1.35, Math.min(1.35, wheelAngleRef.current + delta));
    wheelAngleRef.current = clamped;
    setWheelAngle(clamped);
    input.touchState.steer = -(clamped / 1.35);
  };

  const resetWheel = () => {
    wheelPointerIdRef.current = null;
    lastWheelPointerAngleRef.current = null;
    wheelAngleRef.current = 0;
    setWheelAngle(0);
    input.touchState.steer = 0;
  };

  const useJoystickLeft = controlMode === 'on_foot' || mode === 'joystick';
  const hasEquippedWeapon = Boolean(weaponState?.equippedWeaponId);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between p-3 pb-4 sm:p-6">
      {/* Left Side: Virtual Joystick / Steering Wheel / Touch Steering Buttons */}
      <div className="pointer-events-auto flex items-end gap-2.5 sm:gap-3">
        {useJoystickLeft ? (
          <div
            ref={joyRef}
            aria-label={controlMode === 'on_foot' ? 'Movement Joystick' : 'Steering Joystick'}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="relative flex h-24 w-24 sm:h-32 sm:w-32 items-center justify-center rounded-full border-2 border-white/25 bg-[#0c1018]/78 shadow-xl touch-none"
          >
            <div className="h-14 w-14 sm:h-20 sm:w-20 rounded-full border border-white/10" />
            <div
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              className="absolute h-10 w-10 sm:h-12 sm:w-12 rounded-full border-2 border-amber-400 bg-amber-500/85 shadow-lg pointer-events-none"
            />
          </div>
        ) : mode === 'buttons' ? (
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="Steer Left"
              onPointerDown={(e) => {
                setLeft(true);
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => setLeft(false)}
              onPointerCancel={() => setLeft(false)}
              className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/20 bg-[#0c1018]/85 text-white active:scale-95 active:bg-amber-500 active:text-slate-950 transition touch-none"
            >
              <ArrowLeft className="h-6 w-6 sm:h-7 sm:w-7" />
            </button>
            <button
              type="button"
              aria-label="Steer Right"
              onPointerDown={(e) => {
                setRight(true);
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => setRight(false)}
              onPointerCancel={() => setRight(false)}
              className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/20 bg-[#0c1018]/85 text-white active:scale-95 active:bg-amber-500 active:text-slate-950 transition touch-none"
            >
              <ArrowRight className="h-6 w-6 sm:h-7 sm:w-7" />
            </button>
          </div>
        ) : (
          <div
            ref={wheelRef}
            onPointerDown={handleWheelDown}
            onPointerMove={handleWheelMove}
            onPointerUp={resetWheel}
            onPointerCancel={resetWheel}
            style={{ transform: `rotate(${(wheelAngle * 180) / Math.PI}deg)` }}
            className="flex h-24 w-24 sm:h-32 sm:w-32 items-center justify-center rounded-full border-4 border-amber-400/70 bg-[#0c1018]/80 shadow-xl touch-none"
          >
            <div className="h-16 w-16 sm:h-24 sm:w-24 rounded-full border-2 border-white/20 flex items-center justify-center">
              <div className="h-2 w-12 sm:w-16 rounded-full bg-amber-400" />
            </div>
          </div>
        )}
      </div>

      {/* Right Side: Contextual On-Foot vs Driving Action Cluster */}
      {controlMode === 'on_foot' ? (
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {(shopInteraction || insideShop) && (
            <div className="flex flex-wrap justify-end items-center gap-1.5">
              {shopInteraction && onInteractShop && (
                <button
                  type="button"
                  data-testid="mobile-shop-btn"
                  onClick={onInteractShop}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-500 px-3.5 py-2 font-display text-[11px] font-bold text-slate-950 shadow-lg active:scale-95 transition whitespace-nowrap touch-none"
                >
                  {shopInteraction.action === 'counter' ? (
                    <ShoppingBag className="h-3.5 w-3.5" />
                  ) : (
                    <DoorOpen className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {shopInteraction.action === 'counter'
                      ? shopInteraction.shopKind === 'weapon_shop'
                        ? 'BUY WEAPONS'
                        : shopInteraction.shopKind === 'apparel'
                        ? 'BUY CLOTHES'
                        : shopInteraction.shopKind === 'barber'
                        ? 'HAIRCUT'
                        : 'BUY'
                      : shopInteraction.doorOpen
                      ? 'CLOSE DOOR'
                      : 'OPEN DOOR'}
                  </span>
                </button>
              )}
              {(insideShop || shopInteraction?.nearDoor) && (onExitShop || onStepShop) && (
                <button
                  type="button"
                  data-testid="mobile-enter-exit-shop-btn"
                  onClick={() => {
                    if (insideShop) {
                      if (onExitShop) onExitShop(insideShop.id);
                      else onStepShop?.(insideShop.id, false);
                    } else if (shopInteraction) {
                      onStepShop?.(shopInteraction.shopId, !shopInteraction.insideShop);
                    }
                  }}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-emerald-500/90 px-3.5 py-2 font-display text-[11px] font-bold text-slate-950 shadow-lg active:scale-95 transition whitespace-nowrap touch-none"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{insideShop || shopInteraction?.insideShop ? 'EXIT SHOP' : 'ENTER'}</span>
                </button>
              )}
            </div>
          )}
          {npcInteraction && onTalkNpc && (
            <button
              type="button"
              data-testid="mobile-talk-btn"
              onClick={onTalkNpc}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-300/60 bg-sky-500 px-3.5 py-2 font-display text-[11px] font-bold text-slate-950 shadow-lg active:scale-95 transition whitespace-nowrap touch-none"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>TALK · {npcInteraction.name.split(' ')[0].toUpperCase()}</span>
            </button>
          )}
          {!npcInteraction && nearbyStoryMission && onStartNearbyMission && (
            <button
              type="button"
              data-testid="mobile-mission-btn"
              onClick={() => onStartNearbyMission(nearbyStoryMission.id)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-purple-400/60 bg-purple-600 px-3.5 py-2 font-display text-[11px] font-bold text-white shadow-lg active:scale-95 transition whitespace-nowrap touch-none"
            >
              <Target className="h-3.5 w-3.5" />
              <span>START MISSION</span>
            </button>
          )}
          {(estateInteraction || insideEstateZone === 'garage') && (
            <div className="flex flex-wrap justify-end items-center gap-1.5">
              {estateInteraction && onInteractEstate && (
                <button
                  type="button"
                  data-testid="mobile-estate-interact-btn"
                  onClick={onInteractEstate}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-500 px-3.5 py-2 font-display text-[11px] font-bold text-slate-950 shadow-lg active:scale-95 transition whitespace-nowrap touch-none"
                >
                  {estateInteraction.action === 'wardrobe' ? (
                    <ShoppingBag className="h-3.5 w-3.5" />
                  ) : estateInteraction.action === 'garage_terminal' || estateInteraction.action === 'garage_car' ? (
                    <Wrench className="h-3.5 w-3.5" />
                  ) : (
                    <DoorOpen className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {estateInteraction.action === 'front_door'
                      ? estateInteraction.doorOpen
                        ? 'CLOSE DOOR'
                        : 'EXIT / OPEN DOOR'
                      : estateInteraction.action === 'garage_link_door'
                      ? estateInteraction.doorOpen
                        ? 'CLOSE DOOR'
                        : 'ENTER GARAGE'
                      : estateInteraction.action === 'garage_bay_door'
                      ? estateInteraction.doorOpen
                        ? 'CLOSE BAY'
                        : 'OPEN BAY DOOR'
                      : estateInteraction.action === 'wardrobe'
                      ? 'WARDROBE'
                      : 'SELECT CAR'}
                  </span>
                </button>
              )}
              {insideEstateZone === 'garage' && onOpenPersonalGarage && (
                <button
                  type="button"
                  data-testid="mobile-personal-garage-btn"
                  onClick={onOpenPersonalGarage}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-400/60 bg-[#0c1018]/92 px-3.5 py-2 font-display text-[11px] font-bold text-sky-200 shadow-lg active:scale-95 transition whitespace-nowrap touch-none"
                >
                  <Home className="h-3.5 w-3.5 text-sky-400" />
                  <span>GARAGE</span>
                </button>
              )}
            </div>
          )}
          {canEnterVehicle && (
            <button
              type="button"
              data-testid="mobile-enter-vehicle-btn"
              onClick={onToggleEnterExit}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-500/90 px-3.5 py-2 font-display text-xs font-bold text-slate-950 shadow-lg active:scale-95 transition whitespace-nowrap touch-none"
            >
              <Car className="h-4 w-4" />
              <span>ENTER {nearbyVehicleLabel ? nearbyVehicleLabel.toUpperCase() : 'VEHICLE'}</span>
            </button>
          )}

          {/* Combat & Camera Utility Row */}
          <div className="flex flex-wrap justify-end items-center gap-1.5 max-w-[216px] sm:max-w-none">
            {onOpenWeapons && (
              <button
                type="button"
                data-testid="mobile-weapons-btn"
                aria-label="Weapon Selection"
                onClick={onOpenWeapons}
                className="flex h-11 min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-amber-400/45 bg-[#0c1018]/90 px-2 font-display text-[9px] font-bold text-amber-300 active:scale-95 transition touch-none"
              >
                <Swords className="h-4 w-4" />
                <span>WEAPONS</span>
              </button>
            )}
            {onReloadWeapon && (
              <button
                type="button"
                data-testid="mobile-reload-btn"
                aria-label="Reload Weapon"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onReloadWeapon();
                }}
                className={`flex h-11 w-12 flex-col items-center justify-center gap-0.5 rounded-xl border font-display text-[9px] font-bold active:scale-95 transition touch-none ${
                  hasEquippedWeapon
                    ? 'border-emerald-400/45 bg-[#0c1018]/90 text-emerald-300'
                    : 'border-white/15 bg-[#0c1018]/70 text-slate-500'
                }`}
              >
                <RotateCw className="h-4 w-4" />
                <span>RELOAD</span>
              </button>
            )}
            {onToggleAim && (
              <button
                type="button"
                data-testid="mobile-aim-btn"
                aria-label="Toggle Aim Down Sights"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onToggleAim();
                }}
                className={`flex h-11 w-12 flex-col items-center justify-center gap-0.5 rounded-xl border font-display text-[9px] font-bold active:scale-95 transition touch-none ${
                  weaponState?.isAiming
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : 'border-sky-400/45 bg-[#0c1018]/90 text-sky-300'
                }`}
              >
                <Crosshair className="h-4 w-4" />
                <span>AIM</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Toggle First or Third Person Camera"
              onClick={onSwitchCamera}
              className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-sky-400/45 bg-[#0c1018]/90 font-display text-[9px] font-bold text-sky-300 active:scale-95 transition touch-none"
            >
              <Camera className="h-4 w-4" />
              <span>{onFootCameraMode === 'first_person' ? '1P' : '3P'}</span>
            </button>
          </div>

          {/* Primary Thumb Action Row: Sprint, Jump, Shoot */}
          <div className="flex items-end gap-2">
            <button
              type="button"
              aria-label="Sprint"
              onPointerDown={(e) => {
                input.touchJoystick.sprint = true;
                setSprinting(true);
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => {
                input.touchJoystick.sprint = false;
                setSprinting(false);
              }}
              onPointerCancel={() => {
                input.touchJoystick.sprint = false;
                setSprinting(false);
              }}
              className={`flex h-12 w-12 sm:h-14 sm:w-14 flex-col items-center justify-center gap-0.5 rounded-2xl border font-display text-[9px] font-bold transition touch-none ${
                sprinting
                  ? 'border-amber-300 bg-amber-500 text-slate-950'
                  : 'border-amber-400/45 bg-[#0c1018]/85 text-amber-300'
              }`}
            >
              <Zap className="h-4 w-4" />
              <span>SPRINT</span>
            </button>

            <button
              type="button"
              aria-label="Jump"
              onPointerDown={(e) => {
                input.touchJoystick.jump = true;
                input.triggerAction('jump');
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => {
                input.touchJoystick.jump = false;
              }}
              onPointerCancel={() => {
                input.touchJoystick.jump = false;
              }}
              className="flex h-12 w-12 sm:h-14 sm:w-14 flex-col items-center justify-center gap-0.5 rounded-2xl border border-sky-400/60 bg-sky-500/25 font-display text-[9px] font-bold text-sky-200 active:scale-95 active:bg-sky-400 active:text-slate-950 transition touch-none"
            >
              <ArrowUp className="h-5 w-5" />
              <span>JUMP</span>
            </button>

            <button
              type="button"
              data-testid="mobile-shoot-btn"
              aria-label="Shoot Weapon"
              onPointerDown={(e) => {
                shootPointerIdRef.current = e.pointerId;
                input.touchCombat.fire = true;
                input.touchCombat.justFired = true;
                setShooting(true);
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={(e) => {
                if (shootPointerIdRef.current === null || shootPointerIdRef.current === e.pointerId) {
                  shootPointerIdRef.current = null;
                  input.touchCombat.fire = false;
                  setShooting(false);
                }
              }}
              onPointerCancel={(e) => {
                if (shootPointerIdRef.current === null || shootPointerIdRef.current === e.pointerId) {
                  shootPointerIdRef.current = null;
                  input.touchCombat.fire = false;
                  setShooting(false);
                }
              }}
              className={`flex h-15 w-16 sm:h-18 sm:w-20 flex-col items-center justify-center gap-0.5 rounded-2xl border font-display text-xs font-bold tracking-wider transition touch-none ${
                shooting
                  ? 'border-rose-300 bg-rose-500 text-white scale-95'
                  : hasEquippedWeapon
                  ? 'border-rose-400/70 bg-rose-600/35 text-rose-100'
                  : 'border-white/20 bg-[#0c1018]/80 text-slate-400'
              }`}
            >
              <Crosshair className="h-5 w-5" />
              <span>SHOOT</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pointer-events-auto flex flex-col items-end gap-2 sm:gap-3">
          <div className="flex flex-wrap justify-end items-center gap-1 sm:gap-2 max-w-[236px] sm:max-w-none">
            {(insideEstateZone === 'garage' || vehicleOutsideGarage) && onOpenPersonalGarage && (
              <button
                type="button"
                data-testid="mobile-driving-garage-btn"
                aria-label="Open Personal Garage"
                onClick={onOpenPersonalGarage}
                className="flex h-11 items-center gap-1 rounded-xl border border-sky-400/45 bg-sky-500/20 px-3 text-[11px] font-bold text-sky-200 active:scale-95 transition whitespace-nowrap touch-none"
              >
                <Home className="h-4 w-4" />
                <span>GARAGE</span>
              </button>
            )}
            {canExitVehicle && (
              <button
                type="button"
                data-testid="mobile-exit-vehicle-btn"
                aria-label="Exit Vehicle"
                onClick={onToggleEnterExit}
                className="flex h-11 items-center gap-1 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3 text-[11px] font-bold text-emerald-200 active:scale-95 transition whitespace-nowrap touch-none"
              >
                <LogOut className="h-4 w-4" />
                <span>EXIT</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Horn"
              onClick={onHonk}
              className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-xl border border-white/20 bg-[#0c1018]/85 text-slate-200 active:scale-95 transition touch-none"
            >
              <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              aria-label="Camera View"
              onClick={onSwitchCamera}
              className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-xl border border-white/20 bg-[#0c1018]/85 text-slate-200 active:scale-95 transition touch-none"
            >
              <Camera className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              aria-label="Nitro Boost"
              onPointerDown={(e) => {
                input.touchState.nitro = true;
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => {
                input.touchState.nitro = false;
              }}
              onPointerCancel={() => {
                input.touchState.nitro = false;
              }}
              className="flex h-11 w-12 sm:h-12 sm:w-14 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/20 text-sky-300 active:scale-95 active:bg-sky-400 active:text-slate-950 transition touch-none"
            >
              <Flame className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              aria-label="Handbrake"
              onPointerDown={(e) => {
                input.touchState.handbrake = true;
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => {
                input.touchState.handbrake = false;
              }}
              onPointerCancel={() => {
                input.touchState.handbrake = false;
              }}
              className="flex h-11 w-12 sm:h-12 sm:w-14 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20 text-amber-300 active:scale-95 active:bg-amber-400 active:text-slate-950 transition touch-none"
            >
              <Octagon className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>

          <div className="flex items-end gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="Brake and Reverse"
              onPointerDown={(e) => {
                input.touchState.brake = 1;
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => {
                input.touchState.brake = 0;
              }}
              onPointerCancel={() => {
                input.touchState.brake = 0;
              }}
              className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-rose-500/50 bg-rose-950/75 font-display text-[11px] sm:text-xs font-bold tracking-wider text-rose-200 active:scale-95 active:bg-rose-500 active:text-white transition touch-none"
            >
              BRAKE
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              onPointerDown={(e) => {
                input.touchState.throttle = 1;
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerUp={() => {
                input.touchState.throttle = 0;
              }}
              onPointerCancel={() => {
                input.touchState.throttle = 0;
              }}
              className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-emerald-400/60 bg-emerald-500/25 font-display text-xs sm:text-sm font-bold tracking-wider text-emerald-200 active:scale-95 active:bg-emerald-500 active:text-slate-950 transition touch-none"
            >
              GAS
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
