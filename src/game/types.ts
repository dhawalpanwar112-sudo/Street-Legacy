export type CarCategory =
  | 'Sports'
  | 'Muscle'
  | 'Supercar'
  | 'Hypercar'
  | 'SUV'
  | 'Off-Road'
  | 'Racing'
  | 'Motorcycle';

export type Drivetrain = 'RWD' | 'AWD' | 'FWD';

export type CarBodyStyle =
  | 'bmw_m4'
  | 'bmw_m3'
  | 'bmw_m5'
  | 'supra_rz'
  | 'nissan_gtr'
  | 'challenger_srt'
  | 'mustang_dh'
  | 'amg_gt'
  | 'porsche_gt3rs'
  | 'lambo_huracan'
  | 'audi_r8'
  | 'ferrari_488'
  | 'mclaren_720s'
  | 'lambo_aventador'
  | 'ferrari_sf90'
  | 'lambo_revuelto'
  | 'obsidian_gt'
  | 'bugatti_chiron'
  | 'koenigsegg_jesko'
  | 'suv_x6m'
  | 'baja_nomad'
  | 'gt3_racer'
  | 'moto_sport'
  | 'moto_street'
  | 'moto_dirt';

export type SoundProfileId =
  | 'inline6_turbo'
  | 'v8_biturbo'
  | 'v10_na'
  | 'v12_exotic'
  | 'v8_flatplane'
  | 'flat6_gt3'
  | 'v6_tt'
  | 'w16_quad'
  | 'v8_supercharged'
  | 'offroad_v8'
  | 'moto_inline4'
  | 'moto_twin'
  | 'moto_single';

export type RimStyle =
  | 'multispoke'
  | 'yspoke'
  | 'deepdish'
  | 'turbine'
  | 'rally'
  | 'carbon5'
  | 'centerlock';
export type TireCompound = 'street' | 'semislick' | 'offroad' | 'drift';
export type SpoilerStyle = 'none' | 'ducktail' | 'gtwing' | 'bajarack';
export type BodyKitStyle = 'stock' | 'street' | 'widebody';
export type PaintFinish = 'metallic' | 'gloss' | 'matte' | 'satin';
export type WindowTint = 'clear' | 'smoke' | 'dark';

export interface CarCustomization {
  paintColor: string;
  paintFinish: PaintFinish;
  rimStyle: RimStyle;
  rimColor: string;
  caliperColor?: string;
  windowTint?: WindowTint;
  tireCompound: TireCompound;
  spoilerStyle: SpoilerStyle;
  bodyKit: BodyKitStyle;
  engineLevel: number; // 0..3
  suspensionLevel: number; // 0..3
  brakesLevel: number; // 0..3
  transmissionLevel: number; // 0..3
  nitroInstalled: boolean;
}

export interface CarSpec {
  id: string;
  name: string;
  manufacturer: string;
  inspiredBy: string;
  vehicleType?: 'car' | 'motorcycle';
  bodyStyle: CarBodyStyle;
  soundProfile: SoundProfileId;
  category: CarCategory;
  year: number;
  price: number;
  unlockedByDefault: boolean;
  drivetrain: Drivetrain;
  maxSpeedKmh: number;
  acceleration0to100: number; // seconds
  handlingRating: number; // 1..100
  brakingRating: number; // 1..100
  horsepower: number;
  torqueNm: number;
  weightKg: number;
  defaultColor: string;
  dimensions: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
    trackWidth: number;
    wheelRadius: number;
    wheelWidth: number;
    groundClearance: number;
    cabinOffsetZ: number;
    cabinLength: number;
    hoodSlope: number;
  };
  description: string;
}

export type TimeOfDay = 'sunrise' | 'morning' | 'afternoon' | 'sunset' | 'night';
export type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'heavy_rain' | 'fog';
export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export type ResolutionPreset = 'auto' | '720p' | '1080p' | '1440p' | '4k';

export interface CustomGraphicsOptions {
  shadows: boolean;
  bloom: boolean;
  reflections: boolean;
  clouds: boolean;
  ambientOcclusion: boolean;
  antialiasing: boolean;
  drawDistance: 'near' | 'medium' | 'far';
}

export interface DeviceGraphicsCapabilities {
  isMobile: boolean;
  isSoftwareGl: boolean;
  maxRenderbufferSize: number;
  maxTextureSize: number;
  maxSamples: number;
  nativeScreenWidth: number;
  nativeScreenHeight: number;
  recommendedQuality: Exclude<GraphicsQuality, 'auto' | 'custom'>;
  recommendedResolution: ResolutionPreset;
  supports1080p: boolean;
  supports1440p: boolean;
  supports4k: boolean;
  supportsAO: boolean;
}

