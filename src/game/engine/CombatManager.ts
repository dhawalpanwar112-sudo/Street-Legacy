import * as THREE from 'three';
import { getGroundHeight } from '../data/worldMap';
import { TACTICAL_RANGE_CENTER, WORLD_WEAPON_PICKUPS } from '../data/weapons';
import { StaticCollider } from '../physics/VehiclePhysics';
import { CombatTargetTelemetry, WeaponId } from '../types';
import { ParticleSystem } from './ParticleSystem';
import { BuiltWeaponModel, buildWeaponMesh } from './WeaponModels';

interface WorldPickupRuntime {
  id: string;
  kind: 'weapon' | 'ammo';
  weaponId?: WeaponId;
  label: string;
  x: number;
  y: number;
  z: number;
  cooldownSec: number;
  root: THREE.Group;
  floatNode: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
}

interface TargetNpcRuntime {
  id: string;
  name: string;
  role: 'static_dummy' | 'moving_target' | 'heavy_bot';
  homeX: number;
  homeZ: number;
  patrolAmp: number;
  patrolSpeed: number;
  patrolPhase: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  health: number;
  maxHealth: number;
  rewardCredits: number;
  downTimer: number;
  hitFlashTimer: number;
  recoilAngle: number;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  chestMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  chestMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
}

interface ActiveTracer {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface ActiveShellCasing {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  bounced: boolean;
}

interface ActiveImpactDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export interface BulletShotResult {
  hitTarget: CombatTargetTelemetry | null;
  hitHeadshot: boolean;
  eliminated: boolean;
  rewardCredits: number;
  rewardXp: number;
  endPoint: THREE.Vector3;
}

export class CombatManager {
  private root = new THREE.Group();
  private renderCulled = false;
  private disposables: Array<{ dispose: () => void }> = [];
  private pickups: WorldPickupRuntime[] = [];
  private targets: TargetNpcRuntime[] = [];
  private tracers: ActiveTracer[] = [];
  private shellCasings: ActiveShellCasing[] = [];
  private impactDecals: ActiveImpactDecal[] = [];
  private muzzleLight: THREE.PointLight;
  private muzzleLightTimer = 0;

  private _rayOrigin = new THREE.Vector3();
  private _rayDir = new THREE.Vector3();
  private _hitPoint = new THREE.Vector3();
  private _hitNormal = new THREE.Vector3(0, 1, 0);
  private _upVec = new THREE.Vector3(0, 1, 0);
  private _segVec = new THREE.Vector3();
  private _midVec = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    scene.add(this.root);

    this.muzzleLight = new THREE.PointLight(0xfbbf24, 0, 14, 1.8);
    this.muzzleLight.visible = true;
    scene.add(this.muzzleLight);

    this.buildTacticalRangeArena();
    this.buildWorldPickups();
    this.buildTargetPracticeNpcs();
    this.buildTracerPool();
    this.buildShellCasingPool();
    this.buildImpactDecalPool();
  }

  public setRenderCulled(culled: boolean) {
    if (this.renderCulled === culled) return;
    this.renderCulled = culled;
    this.root.visible = !culled;
  }

