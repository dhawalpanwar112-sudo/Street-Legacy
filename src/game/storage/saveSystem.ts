import { CAR_CATALOG, createDefaultCustomization } from '../data/cars';
import {
  ALL_CHARACTER_ITEMS,
  DEFAULT_CHARACTER_APPEARANCE,
  DEFAULT_OWNED_CHARACTER_ITEM_IDS,
  EYE_COLORS,
  EYEWEAR_ITEMS,
  FACIAL_HAIR_ITEMS,
  HAIRSTYLE_ITEMS,
  HAT_ITEMS,
  PANTS_ITEMS,
  SHOE_ITEMS,
  SKIN_TONES,
  TOP_ITEMS,
} from '../data/characterItems';
import { DEFAULT_OUTFIT_ID } from '../data/shops';
import { createInitialWeaponAmmo, WEAPON_ORDER, WEAPON_SPECS } from '../data/weapons';
import { HOME_ESTATE_CONFIG } from '../data/worldMap';
import {
  CarCustomization,
  CharacterAppearance,
  GameSettings,
  PlayerSaveData,
  SavedPlayerLocation,
  TrafficDensity,
  WeaponAmmoState,
  WeaponId,
} from '../types';

export const MAX_PERSONAL_GARAGE_SLOTS = 8;

export function normalizeGarageSlots(unlockedCarIds: string[], rawSlots?: string[]): string[] {
  const validSet = new Set(unlockedCarIds);
  const result: string[] = [];
  if (Array.isArray(rawSlots)) {
    for (const id of rawSlots) {
      if (validSet.has(id) && !result.includes(id)) {
        result.push(id);
        if (result.length >= MAX_PERSONAL_GARAGE_SLOTS) break;
      }
    }
  }
  for (const id of unlockedCarIds) {
    if (!result.includes(id)) {
      result.push(id);
      if (result.length >= MAX_PERSONAL_GARAGE_SLOTS) break;
    }
  }
  return result;
}

export function createInitialSavedLocation(): SavedPlayerLocation {
  const firstBay = HOME_ESTATE_CONFIG.garageBays[0];
  return {
    zone: 'house',
    controlMode: 'on_foot',
    x: HOME_ESTATE_CONFIG.spawnPose.x,
    y: HOME_ESTATE_CONFIG.spawnPose.y,
    z: HOME_ESTATE_CONFIG.spawnPose.z,
    yaw: HOME_ESTATE_CONFIG.spawnPose.yaw,
    carX: firstBay.x,
    carZ: firstBay.z,
    carYaw: firstBay.yaw,
    vehicleOutsideGarage: false,
  };
}

const DB_NAME = 'street_legacy_local_db';
const LEGACY_DB_NAME = 'apex_horizon_local_db';
const STORE_NAME = 'player_save';
const SAVE_KEY = 'profile_v1';
const LOCALSTORAGE_KEY = 'street_legacy_save_v1';
const LEGACY_LOCALSTORAGE_KEY = 'apex_horizon_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'auto',
  resolutionPreset: 'auto',
  customGraphics: {
    shadows: true,
    bloom: true,
    reflections: true,
    clouds: true,
    ambientOcclusion: true,
    antialiasing: true,
    drawDistance: 'far',
  },
  timeOfDay: 'afternoon',
  dynamicTime: false,
  weather: 'sunny',
  masterVolume: 0.85,
  engineVolume: 0.85,
  environmentVolume: 0.7,
  musicVolume: 0.55,
  sfxVolume: 0.8,
  musicEnabled: true,
  sfxEnabled: true,
  mobileControlsMode: 'joystick',
  showTouchControlsOnDesktop: false,
  aiDifficulty: 'medium',
  trafficDensity: 'medium',
  unitSystem: 'kmh',
};