export type CameraMode = 'chase' | 'close' | 'hood' | 'cockpit';
export type MobileControlMode = 'buttons' | 'wheel' | 'joystick';
export type PlayerControlMode = 'driving' | 'on_foot';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type TrafficDensity = 'off' | 'low' | 'medium' | 'high';
export type TrafficVehicleClass = 'car' | 'bus' | 'truck' | 'motorcycle';
export type SignalPhase = 'ns_green' | 'ns_amber' | 'ew_green' | 'ew_amber';

export interface IntersectionSignalInfo {
  id: string;
  x: number;
  z: number;
  rotY: number;
  halfWidthNs: number;
  halfWidthEw: number;
}

export interface TrafficSignalSnapshot {
  phase: SignalPhase;
  timer: number;
  cycleDuration: number;
  intersections: IntersectionSignalInfo[];
}

export type GameMode =
  | 'free_roam'
  | 'circuit'
  | 'sprint'
  | 'street'
  | 'drift'
  | 'time_trial'
  | 'offroad';

export type SurfaceType = 'asphalt' | 'circuit' | 'dirt' | 'sand' | 'grass' | 'bridge';

export interface RaceEvent {
  id: string;
  title: string;
  mode: Exclude<GameMode, 'free_roam'>;
  district: string;
  description: string;
  laps: number;
  opponentsCount: number;
  recommendedCategory: CarCategory | 'Any';
  rewardCredits: number;
  rewardXp: number;
  targetTimeSec?: number;
  targetDriftScore?: number;
  timeOfDay?: TimeOfDay;
  weather?: WeatherType;
  waypoints: Array<{ x: number; z: number; width?: number }>;
  isLoop: boolean;
}

export interface WorldLandmark {
  id: string;
  name: string;
  type: 'garage' | 'safehouse' | 'gas_station' | 'viewpoint' | 'circuit' | 'city' | 'speed_trap' | 'tactical_range';
  x: number;
  z: number;
  description: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  rewardCredits: number;
}

export interface CareerMission {
  id: string;
  title: string;
  description: string;
  category: 'Racing' | 'Drifting' | 'Speed' | 'Exploration' | 'Garage';
  rewardCredits: number;
  rewardXp: number;
  target: number;
  getProgress: (save: PlayerSaveData) => number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  resolutionPreset: ResolutionPreset;
  customGraphics: CustomGraphicsOptions;
  timeOfDay: TimeOfDay;
  dynamicTime: boolean;
  weather: WeatherType;
  masterVolume: number; // 0..1
  engineVolume: number; // 0..1
  environmentVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  sfxEnabled: boolean;
  mobileControlsMode: MobileControlMode;
  showTouchControlsOnDesktop: boolean;
  aiDifficulty: AIDifficulty;
  trafficDensity: TrafficDensity;
  unitSystem: 'kmh';
}

export interface StoryMissionStage {
  type: 'goto' | 'deliver' | 'evade' | 'collect_vehicle';
  label: string;
  x: number;
  z: number;
  radius: number;
  targetWantedLevel?: number;
  spawnVehicleId?: string;
}

export interface StoryMission {
  id: string;
  title: string;
  giver: string;
  giverRole?: string;
  giverX?: number;
  giverZ?: number;
  giverShirtColor?: string;
  dialogueIntro?: string;
  dialogueAccept?: string;
  district: string;
  description: string;
  rewardCredits: number;
  rewardXp: number;
  timeLimitSec?: number;
  stages: StoryMissionStage[];
}

export type OnFootCameraMode = 'third_person' | 'first_person';

export type ShopItemEffect =
  | 'heal'
  | 'stamina'
  | 'armor'
  | 'nitro'
  | 'wanted_clear'
  | 'outfit';

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: 'consumable' | 'gear' | 'vehicle_supply' | 'apparel';
  effectType: ShopItemEffect;
  effectValue: number;
  outfitColor?: string;
  repeatable: boolean;
  badge?: string;
}

export type ShopKind =
  | 'general'
  | 'auto_tactical'
  | 'apparel'
  | 'barber'
  | 'weapon_shop'
  | 'safehouse'
  | 'civic';

export type CharacterClothingSlot =
  | 'top'
  | 'pants'
  | 'shoes'
  | 'hat'
  | 'hairstyle'
  | 'hair_color'
  | 'facial_hair'
  | 'eyewear';

export interface CharacterAppearance {
  topId: string;
  pantsId: string;
  shoesId: string;
  hatId: string;
  hairstyleId: string;
  hairColor: string;
  skinToneId: string;
  eyeColorId: string;
  facialHairId: string;
  eyewearId: string;
}

