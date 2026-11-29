import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Car,
  Check,
  Home,
  Palette,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import { CAR_CATALOG, createDefaultCustomization, getEffectiveCarStats } from '../game/data/cars';
import { CarCustomization } from '../game/types';
import { MAX_PERSONAL_GARAGE_SLOTS } from '../game/storage/saveSystem';
import { VehiclePreview3D } from './VehiclePreview3D';

interface PersonalGarageModalProps {
  isOpen: boolean;
  unlockedCarIds: string[];
  garageSlots: string[];
  favoriteCarIds: string[];
  selectedCarId: string;
  customizations: Record<string, CarCustomization>;
  vehicleOutsideGarage: boolean;
  onSelectCar: (carId: string) => void;
  onEnterCar: (carId: string) => void;
  onToggleFavorite: (carId: string) => void;
  onReturnVehicleToGarage: () => void;
  onOpenCustomize: (carId: string) => void;
  onBack: () => void;
  onExitToGame: () => void;
}

export const PersonalGarageModal: React.FC<PersonalGarageModalProps> = ({
  isOpen,
  unlockedCarIds,
  garageSlots,
  favoriteCarIds,
  selectedCarId,
  customizations,
  vehicleOutsideGarage,
  onSelectCar,
  onEnterCar,
  onToggleFavorite,
  onReturnVehicleToGarage,
  onOpenCustomize,
  onBack,
  onExitToGame,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'favorites'>('all');
  const [focusedCarId, setFocusedCarId] = useState<string>(selectedCarId);

  const ownedCars = useMemo(() => {
    const ownedSet = new Set(unlockedCarIds);
    const orderedIds = [
      ...garageSlots.filter((id) => ownedSet.has(id)),
      ...unlockedCarIds.filter((id) => !garageSlots.includes(id)),
    ];
    return orderedIds
      .map((id, idx) => {
        const spec = CAR_CATALOG.find((c) => c.id === id);
        if (!spec) return null;
        return {
          spec,
          bayIndex: idx,
          bayLabel: String(idx + 1).padStart(2, '0'),
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [unlockedCarIds, garageSlots]);

  const activeEntry = useMemo(() => {
    return (
      ownedCars.find((c) => c.spec.id === focusedCarId) ||
      ownedCars.find((c) => c.spec.id === selectedCarId) ||
      ownedCars[0]
    );
  }, [ownedCars, focusedCarId, selectedCarId]);

  const visibleCars = useMemo(() => {
    if (filterMode === 'favorites') {
      const favs = ownedCars.filter((c) => favoriteCarIds.includes(c.spec.id));
      return favs;
    }
    return ownedCars;
  }, [ownedCars, filterMode, favoriteCarIds]);

  if (!isOpen || !activeEntry) return null;

  const activeCar = activeEntry.spec;
  const activeCustom = customizations[activeCar.id] || createDefaultCustomization(activeCar);
  const stats = getEffectiveCarStats(activeCar, activeCustom);
  const isSelected = activeCar.id === selectedCarId;
  const isFavorite = favoriteCarIds.includes(activeCar.id);
  const isThisCarOutside = isSelected && vehicleOutsideGarage;

  return (
    <div
      data-testid="personal-garage-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/95 p-2 sm:p-5"
    >
      <div className="flex h-full max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0b101b] text-slate-100 shadow-2xl">
        {/* Top Header with Back & Exit Garage */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-testid="personal-garage-back-btn"
              onClick={onBack}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 active:scale-95 transition cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            <div className="ml-1">
              <div className="flex items-center gap-2">
                <Home className="h-4 w-4 text-amber-400" />
                <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                  Personal Garage
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                {ownedCars.length} / {MAX_PERSONAL_GARAGE_SLOTS} bays occupied
                <span aria-hidden="true" className="mx-1.5">·</span>
                {favoriteCarIds.length} favorites
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {vehicleOutsideGarage && (
              <button
                type="button"
                data-testid="return-vehicle-garage-btn"
                onClick={onReturnVehicleToGarage}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Return Vehicle to Garage</span>
              </button>
            )}

            <button
              type="button"
              data-testid="personal-garage-exit-btn"
              onClick={onExitToGame}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer whitespace-nowrap"
            >
              <X className="h-4 w-4" />
              <span>Back to Game</span>
            </button>
          </div>
        </div>

        {/* Body: Left Vehicle Slots Grid + Right 3D Preview & Actions */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-6 lg:grid-cols-12">
          {/* Vehicle Bay Slots List */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    filterMode === 'all'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  All Vehicles ({ownedCars.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('favorites')}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    filterMode === 'favorites'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Favorites ({ownedCars.filter((c) => favoriteCarIds.includes(c.spec.id)).length})
                </button>
              </div>
            </div>

            {visibleCars.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/3 p-6 text-center text-sm text-slate-400">
                No favorite vehicles marked yet. Tap the star icon on any vehicle to pin it here.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                {visibleCars.map((entry) => {
                  const spec = entry.spec;
                  const custom = customizations[spec.id] || createDefaultCustomization(spec);
                  const focused = spec.id === activeCar.id;
                  const active = spec.id === selectedCarId;
                  const fav = favoriteCarIds.includes(spec.id);

                  return (
                    <div
                      key={spec.id}
                      onClick={() => setFocusedCarId(spec.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setFocusedCarId(spec.id);
                        }
                      }}
                      className={`flex min-h-[68px] items-center justify-between gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                        focused
                          ? 'border-amber-400 bg-amber-500/12'
                          : 'border-white/10 bg-white/4 hover:border-white/25 hover:bg-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/20 font-mono-num text-xs font-bold text-white shadow-inner"
                          style={{ backgroundColor: custom.paintColor }}
                        >
                          {entry.bayLabel}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-display text-sm font-bold text-white">
                              {spec.name}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400 truncate">
                            {spec.category} · {spec.horsepower} HP · {active ? 'Active' : 'Stored'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={fav ? `Remove ${spec.name} from favorites` : `Mark ${spec.name} as favorite`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(spec.id);
                          }}
                          className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border transition cursor-pointer ${
                            fav
                              ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                              : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${fav ? 'fill-amber-300' : ''}`} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: 3D Preview Stage + Specs + Primary Actions */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <VehiclePreview3D
              car={activeCar}
              customization={activeCustom}
              bayLabel={activeEntry.bayLabel}
              isOutsideGarage={isThisCarOutside}
              isFavorite={isFavorite}
            />

            <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">{activeCar.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {activeCar.manufacturer} · {activeCar.year} · {activeCar.drivetrain} · Bay {activeEntry.bayLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeCar.id)}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    isFavorite
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-300 text-amber-300' : ''}`} />
                  <span>{isFavorite ? 'Favorited' : 'Favorite'}</span>
                </button>
              </div>

              {/* Performance Spec Bars */}
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-[#070b14] p-2.5 border border-white/8">
                  <div className="text-[11px] text-slate-400">Top Speed</div>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-white tabular-nums">
                    {Math.round(stats.maxSpeedKmh)} km/h
                  </div>
                </div>
                <div className="rounded-xl bg-[#070b14] p-2.5 border border-white/8">
                  <div className="text-[11px] text-slate-400">Power</div>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-white tabular-nums">
                    {Math.round(activeCar.horsepower * (1 + activeCustom.engineLevel * 0.08))} HP
                  </div>
                </div>
                <div className="rounded-xl bg-[#070b14] p-2.5 border border-white/8">
                  <div className="text-[11px] text-slate-400">Handling</div>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-white tabular-nums">
                    {Math.min(100, Math.round(activeCar.handlingRating + activeCustom.suspensionLevel * 3))} / 100
                  </div>
                </div>
                <div className="rounded-xl bg-[#070b14] p-2.5 border border-white/8">
                  <div className="text-[11px] text-slate-400">Braking</div>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-white tabular-nums">
                    {Math.min(100, Math.round(activeCar.brakingRating + activeCustom.brakesLevel * 4))} / 100
                  </div>
                </div>
              </div>

              {/* Action Buttons: Select Vehicle, Enter Vehicle, Customize */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="select-vehicle-btn"
                  onClick={() => onSelectCar(activeCar.id)}
                  className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-white/8 text-white hover:bg-white/15 active:scale-[0.98]'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  <span>{isSelected ? 'Selected Active' : 'Select Vehicle'}</span>
                </button>

                <button
                  type="button"
                  data-testid="enter-vehicle-btn"
                  onClick={() => onEnterCar(activeCar.id)}
                  className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
                >
                  <Car className="h-4 w-4" />
                  <span>Enter Vehicle & Drive</span>
                </button>

                <button
                  type="button"
                  data-testid="customize-vehicle-btn"
                  onClick={() => onOpenCustomize(activeCar.id)}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2.5 text-sm font-semibold text-sky-200 hover:bg-sky-500/25 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
                >
                  <Palette className="h-4 w-4" />
                  <span>Customize</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
