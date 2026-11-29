import * as THREE from 'three';
import { EstateRoomName, EstateZone, SurfaceType, WorldLandmark } from '../types';

export const WORLD_HALF_SIZE = 1500;

export interface EstateRoomBox {
  name: EstateRoomName;
  zone: EstateZone;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export interface EstateBaySlot {
  index: number;
  label: string;
  x: number;
  z: number;
  yaw: number;
}

export const HOME_ESTATE_CONFIG = {
  floorY: 2.64,
  footprint: {
    xMin: -50,
    xMax: -22,
    zMin: 84,
    zMax: 126,
  },
  houseBounds: {
    xMin: -48,
    xMax: -26,
    zMin: 84,
    zMax: 104,
    ceilingY: 7.24,
  },
  garageBounds: {
    xMin: -50,
    xMax: -22,
    zMin: 104,
    zMax: 126,
    ceilingY: 8.04,
  },
  rooms: [
    { name: 'Bedroom', zone: 'house', xMin: -48, xMax: -36, zMin: 84, zMax: 94 },
    { name: 'Kitchen', zone: 'house', xMin: -48, xMax: -36, zMin: 94, zMax: 104 },
    { name: 'Entrance Foyer', zone: 'house', xMin: -31.2, xMax: -26, zMin: 85.5, zMax: 93.5 },
    { name: 'Living Room', zone: 'house', xMin: -36, xMax: -26, zMin: 84, zMax: 104 },
    { name: 'Personal Garage', zone: 'garage', xMin: -50, xMax: -22, zMin: 104, zMax: 126 },
  ] as EstateRoomBox[],
  spawnPose: {
    x: -31.5,
    y: 2.64,
    z: 89.5,
    yaw: -Math.PI * 0.55,
  },
  frontDoor: {
    x: -26,
    z: 89.5,
    width: 2.2,
    outsideX: -23.4,
    outsideZ: 89.5,
    insideX: -27.8,
    insideZ: 89.5,
  },
  garageLinkDoor: {
    x: -31.0,
    z: 104,
    width: 2.6,
    houseX: -31.0,
    houseZ: 102.2,
    garageX: -31.0,
    garageZ: 105.8,
  },
  garageBayDoor: {
    x: -22,
    z: 115,
    width: 9.0,
    height: 4.2,
    driveOutX: -14.5,
    driveOutZ: 115,
    driveOutYaw: Math.PI * 0.5,
  },
  garageTerminalPos: {
    x: -24.2,
    z: 106.2,
  },
  wardrobePos: {
    x: -27.6,
    z: 99.6,
  },
  garageBays: [
    { index: 0, label: '01', x: -45.5, z: 108.2, yaw: Math.PI * 0.22 },
    { index: 1, label: '02', x: -39.5, z: 108.2, yaw: Math.PI * 0.22 },
    { index: 2, label: '03', x: -33.5, z: 108.2, yaw: Math.PI * 0.22 },
    { index: 3, label: '04', x: -27.5, z: 108.2, yaw: Math.PI * 0.22 },
    { index: 4, label: '05', x: -45.5, z: 121.8, yaw: Math.PI * 0.78 },
    { index: 5, label: '06', x: -39.5, z: 121.8, yaw: Math.PI * 0.78 },
    { index: 6, label: '07', x: -33.5, z: 121.8, yaw: Math.PI * 0.78 },
    { index: 7, label: '08', x: -27.5, z: 121.8, yaw: Math.PI * 0.78 },
  ] as EstateBaySlot[],
};

export interface RoadPath {
  id: string;
  name: string;
  surface: SurfaceType;
  width: number;
  closed: boolean;
  points: Array<{ x: number; z: number }>;
}

// Smooth radial + polygon road paths forming a rich, interconnected open world
export const ROAD_PATHS: RoadPath[] = [
  // 1. Grand Horizon Highway Loop (4-lane highway connecting all districts)
  {
    id: 'grand_highway',
    name: 'Grand Horizon Highway',
    surface: 'asphalt',
    width: 22,
    closed: true,
    points: [
      { x: 0, z: -640 },
      { x: 420, z: -590 },
      { x: 680, z: -340 },
      { x: 700, z: 120 },
      { x: 540, z: 520 },
      { x: 140, z: 680 },
      { x: -320, z: 620 },
      { x: -640, z: 360 },
      { x: -720, z: -80 },
      { x: -560, z: -480 },
    ],
  },
  // 2. Solis Metro North-South Avenue (multi-lane city avenue)
  {
    id: 'metro_ns',
    name: 'Solis Central Avenue',
    surface: 'asphalt',
    width: 18,
    closed: false,
    points: [
      { x: 0, z: -640 },
      { x: 0, z: -320 },
      { x: 0, z: 0 },
      { x: 0, z: 320 },
      { x: 140, z: 680 },
    ],
  },
  // 3. Solis Metro East-West Boulevard (multi-lane city boulevard)
  {
    id: 'metro_ew',
    name: 'Horizon Boulevard',
    surface: 'asphalt',
    width: 18,
    closed: false,
    points: [
      { x: -720, z: -80 },
      { x: -320, z: 0 },
      { x: 0, z: 0 },
      { x: 340, z: 0 },
      { x: 700, z: 120 },
    ],
  },
  // 4. Solis Inner Ring Street (urban city street loop)
  {
    id: 'city_ring',
    name: 'Metro Inner Loop',
    surface: 'asphalt',
    width: 15,
    closed: true,
    points: [
      { x: -240, z: -240 },
      { x: 240, z: -240 },
      { x: 240, z: 240 },
      { x: -240, z: 240 },
    ],
  },
  // 5. Apex GP Racing Circuit (East)
  {
    id: 'apex_circuit',
    name: 'Apex GP Circuit',
    surface: 'circuit',
    width: 21,
    closed: true,
    points: [
      { x: 760, z: -160 },
      { x: 960, z: -420 },
      { x: 1240, z: -360 },
      { x: 1320, z: -120 },
      { x: 1120, z: -20 },
      { x: 1260, z: 180 },
      { x: 1080, z: 340 },
      { x: 820, z: 220 },
    ],
  },
  // 6. Northern Alpine Mountain Pass
  {
    id: 'mountain_pass',
    name: 'Eagle Crest Pass',
    surface: 'asphalt',
    width: 14,
    closed: false,
    points: [
      { x: 0, z: -640 },
      { x: -160, z: -840 },
      { x: 110, z: -960 },
      { x: -90, z: -1120 },
      { x: 240, z: -1180 },
      { x: 480, z: -960 },
      { x: 420, z: -590 },
    ],
  },
  // 7. Western Baja Desert Off-Road Trail
  {
    id: 'desert_offroad',
    name: 'Red-Rock Baja Trail',
    surface: 'dirt',
    width: 16,
    closed: true,
    points: [
      { x: -720, z: -80 },
      { x: -980, z: -320 },
      { x: -1260, z: -160 },
      { x: -1280, z: 220 },
      { x: -1040, z: 480 },
      { x: -640, z: 360 },
    ],
  },
  // 8. Southern Countryside & Village Lane
  {
    id: 'country_lane',
    name: 'Meadowbrook Lane',
    surface: 'dirt',
    width: 13,
    closed: false,
    points: [
      { x: 540, z: 520 },
      { x: 480, z: 880 },
      { x: 220, z: 1040 },
      { x: -160, z: 1080 },
      { x: -460, z: 920 },
      { x: -320, z: 620 },
    ],
  },
  // 9. East Highway-to-Circuit Connector Spur
  {
    id: 'circuit_access',
    name: 'Horizon GP Access Road',
    surface: 'asphalt',
    width: 14,
    closed: false,
    points: [
      { x: 696, z: -135 },
      { x: 745, z: -154 },
      { x: 785, z: -160 },
      { x: 825, z: -160 },
    ],
  },
  // 10. Southeast Suburban Residential Parkway
  {
    id: 'suburb_parkway',
    name: 'Lakeside Villa Parkway',
    surface: 'asphalt',
    width: 14,
    closed: false,
    points: [
      { x: 240, z: 240 },
      { x: 345, z: 335 },
      { x: 455, z: 425 },
      { x: 540, z: 520 },
    ],
  },
];

export const RIVER_CONTROL_POINTS: Array<{ x: number; z: number; halfW: number }> = [
  { x: -375, z: 395, halfW: 24 },
  { x: -493, z: 510, halfW: 26 },
  { x: -635, z: 690, halfW: 28 },
  { x: -640, z: 920, halfW: 30 },
  { x: -510, z: 1110, halfW: 36 },
  { x: -340, z: 1180, halfW: 115 },
  { x: -95, z: 1255, halfW: 32 },
  { x: 240, z: 1270, halfW: 28 },
  { x: 540, z: 1185, halfW: 48 },
];

export const WATER_LEVEL_Y = -1.6;

export const WORLD_LANDMARKS: WorldLandmark[] = [
  {
    id: 'solis_home_estate',
    name: 'Solis Residence & Personal Garage',
    type: 'safehouse',
    x: -34,
    z: 106,
    description: 'Your luxury modern residence with living room, bedroom, kitchen, and connected 8-bay personal garage.',
  },
  {
    id: 'hub_garage',
    name: 'Apex Central Garage',
    type: 'garage',
    x: -36,
    z: -95,
    description: 'Primary tuning, paint, and vehicle showcase hub beside Solis Central Avenue.',
  },
  {
    id: 'circuit_paddock',
    name: 'Horizon GP Paddock',
    type: 'circuit',
    x: 820,
    z: -160,
    description: 'FIA-grade asphalt circuit with high-speed sweepers and technical chicanes.',
  },
  {
    id: 'eagle_crest_viewpoint',
    name: 'Eagle Crest Overlook',
    type: 'viewpoint',
    x: 240,
    z: -1180,
    description: 'High-altitude alpine viewpoint overlooking Solis Metro and the coastline.',
  },
  {
    id: 'lake_viewpoint',
    name: 'Mirror Lake Overlook',
    type: 'viewpoint',
    x: -160,
    z: 1080,
    description: 'Serene southern countryside vista surrounded by pine groves and villages.',
  },
  {
    id: 'canyon_viewpoint',
    name: 'Red-Rock Arch Vista',
    type: 'viewpoint',
    x: -1260,
    z: -160,
    description: 'Desert canyon overlook along the Red-Rock Baja off-road trail.',
  },
  {
    id: 'metro_gas',
    name: 'Solis Fuel & Nitro',
    type: 'gas_station',
    x: 215,
    z: 180,
    description: 'Refill nitro reserve instantly when driving through the station.',
  },
  {
    id: 'desert_gas',
    name: 'Outpost Oasis Station',
    type: 'gas_station',
    x: -980,
    z: -320,
    description: 'Desert service station and nitro refill stop.',
  },
  {
    id: 'highway_speedtrap',
    name: 'Highway Speed Trap',
    type: 'speed_trap',
    x: 680,
    z: -340,
    description: 'Hit 250+ km/h through the highway radar gate for bonus credits.',
  },
  {
    id: 'solis_tactical_range',
    name: 'Solis Tactical Firing Range',
    type: 'tactical_range',
    x: -34,
    z: 20,
    description: 'Open-air combat firing range with weapon racks, ammo crates, and reactive target NPCs.',
  },
];

export const BRIDGE_ZONE = {
  x: -493,
  z: 510,
  halfLen: 140,
  halfWidth: 16,
  deckY: 10,
};

export const TUNNEL_ZONE = {
  x: 0,
  z: -640,
  radius: 36,
};

// Precomputed exact spline segments matching 3D CatmullRomCurve3 road meshes
interface CurveSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  road: RoadPath;
}

