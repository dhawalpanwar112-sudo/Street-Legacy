import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { CAR_CATALOG, createDefaultCustomization } from '../data/cars';
import { buildCarMesh, CarMeshRig } from './CarBuilder';
import { ProceduralTexturePack } from './ProceduralTextures';

export const SHOWROOM_ORIGIN = new THREE.Vector3(0, -220, 0);

export interface ShowroomAssets {
  root: THREE.Group;
  turntablePos: THREE.Vector3;
  turntableRing: THREE.Mesh;
  setReflectionsEnabled: (enabled: boolean) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function buildShowroom(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean
): ShowroomAssets {
  const root = new THREE.Group();
  root.position.copy(SHOWROOM_ORIGIN);
  root.visible = false;
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const showcaseRigs: CarMeshRig[] = [];

  // 1. Polished Terrazzo Showroom Floor
  const floorGeo = new THREE.PlaneGeometry(76, 68);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: textures.showroomFloorMap,
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);
  disposables.push(floorGeo, floorMat);

  // Real-time planar mirror reflector under floor overlay (GPU only)
  let reflector: Reflector | null = null;
  if (!isSoftwareGl) {
    const mirrorGeo = new THREE.PlaneGeometry(66, 58);
    reflector = new Reflector(mirrorGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3b4252,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = 0.006;
    floorMat.transparent = true;
    floorMat.opacity = 0.72;
    floorMesh.position.y = 0.012;
    root.add(reflector);
    disposables.push(mirrorGeo);
  }

  // 2. Architectural Hall Walls, Glass Bays & Ceiling Trusses
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x0f141e,
    roughness: 0.55,
    metalness: 0.45,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.8,
  });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const accentAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const glassBayMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1628,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.45,
  });
  disposables.push(wallMat, trussMat, ledStripMat, accentAmberMat, glassBayMat);

  // Back & side architectural walls
  const backWallGeo = new THREE.BoxGeometry(76, 15, 1.2);
  const backWall = new THREE.Mesh(backWallGeo, wallMat);
  backWall.position.set(0, 7.5, -33.5);
  root.add(backWall);

  const sideWallGeo = new THREE.BoxGeometry(1.2, 15, 68);
  [-37.5, 37.5].forEach((sx) => {
    const sw = new THREE.Mesh(sideWallGeo, wallMat);
    sw.position.set(sx, 7.5, 0);
    root.add(sw);
  });

  // Backlit Horizon Feature Wall Band
  const featureBandGeo = new THREE.BoxGeometry(36, 0.24, 0.3);
  const featureBand = new THREE.Mesh(featureBandGeo, accentAmberMat);
  featureBand.position.set(0, 5.4, -32.7);
  root.add(featureBand);

  const frontWindowGeo = new THREE.BoxGeometry(74, 13, 0.3);
  const frontGlass = new THREE.Mesh(frontWindowGeo, glassBayMat);
  frontGlass.position.set(0, 6.5, 33.5);
  root.add(frontGlass);

  // Ceiling + Steel Trusses + Linear Studio LED Softboxes
  const ceilingGeo = new THREE.PlaneGeometry(76, 68);
  ceilingGeo.rotateX(Math.PI / 2);
  const ceiling = new THREE.Mesh(ceilingGeo, wallMat);
  ceiling.position.y = 15;
  root.add(ceiling);

  const trussGeo = new THREE.BoxGeometry(74, 0.6, 0.7);
  const ledGeo = new THREE.BoxGeometry(28, 0.16, 1.1);
  [-20, -8, 4, 16].forEach((tz, i) => {
    const truss = new THREE.Mesh(trussGeo, trussMat);
    truss.position.set(0, 14.5, tz);
    root.add(truss);

    const led = new THREE.Mesh(ledGeo, i === 1 || i === 2 ? ledStripMat : accentAmberMat);
    led.position.set(0, 14.1, tz);
    root.add(led);
  });

  // Architectural columns
  const colGeo = new THREE.BoxGeometry(1.3, 15, 1.3);
  [-35, -18, 18, 35].forEach((cx) => {
    [-31, 0, 31].forEach((cz) => {
      if (Math.abs(cx) < 22 && cz === 0) return;
      const col = new THREE.Mesh(colGeo, trussMat);
      col.position.set(cx, 7.5, cz);
      root.add(col);
    });
  });

  disposables.push(backWallGeo, sideWallGeo, featureBandGeo, frontWindowGeo, ceilingGeo, trussGeo, ledGeo, colGeo);

  // 3. Central Elevated Display Turntable with Radial Calibration Ticks
  const turntableGeo = new THREE.CylinderGeometry(4.45, 4.75, 0.22, 48);
  const turntableMat = new THREE.MeshPhysicalMaterial({
    color: 0x181f2c,
    roughness: 0.2,
    metalness: 0.58,
    clearcoat: 0.9,
  });
  const turntable = new THREE.Mesh(turntableGeo, turntableMat);
  turntable.position.set(0, 0.11, 0);
  turntable.receiveShadow = true;
  root.add(turntable);

  const ringGeo = new THREE.TorusGeometry(4.56, 0.06, 10, 56);
  ringGeo.rotateX(Math.PI / 2);
  const turntableRing = new THREE.Mesh(ringGeo, accentAmberMat);
  turntableRing.position.set(0, 0.21, 0);
  root.add(turntableRing);

  const tickGeo = new THREE.BoxGeometry(0.06, 0.012, 0.36);
  const tickGroup = new THREE.Group();
  tickGroup.position.set(0, 0.225, 0);
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, i % 6 === 0 ? accentAmberMat : trussMat);
    tick.position.set(Math.sin(angle) * 4.1, 0, Math.cos(angle) * 4.1);
    tick.rotation.y = angle;
    tickGroup.add(tick);
  }
  root.add(tickGroup);
  disposables.push(turntableGeo, turntableMat, ringGeo, tickGeo);

  // 4. Four Flanking Display Platforms with Distinct Exotic Showcase Cars
  const pedestalGeo = new THREE.CylinderGeometry(3.6, 3.85, 0.18, 36);
  const pedestalRingGeo = new THREE.TorusGeometry(3.68, 0.045, 8, 42);
  pedestalRingGeo.rotateX(Math.PI / 2);
  const skyRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
  });
  disposables.push(pedestalGeo, pedestalRingGeo, skyRingMat);

  const displaySpots = [
    { x: -13.5, z: -12.5, yaw: 0.55, carId: 'santagata_aventador_svj', color: '#eab308' },
    { x: 13.5, z: -12.5, yaw: -0.55, carId: 'zuffenhausen_gt3rs', color: '#e2e8f0' },
    { x: -14.5, z: 10.5, yaw: 1.15, carId: 'molsheim_chiron', color: '#2563eb' },
    { x: 14.5, z: 10.5, yaw: -1.15, carId: 'modena_488_pista', color: '#e11d48' },
  ];

  displaySpots.forEach((spot) => {
    const pad = new THREE.Mesh(pedestalGeo, turntableMat);
    pad.position.set(spot.x, 0.09, spot.z);
    root.add(pad);

    const ring = new THREE.Mesh(pedestalRingGeo, skyRingMat);
    ring.position.set(spot.x, 0.17, spot.z);
    root.add(ring);

    const carSpec = CAR_CATALOG.find((c) => c.id === spot.carId) || CAR_CATALOG[0];
    const custom = {
      ...createDefaultCustomization(carSpec),
      paintColor: spot.color,
    };
    const rig = buildCarMesh(
      carSpec,
      custom,
      textures.contactShadowMap,
      false,
      isSoftwareGl,
      textures.carbonMap,
      textures.carPaintFlakeNormalMap
    );
    rig.root.position.set(spot.x, 0.18, spot.z);
    rig.root.rotation.y = spot.yaw;
    rig.headlightMat.emissiveIntensity = 1.6;
    root.add(rig.root);
    showcaseRigs.push(rig);
  });

  // 5. Studio Lighting Rig + Softbox RectAreaLights (GPU only)
  const studioKey = new THREE.DirectionalLight(0xf8fafc, 2.0);
  studioKey.position.set(8, 13, 10);
  studioKey.target.position.set(0, 0.8, 0);
  root.add(studioKey);
  root.add(studioKey.target);

  const studioFill = new THREE.DirectionalLight(0x93c5fd, 1.15);
  studioFill.position.set(-12, 9, -10);
  studioFill.target.position.set(0, 0.8, 0);
  root.add(studioFill);
  root.add(studioFill.target);

  const heroSpot = new THREE.PointLight(0xffffff, 22, 34, 1.4);
  heroSpot.position.set(0, 8.5, 0);
  root.add(heroSpot);

  const amberRim = new THREE.PointLight(0xf59e0b, 14, 28, 1.4);
  amberRim.position.set(0, 4.5, -14);
  root.add(amberRim);

  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const overheadSoftbox = new THREE.RectAreaLight(0xf8fafc, 4.8, 9.5, 4.2);
    overheadSoftbox.position.set(0, 7.2, 0);
    overheadSoftbox.lookAt(0, 0.5, 0);
    root.add(overheadSoftbox);

    const sideSoftboxL = new THREE.RectAreaLight(0xe0f2fe, 3.2, 7.5, 2.2);
    sideSoftboxL.position.set(7.5, 3.4, 2.0);
    sideSoftboxL.lookAt(0, 0.8, 0);
    root.add(sideSoftboxL);

    const sideSoftboxR = new THREE.RectAreaLight(0xfef3c7, 2.8, 7.5, 2.2);
    sideSoftboxR.position.set(-7.5, 3.4, -2.0);
    sideSoftboxR.lookAt(0, 0.8, 0);
    root.add(sideSoftboxR);
  }

  const turntablePos = new THREE.Vector3(SHOWROOM_ORIGIN.x, SHOWROOM_ORIGIN.y + 0.22, SHOWROOM_ORIGIN.z);

  return {
    root,
    turntablePos,
    turntableRing,
    setReflectionsEnabled: (enabled: boolean) => {
      if (reflector) {
        reflector.visible = enabled;
        floorMat.opacity = enabled ? 0.72 : 1.0;
        floorMat.transparent = enabled;
      }
    },
    update: (dt: number) => {
      turntableRing.rotation.y += dt * 0.15;
      tickGroup.rotation.y += dt * 0.15;
    },
    dispose: () => {
      showcaseRigs.forEach((r) => r.dispose());
      if (reflector) {
        reflector.dispose();
      }
      disposables.forEach((d) => d.dispose());
    },
  };
}
