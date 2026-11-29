import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from '../audio/SoundEngine';
import { CAR_CATALOG, createDefaultCustomization } from '../data/cars';
import {
  DEFAULT_CHARACTER_APPEARANCE,
  getEyewearItemById,
  getPantsItemById,
  getSkinToneById,
  getTopItemById,
} from '../data/characterItems';
import { RACE_EVENTS } from '../data/events';
import { STORY_MISSIONS } from '../data/missions';
import { getOutfitColorById } from '../data/shops';
import {
  createInitialWeaponAmmo,
  TACTICAL_RANGE_CENTER,
  WEAPON_ORDER,
  WEAPON_SPECS,
} from '../data/weapons';
import { getGroundHeight, HOME_ESTATE_CONFIG, WORLD_LANDMARKS } from '../data/worldMap';
import { InputManager } from '../input/InputManager';
import { AIOpponent } from '../physics/AIOpponent';
import { StaticCollider, VehiclePhysics } from '../physics/VehiclePhysics';
import {
  ActiveNpcDialogue,
  CameraMode,
  CarCustomization,
  CarSpec,
  CharacterAppearance,
  CombatTargetTelemetry,
  DeviceGraphicsCapabilities,
  EstateInteractionState,
  EstateRoomName,
  EstateZone,
  GameMode,
  GameSettings,
  GraphicsQuality,
  HudTelemetry,
  NearbyVehiclePrompt,
  NpcInteractionState,
  OnFootCameraMode,
  PerfDiagnosticsSnapshot,
  PlayerControlMode,
  RaceEvent,
  ResolutionPreset,
  SavedPlayerLocation,
  ShopInteractionState,
  ShopItem,
  ShopKind,
  StoryMission,
  TimeOfDay,
  WeaponAmmoState,
  WeaponHudState,
  WeaponId,
  WeatherType,
} from '../types';
import { buildCarMesh, CarMeshRig } from './CarBuilder';
import { CameraRig } from './CameraRig';
import { CharacterController } from './CharacterController';
import { CombatManager } from './CombatManager';
import { EnvironmentSystem, getSkyProbePalette } from './EnvironmentSystem';
import { HomeEstateManager } from './HomeEstateManager';
import { ParticleSystem, TireSkidSystem } from './ParticleSystem';
import { PedestrianManager } from './PedestrianManager';
import { PoliceManager } from './PoliceManager';
import { createProceduralTextures, ProceduralTexturePack } from './ProceduralTextures';
import { ShopManager } from './ShopManager';
import { buildShowroom, ShowroomAssets } from './ShowroomBuilder';
import { TrafficManager } from './TrafficManager';
import { BuiltWeaponModel, buildFirstPersonArms, buildWeaponMesh, FirstPersonArmsRig } from './WeaponModels';
import { buildOpenWorld, WorldAssets } from './WorldBuilder';

export type EngineSceneMode = 'title' | 'garage' | 'driving';

export interface RaceStanding {
  name: string;
  carName: string;
  isPlayer: boolean;
  finished: boolean;
  finishTimeSec: number;
  progress: number;
}

export interface RaceResultSummary {
  eventId: string;
  eventTitle: string;
  mode: GameMode;
  position: number;
  totalRacers: number;
  elapsedTimeSec: number;
  driftScore: number;
  won: boolean;
  rewardCredits: number;
  rewardXp: number;
  standings: RaceStanding[];
}

export interface EngineCallbacks {
  onHudUpdate: (telemetry: HudTelemetry) => void;
  onPauseRequested: () => void;
  onRaceFinished: (result: RaceResultSummary) => void;
  onStoryMissionFinished: (mission: StoryMission, won: boolean, elapsedSec: number) => void;
  onPoliceEvaded: (starsCleared: number, bonusCredits: number) => void;
  onPlayerBusted: (bailCredits: number) => void;
  onLandmarkDiscovered: (landmarkId: string, name: string, bonusCredits: number) => void;
  onSpeedTrapTriggered: (speedKmh: number, bonusCredits: number) => void;
  onDistanceTick: (kmDelta: number, topSpeedKmh: number, singleDriftPeak: number) => void;
  onTimeOfDayAutoChanged: (time: TimeOfDay) => void;
  onShopRequested: (shopId: string) => void;
  onNpcDialogueRequested: (dialogue: ActiveNpcDialogue) => void;
  onWeaponWheelRequested: () => void;
  onWeaponsChanged: (
    unlocked: WeaponId[],
    equipped: WeaponId | null,
    ammo: Record<WeaponId, WeaponAmmoState>,
    eliminations: number
  ) => void;
  onCombatTargetEliminated: (rewardCredits: number, rewardXp: number, targetName: string) => void;
  onOpenPersonalGarage?: () => void;
  onOpenCharacterStudio?: () => void;
  onSelectGarageCar?: (carId: string) => void;
  onSaveLocationUpdate?: (loc: SavedPlayerLocation) => void;
  onPerfUpdate?: (snapshot: PerfDiagnosticsSnapshot) => void;
}

const CAMERA_MODES: CameraMode[] = ['chase', 'close', 'hood', 'cockpit'];

class CleanGTAOPass extends GTAOPass {
  private cachedSkipList: THREE.Object3D[] | null = null;
  private aoHidden: THREE.Object3D[] = [];

  public invalidateCache() {
    this.cachedSkipList = null;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean
  ) {
    if (!this.cachedSkipList) {
      const list: THREE.Object3D[] = [];
      this.scene.traverse((obj) => {
        const mat = (obj as THREE.Mesh).material;
        const isTransparentNonDepth =
          Boolean(mat) && !Array.isArray(mat) && (mat as THREE.Material).transparent && !(mat as THREE.Material).depthWrite;
        if (obj.userData.skipAO || isTransparentNonDepth) {
          list.push(obj);
        }
      });
      this.cachedSkipList = list;
    }

    this.aoHidden.length = 0;
    for (let i = 0; i < this.cachedSkipList.length; i++) {
      const obj = this.cachedSkipList[i];
      if (obj.visible && obj.parent) {
        obj.visible = false;
        this.aoHidden.push(obj);
      }
    }
    try {
      super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    } finally {
      for (let i = 0; i < this.aoHidden.length; i++) {
        this.aoHidden[i].visible = true;
      }
      this.aoHidden.length = 0;
    }
  }
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private gtaoPass: CleanGTAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private composerSamples = 0;
  private bloomEnabled = false;
  private aoEnabled = false;
  private smaaEnabled = false;
  private aaEnabled = true;
  private reflectionScale = 1.0;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private deviceCapabilities: DeviceGraphicsCapabilities;
  private studioEnvTexture: THREE.Texture;
  private outdoorEnvTextures: Record<'sunrise' | 'day' | 'sunset' | 'night', THREE.Texture>;
  private activeRenderWidth = 1280;
  private activeRenderHeight = 720;

  private textures: ProceduralTexturePack;
  private world: WorldAssets;
  private shops: ShopManager;
  private homeEstate: HomeEstateManager;
  private showroom: ShowroomAssets;
  private env: EnvironmentSystem;
  private particles: ParticleSystem;
  private skidmarks: TireSkidSystem;
  private traffic: TrafficManager;
  private pedestrians: PedestrianManager;
  private police: PoliceManager;
  private character: CharacterController;
  private combat: CombatManager;
  private cameraRig: CameraRig;
  public input: InputManager;
  public sound: SoundEngine;

  private fpViewmodelAnchor = new THREE.Group();
  private fpArms!: FirstPersonArmsRig;
  private fpWeaponModels: Partial<Record<WeaponId, BuiltWeaponModel>> = {};
  private tpWeaponModels: Partial<Record<WeaponId, BuiltWeaponModel>> = {};
  private unlockedWeapons = new Set<WeaponId>();
  private equippedWeaponId: WeaponId | null = null;
  private weaponAmmo: Record<WeaponId, WeaponAmmoState> = createInitialWeaponAmmo();
  private combatEliminations = 0;
  private mouseFireHeld = false;
  private mouseAimHeld = false;
  private keyAimToggled = false;
  private justClickedFire = false;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private isReloading = false;
  private reloadAudioMask = 0;
  private weaponSwapTimer = 0;
  private weaponSwapDuration = 0.24;
  private actionCycleTimer = 0;
  private actionCycleDuration = 0;
  private actionCycleCasingEjected = false;
  private muzzleFlashTimer = 0;
  private weaponRecoilKick = 0;
  private slideKickAmount = 0;
  private spreadBloom = 0;
  private lookSwayX = 0;
  private lookSwayY = 0;
  private hitmarkerTimer = 0;
  private hitmarkerType: WeaponHudState['hitmarkerType'] = 'none';
  private activeTargetTelemetry: CombatTargetTelemetry | null = null;
  private activeTargetTimer = 0;
  private nearbyPickupLabel: string | null = null;
  private _muzzleWorldPos = new THREE.Vector3();
  private _ejectWorldPos = new THREE.Vector3();
  private _camRight = new THREE.Vector3();
  private _camUp = new THREE.Vector3();
  private _aimDir = new THREE.Vector3();

  private controlMode: PlayerControlMode = 'driving';
  private onFootCameraMode: OnFootCameraMode = 'third_person';
  private currentAppearance: CharacterAppearance = { ...DEFAULT_CHARACTER_APPEARANCE };
  private currentInsideShop: { id: string; name: string; accentColor: string; kind?: ShopKind } | null = null;
  private currentShopInteraction: ShopInteractionState | null = null;
  private currentInsideEstateZone: EstateZone | null = null;
  private currentInsideEstateRoom: EstateRoomName | null = null;
  private currentEstateInteraction: EstateInteractionState | null = null;
  private vehicleOutsideGarage = false;
  private garageSlots: string[] = [];
  private favoriteCarIds: string[] = [];
  private garageCustomizations: Record<string, CarCustomization> = {};
  private locationSaveTimer = 0;
  private currentNpcInteraction: NpcInteractionState | null = null;
  private completedStoryMissionIds: string[] = [];
  private activePoliceState = {
    wantedLevel: 0,
    evading: false,
    evadeProgress: 0,
    bustedProgress: 0,
    nearestDistanceM: 999,
    alertText: null as string | null,
    evadeReason: null as 'out_of_sight' | 'hidden_interior' | 'heat_cleared' | null,
    unitCount: 0,
    positions: [] as Array<{
      x: number;
      z: number;
      yaw: number;
      sirenPhase: number;
      spotted: boolean;
      unitType: 'patrol' | 'interceptor' | 'enforcer';
    }>,
    roadblockPositions: [] as Array<{ x: number; z: number; yaw: number }>,
    officerPositions: [] as Array<{ x: number; z: number; yaw: number; chasing: boolean }>,
  };
  private nearbyVehiclePrompt: NearbyVehiclePrompt | null = null;
  private activeStoryMission: StoryMission | null = null;
  private storyStageIndex = 0;
  private storyElapsedSec = 0;
  private missionBeaconMesh: THREE.Mesh;
  private missionBeaconMat: THREE.MeshBasicMaterial;
  private lastWantedLevelNotified = 0;
  private isPointerLooking = false;
  private activeTouchLookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;

  private playerCar: CarSpec;
  private playerCustom: CarCustomization;
  private playerRig: CarMeshRig;
  public playerPhysics: VehiclePhysics;

  private aiOpponents: AIOpponent[] = [];
  private aiRigs: CarMeshRig[] = [];

  private checkpointGroup: THREE.Group;
  private checkpointRingMesh: THREE.Mesh;
  private checkpointMat: THREE.MeshBasicMaterial;
  private checkpointPylonMat: THREE.MeshStandardMaterial;
  private finishBannerMesh: THREE.Mesh;
  private finishStripMesh: THREE.Mesh;
  private finishBannerTex: THREE.CanvasTexture;
  private nextCheckpointBeacon: THREE.Mesh;
  private nextCheckpointMat: THREE.MeshBasicMaterial;

  private navTarget: { x: number; z: number; label: string } | null = null;

  private sceneMode: EngineSceneMode = 'title';
  private paused = false;
  private cameraMode: CameraMode = 'chase';
  private settings: GameSettings;
  private callbacks: EngineCallbacks;

  private activeEvent: RaceEvent | null = null;
  private raceState: 'roaming' | 'countdown' | 'racing' | 'finished' = 'roaming';
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private raceElapsed = 0;
  private playerWaypointIdx = 0;
  private playerLap = 1;

  private currentDriftPoints = 0;
  private driftMultiplier = 1;
  private driftComboTimer = 0;
  private totalEventDriftPoints = 0;
  private notificationText: string | null = null;
  private notificationTimer = 0;
  private speedTrapCooldown = 0;
  private headlightsManualOverride: boolean | null = null;
  private indicatorClock = 0;
  private garageTurntableYaw = 0.35;
  private garageTurntableSpin = true;
  private garageHeadlightsOn = true;
  private prevSkidValid = false;
  private prevRearLX = 0;
  private prevRearLY = 0;
  private prevRearLZ = 0;
  private prevRearRX = 0;
  private prevRearRY = 0;
  private prevRearRZ = 0;
  private wrongWayTimer = 0;
  private prevThrottleInput = 0;
  private exhaustPopCooldown = 0;
  private playerHeadlightSpots: THREE.SpotLight[] = [];

  private frameId = 0;
  private disposed = false;
  private renderSuppressed = false;
  private isIndoorCulled = false;
  private outdoorRevealStage = 4; // 0 = culled indoors, 1..3 = progressive outdoor reveal, 4 = full outdoor
  private shadowUpdateCounter = 0;
  private presetShadowsEnabled = true;
  private presetBaseFar = 3600;
  private dynamicResolutionScale = 1.0;
  private lastSavedLocationSnap: SavedPlayerLocation | null = null;
  private lastTime = performance.now();
  private hudAccum = 0;
  private distAccumMeters = 0;
  private fpsSamples: number[] = [];
  private autoQualityTier: Exclude<GraphicsQuality, 'auto' | 'custom'> = 'high';
  private lastAutoSwitchTime = 0;

  // Developer Performance Monitor diagnostics state (toggle with F3)
  private perfMonitorEnabled = false;
  private perfWindowStartMs = performance.now();
  private perfFrameCount = 0;
  private perfMaxFrameMs = 0;
  private perfSimMsAccum = 0;
  private perfRenderMsAccum = 0;
  private perfCpuMsAccum = 0;
  private perfCachedObjectCount = 0;
  private perfLastSnapshot: PerfDiagnosticsSnapshot = {
    fps: 0,
    frameTimeMs: 0,
    maxFrameTimeMs: 0,
    cpuUpdateMs: 0,
    cpuSimMs: 0,
    cpuRenderMs: 0,
    renderedObjects: 0,
    drawCalls: 0,
    triangles: 0,
    activeNpcs: 0,
    activeVehicles: 0,
    memoryUsedMb: null,
    memoryLimitMb: null,
    geometries: 0,
    textures: 0,
    shaderPrograms: 0,
    zoneLabel: 'Title',
    qualityTier: 'high',
    renderWidth: 1280,
    renderHeight: 720,
    indoorCulled: false,
    usingComposer: false,
  };

  private _onResize: () => void;
  private _onPointerDownLook: (e: PointerEvent) => void;
  private _onPointerMoveLook: (e: PointerEvent) => void;
  private _onPointerUpLook: (e: PointerEvent) => void;
  private _onMouseDownCombat: (e: MouseEvent) => void;
  private _onMouseUpCombat: (e: MouseEvent) => void;
  private _onContextMenu: (e: MouseEvent) => void;
  private _onWheelWeapon: (e: WheelEvent) => void;

  constructor(
    container: HTMLElement,
    initialCar: CarSpec,
    initialCustom: CarCustomization,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.playerCar = initialCar;
    this.playerCustom = initialCustom;
    this.settings = {
      ...initialSettings,
      customGraphics: { ...initialSettings.customGraphics },
    };
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.14, 3600);
    this.scene.add(this.camera);

    // 1st-Person Weapon Viewmodel Anchor (parented to camera, pointing along -Z)
    this.fpViewmodelAnchor.position.set(0.22, -0.2, -0.48);
    this.fpViewmodelAnchor.rotation.y = Math.PI;
    this.fpViewmodelAnchor.visible = false;
    this.camera.add(this.fpViewmodelAnchor);

    this.deviceCapabilities = this.detectDeviceCapabilities();
    this.autoQualityTier = this.deviceCapabilities.recommendedQuality;