export function createInitialSaveData(): PlayerSaveData {
  const customizations: Record<string, CarCustomization> = {};
  for (const car of CAR_CATALOG) {
    customizations[car.id] = createDefaultCustomization(car);
  }
  const unlockedCarIds = CAR_CATALOG.filter((c) => c.unlockedByDefault).map((c) => c.id);
  const favoriteCarIds = unlockedCarIds.includes('spectre_black_gt')
    ? ['spectre_black_gt']
    : unlockedCarIds.slice(0, 1);

  return {
    credits: 120000,
    xp: 0,
    level: 1,
    selectedCarId: 'apex_solis_gt',
    unlockedCarIds,
    garageSlots: normalizeGarageSlots(unlockedCarIds),
    favoriteCarIds,
    savedLocation: createInitialSavedLocation(),
    customizations,
    completedEventIds: [],
    completedStoryMissionIds: [],
    bestEventTimes: {},
    bestDriftScores: {},
    discoveredLandmarks: [],
    unlockedAchievements: [],
    completedMissionIds: [],
    ownedShopItemIds: [DEFAULT_OUTFIT_ID],
    equippedOutfitId: DEFAULT_OUTFIT_ID,
    ownedCharacterItemIds: [...DEFAULT_OWNED_CHARACTER_ITEM_IDS],
    characterAppearance: { ...DEFAULT_CHARACTER_APPEARANCE },
    playerArmor: 0,
    unlockedWeaponIds: [],
    equippedWeaponId: null,
    weaponAmmo: createInitialWeaponAmmo(),
    combatEliminations: 0,
    speedTrapBestKmh: 0,
    eventsWonCount: 0,
    policeEscapesCount: 0,
    bustedCount: 0,
    totalDistanceKm: 0,
    topSpeedReachedKmh: 0,
    settings: {
      ...DEFAULT_SETTINGS,
      customGraphics: { ...DEFAULT_SETTINGS.customGraphics },
    },
  };
}

