import * as THREE from 'three';
import {
  BRIDGE_ZONE,
  getGroundHeight,
  getRiverBankDistance,
  getRoadInfo,
  getRoadSurfaceElevationOffset,
  RIVER_CONTROL_POINTS,
  RIVER_CURVE,
  ROAD_PATHS,
  TUNNEL_ZONE,
  WATER_LEVEL_Y,
  WORLD_HALF_SIZE,
  WORLD_LANDMARKS,
} from '../data/worldMap';
import { SHOP_DEFINITIONS } from '../data/shops';
import { IntersectionSignalInfo, SignalPhase, TrafficSignalSnapshot } from '../types';
import { StaticCollider } from '../physics/VehiclePhysics';
import { ProceduralTexturePack } from './ProceduralTextures';

export interface WorldAssets {
  root: THREE.Group;
  colliders: StaticCollider[];
  roadMaterials: THREE.MeshStandardMaterial[];
  setWetness: (wet: boolean) => void;
  setReflectionsScale: (scale: number) => void;
  setNightMode: (isNight: boolean) => void;
  updateLighting: (playerX: number, playerZ: number, isDark: boolean, dt?: number) => void;
  isNsSignalGreen: () => boolean;
  getTrafficSignalState: () => TrafficSignalSnapshot;
  updateDetailDistance: (farRatio: number) => void;
  setLowQualityMode: (low: boolean) => void;
  dispose: () => void;
}

interface BuildingBoxSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  yOffset?: number;
}

