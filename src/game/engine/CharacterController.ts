import * as THREE from 'three';
import {
  DEFAULT_CHARACTER_APPEARANCE,
  getEyeColorById,
  getEyewearItemById,
  getFacialHairItemById,
  getHairstyleItemById,
  getHatItemById,
  getPantsItemById,
  getShoeItemById,
  getSkinToneById,
  getTopItemById,
  HairstyleShape,
  HatShape,
} from '../data/characterItems';
import { getGroundHeight, getRoadInfo, WATER_LEVEL_Y, WORLD_HALF_SIZE } from '../data/worldMap';
import { OnFootInput } from '../input/InputManager';
import { getNearbyColliders, StaticCollider } from '../physics/VehiclePhysics';
import { CharacterAppearance, SurfaceType, WeaponId } from '../types';

export interface CharacterModel {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  weaponHandAnchor: THREE.Group;
  shadow: THREE.Mesh;
  jacketMat: THREE.MeshStandardMaterial;
  applyAppearance: (appearance: CharacterAppearance) => void;
  dispose: () => void;
}

export function buildProtagonistMesh(
  appearanceOrColor: CharacterAppearance | number = DEFAULT_CHARACTER_APPEARANCE,
  legacyPantsColor = 0x1e293b,
  legacySkinColor = 0xd8a47f
): CharacterModel {
  const disposables: Array<{ dispose: () => void }> = [];
  const initialAppearance: CharacterAppearance =
    typeof appearanceOrColor === 'number'
      ? {
          ...DEFAULT_CHARACTER_APPEARANCE,
        }
      : { ...DEFAULT_CHARACTER_APPEARANCE, ...appearanceOrColor };

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: typeof appearanceOrColor === 'number' ? appearanceOrColor : 0x111318,
    roughness: 0.7,
    metalness: 0.08,
    envMapIntensity: 0.85,
  });
  const varsitySleeveMat = new THREE.MeshStandardMaterial({
    color: 0x171a22,
    roughness: 0.3,
    metalness: 0.18,
    envMapIntensity: 1.35,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68, envMapIntensity: 0.75 });
  const ribStripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.52 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: legacyPantsColor, roughness: 0.82, envMapIntensity: 0.65 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, envMapIntensity: 1.15 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: legacySkinColor, roughness: 0.58, envMapIntensity: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.76 });
  const beardMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.84 });
  const watchMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.26,
    metalness: 0.74,
    envMapIntensity: 1.45,
  });
  const shadesFrameMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    roughness: 0.2,
    metalness: 0.82,
    envMapIntensity: 1.35,
  });
  const shadesLensMat = new THREE.MeshStandardMaterial({
    color: 0x050810,
    roughness: 0.06,
    metalness: 0.92,
    envMapIntensity: 1.85,
  });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.25 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });
  const hatAccentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });

  let shadowTex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(2, 4, 10, 0.85)');
      grad.addColorStop(0.55, 'rgba(2, 4, 10, 0.38)');
      grad.addColorStop(1, 'rgba(2, 4, 10, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      shadowTex = new THREE.CanvasTexture(c);
      shadowTex.colorSpace = THREE.SRGBColorSpace;
    }
  }

  const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: shadowTex,
    transparent: true,
    opacity: shadowTex ? 0.68 : 0.38,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.03;
  shadow.userData.skipAO = true;
  root.add(shadow);

  // Pelvis
  const pelvisGeo = new THREE.BoxGeometry(0.35, 0.16, 0.22);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const chestGeo = new THREE.BoxGeometry(0.42, 0.48, 0.24);
  const chest = new THREE.Mesh(chestGeo, jacketMat);
  chest.position.y = 0.26;
  chest.castShadow = true;
  torso.add(chest);

  const chestTrimGeo = new THREE.BoxGeometry(0.428, 0.05, 0.248);
  const chestTrim = new THREE.Mesh(chestTrimGeo, shirtMat);
  chestTrim.position.set(0, 0.055, 0);
  torso.add(chestTrim);

  // Open Varsity Jacket Layered Panels & Crisp White T-Shirt Center
  const varsityGroup = new THREE.Group();
  torso.add(varsityGroup);
  const teeCenterGeo = new THREE.BoxGeometry(0.18, 0.48, 0.25);
  const teeCenter = new THREE.Mesh(teeCenterGeo, shirtMat);
  teeCenter.position.set(0, 0.26, 0.008);
  teeCenter.castShadow = true;
  const teeBottomHemGeo = new THREE.BoxGeometry(0.36, 0.055, 0.236);
  const teeBottomHem = new THREE.Mesh(teeBottomHemGeo, shirtMat);
  teeBottomHem.position.set(0, 0.015, 0.004);
  const varsityLapelGeo = new THREE.BoxGeometry(0.135, 0.46, 0.256);
  [-1, 1].forEach((side) => {
    const panel = new THREE.Mesh(varsityLapelGeo, jacketMat);
    panel.position.set(side * 0.148, 0.265, 0.005);
    panel.castShadow = true;
    varsityGroup.add(panel);
  });
  const varsityWaistRibGeo = new THREE.BoxGeometry(0.432, 0.052, 0.254);
  const varsityWaistRib = new THREE.Mesh(varsityWaistRibGeo, jacketMat);
  varsityWaistRib.position.set(0, 0.058, 0.002);
  const varsityWaistStripeGeo = new THREE.BoxGeometry(0.436, 0.014, 0.258);
  const varsityWaistStripe = new THREE.Mesh(varsityWaistStripeGeo, ribStripeMat);
  varsityWaistStripe.position.set(0, 0.06, 0.003);
  const varsityCollarStripeGeo = new THREE.BoxGeometry(0.24, 0.022, 0.258);
  const varsityCollarStripe = new THREE.Mesh(varsityCollarStripeGeo, ribStripeMat);
  varsityCollarStripe.position.set(0, 0.505, 0.005);
  varsityGroup.add(teeCenter, teeBottomHem, varsityWaistRib, varsityWaistStripe, varsityCollarStripe);

  const collarGeo = new THREE.BoxGeometry(0.22, 0.12, 0.25);
  const collar = new THREE.Mesh(collarGeo, shirtMat);
  collar.position.set(0, 0.47, 0.01);
  torso.add(collar);

  const hoodGeo = new THREE.BoxGeometry(0.28, 0.16, 0.16);
  const hood = new THREE.Mesh(hoodGeo, jacketMat);
  hood.position.set(0, 0.5, -0.11);
  hood.castShadow = true;
  torso.add(hood);

  const backpackGeo = new THREE.BoxGeometry(0.3, 0.36, 0.14);
  const backpack = new THREE.Mesh(backpackGeo, packMat);
  backpack.position.set(0, 0.27, -0.17);
  backpack.castShadow = true;
  torso.add(backpack);

  // Head & Sculpted Facial Features
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  torso.add(head);

  const neckGeo = new THREE.CylinderGeometry(0.064, 0.074, 0.09, 10);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.02;
  head.add(neck);

  const skullGeo = new THREE.BoxGeometry(0.215, 0.235, 0.215);
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.position.y = 0.15;
  skull.castShadow = true;
  head.add(skull);

  const earGeo = new THREE.BoxGeometry(0.026, 0.056, 0.042);
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.114, 0.15, -0.008);
    head.add(ear);
  });
  const noseGeo = new THREE.BoxGeometry(0.028, 0.046, 0.032);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, 0.14, 0.112);
  head.add(nose);

  // Expressive Eyes & Eyebrows (revealed when no eyewear is worn)
  const eyeGeo = new THREE.BoxGeometry(0.042, 0.026, 0.014);
  const pupilGeo = new THREE.BoxGeometry(0.022, 0.024, 0.016);
  const browGeo = new THREE.BoxGeometry(0.054, 0.014, 0.016);
  [-1, 1].forEach((side) => {
    const ew = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    ew.position.set(side * 0.048, 0.168, 0.107);
    const ep = new THREE.Mesh(pupilGeo, pupilMat);
    ep.position.set(side * 0.048, 0.168, 0.109);
    const eb = new THREE.Mesh(browGeo, hairMat);
    eb.position.set(side * 0.048, 0.194, 0.109);
    head.add(ew, ep, eb);
  });

  // Eyewear variants (with side temple arms to ears)
  const eyewearGroup = new THREE.Group();
  head.add(eyewearGroup);

  const templeGeo = new THREE.BoxGeometry(0.014, 0.016, 0.12);
  const visorGroup = new THREE.Group();
  const visorFrameGeo = new THREE.BoxGeometry(0.222, 0.058, 0.026);
  const visorFrame = new THREE.Mesh(visorFrameGeo, shadesFrameMat);
  visorFrame.position.set(0, 0.172, 0.112);
  const visorLensGeo = new THREE.BoxGeometry(0.088, 0.046, 0.016);
  [-1, 1].forEach((side) => {
    const vl = new THREE.Mesh(visorLensGeo, shadesLensMat);
    vl.position.set(side * 0.051, 0.17, 0.121);
    const temple = new THREE.Mesh(templeGeo, shadesFrameMat);
    temple.position.set(side * 0.112, 0.174, 0.056);
    visorGroup.add(vl, temple);
  });
  visorGroup.add(visorFrame);
  const visorMesh = visorGroup;

  const aviatorGroup = new THREE.Group();
  const lensGeo = new THREE.BoxGeometry(0.082, 0.052, 0.026);
  const rimGeo = new THREE.BoxGeometry(0.094, 0.064, 0.022);
  const bridgeGeo = new THREE.BoxGeometry(0.22, 0.014, 0.024);
  [-1, 1].forEach((side) => {
    const rim = new THREE.Mesh(rimGeo, shadesFrameMat);
    rim.position.set(side * 0.052, 0.168, 0.112);
    const lens = new THREE.Mesh(lensGeo, shadesLensMat);
    lens.position.set(side * 0.052, 0.168, 0.116);
    const temple = new THREE.Mesh(templeGeo, shadesFrameMat);
    temple.position.set(side * 0.112, 0.174, 0.056);
    aviatorGroup.add(rim, lens, temple);
  });
  const bridge = new THREE.Mesh(bridgeGeo, shadesFrameMat);
  bridge.position.set(0, 0.184, 0.115);
  aviatorGroup.add(bridge);

  const sportFrame = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.062, 0.032), shadesFrameMat);
  sportFrame.position.set(0, 0.17, 0.112);
  const sportLens = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.044, 0.038), shadesLensMat);
  sportLens.position.set(0, 0.17, 0.116);
  const sportVisorGroup = new THREE.Group();
  sportVisorGroup.add(sportFrame, sportLens);

  eyewearGroup.add(visorMesh, aviatorGroup, sportVisorGroup);

  // Facial Hair variants
  const facialHairGroup = new THREE.Group();
  head.add(facialHairGroup);

  const stubbleGeo = new THREE.BoxGeometry(0.224, 0.068, 0.224);
  const stubbleMesh = new THREE.Mesh(stubbleGeo, beardMat);
  stubbleMesh.position.set(0, 0.064, 0.004);

  const goateeGroup = new THREE.Group();
  const stacheGeo = new THREE.BoxGeometry(0.088, 0.018, 0.024);
  const chinBeardGeo = new THREE.BoxGeometry(0.095, 0.062, 0.032);
  const stache = new THREE.Mesh(stacheGeo, beardMat);
  stache.position.set(0, 0.096, 0.111);
  const chinBeard = new THREE.Mesh(chinBeardGeo, beardMat);
  chinBeard.position.set(0, 0.054, 0.108);
  goateeGroup.add(stache, chinBeard);

  const fullBeardGroup = new THREE.Group();
  const jawWrapGeo = new THREE.BoxGeometry(0.236, 0.085, 0.236);
  const jawWrap = new THREE.Mesh(jawWrapGeo, beardMat);
  jawWrap.position.set(0, 0.066, 0.008);
  const lowerChinGeo = new THREE.BoxGeometry(0.18, 0.045, 0.12);
  const lowerChin = new THREE.Mesh(lowerChinGeo, beardMat);
  lowerChin.position.set(0, 0.025, 0.065);
  const fullStache = new THREE.Mesh(stacheGeo, beardMat);
  fullStache.position.set(0, 0.102, 0.115);
  fullBeardGroup.add(jawWrap, lowerChin, fullStache);

  facialHairGroup.add(stubbleMesh, goateeGroup, fullBeardGroup);

  // 11 Distinct 3D Hairstyles (including sculpted Tousled Dark Curls)
  const hairstyleMeshes: Record<HairstyleShape, THREE.Group> = {
    curls: new THREE.Group(),
    crop: new THREE.Group(),
    buzz: new THREE.Group(),
    side_part: new THREE.Group(),
    fade: new THREE.Group(),
    pompadour: new THREE.Group(),
    waves: new THREE.Group(),
    afro: new THREE.Group(),
    locs: new THREE.Group(),
    ponytail: new THREE.Group(),
    mohawk: new THREE.Group(),
  };

  // Tousled Dark Curls (matching sculpted wavy/curly crown & fringe)
  const curlBaseGeo = new THREE.BoxGeometry(0.23, 0.055, 0.225);
  const curlBase = new THREE.Mesh(curlBaseGeo, hairMat);
  curlBase.position.set(0, 0.258, -0.008);
  hairstyleMeshes.curls.add(curlBase);
  const curlClusterGeo = new THREE.IcosahedronGeometry(0.052, 1);
  const curlOffsets: Array<[number, number, number, number]> = [
    [-0.065, 0.29, 0.055, 1.05],
    [0.0, 0.305, 0.045, 1.15],
    [0.068, 0.292, 0.052, 1.02],
    [-0.085, 0.275, -0.025, 0.96],
    [-0.025, 0.302, -0.03, 1.12],
    [0.042, 0.298, -0.028, 1.08],
    [0.088, 0.272, -0.022, 0.94],
    [-0.045, 0.272, -0.085, 0.96],
    [0.025, 0.276, -0.088, 1.0],
    [-0.055, 0.255, 0.092, 0.78],
    [0.02, 0.262, 0.098, 0.82],
    [0.072, 0.248, 0.086, 0.72],
  ];
  curlOffsets.forEach(([cx, cy, cz, cs]) => {
    const c = new THREE.Mesh(curlClusterGeo, hairMat);
    c.position.set(cx, cy, cz);
    c.scale.setScalar(cs);
    hairstyleMeshes.curls.add(c);
  });

  // Crop
  const cropTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.24), hairMat);
  cropTop.position.set(0, 0.255, -0.01);
  const cropFringe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.038, 0.05), hairMat);
  cropFringe.position.set(0, 0.235, 0.1);
  hairstyleMeshes.crop.add(cropTop, cropFringe);

  // Buzz
  const buzzCap = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.045, 0.228), hairMat);
  buzzCap.position.set(0, 0.262, -0.004);
  hairstyleMeshes.buzz.add(buzzCap);

  // Side Part
  const sidePartCap = new THREE.Mesh(new THREE.BoxGeometry(0.238, 0.072, 0.238), hairMat);
  sidePartCap.position.set(0, 0.258, -0.008);
  const sidePartSweep = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.225), hairMat);
  sidePartSweep.position.set(0.028, 0.292, 0.01);
  sidePartSweep.rotation.z = -0.14;
  hairstyleMeshes.side_part.add(sidePartCap, sidePartSweep);

  // Fade
  const fadeCrown = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.095, 0.22), hairMat);
  fadeCrown.position.set(0, 0.282, 0.005);
  const fadeBack = new THREE.Mesh(new THREE.BoxGeometry(0.222, 0.09, 0.08), hairMat);
  fadeBack.position.set(0, 0.21, -0.082);
  hairstyleMeshes.fade.add(fadeCrown, fadeBack);

  // Pompadour
  const pompBase = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.23), hairMat);
  pompBase.position.set(0, 0.265, -0.005);
  const pompCrest = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.16), hairMat);
  pompCrest.position.set(0, 0.305, 0.055);
  pompCrest.rotation.x = -0.25;
  hairstyleMeshes.pompadour.add(pompBase, pompCrest);

  // Waves
  const waveCrown = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.09, 0.25), hairMat);
  waveCrown.position.set(0, 0.262, -0.01);
  const waveBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.24, 0.085), hairMat);
  waveBack.position.set(0, 0.15, -0.1);
  const waveSideGeo = new THREE.BoxGeometry(0.048, 0.21, 0.14);
  [-1, 1].forEach((side) => {
    const ws = new THREE.Mesh(waveSideGeo, hairMat);
    ws.position.set(side * 0.118, 0.16, -0.02);
    hairstyleMeshes.waves.add(ws);
  });
  hairstyleMeshes.waves.add(waveCrown, waveBack);

  // Afro
  const afroSphere = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), hairMat);
  afroSphere.position.set(0, 0.275, -0.02);
  afroSphere.scale.set(1.06, 0.94, 1.04);
  hairstyleMeshes.afro.add(afroSphere);

  // Locs
  const locsCrown = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.075, 0.24), hairMat);
  locsCrown.position.set(0, 0.262, -0.008);
  hairstyleMeshes.locs.add(locsCrown);
  const locStrandGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.23, 6);
  [-0.095, -0.032, 0.032, 0.095].forEach((lx) => {
    const backLoc = new THREE.Mesh(locStrandGeo, hairMat);
    backLoc.position.set(lx, 0.15, -0.118);
    hairstyleMeshes.locs.add(backLoc);
  });
  [-1, 1].forEach((side) => {
    const sideLoc = new THREE.Mesh(locStrandGeo, hairMat);
    sideLoc.position.set(side * 0.118, 0.155, -0.03);
    hairstyleMeshes.locs.add(sideLoc);
  });

  // Ponytail
  const ponyCap = new THREE.Mesh(new THREE.BoxGeometry(0.236, 0.08, 0.236), hairMat);
  ponyCap.position.set(0, 0.258, -0.008);
  const ponyTie = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.04, 0.05), shirtMat);
  ponyTie.position.set(0, 0.23, -0.13);
  const ponyTail = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.022, 0.24, 8), hairMat);
  ponyTail.position.set(0, 0.13, -0.17);
  ponyTail.rotation.x = 0.35;
  hairstyleMeshes.ponytail.add(ponyCap, ponyTie, ponyTail);

  // Mohawk
  const mohawkBase = new THREE.Mesh(new THREE.BoxGeometry(0.222, 0.03, 0.222), skinMat);
  mohawkBase.position.set(0, 0.255, 0);
  const mohawkFin = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.145, 0.24), hairMat);
  mohawkFin.position.set(0, 0.31, -0.008);
  const mohawkSpikes = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.19), hairMat);
  mohawkSpikes.position.set(0, 0.375, 0.01);
  hairstyleMeshes.mohawk.add(mohawkBase, mohawkFin, mohawkSpikes);

  Object.values(hairstyleMeshes).forEach((grp) => {
    grp.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    head.add(grp);
  });

  // 3D Headwear (Snapback Cap, Ribbed Beanie, Fedora)
  const hatMeshes: Record<Exclude<HatShape, 'none'>, THREE.Group> = {
    snapback: new THREE.Group(),
    beanie: new THREE.Group(),
    fedora: new THREE.Group(),
  };

  const snapCrown = new THREE.Mesh(new THREE.BoxGeometry(0.242, 0.11, 0.242), hatMat);
  snapCrown.position.set(0, 0.285, -0.005);
  const snapBrim = new THREE.Mesh(new THREE.BoxGeometry(0.236, 0.022, 0.145), hatAccentMat);
  snapBrim.position.set(0, 0.238, 0.138);
  snapBrim.rotation.x = 0.08;
  const snapBadge = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.038, 0.014), hatAccentMat);
  snapBadge.position.set(0, 0.29, 0.118);
  hatMeshes.snapback.add(snapCrown, snapBrim, snapBadge);

  const beanieMain = new THREE.Mesh(new THREE.BoxGeometry(0.244, 0.135, 0.244), hatMat);
  beanieMain.position.set(0, 0.295, -0.008);
  const beanieCuff = new THREE.Mesh(new THREE.BoxGeometry(0.252, 0.048, 0.252), hatAccentMat);
  beanieCuff.position.set(0, 0.246, -0.006);
  hatMeshes.beanie.add(beanieMain, beanieCuff);

  const fedoraBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.022, 16), hatMat);
  fedoraBrim.position.set(0, 0.245, 0);
  const fedoraCrown = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.11, 0.24), hatMat);
  fedoraCrown.position.set(0, 0.305, -0.004);
  const fedoraBand = new THREE.Mesh(new THREE.BoxGeometry(0.234, 0.028, 0.244), hatAccentMat);
  fedoraBand.position.set(0, 0.264, -0.004);
  hatMeshes.fedora.add(fedoraBrim, fedoraCrown, fedoraBand);

  Object.values(hatMeshes).forEach((grp) => {
    grp.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    head.add(grp);
  });

  // Arms with 2-segment Shoulder -> Elbow articulation (supporting varsity satin sleeves, striped cuffs, watch & short sleeves)
  const longSleeveUpperGeo = new THREE.BoxGeometry(0.125, 0.26, 0.125);
  const longSleeveLowerGeo = new THREE.BoxGeometry(0.118, 0.12, 0.118);
  const cuffStripeGeo = new THREE.BoxGeometry(0.124, 0.022, 0.124);
  const shortSleeveGeo = new THREE.BoxGeometry(0.128, 0.16, 0.128);
  const upperSkinArmGeo = new THREE.BoxGeometry(0.104, 0.13, 0.104);
  const forearmGeo = new THREE.BoxGeometry(0.096, 0.22, 0.096);
  const handGeo = new THREE.BoxGeometry(0.088, 0.08, 0.09);
  const watchBandGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.028, 12);
  const watchDialGeo = new THREE.BoxGeometry(0.036, 0.038, 0.022);

  const shortArmPieces: THREE.Object3D[] = [];
  const longArmPieces: THREE.Object3D[] = [];
  const longSleeveMeshes: THREE.Mesh[] = [];
  const varsityCuffStripes: THREE.Mesh[] = [];
  const watchGroup = new THREE.Group();

  const makeArm = (side: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, 0.46, 0);

    const longSleeve = new THREE.Mesh(longSleeveUpperGeo, jacketMat);
    longSleeve.position.y = -0.125;
    longSleeve.castShadow = true;
    pivot.add(longSleeve);
    longArmPieces.push(longSleeve);
    longSleeveMeshes.push(longSleeve);

    const shortSleeve = new THREE.Mesh(shortSleeveGeo, jacketMat);
    shortSleeve.position.y = -0.065;
    shortSleeve.castShadow = true;
    const upperSkin = new THREE.Mesh(upperSkinArmGeo, skinMat);
    upperSkin.position.y = -0.2;
    upperSkin.castShadow = true;
    pivot.add(shortSleeve, upperSkin);
    shortArmPieces.push(shortSleeve, upperSkin);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    pivot.add(elbow);

    const lowerSleeve = new THREE.Mesh(longSleeveLowerGeo, jacketMat);
    lowerSleeve.position.y = -0.06;
    lowerSleeve.castShadow = true;
    elbow.add(lowerSleeve);
    longArmPieces.push(lowerSleeve);
    longSleeveMeshes.push(lowerSleeve);

    const cuffStripe = new THREE.Mesh(cuffStripeGeo, ribStripeMat);
    cuffStripe.position.y = -0.112;
    elbow.add(cuffStripe);
    varsityCuffStripes.push(cuffStripe);

    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.set(0, -0.12, 0.01);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.245, 0.015);
    hand.castShadow = true;
    elbow.add(hand);

    if (side === 1) {
      const band = new THREE.Mesh(watchBandGeo, watchMat);
      band.position.set(0, -0.195, 0.01);
      const dial = new THREE.Mesh(watchDialGeo, shadesFrameMat);
      dial.position.set(0.044, -0.195, 0.015);
      watchGroup.add(band, dial);
      elbow.add(watchGroup);
    }

    torso.add(pivot);
    return { pivot, elbow };
  };
  const leftArmBuilt = makeArm(1);
  const rightArmBuilt = makeArm(-1);
  const leftArm = leftArmBuilt.pivot;
  const rightArm = rightArmBuilt.pivot;
  const leftElbow = leftArmBuilt.elbow;
  const rightElbow = rightArmBuilt.elbow;

  const weaponHandAnchor = new THREE.Group();
  weaponHandAnchor.position.set(0, -0.23, 0.05);
  weaponHandAnchor.rotation.x = Math.PI * 0.5;
  rightElbow.add(weaponHandAnchor);

  // Legs with 2-segment Hip -> Knee articulation (slim pants, cargo pockets + flaps, track stripes, shorts, sculpted white sneakers)
  const thighGeo = new THREE.BoxGeometry(0.15, 0.41, 0.16);
  const shinGeo = new THREE.BoxGeometry(0.134, 0.37, 0.142);
  const ankleCuffGeo = new THREE.BoxGeometry(0.14, 0.05, 0.15);
  const cargoGeo = new THREE.BoxGeometry(0.048, 0.165, 0.125);
  const cargoFlapGeo = new THREE.BoxGeometry(0.052, 0.036, 0.128);
  const legStripeGeo = new THREE.BoxGeometry(0.018, 0.38, 0.032);
  const shoeGeo = new THREE.BoxGeometry(0.15, 0.095, 0.245);
  const shoeToeGeo = new THREE.BoxGeometry(0.144, 0.058, 0.075);
  const shoeTongueGeo = new THREE.BoxGeometry(0.088, 0.045, 0.03);
  const highTopGeo = new THREE.BoxGeometry(0.15, 0.072, 0.16);
  const soleGeo = new THREE.BoxGeometry(0.156, 0.038, 0.256);

  const legShins: THREE.Mesh[] = [];
  const cargoPockets: THREE.Mesh[] = [];
  const legStripes: THREE.Mesh[] = [];
  const highTopCollars: THREE.Mesh[] = [];
  const ankleCuffs: THREE.Mesh[] = [];

  const makeLeg = (side: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.1, -0.05, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    pivot.add(thigh);

    const pocket = new THREE.Mesh(cargoGeo, pantsMat);
    pocket.position.set(side * 0.082, -0.25, 0.01);
    pocket.castShadow = true;
    pivot.add(pocket);
    cargoPockets.push(pocket);

    const pocketFlap = new THREE.Mesh(cargoFlapGeo, pantsMat);
    pocketFlap.position.set(side * 0.084, -0.175, 0.01);
    pivot.add(pocketFlap);
    cargoPockets.push(pocketFlap);

    const thighStripe = new THREE.Mesh(legStripeGeo, stripeMat);
    thighStripe.position.set(side * 0.078, -0.2, 0);
    pivot.add(thighStripe);
    legStripes.push(thighStripe);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    pivot.add(knee);

    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.18;
    shin.castShadow = true;
    knee.add(shin);
    legShins.push(shin);

    const cuff = new THREE.Mesh(ankleCuffGeo, pantsMat);
    cuff.position.y = -0.325;
    knee.add(cuff);
    ankleCuffs.push(cuff);

    const shinStripe = new THREE.Mesh(legStripeGeo, stripeMat);
    shinStripe.position.set(side * 0.074, -0.18, 0);
    knee.add(shinStripe);
    legStripes.push(shinStripe);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.38, 0.04);
    shoe.castShadow = true;
    knee.add(shoe);

    const toe = new THREE.Mesh(shoeToeGeo, shoeMat);
    toe.position.set(0, -0.398, 0.145);
    knee.add(toe);

    const tongue = new THREE.Mesh(shoeTongueGeo, shoeMat);
    tongue.position.set(0, -0.32, 0.082);
    tongue.rotation.x = -0.35;
    knee.add(tongue);

    const highTop = new THREE.Mesh(highTopGeo, shoeMat);
    highTop.position.set(0, -0.315, 0.004);
    highTop.castShadow = true;
    knee.add(highTop);
    highTopCollars.push(highTop);

    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.425, 0.042);
    knee.add(sole);

    hips.add(pivot);
    return { pivot, knee };
  };
  const leftLegBuilt = makeLeg(1);
  const rightLegBuilt = makeLeg(-1);
  const leftLeg = leftLegBuilt.pivot;
  const rightLeg = rightLegBuilt.pivot;
  const leftKnee = leftLegBuilt.knee;
  const rightKnee = rightLegBuilt.knee;

  const applyAppearance = (appearance: CharacterAppearance) => {
    const top = getTopItemById(appearance.topId);
    const pants = getPantsItemById(appearance.pantsId);
    const shoes = getShoeItemById(appearance.shoesId);
    const hat = getHatItemById(appearance.hatId);
    const hair = getHairstyleItemById(appearance.hairstyleId);
    const facial = getFacialHairItemById(appearance.facialHairId);
    const eyewear = getEyewearItemById(appearance.eyewearId);
    const skin = getSkinToneById(appearance.skinToneId);
    const eyeCol = getEyeColorById(appearance.eyeColorId);

    // Top / Shirt / Jacket / Varsity Jacket
    const isVarsity = Boolean(top.isVarsity);
    jacketMat.color.set(top.color);
    jacketMat.roughness = isVarsity ? 0.78 : 0.55;
    shirtMat.color.set(top.accentColor);
    chest.visible = !isVarsity;
    varsityGroup.visible = isVarsity;
    collar.visible = top.hasCollar && !isVarsity;
    hood.visible = top.hasHood;
    backpack.visible = top.hasBackpack;
    chestTrim.visible = !top.hasCollar && !isVarsity;
    watchGroup.visible = isVarsity || top.sleeveStyle === 'short';

    const sleeveTargetMat = isVarsity ? varsitySleeveMat : jacketMat;
    longSleeveMeshes.forEach((m) => {
      m.material = sleeveTargetMat;
    });
    varsityCuffStripes.forEach((c) => {
      c.visible = isVarsity;
    });

    const isShortSleeve = top.sleeveStyle === 'short';
    shortArmPieces.forEach((p) => {
      p.visible = isShortSleeve;
    });
    longArmPieces.forEach((p) => {
      p.visible = !isShortSleeve;
    });

    // Pants / Shorts / Cargo / Track stripes
    pantsMat.color.set(pants.color);
    legShins.forEach((s) => {
      s.material = pants.cut === 'shorts' ? skinMat : pantsMat;
    });
    ankleCuffs.forEach((c) => {
      c.visible = pants.cut === 'cargo';
    });
    cargoPockets.forEach((p) => {
      p.visible = pants.cut === 'cargo';
    });
    if (pants.stripeColor) {
      stripeMat.color.set(pants.stripeColor);
    }
    legStripes.forEach((st) => {
      st.visible = Boolean(pants.stripeColor);
    });

    // Shoes
    shoeMat.color.set(shoes.upperColor);
    soleMat.color.set(shoes.soleColor);
    highTopCollars.forEach((ht) => {
      ht.visible = shoes.highTop;
    });

    // Skin Tone & Eye Color
    skinMat.color.set(skin.hex);
    pupilMat.color.set(eyeCol.hex);

    // Hats & Hairstyles (tuck tall crests cleanly when wearing a hat)
    const wearingHat = hat.shape !== 'none';
    hatMat.color.set(hat.color);
    hatAccentMat.color.set(hat.accentColor);
    (Object.keys(hatMeshes) as Array<Exclude<HatShape, 'none'>>).forEach((shape) => {
      hatMeshes[shape].visible = shape === hat.shape;
    });

    hairMat.color.set(appearance.hairColor || '#171717');
    beardMat.color.copy(hairMat.color).multiplyScalar(0.85);
    (Object.keys(hairstyleMeshes) as HairstyleShape[]).forEach((shape) => {
      hairstyleMeshes[shape].visible = shape === hair.shape;
    });
    pompCrest.visible = !wearingHat;
    mohawkFin.visible = !wearingHat;
    mohawkSpikes.visible = !wearingHat;
    afroSphere.scale.set(wearingHat ? 0.8 : 1.06, wearingHat ? 0.65 : 0.94, wearingHat ? 0.8 : 1.04);

    // Facial Hair
    stubbleMesh.visible = facial.shape === 'stubble';
    goateeGroup.visible = facial.shape === 'goatee';
    fullBeardGroup.visible = facial.shape === 'full_beard';

    // Eyewear
    shadesFrameMat.color.set(eyewear.frameColor);
    shadesLensMat.color.set(eyewear.lensColor);
    visorMesh.visible = eyewear.shape === 'shades_dark';
    aviatorGroup.visible = eyewear.shape === 'shades_gold';
    sportVisorGroup.visible = eyewear.shape === 'shades_cyan';
  };

  applyAppearance(initialAppearance);
  if (typeof appearanceOrColor === 'number') {
    jacketMat.color.setHex(appearanceOrColor);
    pantsMat.color.setHex(legacyPantsColor);
    skinMat.color.setHex(legacySkinColor);
  }

  disposables.push(
    jacketMat,
    varsitySleeveMat,
    shirtMat,
    ribStripeMat,
    pantsMat,
    stripeMat,
    shoeMat,
    soleMat,
    skinMat,
    hairMat,
    beardMat,
    watchMat,
    shadesFrameMat,
    shadesLensMat,
    packMat,
    eyeWhiteMat,
    pupilMat,
    hatMat,
    hatAccentMat,
    shadowGeo,
    shadowMat,
    ...(shadowTex ? [shadowTex] : []),
    pelvisGeo,
    chestGeo,
    chestTrimGeo,
    teeCenterGeo,
    teeBottomHemGeo,
    varsityLapelGeo,
    varsityWaistRibGeo,
    varsityWaistStripeGeo,
    varsityCollarStripeGeo,
    collarGeo,
    hoodGeo,
    backpackGeo,
    neckGeo,
    skullGeo,
    earGeo,
    noseGeo,
    eyeGeo,
    pupilGeo,
    browGeo,
    templeGeo,
    visorFrameGeo,
    visorLensGeo,
    lensGeo,
    rimGeo,
    bridgeGeo,
    sportFrame.geometry,
    sportLens.geometry,
    stubbleGeo,
    stacheGeo,
    chinBeardGeo,
    jawWrapGeo,
    lowerChinGeo,
    curlBaseGeo,
    curlClusterGeo,
    cropTop.geometry,
    cropFringe.geometry,
    buzzCap.geometry,
    sidePartCap.geometry,
    sidePartSweep.geometry,
    fadeCrown.geometry,
    fadeBack.geometry,
    pompBase.geometry,
    pompCrest.geometry,
    waveCrown.geometry,
    waveBack.geometry,
    waveSideGeo,
    afroSphere.geometry,
    locStrandGeo,
    ponyCap.geometry,
    ponyTie.geometry,
    ponyTail.geometry,
    mohawkBase.geometry,
    mohawkFin.geometry,
    mohawkSpikes.geometry,
    locsCrown.geometry,
    snapCrown.geometry,
    snapBrim.geometry,
    snapBadge.geometry,
    beanieMain.geometry,
    beanieCuff.geometry,
    fedoraBrim.geometry,
    fedoraCrown.geometry,
    fedoraBand.geometry,
    longSleeveUpperGeo,
    longSleeveLowerGeo,
    cuffStripeGeo,
    shortSleeveGeo,
    upperSkinArmGeo,
    forearmGeo,
    handGeo,
    watchBandGeo,
    watchDialGeo,
    thighGeo,
    shinGeo,
    ankleCuffGeo,
    cargoGeo,
    cargoFlapGeo,
    legStripeGeo,
    shoeGeo,
    shoeToeGeo,
    shoeTongueGeo,
    highTopGeo,
    soleGeo
  );

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    weaponHandAnchor,
    shadow,
    jacketMat,
    applyAppearance,
    dispose: () => {
      root.parent?.remove(root);
      disposables.forEach((d) => d.dispose());
    },
  };
}

