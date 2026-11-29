import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { CharacterCustomizeModal } from './components/CharacterCustomizeModal';
import { DrivingHud } from './components/DrivingHud';
import { GaragePanel } from './components/GaragePanel';
import { HubTab, MainMenuModal, RaceResultModal } from './components/MainMenuModal';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { PauseMenuModal } from './components/PauseMenuModal';
import { PerfMonitorOverlay } from './components/PerfMonitorOverlay';
import { PersonalGarageModal } from './components/PersonalGarageModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ShopMenuModal } from './components/ShopMenuModal';
import { TitleScreen } from './components/TitleScreen';
import { WeaponWheelModal } from './components/WeaponWheelModal';
import { WorldMapModal } from './components/WorldMapModal';
import { CAR_CATALOG, createDefaultCustomization } from './game/data/cars';
import { AnyCharacterCatalogItem } from './game/data/characterItems';
import { ACHIEVEMENTS, CAREER_MISSIONS } from './game/data/events';
import { SHOP_DEFINITIONS } from './game/data/shops';
import { createInitialWeaponAmmo, WEAPON_SPECS } from './game/data/weapons';
import { GameEngine, RaceResultSummary } from './game/engine/GameEngine';
import {
  createInitialSaveData,
  hasExistingSaveData,
  loadSaveData,
  normalizeGarageSlots,
  persistSaveData,
  resetSaveData,
} from './game/storage/saveSystem';
import {
  ActiveNpcDialogue,
  CarCustomization,
  CarSpec,
  CharacterAppearance,
  GameSettings,
  HudTelemetry,
  PerfDiagnosticsSnapshot,
  PlayerSaveData,
  ShopItem,
  StoryMission,
  TimeOfDay,
  WeaponId,
  WeatherType,
} from './game/types';

type ActiveOverlay =
  | 'title'
  | 'driving'
  | 'pause_menu'
  | 'pause_hub'
  | 'garage'
  | 'cars'
  | 'personal_garage'
  | 'character_studio'
  | 'map'
  | 'shop'
  | 'npc_dialogue'
  | 'weapons'
  | 'race_result'
  | 'story_result';

interface NavEntry {
  overlay: ActiveOverlay;
  hubTab?: HubTab;
  shopId?: string | null;
}

const INITIAL_TELEMETRY: HudTelemetry = {
  controlMode: 'driving',
  onFootCameraMode: 'third_person',
  playerHealth: 100,
  playerArmor: 0,
  playerStamina: 100,
  isSprinting: false,
  isOnMotorcycle: false,
  nearbyVehicle: null,
  insideShop: null,
  shopInteraction: null,
  npcInteraction: null,
  insideEstateZone: null,
  insideEstateRoom: null,
  estateInteraction: null,
  vehicleOutsideGarage: false,
  wantedLevel: 0,
  wantedEvading: false,
  wantedEvadeProgress: 0,
  bustedProgress: 0,
  policeAlertText: null,
  policeEvadeReason: null,
  policeUnitCount: 0,
  policePositions: [],
  policeRoadblockPositions: [],
  policeOfficerPositions: [],
  parkedVehiclePositions: [],
  missionGiverPositions: [],
  activeStoryMission: null,
  nearbyStoryMission: null,
  speedKmh: 0,
  rpm: 950,
  maxRpm: 8000,
  gear: 'N',
  nitro: 100,
  isBoosting: false,
  isDrifting: false,
  driftScoreCurrent: 0,
  driftMultiplier: 1,
  driftComboTimer: 0,
  surface: 'asphalt',
  headlightsOn: false,
  cameraMode: 'chase',
  playerX: 0,
  playerZ: -40,
  playerHeading: 0,
  activeEventId: null,
  activeEventTitle: null,
  activeMode: 'free_roam',
  raceState: 'roaming',
  countdownValue: 0,
  lap: 1,
  totalLaps: 1,
  checkpointIndex: 0,
  totalCheckpoints: 0,
  position: 1,
  totalRacers: 1,
  elapsedTimeSec: 0,
  totalDriftPoints: 0,
  targetDriftScore: 0,
  targetTimeSec: 0,
  nextWaypointX: null,
  nextWaypointZ: null,
  nextWaypointDistM: null,
  nextWaypointBearingRad: null,
  navTargetLabel: null,
  wrongWay: false,
  opponentPositions: [],
  nearbyLandmark: null,
  notificationText: null,
  weaponState: {
    equippedWeaponId: null,
    unlockedWeaponIds: [],
    inventory: createInitialWeaponAmmo(),
    isAiming: false,
    isReloading: false,
    reloadProgress: 0,
    crosshairSpreadPx: 6,
    hitmarkerType: 'none',
    activeTarget: null,
    nearbyPickupLabel: null,
    eliminationsCount: 0,
  },
};

function applyCareerMissions(draft: PlayerSaveData): PlayerSaveData {
  let updated = draft;
  let bonusCredits = 0;
  let bonusXp = 0;
  const newlyCompleted: string[] = [];

  for (const mission of CAREER_MISSIONS) {
    if (updated.completedMissionIds.includes(mission.id)) continue;
    if (mission.getProgress(updated) >= mission.target) {
      newlyCompleted.push(mission.id);
      bonusCredits += mission.rewardCredits;
      bonusXp += mission.rewardXp;
    }
  }

  if (newlyCompleted.length === 0) return updated;

  const nextXp = updated.xp + bonusXp;
  return {
    ...updated,
    credits: updated.credits + bonusCredits,
    xp: nextXp,
    level: 1 + Math.floor(nextXp / 500),
    completedMissionIds: [...updated.completedMissionIds, ...newlyCompleted],
  };
}

