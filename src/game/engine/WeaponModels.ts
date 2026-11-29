import * as THREE from 'three';
import { WeaponId } from '../types';

export interface BuiltWeaponModel {
  group: THREE.Group;
  muzzleLocal: THREE.Vector3;
  ejectionLocal: THREE.Vector3;
  sightHeightY: number;
  flashMesh: THREE.Group;
  slideOrBoltGroup?: THREE.Group;
  boltHandleGroup?: THREE.Group;
  pumpGroup?: THREE.Group;
  magazineGroup?: THREE.Group;
  dispose: () => void;
}

export interface FirstPersonArmsRig {
  root: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  dispose: () => void;
}

export function buildFirstPersonArms(): FirstPersonArmsRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.15,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.35,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.65,
    metalness: 0.25,
  });
  const knuckleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.6,
  });

  const forearmGeo = new THREE.BoxGeometry(0.088, 0.088, 0.34);
  const cuffGeo = new THREE.BoxGeometry(0.096, 0.094, 0.055);
  const palmGeo = new THREE.BoxGeometry(0.078, 0.072, 0.11);
  const knuckleGeo = new THREE.BoxGeometry(0.074, 0.022, 0.042);

  disposables.push(
    sleeveMat,
    cuffMat,
    gloveMat,
    knuckleMat,
    forearmGeo,
    cuffGeo,
    palmGeo,
    knuckleGeo
  );

  const buildArm = (isRight: boolean) => {
    const pivot = new THREE.Group();
    // Arm reaches forward along +Z from shoulder/elbow toward grip/handguard
    const forearm = new THREE.Mesh(forearmGeo, sleeveMat);
    forearm.position.set(0, -0.02, 0.14);
    forearm.rotation.x = -0.14;
    forearm.rotation.y = isRight ? 0.18 : -0.22;

    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.position.set(isRight ? 0.02 : -0.025, 0.005, 0.28);

    const palm = new THREE.Mesh(palmGeo, gloveMat);
    palm.position.set(isRight ? 0.032 : -0.04, 0.015, 0.34);

    const knuckles = new THREE.Mesh(knuckleGeo, knuckleMat);
    knuckles.position.set(isRight ? 0.032 : -0.04, 0.052, 0.355);

    pivot.add(forearm, cuff, palm, knuckles);
    pivot.traverse((obj) => {
      obj.userData.skipAO = true;
    });
    return pivot;
  };

  // In fpViewmodelAnchor space (rotated Y = PI), -X is screen right and +X is screen left
  const rightArmPivot = buildArm(true);
  rightArmPivot.position.set(-0.045, -0.065, -0.36);

  const leftArmPivot = buildArm(false);
  leftArmPivot.position.set(0.14, -0.1, -0.22);

  root.add(rightArmPivot, leftArmPivot);

  return {
    root,
    leftArmPivot,
    rightArmPivot,
    dispose: () => {
      root.parent?.remove(root);
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildWeaponMesh(weaponId: WeaponId): BuiltWeaponModel {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x222938,
    metalness: 0.84,
    roughness: 0.26,
  });
  const darkPolymerMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.16,
    roughness: 0.76,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.88,
    roughness: 0.22,
  });
  const tanAccentMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    metalness: 0.25,
    roughness: 0.56,
  });
  const sightGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const redDotMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const opticGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    metalness: 0.9,
    roughness: 0.08,
    emissive: 0x0284c7,
    emissiveIntensity: 0.4,
  });
  const shellRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.2,
    roughness: 0.45,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.88,
    roughness: 0.25,
  });

  // Multi-vane crossed additive muzzle flash starburst
  const flashMesh = new THREE.Group();
  const flashCoreGeo = new THREE.OctahedronGeometry(0.048, 0);
  const flashVaneGeo = new THREE.PlaneGeometry(0.24, 0.085);
  const flashForwardGeo = new THREE.ConeGeometry(0.055, 0.22, 6);
  flashForwardGeo.rotateX(Math.PI * 0.5);

  const flashCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashVaneMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const flashCore = new THREE.Mesh(flashCoreGeo, flashCoreMat);
  const flashCone = new THREE.Mesh(flashForwardGeo, flashVaneMat);
  flashCone.position.z = 0.08;
  flashMesh.add(flashCore, flashCone);

  for (let v = 0; v < 3; v++) {
    const vane = new THREE.Mesh(flashVaneGeo, flashVaneMat);
    vane.rotation.z = (v * Math.PI) / 3;
    flashMesh.add(vane);
  }
  flashMesh.visible = false;
  flashMesh.traverse((obj) => {
    obj.userData.skipAO = true;
  });

  disposables.push(
    gunmetalMat,
    darkPolymerMat,
    brushedSteelMat,
    tanAccentMat,
    sightGlowMat,
    redDotMat,
    opticGlassMat,
    shellRedMat,
    brassMat,
    flashCoreGeo,
    flashVaneGeo,
    flashForwardGeo,
    flashCoreMat,
    flashVaneMat
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    parent: THREE.Group = group
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    disposables.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    if (rx !== 0) m.rotation.x = rx;
    parent.add(m);
    return m;
  };

  const addCyl = (
    rt: number,
    rb: number,
    len: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotX = Math.PI * 0.5,
    segs = 10,
    parent: THREE.Group = group
  ) => {
    const g = new THREE.CylinderGeometry(rt, rb, len, segs);
    disposables.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.rotation.x = rotX;
    parent.add(m);
    return m;
  };

  let muzzleLocal = new THREE.Vector3(0, 0.08, 0.35);
  let ejectionLocal = new THREE.Vector3(-0.032, 0.08, 0.06);
  let sightHeightY = 0.11;
  let slideOrBoltGroup: THREE.Group | undefined;
  let boltHandleGroup: THREE.Group | undefined;
  let pumpGroup: THREE.Group | undefined;
  let magazineGroup: THREE.Group | undefined;

  if (weaponId === 'pistol') {
    // Lower frame + rail + trigger guard
    addBox(0.036, 0.125, 0.056, darkPolymerMat, 0, -0.02, -0.015, -0.18);
    addBox(0.04, 0.034, 0.21, darkPolymerMat, 0, 0.045, 0.065);
    addBox(0.016, 0.036, 0.055, darkPolymerMat, 0, 0.015, 0.048);
    // Exposed barrel tip
    addCyl(0.012, 0.012, 0.05, brushedSteelMat, 0, 0.082, 0.19);

    // Removable stick magazine
    magazineGroup = new THREE.Group();
    addBox(0.028, 0.125, 0.044, brushedSteelMat, 0, -0.03, -0.017, -0.18, magazineGroup);
    addBox(0.04, 0.016, 0.062, brushedSteelMat, 0, -0.09, -0.026, -0.18, magazineGroup);
    addBox(0.012, 0.014, 0.032, brassMat, 0, 0.034, -0.004, 0, magazineGroup);
    group.add(magazineGroup);

    // Reciprocating machined slide + front & rear tritium sights
    slideOrBoltGroup = new THREE.Group();
    addBox(0.044, 0.042, 0.235, gunmetalMat, 0, 0.082, 0.06, 0, slideOrBoltGroup);
    addBox(0.012, 0.018, 0.052, brushedSteelMat, -0.018, 0.088, 0.075, 0, slideOrBoltGroup);
    addBox(0.01, 0.014, 0.012, sightGlowMat, 0, 0.108, 0.165, 0, slideOrBoltGroup);
    addBox(0.028, 0.014, 0.014, gunmetalMat, 0, 0.108, -0.04, 0, slideOrBoltGroup);
    addBox(0.008, 0.009, 0.01, sightGlowMat, -0.009, 0.108, -0.04, 0, slideOrBoltGroup);
    addBox(0.008, 0.009, 0.01, sightGlowMat, 0.009, 0.108, -0.04, 0, slideOrBoltGroup);
    group.add(slideOrBoltGroup);

    muzzleLocal = new THREE.Vector3(0, 0.082, 0.22);
    ejectionLocal = new THREE.Vector3(-0.028, 0.094, 0.075);
    sightHeightY = 0.112;
  } else if (weaponId === 'shotgun') {
    // Stock & recoil pad
    addBox(0.046, 0.082, 0.26, darkPolymerMat, 0, 0.025, -0.19, -0.1);
    addBox(0.05, 0.09, 0.024, tanAccentMat, 0, 0.012, -0.32);
    // Pistol grip
    addBox(0.04, 0.11, 0.052, darkPolymerMat, 0, -0.01, -0.035, -0.25);
    // Receiver
    addBox(0.056, 0.072, 0.23, gunmetalMat, 0, 0.065, 0.075);
    // Side-saddle spare buckshot shells
    for (let s = 0; s < 4; s++) {
      addCyl(0.009, 0.009, 0.044, shellRedMat, 0.033, 0.065, 0.02 + s * 0.028, 0, 8);
    }
    // Heavy barrel + underbarrel mag tube + bead front sight
    addCyl(0.017, 0.018, 0.56, gunmetalMat, 0, 0.086, 0.44);
    addCyl(0.015, 0.015, 0.48, brushedSteelMat, 0, 0.048, 0.4);
    addBox(0.012, 0.015, 0.014, sightGlowMat, 0, 0.108, 0.7);
    addBox(0.028, 0.012, 0.014, gunmetalMat, 0, 0.106, -0.01);

    // Reciprocating steel breech bolt inside ejection port
    slideOrBoltGroup = new THREE.Group();
    addBox(0.014, 0.028, 0.075, brushedSteelMat, -0.026, 0.075, 0.08, 0, slideOrBoltGroup);
    group.add(slideOrBoltGroup);

    // Ribbed pump-action forend + action bars
    pumpGroup = new THREE.Group();
    addBox(0.054, 0.056, 0.19, tanAccentMat, 0, 0.044, 0.34, 0, pumpGroup);
    addBox(0.058, 0.012, 0.025, darkPolymerMat, 0, 0.044, 0.28, 0, pumpGroup);
    addBox(0.058, 0.012, 0.025, darkPolymerMat, 0, 0.044, 0.34, 0, pumpGroup);
    addBox(0.058, 0.012, 0.025, darkPolymerMat, 0, 0.044, 0.4, 0, pumpGroup);
    group.add(pumpGroup);

    // Animated shell loader for bottom-loading shotgun reload
    magazineGroup = new THREE.Group();
    addCyl(0.011, 0.011, 0.058, shellRedMat, 0, 0.02, 0.075, Math.PI * 0.5, 8, magazineGroup);
    addCyl(0.0115, 0.0115, 0.014, brassMat, 0, 0.02, 0.048, Math.PI * 0.5, 8, magazineGroup);
    magazineGroup.visible = false;
    group.add(magazineGroup);

    muzzleLocal = new THREE.Vector3(0, 0.086, 0.74);
    ejectionLocal = new THREE.Vector3(-0.036, 0.082, 0.08);
    sightHeightY = 0.112;
  } else if (weaponId === 'assault_rifle') {
    // Collapsible tactical stock
    addBox(0.042, 0.095, 0.23, darkPolymerMat, 0, 0.048, -0.19);
    addBox(0.032, 0.034, 0.18, brushedSteelMat, 0, 0.075, -0.14);
    // Grip
    addBox(0.036, 0.12, 0.05, darkPolymerMat, 0, -0.015, -0.02, -0.24);
    // Upper + lower receiver
    addBox(0.054, 0.078, 0.26, gunmetalMat, 0, 0.068, 0.065);
    // Ventilated quad-rail handguard + vertical foregrip
    addBox(0.052, 0.058, 0.28, darkPolymerMat, 0, 0.074, 0.32);
    addCyl(0.016, 0.014, 0.105, tanAccentMat, 0, -0.002, 0.32, 0, 8);
    // Barrel + three-prong flash hider
    addCyl(0.013, 0.014, 0.24, brushedSteelMat, 0, 0.076, 0.54);
    addCyl(0.017, 0.015, 0.055, gunmetalMat, 0, 0.076, 0.66);
    // Holographic red-dot optic
    addBox(0.044, 0.046, 0.095, gunmetalMat, 0, 0.132, 0.07);
    addBox(0.032, 0.028, 0.01, opticGlassMat, 0, 0.134, 0.11);
    addBox(0.008, 0.008, 0.008, redDotMat, 0, 0.134, 0.07);

    // Curved 30-rd magazine
    magazineGroup = new THREE.Group();
    addBox(0.032, 0.17, 0.068, gunmetalMat, 0, -0.052, 0.11, 0.18, magazineGroup);
    addBox(0.035, 0.016, 0.072, tanAccentMat, 0, -0.132, 0.095, 0.18, magazineGroup);
    addBox(0.014, 0.016, 0.048, brassMat, 0, 0.034, 0.125, 0, magazineGroup);
    group.add(magazineGroup);

    // Reciprocating bolt carrier & charging handle
    slideOrBoltGroup = new THREE.Group();
    addBox(0.014, 0.026, 0.088, brushedSteelMat, -0.026, 0.082, 0.085, 0, slideOrBoltGroup);
    addBox(0.024, 0.012, 0.022, brushedSteelMat, -0.038, 0.082, 0.115, 0, slideOrBoltGroup);
    group.add(slideOrBoltGroup);

    muzzleLocal = new THREE.Vector3(0, 0.076, 0.7);
    ejectionLocal = new THREE.Vector3(-0.035, 0.085, 0.085);
    sightHeightY = 0.134;
  } else {
    // sniper_rifle
    // Precision stock + adjustable cheek riser
    addBox(0.048, 0.09, 0.29, darkPolymerMat, 0, 0.042, -0.21);
    addBox(0.044, 0.032, 0.14, tanAccentMat, 0, 0.102, -0.2);
    // Grip
    addBox(0.038, 0.115, 0.052, darkPolymerMat, 0, -0.015, -0.02, -0.22);
    // Precision chassis & receiver
    addBox(0.058, 0.076, 0.34, brushedSteelMat, 0, 0.068, 0.11);
    // Long heavy fluted barrel + dual-baffle muzzle brake
    addCyl(0.015, 0.018, 0.62, gunmetalMat, 0, 0.084, 0.56);
    addBox(0.042, 0.032, 0.075, brushedSteelMat, 0, 0.084, 0.88);
    // Folding bipod legs
    addCyl(0.008, 0.007, 0.16, darkPolymerMat, 0.055, -0.01, 0.42, 0.28, 8);
    addCyl(0.008, 0.007, 0.16, darkPolymerMat, -0.055, -0.01, 0.42, 0.28, 8);
    // 10x magnified optic scope + rings + sunshade lens
    addBox(0.038, 0.032, 0.03, brushedSteelMat, 0, 0.118, 0.06);
    addBox(0.038, 0.032, 0.03, brushedSteelMat, 0, 0.118, 0.21);
    addCyl(0.02, 0.02, 0.28, gunmetalMat, 0, 0.144, 0.13);
    addCyl(0.028, 0.022, 0.07, gunmetalMat, 0, 0.144, 0.28);
    addCyl(0.024, 0.024, 0.012, opticGlassMat, 0, 0.144, 0.312);

    // Heavy .50 cal box magazine
    magazineGroup = new THREE.Group();
    addBox(0.034, 0.095, 0.078, gunmetalMat, 0, -0.01, 0.12, 0, magazineGroup);
    addBox(0.038, 0.014, 0.082, tanAccentMat, 0, -0.058, 0.12, 0, magazineGroup);
    addBox(0.016, 0.018, 0.065, brassMat, 0, 0.038, 0.12, 0, magazineGroup);
    group.add(magazineGroup);

    // Bolt assembly + lifting bolt handle pivot
    slideOrBoltGroup = new THREE.Group();
    addCyl(0.014, 0.014, 0.14, brushedSteelMat, 0, 0.086, 0.07, Math.PI * 0.5, 10, slideOrBoltGroup);

    boltHandleGroup = new THREE.Group();
    boltHandleGroup.position.set(-0.018, 0.086, 0.04);
    addBox(0.032, 0.011, 0.014, brushedSteelMat, -0.014, 0, 0, 0, boltHandleGroup);
    addCyl(0.011, 0.011, 0.026, darkPolymerMat, -0.03, -0.008, 0, 0, 8, boltHandleGroup);
    slideOrBoltGroup.add(boltHandleGroup);
    group.add(slideOrBoltGroup);

    muzzleLocal = new THREE.Vector3(0, 0.084, 0.93);
    ejectionLocal = new THREE.Vector3(-0.036, 0.09, 0.12);
    sightHeightY = 0.144;
  }

  flashMesh.position.copy(muzzleLocal);
  const flashScale =
    weaponId === 'sniper_rifle' ? 1.55 : weaponId === 'shotgun' ? 1.45 : weaponId === 'assault_rifle' ? 1.05 : 0.85;
  flashMesh.scale.set(flashScale, flashScale, flashScale * 1.25);
  group.add(flashMesh);

  return {
    group,
    muzzleLocal,
    ejectionLocal,
    sightHeightY,
    flashMesh,
    slideOrBoltGroup,
    boltHandleGroup,
    pumpGroup,
    magazineGroup,
    dispose: () => {
      group.parent?.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
