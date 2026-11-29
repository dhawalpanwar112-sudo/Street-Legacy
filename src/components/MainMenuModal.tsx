import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Car,
  CheckCircle2,
  Flag,
  Gamepad2,
  Home,
  Info,
  Map as MapIcon,
  Monitor,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Target,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { CAR_CATALOG } from '../game/data/cars';
import { ACHIEVEMENTS, CAREER_MISSIONS, RACE_EVENTS } from '../game/data/events';
import { STORY_MISSIONS } from '../game/data/missions';
import { RaceResultSummary } from '../game/engine/GameEngine';
import {
  AIDifficulty,
  CustomGraphicsOptions,
  DeviceGraphicsCapabilities,
  GameMode,
  GameSettings,
  GraphicsQuality,
  MobileControlMode,
  PlayerSaveData,
  ResolutionPreset,
  TimeOfDay,
  TrafficDensity,
  WeatherType,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

export type HubTab =
  | 'events'
  | 'missions'
  | 'achievements'
  | 'graphics'
  | 'settings'
  | 'controls'
  | 'credits'
  | 'about';

interface MainMenuModalProps {
  initialTab: HubTab;
  activeTab?: HubTab;
  isDrivingActive: boolean;
  hasActiveRace: boolean;
  activeStoryMissionId?: string | null;
  save: PlayerSaveData;
  capabilities?: DeviceGraphicsCapabilities | null;
  effectiveQuality?: Exclude<GraphicsQuality, 'auto' | 'custom'>;
  activeResolution?: { width: number; height: number };
  onTabChange?: (tab: HubTab) => void;
  onBack?: () => void;
  onMainMenu?: () => void;
  onContinue: () => void;
  onFreeRoam: () => void;
  onQuitRace: () => void;
  onOpenGarage: (tab: 'garage' | 'cars') => void;
  onOpenCharacterStudio?: () => void;
  onOpenMap: () => void;
  onStartEvent: (eventId: string) => void;
  onStartStoryMission?: (missionId: string) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
}

export const MainMenuModal: React.FC<MainMenuModalProps> = ({
  initialTab,
  activeTab,
  isDrivingActive,
  hasActiveRace,
  activeStoryMissionId,
  save,
  capabilities,
  effectiveQuality,
  activeResolution,
  onTabChange,
  onBack,
  onMainMenu,
  onContinue,
  onFreeRoam,
  onQuitRace,
  onOpenGarage,
  onOpenCharacterStudio,
  onOpenMap,
  onStartEvent,
  onStartStoryMission,
  onUpdateSettings,
  onResetSave,
  onClose,
}) => {
  const [localTab, setLocalTab] = useState<HubTab>(initialTab);
  const tab = activeTab ?? localTab;
  useEffect(() => {
    setLocalTab(initialTab);
  }, [initialTab]);
  const selectTab = (next: HubTab) => {
    setLocalTab(next);
    onTabChange?.(next);
  };
  const [eventFilter, setEventFilter] = useState<'all' | Exclude<GameMode, 'free_roam'>>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const s = save.settings;
  const updateS = (patch: Partial<GameSettings>) => onUpdateSettings({ ...s, ...patch });
  const levelProgressXp = save.xp % 500;
  const filteredEvents =
    eventFilter === 'all' ? RACE_EVENTS : RACE_EVENTS.filter((e) => e.mode === eventFilter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-6">
      <div className="flex h-full max-h-[min(820px,92dvh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-[#07080c] shadow-[0_0_60px_rgba(0,0,0,0.9)]">
        {/* Top Bar with Mobile-Friendly Back Arrow */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 bg-[#0b0d14] px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              data-testid="hub-back-btn"
              onClick={onBack ?? onClose}
              aria-label="Back"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-white/5 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/15 active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5 text-amber-400" />
              <span>Back</span>
            </button>
            <img
              src="/assets/aistudio/phpto_3a1722b7.jpeg"
              alt="STREET LEGACY"
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-amber-400/75"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-wider text-amber-300 truncate">
              STREET LEGACY HUB
            </span>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span className="font-mono-num font-semibold text-amber-400">
                ${save.credits.toLocaleString()}
              </span>
              <span>·</span>
              <span className="font-mono-num">Level {save.level}</span>
              <span>·</span>
              <span className="font-mono-num">{save.totalDistanceKm.toFixed(1)} km driven</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col md:flex-row overflow-hidden">
          {/* Left Navigation Rail */}
          <aside className="shrink-0 w-full md:w-60 border-b md:border-b-0 md:border-r border-white/10 bg-[#0d121c] p-3 flex md:flex-col gap-1.5 overflow-x-auto">
            {isDrivingActive ? (
              <button
                type="button"
                onClick={onContinue}
                className="flex items-center gap-2.5 rounded-xl bg-amber-500 px-3.5 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>CONTINUE DRIVING</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onFreeRoam}
                className="flex items-center gap-2.5 rounded-xl bg-amber-500 px-3.5 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>PLAY FREE ROAM</span>
              </button>
            )}

            {hasActiveRace && (
              <button
                type="button"
                onClick={onQuitRace}
                className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Leave Current Race</span>
              </button>
            )}

            <div className="hidden md:block my-1.5 border-t border-white/10" />

            <button
              type="button"
              onClick={() => onOpenGarage('garage')}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="h-4 w-4 text-sky-400" />
              <span>Garage &amp; Tuning</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenGarage('cars')}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Car className="h-4 w-4 text-emerald-400" />
              <span>Vehicles &amp; Dealership</span>
            </button>
            {onOpenCharacterStudio && (
              <button
                type="button"
                data-testid="menu-character-btn"
                onClick={onOpenCharacterStudio}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="h-4 w-4 text-pink-400" />
                <span>Character Style</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMap}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapIcon className="h-4 w-4 text-amber-300" />
              <span>World Map</span>
            </button>

            <div className="hidden md:block my-1.5 border-t border-white/10" />

            {(
              [
                ['events', `Events (${RACE_EVENTS.length})`, Flag],
                ['missions', `Missions (${save.completedMissionIds.length}/${CAREER_MISSIONS.length})`, Target],
                ['achievements', 'Achievements', Award],
                ['graphics', 'Graphics', Monitor],
                ['controls', 'Controls', Gamepad2],
                ['settings', 'Settings', Settings],
                ['credits', 'Credits & Privacy', Info],
              ] as Array<[HubTab, string, React.ComponentType<{ className?: string }>]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                data-testid={`hub-tab-${id}`}
                onClick={() => selectTab(id)}
                className={`flex min-h-[40px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === id || (id === 'credits' && tab === 'about')
                    ? 'bg-amber-500/18 text-amber-300 border border-amber-500/35'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}

            {isDrivingActive && onMainMenu && (
              <>
                <div className="hidden md:block my-1.5 border-t border-white/10" />
                <button
                  type="button"
                  onClick={onMainMenu}
                  className="flex min-h-[40px] items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/12 transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Home className="h-4 w-4 text-slate-300" />
                  <span>Main Menu</span>
                </button>
              </>
            )}
          </aside>

          {/* Right Content Area */}
          <main className="flex-1 overflow-y-auto p-5 sm:p-6 apex-scroll">
            {tab === 'events' && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">RACING EVENTS &amp; TRIALS</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Compete across Circuit, Sprint, Street, Drift, Time Trial, and Off-Road events.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'All Modes'],
                      ['circuit', 'Circuit'],
                      ['sprint', 'Sprint'],
                      ['street', 'Street'],
                      ['drift', 'Drift'],
                      ['time_trial', 'Time Trial'],
                      ['offroad', 'Off-Road'],
                    ] as Array<['all' | Exclude<GameMode, 'free_roam'>, string]>
                  ).map(([modeId, label]) => (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() => setEventFilter(modeId)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                        eventFilter === modeId
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredEvents.map((ev) => {
                    const completed = save.completedEventIds.includes(ev.id);
                    const bestTime = save.bestEventTimes[ev.id];
                    const bestDrift = save.bestDriftScores[ev.id];
                    return (
                      <div
                        key={ev.id}
                        className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#101522] p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold uppercase tracking-wider text-amber-400">
                              {ev.mode.replace('_', ' ')} · {ev.district}
                            </span>
                            {completed && (
                              <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Cleared
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-bold text-white mt-1">
                            {ev.title}
                          </h3>
                          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                            {ev.description}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-400">
                            <span>Reward: {ev.rewardCredits.toLocaleString()} CR</span>
                            <span>·</span>
                            <span>{ev.laps} Lap{ev.laps > 1 ? 's' : ''}</span>
                            <span>·</span>
                            <span>{ev.opponentsCount > 0 ? `${ev.opponentsCount} Rivals` : 'Solo'}</span>
                            <span>·</span>
                            <span className="text-slate-300">{ev.recommendedCategory}</span>
                            {bestTime && (
                              <>
                                <span>·</span>
                                <span className="text-sky-300">Best: {bestTime.toFixed(2)}s</span>
                              </>
                            )}
                            {bestDrift && (
                              <>
                                <span>·</span>
                                <span className="text-sky-300">Best: {bestDrift.toLocaleString()} pts</span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onStartEvent(ev.id)}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 py-2 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>ENTER EVENT</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'missions' && (
              <div className="space-y-5">
                <div className="rounded-xl border border-white/12 bg-[#101522] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold text-white">
                        SOLIS STORY MISSIONS &amp; CAREER
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Launch open-world city contracts, evade Solis PD chases, and complete career milestones.
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-lg font-bold text-amber-400">
                        LEVEL {save.level}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-400">
                        {levelProgressXp} / 500 XP to Lv.{save.level + 1}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${Math.round((levelProgressXp / 500) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-num">
                    <div className="rounded-lg bg-white/5 px-3 py-2">
                      <div className="text-[10px] text-slate-400">Story Contracts</div>
                      <div className="font-bold text-purple-300">
                        {save.completedStoryMissionIds.length}/{STORY_MISSIONS.length}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/5 px-3 py-2">
                      <div className="text-[10px] text-slate-400">Events Cleared</div>
                      <div className="font-bold text-white">{save.completedEventIds.length}/{RACE_EVENTS.length}</div>
                    </div>
                    <div className="rounded-lg bg-white/5 px-3 py-2">
                      <div className="text-[10px] text-slate-400">Police Evaded</div>
                      <div className="font-bold text-sky-400">{save.policeEscapesCount}</div>
                    </div>
                    <div className="rounded-lg bg-white/5 px-3 py-2">
                      <div className="text-[10px] text-slate-400">Vehicles Owned</div>
                      <div className="font-bold text-emerald-400">{save.unlockedCarIds.length}/{CAR_CATALOG.length}</div>
                    </div>
                  </div>
                </div>

                {/* Open-World Story Contracts */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                    Open-World Street Missions
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {STORY_MISSIONS.map((sm) => {
                      const done = save.completedStoryMissionIds.includes(sm.id);
                      const isActive = activeStoryMissionId === sm.id;
                      return (
                        <div
                          key={sm.id}
                          className={`rounded-xl border p-4 flex flex-col justify-between ${
                            done
                              ? 'border-emerald-500/40 bg-emerald-950/20'
                              : 'border-purple-500/25 bg-[#101522]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold uppercase tracking-wider text-purple-400">
                                {sm.giver} · {sm.district}
                              </span>
                              <span className="font-mono-num font-semibold text-amber-400">
                                +{sm.rewardCredits.toLocaleString()} CR
                              </span>
                            </div>
                            <h3 className="font-display text-base font-bold text-white mt-1">
                              {sm.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-300 leading-relaxed">{sm.description}</p>
                            <div className="mt-2 text-[11px] font-mono-num text-slate-400">
                              {sm.stages.length} Objectives
                              {sm.timeLimitSec ? ` · ${sm.timeLimitSec}s Limit` : ''}
                              {done ? ' · Completed' : ''}
                            </div>
                          </div>

                          {onStartStoryMission && (
                            <button
                              type="button"
                              onClick={() => onStartStoryMission(sm.id)}
                              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-purple-500 py-2 font-display text-xs font-bold tracking-wider text-white hover:bg-purple-400 transition cursor-pointer"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>{isActive ? 'RESTART MISSION' : 'START MISSION'}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="text-xs font-semibold uppercase tracking-wider text-sky-300 pt-1">
                  Career Milestones ({save.completedMissionIds.length}/{CAREER_MISSIONS.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {CAREER_MISSIONS.map((m) => {
                    const done = save.completedMissionIds.includes(m.id);
                    const prog = done ? m.target : Math.min(m.target, m.getProgress(save));
                    const pct = Math.min(100, Math.round((prog / Math.max(1, m.target)) * 100));
                    return (
                      <div
                        key={m.id}
                        className={`rounded-xl border p-4 flex flex-col justify-between ${
                          done
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : 'border-white/10 bg-[#101522]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold uppercase tracking-wider text-sky-400">
                              {m.category}
                            </span>
                            <span
                              className={`font-mono-num font-semibold ${
                                done ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {done
                                ? 'COMPLETED'
                                : `+${m.rewardCredits.toLocaleString()} CR · +${m.rewardXp} XP`}
                            </span>
                          </div>
                          <h3 className="font-display text-sm font-bold text-white mt-1">
                            {m.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-400">{m.description}</p>
                        </div>

                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-300 mb-1">
                            <span>Progress</span>
                            <span>
                              {prog.toLocaleString()} / {m.target.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full transition-all ${done ? 'bg-emerald-400' : 'bg-sky-400'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'achievements' && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">DRIVER PROGRESSION &amp; ACHIEVEMENTS</h2>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-300 font-mono-num">
                    <span>Level {save.level} ({save.xp} XP)</span>
                    <span>·</span>
                    <span>Top Speed: {Math.round(save.topSpeedReachedKmh)} km/h</span>
                    <span>·</span>
                    <span>Cars Owned: {save.unlockedCarIds.length}/{CAR_CATALOG.length}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ACHIEVEMENTS.map((ach) => {
                    const unlocked = save.unlockedAchievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`rounded-xl border p-4 ${
                          unlocked
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : 'border-white/10 bg-[#101522]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-white">
                            {ach.title}
                          </span>
                          <span
                            className={`font-mono-num text-xs font-semibold ${
                              unlocked ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {unlocked ? 'UNLOCKED' : `+${ach.rewardCredits.toLocaleString()} CR`}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{ach.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(tab === 'graphics' || tab === 'settings') && (
              <div className="space-y-5 max-w-2xl text-xs">
                <h2 className="font-display text-xl font-bold text-amber-300">
                  {tab === 'graphics' ? 'GRAPHICS & ATMOSPHERE' : 'GAME SETTINGS'}
                </h2>

                {/* Render Resolution & Graphics Quality */}
                <div className="rounded-xl border border-white/10 bg-[#101522] p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Display Resolution</span>
                    <span className="text-[11px] text-sky-400 font-mono-num uppercase">
                      {activeResolution
                        ? `${activeResolution.width}×${activeResolution.height}`
                        : s.resolutionPreset === '1080p'
                        ? '1920×1080 FHD'
                        : s.resolutionPreset}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(
                      [
                        ['auto', 'Auto', true],
                        ['720p', '720p HD', true],
                        ['1080p', '1080p FHD', capabilities ? capabilities.supports1080p : true],
                        ['1440p', '1440p QHD', capabilities ? capabilities.supports1440p : true],
                        ['4k', '4K UHD', capabilities ? capabilities.supports4k : true],
                      ] as Array<[ResolutionPreset, string, boolean]>
                    ).map(([res, label, supported]) => (
                      <button
                        key={res}
                        type="button"
                        disabled={!supported}
                        onClick={() => updateS({ resolutionPreset: res })}
                        className={`rounded-lg py-2 font-semibold transition ${
                          !supported
                            ? 'bg-white/[0.03] text-slate-600 cursor-not-allowed'
                            : s.resolutionPreset === res
                            ? 'bg-sky-500 text-slate-950 cursor-pointer'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-semibold text-white">Graphics Quality Preset</span>
                    <span className="text-[11px] text-amber-400 font-mono-num uppercase">
                      {s.graphicsQuality === 'auto'
                        ? `Auto (${effectiveQuality || 'high'})`
                        : s.graphicsQuality}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {(['auto', 'low', 'medium', 'high', 'ultra', 'custom'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => updateS({ graphicsQuality: q })}
                        className={`rounded-lg py-2 capitalize font-semibold cursor-pointer ${
                          s.graphicsQuality === q
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  {s.graphicsQuality !== 'custom' && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-white/10 text-[10px] text-slate-400">
                      {(() => {
                        const eff = s.graphicsQuality === 'auto' ? (effectiveQuality || 'high') : s.graphicsQuality;
                        const isMobile = Boolean(capabilities?.isMobile);
                        return [
                          ['Shadows', eff === 'low' ? 'Off' : eff === 'medium' ? '1024p' : eff === 'high' ? '1536p' : '2048p'],
                          ['Reflections', eff === 'low' ? 'Reduced' : eff === 'medium' ? 'Balanced' : eff === 'high' ? 'High PBR' : 'Ultra PBR'],
                          ['Draw Dist', eff === 'low' ? '950m' : eff === 'medium' ? '2000m' : '3600m'],
                          ['AO (GTAO)', !isMobile && (eff === 'high' || eff === 'ultra') ? (eff === 'ultra' ? 'Ultra' : 'On') : 'Off'],
                          ['Anti-Alias', eff === 'low' ? 'Off' : eff === 'ultra' ? 'MSAA+SMAA' : 'MSAA'],
                          ['Bloom / Sky', eff === 'low' ? 'Fast Sky' : eff === 'medium' ? 'Clouds' : 'Bloom+Clouds'],
                        ].map(([k, v]) => (
                          <div key={k} className="rounded-lg bg-white/[0.03] px-2 py-1.5">
                            <div className="text-slate-500">{k}</div>
                            <div className="font-semibold text-slate-200">{v}</div>
                          </div>
                        ));
                      })()}
                    </div>
                  )}

                  {s.graphicsQuality === 'custom' && (
                    <div className="pt-2 border-t border-white/10 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2 text-slate-300">
                        {(
                          [
                            ['shadows', 'Dynamic Sun Shadows'],
                            ['bloom', 'HDR Bloom & Headlight Glow'],
                            ['reflections', 'PBR Reflections & Mirror Floor'],
                            ['clouds', 'Volumetric Sky Clouds'],
                            ['ambientOcclusion', 'Ambient Occlusion (GTAO)'],
                            ['antialiasing', 'Anti-Aliasing (MSAA + SMAA)'],
                          ] as Array<[keyof CustomGraphicsOptions, string]>
                        ).map(([key, label]) => (
                          <label key={key} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(s.customGraphics[key])}
                              onChange={(e) =>
                                updateS({
                                  customGraphics: {
                                    ...s.customGraphics,
                                    [key]: e.target.checked,
                                  },
                                })
                              }
                              className="accent-amber-500"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">Draw Distance:</span>
                        {(['near', 'medium', 'far'] as const).map((dist) => (
                          <button
                            key={dist}
                            type="button"
                            onClick={() =>
                              updateS({
                                customGraphics: { ...s.customGraphics, drawDistance: dist },
                              })
                            }
                            className={`rounded px-2.5 py-1 capitalize font-semibold cursor-pointer ${
                              s.customGraphics.drawDistance === dist
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {dist}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Weather & Time of Day */}
                <div className="rounded-xl border border-white/10 bg-[#101522] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Time of Day</span>
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={s.dynamicTime}
                        onChange={(e) => updateS({ dynamicTime: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Dynamic Day/Night Cycle</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(['sunrise', 'morning', 'afternoon', 'sunset', 'night'] as TimeOfDay[]).map(
                      (t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => updateS({ timeOfDay: t })}
                          className={`rounded-lg py-1.5 capitalize font-medium cursor-pointer ${
                            s.timeOfDay === t
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-white/5 text-slate-300'
                          }`}
                        >
                          {t}
                        </button>
                      )
                    )}
                  </div>

                  <div className="font-semibold text-white pt-1">Weather</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(
                      [
                        ['sunny', 'Sunny'],
                        ['cloudy', 'Cloudy'],
                        ['rain', 'Rain'],
                        ['heavy_rain', 'Heavy Rain'],
                        ['fog', 'Fog'],
                      ] as Array<[WeatherType, string]>
                    ).map(([w, label]) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => updateS({ weather: w })}
                        className={`rounded-lg py-1.5 font-medium cursor-pointer ${
                          s.weather === w
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-white/5 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Audio & Difficulty (shown in Settings tab) */}
                {tab === 'settings' && (
                  <>
                    <div className="rounded-xl border border-amber-500/20 bg-[#0d1018] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">Master Volume</span>
                        <span className="font-mono-num text-amber-400">
                          {Math.round(s.masterVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={s.masterVolume}
                        onChange={(e) => updateS({ masterVolume: parseFloat(e.target.value) })}
                        className="w-full accent-amber-500"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {(
                          [
                            ['engineVolume', 'Engine (RPM · Exhaust · Turbo)', s.engineVolume],
                            ['sfxVolume', 'Sound Effects (Tires · Brakes · Hits)', s.sfxVolume],
                            ['musicVolume', 'Music Volume', s.musicVolume],
                            ['environmentVolume', 'Environment (Rain · Wind · Road)', s.environmentVolume],
                          ] as Array<[keyof GameSettings, string, number]>
                        ).map(([key, label, val]) => (
                          <div key={key} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-200">{label}</span>
                              <span className="font-mono-num text-amber-400">{Math.round(val * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={val}
                              onChange={(e) => updateS({ [key]: parseFloat(e.target.value) } as Partial<GameSettings>)}
                              className="w-full accent-amber-500"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-4 pt-1">
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={s.sfxEnabled}
                            onChange={(e) => updateS({ sfxEnabled: e.target.checked })}
                            className="accent-amber-500"
                          />
                          <span>Engine &amp; SFX Audio</span>
                        </label>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={s.musicEnabled}
                            onChange={(e) => updateS({ musicEnabled: e.target.checked })}
                            className="accent-amber-500"
                          />
                          <span>Synth Soundtrack</span>
                        </label>
                      </div>

                      <div className="font-semibold text-white pt-2">AI Opponent Difficulty</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['easy', 'medium', 'hard'] as AIDifficulty[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => updateS({ aiDifficulty: d })}
                            className={`rounded-lg py-1.5 capitalize font-semibold cursor-pointer ${
                              s.aiDifficulty === d
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="font-semibold text-white">City Traffic Density</div>
                        <span className="text-[11px] text-slate-400">
                          Cars · Buses · Trucks · Bikes
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            ['off', 'Off'],
                            ['low', 'Low'],
                            ['medium', 'Medium'],
                            ['high', 'High'],
                          ] as Array<[TrafficDensity, string]>
                        ).map(([density, label]) => (
                          <button
                            key={density}
                            type="button"
                            onClick={() => updateS({ trafficDensity: density })}
                            className={`rounded-lg py-1.5 font-semibold cursor-pointer ${
                              (s.trafficDensity || 'medium') === density
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Mobile & Touch Controls */}
                    <div className="rounded-xl border border-amber-500/20 bg-[#0d1018] p-4 space-y-3">
                      <div className="font-semibold text-white">Mobile / Touch Steering Interface</div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ['joystick', 'Virtual Joystick'],
                            ['buttons', 'Touch Buttons'],
                            ['wheel', 'Steering Wheel'],
                          ] as Array<[MobileControlMode, string]>
                        ).map(([m, label]) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => updateS({ mobileControlsMode: m })}
                            className={`rounded-lg py-2 px-1 text-[11px] font-semibold cursor-pointer ${
                              s.mobileControlsMode === m
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={s.showTouchControlsOnDesktop}
                          onChange={(e) => updateS({ showTouchControlsOnDesktop: e.target.checked })}
                          className="accent-amber-500"
                        />
                        <span>Show On-Screen Touch Controls on Desktop</span>
                      </label>
                    </div>

                    {/* Local Save Reset */}
                    <div className="rounded-xl border border-rose-500/25 bg-[#0d1018] p-4 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-white">Reset Local Progress</div>
                        <div className="text-slate-400">Clears credits, unlocked cars, and best times.</div>
                      </div>
                      {confirmReset ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onResetSave();
                              setConfirmReset(false);
                            }}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white cursor-pointer"
                          >
                            Confirm Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="rounded-lg bg-white/10 px-3 py-1.5 text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                        >
                          Reset Save
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {tab === 'controls' && (
              <div className="space-y-4 max-w-2xl text-xs">
                <h2 className="font-display text-xl font-bold text-amber-300">
                  PC &amp; MOBILE CONTROLS
                </h2>

                <div className="rounded-xl border border-amber-500/20 bg-[#0d1018] p-4 space-y-3">
                  <div className="font-semibold text-white">Mobile / Touch Steering Layout</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['joystick', 'Virtual Joystick'],
                        ['buttons', 'Touch Buttons'],
                        ['wheel', 'Steering Wheel'],
                      ] as Array<[MobileControlMode, string]>
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateS({ mobileControlsMode: m })}
                        className={`rounded-lg py-2 px-1 text-[11px] font-semibold cursor-pointer ${
                          s.mobileControlsMode === m
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/5 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={s.showTouchControlsOnDesktop}
                      onChange={(e) => updateS({ showTouchControlsOnDesktop: e.target.checked })}
                      className="accent-amber-500"
                    />
                    <span>Show On-Screen Touch Controls on Desktop</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/10 bg-[#0d1018] p-4 space-y-2">
                    <div className="font-display text-sm font-bold text-amber-300">ON FOOT &amp; ESTATE</div>
                    <div className="space-y-1.5 text-slate-300">
                      <div className="flex justify-between"><span>Move / Strafe</span><span className="font-mono-num text-amber-200">WASD / Arrows</span></div>
                      <div className="flex justify-between"><span>Sprint / Run</span><span className="font-mono-num text-amber-200">Shift</span></div>
                      <div className="flex justify-between"><span>Jump</span><span className="font-mono-num text-amber-200">Space</span></div>
                      <div className="flex justify-between"><span>Door / Garage / Shop</span><span className="font-mono-num text-amber-200">E</span></div>
                      <div className="flex justify-between"><span>Enter / Exit Vehicle</span><span className="font-mono-num text-amber-200">F</span></div>
                      <div className="flex justify-between"><span>Fire / Aim / Reload</span><span className="font-mono-num text-amber-200">LMB / RMB / R</span></div>
                      <div className="flex justify-between"><span>Weapon Wheel</span><span className="font-mono-num text-amber-200">Q or 1-4</span></div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#0d1018] p-4 space-y-2">
                    <div className="font-display text-sm font-bold text-amber-300">DRIVING &amp; CAMERA</div>
                    <div className="space-y-1.5 text-slate-300">
                      <div className="flex justify-between"><span>Accelerate / Reverse</span><span className="font-mono-num text-amber-200">W / S</span></div>
                      <div className="flex justify-between"><span>Steer</span><span className="font-mono-num text-amber-200">A / D</span></div>
                      <div className="flex justify-between"><span>Handbrake / Drift</span><span className="font-mono-num text-amber-200">Space</span></div>
                      <div className="flex justify-between"><span>Nitro Boost</span><span className="font-mono-num text-amber-200">Shift</span></div>
                      <div className="flex justify-between"><span>Horn / Headlights</span><span className="font-mono-num text-amber-200">H / L</span></div>
                      <div className="flex justify-between"><span>Switch Camera</span><span className="font-mono-num text-amber-200">C</span></div>
                      <div className="flex justify-between"><span>Pause / Back</span><span className="font-mono-num text-amber-200">Esc</span></div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0d1018] p-4 text-slate-300 leading-relaxed">
                  <span className="font-semibold text-amber-300">Mobile &amp; Android Touch:</span> Use the left thumb joystick, arrow buttons, or steering wheel for steering/movement; right-side pedals/action buttons for Nitro, Drift/Jump, E Interact, F Enter Car, Fire, Reload, and the top-left Back arrow / Hardware Back button to step safely through menus without closing the app.
                </div>
              </div>
            )}

            {(tab === 'credits' || tab === 'about') && (
              <div className="space-y-4 max-w-2xl text-xs leading-relaxed text-slate-300">
                <div className="flex items-center gap-4 rounded-xl border border-amber-500/30 bg-[#0d1018] p-4">
                  <img
                    src="/assets/aistudio/phpto_3a1722b7.jpeg"
                    alt="STREET LEGACY Official Emblem"
                    className="h-16 w-16 rounded-full object-cover ring-2 ring-amber-400/80 shrink-0"
                  />
                  <div>
                    <h2 className="font-display text-xl font-bold text-amber-300">
                      STREET LEGACY
                    </h2>
                    <p className="text-slate-400">
                      Open World Crime · Driving · Personal Estate &amp; Lifestyle
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0d1018] p-4 space-y-2">
                  <div className="font-display text-sm font-bold text-amber-300">CREDITS &amp; ARCHITECTURE</div>
                  <p>
                    Built as a hardware-accelerated Three.js, React, and TypeScript open-world game with procedural 3D architecture, dynamic weather &amp; day/night sky dome, luxury home interior, 8-bay personal garage, custom supercars &amp; motorcycles, character customization, AI traffic, pedestrians, police pursuit system, story contracts, and Web Audio procedural soundtrack.
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-emerald-300">
                    <Shield className="h-4 w-4" />
                    <span>100% Private Local Storage &amp; Offline Support</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-slate-300">
                    <li>
                      All progress (cash, unlocked cars, 8-bay garage, character style, weapons, settings, and last location) is stored locally on your device via IndexedDB and localStorage.
                    </li>
                    <li>
                      No analytics, no tracking, and no external account servers required — works offline as an installable Progressive Web App or wrapped Android WebView/Capacitor build.
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

interface RaceResultModalProps {
  result: RaceResultSummary;
  onRetry: () => void;
  onFreeRoam: () => void;
  onBack?: () => void;
}

export const RaceResultModal: React.FC<RaceResultModalProps> = ({
  result,
  onRetry,
  onFreeRoam,
  onBack,
}) => {
  const outcomeLabel =
    result.mode === 'drift'
      ? result.won
        ? 'DRIFT TARGET CLEARED'
        : 'TARGET MISSED'
      : result.mode === 'time_trial'
      ? result.won
        ? 'GOLD TARGET BEATEN'
        : 'TARGET TIME MISSED'
      : result.won
      ? '1ST PLACE VICTORY'
      : `${result.mode.replace('_', ' ').toUpperCase()} FINISHED`;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0a0e17] p-6 shadow-2xl text-center">
        <div className="flex items-center justify-start mb-3">
          <button
            type="button"
            data-testid="race-result-back-btn"
            onClick={onBack ?? onFreeRoam}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        </div>
        <div
          className={`text-xs font-semibold uppercase tracking-widest ${
            result.won ? 'text-emerald-400' : 'text-amber-400'
          }`}
        >
          {outcomeLabel}
        </div>
        <h2 className="font-display text-2xl font-bold text-white mt-1">{result.eventTitle}</h2>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#101522] p-4">
          <div>
            <div className="text-[11px] text-slate-400">
              {result.mode === 'drift'
                ? 'Drift Score'
                : result.mode === 'time_trial'
                ? 'Result'
                : 'Finish Position'}
            </div>
            <div className="font-display font-mono-num text-2xl font-bold text-amber-400 mt-0.5">
              {result.mode === 'drift'
                ? result.driftScore.toLocaleString()
                : result.mode === 'time_trial'
                ? result.won
                  ? 'GOLD'
                  : 'SILVER'
                : `${result.position} / ${result.totalRacers}`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Time</div>
            <div className="font-display font-mono-num text-2xl font-bold text-white mt-0.5">
              {result.elapsedTimeSec.toFixed(2)}s
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Credits Earned</div>
            <div className="font-mono-num text-base font-bold text-emerald-400 mt-0.5">
              +{result.rewardCredits.toLocaleString()} CR
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">XP Earned</div>
            <div className="font-mono-num text-base font-bold text-sky-400 mt-0.5">
              +{result.rewardXp} XP
            </div>
          </div>
        </div>

        {result.standings && result.standings.length > 1 && (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#101522] p-3 text-left">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Race Classification
            </div>
            <div className="space-y-1.5">
              {result.standings.map((row, idx) => (
                <div
                  key={`${row.name}-${idx}`}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                    row.isPlayer
                      ? 'bg-amber-500/15 border border-amber-400/35 text-white font-semibold'
                      : 'bg-white/4 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num text-amber-400 font-bold w-5">#{idx + 1}</span>
                    <span className="truncate">{row.name}</span>
                    <span className="text-[10px] text-slate-400 truncate hidden sm:inline">
                      · {row.carName}
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] shrink-0 ml-2">
                    {row.finished ? `${row.finishTimeSec.toFixed(2)}s` : `+${Math.max(0.5, row.finishTimeSec - result.elapsedTimeSec).toFixed(1)}s`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition cursor-pointer"
          >
            Race Again
          </button>
          <button
            type="button"
            onClick={onFreeRoam}
            className="flex-1 rounded-xl bg-amber-500 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 transition cursor-pointer"
          >
            CONTINUE ROAM
          </button>
        </div>
      </div>
    </div>
  );
};