    // Pre-bake indoor studio PMREM (Garage) & 4 outdoor atmospheric sky PMREM maps (Sunrise/Day/Sunset/Night)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.studioEnvTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.outdoorEnvTextures = {
      sunrise: this.bakeSkyPmrem(pmrem, 'sunrise'),
      day: this.bakeSkyPmrem(pmrem, 'afternoon'),
      sunset: this.bakeSkyPmrem(pmrem, 'sunset'),
      night: this.bakeSkyPmrem(pmrem, 'night'),
    };
    pmrem.dispose();
    this.scene.environment = this.outdoorEnvTextures.day;
    this.scene.environmentIntensity = 1.0;

    // Post-processing composer is allocated lazily by applySettings() only when AO/Bloom/SMAA are enabled

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildOpenWorld(this.scene, this.textures, this.isSoftwareGl);
    this.shops = new ShopManager(this.scene, this.world.colliders);
    this.homeEstate = new HomeEstateManager(this.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.homeEstate.root);
    this.showroom = buildShowroom(this.scene, this.textures, this.isSoftwareGl);
    this.env = new EnvironmentSystem(this.scene, this.isSoftwareGl, !this.isSoftwareGl);
    this.particles = new ParticleSystem(this.scene, this.textures.particleSprite);
    this.skidmarks = new TireSkidSystem(this.scene);
    this.traffic = new TrafficManager(this.scene, this.textures);
    this.pedestrians = new PedestrianManager(this.scene);
    this.police = new PoliceManager(this.scene);
    this.character = new CharacterController(this.scene);
    this.combat = new CombatManager(this.scene);
    this.cameraRig = new CameraRig();
    this.input = new InputManager();
    this.sound = new SoundEngine();

    this.fpArms = buildFirstPersonArms();
    this.fpViewmodelAnchor.add(this.fpArms.root);

    for (const wId of WEAPON_ORDER) {
      const fp = buildWeaponMesh(wId);
      fp.group.visible = false;
      fp.group.traverse((obj) => {
        obj.userData.skipAO = true;
      });
      this.fpViewmodelAnchor.add(fp.group);
      this.fpWeaponModels[wId] = fp;

      const tp = buildWeaponMesh(wId);
      tp.group.visible = false;
      this.character.model.weaponHandAnchor.add(tp.group);
      this.tpWeaponModels[wId] = tp;
    }

    this.character.onStep = (sprint) => this.sound.playFootstep(sprint);
    this.character.onJump = () => this.sound.playJump();
    this.sound.setSoundProfile(this.playerCar.soundProfile);
    this.sound.setCarTuning(
      this.playerCustom.engineLevel,
      this.playerCustom.transmissionLevel,
      this.playerCustom.nitroInstalled
    );

    // Glowing Story Mission World Beacon
    this.missionBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.missionBeaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 24, 20, 1, true),
      this.missionBeaconMat
    );
    this.missionBeaconMesh.visible = false;
    this.missionBeaconMesh.userData.skipAO = true;
    this.scene.add(this.missionBeaconMesh);

    // Checkered Finish Line Canvas Texture
    const chkCanvas = document.createElement('canvas');
    chkCanvas.width = 256;
    chkCanvas.height = 64;
    const chkCtx = chkCanvas.getContext('2d')!;
    const sq = 16;
    for (let y = 0; y < 64; y += sq) {
      for (let x = 0; x < 256; x += sq) {
        chkCtx.fillStyle = ((x / sq + y / sq) & 1) === 0 ? '#f8fafc' : '#0f172a';
        chkCtx.fillRect(x, y, sq, sq);
      }
    }
    this.finishBannerTex = new THREE.CanvasTexture(chkCanvas);
    this.finishBannerTex.colorSpace = THREE.SRGBColorSpace;
    this.finishBannerTex.wrapS = THREE.RepeatWrapping;
    this.finishBannerTex.wrapT = THREE.RepeatWrapping;

    // 3D Checkpoint Gate Archway & Checkered Finish Gantry
    this.checkpointGroup = new THREE.Group();
    this.checkpointPylonMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.65,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
    });
    const pylonGeo = new THREE.BoxGeometry(0.65, 8.2, 0.65);
    const leftPylon = new THREE.Mesh(pylonGeo, this.checkpointPylonMat);
    leftPylon.position.set(-10.5, 4.1, 0);
    leftPylon.userData.skipAO = true;
    const rightPylon = new THREE.Mesh(pylonGeo, this.checkpointPylonMat);
    rightPylon.position.set(10.5, 4.1, 0);
    rightPylon.userData.skipAO = true;
    const trussGeo = new THREE.BoxGeometry(22.2, 0.75, 0.85);
    const truss = new THREE.Mesh(trussGeo, this.checkpointPylonMat);
    truss.position.set(0, 8.1, 0);
    truss.userData.skipAO = true;

    this.checkpointMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
    });
    const cpGeo = new THREE.TorusGeometry(6.8, 0.36, 10, 36);
    this.checkpointRingMesh = new THREE.Mesh(cpGeo, this.checkpointMat);
    this.checkpointRingMesh.position.set(0, 4.3, 0);
    this.checkpointRingMesh.userData.skipAO = true;

    const finishBannerMat = new THREE.MeshBasicMaterial({
      map: this.finishBannerTex,
      side: THREE.DoubleSide,
    });
    this.finishBannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 2.0), finishBannerMat);
    this.finishBannerMesh.position.set(0, 7.1, 0);
    this.finishBannerMesh.userData.skipAO = true;
    this.finishBannerMesh.visible = false;

    const finishStripMat = new THREE.MeshBasicMaterial({
      map: this.finishBannerTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.finishStripMesh = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 2.6), finishStripMat);
    this.finishStripMesh.rotation.x = -Math.PI / 2;
    this.finishStripMesh.position.set(0, 0.12, 0);
    this.finishStripMesh.userData.skipAO = true;
    this.finishStripMesh.visible = false;

    this.checkpointGroup.add(
      leftPylon,
      rightPylon,
      truss,
      this.checkpointRingMesh,
      this.finishBannerMesh,
      this.finishStripMesh
    );
    this.checkpointGroup.visible = false;
    this.scene.add(this.checkpointGroup);

    // Look-Ahead Next Checkpoint Guide Ring
    this.nextCheckpointMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.nextCheckpointBeacon = new THREE.Mesh(
      new THREE.TorusGeometry(5.5, 0.25, 8, 28),
      this.nextCheckpointMat
    );
    this.nextCheckpointBeacon.visible = false;
    this.nextCheckpointBeacon.userData.skipAO = true;
    this.scene.add(this.nextCheckpointBeacon);

    // Player Physics & Mesh
    this.playerPhysics = new VehiclePhysics(this.playerCar, this.playerCustom);
    this.playerPhysics.reset(0, -40, 0);
    this.playerPhysics.onGearShift = (direction, gear) => this.sound.playGearShift(direction, gear);
    this.playerPhysics.onCollision = (intensity) => {
      this.sound.playCollision(intensity);
      this.cameraRig.triggerShake(intensity * 0.55);
      for (let i = 0; i < 10; i++) {
        this.particles.spawnSpark(
          this.playerPhysics.x,
          this.playerPhysics.y + 0.55,
          this.playerPhysics.z,
          (Math.random() - 0.5) * 16,
          2.5 + Math.random() * 6.5,
          (Math.random() - 0.5) * 16,
          1.0,
          0.72,
          0.22,
          0.35
        );
      }
    };

    this.playerPhysics.onSubmerged = () => {
      this.playerPhysics.reset(0, -40, 0);
      this.cameraRig.snapToCar(this.playerPhysics.x, this.playerPhysics.y, this.playerPhysics.z, 0);
      this.showNotification('Recovered from deep water');
    };

    if (!this.isSoftwareGl) {
      for (let s = 0; s < 2; s++) {
        const spot = new THREE.SpotLight(0xe0f2fe, 0, 68, Math.PI / 4.5, 0.65, 1.55);
        spot.castShadow = false;
        spot.visible = true;
        this.scene.add(spot);
        this.scene.add(spot.target);
        this.playerHeadlightSpots.push(spot);
      }
    }

    this.playerRig = buildCarMesh(
      this.playerCar,
      this.playerCustom,
      this.textures.contactShadowMap,
      false,
      this.isSoftwareGl,
      this.textures.carbonMap,
      this.textures.carPaintFlakeNormalMap
    );
    this.scene.add(this.playerRig.root);
    this.syncRigTransform(this.playerRig, this.playerPhysics, 0, 0, 0);
    this.cameraRig.snapToCar(
      this.playerPhysics.x,
      this.playerPhysics.y,
      this.playerPhysics.z,
      this.playerPhysics.yaw
    );

    this.applySettings(this.settings);
    this.renderer.shadowMap.autoUpdate = false;
    {
      this.shops.setAllInteriorsVisibleForCompile(true);
      this.homeEstate.setAllVisibleForCompile(true);
      this.traffic.setAllVisibleForCompile(true);
      this.police.setAllVisibleForCompile(true);
      const prevMissionBeacon = this.missionBeaconMesh.visible;
      const prevCheckpoint = this.checkpointGroup.visible;
      const prevNextCheckpoint = this.nextCheckpointBeacon.visible;
      const prevFlameVis = this.playerRig.flameMeshes.map((f) => f.visible);
      this.missionBeaconMesh.visible = true;
      this.checkpointGroup.visible = true;
      this.nextCheckpointBeacon.visible = true;
      for (const f of this.playerRig.flameMeshes) f.visible = true;

      let warmGeo: THREE.BoxGeometry | null = null;
      let warmMatNoNorm: THREE.MeshPhysicalMaterial | null = null;
      let warmMatNorm: THREE.MeshPhysicalMaterial | null = null;
      let warmMeshA: THREE.Mesh | null = null;
      let warmMeshB: THREE.Mesh | null = null;
      if (!this.isSoftwareGl) {
        warmGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
        warmMatNoNorm = new THREE.MeshPhysicalMaterial({
          color: 0x334155,
          metalness: 0.5,
          roughness: 0.25,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          ior: 1.54,
          reflectivity: 0.96,
        });
        warmMatNorm = new THREE.MeshPhysicalMaterial({
          color: 0x334155,
          metalness: 0.9,
          roughness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.035,
          ior: 1.54,
          reflectivity: 0.96,
          normalMap: this.textures.carPaintFlakeNormalMap,
        });
        warmMeshA = new THREE.Mesh(warmGeo, warmMatNoNorm);
        warmMeshB = new THREE.Mesh(warmGeo, warmMatNorm);
        warmMeshA.position.set(0, -50, 0);
        warmMeshB.position.set(0, -50, 0);
        this.scene.add(warmMeshA, warmMeshB);
      }

      try {
        this.renderer.compile(this.scene, this.camera);
      } finally {
        if (warmMeshA && warmMeshB) {
          this.scene.remove(warmMeshA, warmMeshB);
        }
        warmGeo?.dispose();
        warmMatNoNorm?.dispose();
        warmMatNorm?.dispose();
        this.missionBeaconMesh.visible = prevMissionBeacon;
        this.checkpointGroup.visible = prevCheckpoint;
        this.nextCheckpointBeacon.visible = prevNextCheckpoint;
        for (let i = 0; i < this.playerRig.flameMeshes.length; i++) {
          this.playerRig.flameMeshes[i].visible = prevFlameVis[i] ?? false;
        }
        this.police.setAllVisibleForCompile(false);
        this.traffic.setAllVisibleForCompile(false);
        this.homeEstate.setAllVisibleForCompile(false);
        this.shops.setAllInteriorsVisibleForCompile(false);
      }
      if (this.presetShadowsEnabled) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    this._onResize = () => {
      this.updateRendererResolution();
    };
    window.addEventListener('resize', this._onResize);

    // On-foot look, right-click ADS, left-click fire, and wheel weapon cycling
    this._onPointerDownLook = (e: PointerEvent) => {
      if (this.sceneMode !== 'driving' || this.paused || this.controlMode !== 'on_foot') return;
      if ((e.target as HTMLElement)?.tagName !== 'CANVAS') return;
      this.sound.unlock();
      if (e.pointerType === 'touch') {
        this.activeTouchLookPointerId = e.pointerId;
      }
      this.isPointerLooking = true;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    };
    this._onMouseDownCombat = (e: MouseEvent) => {
      if (this.sceneMode !== 'driving' || this.paused || this.controlMode !== 'on_foot') return;
      if ((e.target as HTMLElement)?.tagName !== 'CANVAS') return;
      this.sound.unlock();
      if (e.button === 2) {
        this.mouseAimHeld = true;
      } else if (e.button === 0 && this.equippedWeaponId) {
        this.mouseFireHeld = true;
        this.justClickedFire = true;
      }
      this.isPointerLooking = this.mouseAimHeld || this.mouseFireHeld || this.activeTouchLookPointerId !== null;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    };
    this._onMouseUpCombat = (e: MouseEvent) => {
      if (e.button === 0) {
        this.mouseFireHeld = false;
      }
      if (e.button === 2) this.mouseAimHeld = false;
      this.isPointerLooking =
        this.mouseAimHeld || this.mouseFireHeld || this.activeTouchLookPointerId !== null;
    };
    this._onPointerMoveLook = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        if (this.activeTouchLookPointerId !== e.pointerId) return;
      } else {
        if (!this.isPointerLooking) return;
      }
      const dx = e.clientX - this.lastLookX;
      const dy = e.clientY - this.lastLookY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      const aimingNow = this.isCurrentlyAiming();
      const sens =
        aimingNow && this.equippedWeaponId === 'sniper_rifle' && this.onFootCameraMode === 'first_person'
          ? 0.38
          : aimingNow
          ? 0.68
          : 1.0;
      this.lookSwayX = Math.max(-0.04, Math.min(0.04, this.lookSwayX - dx * 0.00045 * sens));
      this.lookSwayY = Math.max(-0.035, Math.min(0.035, this.lookSwayY + dy * 0.0004 * sens));
      this.cameraRig.rotateOnFoot(dx, dy, this.onFootCameraMode === 'first_person', sens);
    };
    this._onPointerUpLook = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        if (this.activeTouchLookPointerId === e.pointerId) {
          this.activeTouchLookPointerId = null;
        }
      }
      this.isPointerLooking =
        this.mouseAimHeld || this.mouseFireHeld || this.activeTouchLookPointerId !== null;
    };
    this._onContextMenu = (e: MouseEvent) => {
      if (this.sceneMode === 'driving' && this.controlMode === 'on_foot') {
        e.preventDefault();
      }
    };
    this._onWheelWeapon = (e: WheelEvent) => {
      if (this.sceneMode !== 'driving' || this.paused || this.controlMode !== 'on_foot') return;
      if (Math.abs(e.deltaY) < 4) return;
      this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    };
    this.renderer.domElement.addEventListener('pointerdown', this._onPointerDownLook);
    this.renderer.domElement.addEventListener('mousedown', this._onMouseDownCombat);
    this.renderer.domElement.addEventListener('contextmenu', this._onContextMenu);
    this.renderer.domElement.addEventListener('wheel', this._onWheelWeapon, { passive: true });
    window.addEventListener('mouseup', this._onMouseUpCombat);
    window.addEventListener('pointermove', this._onPointerMoveLook);
    window.addEventListener('pointerup', this._onPointerUpLook);

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private detectDeviceCapabilities(): DeviceGraphicsCapabilities {
    const isMobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent);
    const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    let maxRb = maxTex;
    let gpuName = '';
    try {
      maxRb = Math.min(maxTex, Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || maxTex);
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpuName = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    } catch {
      maxRb = maxTex;
    }
    const isWebGL2 = this.renderer.capabilities.isWebGL2;
    const maxSamples = isWebGL2 ? Math.min(8, this.renderer.capabilities.maxSamples || 0) : 0;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const nativeW = Math.round((window.screen?.width || window.innerWidth) * dpr);
    const nativeH = Math.round((window.screen?.height || window.innerHeight) * dpr);
    const cores = navigator.hardwareConcurrency || 4;
    const memGb = (navigator as { deviceMemory?: number }).deviceMemory || 8;

    const supports1080p = maxRb >= 2048;
    const supports1440p = maxRb >= 2560 && !this.isSoftwareGl;
    const supports4k = maxRb >= 4096 && !this.isSoftwareGl;
    const supportsAO = isWebGL2 && !this.isSoftwareGl;

    const isDiscreteDesktopGpu =
      !isMobile &&
      !this.isSoftwareGl &&
      /(NVIDIA|RTX|GTX|Radeon RX|Radeon Pro|Apple M[2-9]|Arc A)/i.test(gpuName);

    let recommendedQuality: Exclude<GraphicsQuality, 'auto' | 'custom'> = 'medium';
    if (this.isSoftwareGl) {
      recommendedQuality = 'low';
    } else if (isMobile) {
      recommendedQuality = cores >= 6 && memGb >= 4 ? 'medium' : 'low';
    } else if (isDiscreteDesktopGpu && cores >= 6) {
      recommendedQuality = 'ultra';
    } else if (isDiscreteDesktopGpu) {
      recommendedQuality = 'high';
    } else {
      recommendedQuality = 'medium';
    }

    let recommendedResolution: ResolutionPreset = 'auto';
    if (this.isSoftwareGl) {
      recommendedResolution = '720p';
    } else if (!isMobile && supports1080p) {
      recommendedResolution = nativeH >= 1400 && isDiscreteDesktopGpu && supports1440p ? '1440p' : '1080p';
    }

    return {
      isMobile,
      isSoftwareGl: this.isSoftwareGl,
      maxRenderbufferSize: maxRb,
      maxTextureSize: maxTex,
      maxSamples,
      nativeScreenWidth: nativeW,
      nativeScreenHeight: nativeH,
      recommendedQuality,
      recommendedResolution,
      supports1080p,
      supports1440p,
      supports4k,
      supportsAO,
    };
  }

  private bakeSkyPmrem(pmrem: THREE.PMREMGenerator, tod: TimeOfDay): THREE.Texture {
    const pal = getSkyProbePalette(tod);
    const probeScene = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(20, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(pal.zenith) },
        uMid: { value: new THREE.Color(pal.mid) },
        uHorizon: { value: new THREE.Color(pal.horizon) },
        uGround: { value: new THREE.Color(pal.groundBounce) },
        uSunColor: { value: new THREE.Color(pal.sunColor) },
        uSunDir: { value: new THREE.Vector3(...pal.sunDir).normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col;
          if (d.y >= 0.0) {
            col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, d.y));
            col = mix(col, uZenith, smoothstep(0.24, 0.9, d.y));
            float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
            col += uSunColor * pow(sunDot, 22.0) * 1.4;
            col += uSunColor * smoothstep(0.992, 0.999, sunDot) * 3.5;
          } else {
            col = mix(uHorizon * 0.65, uGround, smoothstep(0.0, 0.45, -d.y));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sphere = new THREE.Mesh(skyGeo, skyMat);
    probeScene.add(sphere);
    const rt = pmrem.fromScene(probeScene, 0.03);
    skyGeo.dispose();
    skyMat.dispose();
    return rt.texture;
  }

  private getOutdoorEnvTexture(tod: TimeOfDay): THREE.Texture {
    if (tod === 'sunrise') return this.outdoorEnvTextures.sunrise;
    if (tod === 'sunset') return this.outdoorEnvTextures.sunset;
    if (tod === 'night') return this.outdoorEnvTextures.night;
    return this.outdoorEnvTextures.day;
  }

  private syncEnvironmentReflection() {
    if (this.sceneMode === 'garage') {
      this.scene.environment = this.studioEnvTexture;
      this.scene.environmentIntensity = 1.15;
      return;
    }
    const tod = this.activeEvent?.timeOfDay || this.settings.timeOfDay;
    this.scene.environment = this.getOutdoorEnvTexture(tod);
    this.scene.environmentIntensity = this.env.recommendedEnvIntensity * this.reflectionScale;
  }

  private disposeComposer() {
    if (this.gtaoPass) {
      this.gtaoPass.dispose();
      this.gtaoPass = null;
    }
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.smaaPass) {
      this.smaaPass.dispose();
      this.smaaPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.composerTarget) {
      this.composerTarget.dispose();
      this.composerTarget = null;
    }
    this.composerSamples = 0;
  }

  private rebuildComposer(width: number, height: number, samples: number) {
    this.disposeComposer();

    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.composerSamples = samples;
    this.composerTarget = new THREE.WebGLRenderTarget(safeW, safeH, {
      type: THREE.HalfFloatType,
      samples,
    });
    this.composer = new EffectComposer(this.renderer, this.composerTarget);
    this.composer.setPixelRatio(1);
    this.composer.setSize(safeW, safeH);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    if (this.aoEnabled) {
      this.gtaoPass = new CleanGTAOPass(this.scene, this.camera, safeW, safeH);
      this.gtaoPass.output = GTAOPass.OUTPUT.Default;
      this.gtaoPass.blendIntensity = 0.6;
      this.gtaoPass.updateGtaoMaterial({
        radius: 0.55,
        distanceExponent: 1.8,
        thickness: 0.9,
        samples: 10,
        distanceFallOff: 1.0,
      });
      this.gtaoPass.enabled = true;
      this.composer.addPass(this.gtaoPass);
    }

    if (this.bloomEnabled) {
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(safeW, safeH), 0.25, 0.36, 0.92);
      this.bloomPass.enabled = true;
      this.composer.addPass(this.bloomPass);
    }

    if (this.smaaEnabled) {
      this.smaaPass = new SMAAPass();
      this.smaaPass.setSize(safeW, safeH);
      this.smaaPass.enabled = true;
      this.composer.addPass(this.smaaPass);
    }

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  private syncComposerState(targetW = this.activeRenderWidth, targetH = this.activeRenderHeight) {
    const needsComposer =
      !this.isSoftwareGl && (this.bloomEnabled || this.aoEnabled || this.smaaEnabled);
    if (!needsComposer) {
      this.disposeComposer();
      return;
    }
    const desiredSamples = this.aaEnabled ? Math.min(4, this.deviceCapabilities.maxSamples) : 0;
    const passMismatch =
      Boolean(this.gtaoPass) !== this.aoEnabled ||
      Boolean(this.bloomPass) !== this.bloomEnabled ||
      Boolean(this.smaaPass) !== this.smaaEnabled;
    if (!this.composer || desiredSamples !== this.composerSamples || passMismatch) {
      this.rebuildComposer(targetW, targetH, desiredSamples);
    } else {
      this.composer.setSize(targetW, targetH);
      if (this.gtaoPass) this.gtaoPass.setSize(targetW, targetH);
      if (this.bloomPass) this.bloomPass.setSize(targetW, targetH);
      if (this.smaaPass) this.smaaPass.setSize(targetW, targetH);
    }
  }

  public getDeviceCapabilities(): DeviceGraphicsCapabilities {
    return this.deviceCapabilities;
  }

  public getEffectiveQualityTier(): Exclude<GraphicsQuality, 'auto' | 'custom'> {
    if (this.settings.graphicsQuality === 'custom') return 'high';
    return this.settings.graphicsQuality === 'auto' ? this.autoQualityTier : this.settings.graphicsQuality;
  }

  public getActiveRenderResolution(): { width: number; height: number } {
    return { width: this.activeRenderWidth, height: this.activeRenderHeight };
  }

  public setPerfMonitorEnabled(enabled: boolean) {
    this.perfMonitorEnabled = enabled;
    if (enabled) {
      this.perfCachedObjectCount = this.countVisibleRenderables(this.scene);
    }
  }

  public getPerfSnapshot(refreshObjectCount = false): PerfDiagnosticsSnapshot {
    if (refreshObjectCount) {
      this.perfCachedObjectCount = this.countVisibleRenderables(this.scene);
      return this.buildPerfSnapshot(
        this.perfLastSnapshot.fps,
        this.perfLastSnapshot.frameTimeMs,
        this.perfLastSnapshot.maxFrameTimeMs,
        this.perfLastSnapshot.cpuUpdateMs,
        this.perfLastSnapshot.cpuSimMs,
        this.perfLastSnapshot.cpuRenderMs,
        this.perfLastSnapshot.usingComposer
      );
    }
    return this.perfLastSnapshot;
  }

  private countVisibleRenderables(obj: THREE.Object3D): number {
    if (!obj.visible) return 0;
    let count = (obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine ? 1 : 0;
    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      count += this.countVisibleRenderables(children[i]);
    }
    return count;
  }

  private getZoneLabel(): string {
    if (this.sceneMode === 'title') return 'Title';
    if (this.sceneMode === 'garage') return 'Garage Preview';
    if (this.currentInsideEstateZone === 'house') {
      return `House (${this.currentInsideEstateRoom || 'Interior'})`;
    }
    if (this.currentInsideEstateZone === 'garage') return 'Personal Garage';
    if (this.currentInsideShop) return `Shop (${this.currentInsideShop.name})`;
    const px = this.controlMode === 'on_foot' ? this.character.x : this.playerPhysics.x;
    const pz = this.controlMode === 'on_foot' ? this.character.z : this.playerPhysics.z;
    if (Math.hypot(px + 25, pz - 84) < 35) return 'Outside House';
    return this.controlMode === 'driving' ? 'City (Driving)' : 'City (On Foot)';
  }

  private buildPerfSnapshot(
    fps: number,
    frameTimeMs: number,
    maxFrameTimeMs: number,
    cpuUpdateMs: number,
    cpuSimMs: number,
    cpuRenderMs: number,
    usingComposer: boolean
  ): PerfDiagnosticsSnapshot {
    const npcStats = this.pedestrians.getActiveNpcStats();
    const policeStats = this.police.getActivePoliceStats();
    const trafficStats = this.traffic.getActiveVehicleStats();
    const bayStats = this.homeEstate.getBayVehicleCounts();
    const perfWithMem = performance as Performance & {
      memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
    };
    const mem = perfWithMem.memory;
    const activeNpcs =
      npcStats.visibleCitizens + npcStats.visibleMissionGivers + policeStats.visibleOfficers;
    const activeVehicles =
      trafficStats.visibleTraffic +
      trafficStats.parkedCount +
      policeStats.visibleUnits +
      bayStats.visibleCount +
      this.aiRigs.length +
      (this.playerRig.root.visible ? 1 : 0);

    return {
      fps: Math.round(fps * 10) / 10,
      frameTimeMs: Math.round(frameTimeMs * 10) / 10,
      maxFrameTimeMs: Math.round(maxFrameTimeMs * 10) / 10,
      cpuUpdateMs: Math.round(cpuUpdateMs * 100) / 100,
      cpuSimMs: Math.round(cpuSimMs * 100) / 100,
      cpuRenderMs: Math.round(cpuRenderMs * 100) / 100,
      renderedObjects: this.perfCachedObjectCount,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      activeNpcs,
      activeVehicles,
      memoryUsedMb: mem ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : null,
      memoryLimitMb: mem ? Math.round((mem.jsHeapSizeLimit / (1024 * 1024)) * 10) / 10 : null,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      shaderPrograms: this.renderer.info.programs ? this.renderer.info.programs.length : 0,
      zoneLabel: this.getZoneLabel(),
      qualityTier: this.isSoftwareGl
        ? 'software-gl'
        : this.settings.graphicsQuality === 'auto'
        ? `auto(${this.autoQualityTier})`
        : this.settings.graphicsQuality,
      renderWidth: this.activeRenderWidth,
      renderHeight: this.activeRenderHeight,
      indoorCulled: this.isIndoorCulled,
      usingComposer,
    };
  }

  private updateRendererResolution() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    if (this.isSoftwareGl) {
      const swH = Math.min(720, h);
      const swW = Math.max(1, Math.round(swH * aspect));
      this.activeRenderWidth = swW;
      this.activeRenderHeight = swH;
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(swW, swH, false);
      return;
    }

    const caps = this.deviceCapabilities;
    const effQuality = this.getEffectiveQualityTier();
    let targetH = h;
    const preset = this.settings.resolutionPreset;
    if (preset === '720p') {
      targetH = 720;
    } else if (preset === '1080p') {
      targetH = caps.supports1080p ? 1080 : 720;
    } else if (preset === '1440p') {
      targetH = caps.supports1440p ? 1440 : caps.supports1080p ? 1080 : 720;
    } else if (preset === '4k') {
      targetH = caps.supports4k ? 2160 : caps.supports1440p ? 1440 : 1080;
    } else {
      // Auto computes crisp device-aware & tier-aware pixel resolution
      const qualityDprCap =
        effQuality === 'low'
          ? 1.0
          : effQuality === 'medium'
          ? caps.isMobile
            ? 1.25
            : 1.5
          : caps.isMobile
          ? 1.45
          : 2.0;
      const dynScale = this.settings.graphicsQuality === 'auto' ? this.dynamicResolutionScale : effQuality === 'low' ? 0.78 : 1.0;
      const minH = Math.min(h, effQuality === 'low' ? (caps.isMobile ? 480 : 540) : caps.isMobile ? 600 : 720);
      const maxH =
        effQuality === 'low'
          ? 720
          : caps.isMobile
          ? 1080
          : caps.supports1440p
          ? 1440
          : 1080;
      targetH = Math.min(
        maxH,
        Math.max(minH, Math.round(h * Math.min(qualityDprCap, window.devicePixelRatio || 1) * dynScale))
      );
    }

    // Strictly clamp backing dimensions to GPU maxRenderbufferSize while preserving exact aspect ratio
    let targetW = Math.max(1, Math.round(targetH * aspect));
    const maxDim = Math.max(1024, caps.maxRenderbufferSize);
    if (targetW > maxDim || targetH > maxDim) {
      const scale = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.max(1, Math.floor(targetW * scale));
      targetH = Math.max(1, Math.floor(targetH * scale));
    }

    this.activeRenderWidth = targetW;
    this.activeRenderHeight = targetH;

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(targetW, targetH, false);
    this.syncComposerState(targetW, targetH);
  }

  public setSceneMode(mode: EngineSceneMode) {
    this.sceneMode = mode;
    if (mode === 'driving') {
      this.input.clearPendingActions();
    }
    this.sound.setDrivingActive(mode === 'driving' && !this.paused && this.controlMode === 'driving');

    if (mode === 'garage') {
      this.isIndoorCulled = false;
      this.outdoorRevealStage = 4;
      this.world.root.visible = false;
      this.shops.root.visible = false;
      this.homeEstate.setVisible(false);
      this.env.skyMesh.visible = false;
      this.env.setIndoorSuppressed(true);
      this.renderer.shadowMap.autoUpdate = false;
      this.env.hemiLight.intensity = 0.7;
      this.scene.fog = this.env.fog;
      this.scene.background = new THREE.Color(0x0a0e18);
      this.showroom.root.visible = true;
      this.character.setVisible(false);
      this.pedestrians.setEnabled(false);
      this.traffic.setEnabled(false);
      this.police.setVisible(false);
      this.combat.setRenderCulled(true);
      this.missionBeaconMesh.visible = false;
      this.playerRig.root.visible = true;
      if (this.camera.far !== this.presetBaseFar) {
        this.camera.far = this.presetBaseFar;
        this.camera.updateProjectionMatrix();
      }
      this.syncEnvironmentReflection();

      this.garageTurntableYaw = 0.35;
      this.playerRig.root.position.copy(this.showroom.turntablePos);
      this.playerRig.root.rotation.set(0, this.garageTurntableYaw, 0);
      this.playerRig.bodyGroup.rotation.set(0, 0, 0);
      this.playerRig.headlightMat.emissiveIntensity = this.garageHeadlightsOn ? 2.2 : 0.2;
      this.playerRig.setRiderVisible?.(false);
      for (const spot of this.playerHeadlightSpots) {
        spot.intensity = 0;
      }
      this.cameraRig.snapGarage(0.65, 0.22, Math.max(5.8, this.playerCar.dimensions.length * 1.42));
    } else {
      this.isIndoorCulled = false;
      this.outdoorRevealStage = 4;
      this.showroom.root.visible = false;
      this.world.root.visible = true;
      this.shops.root.visible = true;
      this.homeEstate.setVisible(true);
      this.env.skyMesh.visible = true;
      this.env.sunLight.visible = true;
      this.env.setIndoorSuppressed(false);
      this.renderer.shadowMap.autoUpdate = false;
      if (this.presetShadowsEnabled) {
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.scene.fog = this.env.fog;
      this.pedestrians.setRenderCulled(false);
      this.traffic.setRenderCulled(false);
      this.combat.setRenderCulled(false);
      this.pedestrians.setEnabled(!this.activeEvent);
      this.traffic.setEnabled(!this.activeEvent);
      this.police.setVisible(true);
      this.playerRig.root.visible = true;
      this.updateMissionBeacon();
      this.character.setVisible(mode === 'driving' && this.controlMode === 'on_foot');
      this.character.setFirstPersonHidden(
        mode === 'driving' && this.controlMode === 'on_foot' && this.onFootCameraMode === 'first_person'
      );
      this.playerRig.setRiderVisible?.(mode === 'driving' && this.controlMode === 'driving');
      this.env.applyAtmosphere(
        this.activeEvent?.timeOfDay || this.settings.timeOfDay,
        this.activeEvent?.weather || this.settings.weather,
        this.scene
      );
      this.syncEnvironmentReflection();
      this.syncRigTransform(this.playerRig, this.playerPhysics, 0, 0, 0);
      this.updateIndoorCulling(true);
      if (mode === 'driving') {
        if (this.controlMode === 'on_foot') {
          this.cameraRig.snapToPlayer(
            this.character.x,
            this.character.y,
            this.character.z,
            this.character.yaw
          );
        } else {
          this.cameraRig.snapToCar(
            this.playerPhysics.x,
            this.playerPhysics.y,
            this.playerPhysics.z,
            this.playerPhysics.yaw
          );
        }
      }
    }
  }

  public setRenderSuppressed(suppressed: boolean) {
    this.renderSuppressed = suppressed;
  }

  private updateIndoorCulling(force = false) {
    if (this.sceneMode !== 'driving') {
      if (this.isIndoorCulled || this.outdoorRevealStage < 4 || force) {
        this.isIndoorCulled = false;
        this.outdoorRevealStage = 4;
        if (this.sceneMode === 'title') {
          this.world.root.visible = true;
          this.shops.root.visible = true;
          this.env.skyMesh.visible = true;
          this.traffic.setRenderCulled(false);
          this.pedestrians.setRenderCulled(false);
          this.combat.setRenderCulled(false);
          this.police.setVisible(true);
          this.playerRig.root.visible = true;
          this.env.setIndoorSuppressed(false);
          this.renderer.shadowMap.autoUpdate = false;
          if (this.presetShadowsEnabled) {
            this.renderer.shadowMap.needsUpdate = true;
          }
          this.scene.fog = this.env.fog;
          if (this.camera.far !== this.presetBaseFar) {
            this.camera.far = this.presetBaseFar;
            this.camera.updateProjectionMatrix();
          }
          if (this.gtaoPass) this.gtaoPass.enabled = this.aoEnabled;
        }
      }
      return;
    }

    const inSealedEstate =
      !this.activeEvent &&
      (this.currentInsideEstateZone === 'house' || this.currentInsideEstateZone === 'garage') &&
      this.homeEstate.isSealedFromOutside(this.currentInsideEstateZone);

    // Hide the active player vehicle when sealed inside the house with the garage link door closed
    const showPlayerRig =
      this.controlMode === 'driving' ||
      !inSealedEstate ||
      this.currentInsideEstateZone !== 'house' ||
      this.homeEstate.isLinkDoorOpen();
    if (this.playerRig.root.visible !== showPlayerRig) {
      this.playerRig.root.visible = showPlayerRig;
      if (!showPlayerRig) {
        for (const spot of this.playerHeadlightSpots) {
          spot.intensity = 0;
        }
      }
    }

    if (inSealedEstate) {
      if (!this.isIndoorCulled || force) {
        this.isIndoorCulled = true;
        this.outdoorRevealStage = 0;
        this.world.root.visible = false;
        this.shops.root.visible = false;
        this.env.skyMesh.visible = false;
        this.traffic.setRenderCulled(true);
        this.pedestrians.setRenderCulled(true);
        this.combat.setRenderCulled(true);
        this.police.setVisible(false);
        this.env.setIndoorSuppressed(true);
        this.renderer.shadowMap.autoUpdate = false;
        if (this.camera.far !== 95) {
          this.camera.far = 95;
          this.camera.updateProjectionMatrix();
        }
        if (this.gtaoPass) this.gtaoPass.enabled = false;
      }
      return;
    }

    // Exiting or unsealing doorway: reveal outdoor subsystems progressively across 4 frames
    // so GPU uploads, shadow passes, traffic, and pedestrians never stall a single frame.
    if (force) {
      this.isIndoorCulled = false;
      this.outdoorRevealStage = 4;
      this.world.root.visible = true;
      this.shops.root.visible = true;
      this.env.skyMesh.visible = true;
      this.traffic.setRenderCulled(false);
      this.pedestrians.setRenderCulled(false);
      this.combat.setRenderCulled(false);
      this.police.setVisible(true);
      this.env.setIndoorSuppressed(false);
      this.renderer.shadowMap.autoUpdate = false;
      if (this.presetShadowsEnabled) {
        this.renderer.shadowMap.needsUpdate = true;
      }
      if (this.camera.far !== this.presetBaseFar) {
        this.camera.far = this.presetBaseFar;
        this.camera.updateProjectionMatrix();
      }
      if (this.gtaoPass) this.gtaoPass.enabled = this.aoEnabled;
      return;
    }

    if (this.isIndoorCulled || this.outdoorRevealStage < 4) {
      this.isIndoorCulled = false;
      const nextStage = Math.min(4, Math.max(1, this.outdoorRevealStage + 1));
      this.outdoorRevealStage = nextStage;
      if (nextStage === 1) {
        this.env.skyMesh.visible = true;
        this.env.setIndoorSuppressed(false);
        this.world.root.visible = true;
        this.renderer.shadowMap.autoUpdate = false;
        if (this.camera.far !== this.presetBaseFar) {
          this.camera.far = this.presetBaseFar;
          this.camera.updateProjectionMatrix();
        }
      } else if (nextStage === 2) {
        this.shops.root.visible = true;
        this.combat.setRenderCulled(false);
        if (this.gtaoPass) this.gtaoPass.enabled = this.aoEnabled;
      } else if (nextStage === 3) {
        this.pedestrians.setRenderCulled(false);
        this.police.setVisible(true);
      } else if (nextStage === 4) {
        this.traffic.setRenderCulled(false);
        this.renderer.shadowMap.autoUpdate = false;
        if (this.presetShadowsEnabled) {
          this.renderer.shadowMap.needsUpdate = true;
        }
      }
    }
  }

  public setGarageCameraPreset(angle: number, pitch = 0.22, autoRotate = false, distance?: number) {
    const defaultDist = Math.max(5.6, this.playerCar.dimensions.length * 1.38);
    this.cameraRig.setGarageView(angle, pitch, autoRotate, distance ?? defaultDist);
  }

  public zoomGarageView(delta: number) {
    this.cameraRig.zoomGarage(delta);
  }

  public setGarageTurntableSpin(enabled: boolean) {
    this.garageTurntableSpin = enabled;
  }

  public setGarageHeadlights(on: boolean) {
    this.garageHeadlightsOn = on;
    if (this.sceneMode === 'garage') {
      this.playerRig.headlightMat.emissiveIntensity = on ? 2.2 : 0.2;
      this.playerRig.brakeLightMat.emissiveIntensity = on ? 1.0 : 0.3;
    }
  }

  public previewGarageRev() {
    this.sound.unlock();
    this.sound.previewGarageRev();
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.input.clearInputs();
      this.mouseFireHeld = false;
      this.mouseAimHeld = false;
      this.justClickedFire = false;
      this.isPointerLooking = false;
      this.sound.updatePoliceSiren(false, 999);
    } else {
      this.input.clearPendingActions();
    }
    this.sound.setDrivingActive(this.sceneMode === 'driving' && !paused && this.controlMode === 'driving');
  }

  public setCarAndCustomization(car: CarSpec, custom: CarCustomization) {
    this.playerCar = car;
    this.playerCustom = custom;
    this.playerPhysics.setCar(car, custom);
    this.sound.setSoundProfile(car.soundProfile);
    this.sound.setCarTuning(custom.engineLevel, custom.transmissionLevel, custom.nitroInstalled);

    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.playerRig = buildCarMesh(
      car,
      custom,
      this.textures.contactShadowMap,
      false,
      this.isSoftwareGl,
      this.textures.carbonMap,
      this.textures.carPaintFlakeNormalMap
    );
    const activeWth = this.activeEvent?.weather || this.settings.weather;
    this.playerRig.setWetness(activeWth === 'rain' || activeWth === 'heavy_rain');
    this.playerRig.setRiderVisible?.(this.controlMode === 'driving');
    this.syncRiderAppearance();
    this.scene.add(this.playerRig.root);
    this.gtaoPass?.invalidateCache();
    if (this.sceneMode === 'garage') {
      this.playerRig.root.position.copy(this.showroom.turntablePos);
      this.playerRig.root.rotation.set(0, this.garageTurntableYaw, 0);
      this.playerRig.headlightMat.emissiveIntensity = this.garageHeadlightsOn ? 2.2 : 0.2;
      this.playerRig.setRiderVisible?.(false);
    } else {
      this.syncRigTransform(this.playerRig, this.playerPhysics, 0, 0, 0);
    }
  }

  public syncPersonalGarage(
    garageSlots: string[],
    selectedCarId: string,
    favoriteCarIds: string[],
    customizations: Record<string, CarCustomization>
  ) {
    this.garageSlots = [...garageSlots];
    this.favoriteCarIds = [...favoriteCarIds];
    this.garageCustomizations = customizations;
    this.homeEstate.syncOwnedVehicles(
      this.garageSlots,
      selectedCarId,
      this.favoriteCarIds,
      this.garageCustomizations,
      this.vehicleOutsideGarage,
      this.textures,
      this.isSoftwareGl
    );
  }

  public selectOrEnterGarageCar(carId: string, custom: CarCustomization, enterImmediately: boolean) {
    const spec = CAR_CATALOG.find((c) => c.id === carId);
    if (!spec) return;
    const bay = this.homeEstate.getBayForCar(carId);
    this.vehicleOutsideGarage = false;
    this.playerPhysics.reset(bay.x, bay.z, bay.yaw, HOME_ESTATE_CONFIG.floorY);
    this.setCarAndCustomization(spec, custom);
    this.homeEstate.syncOwnedVehicles(
      this.garageSlots,
      carId,
      this.favoriteCarIds,
      { ...this.garageCustomizations, [carId]: custom },
      false,
      this.textures,
      this.isSoftwareGl
    );

    if (enterImmediately) {
      this.clearActiveEvent();
      this.controlMode = 'driving';
      this.character.setFirstPersonHidden(false);
      this.character.setVisible(false);
      this.playerRig.setRiderVisible?.(true);
      this.currentInsideEstateZone = 'garage';
      this.currentInsideEstateRoom = 'Personal Garage';
      this.currentEstateInteraction = null;
      this.paused = false;
      this.setSceneMode('driving');
      this.cameraRig.snapToCar(bay.x, this.playerPhysics.y, bay.z, bay.yaw);
      this.sound.playVehicleDoor(true);
      this.sound.setDrivingActive(true);
      this.showNotification(`Driving ${spec.name} from Bay ${bay.label}`);
    } else {
      this.showNotification(`Selected ${spec.name} in Bay ${bay.label}`);
    }

    this.emitSavedLocationSnapshot();
    this.emitHudTelemetry();
  }

  public returnVehicleToPersonalGarage() {
    const bay = this.homeEstate.getBayForCar(this.playerCar.id);
    this.vehicleOutsideGarage = false;
    this.playerPhysics.reset(bay.x, bay.z, bay.yaw, HOME_ESTATE_CONFIG.floorY);
    this.syncRigTransform(this.playerRig, this.playerPhysics, 0, 0, 0);
    this.homeEstate.syncOwnedVehicles(
      this.garageSlots,
      this.playerCar.id,
      this.favoriteCarIds,
      this.garageCustomizations,
      false,
      this.textures,
      this.isSoftwareGl
    );

    if (this.controlMode === 'driving') {
      this.cameraRig.snapToCar(bay.x, this.playerPhysics.y, bay.z, bay.yaw);
      this.currentInsideEstateZone = 'garage';
      this.currentInsideEstateRoom = 'Personal Garage';
    }
    this.sound.playUiClick(740);
    this.showNotification(`${this.playerCar.name} returned to Personal Garage Bay ${bay.label}`);
    this.emitSavedLocationSnapshot();
    this.emitHudTelemetry();
  }

  public enterEstateHome() {
    this.clearActiveEvent();
    this.controlMode = 'on_foot';
    this.homeEstate.resetDoorsForSpawn();
    const spawn = HOME_ESTATE_CONFIG.spawnPose;
    this.character.placeAt(spawn.x, spawn.z, spawn.yaw, HOME_ESTATE_CONFIG.floorY);
    this.character.setVisible(true);
    this.character.setFirstPersonHidden(this.onFootCameraMode === 'first_person');
    this.playerRig.setRiderVisible?.(false);
    this.currentInsideShop = null;
    this.currentShopInteraction = null;
    this.currentInsideEstateZone = 'house';
    this.currentInsideEstateRoom = 'Living Room';
    this.currentEstateInteraction = this.homeEstate.getInteractionState(spawn.x, spawn.z);
    this.cameraRig.snapToPlayer(
      this.character.x,
      this.character.y,
      this.character.z,
      spawn.yaw,
      this.onFootCameraMode === 'first_person'
    );
    this.updateIndoorCulling(true);
    this.emitSavedLocationSnapshot(true);
    this.emitHudTelemetry();
  }

  private emitSavedLocationSnapshot(force = false) {
    if (!this.callbacks.onSaveLocationUpdate) return;
    const px = this.controlMode === 'on_foot' ? this.character.x : this.playerPhysics.x;
    const py = this.controlMode === 'on_foot' ? this.character.y : this.playerPhysics.y;
    const pz = this.controlMode === 'on_foot' ? this.character.z : this.playerPhysics.z;
    const yaw = this.controlMode === 'on_foot' ? this.character.yaw : this.playerPhysics.yaw;
    const zone: SavedPlayerLocation['zone'] =
      this.currentInsideEstateZone === 'house'
        ? 'house'
        : this.currentInsideEstateZone === 'garage'
        ? 'garage'
        : 'city';
    const prev = this.lastSavedLocationSnap;
    if (
      !force &&
      prev &&
      prev.zone === zone &&
      prev.controlMode === this.controlMode &&
      prev.vehicleOutsideGarage === this.vehicleOutsideGarage &&
      Math.hypot(px - prev.x, pz - prev.z) < 3.0 &&
      Math.hypot(this.playerPhysics.x - prev.carX, this.playerPhysics.z - prev.carZ) < 3.0
    ) {
      return;
    }
    const nextSnap: SavedPlayerLocation = {
      zone,
      controlMode: this.controlMode,
      x: px,
      y: py,
      z: pz,
      yaw,
      carX: this.playerPhysics.x,
      carZ: this.playerPhysics.z,
      carYaw: this.playerPhysics.yaw,
      vehicleOutsideGarage: this.vehicleOutsideGarage,
    };
    this.lastSavedLocationSnap = nextSnap;
    this.callbacks.onSaveLocationUpdate(nextSnap);
  }

  private isStreetLightsOn(): boolean {
    const tod = this.activeEvent?.timeOfDay || this.settings.timeOfDay;
    const wth = this.activeEvent?.weather || this.settings.weather;
    return tod === 'night' || tod === 'sunset' || wth === 'heavy_rain' || wth === 'fog';
  }

  public applySettings(next: GameSettings) {
    this.settings = {
      ...next,
      customGraphics: { ...next.customGraphics },
    };
    this.sound.setSettings(
      next.masterVolume,
      next.engineVolume,
      next.environmentVolume,
      next.musicVolume,
      next.sfxVolume,
      next.sfxEnabled,
      next.musicEnabled
    );

    const isWet = next.weather === 'rain' || next.weather === 'heavy_rain';
    this.world.setWetness(isWet);
    this.playerRig.setWetness(isWet);
    this.aiRigs.forEach((r) => r.setWetness(isWet));
    if (this.sceneMode !== 'garage') {
      this.env.applyAtmosphere(next.timeOfDay, next.weather, this.scene);
    }
    this.world.updateLighting(this.playerPhysics.x, this.playerPhysics.z, this.isStreetLightsOn());
    const trafficLowTier =
      this.deviceCapabilities.isMobile ||
      (next.graphicsQuality === 'auto' ? this.autoQualityTier === 'low' : next.graphicsQuality === 'low');
    this.traffic.setTrafficDensity(next.trafficDensity || 'medium', trafficLowTier);

    if (this.isSoftwareGl) {
      this.bloomEnabled = false;
      this.aoEnabled = false;
      this.smaaEnabled = false;
      this.aaEnabled = false;
      this.presetShadowsEnabled = false;
      this.presetBaseFar = 950;
      this.reflectionScale = 0.55;
      this.renderer.shadowMap.enabled = false;
      this.env.setShadowQuality(false, 512, 70);
      this.env.setCloudsEnabled(next.customGraphics.clouds);
      this.world.setLowQualityMode(true);
      this.world.setReflectionsScale(0.55);
      this.world.updateDetailDistance(0.5);
      this.showroom.setReflectionsEnabled(false);
      this.syncEnvironmentReflection();
      this.updateRendererResolution();
      this.updateIndoorCulling(true);
      return;
    }

    const q = next.graphicsQuality;
    if (q === 'custom') {
      const cg = next.customGraphics;
      this.presetShadowsEnabled = cg.shadows;
      this.presetBaseFar =
        cg.drawDistance === 'near' ? 1100 : cg.drawDistance === 'medium' ? 2200 : 3600;
      this.renderer.shadowMap.enabled = cg.shadows;
      this.env.setShadowQuality(cg.shadows, 1536, 105);
      this.env.setCloudsEnabled(cg.clouds);
      this.bloomEnabled = cg.bloom;
      this.aoEnabled = Boolean(cg.ambientOcclusion && this.deviceCapabilities.supportsAO);
      this.aaEnabled = Boolean(cg.antialiasing);
      this.smaaEnabled = Boolean(cg.antialiasing);
      this.reflectionScale = cg.reflections ? 1.15 : 0.65;
      this.world.setLowQualityMode(false);
      this.world.setReflectionsScale(this.reflectionScale);
      this.showroom.setReflectionsEnabled(cg.reflections);
      this.world.updateDetailDistance(cg.drawDistance === 'near' ? 0.25 : cg.drawDistance === 'medium' ? 0.8 : 1);
      this.syncEnvironmentReflection();
      this.updateRendererResolution();
      if (this.gtaoPass) {
        this.gtaoPass.enabled = this.aoEnabled && !this.isIndoorCulled;
        this.gtaoPass.blendIntensity = 0.62;
        this.gtaoPass.updateGtaoMaterial({ samples: 10 });
      }
      if (this.bloomPass) {
        this.bloomPass.enabled = this.bloomEnabled;
        this.bloomPass.strength = 0.26;
      }
      if (this.smaaPass) {
        this.smaaPass.enabled = this.smaaEnabled;
      }
      this.updateIndoorCulling(true);
      return;
    }

    const effectiveQuality: Exclude<GraphicsQuality, 'auto' | 'custom'> =
      q === 'auto' ? this.autoQualityTier : q;

    if (effectiveQuality === 'low') {
      this.presetShadowsEnabled = false;
      this.presetBaseFar = 950;
      this.renderer.shadowMap.enabled = false;
      this.env.setShadowQuality(false, 512, 70);
      this.env.setCloudsEnabled(false);
      this.bloomEnabled = false;
      this.aoEnabled = false;
      this.aaEnabled = false;
      this.smaaEnabled = false;
      this.reflectionScale = 0.45;
      this.world.setLowQualityMode(true);
      this.showroom.setReflectionsEnabled(false);
      this.world.updateDetailDistance(0.2);
    } else if (effectiveQuality === 'medium') {
      this.presetShadowsEnabled = true;
      this.presetBaseFar = 2000;
      this.renderer.shadowMap.enabled = true;
      this.env.setShadowQuality(true, 1024, 80);
      this.env.setCloudsEnabled(true);
      this.bloomEnabled = false;
      this.aoEnabled = false;
      this.aaEnabled = true;
      this.smaaEnabled = false;
      this.reflectionScale = 0.85;
      this.world.setLowQualityMode(false);
      this.showroom.setReflectionsEnabled(false);
      this.world.updateDetailDistance(0.75);
    } else if (effectiveQuality === 'high') {
      this.presetShadowsEnabled = true;
      this.presetBaseFar = 3600;
      this.renderer.shadowMap.enabled = true;
      this.env.setShadowQuality(true, 1536, 105);
      this.env.setCloudsEnabled(true);
      this.bloomEnabled = true;
      this.aoEnabled = !this.deviceCapabilities.isMobile && this.deviceCapabilities.supportsAO;
      this.aaEnabled = true;
      this.smaaEnabled = this.deviceCapabilities.maxSamples === 0;
      this.reflectionScale = 1.15;
      this.world.setLowQualityMode(false);
      this.showroom.setReflectionsEnabled(true);
      this.world.updateDetailDistance(1);
    } else {
      // ultra
      this.presetShadowsEnabled = true;
      this.presetBaseFar = 3600;
      this.renderer.shadowMap.enabled = true;
      this.env.setShadowQuality(true, 2048, 125);
      this.env.setCloudsEnabled(true);
      this.bloomEnabled = true;
      this.aoEnabled = !this.deviceCapabilities.isMobile && this.deviceCapabilities.supportsAO;
      this.aaEnabled = true;
      this.smaaEnabled = true;
      this.reflectionScale = 1.3;
      this.world.setLowQualityMode(false);
      this.showroom.setReflectionsEnabled(true);
      this.world.updateDetailDistance(1);
    }

    this.world.setReflectionsScale(this.reflectionScale);
    this.syncEnvironmentReflection();
    this.updateRendererResolution();
    if (this.gtaoPass) {
      this.gtaoPass.enabled = this.aoEnabled && !this.isIndoorCulled;
      this.gtaoPass.blendIntensity = effectiveQuality === 'ultra' ? 0.66 : 0.52;
      this.gtaoPass.updateGtaoMaterial({ samples: effectiveQuality === 'ultra' ? 14 : 8 });
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = this.bloomEnabled;
      this.bloomPass.strength = effectiveQuality === 'ultra' ? 0.28 : 0.22;
    }
    if (this.smaaPass) {
      this.smaaPass.enabled = this.smaaEnabled;
    }
    this.updateIndoorCulling(true);
  }

  public cycleCamera(): CameraMode {
    if (this.controlMode === 'on_foot') {
      this.onFootCameraMode =
        this.onFootCameraMode === 'third_person' ? 'first_person' : 'third_person';
      this.character.setFirstPersonHidden(this.onFootCameraMode === 'first_person');
      this.cameraRig.snapToPlayer(
        this.character.x,
        this.character.y,
        this.character.z,
        this.cameraRig.getOnFootYaw(),
        this.onFootCameraMode === 'first_person'
      );
      this.showNotification(
        this.onFootCameraMode === 'first_person' ? 'First-Person Camera' : 'Third-Person Camera'
      );
      this.emitHudTelemetry();
      return this.cameraMode;
    }
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.emitHudTelemetry();
    return this.cameraMode;
  }

  private syncRiderAppearance() {
    const top = getTopItemById(this.currentAppearance.topId);
    const pants = getPantsItemById(this.currentAppearance.pantsId);
    const skin = getSkinToneById(this.currentAppearance.skinToneId);
    const eyewear = getEyewearItemById(this.currentAppearance.eyewearId);
    this.playerRig.setRiderAppearance?.(
      top.color,
      pants.color,
      skin.hex,
      this.currentAppearance.hairColor,
      eyewear.shape !== 'none',
      top.accentColor
    );
  }

  public applySavedPlayerGear(
    outfitId: string,
    armor: number,
    appearance?: CharacterAppearance
  ) {
    if (appearance) {
      this.currentAppearance = { ...DEFAULT_CHARACTER_APPEARANCE, ...appearance };
      this.character.setAppearance(this.currentAppearance);
    } else {
      this.currentAppearance = { ...this.currentAppearance, topId: outfitId };
      this.character.setOutfitColor(getOutfitColorById(outfitId));
    }
    this.syncRiderAppearance();
    this.character.setArmor(armor);
  }

  public applyCharacterAppearance(appearance: CharacterAppearance, triggerShopId?: string) {
    this.currentAppearance = { ...DEFAULT_CHARACTER_APPEARANCE, ...appearance };
    this.character.setAppearance(this.currentAppearance);
    this.syncRiderAppearance();
    if (triggerShopId) {
      this.shops.triggerPurchaseCelebration(triggerShopId);
      this.sound.playPurchaseChime();
    } else {
      this.sound.playUiClick(620);
    }
    this.emitHudTelemetry();
  }

  public applySavedCompletedMissions(ids: string[]) {
    this.completedStoryMissionIds = [...ids];
  }

  public applySavedWeapons(
    unlocked: WeaponId[],
    equipped: WeaponId | null,
    ammo: Record<WeaponId, WeaponAmmoState>,
    eliminations: number
  ) {
    this.unlockedWeapons = new Set(unlocked.filter((id) => WEAPON_ORDER.includes(id)));
    const fresh = createInitialWeaponAmmo();
    for (const id of WEAPON_ORDER) {
      const entry = ammo?.[id];
      const spec = WEAPON_SPECS[id];
      this.weaponAmmo[id] = entry
        ? {
            mag: Math.max(0, Math.min(spec.magSize, entry.mag)),
            reserve: Math.max(0, Math.min(spec.maxReserve, entry.reserve)),
          }
        : fresh[id];
    }
    this.equippedWeaponId =
      equipped && this.unlockedWeapons.has(equipped) ? equipped : null;
    this.combatEliminations = Math.max(0, eliminations || 0);
    this.isReloading = false;
    this.reloadTimer = 0;
    this.syncWeaponVisibility(0);
    this.emitHudTelemetry();
  }

  private emitWeaponsSavedState() {
    const ammoSnapshot = {
      pistol: { ...this.weaponAmmo.pistol },
      shotgun: { ...this.weaponAmmo.shotgun },
      assault_rifle: { ...this.weaponAmmo.assault_rifle },
      sniper_rifle: { ...this.weaponAmmo.sniper_rifle },
    };
    this.callbacks.onWeaponsChanged(
      Array.from(this.unlockedWeapons),
      this.equippedWeaponId,
      ammoSnapshot,
      this.combatEliminations
    );
  }

  public equipWeapon(weaponId: WeaponId | null) {
    if (weaponId !== null && !this.unlockedWeapons.has(weaponId)) {
      this.sound.playActionError();
      this.showNotification(`${WEAPON_SPECS[weaponId].shortName} Locked — Find Pickup`);
      return;
    }
    if (this.equippedWeaponId === weaponId) return;
    this.equippedWeaponId = weaponId;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.reloadAudioMask = 0;
    this.fireCooldown = 0;
    this.justClickedFire = false;
    this.actionCycleTimer = 0;
    this.actionCycleDuration = 0;
    this.slideKickAmount = 0;
    this.spreadBloom = 0;
    this.keyAimToggled = false;
    this.weaponSwapDuration = 0.24;
    this.weaponSwapTimer = 0.24;
    this.sound.playWeaponActionSound(weaponId ? 'draw' : 'holster');
    this.syncWeaponVisibility(0);
    this.showNotification(
      weaponId ? `Equipped: ${WEAPON_SPECS[weaponId].name}` : 'Weapon Holstered'
    );
    this.emitWeaponsSavedState();
    this.emitHudTelemetry();
  }

  public cycleWeapon(dir: 1 | -1 = 1) {
    const unlockedList = WEAPON_ORDER.filter((id) => this.unlockedWeapons.has(id));
    if (unlockedList.length === 0) {
      this.showNotification('No weapons collected yet');
      return;
    }
    const slots: Array<WeaponId | null> = [...unlockedList, null];
    const currIdx = slots.indexOf(this.equippedWeaponId);
    const nextIdx = (currIdx + dir + slots.length) % slots.length;
    this.equipWeapon(slots[nextIdx]);
  }

  public startReload() {
    if (this.controlMode !== 'on_foot' || this.paused) return;
    if (!this.equippedWeaponId || this.isReloading) return;
    const spec = WEAPON_SPECS[this.equippedWeaponId];
    const ammo = this.weaponAmmo[this.equippedWeaponId];
    if (ammo.mag >= spec.magSize) return;
    if (ammo.reserve <= 0) {
      this.sound.playDryFire();
      this.showNotification('No reserve ammo remaining');
      return;
    }
    this.isReloading = true;
    this.reloadTimer = spec.reloadTimeSec;
    this.reloadAudioMask = 1;
    this.actionCycleTimer = 0;
    this.sound.playReload(this.equippedWeaponId);
    this.emitHudTelemetry();
  }

  private isCurrentlyAiming(): boolean {
    if (this.controlMode !== 'on_foot' || !this.equippedWeaponId || this.isReloading) return false;
    return this.mouseAimHeld || this.keyAimToggled || this.input.touchCombat.aim;
  }

  public toggleAimMode() {
    if (this.controlMode !== 'on_foot' || !this.equippedWeaponId) return;
    this.keyAimToggled = !this.keyAimToggled;
    this.input.touchCombat.aim = this.keyAimToggled;
    this.emitHudTelemetry();
  }

  public toggleNearbyShopDoor() {
    if (this.sceneMode !== 'driving' || this.paused || this.controlMode !== 'on_foot') return;
    const res = this.shops.toggleNearbyDoor(this.character.x, this.character.z);
    if (!res) return;
    this.sound.playShopDoorChime(res.opening);
    this.showNotification(`${res.shopName}: Door ${res.opening ? 'Opened' : 'Closed'}`);
    this.emitHudTelemetry();
  }

  public interactWithShop() {
    if (this.sceneMode !== 'driving' || this.paused || this.controlMode !== 'on_foot') return;
    const inter = this.shops.getInteractionState(this.character.x, this.character.z, true);
    if (!inter) return;
    if (inter.action === 'counter') {
      this.input.clearInputs();
      this.setPaused(true);
      this.sound.playUiClick(640);
      this.callbacks.onShopRequested(inter.shopId);
      return;
    }
    this.toggleNearbyShopDoor();
  }

  public interactNearest() {
    if (this.sceneMode !== 'driving' || this.paused) return;
    if (this.controlMode === 'on_foot') {
      if (this.currentEstateInteraction) {
        const action = this.currentEstateInteraction.action;
        if (action === 'front_door' || action === 'garage_link_door' || action === 'garage_bay_door') {
          const isOpen = this.homeEstate.toggleDoor(action);
          this.updateIndoorCulling();
          this.sound.playShopDoorChime(isOpen);
          const doorTitle =
            action === 'front_door'
              ? 'Front Door'
              : action === 'garage_link_door'
              ? 'Garage Connecting Door'
              : 'Garage Bay Door';
          this.showNotification(`${doorTitle} ${isOpen ? 'Opened' : 'Closed'}`);
          this.emitHudTelemetry();
          return;
        }
        if (action === 'garage_terminal' || action === 'garage_car') {
          this.input.clearInputs();
          this.setPaused(true);
          this.sound.playUiClick(640);
          this.callbacks.onOpenPersonalGarage?.();
          return;
        }
        if (action === 'wardrobe') {
          this.input.clearInputs();
          this.setPaused(true);
          this.sound.playUiClick(640);
          this.callbacks.onOpenCharacterStudio?.();
          return;
        }
      }
      if (this.currentShopInteraction) {
        this.interactWithShop();
        return;
      }
      if (this.currentNpcInteraction) {
        this.talkToNearbyNpc();
        return;
      }
    }
    if (!this.activeEvent && !this.activeStoryMission) {
      const px = this.controlMode === 'on_foot' ? this.character.x : this.playerPhysics.x;
      const pz = this.controlMode === 'on_foot' ? this.character.z : this.playerPhysics.z;
      const nearby = STORY_MISSIONS.find((m) => {
        const sx = m.giverX ?? m.stages[0]?.x ?? 0;
        const sz = m.giverZ ?? m.stages[0]?.z ?? 0;
        return Math.hypot(sx - px, sz - pz) < 28;
      });
      if (nearby) {
        this.startStoryMission(nearby.id);
      }
    }
  }

  public talkToNearbyNpc() {
    if (this.sceneMode !== 'driving' || this.paused || this.controlMode !== 'on_foot') return;
    const npc =
      this.currentNpcInteraction ||
      this.pedestrians.getNearestInteraction(
        this.character.x,
        this.character.z,
        this.completedStoryMissionIds
      );
    if (!npc) return;
    const dialogue = this.pedestrians.buildDialoguePayload(
      npc.npcId,
      this.completedStoryMissionIds,
      this.activeStoryMission?.id ?? null,
      this.police.wantedLevel
    );
    if (!dialogue) return;
    this.pedestrians.beginDialogue(npc.npcId, this.character.x, this.character.z);
    this.input.clearInputs();
    this.mouseFireHeld = false;
    this.mouseAimHeld = false;
    this.setPaused(true);
    this.sound.playUiClick(620);
    this.callbacks.onNpcDialogueRequested(dialogue);
  }

  public endNpcDialogue() {
    this.pedestrians.endDialogue();
    this.setPaused(false);
    this.emitHudTelemetry();
  }

  public enterOrExitShop(shopId: string, entering: boolean) {
    if (this.sceneMode !== 'driving' || this.paused || this.controlMode !== 'on_foot') return;
    const pose = this.shops.getStepInsideOrOutsidePose(shopId, entering);
    if (!pose) return;
    const floorY = this.shops.getFloorHeightAt(pose.x, pose.z);
    this.character.placeAt(pose.x, pose.z, pose.yaw, floorY);
    this.cameraRig.snapToPlayer(
      this.character.x,
      this.character.y,
      this.character.z,
      pose.yaw,
      this.onFootCameraMode === 'first_person'
    );
    this.sound.playShopDoorChime(true);
    this.currentInsideShop = this.shops.getInsideShopSummary(this.character.x, this.character.z);
    this.currentShopInteraction = this.shops.getInteractionState(this.character.x, this.character.z, true);
    this.showNotification(entering ? 'Entered Shop' : 'Exited onto Street');
    this.emitHudTelemetry();
  }

  public exitShopToCity(shopId?: string) {
    const targetShopId = shopId || this.currentInsideShop?.id;
    this.setPaused(false);
    if (!targetShopId) {
      this.emitHudTelemetry();
      return;
    }
    const pose = this.shops.getStepInsideOrOutsidePose(targetShopId, false);
    if (!pose) {
      this.emitHudTelemetry();
      return;
    }
    this.controlMode = 'on_foot';
    this.character.setVisible(true);
    this.character.setFirstPersonHidden(this.onFootCameraMode === 'first_person');
    this.playerRig.setRiderVisible?.(false);
    const floorY = this.shops.getFloorHeightAt(pose.x, pose.z);
    this.character.placeAt(pose.x, pose.z, pose.yaw, floorY);
    this.cameraRig.snapToPlayer(
      this.character.x,
      this.character.y,
      this.character.z,
      pose.yaw,
      this.onFootCameraMode === 'first_person'
    );
    this.sound.playShopDoorChime(true);
    this.currentInsideShop = this.shops.getInsideShopSummary(this.character.x, this.character.z);
    this.currentShopInteraction = this.shops.getInteractionState(this.character.x, this.character.z, true);
    this.showNotification('Exited to Solis City');
    this.emitHudTelemetry();
  }

  public applyShopPurchaseEffect(shopId: string, item: ShopItem): number {
    if (item.effectType === 'heal') {
      this.character.heal(item.effectValue);
      if (item.id === 'item_protein_pack') {
        this.character.grantStaminaBoost(60, 0);
      }
    } else if (item.effectType === 'stamina') {
      this.character.grantStaminaBoost(100, item.id === 'item_espresso' ? 45 : 20);
      if (item.effectValue > 100) {
        this.character.heal(item.effectValue - 100);
      }
    } else if (item.effectType === 'armor') {
      const nextArmor =
        item.effectValue >= 100 ? 100 : Math.min(100, this.character.armor + item.effectValue);
      this.character.setArmor(nextArmor);
    } else if (item.effectType === 'nitro') {
      this.playerPhysics.nitro = 100;
    } else if (item.effectType === 'wanted_clear') {
      const nextStars = Math.max(0, this.police.wantedLevel - item.effectValue);
      this.police.setWantedLevel(nextStars);
      if (nextStars === 0) {
        this.police.clearAll(false);
        this.sound.updatePoliceSiren(false, 999);
        this.sound.playWantedClearedChime();
        this.lastWantedLevelNotified = 0;
        this.activePoliceState = {
          ...this.activePoliceState,
          wantedLevel: 0,
          evading: false,
          evadeProgress: 0,
          bustedProgress: 0,
          alertText: 'WARRANT CLEARED · STANDING DOWN',
          evadeReason: 'heat_cleared',
          unitCount: 0,
          roadblockPositions: [],
        };
      } else {
        this.lastWantedLevelNotified = nextStars;
        this.activePoliceState = {
          ...this.activePoliceState,
          wantedLevel: nextStars,
          alertText: `DISPATCH: WANTED LEVEL ${nextStars} ★`,
        };
      }
    } else if (item.effectType === 'outfit' && item.outfitColor) {
      this.character.setOutfitColor(item.outfitColor);
    }
    this.shops.triggerPurchaseCelebration(shopId);
    this.sound.playPurchaseChime();
    this.showNotification(`Purchased ${item.name}`);
    this.emitHudTelemetry();
    return Math.round(this.character.armor);
  }

  public purchaseWeapon(shopId: string, weaponId: WeaponId) {
    const spec = WEAPON_SPECS[weaponId];
    const wasNew = !this.unlockedWeapons.has(weaponId);
    this.unlockedWeapons.add(weaponId);
    if (wasNew) {
      this.weaponAmmo[weaponId] = {
        mag: spec.magSize,
        reserve: spec.startingReserve,
      };
    }
    this.equippedWeaponId = weaponId;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.reloadAudioMask = 0;
    this.weaponSwapDuration = 0.24;
    this.weaponSwapTimer = 0.10;
    this.syncWeaponVisibility(0);
    this.shops.triggerPurchaseCelebration(shopId);
    this.sound.playPurchaseChime();
    this.sound.playWeaponActionSound('draw');
    this.showNotification(`Purchased & Equipped ${spec.name}`);
    this.emitWeaponsSavedState();
    this.emitHudTelemetry();
  }

  public purchaseWeaponAmmo(shopId: string, weaponId: WeaponId, amount: number) {
    const spec = WEAPON_SPECS[weaponId];
    const curr = this.weaponAmmo[weaponId];
    curr.reserve = Math.min(spec.maxReserve, curr.reserve + amount);
    this.shops.triggerPurchaseCelebration(shopId);
    this.sound.playPurchaseChime();
    this.sound.playWeaponPickup();
    this.showNotification(`+${amount} ${spec.shortName} Ammo Added`);
    this.emitWeaponsSavedState();
    this.emitHudTelemetry();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.emitHudTelemetry();
  }

  public setNavigationTarget(x: number, z: number, label: string) {
    this.navTarget = { x, z, label };
    this.showNotification(`GPS Route: ${label}`);
    this.emitHudTelemetry();
  }

  public clearNavigationTarget() {
    this.navTarget = null;
    this.emitHudTelemetry();
  }

  public teleportTo(x: number, z: number, yaw = 0) {
    this.clearActiveEvent();
    this.navTarget = null;
    if (this.controlMode === 'on_foot') {
      const floorY = this.homeEstate.getFloorHeightAt(x, z) ?? this.shops.getFloorHeightAt(x, z);
      this.character.placeAt(x, z, yaw, floorY);
      const zoneInfo = this.homeEstate.getInsideZoneAndRoom(x, z);
      this.currentInsideEstateZone = zoneInfo.zone;
      this.currentInsideEstateRoom = zoneInfo.room;
      this.currentEstateInteraction = this.homeEstate.getInteractionState(x, z);
      this.currentInsideShop = !this.currentInsideEstateZone
        ? this.shops.getInsideShopSummary(x, z)
        : null;
      this.currentShopInteraction = !this.currentInsideEstateZone
        ? this.shops.getInteractionState(x, z, true)
        : null;
      this.currentNpcInteraction =
        !this.currentInsideShop && !this.currentInsideEstateZone
          ? this.pedestrians.getNearestInteraction(x, z, this.completedStoryMissionIds)
          : null;
      this.updateIndoorCulling();
      this.cameraRig.snapToPlayer(
        this.character.x,
        this.character.y,
        this.character.z,
        yaw,
        this.onFootCameraMode === 'first_person'
      );
    } else {
      const floorY = this.homeEstate.getFloorHeightAt(x, z);
      this.playerPhysics.reset(x, z, yaw, floorY ?? undefined);
      const zoneInfo = this.homeEstate.getInsideZoneAndRoom(x, z);
      this.currentInsideEstateZone = zoneInfo.zone;
      this.currentInsideEstateRoom = zoneInfo.room;
      this.updateIndoorCulling();
      this.cameraRig.snapToCar(x, floorY ?? getGroundHeight(x, z), z, yaw);
    }
    this.showNotification('Fast Traveled');
    this.emitHudTelemetry();
  }

  public startFreeRoam() {
    this.clearActiveEvent();
    this.police.clearAll(false);
    this.lastWantedLevelNotified = 0;
    this.homeEstate.resetDoorsForSpawn();

    // Park active vehicle cleanly in its assigned Personal Garage bay
    const bay = this.homeEstate.getBayForCar(this.playerCar.id);
    this.vehicleOutsideGarage = false;
    this.playerPhysics.reset(bay.x, bay.z, bay.yaw, HOME_ESTATE_CONFIG.floorY);
    this.homeEstate.syncOwnedVehicles(
      this.garageSlots.length > 0 ? this.garageSlots : [this.playerCar.id],
      this.playerCar.id,
      this.favoriteCarIds,
      this.garageCustomizations,
      false,
      this.textures,
      this.isSoftwareGl
    );

    // Spawn player on foot inside their Luxury Modern House (GTA 5-style Home Spawn)
    this.controlMode = 'on_foot';
    const spawn = HOME_ESTATE_CONFIG.spawnPose;
    this.character.placeAt(spawn.x, spawn.z, spawn.yaw, HOME_ESTATE_CONFIG.floorY);
    this.character.setVisible(true);
    this.character.setFirstPersonHidden(this.onFootCameraMode === 'first_person');
    this.playerRig.setRiderVisible?.(false);

    this.currentInsideShop = null;
    this.currentShopInteraction = null;
    this.currentNpcInteraction = null;
    this.currentInsideEstateZone = 'house';
    this.currentInsideEstateRoom = 'Living Room';
    this.currentEstateInteraction = this.homeEstate.getInteractionState(spawn.x, spawn.z);

    this.paused = false;
    this.setSceneMode('driving');
    this.updateIndoorCulling(true);
    this.cameraRig.snapToPlayer(
      this.character.x,
      this.character.y,
      this.character.z,
      spawn.yaw,
      this.onFootCameraMode === 'first_person'
    );
    this.showNotification('Welcome Home · Walk to Personal Garage to Drive');
    this.emitSavedLocationSnapshot(true);
    this.emitHudTelemetry();
  }

  public continueFromSavedLocation(loc?: SavedPlayerLocation | null) {
    if (!loc) {
      this.startFreeRoam();
      return;
    }
    this.clearActiveEvent();
    this.police.clearAll(false);
    this.lastWantedLevelNotified = 0;
    this.homeEstate.resetDoorsForSpawn();

    const bay = this.homeEstate.getBayForCar(this.playerCar.id);
    const useOutsideCar = Boolean(loc.vehicleOutsideGarage);
    this.vehicleOutsideGarage = useOutsideCar;
    const carX = Number.isFinite(loc.carX) ? loc.carX : bay.x;
    const carZ = Number.isFinite(loc.carZ) ? loc.carZ : bay.z;
    const carYaw = Number.isFinite(loc.carYaw) ? loc.carYaw : bay.yaw;
    const carFloor = !useOutsideCar ? HOME_ESTATE_CONFIG.floorY : undefined;
    this.playerPhysics.reset(useOutsideCar ? carX : bay.x, useOutsideCar ? carZ : bay.z, useOutsideCar ? carYaw : bay.yaw, carFloor);

    this.homeEstate.syncOwnedVehicles(
      this.garageSlots.length > 0 ? this.garageSlots : [this.playerCar.id],
      this.playerCar.id,
      this.favoriteCarIds,
      this.garageCustomizations,
      useOutsideCar,
      this.textures,
      this.isSoftwareGl
    );

    const safePx = Number.isFinite(loc.x) ? loc.x : HOME_ESTATE_CONFIG.spawnPose.x;
    const safePz = Number.isFinite(loc.z) ? loc.z : HOME_ESTATE_CONFIG.spawnPose.z;
    const safeYaw = Number.isFinite(loc.yaw) ? loc.yaw : HOME_ESTATE_CONFIG.spawnPose.yaw;
    const safePy =
      loc.zone === 'house' || loc.zone === 'garage'
        ? HOME_ESTATE_CONFIG.floorY
        : Number.isFinite(loc.y)
        ? loc.y
        : undefined;

    this.controlMode = loc.controlMode === 'driving' ? 'driving' : 'on_foot';
    this.character.placeAt(safePx, safePz, safeYaw, safePy);
    this.character.setVisible(this.controlMode === 'on_foot');
    this.character.setFirstPersonHidden(this.controlMode === 'on_foot' && this.onFootCameraMode === 'first_person');
    this.playerRig.setRiderVisible?.(this.controlMode === 'driving');

    const zoneInfo = this.homeEstate.getInsideZoneAndRoom(safePx, safePz);
    this.currentInsideShop = null;
    this.currentShopInteraction = null;
    this.currentNpcInteraction = null;
    this.currentInsideEstateZone = zoneInfo.zone;
    this.currentInsideEstateRoom = zoneInfo.room;
    this.currentEstateInteraction =
      this.controlMode === 'on_foot' ? this.homeEstate.getInteractionState(safePx, safePz) : null;

    this.paused = false;
    this.setSceneMode('driving');
    this.updateIndoorCulling(true);
    if (this.controlMode === 'driving') {
      this.cameraRig.snapToCar(this.playerPhysics.x, this.playerPhysics.y, this.playerPhysics.z, this.playerPhysics.yaw);
    } else {
      this.cameraRig.snapToPlayer(
        this.character.x,
        this.character.y,
        this.character.z,
        this.character.yaw,
        this.onFootCameraMode === 'first_person'
      );
    }
    const zoneLabel =
      zoneInfo.zone === 'house'
        ? 'Luxury House'
        : zoneInfo.zone === 'garage'
        ? 'Personal Garage'
        : 'Solis City';
    this.showNotification(`Resumed in ${zoneLabel}`);
    this.emitSavedLocationSnapshot(true);
    this.emitHudTelemetry();
  }

  public restartSession() {
    if (this.activeEvent) {
      this.startEvent(this.activeEvent.id);
      return;
    }
    if (this.activeStoryMission) {
      this.startStoryMission(this.activeStoryMission.id);
      return;
    }
    this.police.clearAll(false);
    this.lastWantedLevelNotified = 0;
    this.activePoliceState = {
      ...this.activePoliceState,
      wantedLevel: 0,
      evading: false,
      evadeProgress: 0,
      bustedProgress: 0,
      alertText: null,
      evadeReason: null,
      unitCount: 0,
      positions: [],
      roadblockPositions: [],
      officerPositions: [],
    };
    this.character.heal(100);
    this.character.grantStaminaBoost(100, 0);
    this.playerPhysics.nitro = 100;
    this.startFreeRoam();
    this.showNotification('Returned Home · Session Restarted');
  }

  public returnToMainMenu() {
    this.clearActiveEvent();
    this.abandonStoryMission();
    this.police.clearAll(false);
    this.lastWantedLevelNotified = 0;
    this.currentInsideShop = null;
    this.currentShopInteraction = null;
    this.currentInsideEstateZone = null;
    this.currentInsideEstateRoom = null;
    this.currentEstateInteraction = null;
    this.currentNpcInteraction = null;
    this.controlMode = 'driving';
    this.character.setFirstPersonHidden(false);
    this.character.setVisible(false);
    this.playerRig.setRiderVisible?.(false);
    this.setPaused(false);
    this.setSceneMode('title');
    this.emitHudTelemetry();
  }

  public startStoryMission(missionId: string) {
    const mission = STORY_MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    this.clearActiveEvent();
    this.navTarget = null;
    this.activeStoryMission = mission;
    this.storyStageIndex = 0;
    this.storyElapsedSec = 0;
    const firstStage = mission.stages[0];
    this.updateMissionBeacon();
    if (firstStage?.targetWantedLevel) {
      this.police.setWantedLevel(firstStage.targetWantedLevel);
      this.lastWantedLevelNotified = firstStage.targetWantedLevel;
      this.activePoliceState = {
        ...this.activePoliceState,
        wantedLevel: firstStage.targetWantedLevel,
        evading: false,
        evadeProgress: 0,
        bustedProgress: 0,
        alertText: `DISPATCH: WANTED LEVEL ${firstStage.targetWantedLevel} ★`,
        unitCount: Math.max(1, this.activePoliceState.unitCount),
      };
    }
    this.paused = false;
    this.setSceneMode('driving');
    this.sound.playCountdownBeep(true);
    this.showNotification(`Mission Started: ${mission.title}`);
    this.emitHudTelemetry();
  }

  public abandonStoryMission() {
    if (!this.activeStoryMission) return;
    this.activeStoryMission = null;
    this.storyStageIndex = 0;
    this.storyElapsedSec = 0;
    this.missionBeaconMesh.visible = false;
    this.emitHudTelemetry();
  }

  private updateMissionBeacon() {
    if (!this.activeStoryMission) {
      this.missionBeaconMesh.visible = false;
      return;
    }
    const stage = this.activeStoryMission.stages[this.storyStageIndex];
    if (!stage || stage.type === 'evade') {
      this.missionBeaconMesh.visible = false;
      return;
    }
    const gy = getGroundHeight(stage.x, stage.z);
    this.missionBeaconMesh.position.set(stage.x, gy + 12, stage.z);
    this.missionBeaconMat.color.setHex(stage.type === 'deliver' ? 0xf59e0b : 0x38bdf8);
    this.missionBeaconMesh.visible = true;
  }

  public toggleVehicleExitEnter() {
    if (this.sceneMode !== 'driving' || this.paused) return;
    if (this.activeEvent) {
      this.showNotification('Cannot exit vehicle during a race event');
      return;
    }

    if (this.controlMode === 'driving') {
      // Step out onto street or garage bay floor beside driver side
      const rx = Math.cos(this.playerPhysics.yaw);
      const rz = -Math.sin(this.playerPhysics.yaw);
      const rawExitX = this.playerPhysics.x + rx * (this.playerCar.vehicleType === 'motorcycle' ? 1.15 : 1.75);
      const rawExitZ = this.playerPhysics.z + rz * (this.playerCar.vehicleType === 'motorcycle' ? 1.15 : 1.75);
      const clampedExit = this.homeEstate.resolveOnFootMovement(rawExitX, rawExitZ, 0, 0, 0.45);
      const exitX = clampedExit.x;
      const exitZ = clampedExit.z;
      const exitFloorY =
        this.homeEstate.getFloorHeightAt(exitX, exitZ) ?? this.shops.getFloorHeightAt(exitX, exitZ);

      this.playerPhysics.vx = 0;
      this.playerPhysics.vz = 0;
      this.playerPhysics.speedKmh = 0;
      this.playerPhysics.gear = 'N';
      this.playerRig.setRiderVisible?.(false);

      this.controlMode = 'on_foot';
      this.sound.setDrivingActive(false);
      this.character.placeAt(exitX, exitZ, this.playerPhysics.yaw, exitFloorY);
      this.character.setVisible(true);
      this.character.setFirstPersonHidden(this.onFootCameraMode === 'first_person');
      const zoneInfo = this.homeEstate.getInsideZoneAndRoom(exitX, exitZ);
      this.currentInsideEstateZone = zoneInfo.zone;
      this.currentInsideEstateRoom = zoneInfo.room;
      this.currentEstateInteraction = this.homeEstate.getInteractionState(exitX, exitZ);
      this.cameraRig.snapToPlayer(
        this.character.x,
        this.character.y,
        this.character.z,
        this.playerPhysics.yaw,
        this.onFootCameraMode === 'first_person'
      );
      this.sound.playVehicleDoor(false);
      this.showNotification(`Exited ${this.playerCar.name}`);
      this.emitSavedLocationSnapshot();
      this.emitHudTelemetry();
      return;
    }

    // On foot: block entering vehicles from inside a shop or inside house rooms (walk into garage first!)
    if (this.shops.getInsideShop(this.character.x, this.character.z)) {
      this.showNotification('Exit shop first to enter a vehicle');
      return;
    }
    if (this.homeEstate.isInsideHouse(this.character.x, this.character.z)) {
      this.showNotification('Walk into your Personal Garage or step outside to enter a vehicle');
      return;
    }

    // Inside Personal Garage: allow entering ANY parked vehicle across the 8 bays OR active bay vehicle
    if (this.homeEstate.isInsideGarage(this.character.x, this.character.z)) {
      const distToOwn = Math.hypot(
        this.playerPhysics.x - this.character.x,
        this.playerPhysics.z - this.character.z
      );
      const nearBayCar = this.homeEstate.getNearbyBayCar(this.character.x, this.character.z, 3.8);
      if (nearBayCar) {
        const bay = HOME_ESTATE_CONFIG.garageBays[nearBayCar.bayIndex];
        const bayDist = Math.hypot(bay.x - this.character.x, bay.z - this.character.z);
        if (!this.homeEstate.isInsideGarage(this.playerPhysics.x, this.playerPhysics.z) || bayDist < distToOwn) {
          const spec = CAR_CATALOG.find((c) => c.id === nearBayCar.carId);
          if (spec) {
            const custom = this.garageCustomizations[spec.id] || createDefaultCustomization(spec);
            this.callbacks.onSelectGarageCar?.(spec.id);
            this.selectOrEnterGarageCar(spec.id, custom, true);
            return;
          }
        }
      }
      if (distToOwn <= 4.4 && this.homeEstate.isInsideGarage(this.playerPhysics.x, this.playerPhysics.z)) {
        this.controlMode = 'driving';
        this.character.setFirstPersonHidden(false);
        this.character.setVisible(false);
        this.playerRig.setRiderVisible?.(true);
        this.cameraRig.snapToCar(this.playerPhysics.x, this.playerPhysics.y, this.playerPhysics.z, this.playerPhysics.yaw);
        this.sound.playVehicleDoor(true);
        this.sound.setDrivingActive(true);
        this.showNotification(`Entered ${this.playerCar.name}`);
        this.emitSavedLocationSnapshot();
        this.emitHudTelemetry();
        return;
      }
    }

    // On foot outside: check distance to owned/parked playerRig OR nearby traffic/world vehicle
    const distToOwn = Math.hypot(
      this.playerPhysics.x - this.character.x,
      this.playerPhysics.z - this.character.z
    );
    const nearbyTraffic = this.traffic.findNearestEnterable(this.character.x, this.character.z, 4.8);

    if (distToOwn <= 4.4 && (!nearbyTraffic || distToOwn <= Math.hypot(nearbyTraffic.x - this.character.x, nearbyTraffic.z - this.character.z))) {
      this.controlMode = 'driving';
      this.character.setFirstPersonHidden(false);
      this.character.setVisible(false);
      this.playerRig.setRiderVisible?.(true);
      this.cameraRig.snapToCar(this.playerPhysics.x, this.playerPhysics.y, this.playerPhysics.z, this.playerPhysics.yaw);
      this.sound.playVehicleDoor(true);
      this.sound.setDrivingActive(true);
      this.showNotification(`Entered ${this.playerCar.name}`);
      this.emitSavedLocationSnapshot();
      this.emitHudTelemetry();
      return;
    }

    if (nearbyTraffic) {
      const stolen = this.traffic.takeVehicle(nearbyTraffic.id);
      if (stolen) {
        // Leave previous active vehicle parked where it stood
        this.traffic.addParkedVehicle(
          `left_${Date.now()}`,
          this.playerCar.id,
          this.playerCar.name,
          this.playerCar.vehicleType === 'motorcycle' ? 'motorcycle' : 'car',
          'parked',
          this.playerPhysics.x,
          this.playerPhysics.z,
          this.playerPhysics.yaw,
          this.playerCustom.paintColor
        );

        const nextSpec = CAR_CATALOG.find((c) => c.id === stolen.carSpecId) || CAR_CATALOG[0];
        const nextCustom = {
          ...createDefaultCustomization(nextSpec),
          paintColor: stolen.paintHex,
        };
        this.controlMode = 'driving';
        this.vehicleOutsideGarage = true;
        this.character.setFirstPersonHidden(false);
        this.character.setVisible(false);
        this.playerPhysics.reset(stolen.x, stolen.z, stolen.yaw);
        this.setCarAndCustomization(nextSpec, nextCustom);
        this.playerRig.setRiderVisible?.(true);
        this.cameraRig.snapToCar(stolen.x, this.playerPhysics.y, stolen.z, stolen.yaw);
        this.sound.playVehicleDoor(true);
        this.sound.setDrivingActive(true);

        if (stolen.occupied) {
          this.police.reportCrime(
            'vehicle_theft',
            stolen.x,
            stolen.z,
            125,
            1,
            'Vehicle Hijack Reported',
            true
          );
          this.pedestrians.alertNearby(stolen.x, stolen.z, 26);
          this.showNotification(`Hijacked ${nextSpec.name} · Police Alerted!`);
        } else {
          const spottedTheft = this.police.reportCrime(
            'vehicle_theft',
            stolen.x,
            stolen.z,
            90,
            1,
            'Stolen Vehicle Spotted Near Patrol',
            false
          );
          this.showNotification(
            spottedTheft ? `Stole ${nextSpec.name} · Patrol Spotted!` : `Entered ${nextSpec.name}`
          );
        }
        this.emitHudTelemetry();
      }
    }
  }

  private pickRivalCarIndices(ev: RaceEvent): number[] {
    const preferred: number[] = [];
    const fallback: number[] = [];
    CAR_CATALOG.forEach((c, idx) => {
      if (c.id === this.playerCar.id) return;
      if (ev.mode === 'offroad') {
        if (c.category === 'Off-Road' || c.category === 'SUV') preferred.push(idx);
      } else if (c.category === ev.recommendedCategory) {
        preferred.push(idx);
      } else if (
        ev.recommendedCategory === 'Hypercar' &&
        (c.category === 'Supercar' || c.category === 'Racing')
      ) {
        fallback.push(idx);
      } else if (
        (ev.recommendedCategory === 'Sports' || ev.recommendedCategory === 'Muscle') &&
        (c.category === 'Sports' || c.category === 'Muscle' || c.category === 'Supercar')
      ) {
        fallback.push(idx);
      } else if (c.category !== 'Off-Road') {
        fallback.push(idx);
      }
    });
    const pool = preferred.length >= ev.opponentsCount ? preferred : [...preferred, ...fallback];
    const indices: number[] = [];
    for (let i = 0; i < ev.opponentsCount; i++) {
      indices.push(pool.length > 0 ? pool[(i * 2) % pool.length] : (i * 3 + 4) % CAR_CATALOG.length);
    }
    return indices;
  }

  public startEvent(eventId: string) {
    const ev = RACE_EVENTS.find((e) => e.id === eventId);
    if (!ev) return;

    this.clearActiveEvent();
    this.abandonStoryMission();
    this.controlMode = 'driving';
    this.character.setVisible(false);
    this.playerRig.setRiderVisible?.(true);
    this.police.clearAll(false);
    this.lastWantedLevelNotified = 0;
    this.activePoliceState = {
      wantedLevel: 0,
      evading: false,
      evadeProgress: 0,
      bustedProgress: 0,
      nearestDistanceM: 999,
      alertText: null,
      evadeReason: null,
      unitCount: 0,
      positions: [],
      roadblockPositions: [],
      officerPositions: [],
    };
    this.sound.updatePoliceSiren(false, 999);
    this.pedestrians.setEnabled(false);

    this.navTarget = null;
    this.activeEvent = ev;
    this.traffic.setEnabled(false);
    this.skidmarks.clear();
    this.prevSkidValid = false;
    this.wrongWayTimer = 0;
    this.raceState = 'countdown';
    this.countdownTimer = 3.4;
    this.lastCountdownInt = 4;
    this.raceElapsed = 0;
    this.playerWaypointIdx = 1;
    this.playerLap = 1;
    this.totalEventDriftPoints = 0;
    this.currentDriftPoints = 0;

    if (ev.timeOfDay || ev.weather) {
      const tod: TimeOfDay = ev.timeOfDay || this.settings.timeOfDay;
      const wth: WeatherType = ev.weather || this.settings.weather;
      this.env.applyAtmosphere(tod, wth, this.scene);
      const isWet = wth === 'rain' || wth === 'heavy_rain';
      this.world.setWetness(isWet);
      this.playerRig.setWetness(isWet);
      this.world.updateLighting(this.playerPhysics.x, this.playerPhysics.z, this.isStreetLightsOn());
      this.syncEnvironmentReflection();
    }

    const p0 = ev.waypoints[0];
    const p1 = ev.waypoints[1];
    const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    this.playerPhysics.reset(p0.x, p0.z, yaw);
    this.playerPhysics.nitro = 100;
    this.cameraRig.snapToCar(this.playerPhysics.x, this.playerPhysics.y, this.playerPhysics.z, yaw);

    const rivalPaints = ['#38bdf8', '#a855f7', '#10b981', '#f97316'];
    const rivalNames = ['V. Rossi', 'K. Tanaka', 'M. Lindqvist', 'D. Vance'];
    const rivalCarIndices = this.pickRivalCarIndices(ev);
    for (let i = 0; i < ev.opponentsCount; i++) {
      const ai = new AIOpponent(
        `ai_${i}`,
        rivalNames[i % rivalNames.length],
        rivalCarIndices[i],
        rivalPaints[i % rivalPaints.length],
        i % 2 === 0 ? -3.4 : 3.4,
        this.settings.aiDifficulty
      );
      ai.resetToTrack(ev.waypoints, 0, i % 2 === 0 ? -3.4 : 3.4, 5 + i * 4.5);
      const rig = buildCarMesh(
        ai.car,
        ai.custom,
        this.textures.contactShadowMap,
        false,
        this.isSoftwareGl,
        this.textures.carbonMap,
        this.textures.carPaintFlakeNormalMap
      );
      const activeWth = ev.weather || this.settings.weather;
      rig.setWetness(activeWth === 'rain' || activeWth === 'heavy_rain');
      rig.setRiderVisible?.(true);
      this.scene.add(rig.root);
      this.syncRigTransform(rig, ai.physics, 0, 0, 0, 0);
      this.aiOpponents.push(ai);
      this.aiRigs.push(rig);
    }

    this.updateCheckpointMarker();
    this.paused = false;
    this.setSceneMode('driving');
    this.showNotification(`${ev.title} — Get Ready!`);
    this.emitHudTelemetry();
  }

  public clearActiveEvent() {
    this.activeEvent = null;
    this.raceState = 'roaming';
    this.wrongWayTimer = 0;
    this.checkpointGroup.visible = false;
    this.nextCheckpointBeacon.visible = false;
    this.traffic.setEnabled(true);
    for (const rig of this.aiRigs) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.aiOpponents = [];
    this.aiRigs = [];
    this.emitHudTelemetry();
  }

  public showNotification(text: string) {
    this.notificationText = text;
    this.notificationTimer = 3.2;
  }

  public rotateGarageView(deltaX: number, deltaY = 0) {
    this.cameraRig.rotateGarage(deltaX, deltaY);
  }

  private updateCheckpointMarker() {
    if (!this.activeEvent) {
      this.checkpointGroup.visible = false;
      this.nextCheckpointBeacon.visible = false;
      return;
    }
    const len = this.activeEvent.waypoints.length;
    const wp = this.activeEvent.waypoints[this.playerWaypointIdx % len];
    const nextIdx = (this.playerWaypointIdx + 1) % len;
    const nextWp = this.activeEvent.waypoints[nextIdx];
    const gy = getGroundHeight(wp.x, wp.z);
    const gateYaw = Math.atan2(nextWp.x - wp.x, nextWp.z - wp.z);

    this.checkpointGroup.position.set(wp.x, gy, wp.z);
    this.checkpointGroup.rotation.y = gateYaw;
    const widthScale = Math.max(0.85, (wp.width || 22) / 21);
    this.checkpointGroup.scale.set(widthScale, 1, 1);

    const isFinal = this.activeEvent.isLoop
      ? this.playerLap >= this.activeEvent.laps && this.playerWaypointIdx === 0
      : this.playerWaypointIdx === len - 1;

    this.checkpointMat.color.setHex(isFinal ? 0x10b981 : 0xf59e0b);
    this.checkpointPylonMat.emissive.setHex(isFinal ? 0x10b981 : 0xf59e0b);
    this.checkpointRingMesh.visible = !isFinal;
    this.finishBannerMesh.visible = isFinal;
    this.finishStripMesh.visible = isFinal;
    this.checkpointGroup.visible = true;

    // Look-ahead preview ring at subsequent waypoint
    if (!isFinal && (this.activeEvent.isLoop || this.playerWaypointIdx + 1 < len)) {
      const lookGy = getGroundHeight(nextWp.x, nextWp.z);
      const afterWp = this.activeEvent.waypoints[(nextIdx + 1) % len];
      this.nextCheckpointBeacon.position.set(nextWp.x, lookGy + 4.4, nextWp.z);
      this.nextCheckpointBeacon.rotation.y = Math.atan2(afterWp.x - nextWp.x, afterWp.z - nextWp.z);
      this.nextCheckpointBeacon.visible = true;
    } else {
      this.nextCheckpointBeacon.visible = false;
    }
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    }
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 16);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } catch {
      this.frameId = window.setTimeout(cb, 16);
    }
  }

  private tick() {
    if (this.disposed) return;
    this.frameId = 0;
    const now = performance.now();
    const rawDtMs = now - this.lastTime;
    const rawDt = rawDtMs / 1000;
    this.lastTime = now;

    if (this.renderSuppressed) {
      this.scheduleNextTick();
      return;
    }

    const tickStartMs = now;
    const clampedSimDt = Math.min(Math.max(rawDt, 0.001), this.isSoftwareGl ? 0.32 : 0.12);
    const dt = Math.min(clampedSimDt, 0.05);
    this.indicatorClock += clampedSimDt;

    if (!this.isSoftwareGl && !this.paused && this.settings.graphicsQuality === 'auto' && rawDt > 0) {
      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length >= 45) {
        const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
        this.fpsSamples = [];
        if (now - this.lastAutoSwitchTime > 4500) {
          const order: Array<Exclude<GraphicsQuality, 'auto' | 'custom'>> = ['low', 'medium', 'high', 'ultra'];
          const idx = order.indexOf(this.autoQualityTier);
          const minFloor = this.deviceCapabilities.isMobile ? 29 : idx >= 2 ? 42 : 31;
          if (avg < minFloor) {
            if (this.dynamicResolutionScale > 0.74) {
              this.dynamicResolutionScale = this.dynamicResolutionScale > 0.88 ? 0.85 : 0.72;
              this.lastAutoSwitchTime = now;
              this.updateRendererResolution();
            } else if (idx > 0) {
              this.autoQualityTier = order[idx - 1];
              this.dynamicResolutionScale = 0.9;
              this.lastAutoSwitchTime = now;
              this.applySettings(this.settings);
            }
          } else if (avg > 56 && now - this.lastAutoSwitchTime > 7000) {
            if (this.dynamicResolutionScale < 0.98) {
              this.dynamicResolutionScale = this.dynamicResolutionScale < 0.8 ? 0.85 : 1.0;
              this.lastAutoSwitchTime = now;
              this.updateRendererResolution();
            } else if (idx < order.length - 1 && idx < order.indexOf(this.deviceCapabilities.recommendedQuality)) {
              this.autoQualityTier = order[idx + 1];
              this.lastAutoSwitchTime = now;
              this.applySettings(this.settings);
            }
          }
        }
      }
    }

    if (this.sceneMode === 'driving') {
      if (this.input.consumeAction('pause')) {
        if (!this.paused) {
          this.mouseFireHeld = false;
          this.mouseAimHeld = false;
          this.callbacks.onPauseRequested();
        }
      }
      if (!this.paused) {
        if (this.input.consumeAction('enterExit')) {
          this.mouseFireHeld = false;
          this.mouseAimHeld = false;
          this.keyAimToggled = false;
          this.toggleVehicleExitEnter();
        }
        if (this.input.consumeAction('interact')) {
          this.interactNearest();
        }
        if (this.input.consumeAction('horn') && this.controlMode === 'driving') {
          this.sound.playHorn();
          this.pedestrians.reactToHorn(this.playerPhysics.x, this.playerPhysics.z, 26);
        }
        if (this.input.consumeAction('camera')) {
          this.cycleCamera();
        }
        if (this.input.consumeAction('headlights')) {
          this.headlightsManualOverride = !(this.headlightsManualOverride ?? this.env.isNightOrDark);
        }
        if (this.controlMode === 'on_foot') {
          if (this.input.consumeAction('weaponWheel')) {
            this.mouseFireHeld = false;
            this.mouseAimHeld = false;
            this.input.clearInputs();
            this.callbacks.onWeaponWheelRequested();
          }
          if (this.input.consumeAction('reload')) {
            this.startReload();
          }
          if (this.input.consumeAction('aimToggle')) {
            this.toggleAimMode();
          }
          if (this.input.consumeAction('slot1')) this.equipWeapon('pistol');
          if (this.input.consumeAction('slot2')) this.equipWeapon('shotgun');
          if (this.input.consumeAction('slot3')) this.equipWeapon('assault_rifle');
          if (this.input.consumeAction('slot4')) this.equipWeapon('sniper_rifle');
          if (this.input.consumeAction('holster')) this.equipWeapon(null);
          if (this.input.consumeAction('nextWeapon')) this.cycleWeapon(1);
          if (this.input.consumeAction('prevWeapon')) this.cycleWeapon(-1);
        } else {
          // Consume unused combat actions while driving
          this.input.consumeAction('weaponWheel');
          if (this.input.consumeAction('reload')) {
            this.playerPhysics.reset(this.playerPhysics.x, this.playerPhysics.z, this.playerPhysics.yaw);
            this.showNotification('Vehicle Reset');
            this.emitHudTelemetry();
          }
          this.input.consumeAction('aimToggle');
          this.input.consumeAction('slot1');
          this.input.consumeAction('slot2');
          this.input.consumeAction('slot3');
          this.input.consumeAction('slot4');
          this.input.consumeAction('holster');
          this.input.consumeAction('nextWeapon');
          this.input.consumeAction('prevWeapon');
        }
        if (this.input.consumeAction('reset')) {
          if (this.controlMode === 'on_foot') {
            this.character.placeAt(0, -34, 0);
            this.cameraRig.snapToPlayer(
              0,
              this.character.y,
              -34,
              0,
              this.onFootCameraMode === 'first_person'
            );
            this.showNotification('Returned to Solis Plaza');
          } else {
            this.playerPhysics.reset(this.playerPhysics.x, this.playerPhysics.z, this.playerPhysics.yaw);
            this.showNotification('Vehicle Reset');
          }
          this.emitHudTelemetry();
        }
      }
    }

    if (this.sceneMode === 'title') {
      this.cameraRig.updateTitlePan(
        this.camera,
        dt,
        this.playerPhysics.x,
        this.playerPhysics.y,
        this.playerPhysics.z
      );
      this.env.update(
        dt,
        this.playerPhysics.x,
        this.playerPhysics.y,
        this.playerPhysics.z,
        false,
        this.scene
      );
      this.world.updateLighting(this.playerPhysics.x, this.playerPhysics.z, this.isStreetLightsOn());
    } else if (this.sceneMode === 'garage') {
      if (this.garageTurntableSpin) {
        this.garageTurntableYaw += dt * 0.22;
        this.showroom.update(dt);
      }
      this.playerRig.root.rotation.y = this.garageTurntableYaw;
      this.cameraRig.updateGarageOrbit(
        this.camera,
        dt,
        this.showroom.turntablePos.x,
        this.showroom.turntablePos.y,
        this.showroom.turntablePos.z
      );
    } else if (this.sceneMode === 'driving') {
      if (!this.paused) {
        const substeps = Math.max(1, Math.ceil(clampedSimDt / 0.033));
        const subDt = clampedSimDt / substeps;
        for (let s = 0; s < substeps; s++) {
          this.stepPhysicsSubstep(subDt);
          if (this.paused || this.sceneMode !== 'driving') break;
        }
        if (!this.paused && this.sceneMode === 'driving') {
          this.stepFrameSimulation(clampedSimDt);
        }
      } else {
        if (!this.isIndoorCulled) {
          const pausedX = this.controlMode === 'on_foot' ? this.character.x : this.playerPhysics.x;
          const pausedZ = this.controlMode === 'on_foot' ? this.character.z : this.playerPhysics.z;
          this.shops.updatePausedVisuals(clampedSimDt, pausedX, pausedZ);
          if (!this.activeEvent) {
            this.pedestrians.updateWhenPaused(
              clampedSimDt,
              pausedX,
              pausedZ,
              this.completedStoryMissionIds
            );
          }
        }
      }
      if (!this.isIndoorCulled) {
        const focusX = this.controlMode === 'on_foot' ? this.character.x : this.playerPhysics.x;
        const focusZ = this.controlMode === 'on_foot' ? this.character.z : this.playerPhysics.z;
        this.world.updateLighting(focusX, focusZ, this.isStreetLightsOn(), clampedSimDt);
      }

      if (this.controlMode === 'on_foot') {
        const aimingNow = this.isCurrentlyAiming();
        const activeSpec = this.equippedWeaponId ? WEAPON_SPECS[this.equippedWeaponId] : null;
        const isInsideEstate = Boolean(this.currentInsideEstateZone);
        const isInsideBuilding = Boolean(this.currentInsideShop) || isInsideEstate;
        this.character.setFirstPersonHidden(this.onFootCameraMode === 'first_person');
        this.cameraRig.updateOnFoot(
          this.camera,
          clampedSimDt,
          this.character.x,
          this.character.y,
          this.character.z,
          this.character.speedMs,
          this.world.colliders,
          {
            isFirstPerson: this.onFootCameraMode === 'first_person',
            isInsideShop: isInsideBuilding,
            isAiming: aimingNow,
            aimFov: activeSpec?.adsFov ?? 52,
            tpsAimDist: activeSpec?.tpsAdsDist ?? 2.45,
            clampInsideShop: (pos) =>
              isInsideEstate
                ? this.homeEstate.clampCameraToInterior(this.character.x, this.character.z, pos)
                : this.shops.clampCameraToShopInterior(this.character.x, this.character.z, pos),
          }
        );
        this.syncWeaponVisibility(clampedSimDt);
      } else {
        this.fpViewmodelAnchor.visible = false;
        this.cameraRig.updateDriving(
          this.camera,
          clampedSimDt,
          this.cameraMode,
          this.playerPhysics.x,
          this.playerPhysics.y,
          this.playerPhysics.z,
          this.playerPhysics.yaw,
          this.playerPhysics.pitch,
          this.playerPhysics.speedKmh,
          this.playerPhysics.isBoosting,
          this.playerCar.dimensions.height,
          this.world.colliders
        );
      }
    }

    this.particles.update(clampedSimDt);

    if (
      this.presetShadowsEnabled &&
      !this.isIndoorCulled &&
      this.sceneMode !== 'garage' &&
      this.outdoorRevealStage >= 4
    ) {
      this.shadowUpdateCounter = (this.shadowUpdateCounter + 1) % 2;
      if (this.shadowUpdateCounter === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    const simEndMs = performance.now();
    const useComposer =
      Boolean(this.composer) &&
      !this.isSoftwareGl &&
      (this.bloomEnabled || this.aoEnabled || this.smaaEnabled);
    this.renderer.info.reset();
    if (useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    const renderEndMs = performance.now();

    if (!this.paused) {
      this.hudAccum += clampedSimDt;
      if (this.hudAccum >= 0.085) {
        this.hudAccum = 0;
        this.emitHudTelemetry();
      }
    }

    const tickEndMs = performance.now();
    const frameSimMs = simEndMs - tickStartMs;
    const frameRenderMs = renderEndMs - simEndMs;
    const frameCpuMs = tickEndMs - tickStartMs;

    this.perfFrameCount++;
    if (rawDtMs > this.perfMaxFrameMs && rawDtMs < 2000) {
      this.perfMaxFrameMs = rawDtMs;
    }
    this.perfSimMsAccum += frameSimMs;
    this.perfRenderMsAccum += frameRenderMs;
    this.perfCpuMsAccum += frameCpuMs;

    const perfWindowElapsed = tickEndMs - this.perfWindowStartMs;
    if (perfWindowElapsed >= 400 && this.perfFrameCount > 0) {
      const avgFps = (this.perfFrameCount * 1000) / perfWindowElapsed;
      const avgFrameMs = perfWindowElapsed / this.perfFrameCount;
      const avgCpuMs = this.perfCpuMsAccum / this.perfFrameCount;
      const avgSimMs = this.perfSimMsAccum / this.perfFrameCount;
      const avgRenderMs = this.perfRenderMsAccum / this.perfFrameCount;
      if (this.perfMonitorEnabled) {
        this.perfCachedObjectCount = this.countVisibleRenderables(this.scene);
      }
      this.lastPerfSnapshotInternalUpdate(
        avgFps,
        avgFrameMs,
        this.perfMaxFrameMs,
        avgCpuMs,
        avgSimMs,
        avgRenderMs,
        useComposer
      );
      this.perfWindowStartMs = tickEndMs;
      this.perfFrameCount = 0;
      this.perfMaxFrameMs = 0;
      this.perfSimMsAccum = 0;
      this.perfRenderMsAccum = 0;
      this.perfCpuMsAccum = 0;
    }

    this.scheduleNextTick();
  }

  private lastPerfSnapshotInternalUpdate(
    fps: number,
    frameTimeMs: number,
    maxFrameTimeMs: number,
    cpuUpdateMs: number,
    cpuSimMs: number,
    cpuRenderMs: number,
    usingComposer: boolean
  ) {
    this.perfLastSnapshot = this.buildPerfSnapshot(
      fps,
      frameTimeMs,
      maxFrameTimeMs,
      cpuUpdateMs,
      cpuSimMs,
      cpuRenderMs,
      usingComposer
    );
    if (this.perfMonitorEnabled) {
      this.callbacks.onPerfUpdate?.(this.perfLastSnapshot);
    }
  }

  private stepPhysicsSubstep(dt: number) {
    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) this.notificationText = null;
    }
    if (this.speedTrapCooldown > 0) this.speedTrapCooldown -= dt;

    let canMove = true;
    if (this.activeEvent && this.raceState === 'countdown') {
      canMove = false;
      this.countdownTimer -= dt;
      const ceilVal = Math.ceil(this.countdownTimer);
      if (ceilVal !== this.lastCountdownInt && ceilVal >= 1 && ceilVal <= 3) {
        this.lastCountdownInt = ceilVal;
        this.sound.playCountdownBeep(false);
      }
      if (this.countdownTimer <= 0) {
        this.raceState = 'racing';
        this.sound.playCountdownBeep(true);
        this.showNotification('GO!');
      }
    } else if (this.activeEvent && this.raceState === 'racing') {
      this.raceElapsed += dt;
      if (this.activeEvent.mode === 'drift' && this.activeEvent.targetTimeSec) {
        if (this.raceElapsed >= this.activeEvent.targetTimeSec) {
          this.finishActiveEvent();
        }
      }
    }

    const activeWeather = this.activeEvent?.weather || this.settings.weather;
    const headlightsOn = this.headlightsManualOverride ?? this.env.isNightOrDark;

    let px = this.playerPhysics.x;
    let pz = this.playerPhysics.z;

    if (this.controlMode === 'on_foot') {
      const jumpPressed = this.input.consumeAction('jump');
      const footInput = this.input.getOnFootInput();
      if (jumpPressed) footInput.jump = true;
      const estateFloorY = this.homeEstate.getFloorHeightAt(this.character.x, this.character.z);
      const shopFloorY = estateFloorY ?? this.shops.getFloorHeightAt(this.character.x, this.character.z);
      this.character.step(
        dt,
        footInput,
        this.cameraRig.getOnFootYaw(),
        this.world.colliders,
        shopFloorY,
        (x, z, vx, vz) => this.homeEstate.resolveOnFootMovement(x, z, vx, vz)
      );

      px = this.character.x;
      pz = this.character.z;
      this.distAccumMeters += this.character.speedMs * dt;
      if (this.playerRig.root.visible) {
        this.syncRigTransform(this.playerRig, this.playerPhysics, 0, headlightsOn ? 0.5 : 0, 0);
      }
    } else {
      const rawInput = this.input.getDriveInput();
      const lockToGrid = !canMove;
      const driveInput = lockToGrid
        ? { throttle: rawInput.throttle, brake: 0, steer: 0, handbrake: false, nitro: false }
        : rawInput;

      const prevX = this.playerPhysics.x;
      const prevZ = this.playerPhysics.z;

      this.playerPhysics.step(dt, driveInput, activeWeather, this.world.colliders, lockToGrid, {
        floorOverride: (x, z) => this.homeEstate.getFloorHeightAt(x, z),
        customCollider: (x, z, vx, vz, r) =>
          this.homeEstate.resolveVehicleMovement(x, z, vx, vz, r, this.playerCar.id),
      });

      const nextOutside = !this.homeEstate.isInsideGarage(this.playerPhysics.x, this.playerPhysics.z);
      if (nextOutside !== this.vehicleOutsideGarage) {
        this.vehicleOutsideGarage = nextOutside;
        this.homeEstate.syncOwnedVehicles(
          this.garageSlots,
          this.playerCar.id,
          this.favoriteCarIds,
          this.garageCustomizations,
          this.vehicleOutsideGarage,
          this.textures,
          this.isSoftwareGl
        );
        this.emitSavedLocationSnapshot(true);
      }

      // Exhaust deceleration backfire spark pop when lifting throttle at high RPM
      if (this.exhaustPopCooldown > 0) this.exhaustPopCooldown -= dt;
      if (
        !lockToGrid &&
        this.prevThrottleInput > 0.45 &&
        driveInput.throttle < 0.06 &&
        this.playerPhysics.rpm > this.playerPhysics.maxRpm * 0.72 &&
        this.exhaustPopCooldown <= 0
      ) {
        this.exhaustPopCooldown = 0.65;
        const fx = Math.sin(this.playerPhysics.yaw);
        const fz = Math.cos(this.playerPhysics.yaw);
        const halfL = this.playerCar.dimensions.length * 0.52;
        for (let i = 0; i < 3; i++) {
          this.particles.spawnSpark(
            this.playerPhysics.x - fx * halfL,
            this.playerPhysics.y + 0.32,
            this.playerPhysics.z - fz * halfL,
            -fx * 5 + (Math.random() - 0.5) * 2,
            0.5 + Math.random() * 1.2,
            -fz * 5 + (Math.random() - 0.5) * 2,
            1.0,
            0.58,
            0.18,
            0.22,
            0.6,
            0.15
          );
        }
      }
      this.prevThrottleInput = driveInput.throttle;

      px = this.playerPhysics.x;
      pz = this.playerPhysics.z;

      const movedMeters = Math.hypot(px - prevX, pz - prevZ);
      this.distAccumMeters += movedMeters;

      if (this.playerPhysics.isDrifting) {
        this.driftComboTimer = 2.0;
        const gain = (this.playerPhysics.speedKmh * 0.65 + this.playerPhysics.driftSlip * 120) * dt;
        this.currentDriftPoints += gain;
        this.driftMultiplier = Math.min(5, 1 + Math.floor(this.currentDriftPoints / 1200));
      } else if (this.driftComboTimer > 0) {
        this.driftComboTimer -= dt;
        if (this.driftComboTimer <= 0) {
          const banked = Math.round(this.currentDriftPoints * this.driftMultiplier);
          if (banked > 0) {
            this.totalEventDriftPoints += banked;
            this.callbacks.onDistanceTick(0, this.playerPhysics.speedKmh, banked);
          }
          this.currentDriftPoints = 0;
          this.driftMultiplier = 1;
        }
      }

      this.emitCarWheelParticles(this.playerPhysics, this.playerCar, activeWeather, false);
      this.updatePlayerSkidmarks();

      this.syncRigTransform(
        this.playerRig,
        this.playerPhysics,
        driveInput.brake,
        headlightsOn ? 1 : 0,
        driveInput.steer,
        driveInput.throttle
      );

      const rpmRatio = Math.min(1.02, Math.max(0, (this.playerPhysics.rpm - 900) / (this.playerPhysics.maxRpm - 900)));
      this.sound.updateTelemetry({
        rpmRatio,
        throttle: driveInput.throttle,
        brake: driveInput.brake,
        handbrake: driveInput.handbrake,
        steer: driveInput.steer,
        grounded: this.playerPhysics.grounded,
        gear: this.playerPhysics.gear,
        speedKmh: this.playerPhysics.speedKmh,
        driftSlip: this.playerPhysics.driftSlip,
        surface: this.playerPhysics.surface,
        weather: activeWeather,
        isBoosting: this.playerPhysics.isBoosting,
      });
    }

    if (this.activeEvent) {
      const carLocations = [{ x: px, z: pz }];
      for (const ai of this.aiOpponents) {
        carLocations.push({ x: ai.physics.x, z: ai.physics.z });
      }
      for (let i = 0; i < this.aiOpponents.length; i++) {
        const ai = this.aiOpponents[i];
        const others = carLocations.filter((_, idx) => idx !== i + 1);
        ai.step(
          dt,
          this.activeEvent.waypoints,
          this.activeEvent.isLoop,
          this.activeEvent.laps,
          activeWeather,
          this.world.colliders,
          others,
          this.raceState === 'racing' || this.raceState === 'finished',
          this.raceElapsed
        );
        this.resolveCarToCarCollision(this.playerPhysics, ai.physics);
      }

      for (let i = 0; i < this.aiOpponents.length; i++) {
        for (let j = i + 1; j < this.aiOpponents.length; j++) {
          this.resolveCarToCarCollision(this.aiOpponents[i].physics, this.aiOpponents[j].physics);
        }
      }

      for (let i = 0; i < this.aiOpponents.length; i++) {
        const ai = this.aiOpponents[i];
        this.syncRigTransform(
          this.aiRigs[i],
          ai.physics,
          ai.lastBrakeInput,
          headlightsOn ? 1 : 0,
          ai.lastSteerInput
        );
        this.emitCarWheelParticles(ai.physics, ai.car, activeWeather, true);
      }

      if (this.raceState === 'racing') {
        const len = this.activeEvent.waypoints.length;
        const wp = this.activeEvent.waypoints[this.playerWaypointIdx % len];
        const prevWp = this.activeEvent.waypoints[(this.playerWaypointIdx - 1 + len) % len];
        const distToWp = Math.hypot(wp.x - this.playerPhysics.x, wp.z - this.playerPhysics.z);

        const fx = Math.sin(this.playerPhysics.yaw);
        const fz = Math.cos(this.playerPhysics.yaw);
        const toWpLen = Math.max(1, distToWp);
        const forwardDot = (fx * (wp.x - this.playerPhysics.x) + fz * (wp.z - this.playerPhysics.z)) / toWpLen;
        if (this.playerPhysics.speedKmh > 25 && forwardDot < -0.45 && distToWp > 26) {
          this.wrongWayTimer += dt;
        } else {
          this.wrongWayTimer = Math.max(0, this.wrongWayTimer - dt * 2.5);
        }

        const segDx = wp.x - prevWp.x;
        const segDz = wp.z - prevWp.z;
        const segLen = Math.max(1, Math.hypot(segDx, segDz));
        const passedGate =
          distToWp < (wp.width || 22) * 1.65 &&
          ((this.playerPhysics.x - wp.x) * segDx + (this.playerPhysics.z - wp.z) * segDz) / segLen > -5;

        if (distToWp < Math.max(22, wp.width || 22) || passedGate) {
          this.sound.playUiClick(760);
          if (this.activeEvent.isLoop) {
            if (this.playerWaypointIdx === 0) {
              if (this.playerLap >= this.activeEvent.laps) {
                this.finishActiveEvent();
              } else {
                this.playerLap++;
                this.playerWaypointIdx = 1 % len;
                this.showNotification(
                  this.playerLap === this.activeEvent.laps
                    ? 'Final Lap!'
                    : `Lap ${this.playerLap} / ${this.activeEvent.laps}`
                );
              }
            } else {
              this.playerWaypointIdx = (this.playerWaypointIdx + 1) % len;
            }
          } else {
            if (this.playerWaypointIdx >= len - 1) {
              this.finishActiveEvent();
            } else {
              this.playerWaypointIdx++;
            }
          }
          this.updateCheckpointMarker();
        }
      }
    }
  }

  private stepFrameSimulation(dt: number) {
    const headlightsOn = this.headlightsManualOverride ?? this.env.isNightOrDark;
    const px = this.controlMode === 'on_foot' ? this.character.x : this.playerPhysics.x;
    const py = this.controlMode === 'on_foot' ? this.character.y : this.playerPhysics.y;
    const pz = this.controlMode === 'on_foot' ? this.character.z : this.playerPhysics.z;
    const pSpeedMs =
      this.controlMode === 'on_foot'
        ? this.character.speedMs
        : Math.hypot(this.playerPhysics.vx, this.playerPhysics.vz);
    const pSpeedKmh =
      this.controlMode === 'on_foot' ? pSpeedMs * 3.6 : this.playerPhysics.speedKmh;

    const zoneInfo = this.homeEstate.getInsideZoneAndRoom(px, pz);
    this.currentInsideEstateZone = zoneInfo.zone;
    this.currentInsideEstateRoom = zoneInfo.room;

    if (this.controlMode === 'on_foot') {
      this.currentEstateInteraction = this.homeEstate.getInteractionState(px, pz);
      this.currentInsideShop = !this.currentInsideEstateZone
        ? this.shops.getInsideShopSummary(px, pz)
        : null;
      this.currentShopInteraction = !this.currentInsideEstateZone
        ? this.shops.getInteractionState(px, pz, true)
        : null;
      this.currentNpcInteraction =
        !this.currentInsideShop && !this.currentInsideEstateZone
          ? this.pedestrians.getNearestInteraction(px, pz, this.completedStoryMissionIds)
          : null;

      this.stepOnFootCombat(dt, px, py, pz);

      const distToOwn = Math.hypot(this.playerPhysics.x - px, this.playerPhysics.z - pz);
      const nearBayCar =
        this.currentInsideEstateZone === 'garage'
          ? this.homeEstate.getNearbyBayCar(px, pz, 3.8)
          : null;
      const bayCarDist = nearBayCar
        ? Math.hypot(
            HOME_ESTATE_CONFIG.garageBays[nearBayCar.bayIndex].x - px,
            HOME_ESTATE_CONFIG.garageBays[nearBayCar.bayIndex].z - pz
          )
        : Infinity;
      const nearOther =
        this.currentInsideEstateZone || this.currentInsideShop
          ? null
          : this.traffic.findNearestEnterable(px, pz, 4.8);
      const otherDist = nearOther ? Math.hypot(nearOther.x - px, nearOther.z - pz) : Infinity;

      const blockedByHouseOrShop =
        Boolean(this.currentInsideShop) || this.currentInsideEstateZone === 'house';

      if (!blockedByHouseOrShop && nearBayCar && bayCarDist < distToOwn) {
        const spec = CAR_CATALOG.find((c) => c.id === nearBayCar.carId);
        this.nearbyVehiclePrompt = {
          id: `garage_bay_${nearBayCar.bayIndex}`,
          label: nearBayCar.carName,
          vehicleType: spec?.vehicleType === 'motorcycle' ? 'motorcycle' : 'car',
          source: 'owned',
          occupied: false,
        };
      } else if (!blockedByHouseOrShop && distToOwn <= 4.4 && distToOwn <= otherDist) {
        this.nearbyVehiclePrompt = {
          id: 'owned_player_rig',
          label: this.playerCar.name,
          vehicleType: this.playerCar.vehicleType === 'motorcycle' ? 'motorcycle' : 'car',
          source: 'owned',
          occupied: false,
        };
      } else if (!blockedByHouseOrShop && nearOther) {
        this.nearbyVehiclePrompt = {
          id: nearOther.id,
          label: nearOther.label,
          vehicleType: nearOther.vehicleType,
          source: nearOther.source,
          occupied: nearOther.occupied,
        };
      } else {
        this.nearbyVehiclePrompt = null;
      }
    } else {
      this.combat.update(dt, px, py, pz, this.camera);
      this.character.setCombatPose(false, false, 0, 0, 0);
      this.nearbyPickupLabel = null;
      this.nearbyVehiclePrompt = null;
      this.currentInsideShop = null;
      this.currentShopInteraction = null;
      this.currentNpcInteraction = null;
      this.currentEstateInteraction = null;
    }

    this.homeEstate.update(
      dt,
      px,
      pz,
      this.playerPhysics.x,
      this.playerPhysics.z,
      this.controlMode === 'driving',
      this.isStreetLightsOn()
    );
    this.updateIndoorCulling();

    if (!this.isIndoorCulled) {
      this.shops.update(dt, px, pz, this.controlMode === 'on_foot');
    }

    this.locationSaveTimer += dt;
    if (this.locationSaveTimer >= 2.5) {
      this.locationSaveTimer = 0;
      this.emitSavedLocationSnapshot();
    }

    if (this.distAccumMeters >= 200) {
      this.callbacks.onDistanceTick(this.distAccumMeters / 1000, pSpeedKmh, 0);
      this.distAccumMeters = 0;
    }

    if (!this.activeEvent) {
      // Free-roam ambient traffic vehicles (early-outs safely when culled indoors)
      const mobileTraffic =
        this.deviceCapabilities.isMobile || this.getEffectiveQualityTier() === 'low';
      const trafficCars = this.traffic.update(dt, px, pz, headlightsOn, {
        signalState: this.world.getTrafficSignalState(),
        playerVx: this.controlMode === 'driving' ? this.playerPhysics.vx : 0,
        playerVz: this.controlMode === 'driving' ? this.playerPhysics.vz : 0,
        isPlayerDriving: this.controlMode === 'driving',
        mobileOptimized: mobileTraffic,
        policePositions: this.activePoliceState.positions,
        roadblockPositions: this.activePoliceState.roadblockPositions,
        onHorn: (vClass, distM, pattern) =>
          this.sound.playTrafficHorn(vClass, distM, pattern),
      });
      if (this.controlMode === 'driving' && trafficCars.length > 0) {
        for (let i = 0; i < trafficCars.length; i++) {
          const tc = trafficCars[i];
          const dx = this.playerPhysics.x - tc.x;
          const dz = this.playerPhysics.z - tc.z;
          const distSq = dx * dx + dz * dz;
          const minDist = 1.25 + Math.max(tc.halfWidth, tc.halfLength * 0.56);
          if (distSq < minDist * minDist && distSq > 1e-4) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = minDist - dist;
            this.playerPhysics.x += nx * overlap;
            this.playerPhysics.z += nz * overlap;
            const rvx = this.playerPhysics.vx - tc.vx;
            const rvz = this.playerPhysics.vz - tc.vz;
            const vn = rvx * nx + rvz * nz;
            if (vn < 0) {
              const massFactor = Math.max(
                0.55,
                Math.min(1.55, (1.9 * tc.mass) / (1.0 + tc.mass))
              );
              const impulse = -1.15 * vn * massFactor;
              this.playerPhysics.vx += impulse * nx;
              this.playerPhysics.vz += impulse * nz;
              this.traffic.notifyCollisionImpact(tc.carIndex, Math.abs(vn));
              if (Math.abs(vn) > 4) {
                this.sound.playCollision(Math.min(1, Math.abs(vn) / 22));
                this.cameraRig.triggerShake(Math.min(0.48, (Math.abs(vn) * massFactor) / 36));
                if (Math.abs(vn) > 10.5) {
                  this.police.reportCrime(
                    'reckless_driving',
                    this.playerPhysics.x,
                    this.playerPhysics.z,
                    65,
                    1,
                    'Reckless Collision Near Patrol',
                    false
                  );
                }
                for (let s = 0; s < 6; s++) {
                  this.particles.spawnSpark(
                    this.playerPhysics.x - nx * 1.1,
                    this.playerPhysics.y + 0.55,
                    this.playerPhysics.z - nz * 1.1,
                    (Math.random() - 0.5) * 14,
                    2 + Math.random() * 5,
                    (Math.random() - 0.5) * 14
                  );
                }
              }
            }
          }
        }
      }

      // Pedestrians & 3D Mission Givers (early-outs safely when culled indoors)
      this.pedestrians.setEnabled(true);
      this.pedestrians.update(
        dt,
        px,
        pz,
        pSpeedKmh,
        this.controlMode === 'driving',
        () => {
          this.police.reportCrime(
            'pedestrian_hit',
            px,
            pz,
            95,
            1,
            'Pedestrian Hit · Police Alerted',
            false
          );
          this.sound.playCollision(0.35);
          this.showNotification('Pedestrian Hit · Police Alerted!');
        },
        this.completedStoryMissionIds
      );

      // Police Wanted Pursuit, Ambient Patrols, Officers & Roadblocks (skip ambient patrol churn when sealed indoors at 0 stars)
      if (!this.isIndoorCulled || this.police.wantedLevel > 0 || this.lastWantedLevelNotified > 0) {
        const prevStars = this.police.wantedLevel;
        const isHiddenIndoors = Boolean(
          (this.controlMode === 'on_foot' &&
            ((this.currentInsideShop && this.currentInsideShop.kind !== 'civic') ||
              this.currentInsideEstateZone !== null)) ||
            (this.controlMode === 'driving' && this.currentInsideEstateZone === 'garage')
        );
        const policeRes = this.police.update(
          dt,
          px,
          py,
          pz,
          pSpeedMs,
          false,
          this.world.colliders,
          (nx, nz, impactSpeed) => {
            if (this.controlMode === 'driving') {
              this.playerPhysics.vx += nx * Math.max(4, impactSpeed * 0.45);
              this.playerPhysics.vz += nz * Math.max(4, impactSpeed * 0.45);
              this.sound.playCollision(Math.min(1, impactSpeed / 26));
              this.cameraRig.triggerShake(0.38);
              for (let s = 0; s < 5; s++) {
                this.particles.spawnSpark(
                  this.playerPhysics.x - nx * 1.1,
                  this.playerPhysics.y + 0.55,
                  this.playerPhysics.z - nz * 1.1,
                  (Math.random() - 0.5) * 12,
                  2 + Math.random() * 4,
                  (Math.random() - 0.5) * 12
                );
              }
            } else {
              this.character.vx += nx * 8;
              this.character.vz += nz * 8;
              this.character.applyDamage(12);
              this.sound.playCollision(0.45);
              this.cameraRig.triggerShake(0.28);
              if (this.character.health <= 0) {
                this.character.heal(100);
              }
            }
          },
          {
            isHiddenInBuilding: isHiddenIndoors,
            playerHeading:
              this.controlMode === 'on_foot' ? this.character.yaw : this.playerPhysics.yaw,
            isPlayerOnFoot: this.controlMode === 'on_foot',
            mobileOptimized:
              this.deviceCapabilities.isMobile || this.getEffectiveQualityTier() === 'low',
            onOfficerFired: (damage) => {
              if (this.controlMode === 'on_foot' && !isHiddenIndoors) {
                this.character.applyDamage(damage);
                this.sound.playCollision(0.22);
                this.cameraRig.triggerShake(0.14);
                if (this.character.health <= 0) {
                  this.police.clearAll(true);
                  this.character.heal(100);
                  this.character.placeAt(14.5, -116, Math.PI * 0.5);
                  this.cameraRig.snapToPlayer(14.5, this.character.y, -116, Math.PI * 0.5);
                  this.callbacks.onPlayerBusted(1000);
                  this.showNotification('Downed by Police · Released at Solis Precinct');
                }
              } else if (this.controlMode === 'driving') {
                this.sound.playCollision(0.16);
              }
            },
          }
        );
        this.activePoliceState = policeRes;
        this.sound.updatePoliceSiren(
          policeRes.wantedLevel > 0,
          policeRes.nearestDistanceM,
          dt,
          policeRes.wantedLevel,
          policeRes.evading
        );

        if (policeRes.wantedLevel > this.lastWantedLevelNotified) {
          this.sound.playPoliceDispatchAlert(policeRes.wantedLevel);
          this.showNotification(`Wanted Level ${policeRes.wantedLevel} ★`);
        }
        this.lastWantedLevelNotified = policeRes.wantedLevel;

        if (policeRes.wasEvadedNow) {
          this.sound.playWantedClearedChime();
          const bonus = Math.max(1500, prevStars * 1000);
          this.callbacks.onPoliceEvaded(Math.max(1, prevStars), bonus);
          this.showNotification(`Escaped Police! Wanted Cleared (+${bonus.toLocaleString()} CR)`);
        } else if (policeRes.wasBustedNow) {
          if (this.activeStoryMission) {
            const failedMission = this.activeStoryMission;
            const elapsed = this.storyElapsedSec;
            this.abandonStoryMission();
            this.callbacks.onStoryMissionFinished(failedMission, false, elapsed);
          }
          this.controlMode = 'on_foot';
          this.sound.setDrivingActive(false);
          this.character.heal(100);
          this.character.placeAt(14.5, -116, Math.PI * 0.5);
          this.character.setVisible(true);
          this.playerPhysics.reset(13.5, -128, 0);
          this.playerRig.setRiderVisible?.(false);
          this.syncRigTransform(this.playerRig, this.playerPhysics, 0, 0, 0);
          this.cameraRig.snapToPlayer(14.5, this.character.y, -116, Math.PI * 0.5);
          this.callbacks.onPlayerBusted(1200);
          this.showNotification('Busted! Released at Solis Police Precinct');
        }
      }

      // Open-World Story Mission Tracker
      if (this.activeStoryMission) {
        this.storyElapsedSec += dt;
        if (this.missionBeaconMesh.visible) {
          this.missionBeaconMesh.rotation.y += dt * 1.4;
        }
        if (
          this.activeStoryMission.timeLimitSec &&
          this.storyElapsedSec >= this.activeStoryMission.timeLimitSec
        ) {
          const expiredMission = this.activeStoryMission;
          const elapsed = this.storyElapsedSec;
          this.abandonStoryMission();
          this.callbacks.onStoryMissionFinished(expiredMission, false, elapsed);
          this.showNotification(`Mission Failed: Time Expired`);
        } else {
          const stage = this.activeStoryMission.stages[this.storyStageIndex];
          if (stage) {
            const stageComplete =
              stage.type === 'evade'
                ? this.activePoliceState.wantedLevel === 0
                : Math.hypot(stage.x - px, stage.z - pz) <= stage.radius;

            if (stageComplete) {
              this.storyStageIndex++;
              if (this.storyStageIndex >= this.activeStoryMission.stages.length) {
                const completedMission = this.activeStoryMission;
                const elapsed = this.storyElapsedSec;
                this.abandonStoryMission();
                this.sound.playCountdownBeep(true);
                this.callbacks.onStoryMissionFinished(completedMission, true, elapsed);
              } else {
                const nextStage = this.activeStoryMission.stages[this.storyStageIndex];
                if (nextStage.targetWantedLevel) {
                  this.police.setWantedLevel(nextStage.targetWantedLevel);
                }
                this.updateMissionBeacon();
                this.sound.playUiClick(780);
                this.showNotification(`Objective: ${nextStage.label}`);
              }
            }
          }
        }
      }

      this.wrongWayTimer = 0;
      if (this.navTarget) {
        const navDist = Math.hypot(this.navTarget.x - px, this.navTarget.z - pz);
        if (navDist < 28) {
          this.showNotification(`Arrived at ${this.navTarget.label}`);
          this.navTarget = null;
        }
      }
    } else if (this.raceState === 'racing') {
      if (this.checkpointRingMesh.visible) {
        this.checkpointRingMesh.rotation.z += dt * 1.4;
      }
      if (this.nextCheckpointBeacon.visible) {
        this.nextCheckpointBeacon.rotation.z -= dt * 1.1;
      }
    }

    if (!this.isIndoorCulled) {
      this.checkLandmarks(px, pz);
    }

    this.env.update(
      dt,
      px,
      py,
      pz,
      this.settings.dynamicTime && !this.activeEvent,
      this.scene,
      (t) => {
        this.settings.timeOfDay = t;
        if (!this.isIndoorCulled) {
          this.world.updateLighting(px, pz, this.isStreetLightsOn());
        }
        this.syncEnvironmentReflection();
        this.callbacks.onTimeOfDayAutoChanged(t);
      }
    );
    if (this.sceneMode !== 'garage') {
      this.scene.environmentIntensity = this.env.recommendedEnvIntensity * this.reflectionScale;
    }
  }

  private resolveCarToCarCollision(a: VehiclePhysics, b: VehiclePhysics) {
    const dx = a.x - b.x;
    const dz = a.z - b.z;
    const minDist = 2.4;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && distSq > 1e-4) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = (minDist - dist) * 0.5;
      a.x += nx * overlap;
      a.z += nz * overlap;
      b.x -= nx * overlap;
      b.z -= nz * overlap;

      const rvx = a.vx - b.vx;
      const rvz = a.vz - b.vz;
      const vn = rvx * nx + rvz * nz;
      if (vn < 0) {
        const impulse = -0.85 * vn;
        a.vx += impulse * nx;
        a.vz += impulse * nz;
        b.vx -= impulse * nx;
        b.vz -= impulse * nz;
        if (Math.abs(vn) > 4 && (a === this.playerPhysics || b === this.playerPhysics)) {
          this.sound.playCollision(Math.min(1, Math.abs(vn) / 24));
          this.cameraRig.triggerShake(0.32);
          for (let i = 0; i < 6; i++) {
            this.particles.spawnSpark(
              (a.x + b.x) * 0.5,
              (a.y + b.y) * 0.5 + 0.55,
              (a.z + b.z) * 0.5,
              (Math.random() - 0.5) * 14,
              2 + Math.random() * 5,
              (Math.random() - 0.5) * 14
            );
          }
        }
      }
    }
  }

  private updatePlayerSkidmarks() {
    const p = this.playerPhysics;
    const onPaved = p.surface === 'asphalt' || p.surface === 'circuit' || p.surface === 'bridge';
    if (!p.grounded || !p.isDrifting || !onPaved || p.speedKmh < 24) {
      this.prevSkidValid = false;
      return;
    }

    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);
    const rearOffset = -this.playerCar.dimensions.wheelbase * 0.5;
    const trackHalf =
      this.playerCar.vehicleType === 'motorcycle' ? 0 : this.playerCar.dimensions.trackWidth * 0.48;

    const rlx = p.x + fx * rearOffset + rx * trackHalf;
    const rlz = p.z + fz * rearOffset + rz * trackHalf;
    const rly = getGroundHeight(rlx, rlz) + 0.2;

    const rrx = p.x + fx * rearOffset - rx * trackHalf;
    const rrz = p.z + fz * rearOffset - rz * trackHalf;
    const rry = getGroundHeight(rrx, rrz) + 0.2;

    if (this.prevSkidValid) {
      const opacity = Math.min(0.62, 0.22 + p.driftSlip * 0.65);
      this.skidmarks.addSegment(this.prevRearLX, this.prevRearLY, this.prevRearLZ, rlx, rly, rlz, rx, rz, 0.16, opacity);
      if (this.playerCar.vehicleType !== 'motorcycle') {
        this.skidmarks.addSegment(this.prevRearRX, this.prevRearRY, this.prevRearRZ, rrx, rry, rrz, rx, rz, 0.16, opacity);
      }
    }

    this.prevRearLX = rlx;
    this.prevRearLY = rly;
    this.prevRearLZ = rlz;
    this.prevRearRX = rrx;
    this.prevRearRY = rry;
    this.prevRearRZ = rrz;
    this.prevSkidValid = true;
  }

  private emitCarWheelParticles(
    p: VehiclePhysics,
    car: CarSpec,
    weather: WeatherType,
    isAi: boolean
  ) {
    if (!p.grounded || p.speedKmh < 18) return;
    if (isAi) {
      const distSq =
        (p.x - this.playerPhysics.x) * (p.x - this.playerPhysics.x) +
        (p.z - this.playerPhysics.z) * (p.z - this.playerPhysics.z);
      if (distSq > 125 * 125 || Math.random() > 0.35) return;
    }

    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);
    const rearOffset = -car.dimensions.wheelbase * 0.5;
    const trackHalf = car.vehicleType === 'motorcycle' ? 0 : car.dimensions.trackWidth * 0.48;

    const isDirt = p.surface === 'dirt' || p.surface === 'sand' || p.surface === 'grass';
    const isWet = weather === 'rain' || weather === 'heavy_rain';

    if (p.isDrifting || isDirt || (isWet && p.speedKmh > 65)) {
      const side = Math.random() > 0.5 ? 1 : -1;
      const wx = p.x + fx * rearOffset + rx * trackHalf * side;
      const wz = p.z + fz * rearOffset + rz * trackHalf * side;
      const wy = p.y + 0.25;

      if (p.isDrifting && !isDirt) {
        this.particles.spawn(
          wx,
          wy,
          wz,
          (Math.random() - 0.5) * 1.8,
          1.2 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.8,
          0.92,
          0.93,
          0.96,
          0.8,
          1.6,
          4.8,
          0.42
        );
      } else if (isDirt) {
        const isSand = p.surface === 'sand';
        this.particles.spawn(
          wx,
          wy,
          wz,
          (Math.random() - 0.5) * 2.4,
          1.1 + Math.random() * 1.2,
          (Math.random() - 0.5) * 2.4,
          isSand ? 0.86 : 0.64,
          isSand ? 0.65 : 0.5,
          isSand ? 0.42 : 0.35,
          0.65,
          1.5,
          4.4,
          0.48
        );
      } else if (isWet) {
        this.particles.spawn(
          wx,
          wy,
          wz,
          (Math.random() - 0.5) * 1.6,
          1.6 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.6,
          0.78,
          0.88,
          0.98,
          0.48,
          1.4,
          3.6,
          0.35
        );
      }
    }
  }

  private checkLandmarks(px = this.playerPhysics.x, pz = this.playerPhysics.z) {
    for (const lm of WORLD_LANDMARKS) {
      const d = Math.hypot(lm.x - px, lm.z - pz);
      if (d < 22) {
        if (lm.type === 'gas_station') {
          if (this.playerPhysics.nitro < 98) {
            this.playerPhysics.nitro = 100;
            this.showNotification(`${lm.name}: Nitro Refilled`);
          }
        } else if (lm.type === 'speed_trap') {
          if (this.controlMode === 'driving' && this.speedTrapCooldown <= 0 && this.playerPhysics.speedKmh > 140) {
            this.speedTrapCooldown = 12;
            const bonus = Math.round(this.playerPhysics.speedKmh * 15);
            this.callbacks.onSpeedTrapTriggered(Math.round(this.playerPhysics.speedKmh), bonus);
            this.showNotification(`Speed Trap: ${Math.round(this.playerPhysics.speedKmh)} km/h (+${bonus} CR)`);
          }
        } else {
          this.callbacks.onLandmarkDiscovered(lm.id, lm.name, 4000);
        }
      }
    }
  }

  private computePlayerPosition(): number {
    if (!this.activeEvent) return 1;
    const len = this.activeEvent.waypoints.length;
    const wp = this.activeEvent.waypoints[this.playerWaypointIdx % len];
    const distToWp = Math.hypot(wp.x - this.playerPhysics.x, wp.z - this.playerPhysics.z);
    const lapStep = this.activeEvent.isLoop && this.playerWaypointIdx === 0 ? len : this.playerWaypointIdx;
    const playerProgress =
      (this.playerLap - 1) * len + lapStep + Math.max(0, 1 - distToWp / 160);

    let pos = 1;
    for (const ai of this.aiOpponents) {
      if (ai.finished || ai.totalProgress > playerProgress) {
        pos++;
      }
    }
    return pos;
  }

  private finishActiveEvent() {
    if (!this.activeEvent || this.raceState === 'finished') return;
    this.raceState = 'finished';

    const finalDrift =
      this.totalEventDriftPoints + Math.round(this.currentDriftPoints * this.driftMultiplier);
    this.currentDriftPoints = 0;

    const position = this.computePlayerPosition();
    const totalRacers = this.aiOpponents.length + 1;
    let won = false;

    if (this.activeEvent.mode === 'drift') {
      won = finalDrift >= (this.activeEvent.targetDriftScore || 10000);
    } else if (this.activeEvent.mode === 'time_trial') {
      won = this.raceElapsed <= (this.activeEvent.targetTimeSec || 100);
    } else {
      won = position === 1;
    }

    const rewardMultiplier = won ? 1.0 : position === 2 ? 0.6 : 0.35;
    const rewardCredits = Math.round(this.activeEvent.rewardCredits * rewardMultiplier);
    const rewardXp = Math.round(this.activeEvent.rewardXp * rewardMultiplier);

    const len = this.activeEvent.waypoints.length;
    const wp = this.activeEvent.waypoints[this.playerWaypointIdx % len];
    const distToWp = Math.hypot(wp.x - this.playerPhysics.x, wp.z - this.playerPhysics.z);
    const lapStep = this.activeEvent.isLoop && this.playerWaypointIdx === 0 ? len : this.playerWaypointIdx;
    const playerProgress =
      (this.playerLap - 1) * len + lapStep + Math.max(0, 1 - distToWp / 160);

    const standings: RaceStanding[] = [
      {
        name: 'You',
        carName: this.playerCar.name,
        isPlayer: true,
        finished: true,
        finishTimeSec: this.raceElapsed,
        progress: playerProgress + 1000,
      },
      ...this.aiOpponents.map((a) => ({
        name: a.name,
        carName: a.car.name,
        isPlayer: false,
        finished: a.finished,
        finishTimeSec: a.finished ? a.finishTime : this.raceElapsed + Math.max(0.8, (playerProgress - a.totalProgress) * 1.8),
        progress: a.finished ? a.totalProgress + 1000 - a.finishTime * 0.01 : a.totalProgress,
      })),
    ].sort((a, b) => b.progress - a.progress);

    this.callbacks.onRaceFinished({
      eventId: this.activeEvent.id,
      eventTitle: this.activeEvent.title,
      mode: this.activeEvent.mode,
      position,
      totalRacers,
      elapsedTimeSec: this.raceElapsed,
      driftScore: finalDrift,
      won,
      rewardCredits,
      rewardXp,
      standings,
    });
  }

  private syncRigTransform(
    rig: CarMeshRig,
    phys: VehiclePhysics,
    brakeInput: number,
    headlightsLevel: number,
    steerInput: number,
    throttleInput = 0
  ) {
    rig.root.position.set(phys.x, phys.y, phys.z);
    rig.root.rotation.order = 'YXZ';
    rig.root.rotation.y = phys.yaw;
    rig.bodyGroup.position.y = phys.suspensionOffset;
    rig.bodyGroup.rotation.x = phys.pitch;
    rig.bodyGroup.rotation.z = phys.roll;

    rig.steeringWheelGroup.rotation.z = -phys.steerAngle * 2.4;
    rig.wheelGroups[0].rotation.y = phys.steerAngle;
    rig.wheelGroups[1].rotation.y = phys.steerAngle;
    for (let i = 0; i < 4; i++) {
      rig.wheelMeshes[i].rotation.x = phys.wheelSpin;
    }

    const hideDriver = rig === this.playerRig && this.cameraMode === 'cockpit';
    rig.updateDrivingPose?.(
      phys.steerAngle,
      phys.forwardSpeed,
      throttleInput,
      brakeInput,
      hideDriver
    );

    rig.brakeLightMat.emissiveIntensity = brakeInput > 0.1 || phys.gear === 'R' ? 3.2 : 0.75;
    if (rig.reverseLightMat) {
      rig.reverseLightMat.emissiveIntensity = phys.gear === 'R' ? 3.5 : 0.08;
    }
    rig.headlightMat.emissiveIntensity = headlightsLevel > 0 ? 3.0 : 1.1;

    // Animated amber turn indicators when steering noticeably
    const blinkOn = Math.sin(this.indicatorClock * 11) > 0;
    rig.leftIndicatorMat.emissiveIntensity = steerInput > 0.35 && blinkOn ? 3.0 : 0.12;
    rig.rightIndicatorMat.emissiveIntensity = steerInput < -0.35 && blinkOn ? 3.0 : 0.12;

    for (const spot of rig.headlightSpots) {
      spot.intensity = headlightsLevel > 0 ? 18 : 0;
    }
    if (rig === this.playerRig && this.playerHeadlightSpots.length > 0) {
      const spotsOn = headlightsLevel > 0 && this.sceneMode === 'driving' && this.playerRig.root.visible;
      if (spotsOn) {
        const halfL = this.playerCar.dimensions.length * 0.5;
        const bodyW = this.playerCar.dimensions.width;
        const hlY = phys.y + this.playerCar.dimensions.height * 0.44;
        const sinY = Math.sin(phys.yaw);
        const cosY = Math.cos(phys.yaw);
        const sideOffsets = [-bodyW * 0.32, bodyW * 0.32];
        for (let i = 0; i < this.playerHeadlightSpots.length; i++) {
          const spot = this.playerHeadlightSpots[i];
          const lx = sideOffsets[i] ?? 0;
          const lz = halfL + 0.12;
          spot.position.set(phys.x + lx * cosY + lz * sinY, hlY, phys.z - lx * sinY + lz * cosY);
          const tx = sideOffsets[i] * 0.7;
          const tz = halfL + 28;
          spot.target.position.set(phys.x + tx * cosY + tz * sinY, phys.y, phys.z - tx * sinY + tz * cosY);
          spot.target.updateMatrixWorld();
          spot.intensity = 18;
        }
      } else {
        for (const spot of this.playerHeadlightSpots) {
          spot.intensity = 0;
        }
      }
    }
    for (const flame of rig.flameMeshes) {
      flame.visible = phys.isBoosting;
      if (phys.isBoosting) {
        const s = 0.85 + Math.random() * 0.48;
        flame.scale.set(1, 1, s);
      }
    }
  }

  private emitHudTelemetry() {
    const px = this.controlMode === 'on_foot' ? this.character.x : this.playerPhysics.x;
    const pz = this.controlMode === 'on_foot' ? this.character.z : this.playerPhysics.z;
    const heading = this.controlMode === 'on_foot' ? this.cameraRig.getOnFootYaw() : this.playerPhysics.yaw;

    const nearby =
      WORLD_LANDMARKS.find((lm) => Math.hypot(lm.x - px, lm.z - pz) < 42) || null;

    const activeStoryStage = this.activeStoryMission
      ? this.activeStoryMission.stages[this.storyStageIndex] || null
      : null;

    const nextWp = this.activeEvent
      ? this.activeEvent.waypoints[this.playerWaypointIdx % this.activeEvent.waypoints.length]
      : activeStoryStage && activeStoryStage.type !== 'evade'
      ? { x: activeStoryStage.x, z: activeStoryStage.z }
      : this.navTarget;

    let nextWaypointDistM: number | null = null;
    let nextWaypointBearingRad: number | null = null;
    if (nextWp) {
      const dx = nextWp.x - px;
      const dz = nextWp.z - pz;
      nextWaypointDistM = Math.round(Math.hypot(dx, dz));
      const targetYaw = Math.atan2(dx, dz);
      let rel = targetYaw - heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      nextWaypointBearingRad = rel;
    }

    const displayCpIdx = this.activeEvent
      ? this.activeEvent.isLoop && this.playerWaypointIdx === 0
        ? this.activeEvent.waypoints.length - 1
        : Math.max(0, this.playerWaypointIdx - (this.activeEvent.isLoop ? 1 : 0))
      : 0;

    const nearbyStory =
      !this.activeEvent && !this.activeStoryMission
        ? STORY_MISSIONS.find((m) => {
            const sx = m.giverX ?? m.stages[0]?.x ?? 0;
            const sz = m.giverZ ?? m.stages[0]?.z ?? 0;
            return Math.hypot(sx - px, sz - pz) < 28;
          }) || null
        : null;

    this.callbacks.onHudUpdate({
      controlMode: this.controlMode,
      onFootCameraMode: this.onFootCameraMode,
      playerHealth: Math.round(this.character.health),
      playerArmor: Math.round(this.character.armor),
      playerStamina: Math.round(this.character.stamina),
      isSprinting: this.controlMode === 'on_foot' && this.character.isSprinting,
      isOnMotorcycle: this.playerCar.vehicleType === 'motorcycle',
      nearbyVehicle: this.nearbyVehiclePrompt,
      insideShop: this.currentInsideShop,
      shopInteraction: this.currentShopInteraction,
      insideEstateZone: this.currentInsideEstateZone,
      insideEstateRoom: this.currentInsideEstateRoom,
      estateInteraction: this.currentEstateInteraction,
      vehicleOutsideGarage: this.vehicleOutsideGarage,
      npcInteraction: this.currentNpcInteraction,
      wantedLevel: this.activePoliceState.wantedLevel,
      wantedEvading: this.activePoliceState.evading,
      wantedEvadeProgress: this.activePoliceState.evadeProgress,
      bustedProgress: this.activePoliceState.bustedProgress,
      policeAlertText: this.activePoliceState.alertText,
      policeEvadeReason: this.activePoliceState.evadeReason,
      policeUnitCount: this.activePoliceState.unitCount,
      policePositions: this.activePoliceState.positions,
      policeRoadblockPositions: this.activePoliceState.roadblockPositions,
      policeOfficerPositions: this.activePoliceState.officerPositions,
      parkedVehiclePositions: this.traffic.getParkedPositions(),
      missionGiverPositions: this.pedestrians.getMissionGiverPositions(
        this.completedStoryMissionIds
      ),
      activeStoryMission:
        this.activeStoryMission && activeStoryStage
          ? {
              id: this.activeStoryMission.id,
              title: this.activeStoryMission.title,
              giver: this.activeStoryMission.giver,
              stageLabel: activeStoryStage.label,
              stageIndex: this.storyStageIndex,
              totalStages: this.activeStoryMission.stages.length,
              timeRemainingSec: this.activeStoryMission.timeLimitSec
                ? Math.max(0, this.activeStoryMission.timeLimitSec - this.storyElapsedSec)
                : null,
            }
          : null,
      nearbyStoryMission: nearbyStory
        ? {
            id: nearbyStory.id,
            title: nearbyStory.title,
            giver: nearbyStory.giver,
            rewardCredits: nearbyStory.rewardCredits,
          }
        : null,
      speedKmh:
        this.controlMode === 'on_foot'
          ? Math.round(this.character.speedMs * 3.6)
          : Math.round(this.playerPhysics.speedKmh),
      rpm: Math.round(this.playerPhysics.rpm),
      maxRpm: this.playerPhysics.maxRpm,
      gear: this.controlMode === 'on_foot' ? 'N' : this.playerPhysics.gear,
      nitro: Math.round(this.playerPhysics.nitro),
      isBoosting: this.controlMode === 'driving' && this.playerPhysics.isBoosting,
      isDrifting: this.controlMode === 'driving' && this.playerPhysics.isDrifting,
      driftScoreCurrent: Math.round(this.currentDriftPoints),
      driftMultiplier: this.driftMultiplier,
      driftComboTimer: this.driftComboTimer,
      surface: this.controlMode === 'on_foot' ? this.character.surface : this.playerPhysics.surface,
      headlightsOn: this.headlightsManualOverride ?? this.env.isNightOrDark,
      cameraMode: this.cameraMode,
      playerX: px,
      playerZ: pz,
      playerHeading: heading,
      activeEventId: this.activeEvent?.id || null,
      activeEventTitle: this.activeEvent?.title || null,
      activeMode: this.activeEvent?.mode || 'free_roam',
      raceState: this.raceState,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      lap: this.playerLap,
      totalLaps: this.activeEvent?.laps || 1,
      checkpointIndex: displayCpIdx,
      totalCheckpoints: this.activeEvent?.waypoints.length || 0,
      position: this.computePlayerPosition(),
      totalRacers: this.aiOpponents.length + 1,
      elapsedTimeSec: this.raceElapsed,
      totalDriftPoints:
        this.totalEventDriftPoints + Math.round(this.currentDriftPoints * this.driftMultiplier),
      targetDriftScore: this.activeEvent?.targetDriftScore || 0,
      targetTimeSec: this.activeEvent?.targetTimeSec || 0,
      nextWaypointX: nextWp ? nextWp.x : null,
      nextWaypointZ: nextWp ? nextWp.z : null,
      nextWaypointDistM,
      nextWaypointBearingRad,
      navTargetLabel:
        !this.activeEvent && activeStoryStage
          ? activeStoryStage.label
          : !this.activeEvent && this.navTarget
          ? this.navTarget.label
          : null,
      wrongWay: this.wrongWayTimer > 0.85,
      opponentPositions: this.aiOpponents.map((a) => ({
        x: a.physics.x,
        z: a.physics.z,
        color: a.custom.paintColor,
      })),
      nearbyLandmark: nearby,
      notificationText: this.notificationText,
      weaponState: this.buildWeaponHudState(),
    });
  }

  private stepOnFootCombat(dt: number, px: number, py: number, pz: number) {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.muzzleFlashTimer > 0) this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    if (this.weaponSwapTimer > 0) this.weaponSwapTimer = Math.max(0, this.weaponSwapTimer - dt);
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
      if (this.hitmarkerTimer <= 0) this.hitmarkerType = 'none';
    }
    if (this.activeTargetTimer > 0) {
      this.activeTargetTimer = Math.max(0, this.activeTargetTimer - dt);
      if (this.activeTargetTimer <= 0) this.activeTargetTelemetry = null;
    }
    this.weaponRecoilKick *= Math.exp(-13 * dt);
    if (this.weaponRecoilKick < 0.002) this.weaponRecoilKick = 0;
    this.slideKickAmount *= Math.exp(-26 * dt);
    if (this.slideKickAmount < 0.005) this.slideKickAmount = 0;
    this.spreadBloom *= Math.exp(-6.5 * dt);
    if (this.spreadBloom < 0.0005) this.spreadBloom = 0;
    this.lookSwayX *= Math.exp(-12 * dt);
    this.lookSwayY *= Math.exp(-12 * dt);

    // Post-shot pump / bolt cycle timer & delayed casing ejection
    if (this.actionCycleTimer > 0 && this.equippedWeaponId) {
      this.actionCycleTimer = Math.max(0, this.actionCycleTimer - dt);
      const cycProgress =
        this.actionCycleDuration > 0
          ? 1 - this.actionCycleTimer / this.actionCycleDuration
          : 1;
      if (!this.actionCycleCasingEjected && cycProgress >= 0.45) {
        this.actionCycleCasingEjected = true;
        this.ejectCasingFromActiveWeapon(this.equippedWeaponId);
        this.sound.playWeaponActionSound(
          this.equippedWeaponId === 'shotgun' ? 'shotgun_pump' : 'sniper_bolt'
        );
      }
    }

    // Staged Reload timer & synchronized mechanical audio cues
    if (this.isReloading && this.equippedWeaponId) {
      const spec = WEAPON_SPECS[this.equippedWeaponId];
      this.reloadTimer -= dt;
      const frac = Math.max(0, Math.min(1, 1 - this.reloadTimer / spec.reloadTimeSec));
      if (this.equippedWeaponId === 'shotgun') {
        if (frac >= 0.3 && (this.reloadAudioMask & 2) === 0) {
          this.reloadAudioMask |= 2;
          this.sound.playWeaponActionSound('shotgun_shell');
        }
        if (frac >= 0.56 && (this.reloadAudioMask & 4) === 0) {
          this.reloadAudioMask |= 4;
          this.sound.playWeaponActionSound('shotgun_shell');
        }
        if (frac >= 0.8 && (this.reloadAudioMask & 8) === 0) {
          this.reloadAudioMask |= 8;
          this.sound.playWeaponActionSound('shotgun_pump');
        }
      } else {
        if (frac >= 0.42 && (this.reloadAudioMask & 2) === 0) {
          this.reloadAudioMask |= 2;
          this.sound.playWeaponActionSound('mag_in');
        }
        if (frac >= 0.76 && (this.reloadAudioMask & 4) === 0) {
          this.reloadAudioMask |= 4;
          this.sound.playWeaponActionSound(
            this.equippedWeaponId === 'sniper_rifle' ? 'sniper_bolt' : 'slide_rack'
          );
        }
      }
      if (this.reloadTimer <= 0) {
        const ammo = this.weaponAmmo[this.equippedWeaponId];
        const needed = spec.magSize - ammo.mag;
        const transfer = Math.min(needed, ammo.reserve);
        ammo.mag += transfer;
        ammo.reserve -= transfer;
        this.isReloading = false;
        this.reloadTimer = 0;
        this.reloadAudioMask = 0;
        this.emitWeaponsSavedState();
      }
    } else if (!this.equippedWeaponId) {
      this.isReloading = false;
      this.reloadTimer = 0;
      this.reloadAudioMask = 0;
    }

    // Update world pickups & NPCs
    const { nearbyPickup } = this.combat.update(dt, px, py, pz, this.camera);
    this.nearbyPickupLabel = nearbyPickup ? nearbyPickup.label : null;
    if (nearbyPickup) {
      const consumed = this.combat.consumePickup(nearbyPickup.id);
      if (consumed) {
        if (consumed.kind === 'weapon' && consumed.weaponId) {
          const wId = consumed.weaponId;
          const spec = WEAPON_SPECS[wId];
          const wasNew = !this.unlockedWeapons.has(wId);
          this.unlockedWeapons.add(wId);
          if (wasNew) {
            this.weaponAmmo[wId] = { mag: spec.magSize, reserve: spec.startingReserve };
            this.equippedWeaponId = wId;
            this.isReloading = false;
            this.reloadAudioMask = 0;
            this.weaponSwapDuration = 0.24;
            this.weaponSwapTimer = 0.24;
            this.showNotification(`Picked Up ${spec.name} [${spec.slotKey}]`);
          } else {
            this.weaponAmmo[wId].reserve = Math.min(
              spec.maxReserve,
              this.weaponAmmo[wId].reserve + spec.magSize * 2
            );
            this.showNotification(`+${spec.magSize * 2} ${spec.shortName} Ammo`);
          }
        } else {
          // Ammo crate refills all unlocked weapons (or active weapon)
          for (const wId of WEAPON_ORDER) {
            if (!this.unlockedWeapons.has(wId)) continue;
            const spec = WEAPON_SPECS[wId];
            this.weaponAmmo[wId].reserve = Math.min(
              spec.maxReserve,
              this.weaponAmmo[wId].reserve + spec.magSize * 2
            );
          }
          this.showNotification('Ammo Crate Collected (+Reserve Ammo)');
        }
        this.sound.playWeaponPickup();
        this.emitWeaponsSavedState();
      }
    }

    // Live target reticle hover telemetry
    const hoveredTarget = this.equippedWeaponId
      ? this.combat.getAimedTarget(this.camera, WEAPON_SPECS[this.equippedWeaponId].rangeM)
      : null;
    if (hoveredTarget && this.activeTargetTimer <= 0.1) {
      this.activeTargetTelemetry = hoveredTarget;
      this.activeTargetTimer = 0.25;
    }

    const aimingNow = this.isCurrentlyAiming();
    if (aimingNow && this.equippedWeaponId) {
      const lookYaw = this.cameraRig.getOnFootYaw();
      this.pedestrians.reactToAim(px, pz, Math.sin(lookYaw), Math.cos(lookYaw));
    }
    const reloadFrac =
      this.isReloading && this.equippedWeaponId
        ? Math.max(0, Math.min(1, 1 - this.reloadTimer / WEAPON_SPECS[this.equippedWeaponId].reloadTimeSec))
        : 0;
    const cycleFrac =
      this.actionCycleTimer > 0 && this.actionCycleDuration > 0
        ? Math.max(0, Math.min(1, 1 - this.actionCycleTimer / this.actionCycleDuration))
        : 0;
    const swapDip =
      this.weaponSwapTimer > 0 && this.weaponSwapDuration > 0
        ? this.weaponSwapTimer / this.weaponSwapDuration
        : 0;

    this.character.setCombatPose(
      Boolean(this.equippedWeaponId),
      aimingNow || this.mouseFireHeld || this.input.touchCombat.fire,
      this.weaponRecoilKick,
      reloadFrac,
      this.cameraRig.getOnFootPitch(),
      this.cameraRig.getOnFootYaw(),
      {
        weaponId: this.equippedWeaponId,
        cycleFrac,
        swapDip,
      }
    );

    // Trigger fire logic (works simultaneously with aiming on both desktop & mobile)
    const activeSpec = this.equippedWeaponId ? WEAPON_SPECS[this.equippedWeaponId] : null;
    const touchShot = this.input.touchCombat.justFired;
    this.input.touchCombat.justFired = false;
    const waitingDrawReady = this.weaponSwapTimer > 0.14;
    const wantsFire =
      Boolean(activeSpec) &&
      (this.justClickedFire ||
        touchShot ||
        (activeSpec!.autoFire && (this.mouseFireHeld || this.input.touchCombat.fire)) ||
        (!activeSpec!.autoFire && this.input.touchCombat.fire));
    if (!(waitingDrawReady && !this.isReloading)) {
      this.justClickedFire = false;
    }

    if (wantsFire && activeSpec) {
      this.tryFireWeapon(activeSpec.id);
    }
  }

  private ejectCasingFromActiveWeapon(weaponId: WeaponId) {
    const isFp = this.onFootCameraMode === 'first_person';
    const activeModel = isFp ? this.fpWeaponModels[weaponId] : this.tpWeaponModels[weaponId];
    if (activeModel && activeModel.group.visible) {
      this._ejectWorldPos.copy(activeModel.ejectionLocal);
      activeModel.group.localToWorld(this._ejectWorldPos);
    } else {
      this._ejectWorldPos.set(this.character.x, this.character.y + 1.48, this.character.z);
    }
    this.camera.matrixWorld.extractBasis(this._camRight, this._camUp, this._muzzleWorldPos);
    this.combat.spawnShellCasing(this._ejectWorldPos, this._camRight, this._camUp, weaponId);
  }

  private tryFireWeapon(weaponId: WeaponId) {
    if (
      this.paused ||
      this.controlMode !== 'on_foot' ||
      this.fireCooldown > 0 ||
      this.isReloading ||
      this.weaponSwapTimer > 0.14
    ) {
      return;
    }
    const spec = WEAPON_SPECS[weaponId];
    const ammo = this.weaponAmmo[weaponId];

    if (ammo.mag <= 0) {
      if (ammo.reserve > 0) {
        this.startReload();
      } else {
        this.fireCooldown = 0.28;
        this.sound.playDryFire();
        this.showNotification(`${spec.shortName}: Out of Ammo`);
      }
      return;
    }

    ammo.mag -= 1;
    this.fireCooldown = 60 / spec.fireRateRpm;
    this.muzzleFlashTimer = 0.052;
    this.slideKickAmount = 1.0;
    this.weaponRecoilKick = Math.min(1.0, this.weaponRecoilKick + spec.recoilKick * 5.2);

    const isAiming = this.isCurrentlyAiming();
    const moveBloom = this.character.speedMs > 0.6 ? (this.character.isSprinting ? 0.018 : 0.008) : 0;
    const airBloom = !this.character.grounded ? 0.022 : 0;
    const spread =
      (isAiming ? spec.spreadAdsRad : spec.spreadHipRad) +
      this.spreadBloom * (isAiming ? 0.45 : 1.0) +
      moveBloom +
      airBloom;

    const bloomInc =
      weaponId === 'assault_rifle'
        ? 0.0065
        : weaponId === 'pistol'
        ? 0.0085
        : weaponId === 'shotgun'
        ? 0.018
        : 0.024;
    this.spreadBloom = Math.min(0.055, this.spreadBloom + bloomInc);

    const activeModel =
      this.onFootCameraMode === 'first_person'
        ? this.fpWeaponModels[weaponId]
        : this.tpWeaponModels[weaponId];
    if (activeModel && activeModel.group.visible) {
      activeModel.flashMesh.rotation.z = Math.random() * Math.PI * 2;
      activeModel.flashMesh.getWorldPosition(this._muzzleWorldPos);
    } else {
      this._muzzleWorldPos.set(
        this.character.x,
        this.character.y + 1.48,
        this.character.z
      );
    }

    if (weaponId === 'shotgun') {
      this.actionCycleDuration = 0.44;
      this.actionCycleTimer = 0.44;
      this.actionCycleCasingEjected = false;
    } else if (weaponId === 'sniper_rifle') {
      this.actionCycleDuration = 0.72;
      this.actionCycleTimer = 0.72;
      this.actionCycleCasingEjected = false;
    } else {
      this.ejectCasingFromActiveWeapon(weaponId);
    }

    const yawKick = (Math.random() - 0.5) * spec.recoilPitchRad * (isAiming ? 0.35 : 0.7);
    this.cameraRig.addRecoilImpulse(spec.recoilPitchRad * (isAiming ? 0.68 : 1.0), yawKick);
    this.cameraRig.triggerShake(spec.recoilKick * 0.45);
    this.sound.playGunshot(weaponId);
    this.pedestrians.alertNearby(this.character.x, this.character.z, 38);

    // Check bullet hit on active Police Officers
    this.camera.getWorldDirection(this._aimDir).normalize();
    const officerHit = this.police.checkOfficerBulletHit(
      this.camera.position,
      this._aimDir,
      spec.rangeM,
      spec.damage,
      spec.headshotMultiplier
    );
    if (officerHit) {
      this.hitmarkerTimer = 0.16;
      this.hitmarkerType = officerHit.killed
        ? 'kill'
        : officerHit.headshot
        ? 'headshot'
        : 'hit';
      this.sound.playHitmarker(officerHit.headshot, officerHit.killed);
      for (let s = 0; s < 4; s++) {
        this.particles.spawnSpark(
          officerHit.pointX,
          officerHit.pointY,
          officerHit.pointZ,
          (Math.random() - 0.5) * 6,
          1 + Math.random() * 2.5,
          (Math.random() - 0.5) * 6
        );
      }
      if (officerHit.killed) {
        this.combatEliminations += 1;
        this.showNotification('Police Officer Down · Heat Escalated');
      }
    } else {
      // Discharging firearms outside Solis Tactical Range alerts nearby police patrols
      const distFromRange = Math.hypot(
        this.character.x - TACTICAL_RANGE_CENTER.x,
        this.character.z - TACTICAL_RANGE_CENTER.z
      );
      if (distFromRange > 28) {
        this.police.reportCrime(
          'shots_fired',
          this.character.x,
          this.character.z,
          80,
          1,
          'Shots Fired Near Patrol',
          false
        );
      }
    }

    const shotRes = this.combat.fireWeaponRay(
      this.camera,
      this._muzzleWorldPos,
      spec.rangeM,
      spread,
      spec.pellets,
      spec.damage,
      spec.headshotMultiplier,
      spec.tracerColor,
      this.world.colliders,
      this.particles
    );

    if (shotRes.hitTarget) {
      this.hitmarkerTimer = 0.16;
      this.hitmarkerType = shotRes.eliminated
        ? 'kill'
        : shotRes.hitHeadshot
        ? 'headshot'
        : 'hit';
      this.activeTargetTelemetry = shotRes.hitTarget;
      this.activeTargetTimer = 2.6;
      this.sound.playHitmarker(shotRes.hitHeadshot, shotRes.eliminated);
      if (shotRes.eliminated) {
        this.combatEliminations += 1;
        this.callbacks.onCombatTargetEliminated(
          shotRes.rewardCredits,
          shotRes.rewardXp,
          shotRes.hitTarget.name
        );
        this.showNotification(
          `${shotRes.hitTarget.name} Eliminated (+${shotRes.rewardCredits} CR)`
        );
      }
    }

    if (ammo.mag === 0 && ammo.reserve > 0) {
      this.startReload();
    }
    this.emitWeaponsSavedState();
  }

  private syncWeaponVisibility(dt: number) {
    const isOnFoot = this.controlMode === 'on_foot' && this.sceneMode === 'driving';
    const isFp = this.onFootCameraMode === 'first_person';
    const isAiming = this.isCurrentlyAiming();
    const isSniperScope =
      isOnFoot && isFp && isAiming && this.equippedWeaponId === 'sniper_rifle';

    this.fpViewmodelAnchor.visible = isOnFoot && isFp && Boolean(this.equippedWeaponId) && !isSniperScope;

    if (this.fpViewmodelAnchor.visible && this.equippedWeaponId) {
      const wId = this.equippedWeaponId;
      const spec = WEAPON_SPECS[wId];
      const activeFp = this.fpWeaponModels[wId];
      const sightOffsetY = activeFp ? -activeFp.sightHeightY : -0.14;
      const isSprinting = this.character.isSprinting && !isAiming && !this.isReloading && this.character.speedMs > 5.5;
      const nowSec = performance.now() * 0.001;

      // CoD tactical sprint cant, ADS alignment, breathing idle sway & walk bob
      const baseTargetX = isAiming ? 0.0 : isSprinting ? 0.12 : 0.21;
      const baseTargetY = isAiming ? sightOffsetY : isSprinting ? -0.24 : -0.2;
      const baseTargetZ = isAiming ? (wId === 'pistol' ? -0.36 : -0.38) : -0.47;

      const idleSwayX = Math.sin(nowSec * 1.4) * (isAiming ? 0.0008 : 0.003);
      const idleSwayY = Math.cos(nowSec * 2.1) * (isAiming ? 0.0008 : 0.0028);
      const bobFreq = isSprinting ? 13.5 : 9.4;
      const bobAmp = this.character.speedMs > 0.45 ? (isAiming ? 0.0035 : isSprinting ? 0.024 : 0.012) : 0;
      const moveSwayX = Math.sin(nowSec * bobFreq) * bobAmp;
      const moveSwayY = -Math.abs(Math.cos(nowSec * bobFreq)) * bobAmp * 0.65;

      // Weapon draw / swap animation
      const swapFrac =
        this.weaponSwapTimer > 0 && this.weaponSwapDuration > 0
          ? this.weaponSwapTimer / this.weaponSwapDuration
          : 0;
      const swapDropY = -swapFrac * 0.25;
      const swapRotX = -swapFrac * 0.52;

      // Staged Reload Viewmodel & Part Keyframes
      let reloadPosX = 0;
      let reloadPosY = 0;
      let reloadRotX = 0;
      let reloadRotY = 0;
      let reloadRotZ = 0;
      let magOffsetY = 0;
      let magOffsetZ = 0;
      let magVisible = true;
      let slideReloadZ = 0;
      let leftArmReloadX = 0;
      let leftArmReloadY = 0;
      let leftArmReloadZ = 0;

      if (this.isReloading) {
        const f = Math.max(0, Math.min(1, 1 - this.reloadTimer / spec.reloadTimeSec));
        if (wId === 'shotgun') {
          const shellPulse = Math.sin(((f * 3) % 1) * Math.PI);
          reloadPosX = -0.05;
          reloadPosY = -0.055;
          reloadRotX = 0.24;
          reloadRotY = -0.32;
          reloadRotZ = 0.36;
          magOffsetY = -0.08 + shellPulse * 0.065;
          magVisible = f < 0.78;
          leftArmReloadY = -0.04 + shellPulse * 0.06;
          leftArmReloadZ = -0.14;
        } else {
          if (f < 0.35) {
            const p = f / 0.35;
            reloadPosX = -0.04 * p;
            reloadPosY = -0.06 * p;
            reloadRotX = 0.22 * p;
            reloadRotY = -0.36 * p;
            reloadRotZ = 0.42 * p;
            magOffsetY = -0.24 * p;
            magOffsetZ = -0.04 * p;
            leftArmReloadY = -0.16 * p;
            leftArmReloadZ = -0.12 * p;
          } else if (f < 0.72) {
            const p = (f - 0.35) / 0.37;
            const slap = p > 0.8 ? Math.sin(((p - 0.8) / 0.2) * Math.PI) * 0.025 : 0;
            reloadPosX = -0.04;
            reloadPosY = -0.06 + slap;
            reloadRotX = 0.22;
            reloadRotY = -0.36;
            reloadRotZ = 0.42;
            magOffsetY = -0.24 * (1 - p);
            magOffsetZ = -0.04 * (1 - p);
            leftArmReloadY = -0.16 * (1 - p);
            leftArmReloadZ = -0.1 * (1 - p);
          } else {
            const p = (f - 0.72) / 0.28;
            const rack = Math.sin(p * Math.PI);
            reloadPosX = -0.04 * (1 - p);
            reloadPosY = -0.06 * (1 - p);
            reloadRotX = 0.22 * (1 - p) - rack * 0.06;
            reloadRotY = -0.36 * (1 - p);
            reloadRotZ = 0.42 * (1 - p) - rack * 0.14;
            slideReloadZ = -rack * 0.065;
            leftArmReloadZ = -rack * 0.08;
          }
        }
      }

      // Action cycle (shotgun pump & sniper bolt)
      let pumpZ = 0;
      let boltPullZ = 0;
      let boltLiftZ = 0;
      let cycleTiltZ = 0;
      let cycleLeftArmZ = 0;
      let cycleRightArmY = 0;

      if (this.actionCycleTimer > 0 && this.actionCycleDuration > 0) {
        const cf = Math.max(0, Math.min(1, 1 - this.actionCycleTimer / this.actionCycleDuration));
        if (wId === 'shotgun') {
          const pumpWave = cf > 0.12 && cf < 0.88 ? Math.sin(((cf - 0.12) / 0.76) * Math.PI) : 0;
          pumpZ = -pumpWave * 0.125;
          boltPullZ = -pumpWave * 0.055;
          cycleTiltZ = pumpWave * 0.18;
          cycleLeftArmZ = -pumpWave * 0.11;
        } else if (wId === 'sniper_rifle') {
          if (cf < 0.25) {
            boltLiftZ = (cf / 0.25) * 0.95;
          } else if (cf < 0.55) {
            const p = (cf - 0.25) / 0.3;
            boltLiftZ = 0.95;
            boltPullZ = -p * 0.11;
          } else if (cf < 0.82) {
            const p = (cf - 0.55) / 0.27;
            boltLiftZ = 0.95;
            boltPullZ = -(1 - p) * 0.11;
          } else {
            const p = (cf - 0.82) / 0.18;
            boltLiftZ = (1 - p) * 0.95;
          }
          cycleTiltZ = -Math.sin(cf * Math.PI) * 0.18;
          cycleRightArmY = Math.sin(cf * Math.PI) * 0.05;
        }
      }

      // Sprint cant rotation
      const sprintRotY = isSprinting ? 0.52 : 0;
      const sprintRotZ = isSprinting ? -0.34 : 0;
      const recoilZ = this.weaponRecoilKick * (wId === 'shotgun' || wId === 'sniper_rifle' ? 0.11 : 0.075);
      const recoilPitch = this.weaponRecoilKick * (wId === 'pistol' ? 0.28 : 0.2);

      const lerpRate = Math.min(1, Math.max(0.2, dt * 18));
      this.fpViewmodelAnchor.position.x = THREE.MathUtils.lerp(
        this.fpViewmodelAnchor.position.x,
        baseTargetX + idleSwayX + moveSwayX + this.lookSwayX + reloadPosX,
        lerpRate
      );
      this.fpViewmodelAnchor.position.y = THREE.MathUtils.lerp(
        this.fpViewmodelAnchor.position.y,
        baseTargetY + idleSwayY + moveSwayY + this.lookSwayY + swapDropY + reloadPosY,
        lerpRate
      );
      this.fpViewmodelAnchor.position.z = THREE.MathUtils.lerp(
        this.fpViewmodelAnchor.position.z,
        baseTargetZ + recoilZ,
        lerpRate
      );

      this.fpViewmodelAnchor.rotation.x = THREE.MathUtils.lerp(
        this.fpViewmodelAnchor.rotation.x,
        -recoilPitch + swapRotX + reloadRotX,
        lerpRate
      );
      this.fpViewmodelAnchor.rotation.y = THREE.MathUtils.lerp(
        this.fpViewmodelAnchor.rotation.y,
        Math.PI + sprintRotY + reloadRotY + this.lookSwayX * 1.4,
        lerpRate
      );
      this.fpViewmodelAnchor.rotation.z = THREE.MathUtils.lerp(
        this.fpViewmodelAnchor.rotation.z,
        sprintRotZ + reloadRotZ + cycleTiltZ,
        lerpRate
      );

      // Animate articulated weapon parts + 1P gloves/arms
      if (activeFp) {
        if (activeFp.slideOrBoltGroup) {
          const slideRecip =
            wId === 'pistol' || wId === 'assault_rifle' ? -this.slideKickAmount * 0.052 : 0;
          activeFp.slideOrBoltGroup.position.z = slideRecip + slideReloadZ + boltPullZ;
        }
        if (activeFp.boltHandleGroup) {
          activeFp.boltHandleGroup.rotation.z = boltLiftZ;
        }
        if (activeFp.pumpGroup) {
          activeFp.pumpGroup.position.z = pumpZ;
        }
        if (activeFp.magazineGroup) {
          activeFp.magazineGroup.visible = magVisible;
          activeFp.magazineGroup.position.set(0, magOffsetY, magOffsetZ);
        }
      }

      // Position 1P tactical arms per weapon silhouette & action
      this.fpArms.rightArmPivot.position.set(
        -0.045,
        -0.065 + cycleRightArmY * 0.4,
        -0.36 - this.slideKickAmount * 0.015
      );
      const supportZ = wId === 'pistol' ? -0.31 : wId === 'shotgun' ? -0.1 : -0.14;
      const supportX = wId === 'pistol' ? 0.05 : 0.12;
      this.fpArms.leftArmPivot.position.set(
        supportX + leftArmReloadX,
        (wId === 'pistol' ? -0.075 : -0.095) + leftArmReloadY,
        supportZ + leftArmReloadZ + cycleLeftArmZ
      );
    }

    for (const wId of WEAPON_ORDER) {
      const fp = this.fpWeaponModels[wId];
      const tp = this.tpWeaponModels[wId];
      const active = isOnFoot && this.equippedWeaponId === wId;
      if (fp) {
        fp.group.visible = active && isFp && !isSniperScope;
        fp.flashMesh.visible = fp.group.visible && this.muzzleFlashTimer > 0;
      }
      if (tp) {
        tp.group.visible = active && !isFp;
        tp.flashMesh.visible = tp.group.visible && this.muzzleFlashTimer > 0;
      }
    }
  }

  private buildWeaponHudState(): WeaponHudState {
    const spec = this.equippedWeaponId ? WEAPON_SPECS[this.equippedWeaponId] : null;
    const isAiming = this.isCurrentlyAiming();
    const baseSpread = spec
      ? (isAiming ? spec.spreadAdsRad : spec.spreadHipRad) * 620
      : 6;
    const spreadPx = Math.round(
      Math.max(
        4,
        Math.min(
          56,
          baseSpread +
            this.spreadBloom * 520 +
            this.weaponRecoilKick * 18 +
            this.character.speedMs * (this.character.isSprinting ? 1.8 : 1.1)
        )
      )
    );
    const reloadProgress =
      this.isReloading && spec
        ? Math.max(0, Math.min(1, 1 - this.reloadTimer / spec.reloadTimeSec))
        : 0;
    let reloadStageLabel: string | null = null;
    if (this.isReloading && this.equippedWeaponId) {
      if (this.equippedWeaponId === 'shotgun') {
        reloadStageLabel = reloadProgress < 0.76 ? 'LOADING SHELLS' : 'PUMPING';
      } else {
        reloadStageLabel =
          reloadProgress < 0.36
            ? 'EJECTING MAG'
            : reloadProgress < 0.72
            ? 'INSERTING MAG'
            : 'CHAMBERING';
      }
    }
    return {
      equippedWeaponId: this.equippedWeaponId,
      unlockedWeaponIds: Array.from(this.unlockedWeapons),
      inventory: {
        pistol: { ...this.weaponAmmo.pistol },
        shotgun: { ...this.weaponAmmo.shotgun },
        assault_rifle: { ...this.weaponAmmo.assault_rifle },
        sniper_rifle: { ...this.weaponAmmo.sniper_rifle },
      },
      isAiming,
      isReloading: this.isReloading,
      reloadProgress,
      reloadStageLabel,
      isSwapping: this.weaponSwapTimer > 0,
      swapWeaponName: spec ? spec.shortName : null,
      isSprinting: this.character.isSprinting && this.character.speedMs > 5.2,
      crosshairSpreadPx: spreadPx,
      hitmarkerType: this.hitmarkerTimer > 0 ? this.hitmarkerType : 'none',
      activeTarget: this.activeTargetTelemetry,
      nearbyPickupLabel: this.nearbyPickupLabel,
      eliminationsCount: this.combatEliminations,
    };
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this._onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDownLook);
    this.renderer.domElement.removeEventListener('mousedown', this._onMouseDownCombat);
    this.renderer.domElement.removeEventListener('contextmenu', this._onContextMenu);
    this.renderer.domElement.removeEventListener('wheel', this._onWheelWeapon);
    window.removeEventListener('mouseup', this._onMouseUpCombat);
    window.removeEventListener('pointermove', this._onPointerMoveLook);
    window.removeEventListener('pointerup', this._onPointerUpLook);

    this.input.dispose();
    this.sound.dispose();
    for (const spot of this.playerHeadlightSpots) {
      spot.target.parent?.remove(spot.target);
      spot.parent?.remove(spot);
      spot.dispose();
    }
    this.playerHeadlightSpots = [];
    this.playerRig.dispose();
    this.aiRigs.forEach((r) => r.dispose());
    this.shops.dispose();
    this.homeEstate.dispose();
    this.combat.dispose();
    this.fpArms.dispose();
    Object.values(this.fpWeaponModels).forEach((m) => m?.dispose());
    Object.values(this.tpWeaponModels).forEach((m) => m?.dispose());
    this.world.dispose();
    this.showroom.dispose();
    this.env.dispose();
    this.particles.dispose();
    this.skidmarks.dispose();
    this.traffic.dispose();
    this.pedestrians.dispose();
    this.police.dispose();
    this.character.dispose();
    this.textures.dispose();
    this.missionBeaconMesh.geometry.dispose();
    this.missionBeaconMat.dispose();
    this.checkpointGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.finishBannerTex.dispose();
    this.nextCheckpointBeacon.geometry.dispose();
    this.nextCheckpointMat.dispose();
    this.studioEnvTexture.dispose();
    Object.values(this.outdoorEnvTextures).forEach((t) => t.dispose());
    if (this.gtaoPass) this.gtaoPass.dispose();
    if (this.bloomPass) this.bloomPass.dispose();
    if (this.smaaPass) this.smaaPass.dispose();
    if (this.composerTarget) this.composerTarget.dispose();
    if (this.composer) {
      this.composer.dispose();
    }

    this.renderer.renderLists?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export type { StaticCollider };