function mergeWithDefaults(raw: Partial<PlayerSaveData> | null): PlayerSaveData {
  const base = createInitialSaveData();
  if (!raw) return base;
  const rawSettings = raw.settings || ({} as Partial<GameSettings>);
  const mergedCustomizations: Record<string, CarCustomization> = { ...base.customizations };
  if (raw.customizations) {
    for (const [id, custom] of Object.entries(raw.customizations)) {
      mergedCustomizations[id] = {
        ...(base.customizations[id] || createDefaultCustomization(CAR_CATALOG[0])),
        ...custom,
      };
    }
  }

  const validUnlockedWeapons = Array.from(
    new Set((raw.unlockedWeaponIds || []).filter((id): id is WeaponId => WEAPON_ORDER.includes(id)))
  );
  const mergedAmmo: Record<WeaponId, WeaponAmmoState> = { ...base.weaponAmmo };
  if (raw.weaponAmmo) {
    for (const id of WEAPON_ORDER) {
      const entry = raw.weaponAmmo[id];
      const spec = WEAPON_SPECS[id];
      if (entry) {
        mergedAmmo[id] = {
          mag: Math.max(0, Math.min(spec.magSize, Math.round(Number(entry.mag) || 0))),
          reserve: Math.max(0, Math.min(spec.maxReserve, Math.round(Number(entry.reserve) || 0))),
        };
      }
    }
  }
  const equippedWeaponId =
    raw.equippedWeaponId && validUnlockedWeapons.includes(raw.equippedWeaponId)
      ? raw.equippedWeaponId
      : null;

  const validCharacterItemIds = new Set(ALL_CHARACTER_ITEMS.map((it) => it.id));
  const legacyOwnedApparel = (raw.ownedShopItemIds || []).filter((id) => validCharacterItemIds.has(id));
  const ownedCharacterItemIds = Array.from(
    new Set([
      ...DEFAULT_OWNED_CHARACTER_ITEM_IDS,
      ...legacyOwnedApparel,
      ...(raw.ownedCharacterItemIds || []).filter((id) => validCharacterItemIds.has(id)),
    ])
  );

  const rawAppearance = (raw.characterAppearance || {}) as Partial<CharacterAppearance>;
  const resolvedTopId =
    rawAppearance.topId && TOP_ITEMS.some((t) => t.id === rawAppearance.topId)
      ? rawAppearance.topId
      : raw.equippedOutfitId && TOP_ITEMS.some((t) => t.id === raw.equippedOutfitId)
      ? raw.equippedOutfitId
      : DEFAULT_CHARACTER_APPEARANCE.topId;

  const characterAppearance: CharacterAppearance = {
    topId: resolvedTopId,
    pantsId:
      rawAppearance.pantsId && PANTS_ITEMS.some((p) => p.id === rawAppearance.pantsId)
        ? rawAppearance.pantsId
        : DEFAULT_CHARACTER_APPEARANCE.pantsId,
    shoesId:
      rawAppearance.shoesId && SHOE_ITEMS.some((s) => s.id === rawAppearance.shoesId)
        ? rawAppearance.shoesId
        : DEFAULT_CHARACTER_APPEARANCE.shoesId,
    hatId:
      rawAppearance.hatId && HAT_ITEMS.some((h) => h.id === rawAppearance.hatId)
        ? rawAppearance.hatId
        : DEFAULT_CHARACTER_APPEARANCE.hatId,
    hairstyleId:
      rawAppearance.hairstyleId && HAIRSTYLE_ITEMS.some((h) => h.id === rawAppearance.hairstyleId)
        ? rawAppearance.hairstyleId
        : DEFAULT_CHARACTER_APPEARANCE.hairstyleId,
    hairColor:
      typeof rawAppearance.hairColor === 'string' && /^#[0-9a-f]{6}$/i.test(rawAppearance.hairColor)
        ? rawAppearance.hairColor
        : DEFAULT_CHARACTER_APPEARANCE.hairColor,
    skinToneId:
      rawAppearance.skinToneId && SKIN_TONES.some((st) => st.id === rawAppearance.skinToneId)
        ? rawAppearance.skinToneId
        : DEFAULT_CHARACTER_APPEARANCE.skinToneId,
    eyeColorId:
      rawAppearance.eyeColorId && EYE_COLORS.some((ec) => ec.id === rawAppearance.eyeColorId)
        ? rawAppearance.eyeColorId
        : DEFAULT_CHARACTER_APPEARANCE.eyeColorId,
    facialHairId:
      rawAppearance.facialHairId && FACIAL_HAIR_ITEMS.some((f) => f.id === rawAppearance.facialHairId)
        ? rawAppearance.facialHairId
        : DEFAULT_CHARACTER_APPEARANCE.facialHairId,
    eyewearId:
      rawAppearance.eyewearId && EYEWEAR_ITEMS.some((e) => e.id === rawAppearance.eyewearId)
        ? rawAppearance.eyewearId
        : DEFAULT_CHARACTER_APPEARANCE.eyewearId,
  };

  const unlockedCarIds = Array.from(new Set([...base.unlockedCarIds, ...(raw.unlockedCarIds || [])]));
  const garageSlots = normalizeGarageSlots(unlockedCarIds, raw.garageSlots);
  const validUnlockedSet = new Set(unlockedCarIds);
  const favoriteCarIds = Array.isArray(raw.favoriteCarIds)
    ? Array.from(new Set(raw.favoriteCarIds.filter((id) => validUnlockedSet.has(id))))
    : [...base.favoriteCarIds];
  const selectedCarId =
    raw.selectedCarId && validUnlockedSet.has(raw.selectedCarId)
      ? raw.selectedCarId
      : base.selectedCarId;

  const rawLoc = raw.savedLocation;
  const savedLocation: SavedPlayerLocation =
    rawLoc &&
    typeof rawLoc.x === 'number' &&
    typeof rawLoc.z === 'number' &&
    Number.isFinite(rawLoc.x) &&
    Number.isFinite(rawLoc.z)
      ? {
          zone:
            rawLoc.zone === 'house' || rawLoc.zone === 'garage' || rawLoc.zone === 'city'
              ? rawLoc.zone
              : 'house',
          controlMode: rawLoc.controlMode === 'driving' ? 'driving' : 'on_foot',
          x: rawLoc.x,
          y: typeof rawLoc.y === 'number' && Number.isFinite(rawLoc.y) ? rawLoc.y : HOME_ESTATE_CONFIG.floorY,
          z: rawLoc.z,
          yaw: typeof rawLoc.yaw === 'number' && Number.isFinite(rawLoc.yaw) ? rawLoc.yaw : 0,
          carX: typeof rawLoc.carX === 'number' && Number.isFinite(rawLoc.carX) ? rawLoc.carX : HOME_ESTATE_CONFIG.garageBays[0].x,
          carZ: typeof rawLoc.carZ === 'number' && Number.isFinite(rawLoc.carZ) ? rawLoc.carZ : HOME_ESTATE_CONFIG.garageBays[0].z,
          carYaw: typeof rawLoc.carYaw === 'number' && Number.isFinite(rawLoc.carYaw) ? rawLoc.carYaw : HOME_ESTATE_CONFIG.garageBays[0].yaw,
          vehicleOutsideGarage: Boolean(rawLoc.vehicleOutsideGarage),
        }
      : createInitialSavedLocation();

  return {
    ...base,
    ...raw,
    selectedCarId,
    unlockedCarIds,
    garageSlots,
    favoriteCarIds,
    savedLocation,
    completedStoryMissionIds: Array.from(new Set(raw.completedStoryMissionIds || [])),
    completedMissionIds: Array.from(new Set(raw.completedMissionIds || [])),
    ownedShopItemIds: Array.from(new Set([DEFAULT_OUTFIT_ID, ...(raw.ownedShopItemIds || [])])),
    equippedOutfitId: resolvedTopId,
    ownedCharacterItemIds,
    characterAppearance,
    playerArmor: typeof raw.playerArmor === 'number' ? Math.max(0, Math.min(100, raw.playerArmor)) : 0,
    unlockedWeaponIds: validUnlockedWeapons,
    equippedWeaponId,
    weaponAmmo: mergedAmmo,
    combatEliminations: Math.max(0, Math.round(Number(raw.combatEliminations) || 0)),
    speedTrapBestKmh: raw.speedTrapBestKmh || 0,
    eventsWonCount: raw.eventsWonCount || (raw.completedEventIds?.length || 0),
    policeEscapesCount: raw.policeEscapesCount || 0,
    bustedCount: raw.bustedCount || 0,
    customizations: mergedCustomizations,
    settings: {
      ...base.settings,
      ...rawSettings,
      trafficDensity: (['off', 'low', 'medium', 'high'].includes(
        String(rawSettings.trafficDensity)
      )
        ? rawSettings.trafficDensity
        : base.settings.trafficDensity) as TrafficDensity,
      customGraphics: {
        ...base.settings.customGraphics,
        ...(rawSettings.customGraphics || {}),
      },
    },
  };
}