  private buildTacticalRangeArena() {
    const cx = TACTICAL_RANGE_CENTER.x;
    const cz = TACTICAL_RANGE_CENTER.z;
    const gy = getGroundHeight(cx, cz);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.88,
      metalness: 0.08,
    });
    const laneStripeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.72,
    });
    const bermMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.92,
      metalness: 0.05,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.55,
      metalness: 0.15,
    });

    const padGeo = new THREE.BoxGeometry(28, 0.22, 36);
    const pad = new THREE.Mesh(padGeo, concreteMat);
    pad.position.set(cx, gy + 0.08, cz);
    pad.receiveShadow = true;
    this.root.add(pad);

    // Firing bench / counter line at z = 22
    const benchGeo = new THREE.BoxGeometry(24, 0.95, 1.3);
    const bench = new THREE.Mesh(benchGeo, steelMat);
    bench.position.set(cx, gy + 0.55, cz - 14);
    bench.castShadow = true;
    bench.receiveShadow = true;
    this.root.add(bench);

    // Safety yellow firing line stripe
    const lineGeo = new THREE.BoxGeometry(24, 0.04, 0.35);
    const firingLine = new THREE.Mesh(lineGeo, laneStripeMat);
    firingLine.position.set(cx, gy + 0.21, cz - 12);
    this.root.add(firingLine);

    // Ballistic backstop berm behind targets (z = 52)
    const bermGeo = new THREE.BoxGeometry(28, 4.2, 2.2);
    const backBerm = new THREE.Mesh(bermGeo, bermMat);
    backBerm.position.set(cx, gy + 2.1, cz + 16.5);
    backBerm.castShadow = true;
    backBerm.receiveShadow = true;
    this.root.add(backBerm);

    // Side safety walls
    const sideWallGeo = new THREE.BoxGeometry(1.1, 2.4, 34);
    const leftWall = new THREE.Mesh(sideWallGeo, bermMat);
    leftWall.position.set(cx - 13.8, gy + 1.2, cz);
    const rightWall = new THREE.Mesh(sideWallGeo, bermMat);
    rightWall.position.set(cx + 13.8, gy + 1.2, cz);
    this.root.add(leftWall, rightWall);

    // Overhead entrance gantry + tactical range sign
    const pillarGeo = new THREE.BoxGeometry(0.65, 4.4, 0.65);
    const pLeft = new THREE.Mesh(pillarGeo, steelMat);
    pLeft.position.set(cx - 11.5, gy + 2.2, cz - 16.5);
    const pRight = new THREE.Mesh(pillarGeo, steelMat);
    pRight.position.set(cx + 11.5, gy + 2.2, cz - 16.5);
    const beamGeo = new THREE.BoxGeometry(24, 0.85, 0.85);
    const beam = new THREE.Mesh(beamGeo, steelMat);
    beam.position.set(cx, gy + 4.3, cz - 16.5);
    const trimGeo = new THREE.BoxGeometry(22.4, 0.16, 0.92);
    const trim = new THREE.Mesh(trimGeo, hazardMat);
    trim.position.set(cx, gy + 4.3, cz - 16.5);
    this.root.add(pLeft, pRight, beam, trim);

    // Overhead Sign Canvas Texture
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 96;
    const sctx = signCanvas.getContext('2d');
    if (sctx) {
      sctx.fillStyle = '#090d16';
      sctx.fillRect(0, 0, 512, 96);
      sctx.strokeStyle = '#f59e0b';
      sctx.lineWidth = 5;
      sctx.strokeRect(4, 4, 504, 88);
      sctx.fillStyle = '#f8fafc';
      sctx.font = 'bold 34px sans-serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText('SOLIS TACTICAL RANGE', 256, 48);
    }
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signGeo = new THREE.PlaneGeometry(14, 2.4);
    const signFront = new THREE.Mesh(signGeo, signMat);
    signFront.position.set(cx, gy + 5.2, cz - 16.5);
    signFront.rotation.y = Math.PI;
    const signBack = new THREE.Mesh(signGeo, signMat);
    signBack.position.set(cx, gy + 5.2, cz - 16.45);
    this.root.add(signFront, signBack);

    // Cover crates inside range
    const crateGeo = new THREE.BoxGeometry(1.4, 1.1, 1.4);
    [
      { x: cx - 7, z: cz - 3 },
      { x: cx + 7, z: cz - 2 },
      { x: cx, z: cz + 3 },
    ].forEach((pos) => {
      const crate = new THREE.Mesh(crateGeo, hazardMat);
      crate.position.set(pos.x, gy + 0.72, pos.z);
      crate.castShadow = true;
      crate.receiveShadow = true;
      this.root.add(crate);
    });

    this.disposables.push(
      concreteMat,
      laneStripeMat,
      steelMat,
      bermMat,
      hazardMat,
      padGeo,
      benchGeo,
      lineGeo,
      bermGeo,
      sideWallGeo,
      pillarGeo,
      beamGeo,
      trimGeo,
      signTex,
      signMat,
      signGeo,
      crateGeo
    );
  }

  private buildWorldPickups() {
    const padGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.08, 20);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.7,
      roughness: 0.35,
    });
    const ringGeo = new THREE.RingGeometry(0.76, 0.92, 24);
    ringGeo.rotateX(-Math.PI / 2);

    const crateBodyGeo = new THREE.BoxGeometry(0.68, 0.42, 0.48);
    const crateTrimGeo = new THREE.BoxGeometry(0.72, 0.1, 0.52);
    const crateBodyMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.6,
      metalness: 0.25,
    });
    const crateTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
      metalness: 0.5,
    });

    this.disposables.push(padGeo, padMat, ringGeo, crateBodyGeo, crateTrimGeo, crateBodyMat, crateTrimMat);

    for (const def of WORLD_WEAPON_PICKUPS) {
      const y = getGroundHeight(def.x, def.z);
      const root = new THREE.Group();
      root.position.set(def.x, y + 0.04, def.z);

      const pad = new THREE.Mesh(padGeo, padMat);
      root.add(pad);

      const ringColor =
        def.kind === 'ammo'
          ? 0x10b981
          : def.weaponId === 'sniper_rifle'
          ? 0xa855f7
          : def.weaponId === 'assault_rifle'
          ? 0xf59e0b
          : def.weaponId === 'shotgun'
          ? 0xf97316
          : 0x38bdf8;
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      });
      this.disposables.push(ringMat);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.06;
      ring.userData.skipAO = true;
      root.add(ring);

      const floatNode = new THREE.Group();
      floatNode.position.y = 1.05;
      root.add(floatNode);

      if (def.kind === 'weapon' && def.weaponId) {
        const built: BuiltWeaponModel = buildWeaponMesh(def.weaponId);
        built.group.scale.setScalar(1.65);
        // Center weapon visually around origin
        built.group.position.set(0, 0, -0.22);
        floatNode.add(built.group);
        this.disposables.push(built);
      } else {
        const crate = new THREE.Mesh(crateBodyGeo, crateBodyMat);
        const trim = new THREE.Mesh(crateTrimGeo, crateTrimMat);
        trim.position.y = 0.14;
        floatNode.add(crate, trim);
      }

      this.root.add(root);
      this.pickups.push({
        id: def.id,
        kind: def.kind,
        weaponId: def.weaponId,
        label: def.label,
        x: def.x,
        y,
        z: def.z,
        cooldownSec: 0,
        root,
        floatNode,
        ringMat,
      });
    }
  }

  private buildTargetPracticeNpcs() {
    const cx = TACTICAL_RANGE_CENTER.x;
    const cz = TACTICAL_RANGE_CENTER.z;

    const specs: Array<{
      id: string;
      name: string;
      role: TargetNpcRuntime['role'];
      x: number;
      z: number;
      patrolAmp: number;
      patrolSpeed: number;
      maxHealth: number;
      rewardCredits: number;
    }> = [
      {
        id: 'npc_dummy_left',
        name: 'Tactical Dummy Alpha',
        role: 'static_dummy',
        x: cx - 7.5,
        z: cz - 1.5,
        patrolAmp: 0,
        patrolSpeed: 0,
        maxHealth: 100,
        rewardCredits: 150,
      },
      {
        id: 'npc_dummy_center',
        name: 'Tactical Dummy Bravo',
        role: 'static_dummy',
        x: cx,
        z: cz - 1.0,
        patrolAmp: 0,
        patrolSpeed: 0,
        maxHealth: 100,
        rewardCredits: 150,
      },
      {
        id: 'npc_dummy_right',
        name: 'Tactical Dummy Charlie',
        role: 'static_dummy',
        x: cx + 7.5,
        z: cz - 1.5,
        patrolAmp: 0,
        patrolSpeed: 0,
        maxHealth: 100,
        rewardCredits: 150,
      },
      {
        id: 'npc_runner_1',
        name: 'Strafing Range Bot 01',
        role: 'moving_target',
        x: cx - 4.0,
        z: cz + 5.5,
        patrolAmp: 5.5,
        patrolSpeed: 1.65,
        maxHealth: 120,
        rewardCredits: 225,
      },
      {
        id: 'npc_runner_2',
        name: 'Strafing Range Bot 02',
        role: 'moving_target',
        x: cx + 3.5,
        z: cz + 8.5,
        patrolAmp: 6.5,
        patrolSpeed: 2.05,
        maxHealth: 120,
        rewardCredits: 225,
      },
      {
        id: 'npc_heavy_bot',
        name: 'Armored Heavy Unit',
        role: 'heavy_bot',
        x: cx,
        z: cz + 12.5,
        patrolAmp: 7.5,
        patrolSpeed: 1.15,
        maxHealth: 220,
        rewardCredits: 350,
      },
      // Bonus open-air rooftop/plaza side dummy near Solis Courtyard for quick pistol test
      {
        id: 'npc_plaza_test',
        name: 'Plaza Guard Dummy',
        role: 'static_dummy',
        x: -16,
        z: -16,
        patrolAmp: 0,
        patrolSpeed: 0,
        maxHealth: 100,
        rewardCredits: 150,
      },
    ];

    const legGeo = new THREE.BoxGeometry(0.16, 0.68, 0.16);
    legGeo.translate(0, -0.34, 0);
    const armGeo = new THREE.BoxGeometry(0.13, 0.56, 0.13);
    armGeo.translate(0, -0.28, 0);
    const chestGeo = new THREE.BoxGeometry(0.52, 0.58, 0.28);
    const plateGeo = new THREE.BoxGeometry(0.32, 0.34, 0.31);
    const headGeo = new THREE.BoxGeometry(0.28, 0.28, 0.26);
    const visorGeo = new THREE.BoxGeometry(0.22, 0.08, 0.04);
    const hpBgGeo = new THREE.PlaneGeometry(0.84, 0.1);
    const hpFillGeo = new THREE.PlaneGeometry(0.78, 0.065);
    const shadowGeo = new THREE.CircleGeometry(0.45, 14);
    shadowGeo.rotateX(-Math.PI / 2);

    const limbMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.3,
    });
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
      metalness: 0.55,
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const hpBgMat = new THREE.MeshBasicMaterial({
      color: 0x090d16,
      side: THREE.DoubleSide,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x02040a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    this.disposables.push(
      legGeo,
      armGeo,
      chestGeo,
      plateGeo,
      headGeo,
      visorGeo,
      hpBgGeo,
      hpFillGeo,
      shadowGeo,
      limbMat,
      plateMat,
      visorMat,
      hpBgMat,
      shadowMat
    );

    specs.forEach((s, idx) => {
      const y = getGroundHeight(s.x, s.z);
      const root = new THREE.Group();
      root.position.set(s.x, y, s.z);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.y = 0.04;
      shadow.userData.skipAO = true;
      root.add(shadow);

      const bodyPivot = new THREE.Group();
      bodyPivot.position.y = 0.05;
      root.add(bodyPivot);

      const baseColor =
        s.role === 'heavy_bot' ? 0x3b82f6 : s.role === 'moving_target' ? 0xe11d48 : 0x475569;
      const chestMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.48,
        metalness: 0.42,
      });
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.4,
        metalness: 0.55,
      });
      const hpFillMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
      });
      this.disposables.push(chestMat, headMat, hpFillMat);

      const leftLeg = new THREE.Mesh(legGeo, limbMat);
      leftLeg.position.set(0.14, 0.72, 0);
      const rightLeg = new THREE.Mesh(legGeo, limbMat);
      rightLeg.position.set(-0.14, 0.72, 0);
      bodyPivot.add(leftLeg, rightLeg);

      const chestMesh = new THREE.Mesh(chestGeo, chestMat);
      chestMesh.position.y = 1.02;
      chestMesh.castShadow = true;
      bodyPivot.add(chestMesh);

      const chestPlate = new THREE.Mesh(plateGeo, plateMat);
      chestPlate.position.set(0, 1.04, 0);
      bodyPivot.add(chestPlate);

      const leftArm = new THREE.Mesh(armGeo, limbMat);
      leftArm.position.set(0.35, 1.24, 0);
      const rightArm = new THREE.Mesh(armGeo, limbMat);
      rightArm.position.set(-0.35, 1.24, 0);
      bodyPivot.add(leftArm, rightArm);

      const headMesh = new THREE.Mesh(headGeo, headMat);
      headMesh.position.y = 1.48;
      headMesh.castShadow = true;
      bodyPivot.add(headMesh);

      const visor = new THREE.Mesh(visorGeo, visorMat);
      visor.position.set(0, 1.49, -0.14);
      const visorFront = new THREE.Mesh(visorGeo, visorMat);
      visorFront.position.set(0, 1.49, 0.14);
      bodyPivot.add(visor, visorFront);

      const hpBarGroup = new THREE.Group();
      hpBarGroup.position.set(0, 1.92, 0);
      const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBg.userData.skipAO = true;
      const hpFillMesh = new THREE.Mesh(hpFillGeo, hpFillMat);
      hpFillMesh.position.z = 0.005;
      hpFillMesh.userData.skipAO = true;
      hpBarGroup.add(hpBg, hpFillMesh);
      root.add(hpBarGroup);

      this.root.add(root);
      this.targets.push({
        id: s.id,
        name: s.name,
        role: s.role,
        homeX: s.x,
        homeZ: s.z,
        patrolAmp: s.patrolAmp,
        patrolSpeed: s.patrolSpeed,
        patrolPhase: idx * 1.4,
        x: s.x,
        y,
        z: s.z,
        yaw: Math.PI, // face toward firing bench (-Z)
        health: s.maxHealth,
        maxHealth: s.maxHealth,
        rewardCredits: s.rewardCredits,
        downTimer: 0,
        hitFlashTimer: 0,
        recoilAngle: 0,
        root,
        bodyPivot,
        chestMesh,
        headMesh,
        chestMat,
        headMat,
        leftLeg,
        rightLeg,
        hpBarGroup,
        hpFillMesh,
        hpFillMat,
      });
    });
  }

  private buildTracerPool() {
    const geo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
    geo.rotateX(Math.PI * 0.5);
    this.disposables.push(geo);

    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.9,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.userData.skipAO = true;
      this.root.add(mesh);
      this.tracers.push({ mesh, mat, life: 0, maxLife: 0.075 });
    }
  }

  private buildShellCasingPool() {
    const casingGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.044, 6);
    casingGeo.rotateZ(Math.PI * 0.5);
    this.disposables.push(casingGeo);

    for (let i = 0; i < 32; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        metalness: 0.85,
        roughness: 0.25,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(casingGeo, mat);
      mesh.visible = false;
      mesh.userData.skipAO = true;
      this.root.add(mesh);
      this.shellCasings.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0,
        bounced: false,
      });
    }
  }

  private buildImpactDecalPool() {
    const decalGeo = new THREE.CircleGeometry(0.11, 10);
    decalGeo.rotateX(-Math.PI * 0.5);
    this.disposables.push(decalGeo);

    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x090d16,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(decalGeo, mat);
      mesh.visible = false;
      mesh.userData.skipAO = true;
      this.root.add(mesh);
      this.impactDecals.push({
        mesh,
        mat,
        life: 0,
        maxLife: 4.5,
      });
    }
  }

  public spawnShellCasing(
    origin: THREE.Vector3,
    rightDir: THREE.Vector3,
    upDir: THREE.Vector3,
    weaponId: WeaponId
  ) {
    let slot = this.shellCasings[0];
    for (let i = 0; i < this.shellCasings.length; i++) {
      if (this.shellCasings[i].life <= 0) {
        slot = this.shellCasings[i];
        break;
      }
    }
    slot.mesh.position.copy(origin);
    slot.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);

    if (weaponId === 'shotgun') {
      slot.mat.color.setHex(0xdc2626);
      slot.mat.metalness = 0.25;
      slot.mesh.scale.set(1.45, 1.45, 1.45);
    } else if (weaponId === 'sniper_rifle') {
      slot.mat.color.setHex(0xf59e0b);
      slot.mat.metalness = 0.88;
      slot.mesh.scale.set(1.3, 1.3, 1.65);
    } else if (weaponId === 'assault_rifle') {
      slot.mat.color.setHex(0xfbbf24);
      slot.mat.metalness = 0.86;
      slot.mesh.scale.set(0.95, 0.95, 1.15);
    } else {
      slot.mat.color.setHex(0xfde047);
      slot.mat.metalness = 0.86;
      slot.mesh.scale.set(0.8, 0.8, 0.72);
    }

    const sideSpeed = (weaponId === 'shotgun' || weaponId === 'sniper_rifle' ? 2.4 : 2.9) + Math.random() * 1.1;
    const upSpeed = 1.65 + Math.random() * 1.05;
    slot.vx = rightDir.x * sideSpeed + upDir.x * upSpeed + (Math.random() - 0.5) * 0.6;
    slot.vy = rightDir.y * sideSpeed + upDir.y * upSpeed;
    slot.vz = rightDir.z * sideSpeed + upDir.z * upSpeed + (Math.random() - 0.5) * 0.6;
    slot.rx = (Math.random() - 0.5) * 26;
    slot.ry = (Math.random() - 0.5) * 26;
    slot.rz = (Math.random() - 0.5) * 26;
    slot.bounced = false;
    slot.life = 1.55;
    slot.mesh.visible = true;
  }

  private spawnImpactDecal(point: THREE.Vector3, normal: THREE.Vector3, radiusScale = 1.0) {
    let slot = this.impactDecals[0];
    for (let i = 0; i < this.impactDecals.length; i++) {
      if (this.impactDecals[i].life <= 0) {
        slot = this.impactDecals[i];
        break;
      }
    }
    slot.mesh.position.copy(point).addScaledVector(normal, 0.035);
    slot.mesh.quaternion.setFromUnitVectors(this._upVec, normal);
    slot.mesh.scale.setScalar(radiusScale * (0.85 + Math.random() * 0.35));
    slot.mat.opacity = 0.84;
    slot.life = 4.5;
    slot.maxLife = 4.5;
    slot.mesh.visible = true;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number) {
    let slot = this.tracers[0];
    for (let i = 0; i < this.tracers.length; i++) {
      if (this.tracers[i].life <= 0) {
        slot = this.tracers[i];
        break;
      }
    }
    this._segVec.subVectors(end, start);
    const len = this._segVec.length();
    if (len < 0.1) return;

    this._midVec.addVectors(start, end).multiplyScalar(0.5);
    slot.mesh.position.copy(this._midVec);
    slot.mesh.lookAt(end);
    slot.mesh.scale.set(1, 1, Math.min(len, 80));
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.92;
    slot.life = 0.07;
    slot.maxLife = 0.07;
    slot.mesh.visible = true;
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    camera: THREE.PerspectiveCamera
  ): { nearbyPickup: WorldPickupRuntime | null } {
    const now = performance.now() * 0.001;

    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) {
        this.muzzleLight.intensity = 0;
      }
    }
    if (this.renderCulled) {
      return { nearbyPickup: null };
    }

    // Update tracer pool
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life > 0) {
        t.life -= dt;
        if (t.life <= 0) {
          t.mesh.visible = false;
        } else {
          t.mat.opacity = 0.92 * (t.life / t.maxLife);
        }
      }
    }

    // Update ejected shell casing physics pool
    for (let i = 0; i < this.shellCasings.length; i++) {
      const c = this.shellCasings[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 14.5 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.rotation.z += c.rz * dt;

      const gy = getGroundHeight(c.mesh.position.x, c.mesh.position.z) + 0.025;
      if (c.mesh.position.y <= gy && c.vy < 0) {
        c.mesh.position.y = gy;
        if (!c.bounced) {
          c.bounced = true;
          c.vy = Math.abs(c.vy) * 0.36;
          c.vx *= 0.45;
          c.vz *= 0.45;
          c.rx *= 0.35;
          c.ry *= 0.35;
          c.rz *= 0.35;
        } else {
          c.vy = 0;
          c.vx *= 0.72;
          c.vz *= 0.72;
          c.rx = 0;
          c.ry = 0;
          c.rz = 0;
        }
      }
    }

    // Fade surface bullet impact marks
    for (let i = 0; i < this.impactDecals.length; i++) {
      const d = this.impactDecals[i];
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.visible = false;
      } else {
        d.mat.opacity = 0.84 * Math.min(1, d.life / 1.4);
      }
    }

    // Animate pickups & check proximity
    let nearestPickup: WorldPickupRuntime | null = null;
    let nearestDist = 2.45;
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (p.cooldownSec > 0) {
        p.cooldownSec = Math.max(0, p.cooldownSec - dt);
        p.floatNode.visible = p.cooldownSec <= 0;
        p.ringMat.opacity = p.cooldownSec <= 0 ? 0.88 : 0.2;
      } else {
        p.floatNode.visible = true;
        p.floatNode.rotation.y += dt * 1.85;
        p.floatNode.position.y = 1.02 + Math.sin(now * 2.6 + i) * 0.11;
        const d = Math.hypot(p.x - playerX, p.z - playerZ);
        if (d < nearestDist && Math.abs(p.y - playerY) < 2.6) {
          nearestDist = d;
          nearestPickup = p;
        }
      }
    }

    // Animate Target Practice NPCs + billboard HP bars
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.downTimer > 0) {
        t.downTimer -= dt;
        t.bodyPivot.rotation.x = THREE.MathUtils.damp(t.bodyPivot.rotation.x, -Math.PI * 0.48, 10, dt);
        t.hpBarGroup.visible = false;
        if (t.downTimer <= 0) {
          t.health = t.maxHealth;
          t.bodyPivot.rotation.x = 0;
          t.hpBarGroup.visible = true;
          this.syncTargetHpBar(t);
        }
        continue;
      }

      if (t.patrolAmp > 0) {
        t.patrolPhase += dt * t.patrolSpeed;
        const offsetX = Math.sin(t.patrolPhase) * t.patrolAmp;
        t.x = t.homeX + offsetX;
        t.y = getGroundHeight(t.x, t.z);
        const legSwing = Math.cos(t.patrolPhase * 3.2) * 0.48;
        t.leftLeg.rotation.x = legSwing;
        t.rightLeg.rotation.x = -legSwing;
      } else {
        t.leftLeg.rotation.x = 0;
        t.rightLeg.rotation.x = 0;
      }

      t.root.position.set(t.x, t.y, t.z);

      if (t.hitFlashTimer > 0) {
        t.hitFlashTimer -= dt;
        t.chestMat.emissive.setHex(t.hitFlashTimer > 0 ? 0xf97316 : 0x000000);
        t.chestMat.emissiveIntensity = t.hitFlashTimer > 0 ? 1.4 : 0;
        t.headMat.emissive.setHex(t.hitFlashTimer > 0 ? 0xfde047 : 0x000000);
        t.headMat.emissiveIntensity = t.hitFlashTimer > 0 ? 1.4 : 0;
      }

      if (Math.abs(t.recoilAngle) > 0.002) {
        t.recoilAngle = THREE.MathUtils.damp(t.recoilAngle, 0, 12, dt);
        t.bodyPivot.rotation.x = t.recoilAngle;
      } else {
        t.bodyPivot.rotation.x = 0;
      }

      t.hpBarGroup.lookAt(camera.position);
    }

    return { nearbyPickup: nearestPickup };
  }

  public consumePickup(pickupId: string): WorldPickupRuntime | null {
    const found = this.pickups.find((p) => p.id === pickupId);
    if (!found || found.cooldownSec > 0) return null;
    found.cooldownSec = 14;
    found.floatNode.visible = false;
    found.ringMat.opacity = 0.2;
    return found;
  }

  private syncTargetHpBar(t: TargetNpcRuntime) {
    const ratio = Math.max(0.001, Math.min(1, t.health / t.maxHealth));
    t.hpFillMesh.scale.x = ratio;
    t.hpFillMesh.position.x = -0.39 * (1 - ratio);
    t.hpFillMat.color.setHex(ratio > 0.5 ? 0x10b981 : ratio > 0.25 ? 0xf59e0b : 0xef4444);
  }

  public fireWeaponRay(
    camera: THREE.PerspectiveCamera,
    muzzleWorld: THREE.Vector3,
    rangeM: number,
    spreadRad: number,
    pellets: number,
    damage: number,
    headshotMult: number,
    tracerColor: number,
    colliders: StaticCollider[],
    particles: ParticleSystem
  ): BulletShotResult {
    camera.getWorldDirection(this._rayDir).normalize();
    this._rayOrigin.copy(camera.position);

    this.muzzleLight.color.setHex(tracerColor);
    this.muzzleLight.position.copy(muzzleWorld);
    this.muzzleLight.intensity = 6.5;
    this.muzzleLightTimer = 0.045;

    let bestResult: BulletShotResult = {
      hitTarget: null,
      hitHeadshot: false,
      eliminated: false,
      rewardCredits: 0,
      rewardXp: 0,
      endPoint: this._rayOrigin.clone().addScaledVector(this._rayDir, rangeM),
    };

    const dir = new THREE.Vector3();
    for (let p = 0; p < pellets; p++) {
      dir.copy(this._rayDir);
      if (spreadRad > 0) {
        dir.x += (Math.random() - 0.5) * 2 * spreadRad;
        dir.y += (Math.random() - 0.5) * 2 * spreadRad;
        dir.z += (Math.random() - 0.5) * 2 * spreadRad;
        dir.normalize();
      }

      let maxHitDist = rangeM;
      this._hitNormal.set(0, 1, 0);

      // Ground plane intersection fallback
      if (dir.y < -0.001) {
        const roughGroundY = getGroundHeight(this._rayOrigin.x, this._rayOrigin.z);
        const tGround = (roughGroundY - this._rayOrigin.y) / dir.y;
        if (tGround > 0.5 && tGround < maxHitDist) {
          maxHitDist = tGround;
          this._hitNormal.set(0, 1, 0);
        }
      }

      // World static collider cylinder test (buildings, lampposts, walls)
      for (let c = 0; c < colliders.length; c++) {
        const col = colliders[c];
        const dx = col.x - this._rayOrigin.x;
        const dz = col.z - this._rayOrigin.z;
        const horizLenSq = dir.x * dir.x + dir.z * dir.z;
        if (horizLenSq < 1e-6) continue;
        const proj = (dx * dir.x + dz * dir.z) / horizLenSq;
        if (proj <= 0 || proj >= maxHitDist) continue;
        const cx = this._rayOrigin.x + dir.x * proj;
        const cz = this._rayOrigin.z + dir.z * proj;
        const offSq = (cx - col.x) * (cx - col.x) + (cz - col.z) * (cz - col.z);
        if (offSq <= col.radius * col.radius) {
          const hitY = this._rayOrigin.y + dir.y * proj;
          const baseGround = getGroundHeight(col.x, col.z);
          if (hitY >= baseGround - 0.2 && hitY <= baseGround + col.radius * 4.5 + 8) {
            maxHitDist = proj;
            const nx = cx - col.x;
            const nz = cz - col.z;
            const nLen = Math.hypot(nx, nz);
            if (nLen > 1e-4) {
              this._hitNormal.set(nx / nLen, 0, nz / nLen);
            }
          }
        }
      }

      // Target Practice NPC head & torso capsule test
      let hitNpc: TargetNpcRuntime | null = null;
      let isHeadshot = false;
      let npcHitDist = maxHitDist;

      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.downTimer > 0) continue;

        // 1. Head sphere (y + 1.50, r = 0.27)
        const hx = t.x - this._rayOrigin.x;
        const hy = t.y + 1.50 - this._rayOrigin.y;
        const hz = t.z - this._rayOrigin.z;
        const projH = hx * dir.x + hy * dir.y + hz * dir.z;
        if (projH > 0.4 && projH < npcHitDist) {
          const px = this._rayOrigin.x + dir.x * projH - t.x;
          const py = this._rayOrigin.y + dir.y * projH - (t.y + 1.50);
          const pz = this._rayOrigin.z + dir.z * projH - t.z;
          if (px * px + py * py + pz * pz <= 0.27 * 0.27) {
            npcHitDist = projH;
            hitNpc = t;
            isHeadshot = true;
            continue;
          }
        }

        // 2. Torso & legs vertical column (y: 0.1..1.38, r = 0.46)
        const tx = t.x - this._rayOrigin.x;
        const tz = t.z - this._rayOrigin.z;
        const hLenSq = dir.x * dir.x + dir.z * dir.z;
        const projT = hLenSq > 1e-6 ? (tx * dir.x + tz * dir.z) / hLenSq : 0;
        if (projT > 0.4 && projT < npcHitDist) {
          const cx = this._rayOrigin.x + dir.x * projT - t.x;
          const cz = this._rayOrigin.z + dir.z * projT - t.z;
          const cy = this._rayOrigin.y + dir.y * projT;
          if (
            cx * cx + cz * cz <= 0.46 * 0.46 &&
            cy >= t.y + 0.05 &&
            cy <= t.y + 1.38
          ) {
            npcHitDist = projT;
            hitNpc = t;
            isHeadshot = false;
          }
        }
      }

      this._hitPoint.copy(this._rayOrigin).addScaledVector(dir, npcHitDist);
      this.spawnTracer(muzzleWorld, this._hitPoint, tracerColor);

      if (hitNpc) {
        const appliedDamage = Math.round(damage * (isHeadshot ? headshotMult : 1));
        hitNpc.health = Math.max(0, hitNpc.health - appliedDamage);
        hitNpc.hitFlashTimer = 0.14;
        hitNpc.recoilAngle = isHeadshot ? -0.38 : -0.22;
        this.syncTargetHpBar(hitNpc);

        // Hit sparks & metallic dust
        const sparkCount = isHeadshot ? 8 : 5;
        for (let s = 0; s < sparkCount; s++) {
          particles.spawnSpark(
            this._hitPoint.x,
            this._hitPoint.y,
            this._hitPoint.z,
            (Math.random() - 0.5) * 7.5 - dir.x * 2,
            1.6 + Math.random() * 4.2,
            (Math.random() - 0.5) * 7.5 - dir.z * 2,
            1.0,
            isHeadshot ? 0.85 : 0.55,
            isHeadshot ? 0.2 : 0.15,
            0.24
          );
        }

        let killedNow = false;
        if (hitNpc.health <= 0 && hitNpc.downTimer <= 0) {
          hitNpc.downTimer = 8.5;
          killedNow = true;
        }

        bestResult = {
          hitTarget: {
            id: hitNpc.id,
            name: hitNpc.name,
            role: hitNpc.role,
            health: hitNpc.health,
            maxHealth: hitNpc.maxHealth,
            lastDamage: appliedDamage,
            wasHeadshot: isHeadshot,
          },
          hitHeadshot: bestResult.hitHeadshot || isHeadshot,
          eliminated: bestResult.eliminated || killedNow,
          rewardCredits: bestResult.rewardCredits + (killedNow ? hitNpc.rewardCredits : 0),
          rewardXp: bestResult.rewardXp + (killedNow ? 30 : 0),
          endPoint: this._hitPoint.clone(),
        };
      } else if (npcHitDist < rangeM - 0.5) {
        // World obstacle / ground impact scorch mark, dust puff & ricochet sparks
        this.spawnImpactDecal(this._hitPoint, this._hitNormal, pellets > 1 ? 0.78 : 1.05);
        if (p % 2 === 0) {
          particles.spawn(
            this._hitPoint.x + this._hitNormal.x * 0.12,
            this._hitPoint.y + this._hitNormal.y * 0.12 + 0.08,
            this._hitPoint.z + this._hitNormal.z * 0.12,
            this._hitNormal.x * 1.4 + (Math.random() - 0.5) * 0.9,
            0.8 + Math.random() * 0.9,
            this._hitNormal.z * 1.4 + (Math.random() - 0.5) * 0.9,
            0.78,
            0.78,
            0.76,
            0.42,
            0.48
          );
        }
        const sparkCount = pellets > 1 ? 2 : 4;
        for (let s = 0; s < sparkCount; s++) {
          particles.spawnSpark(
            this._hitPoint.x + this._hitNormal.x * 0.04,
            this._hitPoint.y + this._hitNormal.y * 0.04 + 0.04,
            this._hitPoint.z + this._hitNormal.z * 0.04,
            this._hitNormal.x * 3.5 + (Math.random() - 0.5) * 4.5,
            1.2 + Math.random() * 3.2,
            this._hitNormal.z * 3.5 + (Math.random() - 0.5) * 4.5,
            0.98,
            0.78,
            0.42,
            0.2
          );
        }
        if (p === 0) bestResult.endPoint.copy(this._hitPoint);
      }
    }

    return bestResult;
  }

  public getAimedTarget(camera: THREE.PerspectiveCamera, rangeM: number): CombatTargetTelemetry | null {
    camera.getWorldDirection(this._rayDir).normalize();
    this._rayOrigin.copy(camera.position);

    let closest = rangeM;
    let aimed: TargetNpcRuntime | null = null;
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.downTimer > 0) continue;
      const dx = t.x - this._rayOrigin.x;
      const dy = t.y + 1.05 - this._rayOrigin.y;
      const dz = t.z - this._rayOrigin.z;
      const proj = dx * this._rayDir.x + dy * this._rayDir.y + dz * this._rayDir.z;
      if (proj < 0.5 || proj > closest) continue;
      const px = this._rayOrigin.x + this._rayDir.x * proj - t.x;
      const py = this._rayOrigin.y + this._rayDir.y * proj - (t.y + 1.05);
      const pz = this._rayOrigin.z + this._rayDir.z * proj - t.z;
      if (px * px + pz * pz <= 0.55 * 0.55 && Math.abs(py) <= 0.72) {
        closest = proj;
        aimed = t;
      }
    }
    if (!aimed) return null;
    return {
      id: aimed.id,
      name: aimed.name,
      role: aimed.role,
      health: aimed.health,
      maxHealth: aimed.maxHealth,
      lastDamage: 0,
      wasHeadshot: false,
    };
  }

  public dispose() {
    this.muzzleLight.parent?.remove(this.muzzleLight);
    this.root.parent?.remove(this.root);
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