const CURVE_SEGMENTS: CurveSegment[] = [];
export const ROAD_CURVE_MAP = new Map<string, THREE.CatmullRomCurve3>();
export const ROAD_SPLINE_POINTS: Array<{
  id: string;
  surface: SurfaceType;
  width: number;
  closed: boolean;
  points: Array<{ x: number; z: number }>;
}> = [];

for (const road of ROAD_PATHS) {
  const curve = new THREE.CatmullRomCurve3(
    road.points.map((p) => new THREE.Vector3(p.x, 0, p.z)),
    road.closed,
    'catmullrom',
    0.35
  );
  ROAD_CURVE_MAP.set(road.id, curve);

  const steps = road.closed ? road.points.length * 14 : (road.points.length - 1) * 14;
  const sampledPts: Array<{ x: number; z: number }> = [];
  let prev = curve.getPointAt(0);
  sampledPts.push({ x: prev.x, z: prev.z });
  for (let i = 1; i <= steps; i++) {
    const curr = curve.getPointAt(i / steps);
    sampledPts.push({ x: curr.x, z: curr.z });
    const pad = road.width * 0.75;
    CURVE_SEGMENTS.push({
      ax: prev.x,
      az: prev.z,
      bx: curr.x,
      bz: curr.z,
      minX: Math.min(prev.x, curr.x) - pad,
      maxX: Math.max(prev.x, curr.x) + pad,
      minZ: Math.min(prev.z, curr.z) - pad,
      maxZ: Math.max(prev.z, curr.z) + pad,
      road,
    });
    prev = curr;
  }
  ROAD_SPLINE_POINTS.push({
    id: road.id,
    surface: road.surface,
    width: road.width,
    closed: road.closed,
    points: sampledPts,
  });
}

function distPointToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { distSq: number; cx: number; cz: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    return { distSq: wx * wx + wz * wz, cx: ax, cz: az };
  }
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return { distSq: dx * dx + dz * dz, cx, cz };
}

// Precomputed river spline segments for smooth riverbed & lake bathymetry
interface RiverSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfW: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const RIVER_SEGMENTS: RiverSegment[] = [];
export const RIVER_CURVE = new THREE.CatmullRomCurve3(
  RIVER_CONTROL_POINTS.map((p) => new THREE.Vector3(p.x, 0, p.z)),
  false,
  'catmullrom',
  0.45
);
{
  const riverSteps = 56;
  let prevR = RIVER_CURVE.getPointAt(0);
  for (let i = 1; i <= riverSteps; i++) {
    const t = i / riverSteps;
    const currR = RIVER_CURVE.getPointAt(t);
    const fIdx = t * (RIVER_CONTROL_POINTS.length - 1);
    const i0 = Math.min(RIVER_CONTROL_POINTS.length - 1, Math.floor(fIdx));
    const i1 = Math.min(RIVER_CONTROL_POINTS.length - 1, i0 + 1);
    const halfW = THREE.MathUtils.lerp(
      RIVER_CONTROL_POINTS[i0].halfW,
      RIVER_CONTROL_POINTS[i1].halfW,
      fIdx - i0
    );
    const pad = halfW + 34;
    RIVER_SEGMENTS.push({
      ax: prevR.x,
      az: prevR.z,
      bx: currR.x,
      bz: currR.z,
      halfW,
      minX: Math.min(prevR.x, currR.x) - pad,
      maxX: Math.max(prevR.x, currR.x) + pad,
      minZ: Math.min(prevR.z, currR.z) - pad,
      maxZ: Math.max(prevR.z, currR.z) + pad,
    });
    prevR = currR;
  }
}