function openDB(name = DB_NAME): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readDbRecord(dbName: string): Promise<Partial<PlayerSaveData> | null> {
  const db = await openDB(dbName);
  if (!db) return null;
  try {
    return await new Promise<Partial<PlayerSaveData> | null>((resolve) => {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        resolve(null);
        return;
      }
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SAVE_KEY);
      req.onsuccess = () => resolve((req.result as Partial<PlayerSaveData>) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function hasLegacyDbRecord(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  try {
    if (typeof indexedDB.databases === 'function') {
      const list = await indexedDB.databases();
      if (!list.some((info) => info.name === LEGACY_DB_NAME)) {
        return false;
      }
    } else {
      return false;
    }
    const legacyData = await readDbRecord(LEGACY_DB_NAME);
    return Boolean(legacyData && typeof legacyData === 'object');
  } catch {
    return false;
  }
}

export async function hasExistingSaveData(): Promise<boolean> {
  try {
    const raw = localStorage.getItem(LOCALSTORAGE_KEY) || localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return true;
    }
  } catch {
    // Ignore parse errors
  }
  const dbRecord = await readDbRecord(DB_NAME);
  if (dbRecord && typeof dbRecord === 'object') return true;
  if (await hasLegacyDbRecord()) return true;
  return false;
}

export async function loadSaveData(): Promise<PlayerSaveData> {
  const primaryIdb = await readDbRecord(DB_NAME);
  if (primaryIdb) {
    return mergeWithDefaults(primaryIdb);
  }

  try {
    const raw = localStorage.getItem(LOCALSTORAGE_KEY);
    if (raw) {
      return mergeWithDefaults(JSON.parse(raw) as Partial<PlayerSaveData>);
    }
  } catch {
    // Ignore storage errors
  }

  // Fallback migration from previous save namespace
  try {
    const legacyRaw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
    if (legacyRaw) {
      const migrated = mergeWithDefaults(JSON.parse(legacyRaw) as Partial<PlayerSaveData>);
      await persistSaveData(migrated);
      return migrated;
    }
  } catch {
    // Ignore legacy storage parse errors
  }

  if (await hasLegacyDbRecord()) {
    const legacyIdb = await readDbRecord(LEGACY_DB_NAME);
    if (legacyIdb) {
      const migrated = mergeWithDefaults(legacyIdb);
      await persistSaveData(migrated);
      return migrated;
    }
  }

  return createInitialSaveData();
}

export async function persistSaveData(data: PlayerSaveData): Promise<void> {
  try {
    localStorage.setItem(LOCALSTORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
  const db = await openDB(DB_NAME);
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(data, SAVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore IndexedDB write error
    }
  }
}

export async function resetSaveData(): Promise<PlayerSaveData> {
  try {
    localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors
  }
  const fresh = createInitialSaveData();
  await persistSaveData(fresh);
  return fresh;
}