export interface ShopDefinition {
  id: string;
  kind?: ShopKind;
  name: string;
  tagline: string;
  shopkeeperName: string;
  shopkeeperRole: string;
  greeting: string;
  district: string;
  x: number;
  z: number;
  yaw: number;
  width: number;
  depth: number;
  height: number;
  accentColor: string;
  floorStyle: 'checkered' | 'concrete' | 'wood';
  keeperShirtColor: string;
  items: ShopItem[];
}

export interface ShopInteractionState {
  shopId: string;
  shopKind?: ShopKind;
  shopName: string;
  shopkeeperName: string;
  action: 'door' | 'counter';
  doorOpen: boolean;
  nearDoor: boolean;
  insideShop: boolean;
  promptText: string;
}

export type NpcKind = 'citizen' | 'mission_giver';

export interface NpcInteractionState {
  npcId: string;
  name: string;
  role: string;
  kind: NpcKind;
  missionId?: string;
  missionTitle?: string;
  missionCompleted?: boolean;
  promptText: string;
}

export interface ActiveNpcDialogue {
  npcId: string;
  name: string;
  role: string;
  kind: NpcKind;
  district: string;
  greeting: string;
  topics: Array<{
    id: string;
    label: string;
    reply: string;
  }>;
  mission: {
    id: string;
    title: string;
    description: string;
    rewardCredits: number;
    rewardXp: number;
    stagesCount: number;
    timeLimitSec?: number;
    alreadyCompleted: boolean;
    alreadyActive: boolean;
  } | null;
}

export type WeaponId = 'pistol' | 'shotgun' | 'assault_rifle' | 'sniper_rifle';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: 'Sidearm' | 'Shotgun' | 'Assault Rifle' | 'Sniper Rifle';
  slotKey: '1' | '2' | '3' | '4';
  damage: number;
  headshotMultiplier: number;
  pellets: number;
  spreadHipRad: number;
  spreadAdsRad: number;
  fireRateRpm: number;
  autoFire: boolean;
  rangeM: number;
  magSize: number;
  startingReserve: number;
  maxReserve: number;
  reloadTimeSec: number;
  adsFov: number;
  tpsAdsDist: number;
  recoilKick: number;
  recoilPitchRad: number;
  tracerColor: number;
  accentColor: string;
  price?: number;
  ammoPackPrice?: number;
  ammoPackAmount?: number;
  description: string;
  pickupHint: string;
}

export interface WeaponAmmoState {
  mag: number;
  reserve: number;
}

export interface CombatTargetTelemetry {
  id: string;
  name: string;
  role: 'static_dummy' | 'moving_target' | 'heavy_bot';
  health: number;
  maxHealth: number;
  lastDamage: number;
  wasHeadshot: boolean;
}

export interface WeaponHudState {
  equippedWeaponId: WeaponId | null;
  unlockedWeaponIds: WeaponId[];
  inventory: Record<WeaponId, WeaponAmmoState>;
  isAiming: boolean;
  isReloading: boolean;
  reloadProgress: number;
  reloadStageLabel?: string | null;
  isSwapping?: boolean;
  swapWeaponName?: string | null;
  isSprinting?: boolean;
  crosshairSpreadPx: number;
  hitmarkerType: 'none' | 'hit' | 'headshot' | 'kill';
  activeTarget: CombatTargetTelemetry | null;
  nearbyPickupLabel: string | null;
  eliminationsCount: number;
}

export type EstateZone = 'house' | 'garage';

export type EstateRoomName =
  | 'Living Room'
  | 'Entrance Foyer'
  | 'Bedroom'
  | 'Kitchen'
  | 'Personal Garage';

export type EstateInteractionAction =
  | 'front_door'
  | 'garage_link_door'
  | 'garage_bay_door'
  | 'garage_terminal'
  | 'wardrobe'
  | 'garage_car';

export interface EstateInteractionState {
  action: EstateInteractionAction;
  bayIndex?: number;
  carId?: string;
  carName?: string;
  doorOpen?: boolean;
  promptText: string;
}

export interface SavedPlayerLocation {
  zone: 'house' | 'garage' | 'city';
  controlMode: PlayerControlMode;
  x: number;
  y: number;
  z: number;
  yaw: number;
  carX: number;
  carZ: number;
  carYaw: number;
  vehicleOutsideGarage: boolean;
}

export interface PlayerSaveData {
  credits: number;
  xp: number;
  level: number;
  selectedCarId: string;
  unlockedCarIds: string[];
  garageSlots: string[];
  favoriteCarIds: string[];
  savedLocation?: SavedPlayerLocation;
  customizations: Record<string, CarCustomization>;
  completedEventIds: string[];
  completedStoryMissionIds: string[];
  bestEventTimes: Record<string, number>;
  bestDriftScores: Record<string, number>;
  discoveredLandmarks: string[];
  unlockedAchievements: string[];
  completedMissionIds: string[];
  ownedShopItemIds: string[];
  equippedOutfitId: string;
  ownedCharacterItemIds: string[];
  characterAppearance: CharacterAppearance;
  playerArmor: number;
  unlockedWeaponIds: WeaponId[];
  equippedWeaponId: WeaponId | null;
  weaponAmmo: Record<WeaponId, WeaponAmmoState>;
  combatEliminations: number;
  speedTrapBestKmh: number;
  eventsWonCount: number;
  policeEscapesCount: number;
  bustedCount: number;
  totalDistanceKm: number;
  topSpeedReachedKmh: number;
  settings: GameSettings;
}