export function buildOpenWorld(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  isSoftwareGl = false
): WorldAssets {
  const root = new THREE.Group();
  scene.add(root);

  const colliders: StaticCollider[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const roadMaterials: THREE.MeshStandardMaterial[] = [];
  const detailGroups: THREE.Object3D[] = [];
  const grassGroups: THREE.Object3D[] = [];

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // =========================================================================
  // 1. CHUNKED TERRAIN MESH GRID (5x5 chunks with biome & shoreline shading)
  // =========================================================================
  const chunkGrid = 5;
  const totalSpan = (WORLD_HALF_SIZE + 250) * 2;
  const chunkSize = totalSpan / chunkGrid;
  const segsPerChunk = 38;

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.04,
  });
  disposables.push(terrainMat);

  for (let gx = 0; gx < chunkGrid; gx++) {
    for (let gz = 0; gz < chunkGrid; gz++) {
      const cx = -totalSpan * 0.5 + (gx + 0.5) * chunkSize;
      const cz = -totalSpan * 0.5 + (gz + 0.5) * chunkSize;

      const geo = new THREE.PlaneGeometry(chunkSize, chunkSize, segsPerChunk, segsPerChunk);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const wx = pos.getX(i) + cx;
        const wz = pos.getZ(i) + cz;
        const wy = getGroundHeight(wx, wz);
        pos.setY(i, wy);

        if (Math.hypot(wx, wz) < 355) {
          c.setHex(0x28303b);
        } else if (wx < -660) {
          const t = Math.min(1, (-660 - wx) / 350);
          c.setHex(0x526b3d).lerp(new THREE.Color(0xc27849), t);
          if (wy > 16) c.lerp(new THREE.Color(0x9a4c2a), 0.5);
        } else if (wz < -680) {
          if (wy > 48) c.setHex(0xe2e8f0);
          else if (wy > 26) c.setHex(0x525866);
          else c.setHex(0x36533c);
        } else {
          const shade = 0.86 + Math.sin(wx * 0.02 + wz * 0.02) * 0.12;
          c.setRGB(0.22 * shade, 0.45 * shade, 0.21 * shade);
        }

        // Sandy / pebble river & lake shoreline blend
        if (wz > 320 && wx > -760 && wx < 640 && wy < WATER_LEVEL_Y + 1.6) {
          const bankBlend = Math.min(1, Math.max(0, (WATER_LEVEL_Y + 1.6 - wy) / 2.2));
          c.lerp(new THREE.Color(0x8c7b65), bankBlend * 0.78);
        }

        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, terrainMat);
      mesh.position.set(cx, 0, cz);
      mesh.receiveShadow = true;
      root.add(mesh);
      disposables.push(geo);
    }
  }

  // =========================================================================
  // 2. MULTI-TYPE REALISTIC ROAD SYSTEM (Connected Highways, Streets, Spurs)
  // =========================================================================
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.86,
    metalness: 0.07,
    envMapIntensity: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const highwayMat = new THREE.MeshStandardMaterial({
    map: textures.highwayMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.82,
    metalness: 0.09,
    envMapIntensity: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mountainMat = new THREE.MeshStandardMaterial({
    map: textures.mountainRoadMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.86,
    metalness: 0.06,
    envMapIntensity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const circuitMat = new THREE.MeshStandardMaterial({
    map: textures.circuitMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.78,
    metalness: 0.1,
    envMapIntensity: 1.05,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const dirtMat = new THREE.MeshStandardMaterial({
    map: textures.dirtMap,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  roadMaterials.push(asphaltMat, highwayMat, mountainMat, circuitMat, dirtMat);
  disposables.push(asphaltMat, highwayMat, mountainMat, circuitMat, dirtMat);

  interface ExactRoadSeg {
    roadId: string;
    halfW: number;
    ax: number;
    az: number;
    bx: number;
    bz: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }

  const exactRoadSegs: ExactRoadSeg[] = [];
  const roadCurves: Array<{ id: string; curve: THREE.CatmullRomCurve3; width: number; closed: boolean }> = [];

  for (let roadIdx = 0; roadIdx < ROAD_PATHS.length; roadIdx++) {
    const road = ROAD_PATHS[roadIdx];
    const curvePts = road.points.map((p) => new THREE.Vector3(p.x, 0, p.z));
    const curve = new THREE.CatmullRomCurve3(curvePts, road.closed, 'catmullrom', 0.35);
    roadCurves.push({ id: road.id, curve, width: road.width, closed: road.closed });

    const halfW = road.width * 0.5;
    const segSteps = road.closed ? road.points.length * 40 : (road.points.length - 1) * 40;
    const pad = halfW + 12;
    let prevSegPt = curve.getPointAt(0);
    for (let s = 1; s <= segSteps; s++) {
      const currSegPt = curve.getPointAt(s / segSteps);
      exactRoadSegs.push({
        roadId: road.id,
        halfW,
        ax: prevSegPt.x,
        az: prevSegPt.z,
        bx: currSegPt.x,
        bz: currSegPt.z,
        minX: Math.min(prevSegPt.x, currSegPt.x) - pad,
        maxX: Math.max(prevSegPt.x, currSegPt.x) + pad,
        minZ: Math.min(prevSegPt.z, currSegPt.z) - pad,
        maxZ: Math.max(prevSegPt.z, currSegPt.z) + pad,
      });
      prevSegPt = currSegPt;
    }

    const samples = road.closed ? road.points.length * 30 : (road.points.length - 1) * 28;
    const skirtW = halfW + 1.15;
    const baseElev = getRoadSurfaceElevationOffset(road.id);
    const curveTotalLen = curve.getLength();

    const vertices: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let accumDist = 0;
    let prevPt: THREE.Vector3 | null = null;

    // Smoothly blend open connector/spur road end elevations to match main roads without a step lip
    const getBlendedElev = (distAlong: number): number => {
      if (road.closed) return baseElev;
      const blendSpan = 24;
      const startTarget =
        road.id === 'suburb_parkway'
          ? 0.28
          : road.id === 'circuit_access'
          ? 0.20
          : road.id === 'mountain_pass'
          ? 0.20
          : road.id === 'country_lane'
          ? 0.20
          : baseElev;
      const endTarget =
        road.id === 'suburb_parkway'
          ? 0.20
          : road.id === 'circuit_access'
          ? 0.30
          : road.id === 'mountain_pass'
          ? 0.20
          : road.id === 'country_lane'
          ? 0.20
          : baseElev;
      let elev = baseElev;
      if (distAlong < blendSpan && startTarget !== baseElev) {
        const w = 1 - distAlong / blendSpan;
        elev = THREE.MathUtils.lerp(baseElev, startTarget, w * w * (3 - 2 * w));
      }
      const distFromEnd = curveTotalLen - distAlong;
      if (distFromEnd < blendSpan && endTarget !== baseElev) {
        const w = 1 - distFromEnd / blendSpan;
        elev = THREE.MathUtils.lerp(elev, endTarget, w * w * (3 - 2 * w));
      }
      return elev;
    };

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const sideX = -tangent.z;
      const sideZ = tangent.x;

      if (prevPt) {
        accumDist += pt.distanceTo(prevPt);
      }
      prevPt = pt;

      const elevOffset = getBlendedElev(accumDist);
      const cx = pt.x;
      const cz = pt.z;
      const lx = cx + sideX * halfW;
      const lz = cz + sideZ * halfW;
      const rx = cx - sideX * halfW;
      const rz = cz - sideZ * halfW;
      const lsx = cx + sideX * skirtW;
      const lsz = cz + sideZ * skirtW;
      const rsx = cx - sideX * skirtW;
      const rsz = cz - sideZ * skirtW;

      const cy = getGroundHeight(cx, cz) + elevOffset;
      const ly = getGroundHeight(lx, lz) + elevOffset;
      const ry = getGroundHeight(rx, rz) + elevOffset;
      const lsy = getGroundHeight(lsx, lsz) - 0.18;
      const rsy = getGroundHeight(rsx, rsz) - 0.18;

      vertices.push(
        lsx, lsy, lsz,
        lx, ly, lz,
        cx, cy, cz,
        rx, ry, rz,
        rsx, rsy, rsz
      );

      const vCoord = accumDist / 16;
      uvs.push(0, vCoord, 0, vCoord, 0.5, vCoord, 1, vCoord, 1, vCoord);

      if (i < samples) {
        const base = i * 5;
        const next = (i + 1) * 5;
        for (let strip = 0; strip < 4; strip++) {
          const a = base + strip;
          const b = base + strip + 1;
          const c = next + strip;
          const d = next + strip + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const mat =
      road.id === 'grand_highway'
        ? highwayMat
        : road.id === 'mountain_pass'
        ? mountainMat
        : road.surface === 'circuit'
        ? circuitMat
        : road.surface === 'dirt'
        ? dirtMat
        : asphaltMat;

    const roadMesh = new THREE.Mesh(roadGeo, mat);
    roadMesh.receiveShadow = true;
    roadMesh.renderOrder = road.id === 'apex_circuit' ? 2 : 1;
    root.add(roadMesh);
    disposables.push(roadGeo);
  }

  // Exact curved-road & crossing helper functions
  const getExactRoadDetail = (
    x: number,
    z: number,
    excludeRoadId?: string
  ): { clearance: number; cx: number; cz: number; roadId: string; halfW: number } => {
    let minEdgeDist = Infinity;
    let bestCx = x;
    let bestCz = z;
    let bestId = '';
    let bestHalfW = 0;
    for (let i = 0; i < exactRoadSegs.length; i++) {
      const s = exactRoadSegs[i];
      if (excludeRoadId && s.roadId === excludeRoadId) continue;
      if (x < s.minX - 60 || x > s.maxX + 60 || z < s.minZ - 60 || z > s.maxZ + 60) {
        // Fallback coarse bound check only skips when minEdgeDist already tight
        if (minEdgeDist < 40) continue;
      }
      const vx = s.bx - s.ax;
      const vz = s.bz - s.az;
      const wx = x - s.ax;
      const wz = z - s.az;
      const lenSq = vx * vx + vz * vz;
      const t = lenSq > 1e-8 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
      const cx = s.ax + vx * t;
      const cz = s.az + vz * t;
      const d = Math.hypot(x - cx, z - cz) - s.halfW;
      if (d < minEdgeDist) {
        minEdgeDist = d;
        bestCx = cx;
        bestCz = cz;
        bestId = s.roadId;
        bestHalfW = s.halfW;
      }
    }
    return { clearance: minEdgeDist, cx: bestCx, cz: bestCz, roadId: bestId, halfW: bestHalfW };
  };

  const getSignedCurveRoadClearance = (x: number, z: number): number => {
    return getExactRoadDetail(x, z).clearance;
  };

  // Compute true urban spline intersections dynamically (fixing the 41m city_ring offset!)
  const curveById = new Map(roadCurves.map((r) => [r.id, r]));
  const findSplineCrossings = (idA: string, idB: string) => {
    const rA = curveById.get(idA);
    const rB = curveById.get(idB);
    if (!rA || !rB) return [] as Array<{ x: number; z: number; rotY: number; wA: number; wB: number }>;
    const ptsA = Array.from({ length: 360 }, (_, i) => ({
      t: i / 359,
      p: rA.curve.getPointAt(i / 359),
      tan: rA.curve.getTangentAt(i / 359).normalize(),
    }));
    const ptsB = Array.from({ length: 360 }, (_, i) => rB.curve.getPointAt(i / 360));
    const found: Array<{ x: number; z: number; rotY: number; wA: number; wB: number }> = [];
    for (const a of ptsA) {
      for (const b of ptsB) {
        if (Math.hypot(a.p.x - b.x, a.p.z - b.z) < 3.2) {
          if (!found.some((f) => Math.hypot(f.x - a.p.x, f.z - a.p.z) < 40)) {
            found.push({
              x: (a.p.x + b.x) * 0.5,
              z: (a.p.z + b.z) * 0.5,
              rotY: Math.atan2(a.tan.x, a.tan.z),
              wA: rA.width,
              wB: rB.width,
            });
          }
        }
      }
    }
    return found;
  };

  const cityIntersections = [
    ...findSplineCrossings('metro_ns', 'metro_ew'),
    ...findSplineCrossings('metro_ns', 'city_ring'),
    ...findSplineCrossings('metro_ew', 'city_ring'),
  ];

  // Key highway / ring / spur junction exclusion centers for curbs, sidewalks, and lights
  const junctionCenters: Array<{ x: number; z: number; r: number }> = [
    ...cityIntersections.map((c) => ({ x: c.x, z: c.z, r: 15.5 })),
    { x: 0, z: -640, r: 22 },
    { x: 700, z: 120, r: 22 },
    { x: -720, z: -80, r: 20 },
    { x: 540, z: 520, r: 20 },
    { x: 140, z: 680, r: 20 },
    { x: 420, z: -590, r: 20 },
    { x: 240, z: 240, r: 17 },
    { x: 760, z: -160, r: 20 },
  ];

  // Driveway opening centers along metro/desert roads so curbs/footpaths leave clean openings
  const drivewayOpenings: Array<{ x: number; z: number; r: number }> = [
    { x: -9, z: -95, r: 8.5 }, // hub_garage entrance on metro_ns
    { x: -9, z: 115, r: 10.5 }, // Solis Residence Personal Garage driveway on metro_ns
    { x: -9, z: 90, r: 6.5 }, // Solis Residence Front Walkway on metro_ns
    { x: 240, z: 180, r: 8.5 }, // metro_gas entrance
    { x: -980, z: -320, r: 9.0 }, // desert_gas entrance
  ];

  // 2B. URBAN INTERSECTION PLAZAS (sized cleanly to crossing street widths at true crossings)
  const interMat = new THREE.MeshStandardMaterial({
    map: textures.intersectionMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.84,
    metalness: 0.08,
    envMapIntensity: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const interGeo = new THREE.PlaneGeometry(1, 1);
  interGeo.rotateX(-Math.PI / 2);
  roadMaterials.push(interMat);
  disposables.push(interMat, interGeo);

  const stopLineGeo = new THREE.PlaneGeometry(1, 0.55);
  stopLineGeo.rotateX(-Math.PI / 2);
  const stopLineMat = new THREE.MeshBasicMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  disposables.push(stopLineGeo, stopLineMat);

  const signalIntersections: IntersectionSignalInfo[] = [];

  cityIntersections.forEach((pt, idx) => {
    const gy = getGroundHeight(pt.x, pt.z) + 0.30;
    const pad = new THREE.Mesh(interGeo, interMat);
    pad.position.set(pt.x, gy, pt.z);
    pad.rotation.y = pt.rotY;
    pad.scale.set(pt.wA + 0.6, 1, pt.wB + 0.6);
    pad.receiveShadow = true;
    pad.renderOrder = 3;
    root.add(pad);

    const aIsNs = Math.abs(Math.cos(pt.rotY)) >= Math.abs(Math.sin(pt.rotY));
    signalIntersections.push({
      id: `city_inter_${idx}`,
      x: pt.x,
      z: pt.z,
      rotY: pt.rotY,
      halfWidthNs: (aIsNs ? pt.wB : pt.wA) * 0.5,
      halfWidthEw: (aIsNs ? pt.wA : pt.wB) * 0.5,
    });

    // Crisp right-hand-lane white stop lines on all 4 approaches
    const iCos = Math.cos(pt.rotY);
    const iSin = Math.sin(pt.rotY);
    const addStopStrip = (lx: number, lz: number, len: number, localRotY: number) => {
      const strip = new THREE.Mesh(stopLineGeo, stopLineMat);
      const wx = pt.x + lx * iCos + lz * iSin;
      const wz = pt.z - lx * iSin + lz * iCos;
      strip.position.set(wx, getGroundHeight(wx, wz) + 0.32, wz);
      strip.rotation.y = pt.rotY + localRotY;
      strip.scale.set(len, 1, 1);
      strip.renderOrder = 4;
      root.add(strip);
    };
    const stopZ = pt.wB * 0.5 + 1.4;
    const stopX = pt.wA * 0.5 + 1.4;
    addStopStrip(-pt.wA * 0.24, -stopZ, pt.wA * 0.42, 0);
    addStopStrip(pt.wA * 0.24, stopZ, pt.wA * 0.42, 0);
    addStopStrip(-stopX, pt.wB * 0.24, pt.wB * 0.42, Math.PI * 0.5);
    addStopStrip(stopX, -pt.wB * 0.24, pt.wB * 0.42, Math.PI * 0.5);
  });

  // 2C. CURVE-ALIGNED PAVEMENT MARKINGS (centered inside true curved lanes)
  const arrowMat = new THREE.MeshBasicMaterial({
    map: textures.roadArrowMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const mark50Mat = new THREE.MeshBasicMaterial({
    map: textures.speedLimit50PavementMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const mark80Mat = new THREE.MeshBasicMaterial({
    map: textures.speedLimit80PavementMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const decalGeo = new THREE.PlaneGeometry(3.0, 6.2);
  decalGeo.rotateX(-Math.PI / 2);
  disposables.push(arrowMat, mark50Mat, mark80Mat, decalGeo);

  const sampleLanePose = (roadId: string, t: number, laneOffset: number, forward = true) => {
    const r = curveById.get(roadId);
    if (!r) return null;
    const pt = r.curve.getPointAt(t);
    const tan = r.curve.getTangentAt(t).normalize();
    const sideX = -tan.z;
    const sideZ = tan.x;
    const x = pt.x + sideX * laneOffset;
    const z = pt.z + sideZ * laneOffset;
    const yaw = Math.atan2(tan.x, tan.z) + (forward ? 0 : Math.PI);
    const elev = getRoadSurfaceElevationOffset(roadId) + 0.025;
    return { x, z, rotY: yaw, elev };
  };

  const arrowSpots = [
    sampleLanePose('metro_ns', 0.44, 4.2, true),
    sampleLanePose('metro_ns', 0.52, -4.2, false),
    sampleLanePose('metro_ns', 0.30, 4.2, true),
    sampleLanePose('metro_ns', 0.68, -4.2, false),
    sampleLanePose('metro_ew', 0.54, 4.2, true),
    sampleLanePose('metro_ew', 0.46, -4.2, false),
    sampleLanePose('metro_ew', 0.65, 4.2, true),
    sampleLanePose('metro_ew', 0.35, -4.2, false),
  ].filter((v): v is NonNullable<typeof v> => v !== null);

  const arrowInst = new THREE.InstancedMesh(decalGeo, arrowMat, arrowSpots.length);
  arrowInst.renderOrder = 4;
  const dummy = new THREE.Object3D();
  arrowSpots.forEach((a, i) => {
    dummy.position.set(a.x, getGroundHeight(a.x, a.z) + a.elev, a.z);
    dummy.rotation.set(0, a.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    arrowInst.setMatrixAt(i, dummy.matrix);
  });
  arrowInst.instanceMatrix.needsUpdate = true;
  arrowInst.computeBoundingSphere();
  root.add(arrowInst);

  [
    { pose: sampleLanePose('metro_ns', 0.38, 4.2, true), mat: mark50Mat },
    { pose: sampleLanePose('metro_ns', 0.60, -4.2, false), mat: mark50Mat },
    { pose: sampleLanePose('metro_ew', 0.59, 4.2, true), mat: mark50Mat },
    { pose: sampleLanePose('grand_highway', 0.10, 5.2, true), mat: mark80Mat },
    { pose: sampleLanePose('grand_highway', 0.60, -5.2, false), mat: mark80Mat },
  ].forEach(({ pose, mat }) => {
    if (!pose) return;
    const decal = new THREE.Mesh(decalGeo, mat);
    decal.position.set(pose.x, getGroundHeight(pose.x, pose.z) + pose.elev, pose.z);
    decal.rotation.y = pose.rotY;
    decal.renderOrder = 4;
    root.add(decal);
  });

  // Footprint & Building Overlap Protection Helpers
  const placedBuildingBoxes: Array<{ x: number; z: number; hw: number; hd: number; rotY: number }> = [
    { x: -36, z: 105, hw: 16.5, hd: 23.0, rotY: 0 }, // Solis Residence & Personal Garage plot
    ...SHOP_DEFINITIONS.map((shop) => ({
      x: shop.x,
      z: shop.z,
      hw: shop.width * 0.5 + 1.4,
      hd: shop.depth * 0.5 + 3.2,
      rotY: shop.yaw,
    })),
  ];

  const getBoxFootprintMinRoadClearance = (
    cx: number,
    cz: number,
    hw: number,
    hd: number,
    rotY: number,
    extraLongitudinalSamples = false
  ): number => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    let minClear = getSignedCurveRoadClearance(cx, cz);
    const checkLocal = (lx: number, lz: number) => {
      const wx = cx + lx * cosR + lz * sinR;
      const wz = cz - lx * sinR + lz * cosR;
      const c = getSignedCurveRoadClearance(wx, wz);
      if (c < minClear) minClear = c;
    };
    const lxs = [-hw, 0, hw];
    const lzs = extraLongitudinalSamples ? [-hd, -hd * 0.5, 0, hd * 0.5, hd] : [-hd, 0, hd];
    for (const lx of lxs) {
      for (const lz of lzs) {
        if (lx === 0 && lz === 0) continue;
        checkLocal(lx, lz);
      }
    }
    return minClear;
  };

  const getMinCornerGroundHeight = (
    cx: number,
    cz: number,
    hw: number,
    hd: number,
    rotY: number
  ): number => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    let minGy = getGroundHeight(cx, cz);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wx = cx + sx * hw * cosR + sz * hd * sinR;
        const wz = cz - sx * hw * sinR + sz * hd * cosR;
        const gy = getGroundHeight(wx, wz);
        if (gy < minGy) minGy = gy;
      }
    }
    return minGy;
  };

  const obbOverlaps2D = (
    ax: number,
    az: number,
    ahw: number,
    ahd: number,
    arot: number,
    bx: number,
    bz: number,
    bhw: number,
    bhd: number,
    brot: number
  ): boolean => {
    if (Math.hypot(ax - bx, az - bz) > Math.hypot(ahw, ahd) + Math.hypot(bhw, bhd)) return false;
    const ac = Math.cos(arot);
    const as = Math.sin(arot);
    const bc = Math.cos(brot);
    const bs = Math.sin(brot);
    const cornersA = [
      { x: ax + ahw * ac + ahd * as, z: az - ahw * as + ahd * ac },
      { x: ax - ahw * ac + ahd * as, z: az + ahw * as + ahd * ac },
      { x: ax + ahw * ac - ahd * as, z: az - ahw * as - ahd * ac },
      { x: ax - ahw * ac - ahd * as, z: az + ahw * as - ahd * ac },
    ];
    const cornersB = [
      { x: bx + bhw * bc + bhd * bs, z: bz - bhw * bs + bhd * bc },
      { x: bx - bhw * bc + bhd * bs, z: bz + bhw * bs + bhd * bc },
      { x: bx + bhw * bc - bhd * bs, z: bz - bhw * bs - bhd * bc },
      { x: bx - bhw * bc - bhd * bs, z: bz + bhw * bs - bhd * bc },
    ];
    const axes = [
      { x: ac, z: -as },
      { x: as, z: ac },
      { x: bc, z: -bs },
      { x: bs, z: bc },
    ];
    for (const axis of axes) {
      let minA = Infinity;
      let maxA = -Infinity;
      for (const p of cornersA) {
        const v = p.x * axis.x + p.z * axis.z;
        if (v < minA) minA = v;
        if (v > maxA) maxA = v;
      }
      let minB = Infinity;
      let maxB = -Infinity;
      for (const p of cornersB) {
        const v = p.x * axis.x + p.z * axis.z;
        if (v < minB) minB = v;
        if (v > maxB) maxB = v;
      }
      if (maxA <= minB || maxB <= minA) return false;
    }
    return true;
  };

  const doesFootprintOverlapBuildings = (
    cx: number,
    cz: number,
    hw: number,
    hd: number,
    rotY: number,
    margin = 1.5
  ): boolean => {
    for (let i = 0; i < placedBuildingBoxes.length; i++) {
      const b = placedBuildingBoxes[i];
      if (obbOverlaps2D(cx, cz, hw + margin, hd + margin, rotY, b.x, b.z, b.hw, b.hd, b.rotY)) {
        return true;
      }
    }
    return false;
  };

  const residentialCatalog = [
    { x: 260, z: 960, villa: false, rotY: 0 },
    { x: 320, z: 1008, villa: false, rotY: 0.4 },
    { x: 185, z: 950, villa: false, rotY: -0.2 },
    { x: 135, z: 1005, villa: false, rotY: 0.15 },
    { x: -110, z: 1015, villa: false, rotY: -0.35 },
    { x: -240, z: 1005, villa: false, rotY: 0.25 },
    { x: 65, z: 990, villa: false, rotY: 0.1 },
    { x: -380, z: 865, villa: false, rotY: -0.4 },
    { x: 425, z: 810, villa: false, rotY: 1.3 },
    { x: 330, z: 760, villa: false, rotY: -0.8 },
    { x: 360, z: 910, villa: true, rotY: -0.3 },
    { x: -155, z: 1185, villa: true, rotY: -0.6 },
    { x: -495, z: 1020, villa: true, rotY: 0.5 },
    { x: 460, z: 760, villa: true, rotY: -1.1 },
    { x: 520, z: 220, villa: true, rotY: -1.5 },
    { x: 490, z: -260, villa: true, rotY: -1.3 },
    { x: 395, z: 290, villa: true, rotY: 2.35 },
    { x: 280, z: 380, villa: true, rotY: -0.78 },
    { x: 355, z: 455, villa: false, rotY: 2.3 },
    { x: 520, z: 650, villa: true, rotY: -1.4 },
  ];

  const extraStationSpots = [
    { x: 585, z: 440 },
    { x: 185, z: 715 },
    { x: 310, z: -565 },
  ];

  const isNearReservedSite = (x: number, z: number, extraPad: number): boolean => {
    for (const lm of WORLD_LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < 28 + extraPad) return true;
    }
    if (x > -52 - extraPad && x < -14 + extraPad && z > 15 - extraPad && z < 56 + extraPad) {
      return true;
    }
    if (x > -54 - extraPad && x < -15 + extraPad && z > 80 - extraPad && z < 130 + extraPad) {
      return true;
    }
    for (const shop of SHOP_DEFINITIONS) {
      if (Math.hypot(x - shop.x, z - shop.z) < 20 + extraPad) return true;
    }
    for (const hs of residentialCatalog) {
      if (Math.hypot(x - hs.x, z - hs.z) < (hs.villa ? 16 : 11) + extraPad) return true;
    }
    for (const st of extraStationSpots) {
      if (Math.hypot(x - st.x, z - st.z) < 24 + extraPad) return true;
    }
    return false;
  };

  const isSpotSafeForBuilding = (x: number, z: number, radius: number): boolean => {
    if (Math.hypot(x, z) < 42 + radius) return false;
    if (Math.hypot(x, z + 40) < 22 + radius) return false;
    if (x > -64 - radius && x < 14 + radius && z > -120 - radius && z < -70 + radius) return false;
    if (x > -55 - radius && x < -10 + radius && z > 80 - radius && z < 132 + radius) return false;
    if (Math.hypot(x - 1040, z + 60) < 325) return false;
    if (Math.hypot(x + 340, z - 1180) < 138 + radius) return false;
    if (Math.hypot(x - BRIDGE_ZONE.x, z - BRIDGE_ZONE.z) < 98 + radius) return false;
    if (Math.hypot(x - TUNNEL_ZONE.x, z - TUNNEL_ZONE.z) < 48 + radius) return false;
    if (z > 340 && getRiverBankDistance(x, z) < radius + 12) return false;
    if (isNearReservedSite(x, z, radius + 4)) return false;
    if (doesFootprintOverlapBuildings(x, z, radius * 0.72, radius * 0.72, 0, 1.8)) return false;
    return getSignedCurveRoadClearance(x, z) > radius + 3.8;
  };

  // 2D. CONCRETE ROAD CURBS, GUARDRAILS & BARRIERS
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.72,
    roughness: 0.34,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
    metalness: 0.08,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.36,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.78,
    roughness: 0.3,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.tunnelStoneMap,
    roughness: 0.86,
    metalness: 0.06,
  });
  disposables.push(barrierMat, curbMat, darkMetalMat, steelMat, stoneMat);

  const guardRailPlacements: Array<{ x: number; y: number; z: number; rotY: number; len: number }> = [];
  const curbPlacements: Array<{ x: number; y: number; z: number; rotY: number; len: number; h: number }> = [];
  const streetSidewalkPlacements: Array<{ x: number; y: number; z: number; rotY: number; w: number; h: number; len: number }> = [];

  const isJunctionOrDrivewayBlocked = (px: number, pz: number, extraPad = 0): boolean => {
    for (let i = 0; i < junctionCenters.length; i++) {
      const j = junctionCenters[i];
      if (Math.hypot(px - j.x, pz - j.z) < j.r + extraPad) return true;
    }
    for (let i = 0; i < drivewayOpenings.length; i++) {
      const d = drivewayOpenings[i];
      if (Math.hypot(px - d.x, pz - d.z) < d.r + extraPad) return true;
    }
    return false;
  };

  const isRailSpanClear = (gx: number, gz: number, dirX: number, dirZ: number): boolean => {
    for (const off of [-6.8, -3.4, 0, 3.4, 6.8]) {
      const px = gx + dirX * off;
      const pz = gz + dirZ * off;
      const ri = getRoadInfo(px, pz);
      if (ri.onRoad || ri.distToEdge > -0.9) return false;
      if (getSignedCurveRoadClearance(px, pz) < 0.65) return false;
      if (isJunctionOrDrivewayBlocked(px, pz, -2)) return false;
    }
    return true;
  };

  const isCurbOrFootpathSpanClear = (
    cx: number,
    cz: number,
    halfW: number,
    halfLen: number,
    rotY: number,
    minClearance: number,
    roadId: string
  ): boolean => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    for (const lz of [-halfLen, -halfLen * 0.5, 0, halfLen * 0.5, halfLen]) {
      for (const lx of [-halfW, 0, halfW]) {
        const px = cx + lx * cosR + lz * sinR;
        const pz = cz - lx * sinR + lz * cosR;
        if (isJunctionOrDrivewayBlocked(px, pz, 0)) return false;
        const ownCl = getSignedCurveRoadClearance(px, pz);
        if (ownCl < minClearance) return false;
        const otherCl = getExactRoadDetail(px, pz, roadId).clearance;
        if (otherCl < 1.2) return false;
      }
    }
    return true;
  };

  for (const road of roadCurves) {
    const curveLen = road.curve.getLength();
    if (road.id === 'grand_highway') {
      const steps = Math.floor(curveLen / 16);
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const pt = road.curve.getPointAt(t);
        const tan = road.curve.getTangentAt(t).normalize();
        const rotY = Math.atan2(tan.x, tan.z);
        const sideX = -tan.z;
        const sideZ = tan.x;
        const nearBridge = Math.hypot(pt.x - BRIDGE_ZONE.x, pt.z - BRIDGE_ZONE.z) < 95;

        if (nearBridge || i % 2 === 0) {
          const edgeD = road.width * 0.5 + 0.78;
          const dirX = Math.sin(rotY);
          const dirZ = Math.cos(rotY);
          [-1, 1].forEach((side) => {
            const gx = pt.x + sideX * edgeD * side;
            const gz = pt.z + sideZ * edgeD * side;
            if (isRailSpanClear(gx, gz, dirX, dirZ)) {
              guardRailPlacements.push({
                x: gx,
                y: getGroundHeight(gx, gz) + 0.55,
                z: gz,
                rotY,
                len: 14.5,
              });
            }
          });
        }
      }
    } else if (road.id === 'mountain_pass') {
      const steps = Math.floor(curveLen / 18);
      for (let i = 1; i < steps - 1; i++) {
        const t = i / steps;
        const pt = road.curve.getPointAt(t);
        const tan = road.curve.getTangentAt(t).normalize();
        const rotY = Math.atan2(tan.x, tan.z);
        const sideX = -tan.z;
        const sideZ = tan.x;
        const dirX = Math.sin(rotY);
        const dirZ = Math.cos(rotY);
        const edgeD = road.width * 0.5 + 0.85;
        [-1, 1].forEach((side) => {
          const gx = pt.x + sideX * edgeD * side;
          const gz = pt.z + sideZ * edgeD * side;
          if (isRailSpanClear(gx, gz, dirX, dirZ)) {
            guardRailPlacements.push({
              x: gx,
              y: getGroundHeight(gx, gz) + 0.5,
              z: gz,
              rotY,
              len: 14.5,
            });
          }
        });
      }
    } else if (
      road.id === 'metro_ns' ||
      road.id === 'metro_ew' ||
      road.id === 'city_ring' ||
      road.id === 'suburb_parkway'
    ) {
      // 8m curb & continuous street-side footpath segments cleanly separated from asphalt
      const segTargetLen = 8.0;
      const steps = Math.max(6, Math.floor(curveLen / segTargetLen));
      const actualLen = Math.min(8.35, (curveLen / steps) * 1.02);
      const curbOffset = road.width * 0.5 + 0.44;
      const fpWidth = 3.0;
      const fpOffset = road.width * 0.5 + 0.80 + fpWidth * 0.5;

      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const pt = road.curve.getPointAt(t);
        const tan = road.curve.getTangentAt(t).normalize();
        const rotY = Math.atan2(tan.x, tan.z);
        const sideX = -tan.z;
        const sideZ = tan.x;

        [-1, 1].forEach((side) => {
          const cx = pt.x + sideX * curbOffset * side;
          const cz = pt.z + sideZ * curbOffset * side;
          if (isCurbOrFootpathSpanClear(cx, cz, 0.34, actualLen * 0.5, rotY, 0.04, road.id)) {
            const centerGy = getGroundHeight(cx, cz);
            const minGy = getMinCornerGroundHeight(cx, cz, 0.35, actualLen * 0.5, rotY);
            const topY = centerGy + 0.42;
            const botY = minGy - 0.05;
            const h = Math.max(0.32, topY - botY);
            curbPlacements.push({
              x: cx,
              y: (topY + botY) * 0.5,
              z: cz,
              rotY,
              len: actualLen,
              h,
            });
          }

          // Continuous sidewalk/footpath directly outside the curb (never on road!)
          const fx = pt.x + sideX * fpOffset * side;
          const fz = pt.z + sideZ * fpOffset * side;
          if (isCurbOrFootpathSpanClear(fx, fz, fpWidth * 0.5, actualLen * 0.5, rotY, 0.68, road.id)) {
            const centerGy = getGroundHeight(fx, fz);
            const minGy = getMinCornerGroundHeight(fx, fz, fpWidth * 0.5, actualLen * 0.5, rotY);
            const topY = centerGy + 0.35;
            const botY = minGy - 0.14;
            const h = Math.max(0.28, topY - botY);
            streetSidewalkPlacements.push({
              x: fx,
              y: (topY + botY) * 0.5,
              z: fz,
              rotY,
              w: fpWidth,
              h,
              len: actualLen + 0.15,
            });
          }
        });
      }
    }
  }

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const unitCylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  disposables.push(unitBoxGeo, unitCylGeo);

  if (guardRailPlacements.length > 0) {
    const railInst = new THREE.InstancedMesh(unitBoxGeo, barrierMat, guardRailPlacements.length);
    railInst.userData.auditRole = 'guardrail';
    guardRailPlacements.forEach((r, idx) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.rotY, 0);
      dummy.scale.set(0.32, 0.75, r.len);
      dummy.updateMatrix();
      railInst.setMatrixAt(idx, dummy.matrix);

      const dirX = Math.sin(r.rotY);
      const dirZ = Math.cos(r.rotY);
      const segCount = Math.max(2, Math.round(r.len / 3.8));
      for (let s = 0; s < segCount; s++) {
        const offset = ((s + 0.5) / segCount - 0.5) * (r.len - 1.2);
        colliders.push({
          x: r.x + dirX * offset,
          z: r.z + dirZ * offset,
          radius: 0.7,
        });
      }
    });
    railInst.instanceMatrix.needsUpdate = true;
    railInst.computeBoundingSphere();
    root.add(railInst);
  }

  if (curbPlacements.length > 0) {
    const curbInst = new THREE.InstancedMesh(unitBoxGeo, curbMat, curbPlacements.length);
    curbInst.userData.auditRole = 'curb';
    curbPlacements.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.rotY, 0);
      dummy.scale.set(0.72, c.h, c.len);
      dummy.updateMatrix();
      curbInst.setMatrixAt(idx, dummy.matrix);
    });
    curbInst.instanceMatrix.needsUpdate = true;
    curbInst.computeBoundingSphere();
    root.add(curbInst);
  }

  // 2E. ROADSIDE TRAFFIC SIGNS & OVERHEAD HIGHWAY DIRECTIONAL GANTRIES
  const signPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6);
  const signFaceGeo = new THREE.BoxGeometry(1.4, 1.4, 0.08);
  const signPostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 });
  const signMaterials = {
    '50': new THREE.MeshStandardMaterial({ map: textures.signSpeed50Map, roughness: 0.35 }),
    '80': new THREE.MeshStandardMaterial({ map: textures.signSpeed80Map, roughness: 0.35 }),
    stop: new THREE.MeshStandardMaterial({ map: textures.signStopMap, roughness: 0.35 }),
    curve: new THREE.MeshStandardMaterial({ map: textures.signCurveMap, roughness: 0.35 }),
  };
  const gantrySignMat = new THREE.MeshStandardMaterial({
    map: textures.highwayGantryMap,
    emissive: 0x065f46,
    emissiveMap: textures.highwayGantryMap,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  disposables.push(
    signPostGeo,
    signFaceGeo,
    signPostMat,
    signMaterials['50'],
    signMaterials['80'],
    signMaterials.stop,
    signMaterials.curve,
    gantrySignMat
  );

  // Curve-aligned roadside signs strictly placed outside road curbs/shoulders facing oncoming drivers
  const signSpecs: Array<{ roadId: string; t: number; side: 1 | -1; kind: '50' | '80' | 'stop' | 'curve' }> = [
    { roadId: 'metro_ns', t: 0.31, side: 1, kind: 'stop' },
    { roadId: 'metro_ns', t: 0.65, side: -1, kind: 'stop' },
    { roadId: 'metro_ns', t: 0.41, side: 1, kind: '50' },
    { roadId: 'metro_ns', t: 0.56, side: -1, kind: '50' },
    { roadId: 'metro_ew', t: 0.64, side: 1, kind: 'stop' },
    { roadId: 'metro_ew', t: 0.36, side: -1, kind: 'stop' },
    { roadId: 'grand_highway', t: 0.11, side: 1, kind: '80' },
    { roadId: 'grand_highway', t: 0.28, side: -1, kind: '80' },
    { roadId: 'grand_highway', t: 0.61, side: 1, kind: '80' },
    { roadId: 'mountain_pass', t: 0.18, side: 1, kind: 'curve' },
    { roadId: 'mountain_pass', t: 0.36, side: -1, kind: 'curve' },
    { roadId: 'mountain_pass', t: 0.54, side: 1, kind: 'curve' },
    { roadId: 'suburb_parkway', t: 0.50, side: 1, kind: '50' },
    { roadId: 'country_lane', t: 0.78, side: -1, kind: 'curve' },
  ];
  signSpecs.forEach((sp) => {
    const r = curveById.get(sp.roadId);
    if (!r) return;
    const pt = r.curve.getPointAt(sp.t);
    const tan = r.curve.getTangentAt(sp.t).normalize();
    const sideX = -tan.z;
    const sideZ = tan.x;
    const sx = pt.x + sideX * sp.side * (r.width * 0.5 + 1.55);
    const sz = pt.z + sideZ * sp.side * (r.width * 0.5 + 1.55);
    if (getSignedCurveRoadClearance(sx, sz) < 1.15) return;
    if (isJunctionOrDrivewayBlocked(sx, sz, 0)) return;
    const gy = getGroundHeight(sx, sz);
    const rotY = Math.atan2(tan.x, tan.z) + (sp.side === 1 ? Math.PI : 0);
    const post = new THREE.Mesh(signPostGeo, signPostMat);
    post.position.set(sx, gy + 1.6, sz);
    const face = new THREE.Mesh(signFaceGeo, signMaterials[sp.kind]);
    face.position.set(sx, gy + 3.05, sz);
    face.rotation.y = rotY;
    root.add(post, face);
  });

  // Overhead Highway Directional Gantries (span 26m cleanly outside 22m highway width)
  const hwCurve = roadCurves.find((r) => r.id === 'grand_highway')?.curve;
  if (hwCurve) {
    const hgPillarGeo = new THREE.CylinderGeometry(0.32, 0.38, 8.6, 8);
    const hgTrussGeo = new THREE.BoxGeometry(27.5, 0.55, 0.55);
    const hgBoardGeo = new THREE.BoxGeometry(15.5, 3.3, 0.28);
    disposables.push(hgPillarGeo, hgTrussGeo, hgBoardGeo);

    [0.14, 0.34, 0.64].forEach((tParam) => {
      const pt = hwCurve.getPointAt(tParam);
      const tan = hwCurve.getTangentAt(tParam).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      const gy = getGroundHeight(pt.x, pt.z);
      const gCos = Math.cos(yaw);
      const gSin = Math.sin(yaw);
      if (
        getSignedCurveRoadClearance(pt.x - 13.2 * gCos, pt.z + 13.2 * gSin) < 1.0 ||
        getSignedCurveRoadClearance(pt.x + 13.2 * gCos, pt.z - 13.2 * gSin) < 1.0
      ) {
        return;
      }

      const gGroup = new THREE.Group();
      gGroup.position.set(pt.x, gy, pt.z);
      gGroup.rotation.y = yaw;

      [-13.2, 13.2].forEach((sx) => {
        const p = new THREE.Mesh(hgPillarGeo, steelMat);
        p.position.set(sx, 4.3, 0);
        gGroup.add(p);
        colliders.push({
          x: pt.x + sx * gCos,
          z: pt.z - sx * gSin,
          radius: 0.65,
        });
      });
      const truss = new THREE.Mesh(hgTrussGeo, steelMat);
      truss.position.set(0, 8.2, 0);
      gGroup.add(truss);

      const board = new THREE.Mesh(hgBoardGeo, gantrySignMat);
      board.position.set(0, 7.3, 0);
      gGroup.add(board);

      root.add(gGroup);
    });
  }

  // =========================================================================
  // 3. WINDING RIVER CORRIDOR, MIRROR LAKE, WOODEN PIER & CANYON ARCH BRIDGE
  // =========================================================================
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    bumpMap: textures.waterRippleMap,
    bumpScale: 0.08,
    roughness: 0.08,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.5,
  });

  // Continuous winding river ribbon mesh matching sculpted riverbed
  {
    const rSamples = 72;
    const rVerts: number[] = [];
    const rUvs: number[] = [];
    const rIdx: number[] = [];
    let rDist = 0;
    let prevR: THREE.Vector3 | null = null;
    for (let i = 0; i <= rSamples; i++) {
      const t = i / rSamples;
      const pt = RIVER_CURVE.getPointAt(t);
      const tan = RIVER_CURVE.getTangentAt(t).normalize();
      const sideX = -tan.z;
      const sideZ = tan.x;
      const fIdx = t * (RIVER_CONTROL_POINTS.length - 1);
      const i0 = Math.min(RIVER_CONTROL_POINTS.length - 1, Math.floor(fIdx));
      const i1 = Math.min(RIVER_CONTROL_POINTS.length - 1, i0 + 1);
      const rw =
        THREE.MathUtils.lerp(
          RIVER_CONTROL_POINTS[i0].halfW,
          RIVER_CONTROL_POINTS[i1].halfW,
          fIdx - i0
        ) + 12;

      if (prevR) rDist += pt.distanceTo(prevR);
      prevR = pt;

      rVerts.push(
        pt.x + sideX * rw, WATER_LEVEL_Y, pt.z + sideZ * rw,
        pt.x - sideX * rw, WATER_LEVEL_Y, pt.z - sideZ * rw
      );
      rUvs.push(0, rDist / 48, 1, rDist / 48);

      if (i < rSamples) {
        const b = i * 2;
        rIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const riverGeo = new THREE.BufferGeometry();
    riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
    riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
    riverGeo.setIndex(rIdx);
    riverGeo.computeVertexNormals();
    const riverMesh = new THREE.Mesh(riverGeo, waterMat);
    riverMesh.receiveShadow = true;
    root.add(riverMesh);
    disposables.push(riverGeo);
  }

  // Mirror Lake & East Meadowbrook Lagoon
  const lakeGeo = new THREE.CircleGeometry(132, 40);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMesh = new THREE.Mesh(lakeGeo, waterMat);
  lakeMesh.position.set(-340, WATER_LEVEL_Y + 0.02, 1180);
  root.add(lakeMesh);

  const pondGeo = new THREE.CircleGeometry(62, 28);
  pondGeo.rotateX(-Math.PI / 2);
  const pondMesh = new THREE.Mesh(pondGeo, waterMat);
  pondMesh.position.set(540, WATER_LEVEL_Y + 0.02, 1185);
  root.add(pondMesh);

  // Wooden Lakeside Pier / Dock at Mirror Lake Northeast Shore
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodBarkMap,
    color: 0xa16207,
    roughness: 0.85,
  });
  const pierDeckGeo = new THREE.BoxGeometry(5.2, 0.32, 22);
  const pierPostGeo = new THREE.CylinderGeometry(0.22, 0.24, 3.6, 8);
  const pierGroup = new THREE.Group();
  pierGroup.position.set(-245, WATER_LEVEL_Y + 0.68, 1130);
  pierGroup.rotation.y = Math.atan2(-340 - -245, 1180 - 1130);
  const deck = new THREE.Mesh(pierDeckGeo, timberMat);
  pierGroup.add(deck);
  for (let pz = -8; pz <= 8; pz += 4) {
    [-2.2, 2.2].forEach((px) => {
      const post = new THREE.Mesh(pierPostGeo, timberMat);
      post.position.set(px, -0.7, pz);
      pierGroup.add(post);
    });
  }
  root.add(pierGroup);
  colliders.push({ x: -245, z: 1130, radius: 3.5 });

  // Enhanced Canyon Arch Bridge (Arches strictly outside highway lanes + ground-matched Suspender Cables & Abutment Piers)
  const archGeo = new THREE.TorusGeometry(42, 2.2, 8, 28, Math.PI);
  const pierBlockGeo = new THREE.BoxGeometry(28, 13, 10);
  let archRotY = -Math.PI * 0.25;
  let archSideX = 0.707;
  let archSideZ = 0.707;
  if (hwCurve) {
    let bestT = 0;
    let bestD = Infinity;
    for (let s = 0; s <= 120; s++) {
      const t = s / 120;
      const p = hwCurve.getPointAt(t);
      const d = Math.hypot(p.x - BRIDGE_ZONE.x, p.z - BRIDGE_ZONE.z);
      if (d < bestD) {
        bestD = d;
        bestT = t;
      }
    }
    const tan = hwCurve.getTangentAt(bestT).normalize();
    archRotY = Math.atan2(tan.x, tan.z) - Math.PI * 0.5;
    archSideX = -tan.z;
    archSideZ = tan.x;
  }

  const cablePositions: Array<{ x: number; y: number; z: number; h: number }> = [];
  [-14.8, 14.8].forEach((offset) => {
    const arch = new THREE.Mesh(archGeo, steelMat);
    const ax = BRIDGE_ZONE.x + archSideX * offset;
    const az = BRIDGE_ZONE.z + archSideZ * offset;
    arch.position.set(ax, 4.5, az);
    arch.rotation.y = archRotY;
    root.add(arch);

    const spanDirX = Math.cos(archRotY);
    const spanDirZ = -Math.sin(archRotY);
    [-42, 42].forEach((spanSign) => {
      colliders.push({
        x: ax + spanDirX * spanSign,
        z: az + spanDirZ * spanSign,
        radius: 1.6,
      });
    });

    // Vertical suspender cables sampled against true curved bridge deck elevation
    for (let c = -34; c <= 34; c += 6.8) {
      const cx = ax + spanDirX * c;
      const cz = az + spanDirZ * c;
      const archTopY = 4.5 + Math.sqrt(Math.max(0, 42 * 42 - c * c));
      const deckY = getGroundHeight(cx, cz) + 0.15;
      const cableH = archTopY - deckY;
      if (cableH > 1.2) {
        cablePositions.push({
          x: cx,
          y: deckY + cableH * 0.5,
          z: cz,
          h: cableH,
        });
      }
    }
  });

  if (cablePositions.length > 0) {
    const cableInst = new THREE.InstancedMesh(unitCylGeo, steelMat, cablePositions.length);
    cableInst.userData.auditRole = 'bridge_cables';
    cablePositions.forEach((cb, i) => {
      dummy.position.set(cb.x, cb.y, cb.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.22, cb.h, 0.22);
      dummy.updateMatrix();
      cableInst.setMatrixAt(i, dummy.matrix);
    });
    cableInst.instanceMatrix.needsUpdate = true;
    cableInst.computeBoundingSphere();
    root.add(cableInst);
  }

  // Stone Abutment Piers at Bridge Ends seated directly under approach decks
  const bridgeTanX = -Math.sin(archRotY + Math.PI * 0.5);
  const bridgeTanZ = -Math.cos(archRotY + Math.PI * 0.5);
  [-45, 45].forEach((endDist) => {
    const px = BRIDGE_ZONE.x + bridgeTanX * endDist;
    const pz = BRIDGE_ZONE.z + bridgeTanZ * endDist;
    const pier = new THREE.Mesh(pierBlockGeo, stoneMat);
    pier.position.set(px, getGroundHeight(px, pz) - 6.65, pz);
    pier.rotation.y = archRotY + Math.PI * 0.5;
    root.add(pier);
  });

  disposables.push(waterMat, lakeGeo, pondGeo, timberMat, pierDeckGeo, pierPostGeo, archGeo, pierBlockGeo);

  // =========================================================================
  // 4. MOUNTAIN ROCK TUNNELS (Real Stone Portals, Rock Berms & Interior Lights)
  // =========================================================================
  const tunnelLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const tunnelBermMat = new THREE.MeshStandardMaterial({
    color: 0x3b4250,
    roughness: 0.94,
  });
  const tunnelVaultMat = new THREE.MeshStandardMaterial({
    map: textures.tunnelStoneMap,
    color: 0x64748b,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  disposables.push(tunnelLightMat, tunnelBermMat, tunnelVaultMat);

  const buildMountainTunnel = (
    curve: THREE.CatmullRomCurve3,
    tCenter: number,
    roadWidth: number,
    tunnelLen: number
  ) => {
    const pt = curve.getPointAt(tCenter);
    const tan = curve.getTangentAt(tCenter).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    const halfLen = tunnelLen * 0.5;
    const gyStart = getGroundHeight(pt.x - tan.x * halfLen, pt.z - tan.z * halfLen);
    const gyEnd = getGroundHeight(pt.x + tan.x * halfLen, pt.z + tan.z * halfLen);
    const midGy = (gyStart + gyEnd) * 0.5;
    const slopePitch = -Math.atan2(gyEnd - gyStart, tunnelLen);
    const halfSpan = roadWidth * 0.5 + 3.2;

    const tg = new THREE.Group();
    tg.position.set(pt.x, midGy, pt.z);
    tg.rotation.order = 'YXZ';
    tg.rotation.y = yaw;
    tg.rotation.x = slopePitch;

    // Stone interior vault arch along local Z
    const archVaultGeo = new THREE.CylinderGeometry(halfSpan, halfSpan, tunnelLen, 18, 1, true, 0, Math.PI);
    archVaultGeo.rotateZ(Math.PI / 2);
    archVaultGeo.rotateY(Math.PI / 2);
    const vaultMesh = new THREE.Mesh(archVaultGeo, tunnelVaultMat);
    vaultMesh.position.y = 0.2;
    tg.add(vaultMesh);

    // Outer mountain rock berm casing burying the tunnel cleanly into hillsides
    const bermGeo = new THREE.CylinderGeometry(
      halfSpan + 5.5,
      halfSpan + 16,
      tunnelLen - 4,
      12,
      1,
      false,
      0,
      Math.PI
    );
    bermGeo.rotateZ(Math.PI / 2);
    bermGeo.rotateY(Math.PI / 2);
    const bermMesh = new THREE.Mesh(bermGeo, tunnelBermMat);
    bermMesh.position.y = 0.2;
    tg.add(bermMesh);

    // Ashlar stone portal piers & lintels at both ends (extended footings anchor into sloped terrain)
    const pierH = halfSpan + 3.8;
    const pierGeo = new THREE.BoxGeometry(3.4, pierH, 3.2);
    const lintelGeo = new THREE.BoxGeometry((halfSpan + 3.4) * 2, 3.6, 3.4);
    const lightStripGeo = new THREE.BoxGeometry(1.1, 0.25, tunnelLen - 4);
    disposables.push(archVaultGeo, bermGeo, pierGeo, lintelGeo, lightStripGeo);

    const tCos = Math.cos(yaw);
    const tSin = Math.sin(yaw);

    [-halfLen, halfLen].forEach((pz) => {
      [-1, 1].forEach((sx) => {
        const px = sx * (halfSpan + 1.4);
        const pier = new THREE.Mesh(pierGeo, stoneMat);
        pier.position.set(px, pierH * 0.5 - 1.6, pz);
        tg.add(pier);
        colliders.push({
          x: pt.x + px * tCos + pz * tSin,
          z: pt.z - px * tSin + pz * tCos,
          radius: 1.9,
        });
      });
      const lintel = new THREE.Mesh(lintelGeo, stoneMat);
      lintel.position.set(0, halfSpan + 1.5, pz);
      tg.add(lintel);
    });

    // Interior wall safety colliders along tunnel sides (outside road shoulders)
    const wallSteps = 4;
    for (let s = 0; s < wallSteps; s++) {
      const lz = -tunnelLen * 0.36 + (s / (wallSteps - 1)) * (tunnelLen * 0.72);
      [-1, 1].forEach((sx) => {
        const lx = sx * (halfSpan + 0.9);
        colliders.push({
          x: pt.x + lx * tCos + lz * tSin,
          z: pt.z - lx * tSin + lz * tCos,
          radius: 1.5,
        });
      });
    }

    const ceilLight = new THREE.Mesh(lightStripGeo, tunnelLightMat);
    ceilLight.position.set(0, halfSpan - 0.35, 0);
    tg.add(ceilLight);

    root.add(tg);
  };

  if (hwCurve) {
    // Tunnel 1: Grand Highway West Ridge Tunnel (between (-560,-480) and (0,-640), zero junction overlap)
    buildMountainTunnel(hwCurve, 0.945, 22, 62);
  }
  const mpCurve = roadCurves.find((r) => r.id === 'mountain_pass')?.curve;
  if (mpCurve) {
    // Tunnel 2: Eagle Crest Alpine Rock Tunnel pitched along the mountain pass slope
    buildMountainTunnel(mpCurve, 0.855, 14, 54);
    // Alpine Pass Gateway Arch north of TUNNEL_ZONE junction
    let gateT = 0.085;
    for (let candidate = 0.082; candidate <= 0.14; candidate += 0.008) {
      const p = mpCurve.getPointAt(candidate);
      const tVec = mpCurve.getTangentAt(candidate).normalize();
      const yaw = Math.atan2(tVec.x, tVec.z);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      if (
        getSignedCurveRoadClearance(p.x - 10.2 * c, p.z + 10.2 * s) >= 1.4 &&
        getSignedCurveRoadClearance(p.x + 10.2 * c, p.z - 10.2 * s) >= 1.4
      ) {
        gateT = candidate;
        break;
      }
    }
    const gPt = mpCurve.getPointAt(gateT);
    const gTan = mpCurve.getTangentAt(gateT).normalize();
    const gYaw = Math.atan2(gTan.x, gTan.z);
    const gc = Math.cos(gYaw);
    const gs = Math.sin(gYaw);
    const gyL = getGroundHeight(gPt.x - 10.2 * gc, gPt.z + 10.2 * gs);
    const gyR = getGroundHeight(gPt.x + 10.2 * gc, gPt.z - 10.2 * gs);
    const gyBase = Math.min(getGroundHeight(gPt.x, gPt.z), gyL, gyR) - 0.5;
    const gGroup = new THREE.Group();
    gGroup.position.set(gPt.x, gyBase, gPt.z);
    gGroup.rotation.y = gYaw;
    const gPillarGeo = new THREE.BoxGeometry(2.0, 9.8, 2.0);
    const gTopGeo = new THREE.BoxGeometry(22.4, 2.2, 2.2);
    disposables.push(gPillarGeo, gTopGeo);
    [-10.2, 10.2].forEach((sx) => {
      const p = new THREE.Mesh(gPillarGeo, stoneMat);
      p.position.set(sx, 4.9, 0);
      gGroup.add(p);
      colliders.push({ x: gPt.x + sx * gc, z: gPt.z - sx * gs, radius: 1.3 });
    });
    const archTop = new THREE.Mesh(gTopGeo, stoneMat);
    archTop.position.set(0, 9.5, 0);
    gGroup.add(archTop);
    root.add(gGroup);
  }

  // =========================================================================
  // 5. APEX GP CIRCUIT START/FINISH GANTRY & GRANDSTANDS
  // =========================================================================
  const circuitGroup = new THREE.Group();
  const gantryPillarGeo = new THREE.BoxGeometry(1.4, 9.6, 1.4);
  const gantryTopGeo = new THREE.BoxGeometry(26, 2.6, 2.2);
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  const circuitCurve = curveById.get('apex_circuit')?.curve;
  let startPt = new THREE.Vector3(810, 0, -245);
  let startYaw = Math.atan2(160, -240);
  if (circuitCurve) {
    let gantryT = 0.06;
    for (let cand = 0.045; cand <= 0.11; cand += 0.005) {
      const pt = circuitCurve.getPointAt(cand);
      const tan = circuitCurve.getTangentAt(cand).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      if (
        getSignedCurveRoadClearance(pt.x - 12.2 * c, pt.z + 12.2 * s) >= 1.5 &&
        getSignedCurveRoadClearance(pt.x + 12.2 * c, pt.z - 12.2 * s) >= 1.5
      ) {
        gantryT = cand;
        break;
      }
    }
    startPt = circuitCurve.getPointAt(gantryT);
    const startTan = circuitCurve.getTangentAt(gantryT).normalize();
    startYaw = Math.atan2(startTan.x, startTan.z);
  }
  const gCos = Math.cos(startYaw);
  const gSin = Math.sin(startYaw);
  const gMinY = Math.min(
    getGroundHeight(startPt.x, startPt.z),
    getGroundHeight(startPt.x - 12.2 * gCos, startPt.z + 12.2 * gSin),
    getGroundHeight(startPt.x + 12.2 * gCos, startPt.z - 12.2 * gSin)
  );
  const gantry = new THREE.Group();
  gantry.position.set(startPt.x, gMinY - 0.3, startPt.z);
  gantry.rotation.y = startYaw;
  [-12.2, 12.2].forEach((sx) => {
    const p = new THREE.Mesh(gantryPillarGeo, gantryMat);
    p.position.set(sx, 4.8, 0);
    gantry.add(p);
    colliders.push({
      x: startPt.x + sx * gCos,
      z: startPt.z - sx * gSin,
      radius: 1.0,
    });
  });
  const topBar = new THREE.Mesh(gantryTopGeo, bannerMat);
  topBar.position.set(0, 9.2, 0);
  gantry.add(topBar);
  circuitGroup.add(gantry);

  const standGeo = new THREE.BoxGeometry(14, 9.8, 48);
  const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const standX = 895;
  const standZ = -282;
  const standMinY = getMinCornerGroundHeight(standX, standZ, 7, 24, startYaw);
  const stand = new THREE.Mesh(standGeo, standMat);
  stand.position.set(standX, standMinY + 4.5, standZ);
  stand.rotation.y = startYaw;
  circuitGroup.add(stand);
  [-16, 0, 16].forEach((lz) => {
    colliders.push({
      x: standX + lz * gSin,
      z: standZ + lz * gCos,
      radius: 7.6,
    });
  });

  root.add(circuitGroup);
  disposables.push(gantryPillarGeo, gantryTopGeo, gantryMat, bannerMat, standGeo, standMat);

  // =========================================================================
  // 6. RICH DIVERSE ARCHITECTURAL BUILDINGS (3D DOORS, BALCONIES, MULLIONS, ROOFS)
  // =========================================================================
  const glassSpecs: BuildingBoxSpec[] = [];
  const crownSpecs: BuildingBoxSpec[] = [];
  const towerSpecs: BuildingBoxSpec[] = [];
  const podiumSpecs: BuildingBoxSpec[] = [];
  const resSpecs: BuildingBoxSpec[] = [];
  const balconySpecs: BuildingBoxSpec[] = [];
  const railBarSpecs: BuildingBoxSpec[] = [];
  const mallSpecs: BuildingBoxSpec[] = [];
  const shopSpecs: BuildingBoxSpec[] = [];
  const awningSpecs: BuildingBoxSpec[] = [];
  const parkingSpecs: BuildingBoxSpec[] = [];
  const roofDetailSpecs: BuildingBoxSpec[] = [];
  const sidewalkSpecs: BuildingBoxSpec[] = [];
  const doorSpecs: BuildingBoxSpec[] = [];
  const mullionSpecs: BuildingBoxSpec[] = [];
  const spireSpecs: Array<{ x: number; y: number; z: number; h: number }> = [];
  const pitchedShopRoofSpecs: Array<{ x: number; y: number; z: number; w: number; d: number; rotY: number }> = [];
  const patioUmbrellaSpots: Array<{ x: number; z: number }> = [];
  const parkedCarSpots: Array<{ x: number; z: number; rotY: number }> = [];

  const registerBuildingCollider = (x: number, z: number, w: number, d: number, rotY: number) => {
    const nx = Math.max(1, Math.min(3, Math.round(w / 9)));
    const nz = Math.max(1, Math.min(3, Math.round(d / 9)));
    const cw = w / (2 * nx);
    const cd = d / (2 * nz);
    const radius = Math.hypot(cw, cd) * 0.92;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    for (let ix = 0; ix < nx; ix++) {
      const lx = -w * 0.5 + (ix + 0.5) * (w / nx);
      for (let iz = 0; iz < nz; iz++) {
        const lz = -d * 0.5 + (iz + 0.5) * (d / nz);
        colliders.push({
          x: x + lx * cosR + lz * sinR,
          z: z - lx * sinR + lz * cosR,
          radius,
        });
      }
    }
  };

  const addDoorEntrance = (
    x: number,
    z: number,
    d: number,
    rotY: number,
    doorW: number,
    doorH: number
  ) => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const dz = d * 0.5 + 0.16;
    doorSpecs.push({
      x: x + dz * sinR,
      z: z + dz * cosR,
      w: doorW,
      h: doorH,
      d: 0.38,
      rotY,
    });
  };

  const addSafeBuildingSidewalk = (
    bx: number,
    bz: number,
    baseW: number,
    baseD: number,
    rotY: number,
    padW: number,
    padD: number,
    h: number
  ) => {
    for (const frac of [1.0, 0.55, 0.25]) {
      const w = baseW + padW * frac;
      const d = baseD + padD * frac;
      if (getBoxFootprintMinRoadClearance(bx, bz, w * 0.5, d * 0.5, rotY, true) >= 0.72) {
        sidewalkSpecs.push({ x: bx, z: bz, w, h, d, rotY });
        return;
      }
    }
  };

  const placeArchetype = (
    kind:
      | 'skyscraper'
      | 'office_tower'
      | 'apartment'
      | 'mall'
      | 'hotel'
      | 'restaurant'
      | 'commercial'
      | 'parking',
    x: number,
    z: number,
    rotY: number,
    distFactor: number,
    seedVal: number
  ) => {
    const gy = getGroundHeight(x, z);
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    let w = 16;
    let d = 14;
    let outerW = 16;
    let outerD = 14;

    if (kind === 'skyscraper') {
      w = 18 + (seedVal % 7);
      d = 18 + ((seedVal * 3) % 7);
      outerW = w + 3.6;
      outerD = d + 3.6;
    } else if (kind === 'office_tower') {
      w = 19 + (seedVal % 7);
      d = 16 + ((seedVal * 5) % 6);
      outerW = w + 2.6;
      outerD = d + 2.6;
    } else if (kind === 'apartment') {
      w = 21 + (seedVal % 6);
      d = 14 + (seedVal % 5);
      outerW = w + 0.8;
      outerD = d + 3.2;
    } else if (kind === 'hotel') {
      w = 22 + (seedVal % 6);
      d = 15 + (seedVal % 5);
      outerW = w + 4.0;
      outerD = d + 4.0;
    } else if (kind === 'mall') {
      w = 28 + (seedVal % 8);
      d = 22 + (seedVal % 6);
      outerW = w;
      outerD = d;
    } else if (kind === 'parking') {
      w = 25 + (seedVal % 5);
      d = 19 + (seedVal % 4);
      outerW = w + 4.0;
      outerD = d;
    } else if (kind === 'restaurant') {
      w = 15 + (seedVal % 5);
      d = 12 + (seedVal % 4);
      outerW = w + 1.2;
      outerD = d + 3.4;
    } else {
      w = 14 + (seedVal % 6);
      d = 11 + (seedVal % 5);
      outerW = w;
      outerD = d + 2.6;
    }

    const outerHW = outerW * 0.5;
    const outerHD = outerD * 0.5;
    if (getBoxFootprintMinRoadClearance(x, z, outerHW, outerHD, rotY, true) < 2.4) return;
    if (doesFootprintOverlapBuildings(x, z, outerHW, outerHD, rotY, 2.2)) return;
    placedBuildingBoxes.push({ x, z, hw: outerHW, hd: outerHD, rotY });

    if (kind === 'skyscraper') {
      const h = 48 + distFactor * 68 + (seedVal % 26);
      podiumSpecs.push({ x, z, w: w + 3.6, h: 6.5, d: d + 3.6, rotY });
      glassSpecs.push({ x, z, w, h, d, rotY });
      [-w * 0.48, 0, w * 0.48].forEach((mx) => {
        [-d * 0.48, d * 0.48].forEach((mz) => {
          mullionSpecs.push({
            x: x + mx * cosR + mz * sinR,
            z: z - mx * sinR + mz * cosR,
            w: 0.65,
            h: h + 1.4,
            d: 0.65,
            rotY,
          });
        });
      });
      const ch = 12 + (seedVal % 10);
      crownSpecs.push({ x, z, w: w * 0.62, h: ch, d: d * 0.62, rotY, yOffset: h });
      spireSpecs.push({ x, y: gy + h + ch, z, h: 10 + (seedVal % 8) });
      addDoorEntrance(x, z, d + 3.6, rotY, 5.2, 3.8);
      awningSpecs.push({
        x: x + (d * 0.5 + 3.4) * sinR,
        z: z + (d * 0.5 + 3.4) * cosR,
        w: 7.4,
        h: 0.42,
        d: 3.2,
        rotY,
        yOffset: 4.3,
      });
      addSafeBuildingSidewalk(x, z, w + 3.6, d + 3.6, rotY, 5.4, 5.4, 0.34);
      registerBuildingCollider(x, z, w + 3.6, d + 3.6, rotY);
    } else if (kind === 'office_tower') {
      const h = 28 + distFactor * 42 + (seedVal % 20);
      podiumSpecs.push({ x, z, w: w + 2.6, h: 5.2, d: d + 2.6, rotY });
      towerSpecs.push({ x, z, w, h, d, rotY });
      [-w * 0.35, w * 0.35].forEach((mx) => {
        const mz = d * 0.5 + 0.15;
        mullionSpecs.push({
          x: x + mx * cosR + mz * sinR,
          z: z - mx * sinR + mz * cosR,
          w: 0.7,
          h: h + 0.8,
          d: 0.5,
          rotY,
        });
      });
      roofDetailSpecs.push({ x, z, w: w * 0.48, h: 3.4, d: d * 0.45, rotY, yOffset: h });
      addDoorEntrance(x, z, d + 2.6, rotY, 4.4, 3.4);
      addSafeBuildingSidewalk(x, z, w + 2.6, d + 2.6, rotY, 5.4, 5.4, 0.34);
      registerBuildingCollider(x, z, w + 2.6, d + 2.6, rotY);
    } else if (kind === 'apartment') {
      const h = 16 + (seedVal % 14);
      resSpecs.push({ x, z, w, h, d, rotY });
      const floors = Math.floor((h - 4) / 3.8);
      for (let f = 1; f <= floors; f++) {
        const by = f * 3.6;
        [-w * 0.25, w * 0.25].forEach((lx) => {
          const lzFront = d * 0.5 + 0.72;
          const bx = x + lx * cosR + lzFront * sinR;
          const bz = z - lx * sinR + lzFront * cosR;
          balconySpecs.push({ x: bx, z: bz, w: 5.0, h: 0.28, d: 1.6, rotY, yOffset: by });
          const rx = x + lx * cosR + (lzFront + 0.68) * sinR;
          const rz = z - lx * sinR + (lzFront + 0.68) * cosR;
          railBarSpecs.push({ x: rx, z: rz, w: 5.0, h: 0.85, d: 0.14, rotY, yOffset: by + 0.3 });
        });
      }
      addDoorEntrance(x, z, d, rotY, 3.4, 2.9);
      const cx = x + (d * 0.5 + 1.4) * sinR;
      const cz = z + (d * 0.5 + 1.4) * cosR;
      awningSpecs.push({ x: cx, z: cz, w: 6.2, h: 0.4, d: 2.8, rotY, yOffset: 3.4 });
      roofDetailSpecs.push({ x, z, w: 5.5, h: 2.2, d: 4.2, rotY, yOffset: h });
      addSafeBuildingSidewalk(x, z, w, d, rotY, 6.0, 6.0, 0.34);
      registerBuildingCollider(x, z, w, d, rotY);
    } else if (kind === 'hotel') {
      const h = 24 + (seedVal % 16);
      mallSpecs.push({ x, z, w: w + 4, h: 6.0, d: d + 4, rotY });
      towerSpecs.push({ x, z, w, h, d, rotY });
      addDoorEntrance(x, z, d + 4, rotY, 5.8, 3.8);
      const cx = x + (d * 0.5 + 4.4) * sinR;
      const cz = z + (d * 0.5 + 4.4) * cosR;
      awningSpecs.push({ x: cx, z: cz, w: 10.5, h: 0.55, d: 5.2, rotY, yOffset: 4.2 });
      roofDetailSpecs.push({ x, z, w: w * 0.55, h: 2.6, d: d * 0.45, rotY, yOffset: h });
      addSafeBuildingSidewalk(x, z, w + 4, d + 4, rotY, 6.0, 6.0, 0.34);
      registerBuildingCollider(x, z, w + 4, d + 4, rotY);
    } else if (kind === 'mall') {
      const h = 10.5 + (seedVal % 4);
      mallSpecs.push({ x, z, w, h, d, rotY });
      glassSpecs.push({ x, z, w: w * 0.58, h: 3.8, d: d * 0.45, rotY, yOffset: h });
      addDoorEntrance(x, z, d, rotY, 7.2, 4.0);
      const cx = x + (d * 0.5 + 2.2) * sinR;
      const cz = z + (d * 0.5 + 2.2) * cosR;
      awningSpecs.push({ x: cx, z: cz, w: 12, h: 0.55, d: 4.0, rotY, yOffset: 4.5 });
      addSafeBuildingSidewalk(x, z, w, d, rotY, 8.0, 8.0, 0.3);
      [-7, 0, 7].forEach((offset) => {
        const px = x + offset * cosR + (d * 0.5 + 5.6) * sinR;
        const pz = z - offset * sinR + (d * 0.5 + 5.6) * cosR;
        const carRotY = rotY + Math.PI * 0.5;
        if (
          getBoxFootprintMinRoadClearance(px, pz, 1.0, 2.2, carRotY) > 1.4 &&
          !doesFootprintOverlapBuildings(px, pz, 1.0, 2.2, carRotY, 0.3)
        ) {
          parkedCarSpots.push({ x: px, z: pz, rotY: carRotY });
        }
      });
      registerBuildingCollider(x, z, w, d, rotY);
    } else if (kind === 'parking') {
      const h = 16 + (seedVal % 8);
      parkingSpecs.push({ x, z, w, h, d, rotY });
      const sx = x + (w * 0.5 + 1.8) * cosR;
      const sz = z - (w * 0.5 + 1.8) * sinR;
      podiumSpecs.push({ x: sx, z: sz, w: 4.2, h: h + 3.2, d: 5.5, rotY });
      roofDetailSpecs.push({ x, z, w: w * 0.94, h: 1.1, d: d * 0.94, rotY, yOffset: h });
      addSafeBuildingSidewalk(x, z, w + 4, d, rotY, 4.0, 6.0, 0.32);
      [-6, 6].forEach((offset) => {
        const px = x + offset * cosR + (d * 0.5 + 4.4) * sinR;
        const pz = z - offset * sinR + (d * 0.5 + 4.4) * cosR;
        if (
          getBoxFootprintMinRoadClearance(px, pz, 1.0, 2.2, rotY) > 1.4 &&
          !doesFootprintOverlapBuildings(px, pz, 1.0, 2.2, rotY, 0.3)
        ) {
          parkedCarSpots.push({ x: px, z: pz, rotY });
        }
      });
      registerBuildingCollider(x, z, w, d, rotY);
    } else if (kind === 'restaurant') {
      const h = 6.2 + (seedVal % 3);
      shopSpecs.push({ x, z, w, h, d, rotY });
      pitchedShopRoofSpecs.push({ x, y: gy + h, z, w: w + 1.2, d: d + 1.2, rotY });
      addDoorEntrance(x, z, d, rotY, 3.0, 2.8);
      const cx = x + (d * 0.5 + 1.6) * sinR;
      const cz = z + (d * 0.5 + 1.6) * cosR;
      awningSpecs.push({ x: cx, z: cz, w: w * 0.86, h: 0.45, d: 3.2, rotY, yOffset: 3.4 });
      [-w * 0.28, w * 0.28].forEach((ox) => {
        const ux = x + ox * cosR + (d * 0.5 + 2.8) * sinR;
        const uz = z - ox * sinR + (d * 0.5 + 2.8) * cosR;
        if (getSignedCurveRoadClearance(ux, uz) > 2.4) {
          patioUmbrellaSpots.push({ x: ux, z: uz });
        }
      });
      addSafeBuildingSidewalk(x, z, w, d, rotY, 5.5, 6.5, 0.3);
      registerBuildingCollider(x, z, w, d, rotY);
    } else {
      const h = 7.2 + (seedVal % 5);
      shopSpecs.push({ x, z, w, h, d, rotY });
      addDoorEntrance(x, z, d, rotY, 2.8, 2.8);
      const cx = x + (d * 0.5 + 1.3) * sinR;
      const cz = z + (d * 0.5 + 1.3) * cosR;
      awningSpecs.push({ x: cx, z: cz, w: w * 0.72, h: 0.38, d: 2.4, rotY, yOffset: 3.3 });
      roofDetailSpecs.push({ x, z, w: w * 0.35, h: 1.2, d: d * 0.35, rotY, yOffset: h });
      addSafeBuildingSidewalk(x, z, w, d, rotY, 5.0, 5.0, 0.28);
      registerBuildingCollider(x, z, w, d, rotY);
    }
  };

  // A) Dense Solis Metro City Blocks
  for (let gx = -315; gx <= 315; gx += 46) {
    for (let gz = -315; gz <= 315; gz += 46) {
      const hash = Math.abs((gx * 37 + gz * 73 + 19) % 100);
      const jx = gx + ((hash % 7) - 3) * 1.1;
      const jz = gz + (((hash * 3) % 7) - 3) * 1.1;
      if (!isSpotSafeForBuilding(jx, jz, 17)) continue;

      const distCenter = Math.hypot(jx, jz);
      const distFactor = Math.max(0, 1 - distCenter / 330);
      const rotY = ((hash % 4) * Math.PI) / 2;

      if (distCenter < 185 && hash < 30) {
        placeArchetype('skyscraper', jx, jz, rotY, distFactor, hash);
      } else if (hash < 50) {
        placeArchetype('office_tower', jx, jz, rotY, distFactor, hash);
      } else if (hash < 67) {
        placeArchetype('apartment', jx, jz, rotY, distFactor, hash);
      } else if (hash < 77) {
        placeArchetype('hotel', jx, jz, rotY, distFactor, hash);
      } else if (hash < 85) {
        placeArchetype('mall', jx, jz, rotY, distFactor, hash);
      } else if (hash < 92) {
        placeArchetype('parking', jx, jz, rotY, distFactor, hash);
      } else if (hash < 96) {
        placeArchetype('restaurant', jx, jz, rotY, distFactor, hash);
      } else {
        placeArchetype('commercial', jx, jz, rotY, distFactor, hash);
      }
    }
  }

  // B) Highway, Suburban Parkway & Countryside Roadside Buildings
  const placedRoadside: Array<{ x: number; z: number }> = [];
  for (const road of roadCurves) {
    if (
      road.id !== 'grand_highway' &&
      road.id !== 'country_lane' &&
      road.id !== 'metro_ns' &&
      road.id !== 'metro_ew' &&
      road.id !== 'suburb_parkway'
    ) {
      continue;
    }
    const numSteps = road.id === 'grand_highway' ? 48 : road.id === 'suburb_parkway' ? 10 : 18;
    for (let i = 0; i < numSteps; i++) {
      const t = (i + 0.35) / numSteps;
      const pt = road.curve.getPointAt(t);
      const tan = road.curve.getTangentAt(t).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const offsetDist = road.width * 0.5 + 22 + (i % 3) * 4;
      const rx = pt.x + -tan.z * side * offsetDist;
      const rz = pt.z + tan.x * side * offsetDist;

      if (rz < -650 || rx < -700) continue;
      if (getGroundHeight(rx, rz) > 22) continue;
      if (!isSpotSafeForBuilding(rx, rz, 16)) continue;
      if (placedRoadside.some((p) => Math.hypot(p.x - rx, p.z - rz) < 42)) continue;
      placedRoadside.push({ x: rx, z: rz });

      const faceYaw = Math.atan2(pt.x - rx, pt.z - rz);
      const h = (i * 17 + Math.round(Math.abs(rx))) % 100;
      if (road.id === 'country_lane') {
        placeArchetype(h % 2 === 0 ? 'restaurant' : 'commercial', rx, rz, faceYaw, 0.2, h);
      } else if (road.id === 'suburb_parkway') {
        placeArchetype(h < 40 ? 'apartment' : h < 75 ? 'restaurant' : 'mall', rx, rz, faceYaw, 0.25, h);
      } else if (h < 28) {
        placeArchetype('restaurant', rx, rz, faceYaw, 0.3, h);
      } else if (h < 54) {
        placeArchetype('commercial', rx, rz, faceYaw, 0.3, h);
      } else if (h < 72) {
        placeArchetype('apartment', rx, rz, faceYaw, 0.35, h);
      } else if (h < 86) {
        placeArchetype('hotel', rx, rz, faceYaw, 0.35, h);
      } else if (h < 94) {
        placeArchetype('mall', rx, rz, faceYaw, 0.35, h);
      } else {
        placeArchetype('parking', rx, rz, faceYaw, 0.35, h);
      }
    }
  }

  // C) Materials & InstancedMesh Population for Buildings & Architectural Details
  const cylUnitGeo = new THREE.CylinderGeometry(0.18, 0.45, 1, 8);

  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.buildingGlassMap,
    roughness: 0.18,
    metalness: 0.72,
    emissive: 0xffffff,
    emissiveMap: textures.buildingGlassEmissive,
    emissiveIntensity: 0.08,
  });
  const towerMat = new THREE.MeshStandardMaterial({
    map: textures.buildingTowerMap,
    roughness: 0.42,
    metalness: 0.34,
    emissive: 0xffffff,
    emissiveMap: textures.buildingTowerEmissive,
    emissiveIntensity: 0.08,
  });
  const resMat = new THREE.MeshStandardMaterial({
    map: textures.buildingResidentialMap,
    roughness: 0.72,
    metalness: 0.08,
    emissive: 0xffffff,
    emissiveMap: textures.buildingResidentialEmissive,
    emissiveIntensity: 0.08,
  });
  const mallMat = new THREE.MeshStandardMaterial({
    map: textures.buildingMallMap,
    roughness: 0.36,
    metalness: 0.28,
    emissive: 0xffffff,
    emissiveMap: textures.buildingMallEmissive,
    emissiveIntensity: 0.14,
  });
  const shopMat = new THREE.MeshStandardMaterial({
    map: textures.buildingShopMap,
    roughness: 0.55,
    metalness: 0.14,
    emissive: 0xffffff,
    emissiveMap: textures.buildingShopEmissive,
    emissiveIntensity: 0.14,
  });
  const parkingMat = new THREE.MeshStandardMaterial({
    map: textures.parkingFacadeMap,
    roughness: 0.85,
    metalness: 0.1,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.84,
    metalness: 0.1,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.9,
    metalness: 0.04,
  });
  const balconyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.62,
    metalness: 0.2,
  });
  const doorGlowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.6,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.18,
  });
  const pitchedRoofMat = new THREE.MeshStandardMaterial({
    map: textures.roofShingleMap,
    roughness: 0.78,
    metalness: 0.05,
  });

  disposables.push(
    cylUnitGeo,
    glassMat,
    towerMat,
    resMat,
    mallMat,
    shopMat,
    parkingMat,
    concreteMat,
    sidewalkMat,
    balconyMat,
    doorGlowMat,
    awningMat,
    pitchedRoofMat
  );

  const tintCol = new THREE.Color();

  const buildInstancedBoxes = (
    specs: BuildingBoxSpec[],
    mat: THREE.Material,
    castShadow: boolean,
    colorizer?: (idx: number, col: THREE.Color) => void,
    auditRole?: string
  ) => {
    if (specs.length === 0) return null;
    const inst = new THREE.InstancedMesh(unitBoxGeo, mat, specs.length);
    if (auditRole) inst.userData.auditRole = auditRole;
    inst.castShadow = castShadow && !isSoftwareGl;
    inst.receiveShadow = true;
    for (let idx = 0; idx < specs.length; idx++) {
      const b = specs[idx];
      const centerGy = getGroundHeight(b.x, b.z);
      if (b.yOffset === undefined) {
        const minCornerGy = getMinCornerGroundHeight(b.x, b.z, b.w * 0.5, b.d * 0.5, b.rotY);
        const topY = centerGy + b.h;
        const botY = minCornerGy - (b.h >= 0.5 ? 0.35 : 0.14);
        const actualH = Math.max(b.h, topY - botY);
        dummy.position.set(b.x, (topY + botY) * 0.5, b.z);
        dummy.scale.set(b.w, actualH, b.d);
      } else {
        const gy = centerGy + b.yOffset;
        dummy.position.set(b.x, gy + b.h * 0.5, b.z);
        dummy.scale.set(b.w, b.h, b.d);
      }
      dummy.rotation.set(0, b.rotY, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      if (colorizer) {
        colorizer(idx, tintCol);
        inst.setColorAt(idx, tintCol);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    root.add(inst);
    return inst;
  };

  buildInstancedBoxes(glassSpecs, glassMat, true, (i, col) => {
    const t = 0.8 + (i % 5) * 0.05;
    col.setRGB(t * 0.94, t, t * 1.08);
  }, 'building_glass');
  buildInstancedBoxes(crownSpecs, glassMat, false, undefined, 'building_crown');
  buildInstancedBoxes(towerSpecs, towerMat, true, (i, col) => {
    const t = 0.78 + (i % 6) * 0.04;
    col.setRGB(t, t, t * 1.03);
  }, 'building_tower');
  buildInstancedBoxes(resSpecs, resMat, true, (i, col) => {
    const palette = [0xe8d5c4, 0xd4a373, 0xcbd5e1, 0xd6ccc2, 0xbec7d4];
    col.setHex(palette[i % palette.length]);
  }, 'building_res');
  buildInstancedBoxes(mallSpecs, mallMat, true, undefined, 'building_mall');
  buildInstancedBoxes(shopSpecs, shopMat, true, (i, col) => {
    const palette = [0xfef3c7, 0xe2e8f0, 0xfecaca, 0xd1fae5];
    col.setHex(palette[i % palette.length]);
  }, 'building_shop');
  buildInstancedBoxes(parkingSpecs, parkingMat, true, undefined, 'building_parking');
  buildInstancedBoxes(podiumSpecs, concreteMat, false, undefined, 'building_podium');
  buildInstancedBoxes(mullionSpecs, concreteMat, false);
  buildInstancedBoxes(roofDetailSpecs, concreteMat, false);
  buildInstancedBoxes(sidewalkSpecs, sidewalkMat, false, undefined, 'building_sidewalk');

  if (streetSidewalkPlacements.length > 0) {
    const fpInst = new THREE.InstancedMesh(unitBoxGeo, sidewalkMat, streetSidewalkPlacements.length);
    fpInst.userData.auditRole = 'street_sidewalk';
    fpInst.receiveShadow = true;
    streetSidewalkPlacements.forEach((fp, idx) => {
      dummy.position.set(fp.x, fp.y, fp.z);
      dummy.rotation.set(0, fp.rotY, 0);
      dummy.scale.set(fp.w, fp.h, fp.len);
      dummy.updateMatrix();
      fpInst.setMatrixAt(idx, dummy.matrix);
    });
    fpInst.instanceMatrix.needsUpdate = true;
    fpInst.computeBoundingSphere();
    root.add(fpInst);
  }

  buildInstancedBoxes(balconySpecs, balconyMat, false);
  buildInstancedBoxes(railBarSpecs, darkMetalMat, false);
  buildInstancedBoxes(doorSpecs, doorGlowMat, false);
  buildInstancedBoxes(awningSpecs, awningMat, false, (i, col) => {
    const awningCols = [0xb91c1c, 0x0369a1, 0x047857, 0xd97706, 0x1e293b];
    col.setHex(awningCols[i % awningCols.length]);
  });

  if (pitchedShopRoofSpecs.length > 0) {
    const shopRoofConeGeo = new THREE.ConeGeometry(0.72, 1, 4);
    shopRoofConeGeo.rotateY(Math.PI / 4);
    const sRoofInst = new THREE.InstancedMesh(shopRoofConeGeo, pitchedRoofMat, pitchedShopRoofSpecs.length);
    pitchedShopRoofSpecs.forEach((sr, i) => {
      dummy.position.set(sr.x, sr.y + 1.4, sr.z);
      dummy.rotation.set(0, sr.rotY, 0);
      dummy.scale.set(sr.w, 2.8, sr.d);
      dummy.updateMatrix();
      sRoofInst.setMatrixAt(i, dummy.matrix);
    });
    sRoofInst.instanceMatrix.needsUpdate = true;
    sRoofInst.computeBoundingSphere();
    root.add(sRoofInst);
    disposables.push(shopRoofConeGeo);
  }

  if (patioUmbrellaSpots.length > 0) {
    const umbCanopyGeo = new THREE.ConeGeometry(1.35, 0.55, 8);
    const umbPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6);
    const umbInst = new THREE.InstancedMesh(umbCanopyGeo, awningMat, patioUmbrellaSpots.length);
    const umbPoleInst = new THREE.InstancedMesh(umbPoleGeo, steelMat, patioUmbrellaSpots.length);
    const umbCols = [0xef4444, 0x0284c7, 0xf59e0b, 0x10b981];
    patioUmbrellaSpots.forEach((u, i) => {
      const gy = getGroundHeight(u.x, u.z);
      dummy.position.set(u.x, gy + 2.35, u.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      umbInst.setMatrixAt(i, dummy.matrix);
      tintCol.setHex(umbCols[i % umbCols.length]);
      umbInst.setColorAt(i, tintCol);

      dummy.position.set(u.x, gy + 1.15, u.z);
      dummy.updateMatrix();
      umbPoleInst.setMatrixAt(i, dummy.matrix);
    });
    umbInst.instanceMatrix.needsUpdate = true;
    if (umbInst.instanceColor) umbInst.instanceColor.needsUpdate = true;
    umbPoleInst.instanceMatrix.needsUpdate = true;
    umbInst.computeBoundingSphere();
    umbPoleInst.computeBoundingSphere();
    root.add(umbInst, umbPoleInst);
    detailGroups.push(umbInst, umbPoleInst);
    disposables.push(umbCanopyGeo, umbPoleGeo);
  }

  if (spireSpecs.length > 0) {
    const spireInst = new THREE.InstancedMesh(cylUnitGeo, steelMat, spireSpecs.length);
    spireSpecs.forEach((sp, i) => {
      dummy.position.set(sp.x, sp.y + sp.h * 0.5, sp.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, sp.h, 1);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);
    });
    spireInst.instanceMatrix.needsUpdate = true;
    spireInst.computeBoundingSphere();
    root.add(spireInst);
  }

  // Parked Vehicles outside Shopping Malls & Parking Buildings
  if (parkedCarSpots.length > 0) {
    const pCarBodyGeo = new THREE.BoxGeometry(1.9, 0.72, 4.3);
    const pCarCabinGeo = new THREE.BoxGeometry(1.62, 0.52, 2.15);
    const pCarPaintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.65 });
    const pCarGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 });
    const pBodyInst = new THREE.InstancedMesh(pCarBodyGeo, pCarPaintMat, parkedCarSpots.length);
    pBodyInst.userData.auditRole = 'parked_car';
    const pCabInst = new THREE.InstancedMesh(pCarCabinGeo, pCarGlassMat, parkedCarSpots.length);
    const carPalette = [0xef4444, 0x3b82f6, 0xe2e8f0, 0x1e293b, 0xf59e0b, 0x10b981, 0x94a3b8];

    parkedCarSpots.forEach((pc, idx) => {
      const gy = getGroundHeight(pc.x, pc.z);
      dummy.position.set(pc.x, gy + 0.56, pc.z);
      dummy.rotation.set(0, pc.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pBodyInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(pc.x, gy + 1.12, pc.z);
      dummy.updateMatrix();
      pCabInst.setMatrixAt(idx, dummy.matrix);

      tintCol.setHex(carPalette[idx % carPalette.length]);
      pBodyInst.setColorAt(idx, tintCol);
      colliders.push({ x: pc.x, z: pc.z, radius: 1.75 });
    });
    pBodyInst.instanceMatrix.needsUpdate = true;
    if (pBodyInst.instanceColor) pBodyInst.instanceColor.needsUpdate = true;
    pCabInst.instanceMatrix.needsUpdate = true;
    pBodyInst.computeBoundingSphere();
    pCabInst.computeBoundingSphere();
    root.add(pBodyInst, pCabInst);
    disposables.push(pCarBodyGeo, pCarCabinGeo, pCarPaintMat, pCarGlassMat);
  }

  // =========================================================================
  // 7. AUTO DAY/NIGHT STREET LIGHTS & ANIMATED INTERSECTION TRAFFIC SIGNALS
  // =========================================================================
  const lampSpecs: Array<{ px: number; pz: number; gy: number; hx: number; hz: number; rotY: number }> = [];

  const tryAddStreetLight = (px: number, pz: number) => {
    const det = getExactRoadDetail(px, pz);
    const onBridge = Math.hypot(px - BRIDGE_ZONE.x, pz - BRIDGE_ZONE.z) < 102 && det.roadId === 'grand_highway';
    if (det.clearance < (onBridge ? 0.72 : 1.15)) return;
    if (isJunctionOrDrivewayBlocked(px, pz, 1.5)) return;
    if (zRiverBlocked(px, pz)) return;
    if (px > -54 && px < -8 && pz > 82 && pz < 128) return;
    if (doesFootprintOverlapBuildings(px, pz, 0.85, 0.85, 0, 0.4)) return;
    for (const shop of SHOP_DEFINITIONS) {
      const doorX = shop.x + Math.sin(shop.yaw) * (shop.depth * 0.5 + 1.5);
      const doorZ = shop.z + Math.cos(shop.yaw) * (shop.depth * 0.5 + 1.5);
      if (Math.hypot(px - doorX, pz - doorZ) < 5.5) return;
    }
    for (const col of colliders) {
      if (Math.hypot(px - col.x, pz - col.z) < col.radius + 1.2) return;
    }
    for (const existing of lampSpecs) {
      if (Math.hypot(px - existing.px, pz - existing.pz) < 16) return;
    }
    const roadGy = getGroundHeight(det.cx, det.cz);
    let gy = getGroundHeight(px, pz);
    if (onBridge) {
      gy = roadGy;
    } else if (gy < roadGy - 1.2) {
      return;
    }
    // Always orient lamp arm cleanly toward nearest road centerline
    const rotY = Math.atan2(det.cx - px, det.cz - pz);
    const armReach = 1.9;
    const hx = px + Math.sin(rotY) * armReach;
    const hz = pz + Math.cos(rotY) * armReach;
    lampSpecs.push({ px, pz, gy, hx, hz, rotY });
  };

  function zRiverBlocked(px: number, pz: number): boolean {
    if (pz < 350) return false;
    if (Math.hypot(px - BRIDGE_ZONE.x, pz - BRIDGE_ZONE.z) < 102) return false;
    return getRiverBankDistance(px, pz) < 5;
  }

  for (const road of roadCurves) {
    if (road.id === 'desert_offroad' || road.id === 'mountain_pass' || road.id === 'apex_circuit') {
      continue;
    }
    const curveLen = road.curve.getLength();
    const spacing =
      road.id === 'metro_ns' || road.id === 'metro_ew' || road.id === 'city_ring'
        ? 44
        : road.id === 'grand_highway'
        ? 72
        : 88;

    const count = Math.max(4, Math.floor(curveLen / spacing));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const pt = road.curve.getPointAt(t);
      const tan = road.curve.getTangentAt(t).normalize();
      const sideX = -tan.z;
      const sideZ = tan.x;
      const isUrbanSidewalk =
        road.id === 'metro_ns' ||
        road.id === 'metro_ew' ||
        road.id === 'city_ring' ||
        road.id === 'suburb_parkway';
      const isBridge =
        road.id === 'grand_highway' && Math.hypot(pt.x - BRIDGE_ZONE.x, pt.z - BRIDGE_ZONE.z) < 102;
      const edgeOffset =
        road.width * 0.5 + (isBridge ? 0.90 : isUrbanSidewalk ? 2.05 : 1.95);

      const isCity = road.id === 'metro_ns' || road.id === 'metro_ew' || road.id === 'city_ring';

      if (isCity || isBridge) {
        const lx = pt.x + sideX * edgeOffset;
        const lz = pt.z + sideZ * edgeOffset;
        tryAddStreetLight(lx, lz);

        if (isCity && i % 2 === 0) {
          const rx = pt.x - sideX * edgeOffset;
          const rz = pt.z - sideZ * edgeOffset;
          tryAddStreetLight(rx, rz);
        }
      } else {
        const dir = i % 2 === 0 ? 1 : -1;
        const lx = pt.x + sideX * edgeOffset * dir;
        const lz = pt.z + sideZ * edgeOffset * dir;
        tryAddStreetLight(lx, lz);
      }
    }
  }

  const poleGeo = new THREE.CylinderGeometry(0.11, 0.18, 6.6, 8);
  const armGeo = new THREE.BoxGeometry(0.13, 0.13, 2.2);
  const lampHousingGeo = new THREE.BoxGeometry(0.46, 0.16, 0.88);
  const lampLensGeo = new THREE.BoxGeometry(0.38, 0.06, 0.72);
  const lightPoolGeo = new THREE.PlaneGeometry(24, 24);
  lightPoolGeo.rotateX(-Math.PI / 2);

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xffe8b6,
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });
  const lightPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPoolMap,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
  });

  const poleInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lampSpecs.length);
  poleInst.userData.auditRole = 'lamp_pole';
  const armInst = new THREE.InstancedMesh(armGeo, darkMetalMat, lampSpecs.length);
  const housingInst = new THREE.InstancedMesh(lampHousingGeo, darkMetalMat, lampSpecs.length);
  housingInst.userData.auditRole = 'lamp_housing';
  const lensInst = new THREE.InstancedMesh(lampLensGeo, lampGlowMat, lampSpecs.length);
  const lightPoolInst = new THREE.InstancedMesh(lightPoolGeo, lightPoolMat, lampSpecs.length);
  lightPoolInst.renderOrder = 5;
  lightPoolInst.visible = false;
  lightPoolInst.userData.skipAO = true;

  lampSpecs.forEach((lp, idx) => {
    dummy.position.set(lp.px, lp.gy + 3.3, lp.pz);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);
    colliders.push({ x: lp.px, z: lp.pz, radius: 0.45 });

    const midX = lp.px + Math.sin(lp.rotY) * 1.0;
    const midZ = lp.pz + Math.cos(lp.rotY) * 1.0;
    dummy.position.set(midX, lp.gy + 6.6, midZ);
    dummy.rotation.set(-0.08, lp.rotY, 0);
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lp.hx, lp.gy + 6.66, lp.hz);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.updateMatrix();
    housingInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lp.hx, lp.gy + 6.56, lp.hz);
    dummy.updateMatrix();
    lensInst.setMatrixAt(idx, dummy.matrix);

    const ri = getRoadInfo(lp.hx, lp.hz);
    const roadTopOffset = ri.roadId ? getRoadSurfaceElevationOffset(ri.roadId) + 0.06 : 0.34;
    const groundY = getGroundHeight(lp.hx, lp.hz);
    dummy.position.set(lp.hx, groundY + roadTopOffset, lp.hz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lightPoolInst.setMatrixAt(idx, dummy.matrix);
  });

  [poleInst, armInst, housingInst, lensInst, lightPoolInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  });
  root.add(poleInst, armInst, housingInst, lensInst, lightPoolInst);
  disposables.push(poleGeo, armGeo, lampHousingGeo, lampLensGeo, lightPoolGeo, lampGlowMat, lightPoolMat);

  // Dynamic PointLight pool (attached to scene directly so world.root culling never alters NUM_POINT_LIGHTS)
  const activePointLightsCount = isSoftwareGl ? 1 : 2;
  const streetPointLights: THREE.PointLight[] = [];
  for (let i = 0; i < activePointLightsCount; i++) {
    const pl = new THREE.PointLight(0xffdfb0, 0, 48, 1.45);
    pl.castShadow = false;
    pl.visible = true;
    scene.add(pl);
    streetPointLights.push(pl);
  }

  // Corner-Mounted Cantilever Traffic Signals at all 5 True City Intersections (never in roadways!)
  const sigNsGreenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.8 });
  const sigNsAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.15 });
  const sigNsRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.15 });
  const sigEwGreenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.15 });
  const sigEwAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.15 });
  const sigEwRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });
  const signMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.45 });
  const sigPoleGeo = new THREE.CylinderGeometry(0.16, 0.22, 6.8, 8);
  const sigMastArmGeo = new THREE.BoxGeometry(7.6, 0.28, 0.28);
  const sigBoxGeo = new THREE.BoxGeometry(0.55, 1.4, 0.48);
  const sigLensGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const signBoardGeo = new THREE.BoxGeometry(3.2, 0.9, 0.16);

  cityIntersections.forEach((inter) => {
    const iCos = Math.cos(inter.rotY);
    const iSin = Math.sin(inter.rotY);
    const baseCornerX = inter.wA * 0.5 + 2.3;
    const baseCornerZ = inter.wB * 0.5 + 2.3;

    [
      { sx: 1, sz: 1, useNs: true },
      { sx: -1, sz: -1, useNs: false },
    ].forEach((corner) => {
      let wx = 0;
      let wz = 0;
      let placed = false;
      for (const pad of [0, 0.9, 1.8, 2.7]) {
        const lx = corner.sx * (baseCornerX + pad);
        const lz = corner.sz * (baseCornerZ + pad);
        const cx = inter.x + lx * iCos + lz * iSin;
        const cz = inter.z - lx * iSin + lz * iCos;
        if (getSignedCurveRoadClearance(cx, cz) >= 1.35) {
          wx = cx;
          wz = cz;
          placed = true;
          break;
        }
      }
      if (!placed) return;
      const gy = getGroundHeight(wx, wz);

      const cornerGroup = new THREE.Group();
      cornerGroup.userData.auditRole = 'traffic_signal_corner';
      cornerGroup.position.set(wx, gy, wz);
      cornerGroup.rotation.y = Math.atan2(inter.x - wx, inter.z - wz) + Math.PI * 0.5;

      const pole = new THREE.Mesh(sigPoleGeo, darkMetalMat);
      pole.position.set(0, 3.4, 0);
      cornerGroup.add(pole);

      const mastArm = new THREE.Mesh(sigMastArmGeo, darkMetalMat);
      mastArm.position.set(-3.8, 6.4, 0);
      cornerGroup.add(mastArm);

      const rM = corner.useNs ? sigNsRedMat : sigEwRedMat;
      const aM = corner.useNs ? sigNsAmberMat : sigEwAmberMat;
      const gM = corner.useNs ? sigNsGreenMat : sigEwGreenMat;

      [-3.4, -6.2].forEach((bx) => {
        const box = new THREE.Mesh(sigBoxGeo, darkMetalMat);
        box.position.set(bx, 5.85, 0);
        cornerGroup.add(box);
        const rLens = new THREE.Mesh(sigLensGeo, rM);
        rLens.position.set(bx, 6.25, 0.24);
        const aLens = new THREE.Mesh(sigLensGeo, aM);
        aLens.position.set(bx, 5.85, 0.24);
        const gLens = new THREE.Mesh(sigLensGeo, gM);
        gLens.position.set(bx, 5.45, 0.24);
        cornerGroup.add(rLens, aLens, gLens);
      });

      const sign = new THREE.Mesh(signBoardGeo, signMat);
      sign.position.set(-4.8, 6.7, -0.18);
      cornerGroup.add(sign);

      root.add(cornerGroup);
      colliders.push({ x: wx, z: wz, radius: 0.55 });
    });
  });
  disposables.push(
    sigNsGreenMat,
    sigNsAmberMat,
    sigNsRedMat,
    sigEwGreenMat,
    sigEwAmberMat,
    sigEwRedMat,
    signMat,
    sigPoleGeo,
    sigMastArmGeo,
    sigBoxGeo,
    sigLensGeo,
    signBoardGeo
  );

  // =========================================================================
  // 8. MULTI-BIOME NATURE (PINES, OAKS, PALMS, SHRUBS, GRASS TUFTS, REEDS)
  // =========================================================================
  const coniferCoords: Array<{ x: number; z: number; scale: number }> = [];
  const broadleafCoords: Array<{ x: number; z: number; scale: number }> = [];
  const palmCoords: Array<{ x: number; z: number; scale: number; rotY: number }> = [];
  const bushCoords: Array<{ x: number; z: number; scale: number }> = [];
  const grassCoords: Array<{ x: number; z: number; scale: number; rotY: number }> = [];
  const reedCoords: Array<{ x: number; z: number; scale: number }> = [];

  for (let i = 0; i < 1250; i++) {
    const tx = (rand() - 0.5) * 2650;
    const tz = (rand() - 0.5) * 2650;
    if (Math.hypot(tx, tz) < 355) continue;
    if (tx < -660) continue;
    if (Math.hypot(tx - 1040, tz + 60) < 330) continue;
    if (!isSpotSafeForBuilding(tx, tz, 6.5)) continue;
    const ty = getGroundHeight(tx, tz);
    if (ty > 46 || ty < WATER_LEVEL_Y + 0.8) continue;

    const scale = 0.85 + rand() * 0.65;
    if (tz < -200 || rand() > 0.44) {
      coniferCoords.push({ x: tx, z: tz, scale });
    } else {
      broadleafCoords.push({ x: tx, z: tz, scale });
    }
    colliders.push({ x: tx, z: tz, radius: 1.35 * scale });
  }

  // Urban & Boulevard Palms along Solis Metro Avenues & Coastal Suburbs
  for (const road of roadCurves) {
    if (road.id !== 'metro_ns' && road.id !== 'metro_ew' && road.id !== 'suburb_parkway') continue;
    const steps = 16;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const pt = road.curve.getPointAt(t);
      const tan = road.curve.getTangentAt(t).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const px = pt.x + -tan.z * side * (road.width * 0.5 + 5.1);
      const pz = pt.z + tan.x * side * (road.width * 0.5 + 5.1);
      if (getSignedCurveRoadClearance(px, pz) < 4.5) continue;
      if (isJunctionOrDrivewayBlocked(px, pz, 4.0)) continue;
      if (doesFootprintOverlapBuildings(px, pz, 2.2, 2.2, 0, 0.8)) continue;
      if (isNearReservedSite(px, pz, 3.0)) continue;
      if (colliders.some((c) => Math.hypot(px - c.x, pz - c.z) < c.radius + 2.6)) continue;
      palmCoords.push({ x: px, z: pz, scale: 0.88 + rand() * 0.25, rotY: rand() * Math.PI * 2 });
      colliders.push({ x: px, z: pz, radius: 0.75 });
    }
  }

  for (let i = 0; i < 650; i++) {
    const bx = (rand() - 0.5) * 2400;
    const bz = (rand() - 0.5) * 2400;
    if (Math.hypot(bx, bz) < 350 || bx < -700) continue;
    if (bz > 340 && getRiverBankDistance(bx, bz) < 4) continue;
    if (getSignedCurveRoadClearance(bx, bz) < 9.5) continue;
    if (isNearReservedSite(bx, bz, 3.5)) continue;
    if (doesFootprintOverlapBuildings(bx, bz, 2.4, 2.4, 0, 1.0)) continue;
    const by = getGroundHeight(bx, bz);
    if (by > 36 || by < WATER_LEVEL_Y + 0.6) continue;
    bushCoords.push({ x: bx, z: bz, scale: 0.7 + rand() * 0.95 });
  }

  // Countryside & Meadow Grass Tufts (LOD-managed via grassGroups)
  for (let i = 0; i < 1800; i++) {
    const gx = (rand() - 0.5) * 2300;
    const gz = (rand() - 0.5) * 2300;
    if (Math.hypot(gx, gz) < 365 || gx < -670) continue;
    if (gz > 340 && getRiverBankDistance(gx, gz) < 3.5) continue;
    if (getSignedCurveRoadClearance(gx, gz) < 7.5) continue;
    if (isNearReservedSite(gx, gz, 2.0)) continue;
    if (doesFootprintOverlapBuildings(gx, gz, 1.5, 1.5, 0, 0.5)) continue;
    const gy = getGroundHeight(gx, gz);
    if (gy > 32 || gy < WATER_LEVEL_Y + 0.5) continue;
    grassCoords.push({ x: gx, z: gz, scale: 0.75 + rand() * 0.8, rotY: rand() * Math.PI });
  }

  // Lakeside & Riverbank Reeds / Cattails
  for (let i = 0; i < 240; i++) {
    const rx = -700 + rand() * 1300;
    const rz = 400 + rand() * 940;
    const bd = getRiverBankDistance(rx, rz);
    if (bd < 0.2 || bd > 7.5) continue;
    if (getSignedCurveRoadClearance(rx, rz) < 12) continue;
    reedCoords.push({ x: rx, z: rz, scale: 0.85 + rand() * 0.65 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.54, 4.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ map: textures.woodBarkMap, roughness: 0.92 });
  const cone1Geo = new THREE.ConeGeometry(3.1, 6.4, 8);
  const cone2Geo = new THREE.ConeGeometry(2.2, 5.2, 8);
  const broadGeo = new THREE.IcosahedronGeometry(2.6, 1);
  const bushGeo = new THREE.IcosahedronGeometry(1.15, 0);
  const palmTrunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 7.6, 7);
  const palmCrownGeo = new THREE.ConeGeometry(2.85, 1.8, 7);
  const grassBladeGeo = new THREE.PlaneGeometry(1.1, 0.95);
  const reedGeo = new THREE.CylinderGeometry(0.06, 0.1, 1.85, 5);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.88 });
  const leafCol = new THREE.Color();

  const totalTrees = coniferCoords.length + broadleafCoords.length;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
  trunkInst.userData.auditRole = 'tree_trunk';
  const cone1Inst = new THREE.InstancedMesh(cone1Geo, leafMat, coniferCoords.length);
  const cone2Inst = new THREE.InstancedMesh(cone2Geo, leafMat, coniferCoords.length);
  const broadInst = new THREE.InstancedMesh(broadGeo, leafMat, broadleafCoords.length);
  const bushInst = new THREE.InstancedMesh(bushGeo, leafMat, bushCoords.length);
  bushInst.userData.auditRole = 'bush';
  cone1Inst.castShadow = !isSoftwareGl;
  broadInst.castShadow = !isSoftwareGl;

  coniferCoords.forEach((t, idx) => {
    const gy = getGroundHeight(t.x, t.z);
    dummy.position.set(t.x, gy + 2.0 * t.scale, t.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, gy + 5.6 * t.scale, t.z);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    cone1Inst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, gy + 8.8 * t.scale, t.z);
    dummy.updateMatrix();
    cone2Inst.setMatrixAt(idx, dummy.matrix);

    leafCol.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.45, 0.24 + rand() * 0.1);
    cone1Inst.setColorAt(idx, leafCol);
    cone2Inst.setColorAt(idx, leafCol);
  });

  broadleafCoords.forEach((t, idx) => {
    const gy = getGroundHeight(t.x, t.z);
    dummy.position.set(t.x, gy + 2.0 * t.scale, t.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(coniferCoords.length + idx, dummy.matrix);

    dummy.position.set(t.x, gy + 5.8 * t.scale, t.z);
    dummy.scale.set(t.scale * 1.15, t.scale * 0.95, t.scale * 1.15);
    dummy.updateMatrix();
    broadInst.setMatrixAt(idx, dummy.matrix);

    leafCol.setHSL(0.24 + (rand() - 0.5) * 0.07, 0.52, 0.28 + rand() * 0.14);
    broadInst.setColorAt(idx, leafCol);
  });

  bushCoords.forEach((b, idx) => {
    const gy = getGroundHeight(b.x, b.z);
    dummy.position.set(b.x, gy + 0.55 * b.scale, b.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(b.scale * 1.25, b.scale * 0.78, b.scale);
    dummy.updateMatrix();
    bushInst.setMatrixAt(idx, dummy.matrix);
    leafCol.setHSL(0.25 + (rand() - 0.5) * 0.05, 0.48, 0.26 + rand() * 0.12);
    bushInst.setColorAt(idx, leafCol);
  });

  [trunkInst, cone1Inst, cone2Inst, broadInst, bushInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  });
  root.add(trunkInst, cone1Inst, cone2Inst, broadInst, bushInst);
  detailGroups.push(bushInst);

  if (palmCoords.length > 0) {
    const pTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, palmCoords.length);
    pTrunkInst.userData.auditRole = 'palm_trunk';
    const pCrownInst = new THREE.InstancedMesh(palmCrownGeo, leafMat, palmCoords.length);
    pCrownInst.userData.auditRole = 'palm_crown';
    palmCoords.forEach((p, idx) => {
      const gy = getGroundHeight(p.x, p.z);
      dummy.position.set(p.x, gy + 3.8 * p.scale, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, gy + 7.6 * p.scale, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(p.scale, p.scale, p.scale);
      dummy.updateMatrix();
      pCrownInst.setMatrixAt(idx, dummy.matrix);
      leafCol.setHSL(0.27, 0.55, 0.32);
      pCrownInst.setColorAt(idx, leafCol);
    });
    [pTrunkInst, pCrownInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
    });
    root.add(pTrunkInst, pCrownInst);
  }

  if (grassCoords.length > 0) {
    const gInst = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCoords.length * 2);
    grassCoords.forEach((g, i) => {
      const gy = getGroundHeight(g.x, g.z);
      leafCol.setHSL(0.25 + (rand() - 0.5) * 0.04, 0.45, 0.28 + rand() * 0.12);
      for (let cross = 0; cross < 2; cross++) {
        const idx = i * 2 + cross;
        dummy.position.set(g.x, gy + 0.42 * g.scale, g.z);
        dummy.rotation.set(0, g.rotY + cross * (Math.PI * 0.5), 0);
        dummy.scale.setScalar(g.scale);
        dummy.updateMatrix();
        gInst.setMatrixAt(idx, dummy.matrix);
        gInst.setColorAt(idx, leafCol);
      }
    });
    gInst.instanceMatrix.needsUpdate = true;
    if (gInst.instanceColor) gInst.instanceColor.needsUpdate = true;
    gInst.computeBoundingSphere();
    root.add(gInst);
    grassGroups.push(gInst);
  }

  if (reedCoords.length > 0) {
    const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, reedCoords.length);
    reedCoords.forEach((r, idx) => {
      const gy = getGroundHeight(r.x, r.z);
      dummy.position.set(r.x, gy + 0.85 * r.scale, r.z);
      dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI, (rand() - 0.5) * 0.2);
      dummy.scale.setScalar(r.scale);
      dummy.updateMatrix();
      reedInst.setMatrixAt(idx, dummy.matrix);
    });
    reedInst.instanceMatrix.needsUpdate = true;
    reedInst.computeBoundingSphere();
    root.add(reedInst);
    detailGroups.push(reedInst);
  }

  disposables.push(
    trunkGeo,
    trunkMat,
    cone1Geo,
    cone2Geo,
    broadGeo,
    bushGeo,
    palmTrunkGeo,
    palmCrownGeo,
    grassBladeGeo,
    reedGeo,
    leafMat,
    grassMat,
    reedMat
  );

  // =========================================================================
  // 9. DESERT MESAS/ROCKS, ALPINE PEAKS & COUNTRYSIDE VILLAGES + LUXURY VILLAS
  // =========================================================================
  const rockCoords: Array<{ x: number; z: number; s: number; mesa: boolean }> = [];
  for (let i = 0; i < 240; i++) {
    const rx = -720 - rand() * 720;
    const rz = (rand() - 0.5) * 2200;
    if (getSignedCurveRoadClearance(rx, rz) < 18) continue;
    if (isNearReservedSite(rx, rz, 12)) continue;
    if (doesFootprintOverlapBuildings(rx, rz, 6, 6, 0, 2)) continue;
    const mesa = rand() > 0.82 && getSignedCurveRoadClearance(rx, rz) > 36;
    const s = mesa ? 10 + rand() * 14 : 1.6 + rand() * 4.5;
    rockCoords.push({ x: rx, z: rz, s, mesa });
    colliders.push({ x: rx, z: rz, radius: mesa ? s * 0.85 : s * 0.72 });
  }
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const mesaGeo = new THREE.CylinderGeometry(0.65, 1.15, 1.4, 7);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xa15c38, roughness: 0.94 });
  const boulders = rockCoords.filter((r) => !r.mesa);
  const mesas = rockCoords.filter((r) => r.mesa);

  if (boulders.length > 0) {
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, boulders.length);
    boulders.forEach((r, idx) => {
      const gy = getMinCornerGroundHeight(r.x, r.z, r.s * 0.8, r.s * 0.8, 0);
      dummy.position.set(r.x, gy + r.s * 0.35, r.z);
      dummy.rotation.set(rand() * 2, rand() * 2, rand() * 2);
      dummy.scale.set(r.s * 1.25, r.s * 0.85, r.s);
      dummy.updateMatrix();
      rockInst.setMatrixAt(idx, dummy.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    root.add(rockInst);
  }

  if (mesas.length > 0) {
    const mesaInst = new THREE.InstancedMesh(mesaGeo, rockMat, mesas.length);
    mesas.forEach((m, idx) => {
      const gy = getMinCornerGroundHeight(m.x, m.z, m.s * 0.9, m.s * 0.9, 0);
      dummy.position.set(m.x, gy + m.s * 0.62, m.z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(m.s, m.s * 1.15, m.s * 0.9);
      dummy.updateMatrix();
      mesaInst.setMatrixAt(idx, dummy.matrix);
    });
    mesaInst.instanceMatrix.needsUpdate = true;
    mesaInst.computeBoundingSphere();
    root.add(mesaInst);
  }

  // Shoreline Boulders along River & Mirror Lake
  const bankRocks: Array<{ x: number; z: number; s: number }> = [];
  for (let i = 0; i < 120; i++) {
    const rx = -700 + rand() * 1280;
    const rz = 410 + rand() * 930;
    const bd = getRiverBankDistance(rx, rz);
    if (bd < -0.5 || bd > 9.5) continue;
    if (Math.hypot(rx - BRIDGE_ZONE.x, rz - BRIDGE_ZONE.z) < 75) continue;
    if (getSignedCurveRoadClearance(rx, rz) < 16) continue;
    bankRocks.push({ x: rx, z: rz, s: 1.1 + rand() * 1.8 });
  }
  if (bankRocks.length > 0) {
    const bankRockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
    const brInst = new THREE.InstancedMesh(rockGeo, bankRockMat, bankRocks.length);
    bankRocks.forEach((r, idx) => {
      const gy = getGroundHeight(r.x, r.z);
      dummy.position.set(r.x, gy + r.s * 0.35, r.z);
      dummy.rotation.set(rand() * 2, rand() * 2, rand() * 2);
      dummy.scale.set(r.s * 1.3, r.s * 0.72, r.s);
      dummy.updateMatrix();
      brInst.setMatrixAt(idx, dummy.matrix);
    });
    brInst.instanceMatrix.needsUpdate = true;
    brInst.computeBoundingSphere();
    root.add(brInst);
    disposables.push(bankRockMat);
  }
  disposables.push(rockGeo, mesaGeo, rockMat);

  // Countryside Houses & Multi-Wing Luxury Villas (With Pitched Roofs, Doors, Porches, Garages, Pools)
  const houseGeo = new THREE.BoxGeometry(11.5, 5.6, 8.8);
  const roofGeo = new THREE.ConeGeometry(8.8, 4.0, 4);
  roofGeo.rotateY(Math.PI / 4);
  const chimneyGeo = new THREE.BoxGeometry(1.1, 2.6, 1.1);
  const porchRoofGeo = new THREE.BoxGeometry(4.4, 0.28, 2.2);
  const frontDoorGeo = new THREE.BoxGeometry(1.6, 2.5, 0.24);
  const houseMat = new THREE.MeshStandardMaterial({
    map: textures.houseWallMap,
    emissive: 0xffffff,
    emissiveMap: textures.houseWallEmissive,
    emissiveIntensity: 0.1,
    roughness: 0.76,
  });
  const villaWallMat = new THREE.MeshStandardMaterial({
    map: textures.houseWallMap,
    color: 0xf8fafc,
    emissive: 0xffffff,
    emissiveMap: textures.houseWallEmissive,
    emissiveIntensity: 0.08,
    roughness: 0.42,
  });
  const villaGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.12,
    roughness: 0.15,
    metalness: 0.5,
  });
  const villaDeckGeo = new THREE.BoxGeometry(16, 4.2, 11);
  const villaUpperGeo = new THREE.BoxGeometry(12, 3.6, 8);
  const villaEaveGeo = new THREE.BoxGeometry(14.4, 0.4, 10.0);
  const villaWinGeo = new THREE.BoxGeometry(10, 2.8, 8.2);
  const garageDoorGeo = new THREE.BoxGeometry(4.8, 2.6, 0.25);
  const poolGeo = new THREE.BoxGeometry(8, 0.24, 4.6);

  residentialCatalog.forEach((hs) => {
    const footprintW = hs.villa ? 16 : 11.5;
    const footprintD = hs.villa ? 11 : 8.8;
    if (getBoxFootprintMinRoadClearance(hs.x, hs.z, footprintW * 0.5, footprintD * 0.5, hs.rotY, true) < 3.0) {
      return;
    }
    if (doesFootprintOverlapBuildings(hs.x, hs.z, footprintW * 0.5, footprintD * 0.5, hs.rotY, 2.0)) {
      return;
    }
    const gy = getGroundHeight(hs.x, hs.z);
    if (gy < WATER_LEVEL_Y + 1.0) return;

    placedBuildingBoxes.push({
      x: hs.x,
      z: hs.z,
      hw: footprintW * 0.5,
      hd: footprintD * 0.5,
      rotY: hs.rotY,
    });

    const minCornerGy = getMinCornerGroundHeight(
      hs.x,
      hs.z,
      footprintW * 0.5 + (hs.villa ? 4 : 0),
      footprintD * 0.5,
      hs.rotY
    );
    const slopeDrop = Math.max(0.35, gy - minCornerGy + 0.45);

    const hg = new THREE.Group();
    hg.userData.auditRole = 'residential_group';
    hg.position.set(hs.x, gy, hs.z);
    hg.rotation.y = hs.rotY;

    // Foundation plinth anchors all four corners cleanly on hilly terrain
    const plinthGeo = new THREE.BoxGeometry(footprintW + 0.5, slopeDrop, footprintD + 0.5);
    disposables.push(plinthGeo);
    const plinth = new THREE.Mesh(plinthGeo, concreteMat);
    plinth.position.set(0, -slopeDrop * 0.5 + 0.1, 0);
    hg.add(plinth);

    if (hs.villa) {
      const base = new THREE.Mesh(villaDeckGeo, villaWallMat);
      base.position.set(0, 2.1, 0);
      const upper = new THREE.Mesh(villaUpperGeo, villaWallMat);
      upper.position.set(-1.2, 5.8, 0);
      const eave = new THREE.Mesh(villaEaveGeo, pitchedRoofMat);
      eave.position.set(-1.2, 7.75, 0);
      const win = new THREE.Mesh(villaWinGeo, villaGlassMat);
      win.position.set(-1.2, 5.7, 0);
      const door = new THREE.Mesh(frontDoorGeo, doorGlowMat);
      door.position.set(-3.8, 1.3, 5.55);
      const porch = new THREE.Mesh(porchRoofGeo, concreteMat);
      porch.position.set(-3.8, 2.8, 6.2);
      const garage = new THREE.Mesh(garageDoorGeo, steelMat);
      garage.position.set(4.4, 1.4, 5.55);
      const cosR = Math.cos(hs.rotY);
      const sinR = Math.sin(hs.rotY);
      const poolWx = hs.x + 11.5 * cosR;
      const poolWz = hs.z - 11.5 * sinR;
      const poolMinGy = getMinCornerGroundHeight(poolWx, poolWz, 4.0, 2.3, hs.rotY);
      const poolDrop = Math.max(0.25, gy - poolMinGy + 0.35);
      const poolDeckGeo = new THREE.BoxGeometry(8.6, poolDrop, 5.2);
      disposables.push(poolDeckGeo);
      const poolDeck = new THREE.Mesh(poolDeckGeo, concreteMat);
      poolDeck.position.set(11.5, -poolDrop * 0.5 + 0.14, 0);
      const pool = new THREE.Mesh(poolGeo, waterMat);
      pool.position.set(11.5, 0.24, 0);
      hg.add(base, upper, eave, win, door, porch, garage, poolDeck, pool);
      colliders.push({ x: hs.x, z: hs.z, radius: 9.2 });
    } else {
      const hMesh = new THREE.Mesh(houseGeo, houseMat);
      hMesh.position.set(0, 2.8, 0);
      const rMesh = new THREE.Mesh(roofGeo, pitchedRoofMat);
      rMesh.position.set(0, 7.6, 0);
      const chimney = new THREE.Mesh(chimneyGeo, pitchedRoofMat);
      chimney.position.set(3.2, 8.2, -1.6);
      const door = new THREE.Mesh(frontDoorGeo, doorGlowMat);
      door.position.set(0, 1.25, 4.45);
      const porch = new THREE.Mesh(porchRoofGeo, pitchedRoofMat);
      porch.position.set(0, 2.85, 5.1);
      hg.add(hMesh, rMesh, chimney, door, porch);
      colliders.push({ x: hs.x, z: hs.z, radius: 6.8 });
    }
    root.add(hg);
  });

  disposables.push(
    houseGeo,
    roofGeo,
    chimneyGeo,
    porchRoofGeo,
    frontDoorGeo,
    houseMat,
    villaWallMat,
    villaGlassMat,
    villaDeckGeo,
    villaUpperGeo,
    villaEaveGeo,
    villaWinGeo,
    garageDoorGeo,
    poolGeo
  );

  // =========================================================================
  // 10. PETROL STATIONS, GARAGE CANOPY & LANDMARK BEACONS
  // =========================================================================
  const beaconGeo = new THREE.CylinderGeometry(3.8, 3.8, 0.4, 24, 1, true);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
  });
  const stationCanopyGeo = new THREE.BoxGeometry(21, 1.2, 14);
  const stationFasciaGeo = new THREE.BoxGeometry(21.2, 1.0, 0.2);
  const stationCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const petrolFasciaMat = new THREE.MeshStandardMaterial({
    map: textures.petrolCanopyMap,
    emissive: 0xffffff,
    emissiveMap: textures.petrolCanopyMap,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const pumpGeo = new THREE.BoxGeometry(1.05, 2.3, 0.8);
  const pumpIslandGeo = new THREE.BoxGeometry(2.8, 0.28, 2.4);
  const pumpScreenGeo = new THREE.BoxGeometry(0.75, 0.55, 0.84);
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });
  const pumpScreenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.2,
  });
  const pillarGeo = new THREE.CylinderGeometry(0.42, 0.42, 5.6, 10);
  const stationShopGeo = new THREE.BoxGeometry(15, 4.8, 7);

  const stationApronGeo = new THREE.BoxGeometry(28, 0.34, 24);
  const stationTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });
  const addPavedApron = (x: number, z: number, width = 28, depth = 24) => {
    const gy = getGroundHeight(x, z);
    const minGy = getMinCornerGroundHeight(x, z, width * 0.5, depth * 0.5, 0);
    const topY = gy + 0.16;
    const botY = minGy - 0.35;
    const h = Math.max(0.34, topY - botY);
    const pad = new THREE.Mesh(unitBoxGeo, asphaltMat);
    pad.position.set(x, (topY + botY) * 0.5, z);
    pad.scale.set(width, h, depth);
    pad.receiveShadow = true;
    root.add(pad);
  };

  const addDrivewaySpur = (x1: number, z1: number, roadX: number, roadZ: number, roadHalfW: number, width = 12) => {
    const dx = roadX - x1;
    const dz = roadZ - z1;
    const totalDist = Math.hypot(dx, dz);
    const trimmedDist = totalDist - roadHalfW + 0.4;
    if (trimmedDist < 2) return;
    const ux = dx / totalDist;
    const uz = dz / totalDist;
    const endX = x1 + ux * trimmedDist;
    const endZ = z1 + uz * trimmedDist;
    const mx = (x1 + endX) * 0.5;
    const mz = (z1 + endZ) * 0.5;
    const rotY = Math.atan2(dx, dz);
    const gy = getGroundHeight(mx, mz);
    const minGy = getMinCornerGroundHeight(mx, mz, width * 0.5, trimmedDist * 0.5, rotY);
    const topY = gy + 0.16;
    const botY = minGy - 0.32;
    const h = Math.max(0.32, topY - botY);
    const spur = new THREE.Mesh(unitBoxGeo, asphaltMat);
    spur.position.set(mx, (topY + botY) * 0.5, mz);
    spur.rotation.y = rotY;
    spur.scale.set(width, h, trimmedDist);
    spur.receiveShadow = true;
    root.add(spur);
  };

  const buildPetrolStation = (x: number, z: number, withShop: boolean) => {
    const gy = getGroundHeight(x, z);
    addPavedApron(x, z, 30, withShop ? 34 : 26);
    const canopy = new THREE.Mesh(stationCanopyGeo, stationCanopyMat);
    canopy.position.set(x, gy + 5.7, z);
    root.add(canopy);
    [-7.05, 7.05].forEach((fz) => {
      const fascia = new THREE.Mesh(stationFasciaGeo, petrolFasciaMat);
      fascia.position.set(x, gy + 5.7, z + fz);
      root.add(fascia);
    });
    [
      [-7.8, -5.0],
      [7.8, -5.0],
      [-7.8, 5.0],
      [7.8, 5.0],
    ].forEach(([ox, oz]) => {
      const p = new THREE.Mesh(pillarGeo, steelMat);
      p.position.set(x + ox, gy + 2.8, z + oz);
      root.add(p);
      colliders.push({ x: x + ox, z: z + oz, radius: 0.55 });
    });
    [-4.2, 4.2].forEach((px) => {
      const island = new THREE.Mesh(pumpIslandGeo, curbMat);
      island.position.set(x + px, gy + 0.24, z);
      const pump = new THREE.Mesh(pumpGeo, pumpMat);
      pump.position.set(x + px, gy + 1.35, z);
      const screen = new THREE.Mesh(pumpScreenGeo, pumpScreenMat);
      screen.position.set(x + px, gy + 1.85, z);
      root.add(island, pump, screen);
      colliders.push({ x: x + px, z, radius: 0.95 });
    });
    if (withShop) {
      const shopZ = z - 12.0;
      if (getSignedCurveRoadClearance(x, shopZ) > 5) {
        const sgy = getGroundHeight(x, shopZ);
        const sMinGy = getMinCornerGroundHeight(x, shopZ, 7.5, 3.5, 0);
        const drop = Math.max(0, sgy - sMinGy + 0.2);
        const shop = new THREE.Mesh(stationShopGeo, shopMat);
        shop.position.set(x, sgy + 2.4 - drop * 0.5, shopZ);
        shop.scale.y = (4.8 + drop) / 4.8;
        const sDoor = new THREE.Mesh(frontDoorGeo, doorGlowMat);
        sDoor.position.set(x, sgy + 1.3, shopZ + 3.6);
        root.add(shop, sDoor);
        registerBuildingCollider(x, shopZ, 15, 7, 0);
      }
    }
  };

  for (const lm of WORLD_LANDMARKS) {
    const gy = getGroundHeight(lm.x, lm.z);
    if (lm.type === 'gas_station') {
      if (lm.id === 'desert_gas') {
        buildPetrolStation(lm.x, lm.z - 26, true);
        addDrivewaySpur(lm.x, lm.z - 14, lm.x, lm.z, 7, 12);
      } else {
        buildPetrolStation(lm.x, lm.z, true);
        if (lm.id === 'metro_gas') {
          addDrivewaySpur(lm.x, lm.z, 240, lm.z, 9, 12);
        }
      }
    } else if (lm.type === 'garage') {
      addPavedApron(lm.x, lm.z, 30, 26);
      if (lm.id === 'hub_garage') {
        addDrivewaySpur(lm.x, lm.z, 0, lm.z, 9, 13);
      }
      const canopy = new THREE.Mesh(stationCanopyGeo, stationCanopyMat);
      canopy.position.set(lm.x, gy + 5.6, lm.z);
      root.add(canopy);
      const bayTrim = new THREE.Mesh(unitBoxGeo, stationTrimMat);
      bayTrim.position.set(lm.x, gy + 0.22, lm.z);
      bayTrim.scale.set(16, 0.04, 10);
      root.add(bayTrim);
      [
        [-7.5, -4.8],
        [7.5, -4.8],
        [-7.5, 4.8],
        [7.5, 4.8],
      ].forEach(([ox, oz]) => {
        const p = new THREE.Mesh(pillarGeo, steelMat);
        p.position.set(lm.x + ox, gy + 2.8, lm.z + oz);
        root.add(p);
        colliders.push({ x: lm.x + ox, z: lm.z + oz, radius: 0.55 });
      });
    } else {
      const ring = new THREE.Mesh(beaconGeo, beaconMat);
      ring.position.set(lm.x, gy + 1.2, lm.z);
      root.add(ring);
    }
  }

  extraStationSpots.forEach((st) => {
    if (getSignedCurveRoadClearance(st.x, st.z) > 10) {
      buildPetrolStation(st.x, st.z, true);
    }
  });

  disposables.push(
    beaconGeo,
    beaconMat,
    stationCanopyGeo,
    stationFasciaGeo,
    stationCanopyMat,
    petrolFasciaMat,
    pumpGeo,
    pumpIslandGeo,
    pumpScreenGeo,
    pumpMat,
    pumpScreenMat,
    pillarGeo,
    stationShopGeo,
    stationApronGeo,
    stationTrimMat
  );

  // =========================================================================
  // 11. DAY/NIGHT LIGHTING & TRAFFIC SIGNAL CYCLING
  // =========================================================================
  let currentNightState = false;
  const applyNightVisuals = (isDark: boolean) => {
    currentNightState = isDark;
    glassMat.emissiveIntensity = isDark ? 0.98 : 0.05;
    towerMat.emissiveIntensity = isDark ? 0.92 : 0.05;
    resMat.emissiveIntensity = isDark ? 0.96 : 0.05;
    mallMat.emissiveIntensity = isDark ? 1.12 : 0.12;
    shopMat.emissiveIntensity = isDark ? 1.08 : 0.1;
    houseMat.emissiveIntensity = isDark ? 0.92 : 0.06;
    villaWallMat.emissiveIntensity = isDark ? 0.88 : 0.06;
    villaGlassMat.emissiveIntensity = isDark ? 1.0 : 0.08;
    doorGlowMat.emissiveIntensity = isDark ? 1.1 : 0.2;
    stationCanopyMat.emissiveIntensity = isDark ? 1.05 : 0.32;
    petrolFasciaMat.emissiveIntensity = isDark ? 1.15 : 0.45;
    gantrySignMat.emissiveIntensity = isDark ? 0.72 : 0.2;

    lampGlowMat.emissive.setHex(isDark ? 0xffe8b6 : 0x1e293b);
    lampGlowMat.emissiveIntensity = isDark ? 2.4 : 0.04;
    lightPoolInst.visible = isDark;
  };

  const closestIndices = new Int32Array(activePointLightsCount);
  const closestDistSqs = new Float32Array(activePointLightsCount);
  const SIGNAL_CYCLE_SEC = 18;
  let signalTimer = 1.5;
  let signalPhase: SignalPhase = 'ns_green';
  const signalSnapshot: TrafficSignalSnapshot = {
    phase: signalPhase,
    timer: signalTimer,
    cycleDuration: SIGNAL_CYCLE_SEC,
    intersections: signalIntersections,
  };

  let isRoadWet = false;
  let reflectionsScale = 1.0;
  const applyRoadSurfaceState = () => {
    const paved = [asphaltMat, highwayMat, mountainMat, circuitMat, interMat];
    paved.forEach((m, idx) => {
      m.roughnessMap = isRoadWet ? textures.wetRoadRoughnessMap : textures.asphaltRoughnessMap;
      m.roughness = isRoadWet ? 0.56 : idx === 3 ? 0.78 : idx === 1 ? 0.82 : 0.86;
      m.metalness = isRoadWet ? 0.24 : idx === 3 ? 0.1 : 0.07;
      const nScale = isRoadWet ? 0.18 : 0.44;
      m.normalScale.set(nScale, nScale);
      m.envMapIntensity = (isRoadWet ? 1.95 : 0.95) * reflectionsScale;
    });
    waterMat.envMapIntensity = 1.45 * reflectionsScale;
  };

  return {
    root,
    colliders,
    roadMaterials,
    setWetness: (wet: boolean) => {
      isRoadWet = wet;
      applyRoadSurfaceState();
    },
    setReflectionsScale: (scale: number) => {
      reflectionsScale = scale;
      applyRoadSurfaceState();
    },
    setNightMode: (isNight: boolean) => {
      applyNightVisuals(isNight);
    },
    updateLighting: (playerX: number, playerZ: number, isDark: boolean, dt = 0.016) => {
      if (isDark !== currentNightState) {
        applyNightVisuals(isDark);
      }

      // Subtle animated water ripples & real-dt 3-color traffic signal cycle
      textures.waterRippleMap.offset.x = (textures.waterRippleMap.offset.x + 0.0005) % 1;
      textures.waterRippleMap.offset.y = (textures.waterRippleMap.offset.y + 0.0003) % 1;
      const stepDt = Math.min(Math.max(dt, 0.001), 0.1);
      signalTimer = (signalTimer + stepDt) % SIGNAL_CYCLE_SEC;
      if (signalTimer < 7) {
        signalPhase = 'ns_green';
        sigNsGreenMat.emissiveIntensity = 1.9;
        sigNsAmberMat.emissiveIntensity = 0.08;
        sigNsRedMat.emissiveIntensity = 0.08;
        sigEwGreenMat.emissiveIntensity = 0.08;
        sigEwAmberMat.emissiveIntensity = 0.08;
        sigEwRedMat.emissiveIntensity = 1.9;
      } else if (signalTimer < 9) {
        signalPhase = 'ns_amber';
        sigNsGreenMat.emissiveIntensity = 0.08;
        sigNsAmberMat.emissiveIntensity = 1.95;
        sigNsRedMat.emissiveIntensity = 0.08;
        sigEwGreenMat.emissiveIntensity = 0.08;
        sigEwAmberMat.emissiveIntensity = 0.08;
        sigEwRedMat.emissiveIntensity = 1.9;
      } else if (signalTimer < 16) {
        signalPhase = 'ew_green';
        sigNsGreenMat.emissiveIntensity = 0.08;
        sigNsAmberMat.emissiveIntensity = 0.08;
        sigNsRedMat.emissiveIntensity = 1.9;
        sigEwGreenMat.emissiveIntensity = 1.9;
        sigEwAmberMat.emissiveIntensity = 0.08;
        sigEwRedMat.emissiveIntensity = 0.08;
      } else {
        signalPhase = 'ew_amber';
        sigNsGreenMat.emissiveIntensity = 0.08;
        sigNsAmberMat.emissiveIntensity = 0.08;
        sigNsRedMat.emissiveIntensity = 1.9;
        sigEwGreenMat.emissiveIntensity = 0.08;
        sigEwAmberMat.emissiveIntensity = 1.95;
        sigEwRedMat.emissiveIntensity = 0.08;
      }
      signalSnapshot.phase = signalPhase;
      signalSnapshot.timer = signalTimer;

      if (!isDark || lampSpecs.length === 0) {
        for (let i = 0; i < streetPointLights.length; i++) {
          streetPointLights[i].intensity = 0;
        }
        return;
      }

      for (let k = 0; k < activePointLightsCount; k++) {
        closestIndices[k] = -1;
        closestDistSqs[k] = 85 * 85;
      }

      for (let i = 0; i < lampSpecs.length; i++) {
        const lp = lampSpecs[i];
        const dx = lp.hx - playerX;
        const dz = lp.hz - playerZ;
        const dSq = dx * dx + dz * dz;
        for (let k = 0; k < activePointLightsCount; k++) {
          if (dSq < closestDistSqs[k]) {
            for (let s = activePointLightsCount - 1; s > k; s--) {
              closestDistSqs[s] = closestDistSqs[s - 1];
              closestIndices[s] = closestIndices[s - 1];
            }
            closestDistSqs[k] = dSq;
            closestIndices[k] = i;
            break;
          }
        }
      }

      for (let k = 0; k < activePointLightsCount; k++) {
        const pl = streetPointLights[k];
        const idx = closestIndices[k];
        if (idx >= 0) {
          const lp = lampSpecs[idx];
          pl.position.set(lp.hx, lp.gy + 6.2, lp.hz);
          pl.intensity = 20;
        } else {
          pl.intensity = 0;
        }
      }
    },
    isNsSignalGreen: () => signalTimer < 7,
    getTrafficSignalState: () => signalSnapshot,
    updateDetailDistance: (farRatio: number) => {
      // Mobile & Laptop optimization: trim dense grass tufts & non-essential bushes/reeds cleanly on lower draw settings
      grassGroups.forEach((g) => {
        g.visible = farRatio > 0.55;
      });
      detailGroups.forEach((g) => {
        g.visible = farRatio > 0.25;
      });
      const treeShadows = !isSoftwareGl && farRatio >= 0.78;
      cone1Inst.castShadow = treeShadows;
      broadInst.castShadow = treeShadows;
    },
    setLowQualityMode: (low: boolean) => {
      waterMat.clearcoat = low ? 0 : 1.0;
      waterMat.clearcoatRoughness = low ? 0.25 : 0.06;
      waterMat.metalness = low ? 0.12 : 0.22;
      waterMat.needsUpdate = true;
    },
    dispose: () => {
      for (const pl of streetPointLights) {
        pl.parent?.remove(pl);
      }
      disposables.forEach((d) => d.dispose());
    },
  };
}