export class CharacterController {
  public model: CharacterModel;
  public x = 0;
  public y = 0;
  public z = -40;
  public vx = 0;
  public vy = 0;
  public vz = 0;
  public yaw = 0;
  public grounded = true;
  public surface: SurfaceType = 'asphalt';
  public health = 100;
  public armor = 0;
  public stamina = 100;
  public isSprinting = false;
  public speedMs = 0;

  private walkPhase = 0;
  private landingSquash = 0;
  private wasGrounded = true;
  private staminaCooldown = 0;
  private sprintBoostTimer = 0;
  private firstPersonHidden = false;
  private combatArmed = false;
  private combatAiming = false;
  private combatRecoil = 0;
  private combatReloadFrac = 0;
  private combatPitch = 0;
  private combatWeaponId: WeaponId | null = null;
  private combatCycleFrac = 0;
  private combatSwapDip = 0;
  public onStep?: (sprinting: boolean) => void;
  public onJump?: () => void;
  private lastStepHalfCycle = 0;

  constructor(scene: THREE.Scene) {
    this.model = buildProtagonistMesh(DEFAULT_CHARACTER_APPEARANCE);
    this.model.root.visible = false;
    scene.add(this.model.root);
  }

  public setCombatPose(
    armed: boolean,
    aiming: boolean,
    recoil: number,
    reloadFrac: number,
    aimPitch: number,
    aimYaw?: number,
    meta?: {
      weaponId?: WeaponId | null;
      cycleFrac?: number;
      swapDip?: number;
    }
  ) {
    this.combatArmed = armed;
    this.combatAiming = aiming;
    this.combatRecoil = recoil;
    this.combatReloadFrac = reloadFrac;
    this.combatPitch = aimPitch;
    this.combatWeaponId = meta?.weaponId ?? this.combatWeaponId;
    this.combatCycleFrac = meta?.cycleFrac ?? 0;
    this.combatSwapDip = meta?.swapDip ?? 0;
    if (armed && aiming && aimYaw !== undefined) {
      let diff = aimYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * 0.35;
    }
  }