export function getRiverBankDistance(x: number, z: number): number {
  let minSignedDist = Infinity;
  // Mirror Lake circular basin
  const lakeD = Math.hypot(x + 340, z - 1180) - 118;
  if (lakeD < minSignedDist) minSignedDist = lakeD;
  // East Lagoon pond
  const pondD = Math.hypot(x - 540, z - 1185) - 52;
  if (pondD < minSignedDist) minSignedDist = pondD;

  for (let i = 0; i < RIVER_SEGMENTS.length; i++) {
    const seg = RIVER_SEGMENTS[i];
    if (x < seg.minX || x > seg.maxX || z < seg.minZ || z > seg.maxZ) continue;
    const { distSq } = distPointToSegmentSq(x, z, seg.ax, seg.az, seg.bx, seg.bz);
    const d = Math.sqrt(distSq) - seg.halfW;
    if (d < minSignedDist) minSignedDist = d;
  }
  return minSignedDist;
}

export interface RoadQueryResult {
  onRoad: boolean;
  surface: SurfaceType;
  distToEdge: number;
  roadWidth: number;
  roadId: string | null;
  centerX: number;
  centerZ: number;
}

// Fast terrain elevation function with biome blending & smooth mountain passes
export function getBaseTerrainHeight(x: number, z: number): number {
  const cityDist = Math.hypot(x, z);
  const cityFlatten = Math.min(1, Math.max(0, (cityDist - 335) / 220));

  const circDist = Math.hypot(x - 1040, z + 60);
  const circFlatten = Math.min(1, Math.max(0, (circDist - 315) / 140));

  const wave1 = Math.sin(x * 0.0045) * Math.cos(z * 0.0042) * 8.5;
  const wave2 = Math.sin(x * 0.011 + 1.3) * Math.sin(z * 0.0095 - 0.7) * 3.5;

  let mountain = 0;
  if (z < -680) {
    const mz = (-680 - z) / 820;
    const ridge = Math.sin(x * 0.0055) * 0.5 + 0.5;
    mountain = Math.pow(mz, 1.35) * (52 + ridge * 38);
  }

  let desert = 0;
  if (x < -700) {
    const dx = (-700 - x) / 800;
    desert = dx * (8 + Math.sin(x * 0.015 + z * 0.012) * 5.5);
  }

  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  let borderWall = 0;
  if (edgeDist > 1340) {
    borderWall = Math.pow((edgeDist - 1340) / 160, 1.6) * 48;
  }

  let h = 2.4 + (wave1 + wave2 + mountain + desert) * cityFlatten * circFlatten + borderWall;
  if (h < 0.8) h = 0.8 + (h - 0.8) * 0.15;

  // Sculpt smooth riverbed & lake basins so water sits naturally without terrain spikes
  if (z > 320 && x > -760 && x < 640) {
    const bankDist = getRiverBankDistance(x, z);
    if (bankDist < 26) {
      const bedDepth = -5.4;
      if (bankDist <= -4) {
        h = Math.min(h, bedDepth);
      } else {
        const t = (bankDist + 4) / 30;
        const s = t * t * (3 - 2 * t);
        const target = bedDepth * (1 - s) + Math.max(h, WATER_LEVEL_Y + 1.4) * s;
        h = Math.min(h, target) * (1 - s) + h * s;
      }
    }
  }

  return h;
}

