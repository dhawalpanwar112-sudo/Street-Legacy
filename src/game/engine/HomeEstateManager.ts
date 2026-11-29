import * as THREE from 'three';
import { CAR_CATALOG, createDefaultCustomization } from '../data/cars';
import { HOME_ESTATE_CONFIG } from '../data/worldMap';
import {
  CarCustomization,
  EstateInteractionState,
  EstateRoomName,
  EstateZone,
} from '../types';
import { buildCarMesh, CarMeshRig } from './CarBuilder';
import { ProceduralTexturePack } from './ProceduralTextures';

const CAR_MAP = new Map(CAR_CATALOG.map((car) => [car.id, car]));

interface AABB2D {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

interface BayDisplayEntry {
  bayIndex: number;
  carId: string | null;
  rig: CarMeshRig | null;
  padMat: THREE.MeshBasicMaterial;
  frameMat: THREE.MeshStandardMaterial;
  favStarMesh: THREE.Mesh;
}

function resolveCircleVsAABB(
  x: number,
  z: number,
  radius: number,
  box: AABB2D
): { x: number; z: number; hitX: boolean; hitZ: boolean } {
  const minX = box.xMin - radius;
  const maxX = box.xMax + radius;
  const minZ = box.zMin - radius;
  const maxZ = box.zMax + radius;

  if (x <= minX || x >= maxX || z <= minZ || z >= maxZ) {
    return { x, z, hitX: false, hitZ: false };
  }

  const penLeft = x - minX;
  const penRight = maxX - x;
  const penTop = z - minZ;
  const penBottom = maxZ - z;
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) return { x: minX, z, hitX: true, hitZ: false };
  if (minPen === penRight) return { x: maxX, z, hitX: true, hitZ: false };
  if (minPen === penTop) return { x, z: minZ, hitX: false, hitZ: true };
  return { x, z: maxZ, hitX: false, hitZ: true };
}

function createCanvasLabelTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  bgHex = '#0b1120'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = accentHex;
  ctx.fillRect(22, 26, 10, 140);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(title, 48, 88);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 24px monospace';
  ctx.fillText(subtitle, 48, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBayPadTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle corner brackets
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 492);

  // Forward chevron stripes
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(46, 118);
  ctx.lineTo(128, 72);
  ctx.lineTo(210, 118);
  ctx.stroke();

  // Bay number
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.font = 'bold 74px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 442);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6e4e37';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#7c583e' : '#63442f';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = 'rgba(20, 12, 6, 0.32)';
    ctx.fillRect(0, y + 30, 256, 2);
    const offset = ((y / 32) % 2) * 128;
    ctx.fillRect((offset + 96) % 256, y, 2, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function createMarbleTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  // Subtle marble veining
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 34);
  ctx.bezierCurveTo(92, 62, 168, 22, 240, 88);
  ctx.moveTo(28, 188);
  ctx.bezierCurveTo(100, 148, 175, 220, 242, 174);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createGarageEpoxyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#263143';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.fillRect(0, 124, 256, 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  return tex;
}

export class HomeEstateManager {
  public readonly root = new THREE.Group();
  private readonly houseInteriorGroup = new THREE.Group();
  private readonly garageInteriorGroup = new THREE.Group();
  private readonly garageCarsGroup = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly staticWallColliders: AABB2D[] = [];
  private readonly furnitureColliders: AABB2D[] = [];
  private readonly frontDoorClosedBox: AABB2D;
  private readonly garageLinkDoorClosedBox: AABB2D;
  private readonly garageBayDoorClosedBox: AABB2D;

  private readonly frontDoorPivot = new THREE.Group();
  private readonly garageLinkDoorPivot = new THREE.Group();
  private readonly garageBayDoorGroup = new THREE.Group();

  private frontDoorOpenRatio = 0;
  private frontDoorTargetOpen = false;
  private frontDoorAutoCloseTimer = 0;
  private frontDoorManualCooldown = 0;

  private garageLinkDoorOpenRatio = 0;
  private garageLinkDoorTargetOpen = false;
  private garageLinkDoorAutoCloseTimer = 0;
  private garageLinkDoorManualCooldown = 0;

  private garageBayDoorOpenRatio = 0;
  private garageBayDoorTargetOpen = false;
  private garageBayDoorManualHoldOpen: boolean | null = null;

  private readonly housePointLight: THREE.PointLight;
  private readonly garagePointLight: THREE.PointLight;
  private readonly porchPointLight: THREE.PointLight;

  private readonly bayDisplays: BayDisplayEntry[] = [];
  private lastSyncedSignature = '';
  private garageCarsBuilt = false;
  private pendingGarageSync: {
    garageSlots: string[];
    selectedCarId: string;
    favoriteCarIds: string[];
    customizations: Record<string, CarCustomization>;
    vehicleOutsideGarage: boolean;
    textures: ProceduralTexturePack;
    isSoftwareGl: boolean;
  } | null = null;
  private compileVisibilityBackup: {
    root: boolean;
    house: boolean;
    garage: boolean;
    cars: boolean;
    bayDoor: boolean;
    favStars: boolean[];
  } | null = null;

