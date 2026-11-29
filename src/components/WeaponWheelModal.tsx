import React, { useEffect, useState } from 'react';
import { ArrowLeft, Crosshair, Lock, ShieldOff, Target, X } from 'lucide-react';
import { WEAPON_ORDER, WEAPON_SPECS } from '../game/data/weapons';
import { WeaponHudState, WeaponId } from '../game/types';

interface WeaponWheelModalProps {
  weaponState: WeaponHudState;
  onSelectWeapon: (weaponId: WeaponId | null) => void;
  onBack?: () => void;
  onClose: () => void;
}

const WHEEL_SECTORS: Array<{
  id: WeaponId;
  startDeg: number;
  endDeg: number;
  labelX: number;
  labelY: number;
  slotLabel: string;
}> = [
  { id: 'pistol', startDeg: -135, endDeg: -45, labelX: 160, labelY: 54, slotLabel: '1' },
  { id: 'shotgun', startDeg: -45, endDeg: 45, labelX: 264, labelY: 160, slotLabel: '2' },
  { id: 'assault_rifle', startDeg: 45, endDeg: 135, labelX: 160, labelY: 266, slotLabel: '3' },
  { id: 'sniper_rifle', startDeg: 135, endDeg: 225, labelX: 56, labelY: 160, slotLabel: '4' },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
) {
  const gap = 2.5;
  const s = startDeg + gap;
  const e = endDeg - gap;
  const p1 = polarToCartesian(cx, cy, rOuter, s);
  const p2 = polarToCartesian(cx, cy, rOuter, e);
  const p3 = polarToCartesian(cx, cy, rInner, e);
  const p4 = polarToCartesian(cx, cy, rInner, s);
  const largeArc = e - s <= 180 ? '0' : '1';
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function WeaponSilhouette({ weaponId, className = '' }: { weaponId: WeaponId; className?: string }) {
  if (weaponId === 'pistol') {
    return (
      <svg viewBox="0 0 64 36" className={className} fill="currentColor">
        <path d="M10 10h34v7H27l-3 14h-9l3-14h-8v-7zm35 1h6v4h-6v-4z" />
      </svg>
    );
  }
  if (weaponId === 'shotgun') {
    return (
      <svg viewBox="0 0 64 36" className={className} fill="currentColor">
        <path d="M4 17l13-3h39v4H35l-2 3h-9l-2-3h-4l-3 9H8l3-7-7-3zm19 4h14v3H23v-3z" />
      </svg>
    );
  }
  if (weaponId === 'assault_rifle') {
    return (
      <svg viewBox="0 0 64 36" className={className} fill="currentColor">
        <path d="M4 14h11v4h6l2-4h16v-3h7v3h12v4H43v3l-4 10h-5l2-10h-9l-2 9h-6l2-9h-6v3H4V14z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 36" className={className} fill="currentColor">
      <path d="M3 16h14l3-2h18v-4h11v4h12v3H42l-1 4h-6l-1-4h-8l-3 10h-6l2-8-16-1v-2zm22-9h12v3H25V7z" />
    </svg>
  );
}

export const WeaponWheelModal: React.FC<WeaponWheelModalProps> = ({
  weaponState,
  onSelectWeapon,
  onBack,
  onClose,
}) => {
  const [hoveredWeapon, setHoveredWeapon] = useState<WeaponId>(
    weaponState.equippedWeaponId || weaponState.unlockedWeaponIds[0] || 'pistol'
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.code === 'KeyQ') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.code === 'Digit1' && weaponState.unlockedWeaponIds.includes('pistol')) {
        onSelectWeapon('pistol');
        onClose();
      } else if (e.code === 'Digit2' && weaponState.unlockedWeaponIds.includes('shotgun')) {
        onSelectWeapon('shotgun');
        onClose();
      } else if (e.code === 'Digit3' && weaponState.unlockedWeaponIds.includes('assault_rifle')) {
        onSelectWeapon('assault_rifle');
        onClose();
      } else if (e.code === 'Digit4' && weaponState.unlockedWeaponIds.includes('sniper_rifle')) {
        onSelectWeapon('sniper_rifle');
        onClose();
      } else if (e.code === 'Digit5' || e.code === 'KeyX') {
        onSelectWeapon(null);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onSelectWeapon, weaponState.unlockedWeaponIds]);

  const inspectSpec = WEAPON_SPECS[hoveredWeapon];
  const inspectUnlocked = weaponState.unlockedWeaponIds.includes(hoveredWeapon);
  const inspectAmmo = weaponState.inventory[hoveredWeapon];

  const damageScore = Math.min(100, Math.round((inspectSpec.damage * inspectSpec.pellets) / 1.7));
  const rateScore = Math.min(100, Math.round((inspectSpec.fireRateRpm / 650) * 100));
  const rangeScore = Math.min(100, Math.round((inspectSpec.rangeM / 340) * 100));
  const precisionScore = Math.min(
    100,
    Math.round(Math.max(18, 100 - inspectSpec.spreadAdsRad * 900))
  );

  return (
    <div
      data-testid="weapon-wheel-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-6"
    >
      <div className="flex max-h-[min(880px,92dvh)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a0e17] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0d1320] px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              data-testid="weapons-back-btn"
              onClick={onBack ?? onClose}
              aria-label="Back"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-400">
              <Crosshair className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-white truncate">
                TACTICAL WEAPON WHEEL
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Select radial sector (`1`–`4`) or holster unarmed (`5` / `X`)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121826] px-3 py-1.5 text-xs text-slate-300">
              <Target className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono-num font-bold text-white">
                {weaponState.eliminationsCount}
              </span>
              <span className="text-slate-400">Targets Eliminated</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Weapon Selector"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Content: Radial Wheel + Weapon Inspector & Quick Cards */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 apex-scroll">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Left: Interactive CoD-Style Radial Selection Wheel */}
            <div className="lg:col-span-6 flex flex-col items-center justify-center">
              <div className="relative h-[288px] w-[288px] sm:h-[320px] sm:w-[320px] select-none">
                <svg viewBox="0 0 320 320" className="h-full w-full">
                  <circle
                    cx="160"
                    cy="160"
                    r="152"
                    fill="#0d1322"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="2"
                  />
                  {WHEEL_SECTORS.map((sec) => {
                    const unlocked = weaponState.unlockedWeaponIds.includes(sec.id);
                    const equipped = weaponState.equippedWeaponId === sec.id;
                    const focused = hoveredWeapon === sec.id;
                    const fill = equipped
                      ? 'rgba(245, 158, 11, 0.28)'
                      : focused && unlocked
                      ? 'rgba(56, 189, 248, 0.2)'
                      : unlocked
                      ? 'rgba(17, 24, 39, 0.92)'
                      : 'rgba(10, 14, 24, 0.72)';
                    const stroke = equipped
                      ? '#f59e0b'
                      : focused
                      ? '#38bdf8'
                      : unlocked
                      ? 'rgba(255,255,255,0.16)'
                      : 'rgba(255,255,255,0.06)';
                    return (
                      <g
                        key={sec.id}
                        onMouseEnter={() => setHoveredWeapon(sec.id)}
                        onClick={() => {
                          setHoveredWeapon(sec.id);
                          if (unlocked) {
                            onSelectWeapon(sec.id);
                            onClose();
                          }
                        }}
                        className={unlocked ? 'cursor-pointer' : 'cursor-not-allowed'}
                      >
                        <path
                          d={describeSectorPath(160, 160, 62, 146, sec.startDeg, sec.endDeg)}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={equipped || focused ? 2.5 : 1.5}
                        />
                      </g>
                    );
                  })}
                </svg>

                {/* Radial Sector Labels & Silhouettes */}
                {WHEEL_SECTORS.map((sec) => {
                  const spec = WEAPON_SPECS[sec.id];
                  const unlocked = weaponState.unlockedWeaponIds.includes(sec.id);
                  const equipped = weaponState.equippedWeaponId === sec.id;
                  const ammo = weaponState.inventory[sec.id];
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      data-testid={`wheel-sector-${sec.id}`}
                      onMouseEnter={() => setHoveredWeapon(sec.id)}
                      onClick={() => {
                        setHoveredWeapon(sec.id);
                        if (unlocked) {
                          onSelectWeapon(sec.id);
                          onClose();
                        }
                      }}
                      style={{
                        left: `${(sec.labelX / 320) * 100}%`,
                        top: `${(sec.labelY / 320) * 100}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center text-center transition ${
                        unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-55'
                      }`}
                    >
                      <WeaponSilhouette
                        weaponId={sec.id}
                        className={`h-6 w-12 ${
                          equipped
                            ? 'text-amber-300'
                            : unlocked
                            ? 'text-slate-100'
                            : 'text-slate-600'
                        }`}
                      />
                      <span className="mt-0.5 font-display text-[10px] font-bold tracking-wider text-white whitespace-nowrap">
                        [{sec.slotLabel}] {spec.shortName.toUpperCase()}
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-emerald-300">
                        {unlocked ? `${ammo.mag}/${ammo.reserve}` : 'LOCKED'}
                      </span>
                    </button>
                  );
                })}

                {/* Center Hub: Holster / Unarmed */}
                <button
                  type="button"
                  data-testid="holster-weapon-btn"
                  onClick={() => {
                    onSelectWeapon(null);
                    onClose();
                  }}
                  className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-[106px] w-[106px] flex-col items-center justify-center rounded-full border-2 text-center shadow-xl transition cursor-pointer ${
                    weaponState.equippedWeaponId === null
                      ? 'border-slate-200 bg-slate-200 text-slate-950'
                      : 'border-white/20 bg-[#0d1424] text-slate-200 hover:border-amber-400 hover:text-amber-300'
                  }`}
                >
                  <ShieldOff className="h-5 w-5 mb-1" />
                  <span className="font-display text-[10px] font-bold tracking-wider">
                    {weaponState.equippedWeaponId === null ? 'UNARMED' : 'HOLSTER'}
                  </span>
                  <span className="font-mono-num text-[9px] opacity-75">[5 / X]</span>
                </button>
              </div>
            </div>

            {/* Right: Focused Weapon Ballistics + Direct Equip Cards */}
            <div className="lg:col-span-6 flex flex-col gap-3">
              {/* Active/Hovered Weapon Inspector */}
              <div className="rounded-xl border border-white/12 bg-[#111726] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-300">
                        [{inspectSpec.slotKey}]
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {inspectSpec.category}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-white">
                      {inspectSpec.name}
                    </h3>
                  </div>

                  {inspectUnlocked ? (
                    <div className="text-right">
                      <div className="text-[9px] uppercase tracking-wider text-slate-400">Ammo</div>
                      <div className="font-mono-num text-sm font-bold text-emerald-300">
                        {inspectAmmo.mag} / {inspectAmmo.reserve}
                      </div>
                    </div>
                  ) : (
                    <span className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-slate-400">
                      <Lock className="h-3 w-3" />
                      LOCKED
                    </span>
                  )}
                </div>

                <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                  {inspectSpec.description}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[10px]">
                  {[
                    { label: 'Damage', val: damageScore, color: 'bg-rose-400' },
                    { label: 'Fire Rate', val: rateScore, color: 'bg-amber-400' },
                    { label: 'Range', val: rangeScore, color: 'bg-sky-400' },
                    { label: 'Precision', val: precisionScore, color: 'bg-emerald-400' },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <div className="flex justify-between text-slate-400 mb-0.5">
                        <span>{stat.label}</span>
                        <span className="font-mono-num text-slate-200">{stat.val}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className={`h-full ${stat.color}`} style={{ width: `${stat.val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                {!inspectUnlocked && (
                  <div className="mt-3 text-[11px] text-amber-300/85">
                    Pickup: {inspectSpec.pickupHint}
                  </div>
                )}
              </div>

              {/* Compact Loadout Strip (preserves per-weapon cards & direct equip buttons) */}
              <div className="grid grid-cols-2 gap-2.5">
                {WEAPON_ORDER.map((wId) => {
                  const spec = WEAPON_SPECS[wId];
                  const unlocked = weaponState.unlockedWeaponIds.includes(wId);
                  const equipped = weaponState.equippedWeaponId === wId;
                  const ammo = weaponState.inventory[wId];
                  return (
                    <div
                      key={wId}
                      data-testid={`weapon-card-${wId}`}
                      onMouseEnter={() => setHoveredWeapon(wId)}
                      className={`flex flex-col justify-between rounded-xl border p-2.5 transition ${
                        equipped
                          ? 'border-amber-400 bg-amber-500/10'
                          : unlocked
                          ? 'border-white/12 bg-[#111726]'
                          : 'border-white/8 bg-[#0c101a] opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs font-bold text-white truncate">
                          [{spec.slotKey}] {spec.shortName}
                        </span>
                        <span className="font-mono-num text-[10px] font-bold text-emerald-300 shrink-0">
                          {unlocked ? `${ammo.mag}/${ammo.reserve}` : 'LOCK'}
                        </span>
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          data-testid={`equip-weapon-${wId}`}
                          onClick={() => {
                            onSelectWeapon(wId);
                            onClose();
                          }}
                          className={`mt-2 w-full rounded-lg py-1.5 font-display text-[11px] font-bold tracking-wider transition cursor-pointer ${
                            equipped
                              ? 'bg-amber-500 text-slate-950'
                              : 'border border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500 hover:text-slate-950'
                          }`}
                        >
                          {equipped ? 'EQUIPPED' : `EQUIP`}
                        </button>
                      ) : (
                        <div className="mt-2 truncate text-[10px] text-slate-500">
                          Find pickup to unlock
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

