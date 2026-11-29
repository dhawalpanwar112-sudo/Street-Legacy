import * as THREE from 'three';
import { CarBodyStyle, CarCustomization, CarSpec } from '../types';

export interface CarMeshRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  steeringWheelGroup: THREE.Group;
  wheelGroups: THREE.Group[]; // [FL, FR, RL, RR] steering pivots
  wheelMeshes: THREE.Group[]; // [FL, FR, RL, RR] spinning meshes
  paintMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  reverseLightMat?: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  leftIndicatorMat: THREE.MeshStandardMaterial;
  rightIndicatorMat: THREE.MeshStandardMaterial;
  flameMeshes: THREE.Mesh[];
  headlightSpots: THREE.SpotLight[];
  setRiderVisible?: (visible: boolean) => void;
  setRiderAppearance?: (
    topColor: string,
    pantsColor: string,
    skinColor?: string,
    hairColor?: string,
    hasShades?: boolean,
    shirtColor?: string
  ) => void;
  updateDrivingPose?: (
    steerAngle: number,
    forwardSpeed: number,
    throttle: number,
    brake: number,
    hideDriver?: boolean
  ) => void;
  setWetness: (wet: boolean) => void;
  dispose: () => void;
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    m.rotation.set(rx, ry, rz);
  }
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

interface StyleProfile {
  noseTipYFrac: number;
  hoodFrontYFrac: number;
  cowlYFrac: number;
  windshieldTopZFrac: number;
  roofPeakYFrac: number;
  roofRearZFrac: number;
  rearDeckYFrac: number;
  rearFasciaYFrac: number;
  coreWidthRatio: number;
  isMidEngine: boolean;
  isSuvOrTruck: boolean;
  isFastback: boolean;
  isFourDoor: boolean;
  carbonRoofDefault: boolean;
  mirrorOnDoor: boolean;
}