export interface NearbyVehiclePrompt {
  id: string;
  label: string;
  vehicleType: 'car' | 'motorcycle';
  source: 'owned' | 'parked' | 'traffic' | 'police';
  occupied: boolean;
}

export interface HudTelemetry {
  controlMode: PlayerControlMode;
  onFootCameraMode: OnFootCameraMode;
  playerHealth: number; // 0..100
  playerArmor: number; // 0..100
  playerStamina: number; // 0..100
  isSprinting: boolean;
  isOnMotorcycle: boolean;
  nearbyVehicle: NearbyVehiclePrompt | null;
  insideShop: { id: string; name: string; accentColor: string; kind?: ShopKind } | null;
  shopInteraction: ShopInteractionState | null;
  insideEstateZone: EstateZone | null;
  insideEstateRoom: EstateRoomName | null;
  estateInteraction: EstateInteractionState | null;
  vehicleOutsideGarage: boolean;
  npcInteraction: NpcInteractionState | null;
  wantedLevel: number; // 0..5
  wantedEvading: boolean;
  wantedEvadeProgress: number; // 0..1
  bustedProgress: number; // 0..1
  policeAlertText?: string | null;
  policeEvadeReason?: 'out_of_sight' | 'hidden_interior' | 'heat_cleared' | null;
  policeUnitCount?: number;
  policePositions: Array<{
    x: number;
    z: number;
    yaw: number;
    sirenPhase: number;
    spotted?: boolean;
    unitType?: 'patrol' | 'interceptor' | 'enforcer';
  }>;
  policeRoadblockPositions?: Array<{ x: number; z: number; yaw: number }>;
  policeOfficerPositions?: Array<{ x: number; z: number; yaw: number; chasing: boolean }>;
  parkedVehiclePositions: Array<{ x: number; z: number; vehicleType: 'car' | 'motorcycle' }>;
  missionGiverPositions: Array<{ id: string; title: string; giver: string; x: number; z: number; completed: boolean }>;
  activeStoryMission: {
    id: string;
    title: string;
    giver: string;
    stageLabel: string;
    stageIndex: number;
    totalStages: number;
    timeRemainingSec: number | null;
  } | null;
  nearbyStoryMission: { id: string; title: string; giver: string; rewardCredits: number } | null;
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: string; // 'R', 'N', '1'..'6'
  nitro: number; // 0..100
  isBoosting: boolean;
  isDrifting: boolean;
  driftScoreCurrent: number;
  driftMultiplier: number;
  driftComboTimer: number;
  surface: SurfaceType;
  headlightsOn: boolean;
  cameraMode: CameraMode;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  // Active event telemetry
  activeEventId: string | null;
  activeEventTitle: string | null;
  activeMode: GameMode;
  raceState: 'roaming' | 'countdown' | 'racing' | 'finished';
  countdownValue: number;
  lap: number;
  totalLaps: number;
  checkpointIndex: number;
  totalCheckpoints: number;
  position: number;
  totalRacers: number;
  elapsedTimeSec: number;
  totalDriftPoints: number;
  targetDriftScore: number;
  targetTimeSec: number;
  nextWaypointX: number | null;
  nextWaypointZ: number | null;
  nextWaypointDistM: number | null;
  nextWaypointBearingRad: number | null;
  navTargetLabel: string | null;
  wrongWay: boolean;
  opponentPositions: Array<{ x: number; z: number; color: string }>;
  nearbyLandmark: WorldLandmark | null;
  notificationText: string | null;
  weaponState: WeaponHudState;
}

export interface PerfDiagnosticsSnapshot {
  fps: number;
  frameTimeMs: number;
  maxFrameTimeMs: number;
  cpuUpdateMs: number;
  cpuSimMs: number;
  cpuRenderMs: number;
  renderedObjects: number;
  drawCalls: number;
  triangles: number;
  activeNpcs: number;
  activeVehicles: number;
  memoryUsedMb: number | null;
  memoryLimitMb: number | null;
  geometries: number;
  textures: number;
  shaderPrograms: number;
  zoneLabel: string;
  qualityTier: string;
  renderWidth: number;
  renderHeight: number;
  indoorCulled: boolean;
  usingComposer: boolean;
}