const TIME_CYCLE: TimeOfDay[] = ['sunrise', 'morning', 'afternoon', 'sunset', 'night'];
const WEATHER_CYCLE: WeatherType[] = ['sunny', 'cloudy', 'rain', 'heavy_rain', 'fog'];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<PlayerSaveData>(() => createInitialSaveData());
  const saveRef = useRef<PlayerSaveData>(save);
  saveRef.current = save;

  const [overlay, setOverlay] = useState<ActiveOverlay>('title');
  const overlayRef = useRef<ActiveOverlay>(overlay);
  overlayRef.current = overlay;

  const [hubTab, setHubTab] = useState<HubTab>('events');
  const hubTabRef = useRef<HubTab>(hubTab);
  hubTabRef.current = hubTab;

  const navHistoryRef = useRef<NavEntry[]>([]);
  const sessionActiveRef = useRef<boolean>(false);

  const [telemetry, setTelemetry] = useState<HudTelemetry>(INITIAL_TELEMETRY);
  const [raceResult, setRaceResult] = useState<RaceResultSummary | null>(null);
  const [storyResult, setStoryResult] = useState<{
    mission: StoryMission;
    won: boolean;
    elapsedSec: number;
  } | null>(null);
  const [muted, setMuted] = useState(false);
  const lastMasterVolRef = useRef(0.85);
  const [previewCarId, setPreviewCarId] = useState<string>(() => createInitialSaveData().selectedCarId);
  const previewCarIdRef = useRef(previewCarId);
  previewCarIdRef.current = previewCarId;

  const [activeNavTarget, setActiveNavTarget] = useState<{ x: number; z: number; label: string } | null>(null);
  const activeNavTargetRef = useRef(activeNavTarget);
  activeNavTargetRef.current = activeNavTarget;
  const seenMissionsRef = useRef<Set<string> | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [hasSavedGame, setHasSavedGame] = useState(false);
  const [activeShopId, setActiveShopId] = useState<string | null>(null);
  const activeShopIdRef = useRef<string | null>(activeShopId);
  activeShopIdRef.current = activeShopId;

  const [activeNpcDialogue, setActiveNpcDialogue] = useState<ActiveNpcDialogue | null>(null);
  const [showPerfMonitor, setShowPerfMonitor] = useState(false);
  const [perfSnapshot, setPerfSnapshot] = useState<PerfDiagnosticsSnapshot | null>(null);
  const prevCreditsRef = useRef<number | null>(null);
  const [creditDelta, setCreditDelta] = useState<{ amount: number; key: number } | null>(null);

  const commitSave = useCallback((updater: (prev: PlayerSaveData) => PlayerSaveData) => {
    setSave((prev) => {
      const next = applyCareerMissions(updater(prev));
      saveRef.current = next;
      void persistSaveData(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!seenMissionsRef.current) {
      prevCreditsRef.current = null;
      return;
    }
    if (prevCreditsRef.current === null) {
      prevCreditsRef.current = save.credits;
      return;
    }
    const diff = save.credits - prevCreditsRef.current;
    prevCreditsRef.current = save.credits;
    if (diff === 0) return;
    setCreditDelta({ amount: diff, key: Date.now() });
    const timer = window.setTimeout(() => {
      setCreditDelta((cur) => (cur && cur.amount === diff ? null : cur));
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [save.credits]);

  useEffect(() => {
    if (!seenMissionsRef.current) return;
    for (const id of save.completedMissionIds) {
      if (!seenMissionsRef.current.has(id)) {
        seenMissionsRef.current.add(id);
        const mission = CAREER_MISSIONS.find((m) => m.id === id);
        if (mission) {
          engineRef.current?.showNotification(
            `Mission Complete: ${mission.title} (+${mission.rewardCredits.toLocaleString()} CR)`
          );
        }
      }
    }
  }, [save.completedMissionIds]);

  const unlockAchievement = useCallback(
    (achId: string) => {
      const current = saveRef.current;
      if (current.unlockedAchievements.includes(achId)) return;
      const ach = ACHIEVEMENTS.find((a) => a.id === achId);
      if (!ach) return;
      commitSave((prev) => {
        if (prev.unlockedAchievements.includes(achId)) return prev;
        return {
          ...prev,
          credits: prev.credits + ach.rewardCredits,
          unlockedAchievements: [...prev.unlockedAchievements, achId],
        };
      });
      engineRef.current?.showNotification(`Achievement: ${ach.title} (+${ach.rewardCredits.toLocaleString()} CR)`);
    },
    [commitSave]
  );

  // Detect mobile / coarse-pointer touch devices (without cluttering desktop touchscreen laptops)
  useEffect(() => {
    const computeTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsTouchDevice(coarse || window.innerWidth < 820);
    };
    computeTouch();
    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('resize', computeTouch);
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });
    return () => {
      window.removeEventListener('resize', computeTouch);
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, []);

  // Load saved data & boot Three.js GameEngine once
  useEffect(() => {
    let mounted = true;
    const container = canvasMountRef.current;
    if (!container) return;

    const init = async () => {
      const [loaded, existingSave] = await Promise.all([loadSaveData(), hasExistingSaveData()]);
      if (!mounted) return;
      setHasSavedGame(existingSave);
      const evaluated = applyCareerMissions(loaded);
      seenMissionsRef.current = new Set(evaluated.completedMissionIds);
      setSave(evaluated);
      saveRef.current = evaluated;
      if (evaluated !== loaded) {
        void persistSaveData(evaluated);
      }
      setPreviewCarId(evaluated.selectedCarId);
      if (evaluated.settings.masterVolume > 0) {
        lastMasterVolRef.current = evaluated.settings.masterVolume;
        setMuted(false);
      } else {
        setMuted(true);
      }

      const startCar =
        CAR_CATALOG.find((c) => c.id === evaluated.selectedCarId) || CAR_CATALOG[0];
      const startCustom =
        evaluated.customizations[startCar.id] || createDefaultCustomization(startCar);

      try {
        const engine = new GameEngine(container, startCar, startCustom, evaluated.settings, {
          onHudUpdate: (t) => {
            if (!mounted) return;
            setTelemetry(t);
            if (t.navTargetLabel === null && activeNavTargetRef.current !== null) {
              setActiveNavTarget(null);
            }
            if (Math.round(t.playerArmor) !== Math.round(saveRef.current.playerArmor)) {
              const rounded = Math.max(0, Math.min(100, Math.round(t.playerArmor)));
              commitSave((prev) =>
                prev.playerArmor === rounded ? prev : { ...prev, playerArmor: rounded }
              );
            }
          },
          onPauseRequested: () => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            sessionActiveRef.current = true;
            if (overlayRef.current === 'driving') {
              navHistoryRef.current = [...navHistoryRef.current, { overlay: 'driving' }];
            }
            overlayRef.current = 'pause_menu';
            setOverlay('pause_menu');
          },
          onShopRequested: (shopId) => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            sessionActiveRef.current = true;
            if (overlayRef.current === 'driving') {
              navHistoryRef.current = [...navHistoryRef.current, { overlay: 'driving' }];
            }
            activeShopIdRef.current = shopId;
            setActiveShopId(shopId);
            overlayRef.current = 'shop';
            setOverlay('shop');
          },
          onNpcDialogueRequested: (dialogue) => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            sessionActiveRef.current = true;
            if (overlayRef.current === 'driving') {
              navHistoryRef.current = [...navHistoryRef.current, { overlay: 'driving' }];
            }
            setActiveNpcDialogue(dialogue);
            overlayRef.current = 'npc_dialogue';
            setOverlay('npc_dialogue');
          },
          onWeaponWheelRequested: () => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            sessionActiveRef.current = true;
            if (overlayRef.current === 'driving') {
              navHistoryRef.current = [...navHistoryRef.current, { overlay: 'driving' }];
            }
            overlayRef.current = 'weapons';
            setOverlay('weapons');
          },
          onWeaponsChanged: (unlocked, equipped, ammo, eliminations) => {
            if (!mounted) return;
            commitSave((prev) => ({
              ...prev,
              unlockedWeaponIds: unlocked,
              equippedWeaponId: equipped,
              weaponAmmo: ammo,
              combatEliminations: eliminations,
            }));
          },
          onCombatTargetEliminated: (rewardCredits, rewardXp) => {
            if (!mounted) return;
            commitSave((prev) => {
              const nextXp = prev.xp + rewardXp;
              return {
                ...prev,
                credits: prev.credits + rewardCredits,
                xp: nextXp,
                level: 1 + Math.floor(nextXp / 500),
              };
            });
          },
          onRaceFinished: (res) => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            setRaceResult(res);
            overlayRef.current = 'race_result';
            setOverlay('race_result');

            commitSave((prev) => {
              const nextXp = prev.xp + res.rewardXp;
              const nextLevel = 1 + Math.floor(nextXp / 500);
              const completed = res.won
                ? Array.from(new Set([...prev.completedEventIds, res.eventId]))
                : prev.completedEventIds;
              const prevBest = prev.bestEventTimes[res.eventId];
              const bestEventTimes =
                res.mode !== 'drift' && (!prevBest || res.elapsedTimeSec < prevBest)
                  ? { ...prev.bestEventTimes, [res.eventId]: res.elapsedTimeSec }
                  : prev.bestEventTimes;
              const prevDrift = prev.bestDriftScores[res.eventId] || 0;
              const bestDriftScores =
                res.mode === 'drift' && res.driftScore > prevDrift
                  ? { ...prev.bestDriftScores, [res.eventId]: res.driftScore }
                  : prev.bestDriftScores;

              return {
                ...prev,
                credits: prev.credits + res.rewardCredits,
                xp: nextXp,
                level: nextLevel,
                eventsWonCount: res.won ? prev.eventsWonCount + 1 : prev.eventsWonCount,
                completedEventIds: completed,
                bestEventTimes,
                bestDriftScores,
              };
            });

            if (res.won && res.mode !== 'drift' && res.mode !== 'time_trial') {
              unlockAchievement('podium_winner');
            }
          },
          onStoryMissionFinished: (mission, won, elapsedSec) => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            setStoryResult({ mission, won, elapsedSec });
            overlayRef.current = 'story_result';
            setOverlay('story_result');

            if (won) {
              commitSave((prev) => {
                const nextXp = prev.xp + mission.rewardXp;
                const nextCompleted = Array.from(
                  new Set([...prev.completedStoryMissionIds, mission.id])
                );
                engineRef.current?.applySavedCompletedMissions(nextCompleted);
                return {
                  ...prev,
                  credits: prev.credits + mission.rewardCredits,
                  xp: nextXp,
                  level: 1 + Math.floor(nextXp / 500),
                  completedStoryMissionIds: nextCompleted,
                };
              });
            }
          },
          onPoliceEvaded: (_stars, bonusCredits) => {
            if (!mounted) return;
            commitSave((prev) => ({
              ...prev,
              credits: prev.credits + bonusCredits,
              xp: prev.xp + 120,
              level: 1 + Math.floor((prev.xp + 120) / 500),
              policeEscapesCount: prev.policeEscapesCount + 1,
            }));
          },
          onPlayerBusted: (bailCredits) => {
            if (!mounted) return;
            commitSave((prev) => ({
              ...prev,
              credits: Math.max(0, prev.credits - bailCredits),
              bustedCount: prev.bustedCount + 1,
            }));
          },
          onLandmarkDiscovered: (id, name, bonus) => {
            if (!mounted) return;
            const current = saveRef.current;
            if (current.discoveredLandmarks.includes(id)) return;
            commitSave((prev) => {
              if (prev.discoveredLandmarks.includes(id)) return prev;
              const nextDiscovered = [...prev.discoveredLandmarks, id];
              return {
                ...prev,
                credits: prev.credits + bonus,
                discoveredLandmarks: nextDiscovered,
              };
            });
            engineRef.current?.showNotification(`Discovered ${name} (+${bonus.toLocaleString()} CR)`);
            if (saveRef.current.discoveredLandmarks.length >= 3) {
              unlockAchievement('explorer_3');
            }
          },
          onSpeedTrapTriggered: (speed, bonus) => {
            if (!mounted) return;
            commitSave((prev) => ({
              ...prev,
              credits: prev.credits + bonus,
              speedTrapBestKmh: Math.max(prev.speedTrapBestKmh, speed),
            }));
          },
          onDistanceTick: (kmDelta, topSpeed, driftPeak) => {
            if (!mounted) return;
            if (kmDelta > 0 || topSpeed > saveRef.current.topSpeedReachedKmh) {
              commitSave((prev) => ({
                ...prev,
                totalDistanceKm: prev.totalDistanceKm + kmDelta,
                topSpeedReachedKmh: Math.max(prev.topSpeedReachedKmh, topSpeed),
              }));
            }
            if (saveRef.current.totalDistanceKm >= 1) unlockAchievement('first_ignition');
            if (topSpeed >= 280) unlockAchievement('speed_demon');
            if (driftPeak >= 3000) unlockAchievement('apex_drifter');
          },
          onTimeOfDayAutoChanged: (t) => {
            if (!mounted) return;
            commitSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, timeOfDay: t },
            }));
          },
          onOpenPersonalGarage: () => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            sessionActiveRef.current = true;
            if (overlayRef.current === 'driving') {
              navHistoryRef.current = [...navHistoryRef.current, { overlay: 'driving' }];
            }
            overlayRef.current = 'personal_garage';
            setOverlay('personal_garage');
          },
          onOpenCharacterStudio: () => {
            if (!mounted) return;
            engineRef.current?.setPaused(true);
            sessionActiveRef.current = true;
            if (overlayRef.current === 'driving') {
              navHistoryRef.current = [...navHistoryRef.current, { overlay: 'driving' }];
            }
            overlayRef.current = 'character_studio';
            setOverlay('character_studio');
          },
          onSelectGarageCar: (carId) => {
            if (!mounted) return;
            setPreviewCarId(carId);
            commitSave((prev) => ({ ...prev, selectedCarId: carId }));
          },
          onSaveLocationUpdate: (loc) => {
            if (!mounted) return;
            setHasSavedGame(true);
            commitSave((prev) => ({ ...prev, savedLocation: loc }));
          },
          onPerfUpdate: (snap) => {
            if (!mounted) return;
            setPerfSnapshot(snap);
          },
        });

        engineRef.current = engine;
        (window as Window & { __APEX_ENGINE__?: GameEngine }).__APEX_ENGINE__ = engine;
        engine.applySavedPlayerGear(
          evaluated.equippedOutfitId,
          evaluated.playerArmor,
          evaluated.characterAppearance
        );
        engine.applySavedCompletedMissions(evaluated.completedStoryMissionIds);
        engine.applySavedWeapons(
          evaluated.unlockedWeaponIds,
          evaluated.equippedWeaponId,
          evaluated.weaponAmmo,
          evaluated.combatEliminations
        );
        engine.syncPersonalGarage(
          normalizeGarageSlots(evaluated.unlockedCarIds, evaluated.garageSlots),
          evaluated.selectedCarId,
          evaluated.favoriteCarIds,
          evaluated.customizations
        );

        const canvasEl = container.querySelector('canvas');
        if (canvasEl) {
          canvasEl.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setWebglError(true);
          });
          canvasEl.addEventListener('webglcontextrestored', () => {
            setWebglError(false);
          });
        }
        if (mounted) {
          setEngineReady(true);
        }
      } catch (err) {
        console.error('GameEngine init failed:', err);
        if (mounted) {
          setWebglError(true);
          setEngineReady(true);
        }
      }
    };

    void init();

    return () => {
      mounted = false;
      const win = window as Window & { __APEX_ENGINE__?: GameEngine };
      if (win.__APEX_ENGINE__ === engineRef.current) {
        delete win.__APEX_ENGINE__;
      }
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
    };
  }, [commitSave, unlockAchievement]);

  useEffect(() => {
    const slots = normalizeGarageSlots(save.unlockedCarIds, save.garageSlots);
    engineRef.current?.syncPersonalGarage(
      slots,
      save.selectedCarId,
      save.favoriteCarIds,
      save.customizations
    );
  }, [
    save.garageSlots,
    save.unlockedCarIds,
    save.selectedCarId,
    save.favoriteCarIds,
    save.customizations,
  ]);

  // Handlers
  const restoreOwnedCarIfNeeded = useCallback(() => {
    const ownedId = saveRef.current.selectedCarId;
    if (previewCarIdRef.current !== ownedId) {
      const ownedCar = CAR_CATALOG.find((c) => c.id === ownedId) || CAR_CATALOG[0];
      const ownedCustom = saveRef.current.customizations[ownedCar.id] || createDefaultCustomization(ownedCar);
      engineRef.current?.setCarAndCustomization(ownedCar, ownedCustom);
      previewCarIdRef.current = ownedId;
      setPreviewCarId(ownedId);
    }
  }, []);

  const applyOverlayTarget = useCallback(
    (target: NavEntry) => {
      overlayRef.current = target.overlay;
      setOverlay(target.overlay);

      if (target.overlay === 'driving') {
        restoreOwnedCarIfNeeded();
        sessionActiveRef.current = true;
        activeShopIdRef.current = null;
        setActiveShopId(null);
        setActiveNpcDialogue(null);
        setRaceResult(null);
        setStoryResult(null);
        engineRef.current?.setPaused(false);
        engineRef.current?.setSceneMode('driving');
      } else if (target.overlay === 'title') {
        restoreOwnedCarIfNeeded();
        sessionActiveRef.current = false;
        activeShopIdRef.current = null;
        setActiveShopId(null);
        setActiveNpcDialogue(null);
        setRaceResult(null);
        setStoryResult(null);
        engineRef.current?.setPaused(false);
        engineRef.current?.setSceneMode('title');
      } else if (target.overlay === 'garage' || target.overlay === 'cars') {
        previewCarIdRef.current = saveRef.current.selectedCarId;
        setPreviewCarId(saveRef.current.selectedCarId);
        engineRef.current?.setPaused(true);
        engineRef.current?.setSceneMode('garage');
      } else if (target.overlay === 'pause_hub') {
        restoreOwnedCarIfNeeded();
        if (target.hubTab) {
          hubTabRef.current = target.hubTab;
          setHubTab(target.hubTab);
        }
        engineRef.current?.setPaused(true);
        engineRef.current?.setSceneMode(sessionActiveRef.current ? 'driving' : 'title');
      } else if (target.overlay === 'shop') {
        if (target.shopId) {
          activeShopIdRef.current = target.shopId;
          setActiveShopId(target.shopId);
        }
        engineRef.current?.setPaused(true);
        engineRef.current?.setSceneMode('driving');
      } else {
        restoreOwnedCarIfNeeded();
        engineRef.current?.setPaused(true);
        engineRef.current?.setSceneMode(sessionActiveRef.current ? 'driving' : 'title');
      }
    },
    [restoreOwnedCarIfNeeded]
  );

  const pushNavigate = useCallback(
    (nextOverlay: ActiveOverlay, options?: { hubTab?: HubTab; shopId?: string | null }) => {
      const curOverlay = overlayRef.current;
      const curEntry: NavEntry = {
        overlay: curOverlay,
        hubTab: curOverlay === 'pause_hub' ? hubTabRef.current : undefined,
        shopId: curOverlay === 'shop' ? activeShopIdRef.current : undefined,
      };
      const isTransient = curOverlay === 'race_result' || curOverlay === 'story_result';
      const isSameTarget =
        curOverlay === nextOverlay &&
        (nextOverlay !== 'pause_hub' || options?.hubTab === hubTabRef.current);

      if (!isTransient && !isSameTarget) {
        const stack = navHistoryRef.current;
        const last = stack[stack.length - 1];
        const duplicateTop =
          last &&
          last.overlay === curEntry.overlay &&
          last.hubTab === curEntry.hubTab &&
          last.shopId === curEntry.shopId;
        if (!duplicateTop) {
          navHistoryRef.current = [...stack, curEntry];
        }
      }

      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUiClick(520);
      applyOverlayTarget({
        overlay: nextOverlay,
        hubTab: options?.hubTab,
        shopId: options?.shopId,
      });
    },
    [applyOverlayTarget]
  );

  const navigateBack = useCallback(() => {
    const leaving = overlayRef.current;
    if (leaving === 'npc_dialogue') {
      setActiveNpcDialogue(null);
      engineRef.current?.endNpcDialogue();
    } else if (leaving === 'shop') {
      activeShopIdRef.current = null;
      setActiveShopId(null);
    } else if (leaving === 'race_result') {
      setRaceResult(null);
    } else if (leaving === 'story_result') {
      setStoryResult(null);
    }

    engineRef.current?.sound.playUiClick(460);
    const stack = navHistoryRef.current;
    if (stack.length > 0) {
      const target = stack[stack.length - 1];
      navHistoryRef.current = stack.slice(0, -1);
      applyOverlayTarget(target);
    } else {
      applyOverlayTarget({ overlay: sessionActiveRef.current ? 'driving' : 'title' });
    }
  }, [applyOverlayTarget]);

  const handleSystemBack = useCallback(() => {
    const cur = overlayRef.current;
    if (cur === 'title') {
      return;
    }
    if (cur === 'driving') {
      engineRef.current?.setPaused(true);
      pushNavigate('pause_menu');
      return;
    }
    navigateBack();
  }, [navigateBack, pushNavigate]);

  // Prevent Android hardware/system Back button from exiting the game and support hardware Escape/BrowserBack
  useEffect(() => {
    const ensureHistoryGuard = () => {
      try {
        if (!window.history.state?.apexBackGuard) {
          window.history.pushState({ apexBackGuard: true }, '', window.location.href);
        }
      } catch {
        // Ignore restricted history environments
      }
    };

    ensureHistoryGuard();

    const onPopState = () => {
      try {
        window.history.pushState({ apexBackGuard: true }, '', window.location.href);
      } catch {
        // Ignore
      }
      handleSystemBack();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F3') {
        e.preventDefault();
        setShowPerfMonitor((prev) => {
          const next = !prev;
          engineRef.current?.setPerfMonitorEnabled(next);
          return next;
        });
        return;
      }
      if (e.key === 'BrowserBack' || e.key === 'GoBack') {
        e.preventDefault();
        handleSystemBack();
        return;
      }
      if (e.key === 'Escape' && overlayRef.current !== 'driving' && overlayRef.current !== 'title') {
        e.preventDefault();
        navigateBack();
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', ensureHistoryGuard, { passive: true });
    window.addEventListener('keydown', ensureHistoryGuard);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', ensureHistoryGuard);
      window.removeEventListener('keydown', ensureHistoryGuard);
    };
  }, [handleSystemBack, navigateBack]);

  const handleResumeToGame = useCallback(() => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(520);
    applyOverlayTarget({ overlay: 'driving' });
  }, [applyOverlayTarget]);

  const handleRestartGame = useCallback(() => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    activeShopIdRef.current = null;
    setActiveShopId(null);
    setActiveNpcDialogue(null);
    setRaceResult(null);
    setStoryResult(null);
    restoreOwnedCarIfNeeded();
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(620);
    engineRef.current?.restartSession();
    overlayRef.current = 'driving';
    setOverlay('driving');
  }, [restoreOwnedCarIfNeeded]);

  const handleReturnToMainMenu = useCallback(() => {
    navHistoryRef.current = [];
    sessionActiveRef.current = false;
    setActiveNavTarget(null);
    activeShopIdRef.current = null;
    setActiveShopId(null);
    setActiveNpcDialogue(null);
    setRaceResult(null);
    setStoryResult(null);
    restoreOwnedCarIfNeeded();
    engineRef.current?.sound.playUiClick(460);
    engineRef.current?.returnToMainMenu();
    overlayRef.current = 'title';
    setOverlay('title');
  }, [restoreOwnedCarIfNeeded]);

  const handleExitShopToCity = useCallback((shopId?: string) => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    activeShopIdRef.current = null;
    setActiveShopId(null);
    setActiveNpcDialogue(null);
    engineRef.current?.sound.unlock();
    engineRef.current?.exitShopToCity(shopId);
    overlayRef.current = 'driving';
    setOverlay('driving');
  }, []);

  const handleStartFreeRoam = () => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    setHasSavedGame(true);
    restoreOwnedCarIfNeeded();
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(580);
    engineRef.current?.startFreeRoam();
    overlayRef.current = 'driving';
    setOverlay('driving');
  };

  const handleContinueGame = () => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    setHasSavedGame(true);
    restoreOwnedCarIfNeeded();
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(600);
    engineRef.current?.continueFromSavedLocation(saveRef.current.savedLocation);
    overlayRef.current = 'driving';
    setOverlay('driving');
  };

  const handleNewGame = async () => {
    const fresh = await resetSaveData();
    seenMissionsRef.current = new Set(fresh.completedMissionIds);
    setActiveNavTarget(null);
    setSave(fresh);
    saveRef.current = fresh;
    setPreviewCarId(fresh.selectedCarId);
    previewCarIdRef.current = fresh.selectedCarId;
    setHasSavedGame(true);
    const startCar = CAR_CATALOG.find((c) => c.id === fresh.selectedCarId) || CAR_CATALOG[0];
    engineRef.current?.setCarAndCustomization(startCar, fresh.customizations[startCar.id]);
    engineRef.current?.applySavedPlayerGear(
      fresh.equippedOutfitId,
      fresh.playerArmor,
      fresh.characterAppearance
    );
    engineRef.current?.applySavedCompletedMissions(fresh.completedStoryMissionIds);
    engineRef.current?.applySavedWeapons(
      fresh.unlockedWeaponIds,
      fresh.equippedWeaponId,
      fresh.weaponAmmo,
      fresh.combatEliminations
    );
    engineRef.current?.syncPersonalGarage(
      normalizeGarageSlots(fresh.unlockedCarIds, fresh.garageSlots),
      fresh.selectedCarId,
      fresh.favoriteCarIds,
      fresh.customizations
    );
    engineRef.current?.applySettings(fresh.settings);
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(640);
    engineRef.current?.startFreeRoam();
    overlayRef.current = 'driving';
    setOverlay('driving');
  };

  const handleOpenHub = (tab: HubTab | 'garage' | 'cars' | 'character_studio' | 'map') => {
    if (tab === 'garage' || tab === 'cars') {
      pushNavigate(tab);
    } else if (tab === 'character_studio') {
      pushNavigate('character_studio');
    } else if (tab === 'map') {
      pushNavigate('map');
    } else {
      pushNavigate('pause_hub', { hubTab: tab });
    }
  };

  const handlePreviewCar = (carId: string) => {
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car) return;
    engineRef.current?.sound.playUiClick(540);
    setPreviewCarId(carId);
    const custom = saveRef.current.customizations[car.id] || createDefaultCustomization(car);
    engineRef.current?.setCarAndCustomization(car, custom);
    if (saveRef.current.unlockedCarIds.includes(carId)) {
      commitSave((prev) => ({ ...prev, selectedCarId: carId }));
    }
  };

  const handleSelectCar = (carId: string) => {
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car || !saveRef.current.unlockedCarIds.includes(carId)) return;
    engineRef.current?.sound.playUiClick(620);
    setPreviewCarId(carId);
    const custom = saveRef.current.customizations[car.id] || createDefaultCustomization(car);
    commitSave((prev) => ({ ...prev, selectedCarId: carId }));
    engineRef.current?.setCarAndCustomization(car, custom);
  };

  const handleBuyCar = (car: CarSpec) => {
    if (save.credits < car.price || save.unlockedCarIds.includes(car.id)) return;
    engineRef.current?.sound.playUiClick(740);
    setPreviewCarId(car.id);
    const custom = save.customizations[car.id] || createDefaultCustomization(car);
    commitSave((prev) => {
      const nextUnlocked = [...prev.unlockedCarIds, car.id];
      return {
        ...prev,
        credits: prev.credits - car.price,
        unlockedCarIds: nextUnlocked,
        garageSlots: normalizeGarageSlots(nextUnlocked, [...prev.garageSlots, car.id]),
        selectedCarId: car.id,
      };
    });
    engineRef.current?.setCarAndCustomization(car, custom);
  };

  const handleSelectGarageCar = (carId: string) => {
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car || !saveRef.current.unlockedCarIds.includes(carId)) return;
    const custom = saveRef.current.customizations[car.id] || createDefaultCustomization(car);
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(620);
    setPreviewCarId(carId);
    commitSave((prev) => ({
      ...prev,
      selectedCarId: carId,
      garageSlots: normalizeGarageSlots(prev.unlockedCarIds, prev.garageSlots),
    }));
    engineRef.current?.selectOrEnterGarageCar(carId, custom, false);
  };

  const handleEnterGarageCar = (carId: string) => {
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car || !saveRef.current.unlockedCarIds.includes(carId)) return;
    const custom = saveRef.current.customizations[car.id] || createDefaultCustomization(car);
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    engineRef.current?.sound.unlock();
    setPreviewCarId(carId);
    commitSave((prev) => ({
      ...prev,
      selectedCarId: carId,
      garageSlots: normalizeGarageSlots(prev.unlockedCarIds, prev.garageSlots),
    }));
    overlayRef.current = 'driving';
    setOverlay('driving');
    engineRef.current?.selectOrEnterGarageCar(carId, custom, true);
  };

  const handleToggleFavoriteCar = (carId: string) => {
    engineRef.current?.sound.playUiClick(580);
    commitSave((prev) => {
      const exists = prev.favoriteCarIds.includes(carId);
      const nextFavs = exists
        ? prev.favoriteCarIds.filter((id) => id !== carId)
        : [...prev.favoriteCarIds, carId];
      return { ...prev, favoriteCarIds: nextFavs };
    });
  };

  const handleReturnVehicleToGarage = () => {
    engineRef.current?.sound.unlock();
    engineRef.current?.returnVehicleToPersonalGarage();
    if (overlayRef.current === 'pause_menu') {
      handleResumeToGame();
    }
  };

  const handleReturnHome = () => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    engineRef.current?.sound.unlock();
    engineRef.current?.enterEstateHome();
    applyOverlayTarget({ overlay: 'driving' });
  };

  const handleOpenCustomizeFromPersonalGarage = (carId: string) => {
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car) return;
    const custom = saveRef.current.customizations[car.id] || createDefaultCustomization(car);
    setPreviewCarId(carId);
    previewCarIdRef.current = carId;
    commitSave((prev) => ({ ...prev, selectedCarId: carId }));
    engineRef.current?.setCarAndCustomization(car, custom);
    pushNavigate('garage');
  };

  const handleUpdateCustomization = (carId: string, nextCustom: CarCustomization, cost: number) => {
    if (save.credits < cost) return;
    engineRef.current?.sound.playUiClick(660);
    const car = CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];
    commitSave((prev) => ({
      ...prev,
      credits: prev.credits - cost,
      customizations: { ...prev.customizations, [carId]: nextCustom },
    }));
    engineRef.current?.setCarAndCustomization(car, nextCustom);
    unlockAchievement('custom_tuner');
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    if (nextSettings.masterVolume > 0) {
      lastMasterVolRef.current = nextSettings.masterVolume;
      if (muted) setMuted(false);
    } else if (!muted) {
      setMuted(true);
    }
    commitSave((prev) => ({ ...prev, settings: nextSettings }));
    engineRef.current?.applySettings(nextSettings);
  };

  const handleStartEvent = (eventId: string) => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    setActiveNavTarget(null);
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(680);
    engineRef.current?.startEvent(eventId);
    overlayRef.current = 'driving';
    setOverlay('driving');
  };

  const handleStartStoryMission = (missionId: string) => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    setActiveNavTarget(null);
    restoreOwnedCarIfNeeded();
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(700);
    engineRef.current?.startStoryMission(missionId);
    overlayRef.current = 'driving';
    setOverlay('driving');
  };

  const handleFastTravel = (x: number, z: number) => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    setActiveNavTarget(null);
    engineRef.current?.sound.unlock();
    engineRef.current?.teleportTo(x, z);
    engineRef.current?.setPaused(false);
    engineRef.current?.setSceneMode('driving');
    overlayRef.current = 'driving';
    setOverlay('driving');
  };

  const handleSetNavigation = (x: number, z: number, label: string) => {
    navHistoryRef.current = [];
    sessionActiveRef.current = true;
    restoreOwnedCarIfNeeded();
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick(600);
    engineRef.current?.clearActiveEvent();
    engineRef.current?.setNavigationTarget(x, z, label);
    engineRef.current?.setPaused(false);
    engineRef.current?.setSceneMode('driving');
    setActiveNavTarget({ x, z, label });
    overlayRef.current = 'driving';
    setOverlay('driving');
  };

  const handleClearNavigation = () => {
    engineRef.current?.clearNavigationTarget();
    setActiveNavTarget(null);
  };

  const handleToggleMute = () => {
    const currentlyMuted = muted || save.settings.masterVolume === 0;
    const nextMuted = !currentlyMuted;
    if (nextMuted && save.settings.masterVolume > 0) {
      lastMasterVolRef.current = save.settings.masterVolume;
    }
    setMuted(nextMuted);
    const updated: GameSettings = {
      ...save.settings,
      masterVolume: nextMuted ? 0 : Math.max(0.25, lastMasterVolRef.current),
    };
    commitSave((prev) => ({ ...prev, settings: updated }));
    engineRef.current?.applySettings(updated);
  };

  const handleCycleWeather = () => {
    const idx = WEATHER_CYCLE.indexOf(save.settings.weather);
    const nextW = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
    handleUpdateSettings({ ...save.settings, weather: nextW });
    engineRef.current?.showNotification(`Weather: ${nextW.replace('_', ' ')}`);
  };

  const handleCycleTime = () => {
    const idx = TIME_CYCLE.indexOf(save.settings.timeOfDay);
    const nextT = TIME_CYCLE[(idx + 1) % TIME_CYCLE.length];
    handleUpdateSettings({ ...save.settings, timeOfDay: nextT, dynamicTime: false });
    engineRef.current?.showNotification(`Time: ${nextT}`);
  };

  const handlePurchaseOrEquipShopItem = (shopId: string, item: ShopItem) => {
    const isOwnedNonRepeatable =
      !item.repeatable && saveRef.current.ownedShopItemIds.includes(item.id);

    if (isOwnedNonRepeatable) {
      engineRef.current?.sound.unlock();
      engineRef.current?.applyShopPurchaseEffect(shopId, item);
      commitSave((prev) => ({
        ...prev,
        equippedOutfitId: item.effectType === 'outfit' ? item.id : prev.equippedOutfitId,
        characterAppearance:
          item.effectType === 'outfit'
            ? { ...prev.characterAppearance, topId: item.id }
            : prev.characterAppearance,
      }));
      return;
    }

    if (saveRef.current.credits < item.price) {
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playActionError();
      engineRef.current?.showNotification(
        `Need ${item.price.toLocaleString()} CR for ${item.name}`
      );
      return;
    }

    engineRef.current?.sound.unlock();
    const updatedArmor = engineRef.current?.applyShopPurchaseEffect(shopId, item) ?? saveRef.current.playerArmor;
    commitSave((prev) => {
      const ownedNext =
        !item.repeatable && !prev.ownedShopItemIds.includes(item.id)
          ? [...prev.ownedShopItemIds, item.id]
          : prev.ownedShopItemIds;
      const ownedCharNext =
        item.effectType === 'outfit' && !prev.ownedCharacterItemIds.includes(item.id)
          ? [...prev.ownedCharacterItemIds, item.id]
          : prev.ownedCharacterItemIds;
      return {
        ...prev,
        credits: Math.max(0, prev.credits - item.price),
        ownedShopItemIds: ownedNext,
        ownedCharacterItemIds: ownedCharNext,
        equippedOutfitId: item.effectType === 'outfit' ? item.id : prev.equippedOutfitId,
        characterAppearance:
          item.effectType === 'outfit'
            ? { ...prev.characterAppearance, topId: item.id }
            : prev.characterAppearance,
        playerArmor: updatedArmor,
      };
    });
  };

  const handleApplyCharacterAppearance = (
    nextAppearance: CharacterAppearance,
    triggerShopId?: string
  ) => {
    engineRef.current?.sound.unlock();
    engineRef.current?.applyCharacterAppearance(nextAppearance, triggerShopId);
    commitSave((prev) => ({
      ...prev,
      equippedOutfitId: nextAppearance.topId,
      characterAppearance: nextAppearance,
    }));
  };

  const handleBuyCharacterItem = (
    item: AnyCharacterCatalogItem,
    nextAppearance: CharacterAppearance,
    shopId?: string
  ) => {
    if (saveRef.current.credits < item.price) {
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playActionError();
      engineRef.current?.showNotification(
        `Need ${item.price.toLocaleString()} CR for ${item.name}`
      );
      return;
    }

    engineRef.current?.sound.unlock();
    engineRef.current?.applyCharacterAppearance(nextAppearance, shopId || 'studio');
    engineRef.current?.showNotification(`Equipped ${item.name}`);

    commitSave((prev) => {
      const nextOwnedChar = prev.ownedCharacterItemIds.includes(item.id)
        ? prev.ownedCharacterItemIds
        : [...prev.ownedCharacterItemIds, item.id];
      const nextOwnedShop =
        item.slot === 'top' && !prev.ownedShopItemIds.includes(item.id)
          ? [...prev.ownedShopItemIds, item.id]
          : prev.ownedShopItemIds;
      return {
        ...prev,
        credits: Math.max(0, prev.credits - item.price),
        ownedCharacterItemIds: nextOwnedChar,
        ownedShopItemIds: nextOwnedShop,
        equippedOutfitId: nextAppearance.topId,
        characterAppearance: nextAppearance,
      };
    });
  };

  const handleBuyCharacterLookBundle = (
    items: AnyCharacterCatalogItem[],
    nextAppearance: CharacterAppearance,
    shopId?: string
  ) => {
    const totalPrice = items.reduce((sum, it) => sum + it.price, 0);
    if (saveRef.current.credits < totalPrice) {
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playActionError();
      engineRef.current?.showNotification(
        `Need ${totalPrice.toLocaleString()} CR for full look`
      );
      return;
    }

    engineRef.current?.sound.unlock();
    engineRef.current?.applyCharacterAppearance(nextAppearance, shopId || 'studio');
    engineRef.current?.showNotification(`Equipped ${items.length} New Items`);

    commitSave((prev) => {
      const ownedCharSet = new Set(prev.ownedCharacterItemIds);
      const ownedShopSet = new Set(prev.ownedShopItemIds);
      for (const it of items) {
        ownedCharSet.add(it.id);
        if (it.slot === 'top') {
          ownedShopSet.add(it.id);
        }
      }
      return {
        ...prev,
        credits: Math.max(0, prev.credits - totalPrice),
        ownedCharacterItemIds: Array.from(ownedCharSet),
        ownedShopItemIds: Array.from(ownedShopSet),
        equippedOutfitId: nextAppearance.topId,
        characterAppearance: nextAppearance,
      };
    });
  };

  const handlePurchaseWeapon = (shopId: string, weaponId: WeaponId) => {
    const spec = WEAPON_SPECS[weaponId];
    const price = spec.price ?? 2500;
    if (saveRef.current.credits < price) {
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playActionError();
      engineRef.current?.showNotification(
        `Need ${price.toLocaleString()} CR for ${spec.name}`
      );
      return;
    }
    engineRef.current?.sound.unlock();
    commitSave((prev) => ({
      ...prev,
      credits: Math.max(0, prev.credits - price),
    }));
    engineRef.current?.purchaseWeapon(shopId, weaponId);
  };

  const handlePurchaseWeaponAmmo = (shopId: string, weaponId: WeaponId, amount: number) => {
    const spec = WEAPON_SPECS[weaponId];
    const price = spec.ammoPackPrice ?? 400;
    if (saveRef.current.credits < price) {
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playActionError();
      engineRef.current?.showNotification(
        `Need ${price.toLocaleString()} CR for ${spec.shortName} Ammo`
      );
      return;
    }
    engineRef.current?.sound.unlock();
    commitSave((prev) => ({
      ...prev,
      credits: Math.max(0, prev.credits - price),
    }));
    engineRef.current?.purchaseWeaponAmmo(shopId, weaponId, amount);
  };

  const selectedCar = CAR_CATALOG.find((c) => c.id === save.selectedCarId) || CAR_CATALOG[0];
  const activeShop = activeShopId ? SHOP_DEFINITIONS.find((s) => s.id === activeShopId) || null : null;
  const showTouchControls = isTouchDevice || save.settings.showTouchControlsOnDesktop;

  const shouldSuppressMainRender =
    overlay === 'personal_garage' ||
    overlay === 'character_studio' ||
    overlay === 'pause_hub' ||
    overlay === 'map' ||
    overlay === 'race_result' ||
    overlay === 'story_result' ||
    (overlay === 'shop' && (activeShop?.kind === 'apparel' || activeShop?.kind === 'barber'));

  useEffect(() => {
    engineRef.current?.setRenderSuppressed(shouldSuppressMainRender);
  }, [shouldSuppressMainRender]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#07080c]">
      {/* Isolated WebGL Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {!engineReady && !webglError && (
        <div
          data-testid="splash-screen"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07080c] px-6 text-center"
        >
          <div className="relative mb-5">
            <div className="absolute -inset-3 rounded-full bg-amber-500/20 blur-2xl animate-pulse" />
            <img
              src="/assets/aistudio/phpto_3a1722b7.jpeg"
              alt="STREET LEGACY"
              className="relative h-32 w-32 sm:h-40 sm:w-40 rounded-full object-cover border-2 border-amber-400/75 shadow-[0_0_50px_rgba(245,158,11,0.35)]"
            />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-[0.22em] text-amber-300">
            STREET LEGACY
          </h1>
          <p className="mt-1.5 text-[11px] uppercase tracking-[0.28em] text-amber-200/70">
            SOLIS METRO · LOADING ENGINE
          </p>
          <div className="mt-6 h-1.5 w-52 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-400" />
          </div>
        </div>
      )}

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080c] p-6 text-center">
          <div className="max-w-md rounded-2xl border border-amber-500/25 bg-[#0e1118] p-6">
            <h2 className="font-display text-xl font-bold text-amber-300">3D Renderer Unavailable</h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL context was interrupted or unavailable on this browser. Reload or restore graphics
              hardware acceleration to resume driving.
            </p>
          </div>
        </div>
      )}

      {overlay === 'title' && engineReady && !webglError && (
        <TitleScreen
          selectedCar={selectedCar}
          credits={save.credits}
          level={save.level}
          hasSavedGame={hasSavedGame}
          savedLocation={save.savedLocation}
          onContinueGame={handleContinueGame}
          onPlayFreeRoam={handleStartFreeRoam}
          onNewGame={handleNewGame}
          onOpenHub={handleOpenHub}
        />
      )}

      {overlay === 'driving' && engineRef.current && (
        <DrivingHud
          telemetry={telemetry}
          input={engineRef.current.input}
          credits={save.credits}
          creditDelta={creditDelta}
          showTouchControls={showTouchControls}
          mobileControlMode={save.settings.mobileControlsMode}
          muted={muted || save.settings.masterVolume === 0}
          weather={save.settings.weather}
          timeOfDay={save.settings.timeOfDay}
          onToggleMute={handleToggleMute}
          onCycleCamera={() => {
            const m = engineRef.current?.cycleCamera();
            if (m && telemetry.controlMode === 'driving') {
              engineRef.current?.showNotification(`Camera: ${m}`);
            }
          }}
          onCycleWeather={handleCycleWeather}
          onCycleTime={handleCycleTime}
          onOpenPause={() => pushNavigate('pause_menu')}
          onOpenMap={() => pushNavigate('map')}
          onResetCar={() => engineRef.current?.input.triggerAction('reset')}
          onToggleEnterExit={() => engineRef.current?.toggleVehicleExitEnter()}
          onHonk={() => engineRef.current?.input.triggerAction('horn')}
          onInteractShop={() => engineRef.current?.interactWithShop()}
          onStepShop={(shopId, entering) => engineRef.current?.enterOrExitShop(shopId, entering)}
          onExitShop={(shopId) => handleExitShopToCity(shopId)}
          onInteractEstate={() => engineRef.current?.interactNearest()}
          onOpenPersonalGarage={() => pushNavigate('personal_garage')}
          onReturnVehicleToGarage={handleReturnVehicleToGarage}
          onTalkNpc={() => engineRef.current?.talkToNearbyNpc()}
          onOpenWeapons={() => pushNavigate('weapons')}
          onReloadWeapon={() => engineRef.current?.startReload()}
          onToggleAim={() => engineRef.current?.toggleAimMode()}
          onStartNearbyStoryMission={handleStartStoryMission}
          onAbandonStoryMission={() => engineRef.current?.abandonStoryMission()}
          onClearNavigation={handleClearNavigation}
          showPerfMonitor={showPerfMonitor}
          onTogglePerfMonitor={
            showPerfMonitor
              ? () => {
                  setShowPerfMonitor((prev) => {
                    const next = !prev;
                    engineRef.current?.setPerfMonitorEnabled(next);
                    return next;
                  });
                }
              : undefined
          }
        />
      )}

      {overlay === 'pause_menu' && (
        <PauseMenuModal
          credits={save.credits}
          level={save.level}
          activeEventTitle={telemetry.activeEventTitle}
          activeStoryMissionTitle={telemetry.activeStoryMission?.title || null}
          insideShop={telemetry.insideShop}
          insideEstateRoom={telemetry.insideEstateRoom}
          vehicleOutsideGarage={telemetry.vehicleOutsideGarage}
          onBack={navigateBack}
          onResume={handleResumeToGame}
          onRestart={handleRestartGame}
          onMainMenu={handleReturnToMainMenu}
          onExitShop={(shopId) => handleExitShopToCity(shopId)}
          onLeaveRace={() => {
            engineRef.current?.clearActiveEvent();
            handleResumeToGame();
          }}
          onAbandonMission={() => {
            engineRef.current?.abandonStoryMission();
            handleResumeToGame();
          }}
          onOpenHubTab={(tab) => pushNavigate('pause_hub', { hubTab: tab })}
          onOpenGarage={(tab) => pushNavigate(tab)}
          onOpenPersonalGarage={() => pushNavigate('personal_garage')}
          onReturnVehicleToGarage={handleReturnVehicleToGarage}
          onReturnHome={handleReturnHome}
          onOpenCharacterStudio={() => pushNavigate('character_studio')}
          onOpenMap={() => pushNavigate('map')}
        />
      )}

      {(overlay === 'garage' || overlay === 'cars') && (
        <GaragePanel
          initialTab={overlay}
          save={save}
          previewCarId={previewCarId}
          onPreviewCar={handlePreviewCar}
          onSelectCar={handleSelectCar}
          onBuyCar={handleBuyCar}
          onUpdateCustomization={handleUpdateCustomization}
          onRotateCamera={(dx, dy) => engineRef.current?.rotateGarageView(dx, dy)}
          onZoomCamera={(delta) => engineRef.current?.zoomGarageView(delta)}
          onSetCameraPreset={(angle, pitch, auto, distance) =>
            engineRef.current?.setGarageCameraPreset(angle, pitch, auto, distance)
          }
          onToggleTurntable={(spin) => engineRef.current?.setGarageTurntableSpin(spin)}
          onToggleHeadlights={(on) => engineRef.current?.setGarageHeadlights(on)}
          onRevEngine={() => engineRef.current?.previewGarageRev()}
          onDrive={handleStartFreeRoam}
          onClose={navigateBack}
        />
      )}

      {overlay === 'map' && (
        <WorldMapModal
          playerX={telemetry.playerX}
          playerZ={telemetry.playerZ}
          discoveredLandmarks={save.discoveredLandmarks}
          completedEvents={save.completedEventIds}
          completedStoryMissions={save.completedStoryMissionIds}
          policePositions={telemetry.policePositions}
          policeRoadblockPositions={telemetry.policeRoadblockPositions}
          wantedLevel={telemetry.wantedLevel}
          activeNavTarget={activeNavTarget}
          onFastTravel={handleFastTravel}
          onSetNavigation={handleSetNavigation}
          onClearNavigation={handleClearNavigation}
          onStartEvent={handleStartEvent}
          onStartStoryMission={handleStartStoryMission}
          onBack={navigateBack}
          onClose={sessionActiveRef.current ? handleResumeToGame : handleReturnToMainMenu}
        />
      )}

      {overlay === 'pause_hub' && (
        <MainMenuModal
          initialTab={hubTab}
          activeTab={hubTab}
          isDrivingActive={sessionActiveRef.current}
          hasActiveRace={Boolean(telemetry.activeEventId)}
          activeStoryMissionId={telemetry.activeStoryMission?.id || null}
          save={save}
          capabilities={engineRef.current?.getDeviceCapabilities() || null}
          effectiveQuality={engineRef.current?.getEffectiveQualityTier()}
          activeResolution={engineRef.current?.getActiveRenderResolution()}
          onTabChange={(nextTab) => {
            if (nextTab !== hubTabRef.current) {
              pushNavigate('pause_hub', { hubTab: nextTab });
            }
          }}
          onBack={navigateBack}
          onMainMenu={handleReturnToMainMenu}
          onContinue={handleResumeToGame}
          onFreeRoam={handleStartFreeRoam}
          onQuitRace={() => {
            engineRef.current?.clearActiveEvent();
            handleResumeToGame();
          }}
          onOpenGarage={(t) => pushNavigate(t)}
          onOpenCharacterStudio={() => pushNavigate('character_studio')}
          onOpenMap={() => pushNavigate('map')}
          onStartEvent={handleStartEvent}
          onStartStoryMission={handleStartStoryMission}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={async () => {
            const fresh = await resetSaveData();
            seenMissionsRef.current = new Set(fresh.completedMissionIds);
            setActiveNavTarget(null);
            setSave(fresh);
            saveRef.current = fresh;
            setPreviewCarId(fresh.selectedCarId);
            const c = CAR_CATALOG[0];
            engineRef.current?.setCarAndCustomization(c, fresh.customizations[c.id]);
            engineRef.current?.applySavedPlayerGear(
              fresh.equippedOutfitId,
              fresh.playerArmor,
              fresh.characterAppearance
            );
            engineRef.current?.applySavedCompletedMissions(fresh.completedStoryMissionIds);
            engineRef.current?.applySavedWeapons(
              fresh.unlockedWeaponIds,
              fresh.equippedWeaponId,
              fresh.weaponAmmo,
              fresh.combatEliminations
            );
            engineRef.current?.syncPersonalGarage(
              normalizeGarageSlots(fresh.unlockedCarIds, fresh.garageSlots),
              fresh.selectedCarId,
              fresh.favoriteCarIds,
              fresh.customizations
            );
            engineRef.current?.applySettings(fresh.settings);
          }}
          onClose={sessionActiveRef.current ? handleResumeToGame : handleReturnToMainMenu}
        />
      )}

      {overlay === 'personal_garage' && (
        <PersonalGarageModal
          isOpen
          unlockedCarIds={save.unlockedCarIds}
          garageSlots={normalizeGarageSlots(save.unlockedCarIds, save.garageSlots)}
          favoriteCarIds={save.favoriteCarIds}
          selectedCarId={save.selectedCarId}
          customizations={save.customizations}
          vehicleOutsideGarage={telemetry.vehicleOutsideGarage}
          onSelectCar={handleSelectGarageCar}
          onEnterCar={handleEnterGarageCar}
          onToggleFavorite={handleToggleFavoriteCar}
          onReturnVehicleToGarage={handleReturnVehicleToGarage}
          onOpenCustomize={handleOpenCustomizeFromPersonalGarage}
          onBack={navigateBack}
          onExitToGame={handleResumeToGame}
        />
      )}

      {overlay === 'character_studio' && (
        <CharacterCustomizeModal
          mode="wardrobe"
          credits={save.credits}
          savedAppearance={save.characterAppearance}
          ownedItemIds={save.ownedCharacterItemIds}
          onApplyAppearance={handleApplyCharacterAppearance}
          onBuyAndEquipItem={handleBuyCharacterItem}
          onBuyLookBundle={handleBuyCharacterLookBundle}
          onBack={navigateBack}
          onClose={sessionActiveRef.current ? handleResumeToGame : handleReturnToMainMenu}
        />
      )}

      {overlay === 'weapons' && (
        <WeaponWheelModal
          weaponState={telemetry.weaponState}
          onSelectWeapon={(wId) => engineRef.current?.equipWeapon(wId)}
          onBack={navigateBack}
          onClose={handleResumeToGame}
        />
      )}

      {overlay === 'shop' && activeShop && (
        activeShop.kind === 'apparel' || activeShop.kind === 'barber' ? (
          <CharacterCustomizeModal
            mode={activeShop.kind}
            shop={activeShop}
            credits={save.credits}
            savedAppearance={save.characterAppearance}
            ownedItemIds={save.ownedCharacterItemIds}
            onApplyAppearance={handleApplyCharacterAppearance}
            onBuyAndEquipItem={handleBuyCharacterItem}
            onBuyLookBundle={handleBuyCharacterLookBundle}
            onBack={navigateBack}
            onExitShop={() => handleExitShopToCity(activeShop.id)}
            onClose={handleResumeToGame}
          />
        ) : (
          <ShopMenuModal
            shop={activeShop}
            credits={save.credits}
            playerHealth={telemetry.playerHealth}
            playerArmor={telemetry.playerArmor}
            playerStamina={telemetry.playerStamina}
            ownedItemIds={save.ownedShopItemIds}
            equippedOutfitId={save.equippedOutfitId}
            weaponState={telemetry.weaponState}
            onPurchaseOrEquip={(item) => handlePurchaseOrEquipShopItem(activeShop.id, item)}
            onBuyWeapon={(wId) => handlePurchaseWeapon(activeShop.id, wId)}
            onEquipWeapon={(wId) => engineRef.current?.equipWeapon(wId)}
            onBuyWeaponAmmo={(wId, amt) => handlePurchaseWeaponAmmo(activeShop.id, wId, amt)}
            onBack={navigateBack}
            onExitShop={() => handleExitShopToCity(activeShop.id)}
            onClose={handleResumeToGame}
          />
        )
      )}

      {overlay === 'npc_dialogue' && activeNpcDialogue && (
        <NpcDialogueModal
          dialogue={activeNpcDialogue}
          onAcceptMission={(missionId) => {
            setActiveNpcDialogue(null);
            engineRef.current?.endNpcDialogue();
            handleStartStoryMission(missionId);
          }}
          onBack={navigateBack}
          onClose={() => {
            setActiveNpcDialogue(null);
            engineRef.current?.endNpcDialogue();
            handleResumeToGame();
          }}
        />
      )}

      {overlay === 'race_result' && raceResult && (
        <RaceResultModal
          result={raceResult}
          onBack={() => {
            setRaceResult(null);
            handleResumeToGame();
          }}
          onRetry={() => handleStartEvent(raceResult.eventId)}
          onFreeRoam={() => {
            setRaceResult(null);
            handleStartFreeRoam();
          }}
        />
      )}

      {overlay === 'story_result' && storyResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0a0e17] p-6 shadow-2xl text-center">
            <div className="mb-3 flex items-center justify-start">
              <button
                type="button"
                data-testid="story-result-back-btn"
                onClick={() => {
                  setStoryResult(null);
                  handleResumeToGame();
                }}
                aria-label="Back to Game"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                <span>Back</span>
              </button>
            </div>
            <div
              className={`text-xs font-semibold uppercase tracking-widest ${
                storyResult.won ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {storyResult.won ? 'CONTRACT COMPLETED' : 'CONTRACT FAILED'}
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-1">
              {storyResult.mission.title}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Contact: {storyResult.mission.giver} · {storyResult.elapsedSec.toFixed(1)}s
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#101522] p-4">
              <div>
                <div className="text-[11px] text-slate-400">Credits Earned</div>
                <div className="font-mono-num text-lg font-bold text-emerald-400">
                  +{storyResult.won ? storyResult.mission.rewardCredits.toLocaleString() : 0} CR
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">XP Earned</div>
                <div className="font-mono-num text-lg font-bold text-sky-400">
                  +{storyResult.won ? storyResult.mission.rewardXp : 0} XP
                </div>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  const mId = storyResult.mission.id;
                  setStoryResult(null);
                  handleStartStoryMission(mId);
                }}
                className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition cursor-pointer"
              >
                Replay Contract
              </button>
              <button
                type="button"
                onClick={() => {
                  setStoryResult(null);
                  handleResumeToGame();
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-amber-500 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 transition cursor-pointer"
              >
                CONTINUE ROAM
              </button>
            </div>
          </div>
        </div>
      )}

      {showPerfMonitor && perfSnapshot && (
        <PerfMonitorOverlay
          perf={perfSnapshot}
          onClose={() => {
            setShowPerfMonitor(false);
            engineRef.current?.setPerfMonitorEnabled(false);
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
