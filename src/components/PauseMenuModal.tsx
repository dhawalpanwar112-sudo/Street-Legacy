import React from 'react';
import {
  ArrowLeft,
  Award,
  Car,
  Flag,
  Gamepad2,
  Home,
  Info,
  LogOut,
  Map as MapIcon,
  Monitor,
  Play,
  RotateCcw,
  Settings,
  Target,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { EstateRoomName, ShopKind } from '../game/types';
import { HubTab } from './MainMenuModal';
import { PWAInstallButton } from './PWAInstallButton';

interface PauseMenuModalProps {
  credits: number;
  level: number;
  activeEventTitle: string | null;
  activeStoryMissionTitle: string | null;
  insideShop: { id: string; name: string; accentColor: string; kind?: ShopKind } | null;
  insideEstateRoom?: EstateRoomName | null;
  vehicleOutsideGarage?: boolean;
  onBack: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onExitShop?: (shopId: string) => void;
  onLeaveRace?: () => void;
  onAbandonMission?: () => void;
  onOpenHubTab: (tab: HubTab) => void;
  onOpenGarage: (tab: 'garage' | 'cars') => void;
  onOpenPersonalGarage: () => void;
  onReturnVehicleToGarage?: () => void;
  onReturnHome?: () => void;
  onOpenCharacterStudio: () => void;
  onOpenMap: () => void;
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  credits,
  level,
  activeEventTitle,
  activeStoryMissionTitle,
  insideShop,
  insideEstateRoom,
  vehicleOutsideGarage,
  onBack,
  onResume,
  onRestart,
  onMainMenu,
  onExitShop,
  onLeaveRace,
  onAbandonMission,
  onOpenHubTab,
  onOpenGarage,
  onOpenPersonalGarage,
  onReturnVehicleToGarage,
  onReturnHome,
  onOpenCharacterStudio,
  onOpenMap,
}) => {
  const restartLabel = activeEventTitle
    ? 'Restart Race'
    : activeStoryMissionTitle
    ? 'Restart Mission'
    : 'Restart';

  return (
    <div
      data-testid="pause-menu-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-6"
    >
      <div className="flex max-h-[min(860px,94dvh)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-[#07080c] shadow-[0_0_60px_rgba(0,0,0,0.85)]">
        {/* Header with Mobile-Friendly Top-Left Back Arrow & STREET LEGACY Emblem */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-500/20 bg-[#0b0d14] px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              data-testid="pause-back-btn"
              onClick={onBack}
              aria-label="Back to Game"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-white/5 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/15 active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5 text-amber-400" />
              <span>Back</span>
            </button>
            <img
              src="/assets/aistudio/phpto_3a1722b7.jpeg"
              alt="STREET LEGACY"
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-amber-400/75"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-amber-300 truncate">
                STREET LEGACY · PAUSED
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="font-mono-num font-semibold text-amber-400">
                  {credits.toLocaleString()} CR
                </span>
                <span>·</span>
                <span className="font-mono-num">LVL {level}</span>
                {insideShop && (
                  <>
                    <span>·</span>
                    <span className="text-amber-200 truncate">{insideShop.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onResume}
              aria-label="Resume Game"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-amber-500/15 hover:text-amber-200 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto apex-scroll p-4 sm:p-6 space-y-5">
          {/* Active Context Card */}
          {(activeEventTitle || activeStoryMissionTitle || insideShop || insideEstateRoom || vehicleOutsideGarage) && (
            <div className="space-y-2.5 rounded-xl border border-amber-500/25 bg-[#0d1018] px-4 py-3 text-xs">
              {activeEventTitle && (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-300">Active Race: {activeEventTitle}</span>
                  {onLeaveRace && (
                    <button
                      type="button"
                      onClick={onLeaveRace}
                      className="min-h-[36px] rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                    >
                      Leave Race
                    </button>
                  )}
                </div>
              )}
              {activeStoryMissionTitle && (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">
                    Active Mission: {activeStoryMissionTitle}
                  </span>
                  {onAbandonMission && (
                    <button
                      type="button"
                      onClick={onAbandonMission}
                      className="min-h-[36px] rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                    >
                      Abort Mission
                    </button>
                  )}
                </div>
              )}
              {insideShop && (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">
                    Inside Building: {insideShop.name}
                  </span>
                  {onExitShop && (
                    <button
                      type="button"
                      data-testid="pause-exit-shop-btn"
                      onClick={() => onExitShop(insideShop.id)}
                      className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Exit Shop</span>
                    </button>
                  )}
                </div>
              )}
              {(insideEstateRoom || vehicleOutsideGarage) && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">
                    {insideEstateRoom
                      ? `Home Estate: ${insideEstateRoom}`
                      : 'Personal Vehicle Parked in City'}
                  </span>
                  <div className="flex items-center gap-2">
                    {vehicleOutsideGarage && onReturnVehicleToGarage && (
                      <button
                        type="button"
                        data-testid="pause-return-garage-btn"
                        onClick={onReturnVehicleToGarage}
                        className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/35 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Return Car to Garage</span>
                      </button>
                    )}
                    {!insideEstateRoom && onReturnHome && (
                      <button
                        type="button"
                        data-testid="pause-go-home-btn"
                        onClick={onReturnHome}
                        className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                      >
                        <Home className="h-3.5 w-3.5" />
                        <span>Go Home</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Core Pause Actions: Resume, Restart, Main Menu */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              data-testid="pause-resume-btn"
              onClick={onResume}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-4 py-3 font-display text-sm font-bold tracking-wider text-slate-950 hover:from-amber-400 hover:to-yellow-300 active:scale-[0.99] transition shadow-[0_0_24px_rgba(245,158,11,0.3)] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{insideShop ? 'BACK TO GAME' : 'RESUME'}</span>
            </button>

            <button
              type="button"
              data-testid="pause-restart-btn"
              onClick={onRestart}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-4 py-3 font-display text-sm font-bold tracking-wider text-amber-200 hover:bg-amber-500/22 active:scale-[0.99] transition cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{restartLabel.toUpperCase()}</span>
            </button>

            <button
              type="button"
              data-testid="pause-main-menu-btn"
              onClick={onMainMenu}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 px-4 py-3 font-display text-sm font-bold tracking-wider text-white hover:border-amber-400/40 hover:bg-white/12 active:scale-[0.99] transition cursor-pointer"
            >
              <Home className="h-4 w-4 text-amber-300" />
              <span>MAIN MENU</span>
            </button>
          </div>

          {/* City & Career Hub Navigation */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400/80">
              City Hub &amp; Options
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                data-testid="pause-personal-garage-btn"
                onClick={onOpenPersonalGarage}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-amber-400/35 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-amber-200 hover:border-amber-400/70 hover:bg-amber-500/10 transition cursor-pointer"
              >
                <Home className="h-4 w-4 text-amber-400 shrink-0" />
                <span>Personal Garage</span>
              </button>

              <button
                type="button"
                data-testid="pause-garage-btn"
                onClick={() => onOpenGarage('garage')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Wrench className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Tuning Garage</span>
              </button>

              <button
                type="button"
                data-testid="pause-vehicles-btn"
                onClick={() => onOpenGarage('cars')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Car className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Dealership</span>
              </button>

              <button
                type="button"
                data-testid="pause-character-btn"
                onClick={onOpenCharacterStudio}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <User className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Character</span>
              </button>

              <button
                type="button"
                data-testid="pause-map-btn"
                onClick={onOpenMap}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <MapIcon className="h-4 w-4 text-amber-300 shrink-0" />
                <span>World Map</span>
              </button>

              <button
                type="button"
                data-testid="pause-events-btn"
                onClick={() => onOpenHubTab('events')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Flag className="h-4 w-4 text-amber-400 shrink-0" />
                <span>Races &amp; Events</span>
              </button>

              <button
                type="button"
                data-testid="pause-missions-btn"
                onClick={() => onOpenHubTab('missions')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Target className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Missions</span>
              </button>

              <button
                type="button"
                data-testid="pause-achievements-btn"
                onClick={() => onOpenHubTab('achievements')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Award className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Awards</span>
              </button>

              <button
                type="button"
                data-testid="pause-graphics-btn"
                onClick={() => onOpenHubTab('graphics')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Monitor className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Graphics</span>
              </button>

              <button
                type="button"
                data-testid="pause-controls-btn"
                onClick={() => onOpenHubTab('controls')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Gamepad2 className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Controls</span>
              </button>

              <button
                type="button"
                data-testid="pause-settings-btn"
                onClick={() => onOpenHubTab('settings')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Settings className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                data-testid="pause-credits-btn"
                onClick={() => onOpenHubTab('credits')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0d1018] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 transition cursor-pointer"
              >
                <Info className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Credits</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