  public setVisible(visible: boolean) {
    this.model.root.visible = visible;
  }

  public setFirstPersonHidden(hidden: boolean) {
    if (this.firstPersonHidden === hidden) return;
    this.firstPersonHidden = hidden;
    this.model.hips.visible = !hidden;
  }

  public setOutfitColor(hex: string) {
    this.model.jacketMat.color.set(hex);
  }

  public setAppearance(appearance: CharacterAppearance) {
    this.model.applyAppearance(appearance);
  }

  public setArmor(amount: number) {
    this.armor = Math.max(0, Math.min(100, amount));
  }

  public grantStaminaBoost(amount: number, boostDurationSec = 0) {
    this.stamina = Math.min(100, this.stamina + amount);
    this.staminaCooldown = 0;
    if (boostDurationSec > 0) {
      this.sprintBoostTimer = Math.max(this.sprintBoostTimer, boostDurationSec);
    }
  }

  public placeAt(x: number, z: number, yaw: number, floorOverride?: number | null) {
    this.x = x;
    this.z = z;
    this.y = floorOverride ?? getGroundHeight(x, z);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = yaw;
    this.grounded = true;
    this.speedMs = 0;
    this.syncVisuals(0);
  }

  public applyDamage(amount: number) {
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount * 0.65);
      this.armor = Math.max(0, this.armor - absorbed);
      const remaining = Math.max(1, amount - absorbed);
      this.health = Math.max(0, this.health - remaining);
      return;
    }
    this.health = Math.max(0, this.health - amount);
  }

  public heal(amount: number) {
    this.health = Math.min(100, this.health + amount);
  }

  public step(
    dt: number,
    input: OnFootInput,
    cameraYaw: number,
    colliders: StaticCollider[],
    floorOverride?: number | null,
    clampPos?: (x: number, z: number, vx: number, vz: number) => { x: number; z: number; vx: number; vz: number }
  ) {
    const safeDt = Math.min(dt, 0.05);

    const inputMag = Math.hypot(input.moveX, input.moveY);
    const wantsMove = inputMag > 0.08;

    // Stamina management
    if (this.sprintBoostTimer > 0) this.sprintBoostTimer = Math.max(0, this.sprintBoostTimer - safeDt);
    if (this.staminaCooldown > 0) this.staminaCooldown -= safeDt;
    const canSprint = input.sprint && wantsMove && this.stamina > 3 && this.staminaCooldown <= 0;
    this.isSprinting = canSprint;

    if (canSprint) {
      const drainRate = this.sprintBoostTimer > 0 ? 7 : 22;
      this.stamina = Math.max(0, this.stamina - safeDt * drainRate);
      if (this.stamina <= 0.5) {
        this.staminaCooldown = 1.6;
      }
    } else {
      this.stamina = Math.min(100, this.stamina + safeDt * (wantsMove ? 11 : 22));
    }

    // Slow passive health regen up to 100 when safe
    if (this.health > 0 && this.health < 100) {
      this.health = Math.min(100, this.health + safeDt * 1.4);
    }

    // Camera-relative world movement direction (+Z is forward for cameraYaw = 0)
    const camFwdX = Math.sin(cameraYaw);
    const camFwdZ = Math.cos(cameraYaw);
    const camRightX = -Math.cos(cameraYaw);
    const camRightZ = Math.sin(cameraYaw);

    let desiredX = 0;
    let desiredZ = 0;
    if (wantsMove) {
      desiredX = camFwdX * input.moveY + camRightX * input.moveX;
      desiredZ = camFwdZ * input.moveY + camRightZ * input.moveX;
      const dLen = Math.hypot(desiredX, desiredZ);
      if (dLen > 1e-4) {
        desiredX /= dLen;
        desiredZ /= dLen;
      }
    }

    const maxSpeed = canSprint ? 9.5 : 4.9;
    const targetVx = desiredX * maxSpeed * Math.min(1, inputMag);
    const targetVz = desiredZ * maxSpeed * Math.min(1, inputMag);

    const accel = this.grounded ? (wantsMove ? 14 : 16) : 5;
    const lerp = 1 - Math.exp(-accel * safeDt);
    this.vx += (targetVx - this.vx) * lerp;
    this.vz += (targetVz - this.vz) * lerp;
    this.speedMs = Math.hypot(this.vx, this.vz);

    if (wantsMove && this.speedMs > 0.35) {
      const targetYaw = Math.atan2(desiredX, desiredZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-13 * safeDt));
    }

    if (input.jump && this.grounded) {
      this.vy = 7.9;
      this.grounded = false;
      this.onJump?.();
    }

    if (!this.grounded) {
      this.vy -= 21 * safeDt;
      this.y += this.vy * safeDt;
    }

    this.x += this.vx * safeDt;
    this.z += this.vz * safeDt;

    // World bounds
    const limit = WORLD_HALF_SIZE - 42;
    this.x = Math.max(-limit, Math.min(limit, this.x));
    this.z = Math.max(-limit, Math.min(limit, this.z));

    // Static building/pole/tree collider slide
    const playerRadius = 0.45;
    const nearby = getNearbyColliders(colliders, this.x, this.z, playerRadius + 18);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < nearby.length; i++) {
        const c = nearby[i];
        const dx = this.x - c.x;
        const dz = this.z - c.z;
        const minDist = playerRadius + c.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          const d = dSq > 1e-5 ? Math.sqrt(dSq) : 0.001;
          const nx = dSq > 1e-5 ? dx / d : 0;
          const nz = dSq > 1e-5 ? dz / d : 1;
          this.x += nx * (minDist - d);
          this.z += nz * (minDist - d);
          const vn = this.vx * nx + this.vz * nz;
          if (vn < 0) {
            this.vx -= vn * nx;
            this.vz -= vn * nz;
          }
        }
      }
    }

    if (clampPos) {
      const clamped = clampPos(this.x, this.z, this.vx, this.vz);
      this.x = clamped.x;
      this.z = clamped.z;
      this.vx = clamped.vx;
      this.vz = clamped.vz;
      this.speedMs = Math.hypot(this.vx, this.vz);
    }

    const groundY = floorOverride ?? getGroundHeight(this.x, this.z);
    // Keep player safely above deep river beds (wading buoyancy)
    const effectiveFloor = Math.max(groundY, WATER_LEVEL_Y - 0.55);
    if (this.y <= effectiveFloor + 0.05 && this.vy <= 0) {
      if (!this.wasGrounded) {
        this.landingSquash = Math.min(1, Math.max(0.28, Math.abs(this.vy) / 10));
      }
      this.y = effectiveFloor;
      this.vy = 0;
      this.grounded = true;
    } else if (this.grounded && this.y > effectiveFloor + 0.35) {
      this.grounded = false;
    }
    this.wasGrounded = this.grounded;

    this.surface = getRoadInfo(this.x, this.z).surface;
    this.syncVisuals(safeDt);
  }

  private syncVisuals(dt: number) {
    this.model.root.position.set(this.x, this.y, this.z);
    this.model.root.rotation.y = this.yaw;

    if (this.landingSquash > 0.001) {
      this.landingSquash *= Math.exp(-12 * dt);
    } else {
      this.landingSquash = 0;
    }

    const damp = (cur: number, target: number, rate = 14) =>
      cur + (target - cur) * (1 - Math.exp(-rate * Math.max(0.001, dt)));

    const moving = this.speedMs > 0.35;
    if (this.grounded && moving) {
      const sprintBlend = Math.min(1, Math.max(0, (this.speedMs - 4.6) / 4.5));
      this.walkPhase += dt * (8.6 + sprintBlend * 5.8);
      const halfCycle = Math.floor(this.walkPhase / Math.PI);
      if (halfCycle !== this.lastStepHalfCycle) {
        this.lastStepHalfCycle = halfCycle;
        this.onStep?.(this.isSprinting);
      }

      const speedWeight = Math.min(1, this.speedMs / 3.8);
      const strideAmp = (0.52 + sprintBlend * 0.42) * speedWeight;
      const sinP = Math.sin(this.walkPhase);
      const cosP = Math.cos(this.walkPhase);

      // Hip stride + knee flexion on swing & push-off
      this.model.leftLeg.rotation.x = sinP * strideAmp - this.landingSquash * 0.35;
      this.model.rightLeg.rotation.x = -sinP * strideAmp - this.landingSquash * 0.35;

      const leftKneeTarget = Math.max(0.06, -cosP * (0.48 + sprintBlend * 0.48) + 0.24) * speedWeight + this.landingSquash * 0.55;
      const rightKneeTarget = Math.max(0.06, cosP * (0.48 + sprintBlend * 0.48) + 0.24) * speedWeight + this.landingSquash * 0.55;
      this.model.leftKnee.rotation.x = damp(this.model.leftKnee.rotation.x, leftKneeTarget, 18);
      this.model.rightKnee.rotation.x = damp(this.model.rightKnee.rotation.x, rightKneeTarget, 18);

      // Opposite arm swing + natural elbow bend (deeper pump while sprinting)
      const armAmp = strideAmp * (0.76 + sprintBlend * 0.28);
      this.model.leftArm.rotation.x = -sinP * armAmp;
      this.model.rightArm.rotation.x = sinP * armAmp;
      this.model.leftArm.rotation.z = 0.06 + sprintBlend * 0.05;
      this.model.rightArm.rotation.z = -0.06 - sprintBlend * 0.05;

      const leftElbowTarget = -(0.22 + sprintBlend * 0.68 + Math.max(0, -sinP) * 0.32) * speedWeight;
      const rightElbowTarget = -(0.22 + sprintBlend * 0.68 + Math.max(0, sinP) * 0.32) * speedWeight;
      this.model.leftElbow.rotation.x = damp(this.model.leftElbow.rotation.x, leftElbowTarget, 16);
      this.model.rightElbow.rotation.x = damp(this.model.rightElbow.rotation.x, rightElbowTarget, 16);

      // Pelvis bounce, hip twist, forward athletic lean, and counter-rotating shoulders
      const bounce = Math.abs(sinP) * (0.032 + sprintBlend * 0.038) * speedWeight;
      this.model.hips.position.y = 0.88 + bounce - this.landingSquash * 0.14;
      this.model.hips.rotation.y = cosP * (0.04 + sprintBlend * 0.05) * speedWeight;
      this.model.torso.rotation.x = (0.05 + sprintBlend * 0.14) * speedWeight + this.landingSquash * 0.16;
      this.model.torso.rotation.y = -sinP * (0.06 + sprintBlend * 0.08) * speedWeight;
      this.model.head.rotation.x = -this.model.torso.rotation.x * 0.45;
    } else if (!this.grounded) {
      // Dynamic Jump Ascent -> Mid-air Athletic Tuck -> Descent Preparation
      const rising = this.vy > 1.2;
      this.model.leftLeg.rotation.x = damp(this.model.leftLeg.rotation.x, rising ? -0.58 : -0.32, 14);
      this.model.rightLeg.rotation.x = damp(this.model.rightLeg.rotation.x, rising ? 0.36 : 0.18, 14);
      this.model.leftKnee.rotation.x = damp(this.model.leftKnee.rotation.x, rising ? 0.92 : 0.48, 14);
      this.model.rightKnee.rotation.x = damp(this.model.rightKnee.rotation.x, rising ? 0.45 : 0.34, 14);

      this.model.leftArm.rotation.x = damp(this.model.leftArm.rotation.x, rising ? -0.95 : -0.45, 14);
      this.model.rightArm.rotation.x = damp(this.model.rightArm.rotation.x, rising ? -0.68 : -0.35, 14);
      this.model.leftArm.rotation.z = damp(this.model.leftArm.rotation.z, 0.24, 12);
      this.model.rightArm.rotation.z = damp(this.model.rightArm.rotation.z, -0.24, 12);
      this.model.leftElbow.rotation.x = damp(this.model.leftElbow.rotation.x, -0.55, 14);
      this.model.rightElbow.rotation.x = damp(this.model.rightElbow.rotation.x, -0.48, 14);
      this.model.torso.rotation.x = damp(this.model.torso.rotation.x, rising ? 0.14 : 0.08, 12);
      this.model.hips.rotation.y = damp(this.model.hips.rotation.y, 0, 10);
      this.model.head.rotation.x = damp(this.model.head.rotation.x, -0.05, 10);
    } else {
      // Relaxed athletic idle stance + breathing + landing squash recovery
      const t = performance.now() * 0.0025;
      this.model.leftLeg.rotation.x = damp(this.model.leftLeg.rotation.x, -this.landingSquash * 0.42, 14);
      this.model.rightLeg.rotation.x = damp(this.model.rightLeg.rotation.x, -this.landingSquash * 0.42, 14);
      this.model.leftKnee.rotation.x = damp(this.model.leftKnee.rotation.x, 0.06 + this.landingSquash * 0.72, 14);
      this.model.rightKnee.rotation.x = damp(this.model.rightKnee.rotation.x, 0.06 + this.landingSquash * 0.72, 14);
      this.model.leftArm.rotation.x = damp(this.model.leftArm.rotation.x, 0, 12);
      this.model.rightArm.rotation.x = damp(this.model.rightArm.rotation.x, 0, 12);
      this.model.leftArm.rotation.z = damp(this.model.leftArm.rotation.z, 0.06 + Math.sin(t) * 0.012, 12);
      this.model.rightArm.rotation.z = damp(this.model.rightArm.rotation.z, -0.06 - Math.sin(t) * 0.012, 12);
      this.model.leftElbow.rotation.x = damp(this.model.leftElbow.rotation.x, -0.14, 12);
      this.model.rightElbow.rotation.x = damp(this.model.rightElbow.rotation.x, -0.14, 12);
      this.model.hips.position.y = 0.88 + Math.sin(t) * 0.012 - this.landingSquash * 0.16;
      this.model.hips.rotation.y = damp(this.model.hips.rotation.y, 0, 10);
      this.model.torso.rotation.x = damp(this.model.torso.rotation.x, this.landingSquash * 0.2, 12);
      this.model.head.rotation.x = damp(this.model.head.rotation.x, Math.sin(t * 0.7) * 0.02, 8);
    }

    if (this.combatArmed) {
      this.model.rightElbow.rotation.x = damp(this.model.rightElbow.rotation.x, 0, 22);
      this.model.leftElbow.rotation.x = damp(this.model.leftElbow.rotation.x, -0.15, 22);
      const isPistol = this.combatWeaponId === 'pistol';
      const isShotgun = this.combatWeaponId === 'shotgun';
      const isSniper = this.combatWeaponId === 'sniper_rifle';

      if (this.combatSwapDip > 0.01) {
        // Weapon holster / draw transition in 3P
        const dip = Math.sin(this.combatSwapDip * Math.PI * 0.5);
        this.model.rightArm.rotation.x = -Math.PI * 0.25 + dip * 0.72;
        this.model.rightArm.rotation.y = dip * 0.28;
        this.model.leftArm.rotation.x = -Math.PI * 0.22 + dip * 0.35;
        this.model.leftArm.rotation.y = -0.32;
        this.model.torso.rotation.y = 0.08;
      } else if (this.combatReloadFrac > 0) {
        // Staged 3P tactical reload: eject mag -> insert mag -> rack slide/bolt
        const f = this.combatReloadFrac;
        const cant = Math.sin(Math.min(1, f * 1.15) * Math.PI);
        if (f < 0.35) {
          const p = f / 0.35;
          this.model.rightArm.rotation.x = -Math.PI * 0.34 + p * 0.16;
          this.model.rightArm.rotation.y = p * 0.38;
          this.model.leftArm.rotation.x = -Math.PI * 0.22 + p * 0.42;
          this.model.leftArm.rotation.y = -0.35;
        } else if (f < 0.72) {
          const p = (f - 0.35) / 0.37;
          const insertArc = Math.sin(p * Math.PI);
          this.model.rightArm.rotation.x = -Math.PI * 0.28;
          this.model.rightArm.rotation.y = 0.35;
          this.model.leftArm.rotation.x = -Math.PI * 0.18 - insertArc * 0.48;
          this.model.leftArm.rotation.y = -0.58;
        } else {
          const p = (f - 0.72) / 0.28;
          const rackArc = Math.sin(p * Math.PI);
          this.model.rightArm.rotation.x = -Math.PI * 0.36 - rackArc * 0.14;
          this.model.rightArm.rotation.y = 0.25 * (1 - p);
          this.model.leftArm.rotation.x = -Math.PI * 0.44 - rackArc * 0.2;
          this.model.leftArm.rotation.y = -0.54;
        }
        this.model.torso.rotation.y = 0.14 + cant * 0.08;
      } else if (this.combatCycleFrac > 0 && (isShotgun || isSniper)) {
        // Post-shot 3P pump-action or bolt-action cycling animation
        const cyc = Math.sin(this.combatCycleFrac * Math.PI);
        if (isShotgun) {
          this.model.rightArm.rotation.x = -Math.PI * 0.44 + this.combatPitch * 0.85;
          this.model.rightArm.rotation.y = 0.08;
          this.model.leftArm.rotation.x = -Math.PI * 0.38 + cyc * 0.34 + this.combatPitch * 0.65;
          this.model.leftArm.rotation.y = -0.5;
        } else {
          // Sniper bolt lift/pull with right hand
          this.model.rightArm.rotation.x = -Math.PI * 0.44 + cyc * 0.26 + this.combatPitch * 0.85;
          this.model.rightArm.rotation.y = -0.22 * cyc;
          this.model.leftArm.rotation.x = -Math.PI * 0.4 + this.combatPitch * 0.65;
          this.model.leftArm.rotation.y = -0.46;
        }
        this.model.torso.rotation.y = 0.16;
      } else if (this.isSprinting && !this.combatAiming && this.speedMs > 5.5) {
        // Tactical sprint high-ready/across-chest cant
        const swing = Math.sin(this.walkPhase) * 0.18;
        this.model.rightArm.rotation.x = -Math.PI * 0.32 + swing;
        this.model.rightArm.rotation.y = 0.48;
        this.model.leftArm.rotation.x = -Math.PI * 0.3 - swing;
        this.model.leftArm.rotation.y = -0.58;
        this.model.torso.rotation.y = 0.24;
      } else {
        const aimRaise = this.combatAiming ? (isPistol ? 0.49 : 0.47) : isPistol ? 0.39 : 0.42;
        const recoilKick = this.combatRecoil * (isPistol ? 0.56 : isShotgun || isSniper ? 0.62 : 0.44);
        this.model.rightArm.rotation.x = -Math.PI * aimRaise - recoilKick + this.combatPitch * 0.88;
        this.model.rightArm.rotation.y = this.combatAiming ? (isPistol ? 0.14 : 0.08) : 0.03;
        this.model.leftArm.rotation.x =
          -Math.PI * (isPistol ? 0.42 : 0.37) - recoilKick * 0.55 + this.combatPitch * 0.68;
        this.model.leftArm.rotation.y = isPistol ? -0.34 : -0.5;
        this.model.torso.rotation.y = this.combatAiming ? 0.2 : 0.1;
      }
    } else {
      this.model.rightArm.rotation.y *= 0.8;
      this.model.leftArm.rotation.y *= 0.8;
      this.model.torso.rotation.y *= 0.82;
    }

    const shadowScale = Math.max(0.4, 1 - Math.max(0, this.y - getGroundHeight(this.x, this.z)) * 0.22);
    this.model.shadow.scale.setScalar(shadowScale);
  }

  public dispose() {
    this.model.dispose();
  }
}