// Smooth bridge deck & approach elevation (zero cliff drops!)
function getRawBridgeHeight(x: number, z: number, baseH: number): number {
  const bridgeDist = Math.hypot(x - BRIDGE_ZONE.x, z - BRIDGE_ZONE.z);
  if (bridgeDist >= 115) return baseH;

  // Check distance to grand_highway curve around bridge
  let minD = Infinity;
  for (let i = 0; i < CURVE_SEGMENTS.length; i++) {
    const seg = CURVE_SEGMENTS[i];
    if (seg.road.id !== 'grand_highway') continue;
    if (x < seg.minX - 6 || x > seg.maxX + 6 || z < seg.minZ - 6 || z > seg.maxZ + 6) continue;
    const { distSq } = distPointToSegmentSq(x, z, seg.ax, seg.az, seg.bx, seg.bz);
    if (distSq < minD) minD = distSq;
  }
  const d = Math.sqrt(minD);
  if (d < 17) {
    // Smooth cosine arch peaking at 9.2m and tapering smoothly down to ground at 115m
    const tLong = Math.cos((bridgeDist / 115) * (Math.PI * 0.5));
    const archY = 2.0 + tLong * tLong * 7.2;
    const edgeBlend = d <= 12 ? 1 : Math.max(0, 1 - (d - 12) / 5);
    return baseH * (1 - edgeBlend) + Math.max(baseH, archY) * edgeBlend;
  }
  return baseH;
}