  constructor(maxAnisotropy: number) {
    this.root.add(this.houseInteriorGroup, this.garageInteriorGroup, this.garageCarsGroup);
    const floorY = HOME_ESTATE_CONFIG.floorY;
    const h = HOME_ESTATE_CONFIG.houseBounds;
    const g = HOME_ESTATE_CONFIG.garageBounds;
    const houseH = h.ceilingY - floorY; // 4.6m
    const garageH = g.ceilingY - floorY; // 5.4m
    const wallT = 0.38;

    // Materials & procedural textures
    const woodTex = createWoodFloorTexture();
    const marbleTex = createMarbleTileTexture();
    const epoxyTex = createGarageEpoxyTexture();
    const houseSignTex = createCanvasLabelTexture('SOLIS RESIDENCE', 'PRIVATE ESTATE & GARAGE', '#f59e0b');
    const garageSignTex = createCanvasLabelTexture('PERSONAL GARAGE', '8-BAY PRIVATE SHOWROOM', '#38bdf8');
    const terminalTex = createCanvasLabelTexture('GARAGE TERMINAL', 'SELECT / MANAGE FLEET', '#22d3ee', '#071324');
    const tvTex = createCanvasLabelTexture('STREET LEGACY', 'SOLIS LIVE FEED', '#f59e0b', '#050814');

    woodTex.anisotropy = maxAnisotropy;
    marbleTex.anisotropy = maxAnisotropy;
    epoxyTex.anisotropy = maxAnisotropy;
    houseSignTex.anisotropy = maxAnisotropy;
    garageSignTex.anisotropy = maxAnisotropy;
    terminalTex.anisotropy = maxAnisotropy;
    tvTex.anisotropy = maxAnisotropy;
    this.disposables.push(woodTex, marbleTex, epoxyTex, houseSignTex, garageSignTex, terminalTex, tvTex);

    const extStuccoMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.04 });
    const extSlateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56, metalness: 0.24 });
    const trimDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.65 });
    const intWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78, metalness: 0.02 });
    const garageWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.16 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const woodFloorMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.58, metalness: 0.06 });
    const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.3, metalness: 0.08 });
    const epoxyMat = new THREE.MeshStandardMaterial({ map: epoxyTex, roughness: 0.36, metalness: 0.18 });
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86, metalness: 0.05 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.48, metalness: 0.08 });
    const fabricCharcoalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
    const fabricCreamMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 });
    const fabricNavyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.86 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 });
    const warmEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0xfff7ed,
      emissive: 0xfdba74,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const ledStripMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const redMetalMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.45 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });

    this.disposables.push(
      extStuccoMat,
      extSlateMat,
      trimDarkMat,
      intWallMat,
      garageWallMat,
      ceilingMat,
      glassMat,
      woodFloorMat,
      marbleMat,
      epoxyMat,
      asphaltMat,
      walnutMat,
      fabricCharcoalMat,
      fabricCreamMat,
      fabricNavyMat,
      chromeMat,
      warmEmissiveMat,
      ledStripMat,
      redMetalMat,
      foliageMat
    );

    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.disposables.push(unitBoxGeo);

    const addBox = (
      w: number,
      ht: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      castShadow = false,
      receiveShadow = true,
      targetGroup: THREE.Group = this.root,
      dedicatedGeo = false
    ): THREE.Mesh => {
      const geo = dedicatedGeo ? new THREE.BoxGeometry(w, ht, d) : unitBoxGeo;
      if (dedicatedGeo) this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      if (!dedicatedGeo) mesh.scale.set(w, ht, d);
      mesh.position.set(x, y, z);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      targetGroup.add(mesh);
      return mesh;
    };

    const addWallSegment = (
      xMin: number,
      xMax: number,
      zMin: number,
      zMax: number,
      yBottom: number,
      height: number,
      mat: THREE.Material,
      addCollider = true,
      castShadow = true,
      targetGroup: THREE.Group = this.root
    ) => {
      const w = xMax - xMin;
      const d = zMax - zMin;
      const cx = (xMin + xMax) * 0.5;
      const cz = (zMin + zMax) * 0.5;
      addBox(w, height, d, mat, cx, yBottom + height * 0.5, cz, castShadow, true, targetGroup);
      if (addCollider) {
        this.staticWallColliders.push({ xMin, xMax, zMin, zMax });
      }
    };

    // =========================================================================
    // 1. EXTERIOR APRONS, PORCH & FLOORS
    // =========================================================================
    // Foundation skirt under whole estate
    addBox(30, 0.8, 44, extSlateMat, -36, floorY - 0.42, 105, false, true);

    // Front porch + east walkway to Solis Central Avenue sidewalk (x = -26 -> -10.5, z = 86..93)
    addBox(15.5, 0.14, 6.2, marbleMat, -18.25, floorY - 0.05, 89.5, false, true, this.root, true);
    // Porch canopy overhang
    addBox(4.2, 0.24, 6.8, extSlateMat, -24.0, floorY + 3.4, 89.5, true, false);
    addBox(0.2, 3.4, 0.2, trimDarkMat, -22.2, floorY + 1.7, 86.4, true, true);
    addBox(0.2, 3.4, 0.2, trimDarkMat, -22.2, floorY + 1.7, 92.6, true, true);

    // Driveway asphalt apron connecting Garage Bay Door (x=-22) -> Solis Central Ave (x=-9.2)
    addBox(13.2, 0.16, 12.2, asphaltMat, -15.6, floorY - 0.05, 115, false, true);

    // House Living/Bedroom/Foyer Wood Floor
    addBox(22, 0.12, 20, woodFloorMat, -37, floorY - 0.06, 94, false, true, this.root, true);
    // Kitchen Marble Floor Inlay
    addBox(11.8, 0.03, 9.8, marbleMat, -41.9, floorY + 0.015, 99.0, false, true, this.houseInteriorGroup, true);
    // Garage Epoxy Floor
    addBox(28, 0.12, 22, epoxyMat, -36, floorY - 0.06, 115, false, true, this.root, true);

    // =========================================================================
    // 2. HOUSE STRUCTURAL SHELL & INTERIOR PARTITIONS
    // =========================================================================
    // North Wall (x: -48 -> -26, z: 84) with glass window cutouts
    addWallSegment(-48, -44.8, 84 - wallT * 0.5, 84 + wallT * 0.5, floorY, houseH, extStuccoMat);
    addWallSegment(-44.8, -38.8, 84 - wallT * 0.5, 84 + wallT * 0.5, floorY, 1.05, extStuccoMat);
    addWallSegment(-44.8, -38.8, 84 - 0.06, 84 + 0.06, floorY + 1.05, 2.35, glassMat, false);
    addWallSegment(-44.8, -38.8, 84 - wallT * 0.5, 84 + wallT * 0.5, floorY + 3.4, houseH - 3.4, extStuccoMat, false);
    addWallSegment(-38.8, -33.2, 84 - wallT * 0.5, 84 + wallT * 0.5, floorY, houseH, extStuccoMat);
    addWallSegment(-33.2, -28.0, 84 - wallT * 0.5, 84 + wallT * 0.5, floorY, 0.95, extStuccoMat);
    addWallSegment(-33.2, -28.0, 84 - 0.06, 84 + 0.06, floorY + 0.95, 2.45, glassMat, false);
    addWallSegment(-33.2, -28.0, 84 - wallT * 0.5, 84 + wallT * 0.5, floorY + 3.4, houseH - 3.4, extStuccoMat, false);
    addWallSegment(-28.0, -26, 84 - wallT * 0.5, 84 + wallT * 0.5, floorY, houseH, extStuccoMat);

    // West Wall (x: -48, z: 84 -> 104) with Bedroom + Kitchen windows
    addWallSegment(-48 - wallT * 0.5, -48 + wallT * 0.5, 84, 87.2, floorY, houseH, extStuccoMat);
    addWallSegment(-48 - wallT * 0.5, -48 + wallT * 0.5, 87.2, 91.0, floorY, 1.05, extStuccoMat);
    addWallSegment(-48 - 0.06, -48 + 0.06, 87.2, 91.0, floorY + 1.05, 2.35, glassMat, false);
    addWallSegment(-48 - wallT * 0.5, -48 + wallT * 0.5, 87.2, 91.0, floorY + 3.4, houseH - 3.4, extStuccoMat, false);
    addWallSegment(-48 - wallT * 0.5, -48 + wallT * 0.5, 91.0, 96.5, floorY, houseH, extStuccoMat);
    addWallSegment(-48 - wallT * 0.5, -48 + wallT * 0.5, 96.5, 101.2, floorY, 1.1, extStuccoMat);
    addWallSegment(-48 - 0.06, -48 + 0.06, 96.5, 101.2, floorY + 1.1, 2.2, glassMat, false);
    addWallSegment(-48 - wallT * 0.5, -48 + wallT * 0.5, 96.5, 101.2, floorY + 3.3, houseH - 3.3, extStuccoMat, false);
    addWallSegment(-48 - wallT * 0.5, -48 + wallT * 0.5, 101.2, 104, floorY, houseH, extStuccoMat);

    // East Wall (x: -26, z: 84 -> 104) with Front Door opening z ∈ [88.4, 90.6]
    const fd = HOME_ESTATE_CONFIG.frontDoor;
    const fdZMin = fd.z - fd.width * 0.5;
    const fdZMax = fd.z + fd.width * 0.5;
    addWallSegment(-26 - wallT * 0.5, -26 + wallT * 0.5, 84, fdZMin, floorY, houseH, extStuccoMat);
    addWallSegment(-26 - wallT * 0.5, -26 + wallT * 0.5, fdZMin, fdZMax, floorY + 2.7, houseH - 2.7, extStuccoMat, false);
    addWallSegment(-26 - wallT * 0.5, -26 + wallT * 0.5, fdZMax, 104, floorY, houseH, extStuccoMat);

    this.frontDoorClosedBox = {
      xMin: -26 - wallT * 0.5,
      xMax: -26 + wallT * 0.5,
      zMin: fdZMin,
      zMax: fdZMax,
    };

    // Animated Front Entrance Door Leaf
    this.frontDoorPivot.position.set(-26, floorY, fdZMin);
    this.root.add(this.frontDoorPivot);
    const frontLeafGeo = new THREE.BoxGeometry(0.12, 2.65, fd.width - 0.08);
    const frontGlassGeo = new THREE.BoxGeometry(0.14, 1.85, 0.62);
    const handleGeo = new THREE.BoxGeometry(0.22, 0.24, 0.08);
    this.disposables.push(frontLeafGeo, frontGlassGeo, handleGeo);
    const frontLeaf = new THREE.Mesh(frontLeafGeo, walnutMat);
    frontLeaf.position.set(0, 1.33, (fd.width - 0.08) * 0.5);
    frontLeaf.castShadow = true;
    const frontGlass = new THREE.Mesh(frontGlassGeo, glassMat);
    frontGlass.position.set(0, 1.48, (fd.width - 0.08) * 0.5);
    const frontHandle = new THREE.Mesh(handleGeo, chromeMat);
    frontHandle.position.set(0, 1.1, fd.width - 0.26);
    this.frontDoorPivot.add(frontLeaf, frontGlass, frontHandle);

    // Interior Partitions: Bedroom <-> Living Room (x = -36, z = 84..94 with open archway 87.5..90.8)
    addWallSegment(-36 - 0.14, -36 + 0.14, 84, 87.5, floorY, houseH, intWallMat, true, false, this.houseInteriorGroup);
    addWallSegment(-36 - 0.14, -36 + 0.14, 87.5, 90.8, floorY + 2.9, houseH - 2.9, intWallMat, false, false, this.houseInteriorGroup);
    addWallSegment(-36 - 0.14, -36 + 0.14, 90.8, 94.0, floorY, houseH, intWallMat, true, false, this.houseInteriorGroup);
    // Bedroom <-> Kitchen divider (z = 94, x = -48..-40.5, wide 4.5m open pass at x=-40.5..-36)
    addWallSegment(-48, -40.5, 94 - 0.14, 94 + 0.14, floorY, houseH, intWallMat, true, false, this.houseInteriorGroup);

    // Shared House-Garage Dividing Wall (z = 104, x: -48 -> -26) with Connecting Door x ∈ [-32.3, -29.7]
    const gld = HOME_ESTATE_CONFIG.garageLinkDoor;
    const gldXMin = gld.x - gld.width * 0.5;
    const gldXMax = gld.x + gld.width * 0.5;
    addWallSegment(-48, gldXMin, 104 - wallT * 0.5, 104 + wallT * 0.5, floorY, garageH, extSlateMat);
    addWallSegment(gldXMin, gldXMax, 104 - wallT * 0.5, 104 + wallT * 0.5, floorY + 2.8, garageH - 2.8, extSlateMat, false);
    addWallSegment(gldXMax, -26, 104 - wallT * 0.5, 104 + wallT * 0.5, floorY, garageH, extSlateMat);

    this.garageLinkDoorClosedBox = {
      xMin: gldXMin,
      xMax: gldXMax,
      zMin: 104 - wallT * 0.5,
      zMax: 104 + wallT * 0.5,
    };

    // Animated House <-> Garage Connecting Door
    this.garageLinkDoorPivot.position.set(gldXMin, floorY, 104);
    this.root.add(this.garageLinkDoorPivot);
    const linkLeafGeo = new THREE.BoxGeometry(gld.width * 0.94, 2.75, 0.12);
    this.disposables.push(linkLeafGeo);
    const linkLeaf = new THREE.Mesh(linkLeafGeo, trimDarkMat);
    linkLeaf.position.set(gld.width * 0.47, 1.38, 0);
    linkLeaf.castShadow = true;
    const linkGlass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.75, 0.14), glassMat);
    this.disposables.push(linkGlass.geometry);
    linkGlass.position.set(gld.width * 0.47, 1.5, 0);
    const linkHandle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.24), chromeMat);
    this.disposables.push(linkHandle.geometry);
    linkHandle.position.set(gld.width * 0.86, 1.12, 0);
    this.garageLinkDoorPivot.add(linkLeaf, linkGlass, linkHandle);

    // =========================================================================
    // 3. PERSONAL GARAGE STRUCTURAL SHELL & BAY DOOR
    // =========================================================================
    // Garage North Wall extensions flanking house (x:-50..-48 and x:-26..-22 at z=104)
    addWallSegment(-50, -48, 104 - wallT * 0.5, 104 + wallT * 0.5, floorY, garageH, extSlateMat);
    addWallSegment(-26, -22, 104 - wallT * 0.5, 104 + wallT * 0.5, floorY, garageH, extSlateMat);
    // Garage West Wall (x = -50, z = 104..126)
    addWallSegment(-50 - wallT * 0.5, -50 + wallT * 0.5, 104, 126, floorY, garageH, garageWallMat);
    // Garage South Wall (z = 126, x = -50..-22)
    addWallSegment(-50, -22, 126 - wallT * 0.5, 126 + wallT * 0.5, floorY, garageH, garageWallMat);

    // Garage East Wall (x = -22, z = 104..126) with Motorized Bay Door opening z ∈ [110.5, 119.5]
    const gbd = HOME_ESTATE_CONFIG.garageBayDoor;
    const gbdZMin = gbd.z - gbd.width * 0.5;
    const gbdZMax = gbd.z + gbd.width * 0.5;
    addWallSegment(-22 - wallT * 0.5, -22 + wallT * 0.5, 104, gbdZMin, floorY, garageH, extSlateMat);
    addWallSegment(-22 - wallT * 0.5, -22 + wallT * 0.5, gbdZMin, gbdZMax, floorY + gbd.height, garageH - gbd.height, extSlateMat, false);
    addWallSegment(-22 - wallT * 0.5, -22 + wallT * 0.5, gbdZMax, 126, floorY, garageH, extSlateMat);

    this.garageBayDoorClosedBox = {
      xMin: -22 - wallT * 0.5,
      xMax: -22 + wallT * 0.5,
      zMin: gbdZMin,
      zMax: gbdZMax,
    };

    // Motorized Roll-Up Sectional Garage Door (slides straight up cleanly into header)
    this.garageBayDoorGroup.position.set(-22, floorY, gbd.z);
    this.root.add(this.garageBayDoorGroup);
    const panelH = gbd.height / 5;
    const panelGeo = new THREE.BoxGeometry(0.14, panelH - 0.04, gbd.width - 0.08);
    const slatWindowGeo = new THREE.BoxGeometry(0.16, panelH * 0.46, gbd.width * 0.8);
    this.disposables.push(panelGeo, slatWindowGeo);
    for (let i = 0; i < 5; i++) {
      const panel = new THREE.Mesh(panelGeo, trimDarkMat);
      panel.position.set(0, panelH * (i + 0.5), 0);
      panel.castShadow = true;
      this.garageBayDoorGroup.add(panel);
      if (i === 3) {
        const win = new THREE.Mesh(slatWindowGeo, glassMat);
        win.position.set(0, panelH * (i + 0.5), 0);
        this.garageBayDoorGroup.add(win);
      }
    }

    // House & Garage Roof Slabs + Modern Parapet Fascia + Exterior Signs
    addBox(22.8, 0.34, 20.6, ceilingMat, -37, h.ceilingY + 0.17, 94, true, true);
    addBox(22.8, 0.55, 0.36, trimDarkMat, -37, h.ceilingY + 0.45, 83.9);
    addBox(0.36, 0.55, 20.6, trimDarkMat, -25.8, h.ceilingY + 0.45, 94);
    addBox(28.8, 0.36, 22.6, ceilingMat, -36, g.ceilingY + 0.18, 115, true, true);
    addBox(0.4, 0.65, 22.6, trimDarkMat, -21.8, g.ceilingY + 0.5, 115);

    const houseSignGeo = new THREE.PlaneGeometry(4.4, 1.3);
    const houseSignMat = new THREE.MeshBasicMaterial({ map: houseSignTex });
    this.disposables.push(houseSignGeo, houseSignMat);
    const houseSign = new THREE.Mesh(houseSignGeo, houseSignMat);
    houseSign.position.set(-25.75, floorY + 3.85, 89.5);
    houseSign.rotation.y = Math.PI * 0.5;
    this.root.add(houseSign);

    const garageSignGeo = new THREE.PlaneGeometry(5.6, 1.5);
    const garageSignMat = new THREE.MeshBasicMaterial({ map: garageSignTex });
    this.disposables.push(garageSignGeo, garageSignMat);
    const garageSign = new THREE.Mesh(garageSignGeo, garageSignMat);
    garageSign.position.set(-21.75, floorY + gbd.height + 0.72, gbd.z);
    garageSign.rotation.y = Math.PI * 0.5;
    this.root.add(garageSign);

    // =========================================================================
    // 4. LUXURY HOUSE FURNITURE (LIVING ROOM, FOYER, BEDROOM, KITCHEN)
    // =========================================================================
    const hGroup = this.houseInteriorGroup;
    // LIVING ROOM: Textured Rug + Sectional Sofa + Marble Coffee Table + TV Media Wall
    addBox(4.8, 0.02, 5.6, fabricCreamMat, -29.8, floorY + 0.015, 95.6, false, true, hGroup);
    // Sofa facing +X (East wall TV)
    addBox(1.0, 0.44, 3.6, fabricCharcoalMat, -31.8, floorY + 0.22, 95.6, false, true, hGroup); // Main seat
    addBox(0.24, 0.82, 3.6, fabricCharcoalMat, -32.2, floorY + 0.41, 95.6, false, true, hGroup); // Backrest
    addBox(1.8, 0.44, 1.0, fabricCharcoalMat, -31.4, floorY + 0.22, 97.9, false, true, hGroup); // Chaise
    this.furnitureColliders.push({ xMin: -32.4, xMax: -30.5, zMin: 93.7, zMax: 98.5 });

    // Coffee table
    addBox(0.95, 0.36, 1.75, marbleMat, -29.6, floorY + 0.18, 95.6, false, true, hGroup);
    this.furnitureColliders.push({ xMin: -30.1, xMax: -29.1, zMin: 94.7, zMax: 96.5 });

    // Media console & 65" OLED TV mounted on East Wall (x = -26.4, z = 95.6)
    addBox(0.55, 0.56, 3.2, walnutMat, -26.55, floorY + 0.28, 95.6, false, true, hGroup);
    addBox(0.08, 1.25, 2.2, trimDarkMat, -26.25, floorY + 1.55, 95.6, false, false, hGroup);
    const tvScreenGeo = new THREE.PlaneGeometry(2.05, 1.1);
    const tvScreenMat = new THREE.MeshBasicMaterial({ map: tvTex });
    this.disposables.push(tvScreenGeo, tvScreenMat);
    const tvScreen = new THREE.Mesh(tvScreenGeo, tvScreenMat);
    tvScreen.position.set(-26.31, floorY + 1.55, 95.6);
    tvScreen.rotation.y = -Math.PI * 0.5;
    hGroup.add(tvScreen);
    this.furnitureColliders.push({ xMin: -26.9, xMax: -26.1, zMin: 94.0, zMax: 97.2 });

    // Entrance Foyer Console + Plant + Wardrobe Closet (x = -27.2, z = 100.2)
    addBox(0.55, 0.85, 1.6, walnutMat, -28.0, floorY + 0.42, 84.55, false, true, hGroup);
    this.furnitureColliders.push({ xMin: -28.8, xMax: -27.2, zMin: 84.2, zMax: 84.9 });
    // Potted indoor tree in North-East corner
    addBox(0.6, 0.55, 0.6, extSlateMat, -26.8, floorY + 0.28, 85.0, false, true, hGroup);
    addBox(0.9, 1.15, 0.9, foliageMat, -26.8, floorY + 1.25, 85.0, false, true, hGroup);

    // Wardrobe Closet Station (interactive Character Studio)
    addBox(1.1, 2.35, 2.1, walnutMat, -26.75, floorY + 1.18, 100.2, false, true, hGroup);
    addBox(0.06, 2.15, 1.9, chromeMat, -27.32, floorY + 1.18, 100.2, false, false, hGroup);
    addBox(0.08, 0.08, 1.9, ledStripMat, -27.32, floorY + 2.32, 100.2, false, false, hGroup);
    this.furnitureColliders.push({ xMin: -27.4, xMax: -26.1, zMin: 99.1, zMax: 101.3 });

    // BEDROOM (x: -48..-36, z: 84..94)
    addBox(2.4, 0.42, 2.2, walnutMat, -46.2, floorY + 0.21, 89.0, false, true, hGroup); // Bed frame
    addBox(2.15, 0.28, 2.0, fabricCreamMat, -46.1, floorY + 0.52, 89.0, false, true, hGroup); // Mattress
    addBox(2.15, 0.12, 1.2, fabricNavyMat, -45.7, floorY + 0.68, 89.0, false, true, hGroup); // Duvet
    addBox(0.24, 1.25, 2.5, walnutMat, -47.55, floorY + 0.64, 89.0, false, true, hGroup); // Headboard
    this.furnitureColliders.push({ xMin: -47.8, xMax: -44.9, zMin: 87.8, zMax: 90.2 });
    // Nightstands + Lamps
    [86.7, 91.3].forEach((nz) => {
      addBox(0.55, 0.52, 0.65, walnutMat, -47.2, floorY + 0.26, nz, false, true, hGroup);
      addBox(0.26, 0.34, 0.26, warmEmissiveMat, -47.2, floorY + 0.72, nz, false, false, hGroup);
    });
    // Dresser on Bedroom North Wall
    addBox(2.0, 0.92, 0.62, walnutMat, -41.5, floorY + 0.46, 84.55, false, true, hGroup);
    this.furnitureColliders.push({ xMin: -42.5, xMax: -40.5, zMin: 84.2, zMax: 84.9 });

    // KITCHEN (x: -48..-36, z: 94..104)
    // West counter + Stainless Fridge + Stove
    addBox(0.95, 0.92, 8.2, walnutMat, -47.25, floorY + 0.46, 99.2, false, true, hGroup);
    addBox(1.0, 0.08, 8.2, marbleMat, -47.25, floorY + 0.94, 99.2, false, true, hGroup);
    addBox(0.95, 2.15, 1.15, chromeMat, -47.2, floorY + 1.08, 95.3, false, true, hGroup); // Fridge
    addBox(0.9, 0.05, 1.1, trimDarkMat, -47.2, floorY + 0.99, 98.8, false, false, hGroup); // Cooktop
    addBox(0.75, 0.7, 1.2, chromeMat, -47.25, floorY + 2.55, 98.8, false, false, hGroup); // Range hood
    this.furnitureColliders.push({ xMin: -47.9, xMax: -46.7, zMin: 94.6, zMax: 103.6 });

    // South counter + sink
    addBox(5.2, 0.92, 0.95, walnutMat, -44.2, floorY + 0.46, 103.2, false, true, hGroup);
    addBox(5.2, 0.08, 1.0, marbleMat, -44.2, floorY + 0.94, 103.2, false, true, hGroup);
    this.furnitureColliders.push({ xMin: -47.0, xMax: -41.5, zMin: 102.6, zMax: 103.8 });

    // Waterfall Marble Island + 3 Barstools
    addBox(1.25, 0.94, 3.4, walnutMat, -41.8, floorY + 0.47, 98.8, false, true, hGroup);
    addBox(1.32, 0.08, 3.46, marbleMat, -41.8, floorY + 0.96, 98.8, false, true, hGroup);
    [97.6, 98.8, 100.0].forEach((sz) => {
      addBox(0.4, 0.7, 0.4, trimDarkMat, -40.6, floorY + 0.35, sz, false, true, hGroup);
    });
    this.furnitureColliders.push({ xMin: -42.5, xMax: -40.4, zMin: 97.0, zMax: 100.6 });

    // House ceiling LED fixtures
    [
      { x: -31, z: 89.5, w: 3.2, d: 0.25 },
      { x: -31, z: 97.5, w: 3.2, d: 0.25 },
      { x: -42, z: 89.0, w: 2.8, d: 0.25 },
      { x: -42, z: 98.8, w: 0.35, d: 2.8 },
    ].forEach((fix) => {
      addBox(fix.w, 0.06, fix.d, warmEmissiveMat, fix.x, h.ceilingY - 0.04, fix.z, false, false, hGroup);
    });

    // =========================================================================
    // 5. PERSONAL GARAGE SHOWROOM BAYS (01..08), LIFT, TOOL CHEST & TERMINAL
    // =========================================================================
    const gGroup = this.garageInteriorGroup;
    const bayPadGeo = new THREE.PlaneGeometry(3.2, 5.6);
    bayPadGeo.rotateX(-Math.PI / 2);
    const frameStripGeo = new THREE.BoxGeometry(3.35, 0.025, 5.75);
    const favStarGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.disposables.push(bayPadGeo, frameStripGeo, favStarGeo);

    for (const bay of HOME_ESTATE_CONFIG.garageBays) {
      const padTex = createBayPadTexture(bay.label);
      padTex.anisotropy = maxAnisotropy;
      this.disposables.push(padTex);

      const padMat = new THREE.MeshBasicMaterial({ map: padTex });
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.15,
        roughness: 0.4,
      });
      const favStarMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
        roughness: 0.25,
      });
      this.disposables.push(padMat, frameMat, favStarMat);

      const frameMesh = new THREE.Mesh(frameStripGeo, frameMat);
      frameMesh.position.set(bay.x, floorY + 0.012, bay.z);
      frameMesh.rotation.y = bay.yaw;
      frameMesh.receiveShadow = true;
      gGroup.add(frameMesh);

      const padMesh = new THREE.Mesh(bayPadGeo, padMat);
      padMesh.position.set(bay.x, floorY + 0.028, bay.z);
      padMesh.rotation.y = bay.yaw;
      gGroup.add(padMesh);

      const favStarMesh = new THREE.Mesh(favStarGeo, favStarMat);
      favStarMesh.position.set(bay.x, floorY + 2.45, bay.z);
      favStarMesh.visible = false;
      gGroup.add(favStarMesh);

      this.bayDisplays.push({
        bayIndex: bay.index,
        carId: null,
        rig: null,
        padMat,
        frameMat,
        favStarMesh,
      });
    }

    // Mechanic Equipment (West wall hydraulic lift posts, tool chests, Garage Terminal)
    addBox(0.35, 3.6, 0.35, redMetalMat, -49.2, floorY + 1.8, 113.2, false, true, gGroup);
    addBox(0.35, 3.6, 0.35, redMetalMat, -49.2, floorY + 1.8, 116.8, false, true, gGroup);
    addBox(0.28, 0.25, 3.8, redMetalMat, -49.2, floorY + 3.65, 115.0, false, false, gGroup);
    addBox(2.2, 1.05, 0.72, redMetalMat, -38.0, floorY + 0.52, 104.8, false, true, gGroup); // Tool cabinet
    this.furnitureColliders.push({ xMin: -39.2, xMax: -36.8, zMin: 104.2, zMax: 105.3 });

    // Garage Management Terminal Kiosk (x = -24.2, z = 105.0)
    addBox(1.3, 1.35, 0.65, trimDarkMat, -24.2, floorY + 0.68, 105.0, false, true, gGroup);
    const termScreenGeo = new THREE.PlaneGeometry(1.1, 0.68);
    const termScreenMat = new THREE.MeshBasicMaterial({ map: terminalTex });
    this.disposables.push(termScreenGeo, termScreenMat);
    const termScreen = new THREE.Mesh(termScreenGeo, termScreenMat);
    termScreen.position.set(-24.2, floorY + 1.56, 105.28);
    termScreen.rotation.x = -0.22;
    gGroup.add(termScreen);
    this.furnitureColliders.push({ xMin: -24.9, xMax: -23.5, zMin: 104.5, zMax: 105.45 });

    // Garage Ceiling LED Bays
    [-42, -32, -25].forEach((lx) => {
      addBox(0.45, 0.08, 14.0, ledStripMat, lx, g.ceilingY - 0.06, 115, false, false, gGroup);
    });

    // =========================================================================
    // 6. DYNAMIC INTERIOR POINT LIGHTS (proximity culled)
    // =========================================================================
    this.housePointLight = new THREE.PointLight(0xffedd5, 0, 28, 1.35);
    this.housePointLight.position.set(-35, floorY + 3.6, 94);
    this.housePointLight.castShadow = false;
    this.housePointLight.visible = true;

    this.garagePointLight = new THREE.PointLight(0xe0f2fe, 0, 36, 1.25);
    this.garagePointLight.position.set(-36, floorY + 4.4, 115);
    this.garagePointLight.castShadow = false;
    this.garagePointLight.visible = true;

    this.porchPointLight = new THREE.PointLight(0xfde68a, 0, 18, 1.5);
    this.porchPointLight.position.set(-23.5, floorY + 3.0, 89.5);
    this.porchPointLight.castShadow = false;
    this.porchPointLight.visible = true;

    this.root.add(this.housePointLight, this.garagePointLight, this.porchPointLight);
  }

  public syncOwnedVehicles(
    garageSlots: string[],
    selectedCarId: string,
    favoriteCarIds: string[],
    customizations: Record<string, CarCustomization>,
    vehicleOutsideGarage: boolean,
    textures: ProceduralTexturePack,
    isSoftwareGl: boolean
  ): void {
    this.pendingGarageSync = {
      garageSlots: [...garageSlots],
      selectedCarId,
      favoriteCarIds: [...favoriteCarIds],
      customizations,
      vehicleOutsideGarage,
      textures,
      isSoftwareGl,
    };

    const customSignature = garageSlots
      .map((id) => {
        const c = customizations[id];
        return c ? `${id}:${c.paintColor}:${c.paintFinish}:${c.rimStyle}:${c.rimColor}:${c.spoilerStyle}:${c.bodyKit}` : id;
      })
      .join('|');
    const nextSig = `${selectedCarId}::${vehicleOutsideGarage ? '1' : '0'}::${favoriteCarIds.join(',')}::${customSignature}`;
    const builtStateTag = this.garageCarsBuilt ? '1' : '0';
    const fullSig = `${builtStateTag}::${nextSig}`;
    if (fullSig === this.lastSyncedSignature) return;
    this.lastSyncedSignature = fullSig;

    const favSet = new Set(favoriteCarIds);

    for (let i = 0; i < this.bayDisplays.length; i++) {
      const entry = this.bayDisplays[i];
      const bay = HOME_ESTATE_CONFIG.garageBays[i];
      const slotCarId = garageSlots[i] || null;
      const isActiveSlot = slotCarId !== null && slotCarId === selectedCarId;
      const isFavorite = slotCarId !== null && favSet.has(slotCarId);

      // Clear previous static car mesh if slot changed or active car is parked here as playerRig
      if (entry.rig) {
        this.garageCarsGroup.remove(entry.rig.root);
        entry.rig.dispose();
        entry.rig = null;
      }

      entry.carId = slotCarId;
      entry.favStarMesh.visible = Boolean(slotCarId && isFavorite);

      if (isActiveSlot && !vehicleOutsideGarage) {
        // Active car is rendered by playerRig at this exact bay! Highlight pad cyan/gold
        entry.frameMat.emissive.setHex(isFavorite ? 0xf59e0b : 0x22d3ee);
        entry.frameMat.emissiveIntensity = 0.85;
      } else if (isActiveSlot && vehicleOutsideGarage) {
        // Active vehicle is currently out in the city
        entry.frameMat.emissive.setHex(0xfbbf24);
        entry.frameMat.emissiveIntensity = 0.25;
      } else if (slotCarId) {
        if (this.garageCarsBuilt) {
          const spec = CAR_MAP.get(slotCarId);
          if (spec) {
            const custom = customizations[slotCarId] || createDefaultCustomization(spec);
            const rig = buildCarMesh(
              spec,
              custom,
              textures.contactShadowMap,
              false,
              isSoftwareGl,
              textures.carbonMap,
              textures.carPaintFlakeNormalMap
            );
            rig.setRiderVisible?.(false);
            rig.root.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                obj.castShadow = false;
              }
            });
            rig.root.position.set(bay.x, HOME_ESTATE_CONFIG.floorY, bay.z);
            rig.root.rotation.y = bay.yaw;
            this.garageCarsGroup.add(rig.root);
            entry.rig = rig;
          }
        }
        entry.frameMat.emissive.setHex(isFavorite ? 0xf59e0b : 0x10b981);
        entry.frameMat.emissiveIntensity = isFavorite ? 0.55 : 0.25;
      } else {
        entry.frameMat.emissive.setHex(0x334155);
        entry.frameMat.emissiveIntensity = 0.08;
      }
    }
  }

  public ensureGarageCarsBuilt(maxToBuild = this.bayDisplays.length): void {
    if (this.garageCarsBuilt) return;
    if (!this.pendingGarageSync) {
      this.garageCarsBuilt = true;
      return;
    }
    const s = this.pendingGarageSync;
    const favSet = new Set(s.favoriteCarIds);
    let builtNow = 0;
    let remaining = 0;

    for (let i = 0; i < this.bayDisplays.length; i++) {
      const entry = this.bayDisplays[i];
      const bay = HOME_ESTATE_CONFIG.garageBays[i];
      const slotCarId = s.garageSlots[i] || null;
      const isActiveSlot = slotCarId !== null && slotCarId === s.selectedCarId;
      const isFavorite = slotCarId !== null && favSet.has(slotCarId);

      entry.carId = slotCarId;
      entry.favStarMesh.visible = Boolean(slotCarId && isFavorite);

      if (!slotCarId || (isActiveSlot && !s.vehicleOutsideGarage) || entry.rig) {
        continue;
      }
      if (builtNow >= maxToBuild) {
        remaining++;
        continue;
      }
      const spec = CAR_MAP.get(slotCarId);
      if (spec) {
        const custom = s.customizations[slotCarId] || createDefaultCustomization(spec);
        const rig = buildCarMesh(
          spec,
          custom,
          s.textures.contactShadowMap,
          false,
          s.isSoftwareGl,
          s.textures.carbonMap,
          s.textures.carPaintFlakeNormalMap
        );
        rig.setRiderVisible?.(false);
        rig.root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = false;
          }
        });
        rig.root.position.set(bay.x, HOME_ESTATE_CONFIG.floorY, bay.z);
        rig.root.rotation.y = bay.yaw;
        this.garageCarsGroup.add(rig.root);
        entry.rig = rig;
        builtNow++;
      }
    }

    if (remaining === 0) {
      this.garageCarsBuilt = true;
      this.lastSyncedSignature = `1::${this.lastSyncedSignature.split('::').slice(1).join('::')}`;
    }
  }

  public isLinkDoorOpen(): boolean {
    return this.garageLinkDoorOpenRatio >= 0.04;
  }

  public isSealedFromOutside(zone: EstateZone | null): boolean {
    if (zone === 'house') {
      return this.frontDoorOpenRatio < 0.06 && this.garageBayDoorOpenRatio < 0.06;
    }
    if (zone === 'garage') {
      return this.garageBayDoorOpenRatio < 0.06 && this.frontDoorOpenRatio < 0.06;
    }
    return false;
  }

  public getBayForCar(carId: string): { index: number; label: string; x: number; z: number; yaw: number } {
    const slotEntry = this.bayDisplays.find((b) => b.carId === carId);
    if (slotEntry) {
      return HOME_ESTATE_CONFIG.garageBays[slotEntry.bayIndex];
    }
    return HOME_ESTATE_CONFIG.garageBays[0];
  }

  public getNearbyBayCar(px: number, pz: number, maxDist = 3.6): { bayIndex: number; carId: string; carName: string } | null {
    let bestDist = maxDist;
    let found: { bayIndex: number; carId: string; carName: string } | null = null;
    for (let i = 0; i < this.bayDisplays.length; i++) {
      const entry = this.bayDisplays[i];
      if (!entry.carId || !entry.rig) continue; // Only parked non-active static bay cars (active playerRig handled normally)
      const bay = HOME_ESTATE_CONFIG.garageBays[i];
      const d = Math.hypot(px - bay.x, pz - bay.z);
      if (d < bestDist) {
        bestDist = d;
        const spec = CAR_MAP.get(entry.carId);
        found = {
          bayIndex: i,
          carId: entry.carId,
          carName: spec?.name || entry.carId,
        };
      }
    }
    return found;
  }

  public isInsideHouse(x: number, z: number): boolean {
    const h = HOME_ESTATE_CONFIG.houseBounds;
    return x >= h.xMin && x <= h.xMax && z >= h.zMin && z <= h.zMax;
  }

  public isInsideGarage(x: number, z: number): boolean {
    const g = HOME_ESTATE_CONFIG.garageBounds;
    return x >= g.xMin && x <= g.xMax && z >= g.zMin && z <= g.zMax;
  }

  public isInsideEstate(x: number, z: number): boolean {
    return this.isInsideHouse(x, z) || this.isInsideGarage(x, z);
  }

  public getInsideZoneAndRoom(x: number, z: number): { zone: EstateZone | null; room: EstateRoomName | null } {
    if (!this.isInsideEstate(x, z)) {
      return { zone: null, room: null };
    }
    for (const room of HOME_ESTATE_CONFIG.rooms) {
      if (x >= room.xMin && x <= room.xMax && z >= room.zMin && z <= room.zMax) {
        return { zone: room.zone, room: room.name };
      }
    }
    return { zone: this.isInsideHouse(x, z) ? 'house' : 'garage', room: this.isInsideHouse(x, z) ? 'Living Room' : 'Personal Garage' };
  }

  public getFloorHeightAt(x: number, z: number): number | null {
    const f = HOME_ESTATE_CONFIG.footprint;
    if (x >= f.xMin - 0.5 && x <= -9.5 && z >= f.zMin - 0.5 && z <= f.zMax + 0.5) {
      if (this.isInsideEstate(x, z) || (x >= -26 && x <= -10.5 && z >= 86.2 && z <= 92.8) || (x >= -22.2 && x <= -9.5 && z >= 108.8 && z <= 121.2)) {
        return HOME_ESTATE_CONFIG.floorY;
      }
    }
    return null;
  }

  public resolveOnFootMovement(
    x: number,
    z: number,
    vx: number,
    vz: number,
    radius = 0.45
  ): { x: number; z: number; vx: number; vz: number } {
    // Broadphase skip if far from estate
    if (x < -53 || x > -19 || z < 81 || z > 129) {
      return { x, z, vx, vz };
    }

    let rx = x;
    let rz = z;
    let rvx = vx;
    let rvz = vz;

    const applyBox = (box: AABB2D) => {
      const res = resolveCircleVsAABB(rx, rz, radius, box);
      rx = res.x;
      rz = res.z;
      if (res.hitX) rvx = 0;
      if (res.hitZ) rvz = 0;
    };

    for (let i = 0; i < this.staticWallColliders.length; i++) {
      applyBox(this.staticWallColliders[i]);
    }
    for (let i = 0; i < this.furnitureColliders.length; i++) {
      applyBox(this.furnitureColliders[i]);
    }
    if (this.frontDoorOpenRatio < 0.45) {
      applyBox(this.frontDoorClosedBox);
    }
    if (this.garageLinkDoorOpenRatio < 0.45) {
      applyBox(this.garageLinkDoorClosedBox);
    }
    if (this.garageBayDoorOpenRatio < 0.45) {
      applyBox(this.garageBayDoorClosedBox);
    }

    return { x: rx, z: rz, vx: rvx, vz: rvz };
  }

  public resolveVehicleMovement(
    x: number,
    z: number,
    vx: number,
    vz: number,
    radius: number,
    selectedCarId: string
  ): { x: number; z: number; vx: number; vz: number; hit: boolean } {
    if (x < -54 || x > -18 || z < 80 || z > 130) {
      return { x, z, vx, vz, hit: false };
    }

    let rx = x;
    let rz = z;
    let rvx = vx;
    let rvz = vz;
    let hit = false;

    const applyBox = (box: AABB2D, damp = 0.25) => {
      const res = resolveCircleVsAABB(rx, rz, radius, box);
      if (res.hitX || res.hitZ) hit = true;
      rx = res.x;
      rz = res.z;
      if (res.hitX) rvx *= -damp;
      if (res.hitZ) rvz *= -damp;
    };

    for (let i = 0; i < this.staticWallColliders.length; i++) {
      applyBox(this.staticWallColliders[i]);
    }
    if (this.frontDoorOpenRatio < 0.65) {
      applyBox(this.frontDoorClosedBox);
    }
    // Vehicles cannot drive through the pedestrian house doorway
    applyBox(this.garageLinkDoorClosedBox);
    if (this.garageBayDoorOpenRatio < 0.55) {
      applyBox(this.garageBayDoorClosedBox);
    }

    // Collide gently against parked cars in other bays
    for (let i = 0; i < this.bayDisplays.length; i++) {
      const entry = this.bayDisplays[i];
      if (!entry.carId || !entry.rig || entry.carId === selectedCarId) continue;
      const bay = HOME_ESTATE_CONFIG.garageBays[i];
      const dx = rx - bay.x;
      const dz = rz - bay.z;
      const dist = Math.hypot(dx, dz);
      const minD = radius + 1.55;
      if (dist > 0.001 && dist < minD) {
        const nx = dx / dist;
        const nz = dz / dist;
        rx = bay.x + nx * minD;
        rz = bay.z + nz * minD;
        const vn = rvx * nx + rvz * nz;
        if (vn < 0) {
          rvx -= vn * nx * 1.2;
          rvz -= vn * nz * 1.2;
        }
        hit = true;
      }
    }

    return { x: rx, z: rz, vx: rvx, vz: rvz, hit };
  }

  public clampCameraToInterior(px: number, pz: number, camPos: THREE.Vector3): boolean {
    if (this.isInsideHouse(px, pz)) {
      const h = HOME_ESTATE_CONFIG.houseBounds;
      camPos.x = THREE.MathUtils.clamp(camPos.x, h.xMin + 0.55, h.xMax - 0.55);
      camPos.z = THREE.MathUtils.clamp(camPos.z, h.zMin + 0.55, h.zMax - 0.55);
      camPos.y = THREE.MathUtils.clamp(camPos.y, HOME_ESTATE_CONFIG.floorY + 0.9, h.ceilingY - 0.45);
      return true;
    }
    if (this.isInsideGarage(px, pz)) {
      const g = HOME_ESTATE_CONFIG.garageBounds;
      camPos.x = THREE.MathUtils.clamp(camPos.x, g.xMin + 0.6, g.xMax - 0.6);
      camPos.z = THREE.MathUtils.clamp(camPos.z, g.zMin + 0.6, g.zMax - 0.6);
      camPos.y = THREE.MathUtils.clamp(camPos.y, HOME_ESTATE_CONFIG.floorY + 0.9, g.ceilingY - 0.5);
      return true;
    }
    return false;
  }

  public getInteractionState(px: number, pz: number): EstateInteractionState | null {
    // 1. Garage Terminal Kiosk
    const termDist = Math.hypot(px - HOME_ESTATE_CONFIG.garageTerminalPos.x, pz - HOME_ESTATE_CONFIG.garageTerminalPos.z);
    if (termDist < 2.6 && this.isInsideGarage(px, pz)) {
      return {
        action: 'garage_terminal',
        promptText: 'Press E / GARAGE to Manage Personal Fleet',
      };
    }

    // 2. Wardrobe Closet (Inside House)
    const wardDist = Math.hypot(px - HOME_ESTATE_CONFIG.wardrobePos.x, pz - HOME_ESTATE_CONFIG.wardrobePos.z);
    if (wardDist < 2.4 && this.isInsideHouse(px, pz)) {
      return {
        action: 'wardrobe',
        promptText: 'Press E to Open Wardrobe & Customize Look',
      };
    }

    // 3. House <-> Garage Connecting Door
    const linkDist = Math.hypot(px - HOME_ESTATE_CONFIG.garageLinkDoor.x, pz - HOME_ESTATE_CONFIG.garageLinkDoor.z);
    if (linkDist < 2.45) {
      const goingToGarage = this.isInsideHouse(px, pz);
      return {
        action: 'garage_link_door',
        doorOpen: this.garageLinkDoorTargetOpen,
        promptText: this.garageLinkDoorTargetOpen
          ? goingToGarage
            ? 'Walk through to Garage (E to Close Door)'
            : 'Walk through to House (E to Close Door)'
          : goingToGarage
          ? 'Press E to Open Door to Personal Garage'
          : 'Press E to Open Door to House',
      };
    }

    // 4. Front Entrance Door (House <-> Exterior City)
    const frontDist = Math.hypot(px - HOME_ESTATE_CONFIG.frontDoor.x, pz - HOME_ESTATE_CONFIG.frontDoor.z);
    if (frontDist < 2.6) {
      const inside = this.isInsideHouse(px, pz);
      return {
        action: 'front_door',
        doorOpen: this.frontDoorTargetOpen,
        promptText: this.frontDoorTargetOpen
          ? inside
            ? 'Step Out to City (E to Close Front Door)'
            : 'Walk Inside House (E to Close Front Door)'
          : inside
          ? 'Press E to Open Front Door & Exit House'
          : 'Press E to Open Front Door & Enter House',
      };
    }

    // 5. Motorized Garage Bay Door (Manual override when on foot nearby)
    const bayDoorDist = Math.hypot(px - HOME_ESTATE_CONFIG.garageBayDoor.x, pz - HOME_ESTATE_CONFIG.garageBayDoor.z);
    if (bayDoorDist < 4.5) {
      return {
        action: 'garage_bay_door',
        doorOpen: this.garageBayDoorTargetOpen,
        promptText: this.garageBayDoorTargetOpen
          ? 'Press E to Close Garage Bay Door'
          : 'Press E to Open Garage Bay Door',
      };
    }

    // 6. Nearby parked car inside garage bay
    if (this.isInsideGarage(px, pz)) {
      const nearBayCar = this.getNearbyBayCar(px, pz);
      if (nearBayCar) {
        return {
          action: 'garage_car',
          bayIndex: nearBayCar.bayIndex,
          carId: nearBayCar.carId,
          carName: nearBayCar.carName,
          promptText: `Press F / ENTER to Drive ${nearBayCar.carName} · E for Garage Menu`,
        };
      }
    }

    return null;
  }

  public toggleDoor(kind: 'front_door' | 'garage_link_door' | 'garage_bay_door'): boolean {
    if (kind === 'front_door') {
      this.frontDoorTargetOpen = !this.frontDoorTargetOpen;
      this.frontDoorAutoCloseTimer = this.frontDoorTargetOpen ? 10 : 0;
      this.frontDoorManualCooldown = this.frontDoorTargetOpen ? 0 : 3.5;
      return this.frontDoorTargetOpen;
    }
    if (kind === 'garage_link_door') {
      this.garageLinkDoorTargetOpen = !this.garageLinkDoorTargetOpen;
      this.garageLinkDoorAutoCloseTimer = this.garageLinkDoorTargetOpen ? 10 : 0;
      this.garageLinkDoorManualCooldown = this.garageLinkDoorTargetOpen ? 0 : 3.5;
      return this.garageLinkDoorTargetOpen;
    }
    this.garageBayDoorManualHoldOpen = !this.garageBayDoorTargetOpen;
    this.garageBayDoorTargetOpen = this.garageBayDoorManualHoldOpen;
    return this.garageBayDoorTargetOpen;
  }

  public openAllTransitDoors(): void {
    this.frontDoorTargetOpen = true;
    this.frontDoorAutoCloseTimer = 8;
    this.garageLinkDoorTargetOpen = true;
    this.garageLinkDoorAutoCloseTimer = 8;
    this.garageBayDoorTargetOpen = true;
  }

  public resetDoorsForSpawn(): void {
    this.frontDoorTargetOpen = false;
    this.frontDoorOpenRatio = 0;
    this.frontDoorPivot.rotation.y = 0;
    this.garageLinkDoorTargetOpen = false;
    this.garageLinkDoorOpenRatio = 0;
    this.garageLinkDoorPivot.rotation.y = 0;
    this.garageBayDoorManualHoldOpen = null;
    this.garageBayDoorTargetOpen = false;
    this.garageBayDoorOpenRatio = 0;
    this.garageBayDoorGroup.position.y = HOME_ESTATE_CONFIG.floorY;
    this.garageBayDoorGroup.visible = true;
  }

  public update(
    dt: number,
    px: number,
    pz: number,
    carX: number,
    carZ: number,
    isDriving: boolean,
    isNightOrDusk: boolean
  ): void {
    const safeDt = Math.min(dt, 0.05);

    if (this.frontDoorManualCooldown > 0) {
      this.frontDoorManualCooldown = Math.max(0, this.frontDoorManualCooldown - safeDt);
    }
    if (this.garageLinkDoorManualCooldown > 0) {
      this.garageLinkDoorManualCooldown = Math.max(0, this.garageLinkDoorManualCooldown - safeDt);
    }

    // Gentle auto-open on very close foot approach + auto-close timer
    const fdDist = Math.hypot(px - HOME_ESTATE_CONFIG.frontDoor.x, pz - HOME_ESTATE_CONFIG.frontDoor.z);
    if (!isDriving && fdDist < 1.08 && this.frontDoorManualCooldown <= 0) {
      this.frontDoorTargetOpen = true;
      this.frontDoorAutoCloseTimer = 5.5;
    } else if (this.frontDoorTargetOpen && fdDist > 3.2) {
      this.frontDoorAutoCloseTimer -= safeDt;
      if (this.frontDoorAutoCloseTimer <= 0) {
        this.frontDoorTargetOpen = false;
      }
    }

    const gldDist = Math.hypot(px - HOME_ESTATE_CONFIG.garageLinkDoor.x, pz - HOME_ESTATE_CONFIG.garageLinkDoor.z);
    if (!isDriving && gldDist < 1.35 && this.garageLinkDoorManualCooldown <= 0) {
      this.garageLinkDoorTargetOpen = true;
      this.garageLinkDoorAutoCloseTimer = 5.5;
    } else if (this.garageLinkDoorTargetOpen && gldDist > 3.0) {
      this.garageLinkDoorAutoCloseTimer -= safeDt;
      if (this.garageLinkDoorAutoCloseTimer <= 0) {
        this.garageLinkDoorTargetOpen = false;
      }
    }

    // Garage Bay Door automatic sensor when driving near (-22, 115)
    const carBayDist = Math.hypot(carX - HOME_ESTATE_CONFIG.garageBayDoor.x, carZ - HOME_ESTATE_CONFIG.garageBayDoor.z);
    const footBayDist = Math.hypot(px - HOME_ESTATE_CONFIG.garageBayDoor.x, pz - HOME_ESTATE_CONFIG.garageBayDoor.z);
    if (isDriving) {
      if (carBayDist < 11.5 || this.isInsideGarage(carX, carZ)) {
        this.garageBayDoorTargetOpen = true;
        this.garageBayDoorManualHoldOpen = null;
      } else if (this.garageBayDoorManualHoldOpen === null) {
        this.garageBayDoorTargetOpen = false;
      }
    } else if (this.garageBayDoorManualHoldOpen === null) {
      this.garageBayDoorTargetOpen = footBayDist < 3.0;
    }

    // Animate doors smoothly
    this.frontDoorOpenRatio = THREE.MathUtils.damp(
      this.frontDoorOpenRatio,
      this.frontDoorTargetOpen ? 1 : 0,
      7.5,
      safeDt
    );
    this.frontDoorPivot.rotation.y = this.frontDoorOpenRatio * (Math.PI * 0.48);

    this.garageLinkDoorOpenRatio = THREE.MathUtils.damp(
      this.garageLinkDoorOpenRatio,
      this.garageLinkDoorTargetOpen ? 1 : 0,
      7.5,
      safeDt
    );
    this.garageLinkDoorPivot.rotation.y = -this.garageLinkDoorOpenRatio * (Math.PI * 0.48);

    this.garageBayDoorOpenRatio = THREE.MathUtils.damp(
      this.garageBayDoorOpenRatio,
      this.garageBayDoorTargetOpen ? 1 : 0,
      5.5,
      safeDt
    );
    const liftY = this.garageBayDoorOpenRatio * (HOME_ESTATE_CONFIG.garageBayDoor.height - 0.15);
    this.garageBayDoorGroup.position.y = HOME_ESTATE_CONFIG.floorY + liftY;
    this.garageBayDoorGroup.visible = this.garageBayDoorOpenRatio < 0.96;

    // Lazy-build garage bay vehicle rigs only when player approaches garage bay/link or enters garage
    const distToEstate = Math.hypot(px + 35, pz - 105);
    const inHouse = this.isInsideHouse(px, pz);
    const inGarage = this.isInsideGarage(px, pz);
    const linkOpen = this.garageLinkDoorOpenRatio >= 0.04 || this.garageLinkDoorTargetOpen;
    const bayOpen = this.garageBayDoorOpenRatio >= 0.04 || this.garageBayDoorTargetOpen;

    if (!this.garageCarsBuilt && (inGarage || linkOpen || bayOpen || (!inHouse && footBayDist < 16))) {
      this.ensureGarageCarsBuilt(1);
    }

    // Distance & room-occlusion culling for interior furniture and garage showroom cars
    const nearEstate = distToEstate < 95;
    const frontDoorOpen = this.frontDoorOpenRatio >= 0.06 || this.frontDoorTargetOpen;
    this.houseInteriorGroup.visible =
      nearEstate && (inHouse || (inGarage && linkOpen) || (!inGarage && (frontDoorOpen || distToEstate < 22)));
    this.garageInteriorGroup.visible =
      nearEstate && (inGarage || linkOpen || bayOpen);
    this.garageCarsGroup.visible = nearEstate && (inGarage || linkOpen || bayOpen);

    // Spin favorite diamond icons gently above favorite bays (only when visible)
    if (this.garageInteriorGroup.visible) {
      const starAngle = performance.now() * 0.0018;
      for (let i = 0; i < this.bayDisplays.length; i++) {
        if (this.bayDisplays[i].favStarMesh.visible) {
          this.bayDisplays[i].favStarMesh.rotation.y = starAngle + i * 0.4;
        }
      }
    }

    // Intensity-modulated interior lights (keep .visible = true permanently to avoid NUM_POINT_LIGHTS shader recompiles)
    const activeNear = distToEstate < 36;
    const houseLit = activeNear && (inHouse || linkOpen || (!inGarage && isNightOrDusk));
    this.housePointLight.intensity = houseLit
      ? inHouse
        ? 2.2
        : isNightOrDusk
        ? 1.5
        : 0.7
      : 0;

    const garageLit = activeNear && (inGarage || linkOpen || bayOpen);
    this.garagePointLight.intensity = garageLit ? (inGarage ? 2.6 : 1.1) : 0;

    const porchLit =
      activeNear && ((!inHouse && !inGarage) || this.frontDoorOpenRatio >= 0.02) && isNightOrDusk;
    this.porchPointLight.intensity = porchLit ? 1.8 : 0;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public setAllVisibleForCompile(force: boolean): void {
    if (force) {
      if (!this.compileVisibilityBackup) {
        this.compileVisibilityBackup = {
          root: this.root.visible,
          house: this.houseInteriorGroup.visible,
          garage: this.garageInteriorGroup.visible,
          cars: this.garageCarsGroup.visible,
          bayDoor: this.garageBayDoorGroup.visible,
          favStars: this.bayDisplays.map((b) => b.favStarMesh.visible),
        };
      }
      this.root.visible = true;
      this.houseInteriorGroup.visible = true;
      this.garageInteriorGroup.visible = true;
      this.garageCarsGroup.visible = true;
      this.garageBayDoorGroup.visible = true;
      for (let i = 0; i < this.bayDisplays.length; i++) {
        this.bayDisplays[i].favStarMesh.visible = true;
      }
    } else if (this.compileVisibilityBackup) {
      const b = this.compileVisibilityBackup;
      this.root.visible = b.root;
      this.houseInteriorGroup.visible = b.house;
      this.garageInteriorGroup.visible = b.garage;
      this.garageCarsGroup.visible = b.cars;
      this.garageBayDoorGroup.visible = b.bayDoor;
      for (let i = 0; i < this.bayDisplays.length; i++) {
        this.bayDisplays[i].favStarMesh.visible = b.favStars[i] ?? false;
      }
      this.compileVisibilityBackup = null;
    }
  }

  public getBayVehicleCounts(): { builtCount: number; visibleCount: number } {
    let builtCount = 0;
    for (let i = 0; i < this.bayDisplays.length; i++) {
      if (this.bayDisplays[i].rig) builtCount++;
    }
    const visibleCount = this.root.visible && this.garageCarsGroup.visible ? builtCount : 0;
    return { builtCount, visibleCount };
  }

  public dispose(): void {
    for (const entry of this.bayDisplays) {
      if (entry.rig) {
        this.garageCarsGroup.remove(entry.rig.root);
        entry.rig.dispose();
        entry.rig = null;
      }
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
