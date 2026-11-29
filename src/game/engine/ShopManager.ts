import * as THREE from 'three';
import { SHOP_DEFINITIONS } from '../data/shops';
import { WEAPON_ORDER } from '../data/weapons';
import { getGroundHeight } from '../data/worldMap';
import { StaticCollider } from '../physics/VehiclePhysics';
import { ShopDefinition, ShopInteractionState, ShopKind } from '../types';
import { buildWeaponMesh } from './WeaponModels';

interface ShopKeeperRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  waveBoost: number;
}

interface ShopInstance {
  def: ShopDefinition;
  groundY: number;
  floorTopY: number;
  root: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  barberPoleRotor: THREE.Group | null;
  doorOpenRatio: number; // 0 = closed, 1 = open
  doorTargetOpen: boolean;
  doorWorldX: number;
  doorWorldZ: number;
  counterWorldX: number;
  counterWorldZ: number;
  doorCollider: StaticCollider;
  interiorGroup: THREE.Group;
  keeper: ShopKeeperRig;
  cosYaw: number;
  sinYaw: number;
  autoCloseTimer: number;
  manualCloseCooldown: number;
}

function createInteriorFloorTexture(
  style: ShopDefinition['floorStyle'],
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (style === 'checkered') {
    const sq = 64;
    for (let y = 0; y < 256; y += sq) {
      for (let x = 0; x < 256; x += sq) {
        const even = ((x / sq + y / sq) & 1) === 0;
        ctx.fillStyle = even ? '#e2e8f0' : '#334155';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += sq) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else if (style === 'wood') {
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? '#6e4e3d' : '#53392c';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = 'rgba(20,12,8,0.35)';
      ctx.fillRect(0, y + 30, 256, 2);
      const offset = ((y / 32) % 2) * 128;
      ctx.fillRect((offset + 128) % 256, y, 2, 32);
    }
  } else {
    // Concrete showroom epoxy floor
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(0, 122, 256, 12);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createStoreSignTexture(shop: ShopDefinition): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = shop.accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = shop.accentColor;
  ctx.fillRect(22, 22, 10, 84);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(shop.name, 48, 52);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(shop.tagline.toUpperCase(), 48, 92);

  ctx.fillStyle = shop.accentColor;
  ctx.fillRect(422, 24, 68, 28);
  ctx.fillStyle = '#090d16';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OPEN', 456, 39);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPriceBoardTexture(shop: ShopDefinition): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = shop.accentColor;
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 500, 244);

  ctx.fillStyle = shop.accentColor;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(
    shop.kind === 'weapon_shop'
      ? `${shop.name} · ARMORY`
      : shop.kind === 'barber'
      ? `${shop.name} · STYLES`
      : shop.kind === 'apparel'
      ? `${shop.name} · STUDIO`
      : shop.kind === 'civic'
      ? `${shop.name} · DESK`
      : `${shop.name} · MENU`,
    24,
    40
  );

  ctx.font = '600 20px sans-serif';
  if (shop.kind === 'weapon_shop') {
    const entries = [
      ['VX-9 Tactical Pistol', '2,500 CR'],
      ['M880 Breacher Shotgun', '6,500 CR'],
      ['AR-47 Apex Carbine', '11,500 CR'],
      ['LSR-50 Recon Sniper', '16,000 CR'],
    ];
    entries.forEach(([label, price], idx) => {
      const y = 84 + idx * 40;
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.fillText(label, 24, y);
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'right';
      ctx.fillText(price, 484, y);
    });
  } else {
    shop.items.slice(0, 4).forEach((item, idx) => {
      const y = 84 + idx * 40;
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.fillText(item.name, 24, y);
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'right';
      ctx.fillText(item.price === 0 ? 'FREE' : `${item.price.toLocaleString()} CR`, 484, y);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ShopManager {
  public readonly root = new THREE.Group();
  private shops: ShopInstance[] = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private unitBoxGeo: THREE.BoxGeometry;
  private unitCylGeo: THREE.CylinderGeometry;
  private sharedInteriorLight: THREE.PointLight;

  constructor(scene: THREE.Scene, colliders: StaticCollider[]) {
    this.unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.unitCylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    this.disposables.push(this.unitBoxGeo, this.unitCylGeo);

    this.sharedInteriorLight = new THREE.PointLight(0xfff1d6, 0, 20, 2);
    this.sharedInteriorLight.castShadow = false;
    this.sharedInteriorLight.visible = true;
    scene.add(this.sharedInteriorLight);

    for (const def of SHOP_DEFINITIONS) {
      const instance = this.buildShopInstance(def, colliders);
      this.shops.push(instance);
      this.root.add(instance.root);
    }
    scene.add(this.root);
  }

  public setAllInteriorsVisibleForCompile(visible: boolean) {
    for (const s of this.shops) {
      s.interiorGroup.visible = visible;
    }
  }

  private toWorld(def: ShopDefinition, cosY: number, sinY: number, lx: number, lz: number) {
    return {
      x: def.x + lx * cosY + lz * sinY,
      z: def.z - lx * sinY + lz * cosY,
    };
  }

  private toLocal(inst: ShopInstance, wx: number, wz: number) {
    const dx = wx - inst.def.x;
    const dz = wz - inst.def.z;
    return {
      lx: dx * inst.cosYaw - dz * inst.sinYaw,
      lz: dx * inst.sinYaw + dz * inst.cosYaw,
    };
  }

  private buildShopInstance(def: ShopDefinition, colliders: StaticCollider[]): ShopInstance {
    const groundY = getGroundHeight(def.x, def.z);
    const floorTopY = groundY + 0.08;
    const cosYaw = Math.cos(def.yaw);
    const sinYaw = Math.sin(def.yaw);
    const W = def.width;
    const D = def.depth;
    const H = def.height;
    const wallT = 0.36;

    const shopRoot = new THREE.Group();
    shopRoot.position.set(def.x, groundY, def.z);
    shopRoot.rotation.y = def.yaw;

    const accentMat = new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: def.accentColor,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.25,
    });
    const extWallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.12,
    });
    const intWallMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.85,
      metalness: 0.04,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.55,
    });
    const metalFrameMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.82,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.28,
      roughness: 0.06,
      metalness: 0.15,
      depthWrite: false,
    });
    const floorTex = createInteriorFloorTexture(def.floorStyle, def.accentColor);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.55,
      metalness: 0.08,
    });
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.9,
    });
    const lightBarMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff7ed,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    const counterWoodMat = new THREE.MeshStandardMaterial({
      color: def.floorStyle === 'concrete' ? 0x334155 : 0x7c4a2d,
      roughness: 0.65,
      metalness: 0.1,
    });
    const counterTopMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.15,
    });
    const shelfMetalMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.45,
      metalness: 0.55,
    });
    const patioMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.88,
      metalness: 0.05,
    });

    const signTex = createStoreSignTexture(def);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.72,
      roughness: 0.3,
    });
    const boardTex = createPriceBoardTexture(def);
    const boardMat = new THREE.MeshStandardMaterial({
      map: boardTex,
      emissive: 0xffffff,
      emissiveMap: boardTex,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });

    this.disposables.push(
      accentMat,
      extWallMat,
      intWallMat,
      trimMat,
      metalFrameMat,
      glassMat,
      floorTex,
      floorMat,
      ceilingMat,
      lightBarMat,
      counterWoodMat,
      counterTopMat,
      shelfMetalMat,
      patioMat,
      signTex,
      signMat,
      boardTex,
      boardMat
    );

    const addBox = (
      parent: THREE.Object3D,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      skipAO = false
    ) => {
      const m = new THREE.Mesh(this.unitBoxGeo, mat);
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      if (skipAO) m.userData.skipAO = true;
      parent.add(m);
      return m;
    };

    // Interior group (distance-culled beyond 48m so distant closed shops only render their exterior shell)
    const interiorGroup = new THREE.Group();
    interiorGroup.visible = false;
    shopRoot.add(interiorGroup);

    // 1. Exterior Sidewalk Welcome Apron + Interior Floor Slab (top at y = +0.08)
    addBox(shopRoot, floorMat, 0, 0.04, 0, W, 0.08, D);
    addBox(shopRoot, patioMat, 0, 0.03, D * 0.5 + 2.2, W + 1.4, 0.06, 4.4);
    addBox(shopRoot, accentMat, 0, 0.085, D * 0.5 - 0.15, 3.2, 0.012, 1.0); // Entrance threshold mat

    // 2. Ceiling & Roof Parapet
    addBox(shopRoot, ceilingMat, 0, H - 0.15, 0, W, 0.3, D);
    addBox(shopRoot, trimMat, 0, H + 0.25, 0, W + 0.6, 0.5, D + 0.6);

    // Interior Emissive Ceiling Light Strips
    [-3.2, 3.2].forEach((lx) => {
      addBox(interiorGroup, lightBarMat, lx, H - 0.33, -0.4, 0.45, 0.06, D * 0.68);
    });

    // 3. Solid Back Wall & Side Walls (Exterior shell + clean Interior wall)
    addBox(shopRoot, extWallMat, 0, H * 0.5, -D * 0.5, W + wallT, H, wallT);
    addBox(interiorGroup, intWallMat, 0, H * 0.5, -D * 0.5 + 0.2, W - 0.3, H - 0.3, 0.08);
    addBox(shopRoot, extWallMat, -W * 0.5, H * 0.5, 0, wallT, H, D);
    addBox(interiorGroup, intWallMat, -W * 0.5 + 0.2, H * 0.5, 0, 0.08, H - 0.3, D - 0.3);
    addBox(shopRoot, extWallMat, W * 0.5, H * 0.5, 0, wallT, H, D);
    addBox(interiorGroup, intWallMat, W * 0.5 - 0.2, H * 0.5, 0, 0.08, H - 0.3, D - 0.3);

    // Interior wall accent stripes
    addBox(interiorGroup, accentMat, 0, 2.35, -D * 0.5 + 0.26, W - 0.8, 0.14, 0.04);
    addBox(interiorGroup, accentMat, -W * 0.5 + 0.26, 2.35, 0, 0.04, 0.14, D - 0.8);
    addBox(interiorGroup, accentMat, W * 0.5 - 0.26, 2.35, 0, 0.04, 0.14, D - 0.8);

    // 4. Storefront Wall with Large Glass Display Windows & 3.4m Central Doorway
    const doorHalfW = 1.72;
    const wingW = W * 0.5 - doorHalfW;
    [-1, 1].forEach((side) => {
      const wingCenterX = side * (doorHalfW + wingW * 0.5);
      // Lower storefront knee wall
      addBox(shopRoot, extWallMat, wingCenterX, 0.45, D * 0.5, wingW, 0.9, wallT);
      // Upper header wall above glass
      addBox(shopRoot, extWallMat, wingCenterX, H - 0.9, D * 0.5, wingW, 1.8, wallT);
      // Window glass pane & metallic mullions
      addBox(shopRoot, glassMat, wingCenterX, 2.05, D * 0.5, wingW - 0.35, 2.3, 0.08, true);
      addBox(shopRoot, metalFrameMat, side * doorHalfW, 1.7, D * 0.5, 0.14, 3.2, wallT + 0.08);
    });
    // Header lintel above central doorway (y = 2.95..H)
    addBox(shopRoot, extWallMat, 0, 3.95, D * 0.5, doorHalfW * 2 + 0.2, H - 2.9, wallT);
    addBox(shopRoot, metalFrameMat, 0, 2.98, D * 0.5, doorHalfW * 2 + 0.2, 0.12, wallT + 0.08);

    // Exterior Awning Canopy + Illuminated Neon Store Sign
    addBox(shopRoot, trimMat, 0, 3.42, D * 0.5 + 1.05, W * 0.72, 0.26, 2.1);
    addBox(shopRoot, accentMat, 0, 3.3, D * 0.5 + 2.08, W * 0.72, 0.08, 0.08);
    const signMesh = addBox(shopRoot, signMat, 0, 4.32, D * 0.5 + 0.3, 8.8, 1.55, 0.18);
    signMesh.userData.skipAO = true;

    // 5. Interactive Double Glass Doors (pivoting outward cleanly!)
    const doorHeight = 2.84;
    const panelW = doorHalfW - 0.08;
    const buildDoorLeaf = (hingeSign: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(hingeSign * (doorHalfW - 0.06), 0.08, D * 0.5);
      const centerOffset = -hingeSign * (panelW * 0.5);
      // Perimeter aluminum stile/rail frame + glass center + push handle
      addBox(pivot, metalFrameMat, centerOffset, doorHeight - 0.07, 0, panelW, 0.14, 0.09);
      addBox(pivot, metalFrameMat, centerOffset, 0.09, 0, panelW, 0.18, 0.09);
      addBox(pivot, metalFrameMat, hingeSign * -0.05, doorHeight * 0.5, 0, 0.1, doorHeight, 0.09);
      addBox(pivot, metalFrameMat, -hingeSign * (panelW - 0.05), doorHeight * 0.5, 0, 0.1, doorHeight, 0.09);
      addBox(pivot, glassMat, centerOffset, doorHeight * 0.5, 0, panelW - 0.2, doorHeight - 0.32, 0.04, true);
      // Chrome push handle bar on inside & outside
      const handleX = -hingeSign * (panelW - 0.28);
      addBox(pivot, metalFrameMat, handleX, 1.12, 0.1, 0.06, 0.52, 0.08);
      addBox(pivot, metalFrameMat, handleX, 1.12, -0.1, 0.06, 0.52, 0.08);
      addBox(pivot, accentMat, centerOffset, 1.45, 0.03, panelW * 0.55, 0.06, 0.04);
      shopRoot.add(pivot);
      return pivot;
    };
    const leftDoorPivot = buildDoorLeaf(-1);
    const rightDoorPivot = buildDoorLeaf(1);

    // 6. Detailed Interior: Checkout Counter + POS Register + Wall Menu Board
    const counterZ = -3.35;
    addBox(interiorGroup, counterWoodMat, 0, 0.56, counterZ, 5.4, 0.96, 1.05);
    addBox(interiorGroup, counterTopMat, 0, 1.08, counterZ, 5.6, 0.09, 1.18);
    addBox(interiorGroup, accentMat, 0, 0.56, counterZ + 0.54, 5.2, 0.14, 0.03);
    // POS Terminal & Monitor
    addBox(interiorGroup, trimMat, -0.9, 1.24, counterZ + 0.1, 0.52, 0.24, 0.38);
    addBox(interiorGroup, trimMat, -0.9, 1.5, counterZ + 0.06, 0.46, 0.34, 0.08);
    addBox(interiorGroup, accentMat, -0.9, 1.5, counterZ + 0.11, 0.4, 0.26, 0.02);
    // Counter display stand & card reader
    addBox(interiorGroup, trimMat, 1.1, 1.2, counterZ + 0.12, 0.32, 0.16, 0.24);
    addBox(interiorGroup, boardMat, 0, 3.05, -D * 0.5 + 0.28, 5.2, 2.2, 0.08);

    // 7. Interior Shelving / Weapon Racks / Lounge Booths
    if (def.kind === 'weapon_shop') {
      const gunBackingMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.5,
        metalness: 0.4,
      });
      const crateMat = new THREE.MeshStandardMaterial({
        color: 0x365314,
        roughness: 0.72,
        metalness: 0.18,
      });
      this.disposables.push(gunBackingMat, crateMat);

      // Left & right illuminated tactical gun pegboards with real 3D weapon models mounted
      [-1, 1].forEach((side, sideIdx) => {
        const wallX = side * (W * 0.5 - 0.55);
        addBox(interiorGroup, gunBackingMat, wallX, 1.85, -0.35, 0.14, 2.35, 6.4);
        addBox(interiorGroup, accentMat, wallX - side * 0.08, 2.95, -0.35, 0.04, 0.08, 6.2);
        WEAPON_ORDER.forEach((wId, wIdx) => {
          const built = buildWeaponMesh(wId);
          this.disposables.push(built);
          built.group.position.set(wallX - side * 0.24, 2.35 - (wIdx % 2) * 0.85, -2.2 + wIdx * 1.35);
          built.group.rotation.y = sideIdx === 0 ? 0 : Math.PI;
          built.group.scale.setScalar(1.45);
          interiorGroup.add(built.group);
        });
      });

      // Counter glass showcase + featured assault rifle inside glass case
      addBox(interiorGroup, glassMat, 0, 1.38, counterZ + 0.15, 2.2, 0.45, 0.72, true);
      const showcaseWeapon = buildWeaponMesh('assault_rifle');
      this.disposables.push(showcaseWeapon);
      showcaseWeapon.group.position.set(0, 1.32, counterZ + 0.15);
      showcaseWeapon.group.rotation.y = Math.PI * 0.5;
      showcaseWeapon.group.scale.setScalar(1.3);
      interiorGroup.add(showcaseWeapon.group);

      // Tactical ammo crates on floor flanks
      [-4.1, 4.1].forEach((cx) => {
        addBox(interiorGroup, crateMat, cx, 0.35, 1.1, 1.1, 0.55, 0.8);
        addBox(interiorGroup, crateMat, cx, 0.84, 1.1, 0.92, 0.44, 0.68);
        addBox(interiorGroup, accentMat, cx, 0.84, 1.45, 0.6, 0.08, 0.04);
      });
    } else if (def.kind === 'safehouse') {
      const leatherMat = new THREE.MeshStandardMaterial({
        color: 0x3b0764,
        roughness: 0.48,
        metalness: 0.12,
      });
      const tableMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.32,
        metalness: 0.45,
      });
      this.disposables.push(leatherMat, tableMat);

      // VIP Lounge seating booths & coffee tables along left/right flanks
      [-4.2, 4.2].forEach((bx) => {
        addBox(interiorGroup, leatherMat, bx, 0.32, -0.4, 1.3, 0.48, 3.2);
        addBox(interiorGroup, leatherMat, bx + (bx < 0 ? -0.45 : 0.45), 0.78, -0.4, 0.34, 0.65, 3.2);
        addBox(interiorGroup, tableMat, bx + (bx < 0 ? 1.1 : -1.1), 0.42, -0.4, 0.78, 0.08, 2.2);
        addBox(interiorGroup, accentMat, bx + (bx < 0 ? 1.1 : -1.1), 0.47, -0.4, 0.32, 0.03, 1.4);
      });
      // Espresso bar machine on counter
      addBox(interiorGroup, metalFrameMat, 1.5, 1.38, counterZ - 0.1, 0.72, 0.54, 0.52);
      addBox(interiorGroup, accentMat, 1.5, 1.66, counterZ - 0.1, 0.68, 0.06, 0.48);
    } else if (def.kind === 'civic') {
      const benchCushionMat = new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        roughness: 0.58,
        metalness: 0.12,
      });
      const deskScreenMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      });
      this.disposables.push(benchCushionMat, deskScreenMat);

      // Precinct waiting benches & dispatch monitors on flanks
      [-4.6, 4.6].forEach((bx) => {
        addBox(interiorGroup, shelfMetalMat, bx, 0.22, 0.2, 1.15, 0.24, 3.6);
        addBox(interiorGroup, benchCushionMat, bx, 0.42, 0.2, 1.05, 0.16, 3.5);
        addBox(interiorGroup, benchCushionMat, bx + (bx < 0 ? -0.44 : 0.44), 0.78, 0.2, 0.2, 0.62, 3.5);
      });
      // Wall dispatch display panels & reception glass partition above counter
      addBox(interiorGroup, glassMat, 0, 1.62, counterZ + 0.42, 4.8, 0.92, 0.06, true);
      addBox(interiorGroup, metalFrameMat, -2.4, 1.62, counterZ + 0.42, 0.08, 0.96, 0.08);
      addBox(interiorGroup, metalFrameMat, 2.4, 1.62, counterZ + 0.42, 0.08, 0.96, 0.08);
      [-5.2, 5.2].forEach((wx) => {
        addBox(interiorGroup, trimMat, wx, 2.05, -0.4, 0.1, 1.5, 4.4);
        addBox(interiorGroup, deskScreenMat, wx + (wx < 0 ? 0.07 : -0.07), 2.05, -0.4, 0.04, 1.15, 3.8);
      });
    } else if (def.kind === 'apparel') {
      const rackColors = [0xd97706, 0xf8fafc, 0x0284c7, 0xdc2626, 0x059669, 0x1e293b];
      const rackMats = rackColors.map((hex) => {
        const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.52, metalness: 0.08 });
        this.disposables.push(m);
        return m;
      });
      const mannequinMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.1 });
      const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.08, metalness: 0.92 });
      this.disposables.push(mannequinMat, mirrorMat);

      // Hanging Clothing Racks along both side walls
      [-1, 1].forEach((side, sideIdx) => {
        const rx = side * (W * 0.5 - 1.15);
        addBox(interiorGroup, shelfMetalMat, rx, 0.95, -2.9, 0.08, 1.75, 0.08);
        addBox(interiorGroup, shelfMetalMat, rx, 0.95, 1.5, 0.08, 1.75, 0.08);
        addBox(interiorGroup, shelfMetalMat, rx, 1.82, -0.7, 0.08, 0.08, 4.5);
        for (let i = 0; i < 6; i++) {
          const shirtZ = -2.35 + i * 0.66;
          const m = rackMats[(i + sideIdx * 2) % rackMats.length];
          addBox(interiorGroup, m, rx, 1.32, shirtZ, 0.42, 0.72, 0.14);
        }
      });

      // Full-length fitting mirrors on back flanks
      [-4.6, 4.6].forEach((mx) => {
        addBox(interiorGroup, metalFrameMat, mx, 1.5, -D * 0.5 + 0.25, 1.45, 2.35, 0.08);
        addBox(interiorGroup, mirrorMat, mx, 1.5, -D * 0.5 + 0.29, 1.25, 2.15, 0.04);
      });

      // Twin Front Display Mannequins on illuminated pedestals
      [-3.85, 3.85].forEach((mx, idx) => {
        addBox(interiorGroup, trimMat, mx, 0.2, 2.9, 1.05, 0.26, 1.05);
        addBox(interiorGroup, accentMat, mx, 0.34, 2.9, 0.98, 0.04, 0.98);
        const outfitM = rackMats[idx === 0 ? 3 : 2];
        addBox(interiorGroup, rackMats[5], mx, 0.78, 2.9, 0.34, 0.78, 0.22); // trousers
        addBox(interiorGroup, outfitM, mx, 1.38, 2.9, 0.42, 0.48, 0.24); // jacket
        addBox(interiorGroup, mannequinMat, mx, 1.76, 2.9, 0.2, 0.22, 0.2); // head
      });

      // Center Shoe Display Table
      addBox(interiorGroup, shelfMetalMat, -3.7, 0.48, -0.2, 1.0, 0.78, 2.4);
      addBox(interiorGroup, accentMat, -3.7, 0.89, -0.2, 1.04, 0.05, 2.44);
      [-0.8, 0, 0.8].forEach((sz, idx) => {
        addBox(interiorGroup, rackMats[(idx + 1) % rackMats.length], -3.7, 0.98, -0.2 + sz, 0.26, 0.13, 0.34);
      });
    } else if (def.kind === 'barber') {
      const chairLeatherMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.42,
        metalness: 0.18,
      });
      const vanityMirrorMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.06,
        metalness: 0.95,
      });
      const tonicMat = new THREE.MeshStandardMaterial({
        color: 0xec4899,
        roughness: 0.25,
        metalness: 0.2,
      });
      this.disposables.push(chairLeatherMat, vanityMirrorMat, tonicMat);

      // Side Wall Vanity Mirrors & Grooming Stations
      [-1, 1].forEach((side) => {
        const wallX = side * (W * 0.5 - 0.34);
        const mirrorX = side * (W * 0.5 - 0.24);
        [-1.3, 1.3].forEach((sz) => {
          addBox(interiorGroup, metalFrameMat, mirrorX, 1.65, sz, 0.08, 1.65, 1.45);
          addBox(interiorGroup, vanityMirrorMat, mirrorX - side * 0.04, 1.65, sz, 0.03, 1.45, 1.25);
          addBox(interiorGroup, accentMat, mirrorX - side * 0.05, 2.52, sz, 0.08, 0.08, 1.45);
          addBox(interiorGroup, counterWoodMat, wallX - side * 0.36, 0.82, sz, 0.65, 0.1, 1.55);
          // Hydraulic Barber Chair in front of station
          const cx = side * 3.85;
          const base = new THREE.Mesh(this.unitCylGeo, metalFrameMat);
          base.position.set(cx, 0.16, sz);
          base.scale.set(0.75, 0.12, 0.75);
          const stem = new THREE.Mesh(this.unitCylGeo, metalFrameMat);
          stem.position.set(cx, 0.38, sz);
          stem.scale.set(0.18, 0.38, 0.18);
          interiorGroup.add(base, stem);
          addBox(interiorGroup, chairLeatherMat, cx, 0.62, sz, 0.72, 0.18, 0.74);
          addBox(interiorGroup, chairLeatherMat, cx - side * 0.32, 1.02, sz, 0.18, 0.72, 0.72);
          addBox(interiorGroup, accentMat, cx - side * 0.34, 1.44, sz, 0.14, 0.2, 0.34);
        });
        // Styling tonic bottles on ledges
        addBox(interiorGroup, tonicMat, wallX - side * 0.3, 0.98, -1.5, 0.14, 0.22, 0.14);
        addBox(interiorGroup, tonicMat, wallX - side * 0.3, 0.98, 1.1, 0.14, 0.22, 0.14);
      });
    } else {
      const itemColors =
        def.id === 'solis_minimart'
          ? [0xef4444, 0x10b981, 0x38bdf8, 0xf59e0b, 0xa855f7]
          : def.id === 'apex_auto_supply'
          ? [0xf59e0b, 0x0ea5e9, 0xef4444, 0x64748b, 0xeab308]
          : [0xd97706, 0x1e293b, 0xdc2626, 0x0284c7, 0xe2e8f0];
      const productMats = itemColors.map((hex) => {
        const m = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.38,
          metalness: 0.22,
        });
        this.disposables.push(m);
        return m;
      });

      const buildShelfUnit = (sx: number, sz: number, lenX: number, lenZ: number, horiz: boolean) => {
        addBox(interiorGroup, shelfMetalMat, sx, 0.16, sz, lenX, 0.16, lenZ);
        const levels = [0.65, 1.18, 1.7, 2.2];
        levels.forEach((ly, lvlIdx) => {
          addBox(interiorGroup, shelfMetalMat, sx, ly, sz, lenX, 0.06, lenZ);
          const span = horiz ? lenX : lenZ;
          const count = Math.max(3, Math.floor(span / 0.52));
          for (let i = 0; i < count; i++) {
            const offset = -span * 0.42 + (i / Math.max(1, count - 1)) * (span * 0.84);
            const px = horiz ? sx + offset : sx;
            const pz = horiz ? sz : sz + offset;
            const mat = productMats[(i + lvlIdx) % productMats.length];
            const itemH = 0.24 + ((i + lvlIdx) % 3) * 0.06;
            if ((i + lvlIdx) % 2 === 0 && def.id !== 'horizon_apparel') {
              const bottle = new THREE.Mesh(this.unitCylGeo, mat);
              bottle.position.set(px, ly + 0.03 + itemH * 0.5, pz);
              bottle.scale.set(0.22, itemH, 0.22);
              interiorGroup.add(bottle);
            } else {
              addBox(interiorGroup, mat, px, ly + 0.03 + itemH * 0.5, pz, 0.26, itemH, 0.26);
            }
          }
        });
        const endOffX = horiz ? lenX * 0.48 : 0;
        const endOffZ = horiz ? 0 : lenZ * 0.48;
        addBox(interiorGroup, shelfMetalMat, sx - endOffX, 1.25, sz - endOffZ, 0.1, 2.35, 0.1);
        addBox(interiorGroup, shelfMetalMat, sx + endOffX, 1.25, sz + endOffZ, 0.1, 2.35, 0.1);
      };

      buildShelfUnit(-W * 0.5 + 0.72, -0.5, 0.8, 6.2, false);
      buildShelfUnit(W * 0.5 - 0.72, -0.5, 0.8, 6.2, false);
      buildShelfUnit(-4.0, 0.75, 1.1, 3.6, false);
      buildShelfUnit(4.0, 0.75, 1.1, 3.6, false);
    }

    // 7B. Signature Exterior Spinning Barber Pole for Barber Shops
    let barberPoleRotor: THREE.Group | null = null;
    if (def.kind === 'barber') {
      const poleRedMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const poleWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xffffff,
        emissiveIntensity: 0.25,
        roughness: 0.25,
      });
      const poleBlueMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      this.disposables.push(poleRedMat, poleWhiteMat, poleBlueMat);

      const poleGroup = new THREE.Group();
      poleGroup.position.set(-2.35, 1.95, D * 0.5 + 0.28);
      // Chrome top & bottom wall brackets
      addBox(poleGroup, metalFrameMat, 0, 0.58, -0.1, 0.26, 0.12, 0.32);
      addBox(poleGroup, metalFrameMat, 0, -0.58, -0.1, 0.26, 0.12, 0.32);

      barberPoleRotor = new THREE.Group();
      const stripes = [poleRedMat, poleWhiteMat, poleBlueMat];
      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(this.unitCylGeo, stripes[i % 3]);
        ring.position.y = -0.42 + i * 0.168;
        ring.scale.set(0.22, 0.17, 0.22);
        barberPoleRotor.add(ring);
      }
      // Subtle vertical accent rib so rotation is visible
      addBox(barberPoleRotor, poleWhiteMat, 0.11, 0, 0, 0.04, 1.0, 0.04);
      addBox(barberPoleRotor, poleRedMat, -0.11, 0, 0, 0.04, 1.0, 0.04);
      poleGroup.add(barberPoleRotor);
      shopRoot.add(poleGroup);
    }

    // 8. Animated Shopkeeper behind Counter
    const keeper = this.buildShopkeeper(def.keeperShirtColor);
    keeper.root.position.set(0.35, 0.08, counterZ - 1.25);
    interiorGroup.add(keeper.root);

    // 9. Register Accurate Perimeter Walls, Shelves, Counter & Dynamic Door Collider
    const pushLocalCollider = (lx: number, lz: number, radius: number) => {
      const wPos = this.toWorld(def, cosYaw, sinYaw, lx, lz);
      colliders.push({ x: wPos.x, z: wPos.z, radius });
    };

    // Back wall (-Z)
    for (let lx = -W * 0.5 + 0.5; lx <= W * 0.5 - 0.5; lx += 1.6) {
      pushLocalCollider(lx, -D * 0.5, 0.72);
    }
    // Side walls (-X, +X)
    for (let lz = -D * 0.5 + 0.8; lz <= D * 0.5 - 0.8; lz += 1.6) {
      pushLocalCollider(-W * 0.5, lz, 0.72);
      pushLocalCollider(W * 0.5, lz, 0.72);
    }
    // Front walls flanking doorway (leave lx in [-1.85, +1.85] completely clear!)
    for (let lx = -W * 0.5 + 0.5; lx <= -2.1; lx += 1.35) {
      pushLocalCollider(lx, D * 0.5, 0.65);
    }
    for (let lx = 2.1; lx <= W * 0.5 - 0.5; lx += 1.35) {
      pushLocalCollider(lx, D * 0.5, 0.65);
    }
    // Checkout counter colliders
    for (let lx = -2.3; lx <= 2.3; lx += 1.15) {
      pushLocalCollider(lx, counterZ, 0.62);
    }
    // Two interior island shelf / chair colliders
    [-1.4, -0.3, 0.8, 1.9, 2.7].forEach((offset, idx) => {
      if (idx < 3) {
        pushLocalCollider(-4.0, -0.5 + offset, 0.62);
        pushLocalCollider(4.0, -0.5 + offset, 0.62);
      }
    });

    const doorWorld = this.toWorld(def, cosYaw, sinYaw, 0, D * 0.5);
    const counterWorld = this.toWorld(def, cosYaw, sinYaw, 0, counterZ + 1.35);
    const doorCollider: StaticCollider = {
      x: doorWorld.x,
      z: doorWorld.z,
      radius: 1.35,
    };
    colliders.push(doorCollider);

    return {
      def,
      groundY,
      floorTopY,
      root: shopRoot,
      leftDoorPivot,
      rightDoorPivot,
      barberPoleRotor,
      doorOpenRatio: 0,
      doorTargetOpen: false,
      doorWorldX: doorWorld.x,
      doorWorldZ: doorWorld.z,
      counterWorldX: counterWorld.x,
      counterWorldZ: counterWorld.z,
      doorCollider,
      interiorGroup,
      keeper,
      cosYaw,
      sinYaw,
      autoCloseTimer: 0,
      manualCloseCooldown: 0,
    };
  }

  private buildShopkeeper(shirtHex: string): ShopKeeperRig {
    const root = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8a47f, roughness: 0.72 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    this.disposables.push(skinMat, shirtMat, apronMat, hairMat);

    const torso = new THREE.Group();
    torso.position.y = 1.12;
    const chest = new THREE.Mesh(this.unitBoxGeo, shirtMat);
    chest.scale.set(0.46, 0.56, 0.25);
    const apron = new THREE.Mesh(this.unitBoxGeo, apronMat);
    apron.position.set(0, -0.08, 0.02);
    apron.scale.set(0.42, 0.52, 0.26);
    const legs = new THREE.Mesh(this.unitBoxGeo, apronMat);
    legs.position.set(0, -0.68, 0);
    legs.scale.set(0.38, 0.82, 0.22);
    torso.add(chest, apron, legs);

    const head = new THREE.Group();
    head.position.y = 0.42;
    const skull = new THREE.Mesh(this.unitBoxGeo, skinMat);
    skull.scale.set(0.24, 0.26, 0.24);
    const hair = new THREE.Mesh(this.unitBoxGeo, hairMat);
    hair.position.set(0, 0.08, -0.02);
    hair.scale.set(0.26, 0.14, 0.26);
    head.add(skull, hair);
    torso.add(head);

    const makeArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.3, 0.22, 0);
      const sleeve = new THREE.Mesh(this.unitBoxGeo, shirtMat);
      sleeve.position.y = -0.14;
      sleeve.scale.set(0.13, 0.28, 0.13);
      const hand = new THREE.Mesh(this.unitBoxGeo, skinMat);
      hand.position.y = -0.34;
      hand.scale.set(0.11, 0.16, 0.11);
      arm.add(sleeve, hand);
      torso.add(arm);
      return arm;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    root.add(torso);
    return {
      root,
      torso,
      head,
      leftArm,
      rightArm,
      waveBoost: 0,
    };
  }

  public getFloorHeightAt(x: number, z: number): number | null {
    for (const s of this.shops) {
      const { lx, lz } = this.toLocal(s, x, z);
      if (Math.abs(lx) <= s.def.width * 0.5 + 0.15 && Math.abs(lz) <= s.def.depth * 0.5 + 0.35) {
        return s.floorTopY;
      }
    }
    return null;
  }

  public getInsideShop(x: number, z: number): ShopInstance | null {
    for (const s of this.shops) {
      const { lx, lz } = this.toLocal(s, x, z);
      if (
        Math.abs(lx) <= s.def.width * 0.5 - 0.1 &&
        lz >= -s.def.depth * 0.5 + 0.1 &&
        lz <= s.def.depth * 0.5 + 0.08
      ) {
        return s;
      }
    }
    return null;
  }

  public getInsideShopSummary(
    x: number,
    z: number
  ): { id: string; name: string; accentColor: string; kind?: ShopKind } | null {
    const inside = this.getInsideShop(x, z);
    if (!inside) return null;
    return {
      id: inside.def.id,
      name: inside.def.name,
      accentColor: inside.def.accentColor,
      kind: inside.def.kind,
    };
  }

  public clampCameraToShopInterior(
    x: number,
    z: number,
    camPos: THREE.Vector3
  ): boolean {
    const inside = this.getInsideShop(x, z);
    if (!inside) return false;

    const { lx, lz } = this.toLocal(inside, camPos.x, camPos.z);
    const maxLx = inside.def.width * 0.5 - 0.45;
    const maxLz = inside.def.depth * 0.5 - 0.45;
    const clampedLx = Math.max(-maxLx, Math.min(maxLx, lx));
    const clampedLz = Math.max(-maxLz, Math.min(maxLz, lz));

    const world = this.toWorld(inside.def, inside.cosYaw, inside.sinYaw, clampedLx, clampedLz);
    camPos.x = world.x;
    camPos.z = world.z;
    camPos.y = Math.max(inside.floorTopY + 0.55, Math.min(inside.groundY + inside.def.height - 0.45, camPos.y));
    return true;
  }

  public getInteractionState(px: number, pz: number, isOnFoot: boolean): ShopInteractionState | null {
    if (!isOnFoot) return null;
    const inside = this.getInsideShop(px, pz);

    for (const s of this.shops) {
      const distCounter = Math.hypot(px - s.counterWorldX, pz - s.counterWorldZ);
      const distDoor = Math.hypot(px - s.doorWorldX, pz - s.doorWorldZ);

      if (inside && inside.def.id === s.def.id) {
        if (distCounter <= 4.0) {
          return {
            shopId: s.def.id,
            shopKind: s.def.kind,
            shopName: s.def.name,
            shopkeeperName: s.def.shopkeeperName,
            action: 'counter',
            doorOpen: s.doorTargetOpen,
            nearDoor: distDoor <= 3.4,
            insideShop: true,
            promptText:
              s.def.kind === 'weapon_shop'
                ? `[E] Buy Weapons & Ammo · ${s.def.name} (${s.def.shopkeeperName})`
                : s.def.kind === 'apparel'
                ? `[E] Customize Outfit & Clothes · ${s.def.name}`
                : s.def.kind === 'barber'
                ? `[E] Hairstyles & Grooming · ${s.def.name}`
                : `[E] Buy · ${s.def.name} (${s.def.shopkeeperName})`,
          };
        }
        if (distDoor <= 3.6) {
          return {
            shopId: s.def.id,
            shopKind: s.def.kind,
            shopName: s.def.name,
            shopkeeperName: s.def.shopkeeperName,
            action: 'door',
            doorOpen: s.doorTargetOpen,
            nearDoor: true,
            insideShop: true,
            promptText: s.doorTargetOpen
              ? `[E] Close Door · Exit ${s.def.name}`
              : `[E] Open Door · Exit ${s.def.name}`,
          };
        }
      } else if (distDoor <= 4.3) {
        return {
          shopId: s.def.id,
          shopKind: s.def.kind,
          shopName: s.def.name,
          shopkeeperName: s.def.shopkeeperName,
          action: 'door',
          doorOpen: s.doorTargetOpen,
          nearDoor: true,
          insideShop: false,
          promptText: s.doorTargetOpen
            ? `[E] Close Door · Enter ${s.def.name}`
            : `[E] Open Door · Enter ${s.def.name}`,
        };
      }
    }

    return null;
  }

  public toggleNearbyDoor(px: number, pz: number): { shopName: string; opening: boolean } | null {
    let best: ShopInstance | null = null;
    let bestDist = 4.6;
    for (const s of this.shops) {
      const d = Math.hypot(px - s.doorWorldX, pz - s.doorWorldZ);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (!best) return null;
    best.doorTargetOpen = !best.doorTargetOpen;
    best.autoCloseTimer = best.doorTargetOpen ? 14 : 0;
    best.manualCloseCooldown = best.doorTargetOpen ? 0 : 3.8;
    return { shopName: best.def.name, opening: best.doorTargetOpen };
  }

  public getStepInsideOrOutsidePose(
    shopId: string,
    entering: boolean
  ): { x: number; z: number; yaw: number } | null {
    const s = this.shops.find((sh) => sh.def.id === shopId);
    if (!s) return null;
    s.doorTargetOpen = true;
    s.doorOpenRatio = Math.max(s.doorOpenRatio, 0.85);
    s.autoCloseTimer = 16;
    this.syncDoorTransform(s);

    const localZ = entering ? s.def.depth * 0.5 - 2.3 : s.def.depth * 0.5 + 2.8;
    const pos = this.toWorld(s.def, s.cosYaw, s.sinYaw, 0, localZ);
    const yaw = entering ? s.def.yaw + Math.PI : s.def.yaw;
    return { x: pos.x, z: pos.z, yaw };
  }

  public triggerPurchaseCelebration(shopId: string) {
    const s = this.shops.find((sh) => sh.def.id === shopId);
    if (s) {
      s.keeper.waveBoost = 2.4;
    }
  }

  private syncDoorTransform(s: ShopInstance) {
    const openAngle = s.doorOpenRatio * 1.48;
    s.leftDoorPivot.rotation.y = -openAngle;
    s.rightDoorPivot.rotation.y = openAngle;
    if (s.doorOpenRatio >= 0.52) {
      s.doorCollider.x = 99999;
      s.doorCollider.z = 99999;
    } else {
      s.doorCollider.x = s.doorWorldX;
      s.doorCollider.z = s.doorWorldZ;
    }
  }

  public update(dt: number, px: number, pz: number, isOnFoot: boolean) {
    const time = performance.now() * 0.001;
    let litShop: ShopInstance | null = null;
    let litShopDist = 26;

    for (const s of this.shops) {
      const distToCenter = Math.hypot(px - s.def.x, pz - s.def.z);
      const interiorNear = distToCenter < 48;
      s.interiorGroup.visible = interiorNear;

      if (distToCenter < litShopDist) {
        litShopDist = distToCenter;
        litShop = s;
      }

      if (s.manualCloseCooldown > 0) {
        s.manualCloseCooldown = Math.max(0, s.manualCloseCooldown - dt);
      }

      if (!interiorNear && s.doorOpenRatio === 0 && !s.doorTargetOpen) {
        continue;
      }

      const distDoor = Math.hypot(px - s.doorWorldX, pz - s.doorWorldZ);
      // Automatic GTA-style double-door swing open on foot approach (unless manually closed)
      if (isOnFoot && distDoor <= 2.35 && s.manualCloseCooldown <= 0) {
        if (!s.doorTargetOpen) {
          s.doorTargetOpen = true;
        }
        s.autoCloseTimer = Math.max(s.autoCloseTimer, 2.4);
      } else if (s.autoCloseTimer > 0 && distDoor > 3.2) {
        s.autoCloseTimer -= dt;
        if (s.autoCloseTimer <= 0) {
          s.doorTargetOpen = false;
        }
      }

      const target = s.doorTargetOpen ? 1 : 0;
      if (Math.abs(s.doorOpenRatio - target) > 0.002) {
        s.doorOpenRatio = THREE.MathUtils.damp(s.doorOpenRatio, target, 9, dt);
        this.syncDoorTransform(s);
      } else if (s.doorOpenRatio !== target) {
        s.doorOpenRatio = target;
        this.syncDoorTransform(s);
      }

      if (s.barberPoleRotor && distToCenter < 90) {
        s.barberPoleRotor.rotation.y += dt * 3.2;
      }

      if (interiorNear) {
        this.animateKeeper(s, dt, time, px, pz, isOnFoot);
      }
    }

    if (litShop) {
      const worldOffset = this.toWorld(litShop.def, litShop.cosYaw, litShop.sinYaw, 0, -0.5);
      this.sharedInteriorLight.position.set(worldOffset.x, litShop.groundY + litShop.def.height - 0.7, worldOffset.z);
      this.sharedInteriorLight.intensity = 3.6;
    } else {
      this.sharedInteriorLight.intensity = 0;
    }
  }

  public updatePausedVisuals(dt: number, px: number, pz: number) {
    const time = performance.now() * 0.001;
    let litShop: ShopInstance | null = null;
    let litShopDist = 26;
    for (const s of this.shops) {
      const distToCenter = Math.hypot(px - s.def.x, pz - s.def.z);
      s.interiorGroup.visible = distToCenter < 48;
      if (distToCenter < litShopDist) {
        litShopDist = distToCenter;
        litShop = s;
      }
      if (distToCenter > 30) continue;
      this.animateKeeper(s, dt, time, px, pz, true);
    }
    if (litShop) {
      const worldOffset = this.toWorld(litShop.def, litShop.cosYaw, litShop.sinYaw, 0, -0.5);
      this.sharedInteriorLight.position.set(worldOffset.x, litShop.groundY + litShop.def.height - 0.7, worldOffset.z);
      this.sharedInteriorLight.intensity = 3.6;
    } else {
      this.sharedInteriorLight.intensity = 0;
    }
  }

  private animateKeeper(
    s: ShopInstance,
    dt: number,
    time: number,
    px: number,
    pz: number,
    isOnFoot: boolean
  ) {
    const k = s.keeper;
    k.torso.position.y = 1.12 + Math.sin(time * 2.4 + s.def.x) * 0.015;
    k.leftArm.rotation.x = Math.sin(time * 1.8) * 0.05;

    const distCounter = Math.hypot(px - s.counterWorldX, pz - s.counterWorldZ);
    const localP = this.toLocal(s, px, pz);
    const isCustomerNear =
      isOnFoot &&
      Math.abs(localP.lx) < s.def.width * 0.5 &&
      Math.abs(localP.lz) < s.def.depth * 0.5;
    if (isCustomerNear) {
      const targetHeadYaw = Math.max(-0.75, Math.min(0.75, Math.atan2(localP.lx - 0.35, localP.lz + 4.5)));
      k.head.rotation.y = THREE.MathUtils.damp(k.head.rotation.y, targetHeadYaw, 7, dt);
    } else {
      k.head.rotation.y = THREE.MathUtils.damp(k.head.rotation.y, Math.sin(time * 0.6) * 0.25, 3, dt);
    }

    if (k.waveBoost > 0) k.waveBoost = Math.max(0, k.waveBoost - dt);
    const shouldWave = (isCustomerNear && distCounter < 5.2) || k.waveBoost > 0;
    if (shouldWave) {
      const wave = 2.35 + Math.sin(time * 9.0) * 0.32;
      k.rightArm.rotation.z = THREE.MathUtils.damp(k.rightArm.rotation.z, wave, 10, dt);
      k.rightArm.rotation.x = THREE.MathUtils.damp(k.rightArm.rotation.x, -0.25, 10, dt);
    } else {
      k.rightArm.rotation.z = THREE.MathUtils.damp(k.rightArm.rotation.z, 0.06, 7, dt);
      k.rightArm.rotation.x = THREE.MathUtils.damp(k.rightArm.rotation.x, -Math.sin(time * 1.8) * 0.05, 7, dt);
    }
  }

  public dispose() {
    this.sharedInteriorLight.parent?.remove(this.sharedInteriorLight);
    this.root.parent?.remove(this.root);
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