export function getRoadInfo(x: number, z: number): RoadQueryResult {
  let bestDist = Infinity;
  let bestRoad: RoadPath | null = null;
  let bestCx = x;
  let bestCz = z;

  for (let i = 0; i < CURVE_SEGMENTS.length; i++) {
    const seg = CURVE_SEGMENTS[i];
    if (x < seg.minX || x > seg.maxX || z < seg.minZ || z > seg.maxZ) continue;
    const { distSq, cx, cz } = distPointToSegmentSq(x, z, seg.ax, seg.az, seg.bx, seg.bz);
    const d = Math.sqrt(distSq);
    if (d < seg.road.width * 0.65 && d < bestDist) {
      bestDist = d;
      bestRoad = seg.road;
      bestCx = cx;
      bestCz = cz;
    }
  }

  if (bestRoad) {
    const halfW = bestRoad.width * 0.5;
    const isBridge =
      Math.hypot(x - BRIDGE_ZONE.x, z - BRIDGE_ZONE.z) < 88 && bestRoad.id === 'grand_highway';
    return {
      onRoad: bestDist <= halfW,
      surface: isBridge ? 'bridge' : bestRoad.surface,
      distToEdge: halfW - bestDist,
      roadWidth: bestRoad.width,
      roadId: bestRoad.id,
      centerX: bestCx,
      centerZ: bestCz,
    };
  }

  if (x < -680) {
    return { onRoad: false, surface: 'sand', distToEdge: -10, roadWidth: 0, roadId: null, centerX: x, centerZ: z };
  }
  return { onRoad: false, surface: 'grass', distToEdge: -10, roadWidth: 0, roadId: null, centerX: x, centerZ: z };
}

// Road surface Y layer offset so intersecting roads stack deterministically without Z-fighting
export function getRoadSurfaceElevationOffset(roadId: string): number {
  switch (roadId) {
    case 'apex_circuit':
      return 0.30;
    case 'city_ring':
      return 0.28;
    case 'metro_ns':
      return 0.25;
    case 'metro_ew':
      return 0.22;
    case 'grand_highway':
      return 0.20;
    case 'mountain_pass':
      return 0.19;
    default:
      return 0.16;
  }
}

// Continuous ground height blending roads smoothly into terrain without sudden jumps or cross-slope clipping
export function getGroundHeight(x: number, z: number): number {
  const baseH = getBaseTerrainHeight(x, z);
  const withBridge = getRawBridgeHeight(x, z, baseH);
  if (withBridge > baseH + 0.05) {
    return withBridge;
  }

  // Grade road cross-section smoothly so road width stays level and never clips terrain waves
  let minRoadDist = Infinity;
  let nearestCx = x;
  let nearestCz = z;
  let nearestHalfW = 9;

  for (let i = 0; i < CURVE_SEGMENTS.length; i++) {
    const seg = CURVE_SEGMENTS[i];
    const pad = seg.road.width * 0.5 + 10;
    if (
      x < seg.minX - pad ||
      x > seg.maxX + pad ||
      z < seg.minZ - pad ||
      z > seg.maxZ + pad
    ) {
      continue;
    }
    const { distSq, cx, cz } = distPointToSegmentSq(x, z, seg.ax, seg.az, seg.bx, seg.bz);
    if (distSq < minRoadDist) {
      minRoadDist = distSq;
      nearestCx = cx;
      nearestCz = cz;
      nearestHalfW = seg.road.width * 0.5;
    }
  }

  const dist = Math.sqrt(minRoadDist);
  const outerShoulder = nearestHalfW + 8;
  if (dist < outerShoulder) {
    // Centerline height averaged slightly along nearby samples on steep northern mountains
    let centerH = getBaseTerrainHeight(nearestCx, nearestCz);
    if (nearestCz < -620) {
      const h1 = getBaseTerrainHeight(nearestCx + 6, nearestCz);
      const h2 = getBaseTerrainHeight(nearestCx - 6, nearestCz);
      const h3 = getBaseTerrainHeight(nearestCx, nearestCz + 6);
      const h4 = getBaseTerrainHeight(nearestCx, nearestCz - 6);
      centerH = (centerH * 2 + h1 + h2 + h3 + h4) / 6;
    }
    if (dist <= nearestHalfW + 1.2) {
      return centerH;
    }
    const t = (dist - (nearestHalfW + 1.2)) / (outerShoulder - (nearestHalfW + 1.2));
    const smoothT = t * t * (3 - 2 * t);
    return centerH * (1 - smoothT) + baseH * smoothT;
  }

  return baseH;
}

export function getBiomeName(x: number, z: number): string {
  if (Math.hypot(x, z) < 340) return 'Solis Metro';
  if (Math.hypot(x - 1040, z + 60) < 350) return 'Apex GP Circuit';
  if (z < -680) return 'Alpine Switchbacks';
  if (x < -680) return 'Red-Rock Desert';
  if (z > 650) return 'Meadowbrook Countryside';
  return 'Grand Horizon Highway';
}