function getStyleProfile(style: CarBodyStyle): StyleProfile {
  switch (style) {
    case 'bmw_m4':
      return {
        noseTipYFrac: 0.48,
        hoodFrontYFrac: 0.86,
        cowlYFrac: 1.0,
        windshieldTopZFrac: 0.14,
        roofPeakYFrac: 0.96,
        roofRearZFrac: -0.34,
        rearDeckYFrac: 0.96,
        rearFasciaYFrac: 0.78,
        coreWidthRatio: 0.72,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: false,
      };
    case 'bmw_m3':
      return {
        noseTipYFrac: 0.5,
        hoodFrontYFrac: 0.88,
        cowlYFrac: 1.02,
        windshieldTopZFrac: 0.18,
        roofPeakYFrac: 0.98,
        roofRearZFrac: -0.38,
        rearDeckYFrac: 0.98,
        rearFasciaYFrac: 0.8,
        coreWidthRatio: 0.74,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: false,
        isFourDoor: true,
        carbonRoofDefault: true,
        mirrorOnDoor: false,
      };
    case 'bmw_m5':
      return {
        noseTipYFrac: 0.52,
        hoodFrontYFrac: 0.9,
        cowlYFrac: 1.03,
        windshieldTopZFrac: 0.16,
        roofPeakYFrac: 1.0,
        roofRearZFrac: -0.4,
        rearDeckYFrac: 1.0,
        rearFasciaYFrac: 0.82,
        coreWidthRatio: 0.76,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: false,
        isFourDoor: true,
        carbonRoofDefault: true,
        mirrorOnDoor: false,
      };
    case 'supra_rz':
      return {
        noseTipYFrac: 0.42,
        hoodFrontYFrac: 0.82,
        cowlYFrac: 0.98,
        windshieldTopZFrac: 0.1,
        roofPeakYFrac: 0.94,
        roofRearZFrac: -0.36,
        rearDeckYFrac: 1.04,
        rearFasciaYFrac: 0.76,
        coreWidthRatio: 0.7,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: true,
      };
    case 'nissan_gtr':
      return {
        noseTipYFrac: 0.48,
        hoodFrontYFrac: 0.9,
        cowlYFrac: 1.03,
        windshieldTopZFrac: 0.15,
        roofPeakYFrac: 0.98,
        roofRearZFrac: -0.36,
        rearDeckYFrac: 1.02,
        rearFasciaYFrac: 0.84,
        coreWidthRatio: 0.74,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: false,
      };
    case 'challenger_srt':
      return {
        noseTipYFrac: 0.62,
        hoodFrontYFrac: 0.96,
        cowlYFrac: 1.04,
        windshieldTopZFrac: 0.18,
        roofPeakYFrac: 0.98,
        roofRearZFrac: -0.35,
        rearDeckYFrac: 1.04,
        rearFasciaYFrac: 0.86,
        coreWidthRatio: 0.76,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: false,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: false,
      };
    case 'mustang_dh':
      return {
        noseTipYFrac: 0.54,
        hoodFrontYFrac: 0.92,
        cowlYFrac: 1.02,
        windshieldTopZFrac: 0.12,
        roofPeakYFrac: 0.95,
        roofRearZFrac: -0.38,
        rearDeckYFrac: 1.0,
        rearFasciaYFrac: 0.82,
        coreWidthRatio: 0.74,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: false,
      };
    case 'amg_gt':
      return {
        noseTipYFrac: 0.44,
        hoodFrontYFrac: 0.84,
        cowlYFrac: 1.0,
        windshieldTopZFrac: 0.08,
        roofPeakYFrac: 0.94,
        roofRearZFrac: -0.38,
        rearDeckYFrac: 0.96,
        rearFasciaYFrac: 0.74,
        coreWidthRatio: 0.72,
        isMidEngine: false,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
    case 'porsche_gt3rs':
      return {
        noseTipYFrac: 0.36,
        hoodFrontYFrac: 0.74,
        cowlYFrac: 0.98,
        windshieldTopZFrac: 0.14,
        roofPeakYFrac: 0.98,
        roofRearZFrac: -0.3,
        rearDeckYFrac: 1.02,
        rearFasciaYFrac: 0.78,
        coreWidthRatio: 0.7,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
    case 'lambo_huracan':
      return {
        noseTipYFrac: 0.28,
        hoodFrontYFrac: 0.68,
        cowlYFrac: 0.94,
        windshieldTopZFrac: 0.06,
        roofPeakYFrac: 0.9,
        roofRearZFrac: -0.32,
        rearDeckYFrac: 1.04,
        rearFasciaYFrac: 0.76,
        coreWidthRatio: 0.72,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: true,
      };
    case 'audi_r8':
      return {
        noseTipYFrac: 0.34,
        hoodFrontYFrac: 0.76,
        cowlYFrac: 0.96,
        windshieldTopZFrac: 0.12,
        roofPeakYFrac: 0.95,
        roofRearZFrac: -0.34,
        rearDeckYFrac: 1.02,
        rearFasciaYFrac: 0.78,
        coreWidthRatio: 0.72,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: false,
      };
    case 'ferrari_488':
      return {
        noseTipYFrac: 0.32,
        hoodFrontYFrac: 0.72,
        cowlYFrac: 0.96,
        windshieldTopZFrac: 0.1,
        roofPeakYFrac: 0.93,
        roofRearZFrac: -0.3,
        rearDeckYFrac: 1.04,
        rearFasciaYFrac: 0.78,
        coreWidthRatio: 0.7,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: true,
      };
    case 'mclaren_720s':
      return {
        noseTipYFrac: 0.3,
        hoodFrontYFrac: 0.7,
        cowlYFrac: 0.94,
        windshieldTopZFrac: 0.08,
        roofPeakYFrac: 0.94,
        roofRearZFrac: -0.34,
        rearDeckYFrac: 0.98,
        rearFasciaYFrac: 0.74,
        coreWidthRatio: 0.68,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
    case 'lambo_aventador':
      return {
        noseTipYFrac: 0.25,
        hoodFrontYFrac: 0.64,
        cowlYFrac: 0.92,
        windshieldTopZFrac: 0.04,
        roofPeakYFrac: 0.88,
        roofRearZFrac: -0.34,
        rearDeckYFrac: 1.04,
        rearFasciaYFrac: 0.78,
        coreWidthRatio: 0.74,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
    case 'ferrari_sf90':
      return {
        noseTipYFrac: 0.3,
        hoodFrontYFrac: 0.7,
        cowlYFrac: 0.95,
        windshieldTopZFrac: 0.08,
        roofPeakYFrac: 0.92,
        roofRearZFrac: -0.3,
        rearDeckYFrac: 1.05,
        rearFasciaYFrac: 0.8,
        coreWidthRatio: 0.7,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
    case 'lambo_revuelto':
      return {
        noseTipYFrac: 0.24,
        hoodFrontYFrac: 0.65,
        cowlYFrac: 0.93,
        windshieldTopZFrac: 0.05,
        roofPeakYFrac: 0.89,
        roofRearZFrac: -0.32,
        rearDeckYFrac: 1.06,
        rearFasciaYFrac: 0.8,
        coreWidthRatio: 0.73,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
    case 'bugatti_chiron':
      return {
        noseTipYFrac: 0.38,
        hoodFrontYFrac: 0.76,
        cowlYFrac: 0.96,
        windshieldTopZFrac: 0.14,
        roofPeakYFrac: 0.97,
        roofRearZFrac: -0.36,
        rearDeckYFrac: 1.02,
        rearFasciaYFrac: 0.76,
        coreWidthRatio: 0.74,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: true,
      };
    case 'koenigsegg_jesko':
      return {
        noseTipYFrac: 0.26,
        hoodFrontYFrac: 0.68,
        cowlYFrac: 0.94,
        windshieldTopZFrac: 0.1,
        roofPeakYFrac: 0.96,
        roofRearZFrac: -0.32,
        rearDeckYFrac: 0.98,
        rearFasciaYFrac: 0.7,
        coreWidthRatio: 0.68,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
    case 'suv_x6m':
      return {
        noseTipYFrac: 0.72,
        hoodFrontYFrac: 0.95,
        cowlYFrac: 1.04,
        windshieldTopZFrac: 0.18,
        roofPeakYFrac: 1.0,
        roofRearZFrac: -0.36,
        rearDeckYFrac: 1.08,
        rearFasciaYFrac: 0.88,
        coreWidthRatio: 0.78,
        isMidEngine: false,
        isSuvOrTruck: true,
        isFastback: true,
        isFourDoor: true,
        carbonRoofDefault: false,
        mirrorOnDoor: false,
      };
    case 'baja_nomad':
      return {
        noseTipYFrac: 0.76,
        hoodFrontYFrac: 0.98,
        cowlYFrac: 1.06,
        windshieldTopZFrac: 0.2,
        roofPeakYFrac: 1.02,
        roofRearZFrac: -0.22,
        rearDeckYFrac: 0.92,
        rearFasciaYFrac: 0.82,
        coreWidthRatio: 0.78,
        isMidEngine: false,
        isSuvOrTruck: true,
        isFastback: false,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: false,
      };
    case 'obsidian_gt':
      return {
        noseTipYFrac: 0.27,
        hoodFrontYFrac: 0.69,
        cowlYFrac: 0.94,
        windshieldTopZFrac: 0.07,
        roofPeakYFrac: 0.91,
        roofRearZFrac: -0.34,
        rearDeckYFrac: 1.02,
        rearFasciaYFrac: 0.78,
        coreWidthRatio: 0.72,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: false,
        mirrorOnDoor: true,
      };
    case 'gt3_racer':
    default:
      return {
        noseTipYFrac: 0.28,
        hoodFrontYFrac: 0.7,
        cowlYFrac: 0.96,
        windshieldTopZFrac: 0.12,
        roofPeakYFrac: 0.94,
        roofRearZFrac: -0.32,
        rearDeckYFrac: 1.02,
        rearFasciaYFrac: 0.76,
        coreWidthRatio: 0.72,
        isMidEngine: true,
        isSuvOrTruck: false,
        isFastback: true,
        isFourDoor: false,
        carbonRoofDefault: true,
        mirrorOnDoor: true,
      };
  }
}

export function buildCarMesh(
  car: CarSpec,
  custom: CarCustomization,
  contactShadowTex: THREE.Texture,
  enableHeadlightSpots: boolean,
  isSoftwareGl: boolean,
  carbonTex?: THREE.Texture,
  paintFlakeNormalMap?: THREE.Texture
): CarMeshRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const d = car.dimensions;
  const style: CarBodyStyle = car.bodyStyle;
  const prof = getStyleProfile(style);
  const disposables: Array<{ dispose: () => void }> = [];

  // Paint Material (two-layer metallic/lacquer PBR with clearcoat & metallic micro-flake sparkle)
  const finishMetalness =
    custom.paintFinish === 'metallic'
      ? 0.86
      : custom.paintFinish === 'satin'
      ? 0.56
      : custom.paintFinish === 'gloss'
      ? 0.24
      : 0.14;
  const finishRoughness =
    custom.paintFinish === 'metallic'
      ? 0.16
      : custom.paintFinish === 'satin'
      ? 0.3
      : custom.paintFinish === 'gloss'
      ? 0.09
      : 0.56;
  const baseClearcoat =
    custom.paintFinish === 'matte' ? 0.06 : custom.paintFinish === 'satin' ? 0.44 : 1.0;
  const baseClearcoatRoughness =
    custom.paintFinish === 'matte' ? 0.72 : custom.paintFinish === 'satin' ? 0.28 : 0.035;
  const baseEnvIntensity =
    custom.paintFinish === 'matte' ? 0.95 : custom.paintFinish === 'satin' ? 1.35 : 1.65;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(custom.paintColor),
    metalness: finishMetalness,
    roughness: finishRoughness,
    clearcoat: baseClearcoat,
    clearcoatRoughness: baseClearcoatRoughness,
    ior: 1.54,
    reflectivity: 0.96,
    normalMap: custom.paintFinish === 'metallic' && paintFlakeNormalMap ? paintFlakeNormalMap : null,
    normalScale: new THREE.Vector2(0.055, 0.055),
    envMapIntensity: baseEnvIntensity,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x12151c,
    roughness: 0.5,
    metalness: 0.36,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    map: carbonTex || null,
    roughness: 0.24,
    metalness: 0.54,
    envMapIntensity: 1.2,
  });

  const windowTintOpacity =
    custom.windowTint === 'dark'
      ? isSoftwareGl
        ? 0.74
        : 0.78
      : custom.windowTint === 'clear'
      ? 0.3
      : isSoftwareGl
      ? 0.5
      : 0.56;

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: custom.windowTint === 'clear' ? 0x162238 : 0x070d18,
    metalness: 0.08,
    roughness: 0.035,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    transparent: true,
    opacity: windowTintOpacity,
    side: THREE.DoubleSide,
    envMapIntensity: 1.85,
  });

  const lensCoverMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.05,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.32,
  });

  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.98,
    roughness: 0.06,
    envMapIntensity: 1.8,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x16181f,
    roughness: 0.85,
    metalness: 0.1,
  });

  const seatAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(custom.paintColor).lerp(new THREE.Color(0x0f172a), 0.58),
    roughness: 0.72,
    metalness: 0.12,
  });

  const dashScreenMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.12,
    envMapIntensity: 1.5,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.3,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(custom.rimColor),
    metalness: 0.92,
    roughness: 0.15,
    envMapIntensity: 1.6,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: custom.tireCompound === 'offroad' ? 0x1c1917 : 0x101216,
    roughness: 0.86,
    metalness: 0.05,
    envMapIntensity: 0.55,
  });

  const caliperColorHex =
    custom.caliperColor || (custom.brakesLevel > 0 ? '#f59e0b' : '#dc2626');
  const caliperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(caliperColorHex),
    roughness: 0.2,
    metalness: 0.72,
    envMapIntensity: 1.35,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: style === 'gt3_racer' ? 0xfef08a : 0xf8fafc,
    emissive: style === 'gt3_racer' ? 0xfacc15 : 0xe0f2fe,
    emissiveIntensity: 2.1,
    roughness: 0.08,
  });

  const drlAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.7,
    roughness: 0.12,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });

  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xf8fafc,
    emissiveIntensity: 0.1,
    roughness: 0.15,
  });

  const leftIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });

  const rightIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });

  disposables.push(
    paintMat,
    trimMat,
    carbonMat,
    glassMat,
    lensCoverMat,
    mirrorGlassMat,
    interiorMat,
    seatAccentMat,
    dashScreenMat,
    chromeMat,
    rotorMat,
    rimMat,
    tireMat,
    caliperMat,
    headlightMat,
    drlAmberMat,
    brakeLightMat,
    reverseLightMat,
    leftIndicatorMat,
    rightIndicatorMat,
    flameMat
  );

  // 1. Contact Shadow Plane (grounded cleanly at y = 0.03)
  const shadowGeo = new THREE.PlaneGeometry(
    car.vehicleType === 'motorcycle' ? 1.15 : d.width * 1.48,
    d.length * 1.24
  );
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: car.vehicleType === 'motorcycle' ? 0.44 : 0.56,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.03;
  shadowMesh.userData.skipAO = true;
  root.add(shadowMesh);
  disposables.push(shadowGeo, shadowMat);

  if (car.vehicleType === 'motorcycle') {
    const isSport = style === 'moto_sport';
    const isDirt = style === 'moto_dirt';
    const halfWB = d.wheelbase * 0.5;
    const wheelY = d.wheelRadius;

    const steeringWheelGroup = new THREE.Group();
    bodyGroup.add(steeringWheelGroup);

    const flameMeshes: THREE.Mesh[] = [];
    const headlightSpots: THREE.SpotLight[] = [];

    // Engine & Trellis Frame Core
    const engineGeo = new THREE.BoxGeometry(0.32, 0.34, 0.5);
    addMesh(bodyGroup, engineGeo, trimMat, 0, wheelY + 0.08, 0.06);
    const frameBeamGeo = new THREE.BoxGeometry(0.28, 0.14, d.wheelbase * 0.72);
    addMesh(bodyGroup, frameBeamGeo, carbonMat, 0, wheelY + 0.34, 0.02, -0.15, 0, 0);
    const swingarmGeo = new THREE.BoxGeometry(0.24, 0.08, halfWB * 0.95);
    addMesh(bodyGroup, swingarmGeo, trimMat, 0, wheelY + 0.02, -halfWB * 0.5, 0.08, 0, 0);

    // Fuel Tank & Bodywork
    const tankGeo = new THREE.BoxGeometry(isDirt ? 0.28 : 0.38, isDirt ? 0.22 : 0.28, 0.56);
    addMesh(bodyGroup, tankGeo, paintMat, 0, wheelY + 0.49, 0.22, -0.18, 0, 0);

    const seatGeo = new THREE.BoxGeometry(isDirt ? 0.24 : 0.3, 0.11, isDirt ? 0.72 : 0.46);
    addMesh(bodyGroup, seatGeo, interiorMat, 0, wheelY + (isDirt ? 0.48 : 0.44), -0.22, 0.08, 0, 0);

    const tailGeo = new THREE.BoxGeometry(0.26, 0.14, 0.52);
    addMesh(bodyGroup, tailGeo, paintMat, 0, wheelY + 0.5, -0.62, -0.28, 0, 0);

    if (isSport) {
      // Aerodynamic Sport Fairings + Windscreen
      const fairingSideGeo = new THREE.BoxGeometry(0.39, 0.44, 0.72);
      addMesh(bodyGroup, fairingSideGeo, paintMat, 0, wheelY + 0.34, 0.42, -0.12, 0, 0);
      const bellyGeo = new THREE.BoxGeometry(0.34, 0.18, 0.68);
      addMesh(bodyGroup, bellyGeo, carbonMat, 0, wheelY + 0.02, 0.26);
      const screenGeo = new THREE.BoxGeometry(0.3, 0.26, 0.04);
      addMesh(bodyGroup, screenGeo, glassMat, 0, wheelY + 0.66, 0.64, -0.68, 0, 0);
      disposables.push(fairingSideGeo, bellyGeo, screenGeo);
    } else if (isDirt) {
      // High Dirtbike Front Beak Fender & Skidplate
      const frontFenderGeo = new THREE.BoxGeometry(0.2, 0.04, 0.46);
      addMesh(bodyGroup, frontFenderGeo, paintMat, 0, wheelY + 0.46, halfWB + 0.1, -0.16, 0, 0);
      const skidGeo = new THREE.BoxGeometry(0.28, 0.06, 0.44);
      addMesh(bodyGroup, skidGeo, chromeMat, 0, wheelY - 0.12, 0.1);
      disposables.push(frontFenderGeo, skidGeo);
    }

    // Twin Exhaust Pipes + Nitro Flames
    const pipeGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.62, 10);
    pipeGeo.rotateX(Math.PI / 2 - 0.18);
    const flameGeo = new THREE.ConeGeometry(0.07, 0.55, 10);
    flameGeo.rotateX(-Math.PI / 2);
    [-0.17, 0.17].forEach((ox) => {
      addMesh(bodyGroup, pipeGeo, chromeMat, ox, wheelY + 0.05, -0.58);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ox, wheelY + 0.12, -0.98);
      flame.visible = false;
      bodyGroup.add(flame);
      flameMeshes.push(flame);
    });

    // Front Headlight & Rear Taillight + SpotLight
    const headGeo = new THREE.BoxGeometry(0.22, 0.11, 0.08);
    addMesh(bodyGroup, headGeo, headlightMat, 0, wheelY + 0.48, 0.72, 0, 0, 0, false);
    const tailLightGeo = new THREE.BoxGeometry(0.2, 0.07, 0.06);
    addMesh(bodyGroup, tailLightGeo, brakeLightMat, 0, wheelY + 0.54, -0.88, 0, 0, 0, false);

    if (enableHeadlightSpots && !isSoftwareGl) {
      const spot = new THREE.SpotLight(0xeef6ff, 0, 75, Math.PI * 0.22, 0.45, 1.3);
      spot.position.set(0, wheelY + 0.5, 0.78);
      spot.target.position.set(0, 0.1, 20);
      spot.castShadow = false;
      bodyGroup.add(spot);
      bodyGroup.add(spot.target);
      headlightSpots.push(spot);
    }

    // Articulated Seated Rider (visible when driven/ridden)
    const riderGroup = new THREE.Group();
    const riderJacketMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
    const riderPantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(custom.paintColor).lerp(new THREE.Color(0xf8fafc), 0.35),
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 0.9,
    });
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08, metalness: 0.92 });
    const rTorsoGeo = new THREE.BoxGeometry(0.32, 0.44, 0.2);
    const rHelmetGeo = new THREE.SphereGeometry(0.145, 12, 10);
    const rVisorGeo = new THREE.BoxGeometry(0.2, 0.08, 0.1);
    const rArmGeo = new THREE.BoxGeometry(0.095, 0.36, 0.095);
    const rLegGeo = new THREE.BoxGeometry(0.12, 0.42, 0.14);

    const torso = new THREE.Mesh(rTorsoGeo, riderJacketMat);
    torso.position.set(0, wheelY + 0.72, -0.05);
    torso.rotation.x = isSport ? 0.58 : 0.32;
    torso.castShadow = true;
    riderGroup.add(torso);

    const helmet = new THREE.Mesh(rHelmetGeo, helmetMat);
    helmet.position.set(0, wheelY + (isSport ? 0.96 : 1.02), isSport ? 0.14 : 0.04);
    helmet.castShadow = true;
    riderGroup.add(helmet);

    const visor = new THREE.Mesh(rVisorGeo, visorMat);
    visor.position.set(0, wheelY + (isSport ? 0.96 : 1.02), (isSport ? 0.14 : 0.04) + 0.11);
    riderGroup.add(visor);

    [-0.18, 0.18].forEach((sx) => {
      const arm = new THREE.Mesh(rArmGeo, riderJacketMat);
      arm.position.set(sx, wheelY + 0.76, 0.24);
      arm.rotation.x = -1.05;
      riderGroup.add(arm);

      const leg = new THREE.Mesh(rLegGeo, riderPantsMat);
      leg.position.set(sx * 0.95, wheelY + 0.28, -0.08);
      leg.rotation.x = 0.52;
      riderGroup.add(leg);
    });

    bodyGroup.add(riderGroup);

    // Front Fork & Steering Pivot + Wheels (FL/FR mapped to Front, RL/RR mapped to Rear)
    const wheelGroups: THREE.Group[] = [];
    const wheelMeshes: THREE.Group[] = [];

    const tireGeo = new THREE.CylinderGeometry(d.wheelRadius, d.wheelRadius, d.wheelWidth, 24);
    tireGeo.rotateZ(Math.PI / 2);
    const rimRadius = d.wheelRadius * 0.68;
    const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, d.wheelWidth * 0.84, 16, 1, true);
    rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.025, rimRadius * 1.85, 0.032);
    const rotorGeo = new THREE.CylinderGeometry(d.wheelRadius * 0.56, d.wheelRadius * 0.56, 0.028, 18);
    rotorGeo.rotateZ(Math.PI / 2);
    const forkTubeGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.68, 8);
    const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8);
    barGeo.rotateZ(Math.PI / 2);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, wheelY, halfWB);
    root.add(frontPivot);

    [-0.11, 0.11].forEach((fx) => {
      const tube = new THREE.Mesh(forkTubeGeo, chromeMat);
      tube.position.set(fx, 0.3, -0.09);
      tube.rotation.x = -0.34;
      frontPivot.add(tube);
    });
    const handlebar = new THREE.Mesh(barGeo, trimMat);
    handlebar.position.set(0, 0.6, -0.2);
    frontPivot.add(handlebar);

    const buildBikeWheelSpin = () => {
      const spin = new THREE.Group();
      const t = new THREE.Mesh(tireGeo, tireMat);
      t.castShadow = true;
      spin.add(t);
      const r = new THREE.Mesh(rimGeo, rimMat);
      spin.add(r);
      const disc = new THREE.Mesh(rotorGeo, rotorMat);
      disc.position.x = 0.08;
      spin.add(disc);
      for (let s = 0; s < 5; s++) {
        const sp = new THREE.Mesh(spokeGeo, rimMat);
        sp.rotation.x = (s / 5) * Math.PI;
        spin.add(sp);
      }
      return spin;
    };

    const frontSpin = buildBikeWheelSpin();
    frontPivot.add(frontSpin);

    const rearPivot = new THREE.Group();
    rearPivot.position.set(0, wheelY, -halfWB);
    root.add(rearPivot);
    const rearSpin = buildBikeWheelSpin();
    rearPivot.add(rearSpin);

    wheelGroups.push(frontPivot, frontPivot, rearPivot, rearPivot);
    wheelMeshes.push(frontSpin, frontSpin, rearSpin, rearSpin);

    disposables.push(
      engineGeo,
      frameBeamGeo,
      swingarmGeo,
      tankGeo,
      seatGeo,
      tailGeo,
      pipeGeo,
      flameGeo,
      headGeo,
      tailLightGeo,
      riderJacketMat,
      riderPantsMat,
      helmetMat,
      visorMat,
      rTorsoGeo,
      rHelmetGeo,
      rVisorGeo,
      rArmGeo,
      rLegGeo,
      tireGeo,
      rimGeo,
      spokeGeo,
      rotorGeo,
      forkTubeGeo,
      barGeo
    );

    let bikeRiderEnabled = true;
    const baseHelmetX = 0;
    const baseHelmetZ = isSport ? 0.14 : 0.04;

    return {
      root,
      bodyGroup,
      steeringWheelGroup,
      wheelGroups,
      wheelMeshes,
      paintMat,
      glassMat,
      brakeLightMat,
      reverseLightMat,
      headlightMat,
      leftIndicatorMat,
      rightIndicatorMat,
      flameMeshes,
      headlightSpots,
      setRiderVisible: (v: boolean) => {
        bikeRiderEnabled = v;
        riderGroup.visible = v;
      },
      setRiderAppearance: (topColor: string, pantsColor: string) => {
        riderJacketMat.color.set(topColor);
        riderPantsMat.color.set(pantsColor);
      },
      updateDrivingPose: (
        steerAngle: number,
        forwardSpeed: number,
        throttle: number,
        brake: number,
        hideDriver = false
      ) => {
        riderGroup.visible = bikeRiderEnabled && !hideDriver;
        const speedNorm = Math.min(1, Math.abs(forwardSpeed) / 22);
        const lean = steerAngle * speedNorm * 0.35;
        torso.rotation.x = (isSport ? 0.58 : 0.32) + brake * 0.1 - throttle * 0.07;
        torso.rotation.z = -lean * 0.45;
        helmet.position.x = baseHelmetX + lean * 0.16;
        helmet.position.z = baseHelmetZ;
        helmet.rotation.y = steerAngle * 0.45;
        visor.position.x = helmet.position.x;
        visor.rotation.y = helmet.rotation.y;
      },
      setWetness: (wet: boolean) => {
        paintMat.clearcoat = wet ? Math.max(baseClearcoat, 0.85) : baseClearcoat;
        paintMat.clearcoatRoughness = wet ? 0.025 : baseClearcoatRoughness;
        paintMat.envMapIntensity = wet ? baseEnvIntensity * 1.18 : baseEnvIntensity;
      },
      dispose: () => {
        disposables.forEach((item) => item.dispose());
      },
    };
  }

  // Dimensions & proportions
  const bodyBaseY = d.groundClearance + 0.04;
  const totalBodyH = d.height - d.groundClearance;
  const lowerH = totalBodyH * (prof.isSuvOrTruck ? 0.52 : 0.46);
  const upperH = totalBodyH * (prof.isSuvOrTruck ? 0.48 : 0.54);
  const kitWidthBoost = custom.bodyKit === 'widebody' ? 0.14 : custom.bodyKit === 'street' ? 0.06 : 0;
  const bodyW = d.width + kitWidthBoost;
  const halfL = d.length * 0.5;
  const halfWB = d.wheelbase * 0.5;
  const halfTrack = (d.trackWidth + kitWidthBoost * 0.72) * 0.5;

  // 2. Sculpted Central Fuselage (ExtrudeGeometry with curved bevels, distinct per-car profile)
  const coreW = bodyW * prof.coreWidthRatio;
  const noseTipY = lowerH * prof.noseTipYFrac;
  const hoodTopY = lowerH * prof.hoodFrontYFrac;
  const cowlY = lowerH * prof.cowlYFrac;
  const roofPeakY = lowerH + upperH * prof.roofPeakYFrac;
  const rearDeckY = lowerH * prof.rearDeckYFrac;
  const rearFasciaY = lowerH * prof.rearFasciaYFrac;

  const sideShape = new THREE.Shape();
  sideShape.moveTo(-halfL + 0.14, 0.04); // rear diffuser undercut
  sideShape.lineTo(halfL - 0.1, 0.02); // front splitter lip
  sideShape.quadraticCurveTo(halfL + 0.07, noseTipY * 0.62, halfL + 0.03, noseTipY);
  sideShape.quadraticCurveTo(halfL - 0.04, hoodTopY * 0.92, halfL - 0.24, hoodTopY);
  sideShape.quadraticCurveTo(
    (halfL + d.cabinOffsetZ + d.cabinLength * 0.44) * 0.5,
    (hoodTopY + cowlY) * 0.54,
    d.cabinOffsetZ + d.cabinLength * 0.44,
    cowlY
  );
  // Windshield curve to A-pillar crown
  sideShape.quadraticCurveTo(
    d.cabinOffsetZ + d.cabinLength * 0.3,
    lowerH + upperH * 0.58,
    d.cabinOffsetZ + d.cabinLength * prof.windshieldTopZFrac,
    roofPeakY
  );
  // Roofline crown
  sideShape.quadraticCurveTo(
    d.cabinOffsetZ - d.cabinLength * 0.08,
    roofPeakY + 0.03,
    d.cabinOffsetZ + d.cabinLength * prof.roofRearZFrac,
    roofPeakY - 0.03
  );

  if (style === 'baja_nomad') {
    // Open-bed trophy truck step behind cab
    sideShape.lineTo(d.cabinOffsetZ - d.cabinLength * 0.44, lowerH * 1.05);
    sideShape.lineTo(-halfL + 0.1, lowerH * 0.96);
  } else if (prof.isFastback) {
    // Smooth fastback sweep into rear deck
    sideShape.quadraticCurveTo(
      -halfL * 0.62,
      (roofPeakY + rearDeckY) * 0.54,
      -halfL + 0.16,
      rearDeckY
    );
  } else {
    // Distinct notchback / 3-box rear glass & trunk deck (BMW M3/M5, Challenger)
    sideShape.lineTo(d.cabinOffsetZ - d.cabinLength * 0.52, lowerH * 1.04);
    sideShape.lineTo(-halfL + 0.14, rearDeckY);
  }
  sideShape.lineTo(-halfL - 0.02, rearFasciaY);
  sideShape.lineTo(-halfL + 0.04, lowerH * 0.16);
  sideShape.closePath();

  const coreGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: coreW,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.055,
    bevelSegments: 3,
    curveSegments: 10,
  });
  coreGeo.translate(0, 0, -coreW * 0.5);
  coreGeo.rotateY(-Math.PI / 2);
  addMesh(bodyGroup, coreGeo, paintMat, 0, bodyBaseY, 0);
  disposables.push(coreGeo);

  // 3. Sculpted Outer Fender & Door Flank Shells WITH Curved Wheel Arch Cutouts (zero boxy slabs!)
  const archCutR = d.wheelRadius + 0.075;
  const archCenterYLocal = d.wheelRadius - bodyBaseY;
  const beltlineY = lowerH * 0.88;
  const flankShape = new THREE.Shape();
  flankShape.moveTo(-halfL + 0.2, 0.06);
  flankShape.lineTo(-halfWB - archCutR, 0.05);
  flankShape.absarc(-halfWB, archCenterYLocal, archCutR, Math.PI, 0, true);
  flankShape.lineTo(halfWB - archCutR, 0.05);
  flankShape.absarc(halfWB, archCenterYLocal, archCutR, Math.PI, 0, true);
  flankShape.lineTo(halfL - 0.18, 0.06);
  flankShape.quadraticCurveTo(halfL - 0.06, noseTipY * 0.85, halfL - 0.16, hoodTopY * 0.92);
  flankShape.quadraticCurveTo(halfWB, beltlineY * 1.04, 0, beltlineY * 0.96);
  flankShape.quadraticCurveTo(-halfWB, rearDeckY * 1.02, -halfL + 0.12, rearDeckY * 0.94);
  flankShape.lineTo(-halfL + 0.06, rearFasciaY * 0.85);
  flankShape.closePath();

  const flankDepth = bodyW * 0.92;
  const flankGeo = new THREE.ExtrudeGeometry(flankShape, {
    depth: flankDepth,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 14,
  });
  flankGeo.translate(0, 0, -flankDepth * 0.5);
  flankGeo.rotateY(-Math.PI / 2);
  addMesh(bodyGroup, flankGeo, paintMat, 0, bodyBaseY, 0);
  disposables.push(flankGeo);

  // Inner dark wheel-well liners + flared curved fender lip arches
  const wellGeo = new THREE.CylinderGeometry(
    d.wheelRadius + 0.065,
    d.wheelRadius + 0.065,
    d.wheelWidth + 0.2,
    18,
    1,
    false,
    0,
    Math.PI
  );
  wellGeo.rotateZ(Math.PI / 2);
  wellGeo.rotateX(Math.PI / 2);

  const archTube =
    custom.bodyKit === 'widebody' || style === 'gt3_racer' || style === 'baja_nomad' ? 0.085 : 0.048;
  const archGeo = new THREE.TorusGeometry(d.wheelRadius + 0.078, archTube, 8, 22, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  const suspStrutGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.34, 8);
  const suspSpringGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.17, 10);
  const suspArmGeo = new THREE.BoxGeometry(0.28, 0.032, 0.065);
  disposables.push(wellGeo, archGeo, suspStrutGeo, suspSpringGeo, suspArmGeo);

  [
    [halfTrack - 0.02, halfWB],
    [-halfTrack + 0.02, halfWB],
    [halfTrack - 0.02, -halfWB],
    [-halfTrack + 0.02, -halfWB],
  ].forEach(([wx, wz]) => {
    addMesh(bodyGroup, wellGeo, interiorMat, wx * 0.85, d.wheelRadius + 0.01, wz, 0, 0, 0, false);
    const archMat =
      custom.bodyKit === 'widebody' || prof.isSuvOrTruck || style === 'gt3_racer' ? trimMat : paintMat;
    addMesh(bodyGroup, archGeo, archMat, Math.sign(wx) * (bodyW * 0.465), d.wheelRadius + 0.005, wz);
    // Visible coilover strut + spring + lower wishbone inside wheel well
    addMesh(bodyGroup, suspStrutGeo, chromeMat, wx * 0.78, d.wheelRadius + 0.16, wz, 0, 0, Math.sign(wx) * 0.14, false);
    addMesh(bodyGroup, suspSpringGeo, caliperMat, wx * 0.79, d.wheelRadius + 0.15, wz, 0, 0, Math.sign(wx) * 0.14, false);
    addMesh(bodyGroup, suspArmGeo, trimMat, wx * 0.68, d.wheelRadius - 0.03, wz, 0, 0, Math.sign(wx) * -0.06, false);
  });

  // 4. Sculpted Glass Greenhouse, Flush Windshields, Roof Cap, Pillars & Mirrors
  const cabinW = bodyW * (prof.isSuvOrTruck ? 0.84 : 0.76);
  const glassShape = new THREE.Shape();
  glassShape.moveTo(d.cabinOffsetZ - d.cabinLength * 0.44, lowerH * 0.96);
  glassShape.lineTo(d.cabinOffsetZ + d.cabinLength * 0.42, lowerH * 0.98);
  glassShape.quadraticCurveTo(
    d.cabinOffsetZ + d.cabinLength * 0.28,
    lowerH + upperH * 0.56,
    d.cabinOffsetZ + d.cabinLength * prof.windshieldTopZFrac,
    roofPeakY - 0.02
  );
  glassShape.lineTo(d.cabinOffsetZ + d.cabinLength * prof.roofRearZFrac, roofPeakY - 0.04);
  glassShape.closePath();

  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: cabinW * 0.88,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 10,
  });
  glassGeo.translate(0, 0, -cabinW * 0.44);
  glassGeo.rotateY(-Math.PI / 2);
  addMesh(bodyGroup, glassGeo, glassMat, 0, bodyBaseY, 0, 0, 0, 0, false);
  disposables.push(glassGeo);

  // Koenigsegg Jesko wrap-around curved fighter windshield canopy
  if (style === 'koenigsegg_jesko') {
    const canopyGeo = new THREE.CylinderGeometry(
      cabinW * 0.44,
      cabinW * 0.52,
      upperH * 0.72,
      20,
      1,
      false,
      -Math.PI * 0.45,
      Math.PI * 0.9
    );
    canopyGeo.scale(1, 1, 1.35);
    addMesh(
      bodyGroup,
      canopyGeo,
      glassMat,
      0,
      bodyBaseY + lowerH + upperH * 0.34,
      d.cabinOffsetZ + d.cabinLength * 0.14,
      -0.25,
      0,
      0,
      false
    );
    disposables.push(canopyGeo);
  }

  // Painted or Carbon Roof Cap (with Supra double-bubble twin blisters!)
  const roofMat = prof.carbonRoofDefault || custom.bodyKit === 'widebody' ? carbonMat : paintMat;
  if (style === 'supra_rz') {
    const bubbleGeo = new THREE.BoxGeometry(cabinW * 0.32, 0.065, d.cabinLength * 0.42);
    [-cabinW * 0.18, cabinW * 0.18].forEach((bx) => {
      addMesh(
        bodyGroup,
        bubbleGeo,
        paintMat,
        bx,
        bodyBaseY + roofPeakY - 0.01,
        d.cabinOffsetZ - d.cabinLength * 0.08
      );
    });
    disposables.push(bubbleGeo);
  } else {
    const roofGeo = new THREE.BoxGeometry(cabinW * 0.72, 0.055, d.cabinLength * 0.42);
    addMesh(
      bodyGroup,
      roofGeo,
      roofMat,
      0,
      bodyBaseY + roofPeakY - 0.015,
      d.cabinOffsetZ - d.cabinLength * 0.09
    );
    disposables.push(roofGeo);
  }

  // Roof Intake Snorkel (Huracan STO, GT3 Racer) or Roof Fin (Bugatti Chiron)
  if (style === 'lambo_huracan' || style === 'gt3_racer') {
    const scoopGeo = new THREE.BoxGeometry(0.24, 0.11, 0.55);
    addMesh(
      bodyGroup,
      scoopGeo,
      carbonMat,
      0,
      bodyBaseY + roofPeakY + 0.05,
      d.cabinOffsetZ - d.cabinLength * 0.16
    );
    disposables.push(scoopGeo);
  } else if (style === 'bugatti_chiron') {
    const spineGeo = new THREE.BoxGeometry(0.05, 0.08, d.length * 0.42);
    addMesh(bodyGroup, spineGeo, chromeMat, 0, bodyBaseY + roofPeakY + 0.01, -0.35);
    disposables.push(spineGeo);
  }

  // Sloped A-pillars + B-pillar (4-door) + C-pillar framing
  const aPillarGeo = new THREE.BoxGeometry(0.05, upperH * 0.9, 0.065);
  const bPillarGeo = new THREE.BoxGeometry(0.04, upperH * 0.72, 0.08);
  [-1, 1].forEach((side) => {
    addMesh(
      bodyGroup,
      aPillarGeo,
      trimMat,
      side * (cabinW * 0.42),
      bodyBaseY + lowerH + upperH * 0.42,
      d.cabinOffsetZ + d.cabinLength * 0.25,
      -0.68,
      0,
      side * -0.14
    );
    if (prof.isFourDoor || style === 'challenger_srt') {
      addMesh(
        bodyGroup,
        bPillarGeo,
        trimMat,
        side * (cabinW * 0.43),
        bodyBaseY + lowerH + upperH * 0.4,
        d.cabinOffsetZ - d.cabinLength * 0.06,
        0,
        0,
        side * -0.12
      );
    }
  });
  disposables.push(aPillarGeo, bPillarGeo);

  // Mid-Engine Rear Engine Bay Louvers / Exposed V12 Slats + Flying Buttresses
  if (prof.isMidEngine && style !== 'porsche_gt3rs') {
    const louverGeo = new THREE.BoxGeometry(cabinW * 0.62, 0.035, 0.13);
    for (let l = 0; l < 4; l++) {
      addMesh(
        bodyGroup,
        louverGeo,
        carbonMat,
        0,
        bodyBaseY + rearDeckY - l * 0.024,
        d.cabinOffsetZ - d.cabinLength * 0.36 - l * 0.2,
        -0.16,
        0,
        0
      );
    }
    disposables.push(louverGeo);
  }

  // Baja Trophy Truck Rear Bed Spare Tire & Roll Bars
  if (style === 'baja_nomad') {
    const spareTireGeo = new THREE.TorusGeometry(d.wheelRadius * 0.72, d.wheelWidth * 0.35, 10, 20);
    spareTireGeo.rotateX(Math.PI / 2 - 0.35);
    addMesh(bodyGroup, spareTireGeo, tireMat, 0, bodyBaseY + lowerH * 0.98, -halfL + 0.65);
    const barGeo = new THREE.CylinderGeometry(0.04, 0.04, d.length * 0.34, 8);
    barGeo.rotateX(Math.PI / 2 - 0.15);
    [-0.58, 0.58].forEach((bx) => {
      addMesh(bodyGroup, barGeo, trimMat, bx, bodyBaseY + lowerH * 1.12, -halfL * 0.48);
    });
    disposables.push(spareTireGeo, barGeo);
  }

  // Side Architecture Signatures (C-line, Sideblades, Door Channels, Handles)
  const handleGeo = new THREE.BoxGeometry(0.035, 0.032, 0.17);
  [-1, 1].forEach((side) => {
    addMesh(
      bodyGroup,
      handleGeo,
      trimMat,
      side * (bodyW * 0.48),
      bodyBaseY + lowerH * 0.72,
      d.cabinOffsetZ - 0.05,
      0,
      0,
      0,
      false
    );
  });
  disposables.push(handleGeo);

  if (style === 'bugatti_chiron') {
    // Signature sweeping aluminum C-line arc encircling side cabin
    const cArcGeo = new THREE.TorusGeometry(lowerH * 0.68, 0.04, 8, 22, Math.PI * 1.18);
    cArcGeo.rotateY(Math.PI / 2);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        cArcGeo,
        chromeMat,
        side * (bodyW * 0.485),
        bodyBaseY + lowerH * 0.68,
        d.cabinOffsetZ - 0.08,
        0,
        0,
        0
      );
    });
    disposables.push(cArcGeo);
  } else if (style === 'audi_r8') {
    // Signature Audi R8 vertical contrasting sideblades
    const bladeGeo = new THREE.BoxGeometry(0.055, lowerH * 0.78, 0.48);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        bladeGeo,
        carbonMat,
        side * (bodyW * 0.485),
        bodyBaseY + lowerH * 0.58,
        -halfWB * 0.38
      );
    });
    disposables.push(bladeGeo);
  } else if (style === 'ferrari_488' || style === 'ferrari_sf90') {
    // Scalloped side intake scoop with horizontal aero splitter fin
    const scoopBoxGeo = new THREE.BoxGeometry(0.08, lowerH * 0.44, 0.66);
    const finSplitGeo = new THREE.BoxGeometry(0.1, 0.035, 0.58);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        scoopBoxGeo,
        trimMat,
        side * (bodyW * 0.47),
        bodyBaseY + lowerH * 0.54,
        -halfWB * 0.4
      );
      addMesh(
        bodyGroup,
        finSplitGeo,
        paintMat,
        side * (bodyW * 0.48),
        bodyBaseY + lowerH * 0.54,
        -halfWB * 0.4
      );
    });
    disposables.push(scoopBoxGeo, finSplitGeo);
  } else if (style === 'mclaren_720s') {
    // Deep dihedral door undercut channel
    const channelGeo = new THREE.BoxGeometry(0.08, lowerH * 0.5, 0.95);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        channelGeo,
        carbonMat,
        side * (bodyW * 0.46),
        bodyBaseY + lowerH * 0.48,
        -0.12
      );
    });
    disposables.push(channelGeo);
  } else if (
    style === 'lambo_huracan' ||
    style === 'lambo_aventador' ||
    style === 'lambo_revuelto' ||
    style === 'porsche_gt3rs'
  ) {
    // Angular rear quarter air intakes
    const lamboScoopGeo = new THREE.BoxGeometry(0.09, lowerH * 0.46, 0.52);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        lamboScoopGeo,
        carbonMat,
        side * (bodyW * 0.475),
        bodyBaseY + lowerH * 0.52,
        -halfWB * 0.42
      );
    });
    disposables.push(lamboScoopGeo);
  } else if (style === 'obsidian_gt') {
    // Front fender extractor vents + deep sculpted side intake scoops
    const fenderVentGeo = new THREE.BoxGeometry(0.05, lowerH * 0.34, 0.16);
    const sideIntakeGeo = new THREE.BoxGeometry(0.08, lowerH * 0.42, 0.62);
    const sideStrakeGeo = new THREE.BoxGeometry(0.095, 0.03, 0.52);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        fenderVentGeo,
        trimMat,
        side * (bodyW * 0.478),
        bodyBaseY + lowerH * 0.52,
        halfWB - d.wheelRadius - 0.15
      );
      addMesh(
        bodyGroup,
        sideIntakeGeo,
        trimMat,
        side * (bodyW * 0.468),
        bodyBaseY + lowerH * 0.52,
        -halfWB * 0.36
      );
      addMesh(
        bodyGroup,
        sideStrakeGeo,
        paintMat,
        side * (bodyW * 0.478),
        bodyBaseY + lowerH * 0.52,
        -halfWB * 0.36
      );
    });
    disposables.push(fenderVentGeo, sideIntakeGeo, sideStrakeGeo);
  }

  // Aero Wing Mirrors with Chrome Mirror Glass Faces
  const stalkGeo = new THREE.BoxGeometry(0.14, 0.032, 0.045);
  const mirrorCapGeo = new THREE.BoxGeometry(0.18, 0.085, 0.12);
  const mirrorFaceGeo = new THREE.PlaneGeometry(0.14, 0.065);
  [-1, 1].forEach((side) => {
    const mz = d.cabinOffsetZ + d.cabinLength * (prof.mirrorOnDoor ? 0.2 : 0.27);
    const my = bodyBaseY + lowerH + (prof.mirrorOnDoor ? 0.04 : 0.09);
    addMesh(bodyGroup, stalkGeo, trimMat, side * (bodyW * 0.45), my - 0.02, mz);
    const capMat =
      style === 'gt3_racer' || style === 'mclaren_720s' || style === 'bmw_m4' || style === 'bmw_m3'
        ? carbonMat
        : paintMat;
    addMesh(
      bodyGroup,
      mirrorCapGeo,
      capMat,
      side * (bodyW * 0.535),
      my + 0.02,
      mz - 0.02,
      0,
      side * -0.14,
      0
    );
    addMesh(
      bodyGroup,
      mirrorFaceGeo,
      mirrorGlassMat,
      side * (bodyW * 0.535),
      my + 0.02,
      mz - 0.082,
      0,
      Math.PI + side * -0.14,
      0,
      false
    );
  });
  disposables.push(stalkGeo, mirrorCapGeo, mirrorFaceGeo);

  // 5. FULL VISIBLE INTERIOR (Dashboard, Cluster, Rotating Steering Wheel, Shifter Console, Bolstered Seats, Roll Cage)
  const dashGeo = new THREE.BoxGeometry(cabinW * 0.72, 0.18, 0.34);
  addMesh(
    bodyGroup,
    dashGeo,
    interiorMat,
    0,
    bodyBaseY + lowerH * 0.88,
    d.cabinOffsetZ + d.cabinLength * 0.24,
    0,
    0,
    0,
    false
  );
  const consoleGeo = new THREE.BoxGeometry(0.22, 0.16, d.cabinLength * 0.56);
  addMesh(bodyGroup, consoleGeo, interiorMat, 0, bodyBaseY + lowerH * 0.54, d.cabinOffsetZ, 0, 0, 0, false);
  const shifterGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.14, 8);
  addMesh(
    bodyGroup,
    shifterGeo,
    chromeMat,
    0,
    bodyBaseY + lowerH * 0.67,
    d.cabinOffsetZ + 0.04,
    0.1,
    0,
    0,
    false
  );
  const clusterGeo = new THREE.BoxGeometry(0.26, 0.08, 0.04);
  addMesh(
    bodyGroup,
    clusterGeo,
    dashScreenMat,
    0.3,
    bodyBaseY + lowerH * 0.99,
    d.cabinOffsetZ + d.cabinLength * 0.18,
    -0.2,
    0,
    0,
    false
  );

  // Interior Rearview Mirror
  const rvmGeo = new THREE.BoxGeometry(0.18, 0.045, 0.03);
  addMesh(
    bodyGroup,
    rvmGeo,
    trimMat,
    0,
    bodyBaseY + roofPeakY - 0.14,
    d.cabinOffsetZ + d.cabinLength * 0.15,
    0,
    0,
    0,
    false
  );

  // Steering wheel (left-hand drive: +X is left in car local frame)
  const steeringMount = new THREE.Group();
  steeringMount.position.set(0.3, bodyBaseY + lowerH * 0.96, d.cabinOffsetZ + d.cabinLength * 0.12);
  steeringMount.rotation.x = 0.36;
  bodyGroup.add(steeringMount);

  const steeringWheelGroup = new THREE.Group();
  steeringMount.add(steeringWheelGroup);

  const swRingGeo = new THREE.TorusGeometry(0.14, 0.022, 8, 20);
  addMesh(steeringWheelGroup, swRingGeo, trimMat, 0, 0, 0, 0, 0, 0, false);
  const swSpokeGeo = new THREE.BoxGeometry(0.26, 0.028, 0.018);
  addMesh(steeringWheelGroup, swSpokeGeo, carbonMat, 0, 0, 0, 0, 0, 0, false);
  const swLowerSpokeGeo = new THREE.BoxGeometry(0.032, 0.12, 0.018);
  addMesh(steeringWheelGroup, swLowerSpokeGeo, carbonMat, 0, -0.06, 0, 0, 0, 0, false);
  const swColGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8);
  swColGeo.rotateX(Math.PI / 2);
  addMesh(
    bodyGroup,
    swColGeo,
    trimMat,
    0.3,
    bodyBaseY + lowerH * 0.93,
    d.cabinOffsetZ + d.cabinLength * 0.18,
    0.36,
    0,
    0,
    false
  );

  // Twin Bolstered Racing Bucket Seats
  const seatBackGeo = new THREE.BoxGeometry(0.38, 0.48, 0.1);
  const seatHeadGeo = new THREE.BoxGeometry(0.22, 0.16, 0.09);
  [-0.31, 0.31].forEach((sx) => {
    addMesh(
      bodyGroup,
      seatBackGeo,
      seatAccentMat,
      sx,
      bodyBaseY + lowerH * 0.84,
      d.cabinOffsetZ - 0.18,
      -0.22,
      0,
      0,
      false
    );
    addMesh(
      bodyGroup,
      seatHeadGeo,
      interiorMat,
      sx,
      bodyBaseY + lowerH * 1.12,
      d.cabinOffsetZ - 0.23,
      -0.15,
      0,
      0,
      false
    );
  });
  disposables.push(
    dashGeo,
    consoleGeo,
    shifterGeo,
    clusterGeo,
    rvmGeo,
    swRingGeo,
    swSpokeGeo,
    swLowerSpokeGeo,
    swColGeo,
    seatBackGeo,
    seatHeadGeo
  );

  // GT3 Roll Cage Bars inside cabin
  if (style === 'gt3_racer' || style === 'porsche_gt3rs') {
    const cageGeo = new THREE.CylinderGeometry(0.022, 0.022, cabinW * 0.68, 8);
    cageGeo.rotateZ(Math.PI / 2);
    addMesh(
      bodyGroup,
      cageGeo,
      caliperMat,
      0,
      bodyBaseY + roofPeakY - 0.16,
      d.cabinOffsetZ - d.cabinLength * 0.22,
      0,
      0,
      0,
      false
    );
    disposables.push(cageGeo);
  }

  // 6. Brand & Model-Specific Front Grilles, Hood Features & Splitters
  const grilleY = bodyBaseY + lowerH * 0.34;
  if (style === 'bmw_m4' || style === 'bmw_m3') {
    // Tall vertical BMW M dual kidney grilles + horizontal slats + M cheek ducts
    const kidneyGeo = new THREE.BoxGeometry(0.23, lowerH * 0.48, 0.09);
    const surroundGeo = new THREE.BoxGeometry(0.26, lowerH * 0.52, 0.07);
    const slatMGeo = new THREE.BoxGeometry(0.2, 0.02, 0.11);
    const surroundMat = style === 'bmw_m3' ? brakeLightMat : trimMat;
    [-0.16, 0.16].forEach((gx) => {
      addMesh(bodyGroup, surroundGeo, surroundMat, gx, grilleY + 0.04, halfL - 0.01);
      addMesh(bodyGroup, kidneyGeo, carbonMat, gx, grilleY + 0.04, halfL);
      for (let sl = -1; sl <= 1; sl++) {
        addMesh(bodyGroup, slatMGeo, trimMat, gx, grilleY + 0.04 + sl * 0.07, halfL + 0.01, 0, 0, 0, false);
      }
    });
    disposables.push(kidneyGeo, surroundGeo, slatMGeo);
  } else if (style === 'bmw_m5') {
    // Wide executive horizontal kidney grilles
    const kidneyGeo = new THREE.BoxGeometry(0.32, lowerH * 0.28, 0.09);
    const surroundGeo = new THREE.BoxGeometry(0.35, lowerH * 0.32, 0.07);
    [-0.21, 0.21].forEach((gx) => {
      addMesh(bodyGroup, surroundGeo, chromeMat, gx, grilleY + 0.08, halfL - 0.01);
      addMesh(bodyGroup, kidneyGeo, trimMat, gx, grilleY + 0.08, halfL);
    });
    disposables.push(kidneyGeo, surroundGeo);
  } else if (style === 'amg_gt') {
    // Wide Panamericana grille with 9 vertical chrome slats
    const panGeo = new THREE.BoxGeometry(bodyW * 0.48, lowerH * 0.42, 0.09);
    addMesh(bodyGroup, panGeo, trimMat, 0, grilleY + 0.02, halfL - 0.01);
    const slatGeo = new THREE.BoxGeometry(0.02, lowerH * 0.38, 0.11);
    for (let s = -4; s <= 4; s++) {
      addMesh(bodyGroup, slatGeo, chromeMat, s * 0.09, grilleY + 0.02, halfL, 0, 0, 0, false);
    }
    disposables.push(panGeo, slatGeo);
  } else if (style === 'bugatti_chiron') {
    // Iconic Bugatti Horseshoe center arch grille
    const horseGeo = new THREE.TorusGeometry(0.24, 0.045, 8, 18, Math.PI * 1.38);
    addMesh(bodyGroup, horseGeo, chromeMat, 0, grilleY + 0.03, halfL + 0.01, 0, 0, -Math.PI * 0.19);
    const centerMeshGeo = new THREE.BoxGeometry(0.42, 0.28, 0.08);
    addMesh(bodyGroup, centerMeshGeo, trimMat, 0, grilleY, halfL - 0.01);
    disposables.push(horseGeo, centerMeshGeo);
  } else if (style === 'audi_r8') {
    // Wide hexagonal Singleframe honeycomb grille
    const hexGeo = new THREE.CylinderGeometry(0.44, 0.38, 0.08, 6);
    hexGeo.rotateX(Math.PI / 2);
    hexGeo.scale(1.25, 0.55, 1);
    addMesh(bodyGroup, hexGeo, trimMat, 0, grilleY, halfL - 0.01);
    disposables.push(hexGeo);
  } else if (style === 'nissan_gtr') {
    // Nissan V-motion trapezoidal grille + chrome V accent
    const vTrapGeo = new THREE.BoxGeometry(bodyW * 0.44, lowerH * 0.42, 0.09);
    addMesh(bodyGroup, vTrapGeo, trimMat, 0, grilleY, halfL - 0.01);
    const vBarGeo = new THREE.BoxGeometry(0.04, lowerH * 0.4, 0.1);
    [-1, 1].forEach((side) => {
      addMesh(bodyGroup, vBarGeo, chromeMat, side * 0.38, grilleY + 0.02, halfL, 0, 0, side * 0.26, false);
    });
    disposables.push(vTrapGeo, vBarGeo);
  } else if (style === 'ferrari_488' || style === 'ferrari_sf90') {
    // Blown S-duct front nose channel + wide Ferrari intake mouth
    const mouthGeo = new THREE.BoxGeometry(bodyW * 0.68, lowerH * 0.24, 0.1);
    addMesh(bodyGroup, mouthGeo, trimMat, 0, bodyBaseY + lowerH * 0.2, halfL - 0.02);
    const sDuctGeo = new THREE.BoxGeometry(0.42, 0.06, 0.38);
    addMesh(bodyGroup, sDuctGeo, trimMat, 0, bodyBaseY + hoodTopY - 0.02, halfL - 0.32, 0.2, 0, 0);
    disposables.push(mouthGeo, sDuctGeo);
  } else if (style === 'baja_nomad') {
    // Heavy tubular steel bullbar + skidplate
    const bullGeo = new THREE.BoxGeometry(bodyW * 0.78, 0.26, 0.16);
    addMesh(bodyGroup, bullGeo, trimMat, 0, bodyBaseY + 0.18, halfL + 0.06);
    const skidGeo = new THREE.BoxGeometry(bodyW * 0.52, 0.06, 0.38);
    addMesh(bodyGroup, skidGeo, chromeMat, 0, bodyBaseY + 0.03, halfL - 0.08, -0.35, 0, 0);
    disposables.push(bullGeo, skidGeo);
  } else if (style === 'obsidian_gt') {
    // Wide hexagonal supercar grille + aggressive angular outer brake ducts + cross splitter bar
    const hexGrilleGeo = new THREE.CylinderGeometry(0.42, 0.36, 0.09, 6);
    hexGrilleGeo.rotateX(Math.PI / 2);
    hexGrilleGeo.scale(1.48, 0.48, 1);
    addMesh(bodyGroup, hexGrilleGeo, trimMat, 0, grilleY + 0.01, halfL - 0.005);

    const grilleBarGeo = new THREE.BoxGeometry(bodyW * 0.46, 0.028, 0.05);
    addMesh(bodyGroup, grilleBarGeo, trimMat, 0, grilleY + 0.01, halfL + 0.032, 0, 0, 0, false);

    const sideDuctGeo = new THREE.BoxGeometry(bodyW * 0.23, lowerH * 0.3, 0.14);
    const ductBladeGeo = new THREE.BoxGeometry(bodyW * 0.21, 0.025, 0.16);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        sideDuctGeo,
        trimMat,
        side * (bodyW * 0.35),
        grilleY - 0.02,
        halfL - 0.05,
        0,
        side * -0.18,
        0
      );
      addMesh(
        bodyGroup,
        ductBladeGeo,
        paintMat,
        side * (bodyW * 0.35),
        grilleY - 0.02,
        halfL - 0.04,
        0,
        side * -0.18,
        side * 0.08
      );
    });
    disposables.push(hexGrilleGeo, grilleBarGeo, sideDuctGeo, ductBladeGeo);
  } else {
    // Sculpted triple radiator intakes (Porsche, Lambo, McLaren, Supra, Mustang, Challenger)
    const mainGrilleGeo = new THREE.BoxGeometry(bodyW * 0.54, lowerH * 0.32, 0.1);
    addMesh(bodyGroup, mainGrilleGeo, trimMat, 0, grilleY - 0.02, halfL - 0.01);
    const ductGeo = new THREE.BoxGeometry(bodyW * 0.2, lowerH * 0.24, 0.12);
    [-1, 1].forEach((side) => {
      addMesh(bodyGroup, ductGeo, carbonMat, side * (bodyW * 0.34), grilleY - 0.02, halfL - 0.04);
    });
    disposables.push(mainGrilleGeo, ductGeo);
  }

  // Model-specific Hood Power Domes, Shaker Scoops & NACA Vents
  if (style === 'challenger_srt') {
    const shakerGeo = new THREE.BoxGeometry(0.48, 0.11, 0.72);
    addMesh(bodyGroup, shakerGeo, trimMat, 0, bodyBaseY + hoodTopY + 0.05, halfL * 0.44, 0.06, 0, 0);
    disposables.push(shakerGeo);
  } else if (style === 'bmw_m4' || style === 'mustang_dh' || style === 'amg_gt') {
    const bulgeGeo = new THREE.BoxGeometry(bodyW * 0.3, 0.065, d.length * 0.26);
    addMesh(
      bodyGroup,
      bulgeGeo,
      paintMat,
      0,
      bodyBaseY + hoodTopY + 0.02,
      halfL * 0.44,
      d.hoodSlope * 0.32,
      0,
      0
    );
    disposables.push(bulgeGeo);
  } else if (style === 'porsche_gt3rs') {
    const nacaGeo = new THREE.BoxGeometry(0.22, 0.03, 0.26);
    [-0.24, 0.24].forEach((nx) => {
      addMesh(bodyGroup, nacaGeo, carbonMat, nx, bodyBaseY + hoodTopY + 0.02, halfL * 0.56, 0.2, 0, 0);
    });
    disposables.push(nacaGeo);
  } else if (style === 'obsidian_gt') {
    // Sculpted dual hood character creases + sunken aero extractor vents
    const hoodCreaseGeo = new THREE.BoxGeometry(0.06, 0.03, d.length * 0.24);
    const hoodVentGeo = new THREE.BoxGeometry(0.18, 0.028, 0.24);
    [-0.3, 0.3].forEach((hx) => {
      addMesh(
        bodyGroup,
        hoodCreaseGeo,
        paintMat,
        hx,
        bodyBaseY + hoodTopY + 0.045,
        halfL * 0.46,
        d.hoodSlope * 0.45,
        hx * -0.18,
        0
      );
      addMesh(
        bodyGroup,
        hoodVentGeo,
        trimMat,
        hx * 0.65,
        bodyBaseY + hoodTopY + 0.028,
        halfL * 0.42,
        d.hoodSlope * 0.45,
        0,
        0
      );
    });
    disposables.push(hoodCreaseGeo, hoodVentGeo);
  }

  // Front Carbon Splitter & Dive-Plane Canards
  if (style !== 'baja_nomad') {
    const splitterDepth = custom.bodyKit === 'stock' ? 0.2 : 0.34;
    const splitterGeo = new THREE.BoxGeometry(
      bodyW + (custom.bodyKit === 'widebody' ? 0.1 : 0.03),
      0.048,
      splitterDepth
    );
    addMesh(bodyGroup, splitterGeo, prof.isSuvOrTruck ? trimMat : carbonMat, 0, bodyBaseY + 0.015, halfL - 0.02);
    disposables.push(splitterGeo);
  }

  if (
    custom.bodyKit === 'widebody' ||
    style === 'gt3_racer' ||
    style === 'lambo_aventador' ||
    style === 'koenigsegg_jesko'
  ) {
    const canardGeo = new THREE.BoxGeometry(0.18, 0.038, 0.24);
    [-1, 1].forEach((side) => {
      addMesh(
        bodyGroup,
        canardGeo,
        carbonMat,
        side * (bodyW * 0.5),
        bodyBaseY + lowerH * 0.25,
        halfL - 0.18,
        0.18,
        0,
        side * 0.25
      );
    });
    disposables.push(canardGeo);
  }

  // Rear Carbon Diffuser with Vertical Venturi Fins & Side Skirts
  const diffGeo = new THREE.BoxGeometry(bodyW * 0.84, 0.13, 0.25);
  addMesh(bodyGroup, diffGeo, carbonMat, 0, bodyBaseY + 0.055, -halfL + 0.04);
  const finGeo = new THREE.BoxGeometry(0.028, 0.14, 0.25);
  [-0.36, -0.14, 0.14, 0.36].forEach((fx) => {
    addMesh(bodyGroup, finGeo, carbonMat, fx * (bodyW * 0.5), bodyBaseY + 0.055, -halfL + 0.01);
  });
  const skirtGeo = new THREE.BoxGeometry(
    bodyW + (custom.bodyKit === 'widebody' ? 0.1 : 0.02),
    0.075,
    d.wheelbase * 0.72
  );
  addMesh(bodyGroup, skirtGeo, prof.isSuvOrTruck ? trimMat : carbonMat, 0, bodyBaseY + 0.04, 0);
  disposables.push(diffGeo, finGeo, skirtGeo);

  // 7. Model-Specific Multi-Element Headlights, Clear Lenses, Taillights & Indicators
  const indGeo = new THREE.BoxGeometry(0.12, 0.036, 0.07);
  const headlightSpots: THREE.SpotLight[] = [];
  const lensGeo = new THREE.BoxGeometry(0.36, 0.1, 0.04);
  const roundBeamGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.05, 14);
  roundBeamGeo.rotateX(Math.PI / 2);
  const drlBarGeo = new THREE.BoxGeometry(0.32, 0.028, 0.045);
  const yArmGeo = new THREE.BoxGeometry(0.14, 0.026, 0.04);
  const tailQuadGeo = new THREE.TorusGeometry(0.068, 0.022, 8, 16);
  const tailStripGeo = new THREE.BoxGeometry(0.42, 0.055, 0.06);
  const tailFullBarGeo = new THREE.BoxGeometry(bodyW * 0.84, 0.052, 0.06);
  const revStripGeo = new THREE.BoxGeometry(0.14, 0.026, 0.055);
  const drlLVertGeo = new THREE.BoxGeometry(0.028, 0.085, 0.045);

  const isLamboStyle =
    style === 'lambo_huracan' || style === 'lambo_aventador' || style === 'lambo_revuelto';
  const isQuadRoundTail =
    style === 'nissan_gtr' || style === 'ferrari_488' || style === 'ferrari_sf90';
  const isFullBarTail =
    style === 'porsche_gt3rs' ||
    style === 'bugatti_chiron' ||
    style === 'challenger_srt' ||
    style === 'suv_x6m';

  if (isFullBarTail) {
    addMesh(bodyGroup, tailFullBarGeo, brakeLightMat, 0, bodyBaseY + rearFasciaY * 0.92, -halfL + 0.01, 0, 0, 0, false);
  }

  [-1, 1].forEach((side) => {
    const hlX = side * (bodyW * 0.34);
    const hlY = bodyBaseY + lowerH * (prof.isMidEngine ? 0.56 : 0.64);
    const hlZ = halfL - 0.06;

    if (style === 'porsche_gt3rs') {
      // Iconic upright round/oval frog-eye fender-mounted headlights
      const podGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.1, 18);
      podGeo.rotateX(Math.PI / 2 - 0.35);
      addMesh(bodyGroup, podGeo, trimMat, hlX, hlY + 0.04, hlZ - 0.06, 0, side * -0.1, 0, false);
      addMesh(bodyGroup, roundBeamGeo, headlightMat, hlX, hlY + 0.05, hlZ - 0.02, -0.35, 0, 0, false);
      disposables.push(podGeo);
    } else if (style === 'challenger_srt') {
      // Classic quad round halo headlights
      addMesh(bodyGroup, roundBeamGeo, headlightMat, hlX - side * 0.07, hlY, hlZ + 0.02, 0, 0, 0, false);
      addMesh(bodyGroup, roundBeamGeo, headlightMat, hlX + side * 0.07, hlY, hlZ + 0.02, 0, 0, 0, false);
    } else if (style === 'bugatti_chiron') {
      // Quad-LED horizontal cube bar per side
      for (let q = 0; q < 4; q++) {
        addMesh(
          bodyGroup,
          yArmGeo,
          headlightMat,
          hlX + side * (-0.1 + q * 0.065),
          hlY,
          hlZ + 0.02,
          0,
          side * -0.12,
          0,
          false
        );
      }
    } else if (isLamboStyle) {
      // Razor Y-shaped DRL signature
      addMesh(bodyGroup, drlBarGeo, headlightMat, hlX, hlY, hlZ + 0.02, 0, side * -0.18, side * 0.14, false);
      addMesh(bodyGroup, yArmGeo, headlightMat, hlX + side * 0.1, hlY + 0.04, hlZ + 0.02, 0, 0, side * 0.65, false);
      addMesh(bodyGroup, yArmGeo, headlightMat, hlX + side * 0.1, hlY - 0.04, hlZ + 0.02, 0, 0, side * -0.65, false);
    } else if (style === 'mclaren_720s') {
      // Deep aero eye-socket housing + boomerang LED
      const socketGeo = new THREE.BoxGeometry(0.38, 0.16, 0.16);
      addMesh(bodyGroup, socketGeo, trimMat, hlX, hlY - 0.02, hlZ - 0.02, 0, side * -0.18, 0, false);
      addMesh(bodyGroup, drlBarGeo, headlightMat, hlX, hlY + 0.01, hlZ + 0.04, 0, side * -0.18, side * -0.18, false);
      disposables.push(socketGeo);
    } else if (style === 'obsidian_gt') {
      // Smoked headlight recess + crisp L-shaped white LED DRL + twin LED projector lenses
      const recessGeo = new THREE.BoxGeometry(0.4, 0.12, 0.09);
      addMesh(bodyGroup, recessGeo, trimMat, hlX, hlY, hlZ - 0.01, 0, side * -0.18, side * -0.08, false);
      addMesh(bodyGroup, drlBarGeo, headlightMat, hlX, hlY - 0.03, hlZ + 0.035, 0, side * -0.18, side * -0.06, false);
      addMesh(bodyGroup, drlLVertGeo, headlightMat, hlX + side * 0.15, hlY + 0.01, hlZ + 0.01, 0, side * -0.18, side * 0.25, false);
      addMesh(bodyGroup, roundBeamGeo, headlightMat, hlX - side * 0.05, hlY + 0.012, hlZ + 0.022, 0, side * -0.18, 0, false);
      addMesh(bodyGroup, roundBeamGeo, headlightMat, hlX + side * 0.05, hlY + 0.015, hlZ + 0.018, 0, side * -0.18, 0, false);
      addMesh(bodyGroup, lensGeo, lensCoverMat, hlX, hlY, hlZ + 0.045, 0, side * -0.18, side * -0.08, false);
      disposables.push(recessGeo);
    } else {
      // Sculpted clear lens + projector + twin DRL blade (BMW angel eyes, AMG, Ferrari, Audi, Mustang, Supra, GT-R)
      addMesh(bodyGroup, lensGeo, lensCoverMat, hlX, hlY, hlZ + 0.04, 0, side * -0.14, 0, false);
      addMesh(bodyGroup, drlBarGeo, headlightMat, hlX, hlY - 0.015, hlZ + 0.03, 0, side * -0.14, 0, false);
      addMesh(bodyGroup, roundBeamGeo, headlightMat, hlX - side * 0.06, hlY + 0.01, hlZ + 0.02, 0, side * -0.14, 0, false);
    }

    // Side indicators (left = +X, right = -X)
    const indMat = side > 0 ? leftIndicatorMat : rightIndicatorMat;
    addMesh(bodyGroup, indGeo, indMat, side * (bodyW * 0.45), hlY - 0.04, hlZ - 0.05, 0, 0, 0, false);
    addMesh(bodyGroup, indGeo, indMat, side * (bodyW * 0.44), bodyBaseY + rearFasciaY * 0.85, -halfL + 0.02, 0, 0, 0, false);

    // Reverse light strips (white LED bar activated in Reverse gear)
    addMesh(bodyGroup, revStripGeo, reverseLightMat, side * (bodyW * 0.21), bodyBaseY + rearFasciaY * 0.84, -halfL + 0.008, 0, 0, 0, false);

    // Model-Specific Taillights
    if (isQuadRoundTail) {
      // Nissan GT-R R35 & Ferrari 488/SF90 signature twin circular lamps per side
      addMesh(bodyGroup, tailQuadGeo, brakeLightMat, side * (bodyW * 0.25), bodyBaseY + rearFasciaY * 0.92, -halfL + 0.01, 0, 0, 0, false);
      addMesh(bodyGroup, tailQuadGeo, brakeLightMat, side * (bodyW * 0.39), bodyBaseY + rearFasciaY * 0.92, -halfL + 0.01, 0, 0, 0, false);
    } else if (style === 'mustang_dh') {
      // Iconic Mustang tri-bar vertical tail lamps
      const triGeo = new THREE.BoxGeometry(0.055, 0.14, 0.06);
      for (let b = 0; b < 3; b++) {
        addMesh(
          bodyGroup,
          triGeo,
          brakeLightMat,
          side * (bodyW * 0.24 + b * 0.09),
          bodyBaseY + rearFasciaY * 0.9,
          -halfL + 0.01,
          0,
          0,
          side * -0.12,
          false
        );
      }
      disposables.push(triGeo);
    } else if (isLamboStyle) {
      // Y-arrow Lamborghini rear lights
      addMesh(bodyGroup, tailStripGeo, brakeLightMat, side * (bodyW * 0.31), bodyBaseY + rearFasciaY * 0.9, -halfL + 0.01, 0, side * 0.12, 0, false);
      addMesh(bodyGroup, yArmGeo, brakeLightMat, side * (bodyW * 0.22), bodyBaseY + rearFasciaY * 0.95, -halfL, 0, 0, side * 0.6, false);
    } else if (style === 'obsidian_gt') {
      // Sharp blade LED taillights with aggressive upward outer tick
      addMesh(bodyGroup, tailStripGeo, brakeLightMat, side * (bodyW * 0.32), bodyBaseY + rearFasciaY * 0.91, -halfL + 0.01, 0, side * 0.14, side * 0.08, false);
      addMesh(bodyGroup, drlLVertGeo, brakeLightMat, side * (bodyW * 0.41), bodyBaseY + rearFasciaY * 0.95, -halfL + 0.01, 0, side * 0.14, side * -0.32, false);
    } else if (!isFullBarTail) {
      addMesh(
        bodyGroup,
        tailStripGeo,
        brakeLightMat,
        side * (bodyW * 0.31),
        bodyBaseY + rearFasciaY * 0.9,
        -halfL + 0.01,
        0,
        side * 0.1,
        0,
        false
      );
    }

    if (enableHeadlightSpots && !isSoftwareGl) {
      const spot = new THREE.SpotLight(0xe0f2fe, 0, 68, Math.PI / 4.5, 0.65, 1.55);
      spot.position.set(side * (bodyW * 0.32), hlY, halfL + 0.12);
      spot.target.position.set(side * (bodyW * 0.22), 0, halfL + 28);
      bodyGroup.add(spot);
      bodyGroup.add(spot.target);
      headlightSpots.push(spot);
    }
  });
  disposables.push(indGeo, lensGeo, roundBeamGeo, drlBarGeo, yArmGeo, tailQuadGeo, tailStripGeo, tailFullBarGeo, revStripGeo, drlLVertGeo);

  // 8. Exhaust Tips (High Center / Quad / Teardrop) & Nitro Flame Cones
  const exGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.24, 12);
  exGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.068, 0.62, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMeshes: THREE.Mesh[] = [];

  const highCenterExhaust =
    style === 'lambo_aventador' ||
    style === 'lambo_revuelto' ||
    style === 'ferrari_sf90' ||
    style === 'mclaren_720s' ||
    style === 'koenigsegg_jesko';
  const lowCenterExhaust = style === 'porsche_gt3rs' || style === 'lambo_huracan';
  const exOffsets = highCenterExhaust || lowCenterExhaust
    ? [-0.14, 0.14]
    : [-bodyW * 0.32, -bodyW * 0.23, bodyW * 0.23, bodyW * 0.32];
  const exY = highCenterExhaust
    ? bodyBaseY + lowerH * 0.56
    : lowCenterExhaust
    ? bodyBaseY + 0.18
    : bodyBaseY + 0.11;

  exOffsets.forEach((ox, idx) => {
    addMesh(bodyGroup, exGeo, chromeMat, ox, exY, -halfL - 0.03, 0, 0, 0, false);
    if (idx === 0 || idx === exOffsets.length - 1) {
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ox, exY, -halfL - 0.38);
      flame.visible = false;
      bodyGroup.add(flame);
      flameMeshes.push(flame);
    }
  });
  disposables.push(exGeo, flameGeo);

  // 9. Custom Spoiler / GT3 Swan-Neck Wing / Koenigsegg Twin Absolut Fins / Baja Roof Rack
  if (style === 'koenigsegg_jesko') {
    const finStabilizerGeo = new THREE.BoxGeometry(0.04, 0.34, 0.62);
    [-0.46, 0.46].forEach((fx) => {
      addMesh(bodyGroup, finStabilizerGeo, carbonMat, fx, bodyBaseY + rearDeckY + 0.16, -halfL + 0.42, -0.18, 0, 0);
    });
    disposables.push(finStabilizerGeo);
  }

  if (custom.spoilerStyle === 'ducktail') {
    const duckGeo = new THREE.BoxGeometry(bodyW * 0.84, 0.09, 0.2);
    addMesh(bodyGroup, duckGeo, paintMat, 0, bodyBaseY + rearDeckY + 0.04, -halfL + 0.18, 0.3, 0, 0);
    disposables.push(duckGeo);
  } else if (custom.spoilerStyle === 'gtwing') {
    const wingGeo = new THREE.BoxGeometry(bodyW * 1.05, 0.042, 0.32);
    const endPlateGeo = new THREE.BoxGeometry(0.032, 0.2, 0.38);
    const strutGeo = new THREE.BoxGeometry(0.04, 0.32, 0.16);
    const wingY = bodyBaseY + rearDeckY + 0.32;
    const wingZ = -halfL + 0.18;
    addMesh(bodyGroup, wingGeo, carbonMat, 0, wingY, wingZ, -0.09, 0, 0);
    [-1, 1].forEach((side) => {
      addMesh(bodyGroup, endPlateGeo, paintMat, side * (bodyW * 0.525), wingY - 0.03, wingZ);
      addMesh(bodyGroup, strutGeo, carbonMat, side * (bodyW * 0.26), wingY - 0.16, wingZ + 0.02);
    });
    disposables.push(wingGeo, endPlateGeo, strutGeo);
  } else if (custom.spoilerStyle === 'bajarack') {
    const rackGeo = new THREE.BoxGeometry(bodyW * 0.72, 0.055, d.cabinLength * 0.72);
    addMesh(bodyGroup, rackGeo, trimMat, 0, bodyBaseY + roofPeakY + 0.02, d.cabinOffsetZ - 0.08);
    const lightBarGeo = new THREE.BoxGeometry(bodyW * 0.58, 0.065, 0.1);
    addMesh(
      bodyGroup,
      lightBarGeo,
      headlightMat,
      0,
      bodyBaseY + roofPeakY + 0.08,
      d.cabinOffsetZ + d.cabinLength * 0.22,
      0,
      0,
      0,
      false
    );
    disposables.push(rackGeo, lightBarGeo);
  }

  // 10. 4 Detailed Wheels (7 Distinct Rim Geometries, Brake Discs, Calipers, Lug Bolts & Sidewalls)
  const wheelGroups: THREE.Group[] = [];
  const wheelMeshes: THREE.Group[] = [];

  const tireGeo = new THREE.CylinderGeometry(d.wheelRadius, d.wheelRadius, d.wheelWidth, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const sidewallGeo = new THREE.TorusGeometry(d.wheelRadius * 0.8, d.wheelWidth * 0.22, 8, 24);
  sidewallGeo.rotateY(Math.PI / 2);

  const rimRadius = d.wheelRadius * 0.69;
  const rimBarrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, d.wheelWidth * 0.88, 24, 1, true);
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const rimLipGeo = new THREE.TorusGeometry(rimRadius, 0.022, 8, 24);
  rimLipGeo.rotateY(Math.PI / 2);

  const rotorGeo = new THREE.CylinderGeometry(d.wheelRadius * 0.55, d.wheelRadius * 0.55, 0.036, 22);
  rotorGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(
    d.wheelRadius * (custom.rimStyle === 'centerlock' ? 0.19 : 0.16),
    d.wheelRadius * (custom.rimStyle === 'centerlock' ? 0.19 : 0.16),
    d.wheelWidth * 0.94,
    custom.rimStyle === 'centerlock' ? 6 : 14
  );
  hubGeo.rotateZ(Math.PI / 2);

  const spokeCount =
    custom.rimStyle === 'multispoke'
      ? 10
      : custom.rimStyle === 'yspoke'
      ? 7
      : custom.rimStyle === 'carbon5' || custom.rimStyle === 'deepdish'
      ? 5
      : custom.rimStyle === 'turbine'
      ? 12
      : custom.rimStyle === 'rally'
      ? 6
      : 8;

  const spokeGeo = new THREE.BoxGeometry(
    0.026,
    rimRadius * (custom.rimStyle === 'yspoke' ? 0.55 : 0.92),
    custom.rimStyle === 'carbon5' || custom.rimStyle === 'rally' ? 0.048 : 0.024
  );
  const yForkGeo = new THREE.BoxGeometry(0.022, rimRadius * 0.44, 0.02);
  const lugGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.025, 6);
  lugGeo.rotateZ(Math.PI / 2);
  const caliperGeo = new THREE.BoxGeometry(0.075, d.wheelRadius * 0.36, d.wheelRadius * 0.24);

  disposables.push(
    tireGeo,
    sidewallGeo,
    rimBarrelGeo,
    rimLipGeo,
    rotorGeo,
    hubGeo,
    spokeGeo,
    yForkGeo,
    lugGeo,
    caliperGeo
  );

  const wheelPositions: Array<[number, number, number]> = [
    [halfTrack, d.wheelRadius, halfWB],   // FL (+X left)
    [-halfTrack, d.wheelRadius, halfWB],  // FR (-X right)
    [halfTrack, d.wheelRadius, -halfWB],  // RL
    [-halfTrack, d.wheelRadius, -halfWB], // RR
  ];

  wheelPositions.forEach(([wx, wy, wz], idx) => {
    const isLeft = idx % 2 === 0;
    const outerSign = isLeft ? 1 : -1;

    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wy, wz);
    root.add(steerPivot);
    wheelGroups.push(steerPivot);

    // Stationary Painted Brake Caliper gripping ventilated disc
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(outerSign * (d.wheelWidth * 0.14), 0.06, -d.wheelRadius * 0.34);
    steerPivot.add(caliper);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);
    wheelMeshes.push(spinGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    const sidewall = new THREE.Mesh(sidewallGeo, tireMat);
    sidewall.position.x = outerSign * (d.wheelWidth * 0.36);
    spinGroup.add(sidewall);

    const barrel = new THREE.Mesh(rimBarrelGeo, trimMat);
    spinGroup.add(barrel);

    const lip = new THREE.Mesh(
      rimLipGeo,
      custom.rimStyle === 'deepdish' ? chromeMat : rimMat
    );
    lip.position.x = outerSign * (d.wheelWidth * 0.44);
    spinGroup.add(lip);

    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.x = outerSign * (d.wheelWidth * 0.12);
    spinGroup.add(rotor);

    const hubMat =
      custom.rimStyle === 'carbon5' || custom.rimStyle === 'centerlock' ? caliperMat : chromeMat;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    spinGroup.add(hub);

    const spokeX = outerSign * (d.wheelWidth * (custom.rimStyle === 'deepdish' ? 0.22 : 0.38));

    // 5 lug bolts around hub (except centerlock)
    if (custom.rimStyle !== 'centerlock') {
      for (let b = 0; b < 5; b++) {
        const lug = new THREE.Mesh(lugGeo, chromeMat);
        const ba = (b / 5) * Math.PI * 2;
        lug.position.set(
          outerSign * (d.wheelWidth * 0.42),
          Math.cos(ba) * rimRadius * 0.19,
          Math.sin(ba) * rimRadius * 0.19
        );
        spinGroup.add(lug);
      }
    }

    for (let s = 0; s < spokeCount; s++) {
      const angle = (s / spokeCount) * Math.PI * 2;
      if (custom.rimStyle === 'yspoke') {
        const stem = new THREE.Mesh(spokeGeo, rimMat);
        stem.position.set(
          spokeX,
          Math.cos(angle) * rimRadius * 0.32,
          Math.sin(angle) * rimRadius * 0.32
        );
        stem.rotation.x = angle;
        spinGroup.add(stem);

        [-0.22, 0.22].forEach((forkOffset) => {
          const fork = new THREE.Mesh(yForkGeo, rimMat);
          const fa = angle + forkOffset;
          fork.position.set(
            spokeX,
            Math.cos(fa) * rimRadius * 0.72,
            Math.sin(fa) * rimRadius * 0.72
          );
          fork.rotation.x = angle + forkOffset * 1.4;
          spinGroup.add(fork);
        });
      } else {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.position.set(
          spokeX,
          Math.cos(angle) * rimRadius * 0.48,
          Math.sin(angle) * rimRadius * 0.48
        );
        spoke.rotation.x = angle + (custom.rimStyle === 'turbine' ? 0.4 : 0);
        spinGroup.add(spoke);
      }
    }
  });

  // 11. Articulated Seated 3D Driver inside Cabin (mirrors player outfit, hair, sunglasses & animates steering/G-forces)
  const carDriverGroup = new THREE.Group();
  carDriverGroup.position.set(0.3, bodyBaseY + lowerH * 0.64, d.cabinOffsetZ - 0.13);
  carDriverGroup.visible = false;
  bodyGroup.add(carDriverGroup);

  const drvJacketMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.56 });
  const drvShirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const drvPantsMat = new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.8 });
  const drvSkinMat = new THREE.MeshStandardMaterial({ color: 0xd19a72, roughness: 0.66 });
  const drvHairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.82 });
  const drvShadesMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.12, metalness: 0.86 });

  const drvTorsoPivot = new THREE.Group();
  drvTorsoPivot.rotation.x = -0.16;
  carDriverGroup.add(drvTorsoPivot);

  const drvTorsoGeo = new THREE.BoxGeometry(0.3, 0.38, 0.18);
  const drvShirtGeo = new THREE.BoxGeometry(0.11, 0.34, 0.03);
  const drvHeadGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const drvHairGeo = new THREE.IcosahedronGeometry(0.118, 1);
  const drvShadesGeo = new THREE.BoxGeometry(0.17, 0.044, 0.06);
  const drvArmGeo = new THREE.BoxGeometry(0.078, 0.3, 0.078);
  const drvLegGeo = new THREE.BoxGeometry(0.11, 0.3, 0.12);

  addMesh(drvTorsoPivot, drvTorsoGeo, drvJacketMat, 0, 0.16, 0, 0, 0, 0, false);
  addMesh(drvTorsoPivot, drvShirtGeo, drvShirtMat, 0, 0.16, 0.088, 0, 0, 0, false);

  const drvHeadPivot = new THREE.Group();
  drvHeadPivot.position.set(0, 0.43, 0.02);
  drvTorsoPivot.add(drvHeadPivot);
  addMesh(drvHeadPivot, drvHeadGeo, drvSkinMat, 0, 0, 0, 0, 0, 0, false);
  addMesh(drvHeadPivot, drvHairGeo, drvHairMat, 0, 0.042, -0.01, 0, 0, 0, false);
  const drvShadesMesh = addMesh(drvHeadPivot, drvShadesGeo, drvShadesMat, 0, 0.012, 0.088, 0, 0, 0, false);

  const drvLeftArm = new THREE.Group();
  drvLeftArm.position.set(0.17, 0.3, 0.02);
  drvLeftArm.rotation.x = -1.16;
  drvLeftArm.rotation.z = -0.18;
  drvTorsoPivot.add(drvLeftArm);
  addMesh(drvLeftArm, drvArmGeo, drvJacketMat, 0, -0.13, 0, 0, 0, 0, false);

  const drvRightArm = new THREE.Group();
  drvRightArm.position.set(-0.17, 0.3, 0.02);
  drvRightArm.rotation.x = -1.16;
  drvRightArm.rotation.z = 0.18;
  drvTorsoPivot.add(drvRightArm);
  addMesh(drvRightArm, drvArmGeo, drvJacketMat, 0, -0.13, 0, 0, 0, 0, false);

  [-0.08, 0.08].forEach((lx) => {
    addMesh(carDriverGroup, drvLegGeo, drvPantsMat, lx, -0.02, 0.14, 1.35, 0, 0, false);
  });

  disposables.push(
    drvJacketMat,
    drvShirtMat,
    drvPantsMat,
    drvSkinMat,
    drvHairMat,
    drvShadesMat,
    drvTorsoGeo,
    drvShirtGeo,
    drvHeadGeo,
    drvHairGeo,
    drvShadesGeo,
    drvArmGeo,
    drvLegGeo
  );

  let driverEnabled = false;

  return {
    root,
    bodyGroup,
    steeringWheelGroup,
    wheelGroups,
    wheelMeshes,
    paintMat,
    glassMat,
    brakeLightMat,
    reverseLightMat,
    headlightMat,
    leftIndicatorMat,
    rightIndicatorMat,
    flameMeshes,
    headlightSpots,
    setRiderVisible: (v: boolean) => {
      driverEnabled = v;
      carDriverGroup.visible = v;
    },
    setRiderAppearance: (
      topColor: string,
      pantsColor: string,
      skinColor?: string,
      hairColor?: string,
      hasShades?: boolean,
      shirtColor?: string
    ) => {
      drvJacketMat.color.set(topColor);
      drvPantsMat.color.set(pantsColor);
      if (skinColor) drvSkinMat.color.set(skinColor);
      if (hairColor) drvHairMat.color.set(hairColor);
      if (typeof hasShades === 'boolean') drvShadesMesh.visible = hasShades;
      if (shirtColor) drvShirtMat.color.set(shirtColor);
    },
    updateDrivingPose: (
      steerAngle: number,
      forwardSpeed: number,
      throttle: number,
      brake: number,
      hideDriver = false
    ) => {
      carDriverGroup.visible = driverEnabled && !hideDriver;
      if (!carDriverGroup.visible) return;
      const speedNorm = Math.min(1, Math.abs(forwardSpeed) / 24);
      const wheelTurn = steerAngle * 2.2;
      drvLeftArm.rotation.x = -1.16 + wheelTurn * 0.24;
      drvRightArm.rotation.x = -1.16 - wheelTurn * 0.24;
      drvLeftArm.rotation.y = wheelTurn * 0.18;
      drvRightArm.rotation.y = wheelTurn * 0.18;
      drvTorsoPivot.rotation.x = -0.16 + brake * 0.09 - throttle * 0.06;
      drvTorsoPivot.rotation.z = -steerAngle * speedNorm * 0.16;
      drvHeadPivot.rotation.y = steerAngle * 0.42;
      drvHeadPivot.rotation.z = -steerAngle * speedNorm * 0.08;
    },
    setWetness: (wet: boolean) => {
      paintMat.clearcoat = wet ? Math.max(baseClearcoat, 0.85) : baseClearcoat;
      paintMat.clearcoatRoughness = wet ? 0.025 : baseClearcoatRoughness;
      paintMat.envMapIntensity = wet ? baseEnvIntensity * 1.18 : baseEnvIntensity;
      glassMat.roughness = wet ? 0.02 : 0.04;
      glassMat.envMapIntensity = wet ? 1.85 : 1.65;
    },
    dispose: () => {
      disposables.forEach((item) => item.dispose());
    },
  };
}
