import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Flag,
  Gamepad2,
  Info,
  Map as MapIcon,
  Monitor,
  Play,
  Power,
  RotateCcw,
  Settings,
  User,
  Wrench,
} from 'lucide-react';
import { CarSpec, SavedPlayerLocation } from '../game/types';
import { HubTab } from './MainMenuModal';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  selectedCar: CarSpec;
  credits: number;
  level: number;
  hasSavedGame: boolean;
  savedLocation?: SavedPlayerLocation;
  onContinueGame: () => void;
  onPlayFreeRoam: () => void;
  onNewGame: () => void;
  onOpenHub: (
    tab: HubTab | 'garage' | 'cars' | 'character_studio' | 'map'
  ) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedCar,
  credits,
  level,
  hasSavedGame,
  savedLocation,
  onContinueGame,
  onPlayFreeRoam,
  onNewGame,
  onOpenHub,
}) => {
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [exitedScreen, setExitedScreen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirmNewGame || exitedScreen) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (hasSavedGame) {
          onContinueGame();
        } else {
          onPlayFreeRoam();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmNewGame, exitedScreen, hasSavedGame, onContinueGame, onPlayFreeRoam]);

  const savedZoneLabel =
    savedLocation?.zone === 'garage'
      ? 'Garage'
      : savedLocation?.zone === 'city'
      ? 'Solis City'
      : 'Luxury House';

  const handleExitGame = () => {
    try {
      window.close();
    } catch {
      // Browser tab may block programmatic close; show clean Exit screen
    }
    setExitedScreen(true);
  };

  if (exitedScreen) {
    return (
      <div
        data-testid="exit-game-screen"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07080c] p-6 text-center"
      >
        <img
          src="/assets/aistudio/phpto_3a1722b7.jpeg"
          alt="STREET LEGACY"
          className="h-28 w-28 rounded-full object-cover ring-2 ring-amber-400/80 shadow-[0_0_40px_rgba(245,158,11,0.3)] mb-5"
        />
        <h2 className="font-display text-2xl font-bold tracking-wider text-amber-300">
          STREET LEGACY
        </h2>
        <p className="mt-2 max-w-sm text-sm text-slate-300">
          Your progress and vehicles are safely saved locally. You can close this window or return to the game anytime.
        </p>
        <button
          type="button"
          data-testid="exit-return-menu-btn"
          onClick={() => setExitedScreen(false)}
          className="mt-6 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-3 font-display text-sm font-bold tracking-wider text-slate-950 hover:from-amber-400 hover:to-yellow-300 transition cursor-pointer"
        >
          RETURN TO MAIN MENU
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="title-screen"
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 lg:p-10"
    >
      {/* Top Bar: Official Logo Mark + Player Status + PWA Install */}
      <div className="flex items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-amber-500/35 bg-[#07080c]/88 pl-1.5 pr-4 py-1.5 shadow-xl">
          <img
            src="/assets/aistudio/phpto_3a1722b7.jpeg"
            alt="STREET LEGACY Emblem"
            className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-amber-400/80"
          />
          <div className="leading-tight">
            <div className="font-display text-base sm:text-lg font-bold tracking-wider text-amber-300 whitespace-nowrap">
              STREET LEGACY
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 whitespace-nowrap">
              SOLIS METRO
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-3 rounded-xl border border-amber-500/25 bg-[#07080c]/90 px-3.5 py-2 text-xs text-slate-300 shadow-lg">
            <span className="font-mono-num font-semibold text-amber-400">
              ${credits.toLocaleString()}
            </span>
            <span className="text-amber-500/40">·</span>
            <span className="font-mono-num text-amber-100">LVL {level}</span>
            <span className="text-amber-500/40">·</span>
            <span className="text-slate-200">{selectedCar.manufacturer} {selectedCar.name}</span>
          </div>
          <PWAInstallButton />
        </div>
      </div>

      {/* Main Left Card keeping center-right 3D world clear */}
      <div className="flex flex-col items-start gap-3 max-w-xl my-auto sm:my-0">
        <div className="pointer-events-auto w-full rounded-2xl border border-amber-500/35 bg-[#07080c]/90 p-5 sm:p-7 shadow-[0_0_60px_rgba(0,0,0,0.85)] backdrop-blur-md">
          <div className="flex items-center gap-4">
            <img
              src="/assets/aistudio/phpto_3a1722b7.jpeg"
              alt="STREET LEGACY Official Logo"
              className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-full object-cover ring-2 ring-amber-400/85 shadow-[0_0_28px_rgba(245,158,11,0.35)]"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-400">
                OPEN WORLD CRIME · DRIVING · LIFESTYLE
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-wider text-white mt-0.5 leading-none">
                STREET <span className="text-amber-400">LEGACY</span>
              </h1>
              <div className="mt-2 h-0.5 w-32 bg-gradient-to-r from-amber-400 via-yellow-300 to-transparent" />
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                Start in your private Solis mansion, command an 8-bay supercar garage, take on street contracts, and own the city.
              </p>
            </div>
          </div>

          {/* Primary Play Actions */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {hasSavedGame ? (
              <>
                <button
                  type="button"
                  data-testid="menu-continue-btn"
                  onClick={onContinueGame}
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-4 py-2.5 font-display text-sm font-bold tracking-wider text-slate-950 hover:from-amber-400 hover:to-yellow-300 transition shadow-[0_0_24px_rgba(245,158,11,0.3)] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Play className="h-4 w-4 fill-current" />
                    <span>CONTINUE</span>
                  </span>
                  <span className="text-[10px] font-sans font-bold uppercase tracking-wider bg-black/15 px-2 py-0.5 rounded-md">
                    {savedZoneLabel}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="menu-play-btn"
                  onClick={onPlayFreeRoam}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-amber-400/55 bg-amber-500/15 px-4 py-2.5 font-display text-sm font-bold tracking-wider text-amber-200 hover:bg-amber-500/25 transition cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  <span>PLAY GAME</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="menu-play-btn"
                onClick={onPlayFreeRoam}
                className="sm:col-span-2 flex min-h-[50px] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-3 font-display text-sm font-bold tracking-wider text-slate-950 hover:from-amber-400 hover:to-yellow-300 transition shadow-[0_0_24px_rgba(245,158,11,0.32)] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>PLAY GAME</span>
              </button>
            )}
          </div>

          {/* Career / World Quick Shortcuts */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="menu-new-game-btn"
              onClick={() => setConfirmNewGame(true)}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/30 bg-white/5 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
              <span>New Game</span>
            </button>

            <button
              type="button"
              data-testid="title-garage-btn"
              onClick={() => onOpenHub('garage')}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/45 hover:bg-white/10 transition cursor-pointer"
            >
              <Wrench className="h-3.5 w-3.5 text-amber-400" />
              <span>Garage</span>
            </button>

            <button
              type="button"
              data-testid="title-vehicles-btn"
              onClick={() => onOpenHub('cars')}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/45 hover:bg-white/10 transition cursor-pointer"
            >
              <Car className="h-3.5 w-3.5 text-amber-400" />
              <span>Vehicles</span>
            </button>

            <button
              type="button"
              data-testid="title-character-btn"
              onClick={() => onOpenHub('character_studio')}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/45 hover:bg-white/10 transition cursor-pointer"
            >
              <User className="h-3.5 w-3.5 text-amber-400" />
              <span>Character</span>
            </button>

            <button
              type="button"
              data-testid="title-missions-btn"
              onClick={() => onOpenHub('events')}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/45 hover:bg-white/10 transition cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5 text-amber-400" />
              <span>Races</span>
            </button>

            <button
              type="button"
              data-testid="title-map-btn"
              onClick={() => onOpenHub('map')}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/45 hover:bg-white/10 transition cursor-pointer"
            >
              <MapIcon className="h-3.5 w-3.5 text-amber-400" />
              <span>Map</span>
            </button>
          </div>

          {/* System Options Row: Graphics, Settings, Controls, Credits, Exit Game */}
          <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="menu-graphics-btn"
              onClick={() => onOpenHub('graphics')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#0e111a] px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50 hover:text-amber-200 transition cursor-pointer"
            >
              <Monitor className="h-3.5 w-3.5 text-amber-400" />
              <span>Graphics</span>
            </button>

            <button
              type="button"
              data-testid="menu-settings-btn"
              onClick={() => onOpenHub('settings')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#0e111a] px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50 hover:text-amber-200 transition cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-amber-400" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              data-testid="menu-controls-btn"
              onClick={() => onOpenHub('controls')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#0e111a] px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50 hover:text-amber-200 transition cursor-pointer"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-amber-400" />
              <span>Controls</span>
            </button>

            <button
              type="button"
              data-testid="menu-credits-btn"
              onClick={() => onOpenHub('credits')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#0e111a] px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50 hover:text-amber-200 transition cursor-pointer"
            >
              <Info className="h-3.5 w-3.5 text-amber-400" />
              <span>Credits</span>
            </button>

            <button
              type="button"
              data-testid="menu-exit-btn"
              onClick={handleExitGame}
              className="ml-auto flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <Power className="h-3.5 w-3.5" />
              <span>Exit Game</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Hint Bar */}
      <div className="hidden sm:flex items-center gap-2 self-start rounded-lg border border-amber-500/25 bg-[#07080c]/85 px-3.5 py-1.5 text-[11px] text-slate-300">
        <span className="font-semibold text-amber-400">CONTROLS</span>
        <span>·</span>
        <span>WASD Move · E Door / Garage · F Enter/Exit Vehicle · Space Jump/Brake · Shift Sprint/Nitro · Esc Pause</span>
      </div>

      {/* New Game Confirmation Modal */}
      {confirmNewGame && (
        <div
          data-testid="new-game-confirm-modal"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-[#090b12] p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-white">Start New Game?</h3>
                <p className="text-xs text-slate-400">STREET LEGACY Career Reset</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-300 leading-relaxed">
              Starting a new game resets your saved credits, garage unlocks, clothing, weapons, and spawns you fresh inside your Solis Mansion.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                data-testid="new-game-cancel-btn"
                onClick={() => setConfirmNewGame(false)}
                className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="new-game-confirm-btn"
                onClick={() => {
                  setConfirmNewGame(false);
                  onNewGame();
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-xs font-bold text-slate-950 hover:from-amber-400 hover:to-yellow-300 transition cursor-pointer"
              >
                Confirm New Game
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

