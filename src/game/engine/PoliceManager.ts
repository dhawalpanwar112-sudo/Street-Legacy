import * as THREE from 'three';
import { getGroundHeight, ROAD_PATHS, WORLD_HALF_SIZE } from '../data/worldMap';
import { getNearbyColliders, StaticCollider } from '../physics/VehiclePhysics';

export type CrimeType =
  | 'shots_fired'
  | 'vehicle_theft'
  | 'pedestrian_hit'
  | 'reckless_driving'
  | 'rammed_police'
  | 'assault_officer';

export type PoliceUnitType = 'patrol' | 'interceptor' | 'enforcer';

export interface PoliceUnit {
  id: string;
  unitType: PoliceUnitType;
  isAmbientPatrol: boolean;
  splineIdx: number;
  splineT: number;
  splineDir: 1 | -1;
  laneOffset: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  speedMs: number;
  sirenClock: number;
  spottedPlayer: boolean;
  mesh: THREE.Group;
  cabinMesh: THREE.Mesh;
  chassisMesh: THREE.Mesh;
  redLightMat: THREE.MeshStandardMaterial;
  blueLightMat: THREE.MeshStandardMaterial;
  wheels: THREE.Mesh[];
}

export interface PoliceOfficer {
  id: string;
  patrolX: number;
  patrolZ: number;
  patrolYaw: number;
  patrolPhase: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedMs: number;
  health: number;
  maxHealth: number;
  downTimer: number;
  fireCooldown: number;
  hitFlashTimer: number;
  walkPhase: number;
  chasing: boolean;
  spottedPlayer: boolean;
  isRoadblockGuard: boolean;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  torsoMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

interface RoadblockBarricade {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sirenClock: number;
  breached: boolean;
  root: THREE.Group;
  cruiserOffsets: Array<{ lx: number; lz: number; radius: number }>;
  barrierOffsets: Array<{ lx: number; lz: number; radius: number }>;
  redLightMats: THREE.MeshStandardMaterial[];
  blueLightMats: THREE.MeshStandardMaterial[];
}

interface OfficerTracer {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface PoliceUpdateOptions {
  isHiddenInBuilding?: boolean;
  playerHeading?: number;
  isPlayerOnFoot?: boolean;
  mobileOptimized?: boolean;
  onOfficerFired?: (damage: number, officerX: number, officerZ: number) => void;
}

export interface PoliceUpdateResult {
  wantedLevel: number;
  evading: boolean;
  evadeProgress: number;
  bustedProgress: number;
  wasBustedNow: boolean;
  wasEvadedNow: boolean;
  nearestDistanceM: number;
  alertText: string | null;
  evadeReason: 'out_of_sight' | 'hidden_interior' | 'heat_cleared' | null;
  unitCount: number;
  positions: Array<{
    x: number;
    z: number;
    yaw: number;
    sirenPhase: number;
    spotted: boolean;
    unitType: PoliceUnitType;
  }>;
  roadblockPositions: Array<{ x: number; z: number; yaw: number }>;
  officerPositions: Array<{ x: number; z: number; yaw: number; chasing: boolean }>;
}

interface PatrolSpline {
  curve: THREE.CatmullRomCurve3;
  length: number;
  closed: boolean;
  laneOffset: number;
}

export class PoliceManager {
  private root = new THREE.Group();
  private units: PoliceUnit[] = [];
  private officers: PoliceOfficer[] = [];
  private roadblock: RoadblockBarricade;
  private tracers: OfficerTracer[] = [];
  private patrolSplines: PatrolSpline[] = [];
  private disposables: Array<{ dispose: () => void }> = [];

  public wantedLevel = 0; // 0..5
  public heat = 0; // 0..500
  private evadeTimer = 0;
  private bustedTimer = 0;
  private cooldownAfterClear = 0;
  private lastKnownX = 0;
  private lastKnownZ = 0;
  private alertText: string | null = null;
  private alertTimer = 0;
  private roadblockCooldown = 0;

  private _pt = new THREE.Vector3();
  private _tan = new THREE.Vector3();
  private _segVec = new THREE.Vector3();
  private _midVec = new THREE.Vector3();
  private _rayVec = new THREE.Vector3();
  private _hitVec = new THREE.Vector3();

  private sharedGeos: {
    chassisGeo: THREE.BoxGeometry;
    enforcerChassisGeo: THREE.BoxGeometry;
    doorGeo: THREE.BoxGeometry;
    cabinGeo: THREE.BoxGeometry;
    enforcerCabinGeo: THREE.BoxGeometry;
    barGeo: THREE.BoxGeometry;
    lensGeo: THREE.BoxGeometry;
    wheelGeo: THREE.CylinderGeometry;
    headGeo: THREE.BoxGeometry;
    tailGeo: THREE.BoxGeometry;
    bumperGeo: THREE.BoxGeometry;
    shadowGeo: THREE.PlaneGeometry;
    blackMat: THREE.MeshPhysicalMaterial;
    enforcerMat: THREE.MeshPhysicalMaterial;
    whiteMat: THREE.MeshPhysicalMaterial;
    glassMat: THREE.MeshStandardMaterial;
    tireMat: THREE.MeshStandardMaterial;
    headMat: THREE.MeshStandardMaterial;
    tailMat: THREE.MeshStandardMaterial;
    shadowMat: THREE.MeshBasicMaterial;
    tracerMat: THREE.MeshBasicMaterial;
  };

  constructor(scene: THREE.Scene) {
    scene.add(this.root);

    const chassisGeo = new THREE.BoxGeometry(1.96, 0.66, 4.68);
    const enforcerChassisGeo = new THREE.BoxGeometry(2.14, 0.88, 4.95);
    const doorGeo = new THREE.BoxGeometry(2.0, 0.56, 1.88);
    const cabinGeo = new THREE.BoxGeometry(1.64, 0.52, 2.15);
    const enforcerCabinGeo = new THREE.BoxGeometry(1.94, 0.64, 2.75);
    const barGeo = new THREE.BoxGeometry(1.24, 0.12, 0.24);
    const lensGeo = new THREE.BoxGeometry(0.56, 0.14, 0.26);
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const headGeo = new THREE.BoxGeometry(0.4, 0.14, 0.08);
    const tailGeo = new THREE.BoxGeometry(0.44, 0.14, 0.08);
    const bumperGeo = new THREE.BoxGeometry(1.76, 0.28, 0.18);
    const shadowGeo = new THREE.PlaneGeometry(2.7, 5.45);
    shadowGeo.rotateX(-Math.PI / 2);

    const blackMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.22,
      metalness: 0.52,
      clearcoat: 0.8,
    });
    const enforcerMat = new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.36,
      metalness: 0.6,
      clearcoat: 0.45,
    });
    const whiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.25,
      clearcoat: 0.85,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.1,
      metalness: 0.9,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.2,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x02040a,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
    });

    this.sharedGeos = {
      chassisGeo,
      enforcerChassisGeo,
      doorGeo,
      cabinGeo,
      enforcerCabinGeo,
      barGeo,
      lensGeo,
      wheelGeo,
      headGeo,
      tailGeo,
      bumperGeo,
      shadowGeo,
      blackMat,
      enforcerMat,
      whiteMat,
      glassMat,
      tireMat,
      headMat,
      tailMat,
      shadowMat,
      tracerMat,
    };

    this.disposables.push(
      chassisGeo,
      enforcerChassisGeo,
      doorGeo,
      cabinGeo,
      enforcerCabinGeo,
      barGeo,
      lensGeo,
      wheelGeo,
      headGeo,
      tailGeo,
      bumperGeo,
      shadowGeo,
      blackMat,
      enforcerMat,
      whiteMat,
      glassMat,
      tireMat,
      headMat,
      tailMat,
      shadowMat,
      tracerMat
    );

    this.buildPatrolSplines();
    this.initUnitPool();
    this.initOfficerPool();
    this.roadblock = this.initRoadblockPool();
    this.initTracerPool();
  }

  private buildPatrolSplines() {
    const configs = [
      { id: 'city_ring', offset: 4.3 },
      { id: 'metro_ns', offset: 4.3 },
      { id: 'metro_ew', offset: 4.3 },
    ];
    for (const cfg of configs) {
      const road = ROAD_PATHS.find((r) => r.id === cfg.id);
      if (!road) continue;
      const curve = new THREE.CatmullRomCurve3(
        road.points.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        road.closed,
        'catmullrom',
        0.35
      );
      this.patrolSplines.push({
        curve,
        length: curve.getLength(),
        closed: road.closed,
        laneOffset: cfg.offset,
      });
    }
  }

  private createCruiserUnit(idx: number, isAmbientPatrol: boolean, unitType: PoliceUnitType): PoliceUnit {
    const g = this.sharedGeos;
    const redLightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.4,
    });
    const blueLightMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.4,
    });
    this.disposables.push(redLightMat, blueLightMat);

    const mesh = new THREE.Group();
    const shadow = new THREE.Mesh(g.shadowGeo, g.shadowMat);
    shadow.position.y = 0.04;
    shadow.userData.skipAO = true;
    mesh.add(shadow);

    const chassisMesh = new THREE.Mesh(
      unitType === 'enforcer' ? g.enforcerChassisGeo : g.chassisGeo,
      unitType === 'enforcer' ? g.enforcerMat : g.blackMat
    );
    chassisMesh.position.y = unitType === 'enforcer' ? 0.72 : 0.62;
    mesh.add(chassisMesh);

    if (unitType !== 'enforcer') {
      const whiteDoors = new THREE.Mesh(g.doorGeo, g.whiteMat);
      whiteDoors.position.set(0, 0.63, -0.05);
      mesh.add(whiteDoors);
    }

    const pushBumper = new THREE.Mesh(g.bumperGeo, g.blackMat);
    pushBumper.position.set(0, 0.48, 2.38);
    mesh.add(pushBumper);

    const cabinMesh = new THREE.Mesh(
      unitType === 'enforcer' ? g.enforcerCabinGeo : g.cabinGeo,
      g.glassMat
    );
    cabinMesh.position.set(0, unitType === 'enforcer' ? 1.38 : 1.18, unitType === 'enforcer' ? -0.15 : -0.18);
    mesh.add(cabinMesh);

    const whiteRoof = new THREE.Mesh(g.barGeo, unitType === 'enforcer' ? g.enforcerMat : g.whiteMat);
    whiteRoof.scale.set(unitType === 'enforcer' ? 1.35 : 1.2, 0.55, unitType === 'enforcer' ? 7.8 : 6.2);
    whiteRoof.position.set(0, unitType === 'enforcer' ? 1.72 : 1.44, -0.18);
    mesh.add(whiteRoof);

    const barY = unitType === 'enforcer' ? 1.8 : 1.52;
    const bar = new THREE.Mesh(g.barGeo, g.blackMat);
    bar.position.set(0, barY, -0.12);
    mesh.add(bar);

    const redLens = new THREE.Mesh(g.lensGeo, redLightMat);
    redLens.position.set(0.3, barY + 0.01, -0.12);
    redLens.userData.skipAO = true;
    const blueLens = new THREE.Mesh(g.lensGeo, blueLightMat);
    blueLens.position.set(-0.3, barY + 0.01, -0.12);
    blueLens.userData.skipAO = true;
    mesh.add(redLens, blueLens);

    [-0.65, 0.65].forEach((lx) => {
      const hl = new THREE.Mesh(g.headGeo, g.headMat);
      hl.position.set(lx, 0.66, 2.35);
      const tl = new THREE.Mesh(g.tailGeo, g.tailMat);
      tl.position.set(lx, 0.7, -2.35);
      mesh.add(hl, tl);
    });

    const wheels: THREE.Mesh[] = [];
    [
      [0.95, 0.35, 1.44],
      [-0.95, 0.35, 1.44],
      [0.95, 0.35, -1.44],
      [-0.95, 0.35, -1.44],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(g.wheelGeo, g.tireMat);
      w.position.set(wx, wy, wz);
      mesh.add(w);
      wheels.push(w);
    });

    const splineIdx = this.patrolSplines.length > 0 ? idx % this.patrolSplines.length : 0;
    const unit: PoliceUnit = {
      id: `police_${idx}`,
      unitType,
      isAmbientPatrol,
      splineIdx,
      splineT: idx === 0 ? 0.18 : 0.62,
      splineDir: idx % 2 === 0 ? 1 : -1,
      laneOffset: this.patrolSplines[splineIdx]?.laneOffset ?? 4.3,
      x: 18 + idx * 30,
      y: 0,
      z: -106 + idx * 40,
      vx: 0,
      vz: 0,
      yaw: 0,
      speedMs: 12,
      sirenClock: idx * 0.65,
      spottedPlayer: false,
      mesh,
      cabinMesh,
      chassisMesh,
      redLightMat,
      blueLightMat,
      wheels,
    };

    if (isAmbientPatrol && this.patrolSplines.length > 0) {
      this.syncUnitToPatrolSpline(unit);
    }
    mesh.visible = isAmbientPatrol;
    this.root.add(mesh);
    return unit;
  }

  private initUnitPool() {
    // 2 ambient city patrol cars (always active on patrols, convert immediately to pursuit at 1+ stars)
    // + 2 pursuit/enforcer backup cruisers pooled (total max 4 active pursuit cars for Android FPS)
    this.units.push(this.createCruiserUnit(0, true, 'patrol'));
    this.units.push(this.createCruiserUnit(1, true, 'patrol'));
    this.units.push(this.createCruiserUnit(2, false, 'interceptor'));
    this.units.push(this.createCruiserUnit(3, false, 'enforcer'));
  }

  private initOfficerPool() {
    const torsoGeo = new THREE.BoxGeometry(0.42, 0.5, 0.24);
    const beltGeo = new THREE.BoxGeometry(0.44, 0.1, 0.26);
    const badgeGeo = new THREE.BoxGeometry(0.08, 0.1, 0.03);
    const headGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const capGeo = new THREE.BoxGeometry(0.24, 0.08, 0.24);
    const brimGeo = new THREE.BoxGeometry(0.22, 0.03, 0.13);
    const armGeo = new THREE.BoxGeometry(0.13, 0.46, 0.13);
    armGeo.translate(0, -0.2, 0);
    const legGeo = new THREE.BoxGeometry(0.15, 0.62, 0.15);
    legGeo.translate(0, -0.3, 0);
    const gunGeo = new THREE.BoxGeometry(0.06, 0.1, 0.24);
    const shadowGeo = new THREE.CircleGeometry(0.38, 10);
    shadowGeo.rotateX(-Math.PI / 2);

    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.3 });
    const badgeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });

    this.disposables.push(
      torsoGeo,
      beltGeo,
      badgeGeo,
      headGeo,
      capGeo,
      brimGeo,
      armGeo,
      legGeo,
      gunGeo,
      shadowGeo,
      pantsMat,
      beltMat,
      badgeMat,
      capMat,
      gunMat
    );

    const patrolPosts = [
      { x: 16, z: -108, yaw: -0.5 }, // Precinct corner post
      { x: -16, z: -18, yaw: 0.4 }, // Solis Plaza foot patrol
      { x: 15, z: 22, yaw: -2.2 }, // Central Ave patrol
      { x: 0, z: -60, yaw: 0 }, // Backup / Roadblock Officer 1
      { x: 0, z: -60, yaw: 0 }, // Backup / Roadblock Officer 2
    ];

    patrolPosts.forEach((post, idx) => {
      const torsoMat = new THREE.MeshStandardMaterial({
        color: idx >= 3 ? 0x172554 : 0x1d4ed8,
        roughness: 0.65,
      });
      const headMat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0xe0ac69 : 0xf1c27d,
        roughness: 0.7,
      });
      this.disposables.push(torsoMat, headMat);

      const group = new THREE.Group();
      const shadow = new THREE.Mesh(shadowGeo, this.sharedGeos.shadowMat);
      shadow.position.y = 0.03;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const bodyGroup = new THREE.Group();
      group.add(bodyGroup);

      const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
      torsoMesh.position.y = 0.98;
      bodyGroup.add(torsoMesh);

      const belt = new THREE.Mesh(beltGeo, beltMat);
      belt.position.y = 0.76;
      const badge = new THREE.Mesh(badgeGeo, badgeMat);
      badge.position.set(0.11, 1.07, 0.13);
      bodyGroup.add(belt, badge);

      const headMesh = new THREE.Mesh(headGeo, headMat);
      headMesh.position.y = 1.37;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(0, 0.11, 0);
      const brim = new THREE.Mesh(brimGeo, beltMat);
      brim.position.set(0, 0.08, 0.13);
      headMesh.add(cap, brim);
      bodyGroup.add(headMesh);

      const leftArm = new THREE.Mesh(armGeo, torsoMat);
      leftArm.position.set(0.27, 1.16, 0);
      const rightArm = new THREE.Mesh(armGeo, torsoMat);
      rightArm.position.set(-0.27, 1.16, 0);
      const gun = new THREE.Mesh(gunGeo, gunMat);
      gun.position.set(0, -0.4, 0.12);
      rightArm.add(gun);

      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(0.1, 0.72, 0);
      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(-0.1, 0.72, 0);

      bodyGroup.add(leftArm, rightArm, leftLeg, rightLeg);

      const gy = getGroundHeight(post.x, post.z);
      group.position.set(post.x, gy, post.z);
      group.rotation.y = post.yaw;
      group.visible = idx < 3;
      this.root.add(group);

      this.officers.push({
        id: `officer_${idx}`,
        patrolX: post.x,
        patrolZ: post.z,
        patrolYaw: post.yaw,
        patrolPhase: idx * 1.4,
        x: post.x,
        y: gy,
        z: post.z,
        yaw: post.yaw,
        speedMs: 0,
        health: 100,
        maxHealth: 100,
        downTimer: 0,
        fireCooldown: 0.9 + idx * 0.25,
        hitFlashTimer: 0,
        walkPhase: idx * 0.8,
        chasing: false,
        spottedPlayer: false,
        isRoadblockGuard: idx >= 3,
        group,
        bodyGroup,
        torsoMesh,
        headMesh,
        torsoMat,
        headMat,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
      });
    });
  }

  private initRoadblockPool(): RoadblockBarricade {
    const root = new THREE.Group();
    root.visible = false;
    this.root.add(root);

    const g = this.sharedGeos;
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const stripeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xf8fafc,
      emissiveIntensity: 0.25,
    });
    const barrierLegGeo = new THREE.BoxGeometry(0.14, 0.82, 0.55);
    const barrierRailGeo = new THREE.BoxGeometry(2.55, 0.28, 0.12);
    const coneGeo = new THREE.ConeGeometry(0.24, 0.72, 8);
    this.disposables.push(orangeMat, stripeWhiteMat, barrierLegGeo, barrierRailGeo, coneGeo);

    const redLightMats: THREE.MeshStandardMaterial[] = [];
    const blueLightMats: THREE.MeshStandardMaterial[] = [];

    const cruiserOffsets = [
      { lx: -3.2, lz: 0.4, yawOffset: 0.38, radius: 2.3 },
      { lx: 3.2, lz: -0.4, yawOffset: -0.42, radius: 2.3 },
    ];

    cruiserOffsets.forEach((cfg) => {
      const carGroup = new THREE.Group();
      carGroup.position.set(cfg.lx, 0, cfg.lz);
      carGroup.rotation.y = Math.PI * 0.5 + cfg.yawOffset;

      const rMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 3.6,
      });
      const bMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.4,
      });
      this.disposables.push(rMat, bMat);
      redLightMats.push(rMat);
      blueLightMats.push(bMat);

      const shadow = new THREE.Mesh(g.shadowGeo, g.shadowMat);
      shadow.position.y = 0.04;
      shadow.userData.skipAO = true;
      const chassis = new THREE.Mesh(g.chassisGeo, g.blackMat);
      chassis.position.y = 0.62;
      const doors = new THREE.Mesh(g.doorGeo, g.whiteMat);
      doors.position.set(0, 0.63, -0.05);
      const cabin = new THREE.Mesh(g.cabinGeo, g.glassMat);
      cabin.position.set(0, 1.18, -0.18);
      const bar = new THREE.Mesh(g.barGeo, g.blackMat);
      bar.position.set(0, 1.52, -0.12);
      const redLens = new THREE.Mesh(g.lensGeo, rMat);
      redLens.position.set(0.3, 1.53, -0.12);
      redLens.userData.skipAO = true;
      const blueLens = new THREE.Mesh(g.lensGeo, bMat);
      blueLens.position.set(-0.3, 1.53, -0.12);
      blueLens.userData.skipAO = true;

      carGroup.add(shadow, chassis, doors, cabin, bar, redLens, blueLens);
      [
        [0.94, 0.35, 1.42],
        [-0.94, 0.35, 1.42],
        [0.94, 0.35, -1.42],
        [-0.94, 0.35, -1.42],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(g.wheelGeo, g.tireMat);
        w.position.set(wx, wy, wz);
        carGroup.add(w);
      });
      root.add(carGroup);
    });

    const barrierOffsets = [
      { lx: -6.4, lz: 1.5, radius: 1.25 },
      { lx: 0, lz: 1.85, radius: 1.25 },
      { lx: 6.4, lz: 1.5, radius: 1.25 },
    ];
    barrierOffsets.forEach((b) => {
      const bGroup = new THREE.Group();
      bGroup.position.set(b.lx, 0, b.lz);
      const legL = new THREE.Mesh(barrierLegGeo, g.blackMat);
      legL.position.set(-0.95, 0.41, 0);
      const legR = new THREE.Mesh(barrierLegGeo, g.blackMat);
      legR.position.set(0.95, 0.41, 0);
      const topRail = new THREE.Mesh(barrierRailGeo, orangeMat);
      topRail.position.y = 0.72;
      const midRail = new THREE.Mesh(barrierRailGeo, stripeWhiteMat);
      midRail.position.y = 0.42;
      bGroup.add(legL, legR, topRail, midRail);
      root.add(bGroup);
    });

    [-7.8, -1.5, 1.5, 7.8].forEach((cx) => {
      const cone = new THREE.Mesh(coneGeo, orangeMat);
      cone.position.set(cx, 0.36, 2.75);
      root.add(cone);
    });

    return {
      active: false,
      x: 0,
      y: 0,
      z: -300,
      yaw: 0,
      sirenClock: 0,
      breached: false,
      root,
      cruiserOffsets: cruiserOffsets.map(({ lx, lz, radius }) => ({ lx, lz, radius })),
      barrierOffsets,
      redLightMats,
      blueLightMats,
    };
  }

  private initTracerPool() {
    const tracerGeo = new THREE.BoxGeometry(0.045, 0.045, 1);
    this.disposables.push(tracerGeo);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(tracerGeo, this.sharedGeos.tracerMat);
      mesh.visible = false;
      mesh.userData.skipAO = true;
      this.root.add(mesh);
      this.tracers.push({ mesh, life: 0, maxLife: 0.08 });
    }
  }

  private spawnOfficerTracer(sx: number, sy: number, sz: number, ex: number, ey: number, ez: number) {
    let slot = this.tracers[0];
    for (let i = 0; i < this.tracers.length; i++) {
      if (this.tracers[i].life <= 0) {
        slot = this.tracers[i];
        break;
      }
    }
    this._segVec.set(ex - sx, ey - sy, ez - sz);
    const len = this._segVec.length();
    if (len < 0.2) return;
    this._midVec.set((sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5);
    slot.mesh.position.copy(this._midVec);
    slot.mesh.lookAt(ex, ey, ez);
    slot.mesh.scale.set(1, 1, Math.min(len, 65));
    slot.life = 0.08;
    slot.maxLife = 0.08;
    slot.mesh.visible = true;
  }

  private syncUnitToPatrolSpline(u: PoliceUnit) {
    const sp = this.patrolSplines[u.splineIdx];
    if (!sp) return;
    sp.curve.getPointAt(u.splineT, this._pt);
    sp.curve.getTangentAt(u.splineT, this._tan).normalize();

    const tx = this._tan.x * u.splineDir;
    const tz = this._tan.z * u.splineDir;
    u.yaw = Math.atan2(tx, tz);
    const rx = Math.cos(u.yaw);
    const rz = -Math.sin(u.yaw);

    u.x = this._pt.x + rx * sp.laneOffset;
    u.z = this._pt.z + rz * sp.laneOffset;
    u.y = getGroundHeight(u.x, u.z);
    u.mesh.position.set(u.x, u.y, u.z);
    u.mesh.rotation.y = u.yaw;
  }

  public addHeat(points: number, minStars = 1, alertLabel?: string) {
    if (this.cooldownAfterClear > 0) return;
    const prev = this.wantedLevel;
    this.heat = Math.min(500, this.heat + points);
    const computed = Math.max(minStars, Math.min(5, Math.ceil(this.heat / 100)));
    if (computed > this.wantedLevel) {
      this.wantedLevel = computed;
    }
    this.evadeTimer = 0;
    if (alertLabel) {
      this.setAlert(alertLabel, 3.8);
    } else if (this.wantedLevel > prev) {
      this.setAlert(`DISPATCH: WANTED LEVEL ${this.wantedLevel} ★`, 3.6);
    }
  }

  public reportCrime(
    crimeType: CrimeType,
    x: number,
    z: number,
    heatPoints: number,
    minStars: number,
    label: string,
    alwaysWitnessed = false
  ): boolean {
    if (this.cooldownAfterClear > 0) return false;

    // Check if an active patrol cruiser or officer is within witness/hearing distance
    const hearingRadius =
      crimeType === 'shots_fired' ? 92 : crimeType === 'assault_officer' ? 120 : 54;
    const hSq = hearingRadius * hearingRadius;
    let witnessed = alwaysWitnessed || this.wantedLevel > 0;

    if (!witnessed) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.mesh.visible) continue;
        const dx = u.x - x;
        const dz = u.z - z;
        if (dx * dx + dz * dz <= hSq) {
          witnessed = true;
          break;
        }
      }
    }

    if (!witnessed) {
      for (let i = 0; i < this.officers.length; i++) {
        const o = this.officers[i];
        if (!o.group.visible || o.downTimer > 0) continue;
        const dx = o.x - x;
        const dz = o.z - z;
        if (dx * dx + dz * dz <= hSq) {
          witnessed = true;
          break;
        }
      }
    }

    if (!witnessed) return false;

    this.lastKnownX = x;
    this.lastKnownZ = z;
    this.addHeat(heatPoints, minStars, label);
    return true;
  }

  public setAlert(text: string, duration = 3.5) {
    this.alertText = text;
    this.alertTimer = duration;
  }

  public setWantedLevel(stars: number) {
    const clamped = Math.max(0, Math.min(5, Math.round(stars)));
    this.wantedLevel = clamped;
    this.heat = clamped * 100;
    this.evadeTimer = 0;
    this.bustedTimer = 0;
    if (clamped === 0) {
      this.standDownPursuitUnits();
    } else {
      this.setAlert(`DISPATCH: WANTED LEVEL ${clamped} ★`, 3.5);
    }
  }

  public clearAll(applyCooldown = false) {
    this.wantedLevel = 0;
    this.heat = 0;
    this.evadeTimer = 0;
    this.bustedTimer = 0;
    if (applyCooldown) this.cooldownAfterClear = 2.5;
    this.standDownPursuitUnits();
  }

  private standDownPursuitUnits() {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      u.spottedPlayer = false;
      if (u.isAmbientPatrol) {
        u.mesh.visible = true;
        u.redLightMat.emissiveIntensity = 0.35;
        u.blueLightMat.emissiveIntensity = 0.35;
      } else {
        u.mesh.visible = false;
      }
    }
    this.roadblock.active = false;
    this.roadblock.root.visible = false;
    this.roadblock.breached = false;

    for (let i = 0; i < this.officers.length; i++) {
      const o = this.officers[i];
      o.chasing = false;
      o.spottedPlayer = false;
      if (o.isRoadblockGuard) {
        o.group.visible = false;
      } else {
        o.group.visible = o.downTimer <= 0;
      }
    }
  }

  private compileVisBackup: {
    root: boolean;
    roadblock: boolean;
    units: boolean[];
    officers: boolean[];
  } | null = null;

  public setVisible(visible: boolean) {
    this.root.visible = visible;
  }

  public setAllVisibleForCompile(force: boolean) {
    if (force) {
      if (!this.compileVisBackup) {
        this.compileVisBackup = {
          root: this.root.visible,
          roadblock: this.roadblock.root.visible,
          units: this.units.map((u) => u.mesh.visible),
          officers: this.officers.map((o) => o.group.visible),
        };
      }
      this.root.visible = true;
      this.roadblock.root.visible = true;
      for (let i = 0; i < this.units.length; i++) {
        this.units[i].mesh.visible = true;
      }
      for (let i = 0; i < this.officers.length; i++) {
        this.officers[i].group.visible = true;
      }
    } else if (this.compileVisBackup) {
      const b = this.compileVisBackup;
      this.root.visible = b.root;
      this.roadblock.root.visible = b.roadblock;
      for (let i = 0; i < this.units.length; i++) {
        this.units[i].mesh.visible = b.units[i] ?? false;
      }
      for (let i = 0; i < this.officers.length; i++) {
        this.officers[i].group.visible = b.officers[i] ?? false;
      }
      this.compileVisBackup = null;
    }
  }

  public checkOfficerBulletHit(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxRange: number,
    damage: number,
    headshotMult: number
  ): {
    hit: boolean;
    headshot: boolean;
    killed: boolean;
    distance: number;
    pointX: number;
    pointY: number;
    pointZ: number;
  } | null {
    let bestT = maxRange;
    let bestOfficer: PoliceOfficer | null = null;
    let bestHeadshot = false;

    for (let i = 0; i < this.officers.length; i++) {
      const o = this.officers[i];
      if (!o.group.visible || o.downTimer > 0) continue;

      const ox = o.x;
      const oz = o.z;
      const bodyY = o.y + 0.92;
      const headY = o.y + 1.42;

      // Head sphere test
      const hdx = ox - rayOrigin.x;
      const hdy = headY - rayOrigin.y;
      const hdz = oz - rayOrigin.z;
      const hProj = hdx * rayDir.x + hdy * rayDir.y + hdz * rayDir.z;
      if (hProj > 0 && hProj < bestT) {
        const perpSq = hdx * hdx + hdy * hdy + hdz * hdz - hProj * hProj;
        if (perpSq <= 0.24 * 0.24) {
          bestT = hProj;
          bestOfficer = o;
          bestHeadshot = true;
          continue;
        }
      }

      // Torso sphere/cylinder test
      const bdx = ox - rayOrigin.x;
      const bdy = bodyY - rayOrigin.y;
      const bdz = oz - rayOrigin.z;
      const bProj = bdx * rayDir.x + bdy * rayDir.y + bdz * rayDir.z;
      if (bProj > 0 && bProj < bestT) {
        const perpSq = bdx * bdx + bdy * bdy + bdz * bdz - bProj * bProj;
        if (perpSq <= 0.44 * 0.44) {
          bestT = bProj;
          bestOfficer = o;
          bestHeadshot = false;
        }
      }
    }

    if (!bestOfficer) return null;

    const dealt = Math.round(damage * (bestHeadshot ? headshotMult : 1));
    bestOfficer.health = Math.max(0, bestOfficer.health - dealt);
    bestOfficer.hitFlashTimer = 0.16;
    const killed = bestOfficer.health <= 0;
    if (killed) {
      bestOfficer.downTimer = 14.0;
      this.addHeat(145, Math.min(5, Math.max(2, this.wantedLevel + 1)), 'Officer Down · High Priority');
    } else {
      this.addHeat(85, Math.max(2, this.wantedLevel), 'Officer Attacked · Suspect Armed');
    }

    this._hitVec.copy(rayOrigin).addScaledVector(rayDir, bestT);
    return {
      hit: true,
      headshot: bestHeadshot,
      killed,
      distance: bestT,
      pointX: this._hitVec.x,
      pointY: this._hitVec.y,
      pointZ: this._hitVec.z,
    };
  }

  private hasLineOfSight(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    colliders: StaticCollider[]
  ): boolean {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 4) return true;
    if (dist > 95) return false;

    const midX = (ax + bx) * 0.5;
    const midZ = (az + bz) * 0.5;
    const nearby = getNearbyColliders(colliders, midX, midZ, dist * 0.5 + 8);
    const invLenSq = 1 / (dx * dx + dz * dz);

    for (let i = 0; i < nearby.length; i++) {
      const c = nearby[i];
      if (c.radius < 1.8) continue; // Ignore skinny poles/trees; buildings & large structures block sight
      const cx = c.x - ax;
      const cz = c.z - az;
      const t = (cx * dx + cz * dz) * invLenSq;
      if (t <= 0.08 || t >= 0.92) continue;
      const px = ax + dx * t - c.x;
      const pz = az + dz * t - c.z;
      const rCheck = c.radius * 0.78;
      if (px * px + pz * pz < rCheck * rCheck) {
        return false;
      }
    }
    return true;
  }

  private placeRoadblockAhead(
    playerX: number,
    playerZ: number,
    heading: number,
    colliders: StaticCollider[]
  ) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const distAhead = 135;
    const rx = Math.max(
      -WORLD_HALF_SIZE + 120,
      Math.min(WORLD_HALF_SIZE - 120, playerX + fx * distAhead)
    );
    const rz = Math.max(
      -WORLD_HALF_SIZE + 120,
      Math.min(WORLD_HALF_SIZE - 120, playerZ + fz * distAhead)
    );

    // Ensure roadblock center is clear of large static buildings
    const blockers = getNearbyColliders(colliders, rx, rz, 11);
    for (let i = 0; i < blockers.length; i++) {
      if (blockers[i].radius > 2.2) return;
    }

    const gy = getGroundHeight(rx, rz);
    this.roadblock.active = true;
    this.roadblock.breached = false;
    this.roadblock.x = rx;
    this.roadblock.y = gy;
    this.roadblock.z = rz;
    this.roadblock.yaw = heading + Math.PI; // Facing back toward approaching player
    this.roadblock.root.position.set(rx, gy, rz);
    this.roadblock.root.rotation.y = this.roadblock.yaw;
    this.roadblock.root.visible = true;

    // Station the 2 pooled roadblock officers flanking the barricade
    const cosY = Math.cos(this.roadblock.yaw);
    const sinY = Math.sin(this.roadblock.yaw);
    const guardOffsets = [-5.8, 5.8];
    let guardIdx = 0;
    for (let i = 0; i < this.officers.length && guardIdx < 2; i++) {
      const o = this.officers[i];
      if (!o.isRoadblockGuard) continue;
      const lx = guardOffsets[guardIdx++];
      const lz = -1.8;
      o.x = rx + lx * cosY + lz * sinY;
      o.z = rz - lx * sinY + lz * cosY;
      o.y = getGroundHeight(o.x, o.z);
      o.yaw = Math.atan2(playerX - o.x, playerZ - o.z);
      o.health = o.maxHealth;
      o.downTimer = 0;
      o.chasing = true;
      o.group.position.set(o.x, o.y, o.z);
      o.group.rotation.y = o.yaw;
      o.bodyGroup.rotation.x = 0;
      o.group.visible = true;
    }

    this.setAlert('DISPATCH: POLICE ROADBLOCK AHEAD', 3.4);
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerSpeedMs: number,
    isInRaceEvent: boolean,
    colliders: StaticCollider[],
    onPlayerImpact: (nx: number, nz: number, impactSpeed: number) => void,
    options?: PoliceUpdateOptions
  ): PoliceUpdateResult {
    const safeDt = Math.min(dt, 0.05);
    if (this.cooldownAfterClear > 0) this.cooldownAfterClear = Math.max(0, this.cooldownAfterClear - safeDt);
    if (this.alertTimer > 0) {
      this.alertTimer -= safeDt;
      if (this.alertTimer <= 0) this.alertText = null;
    }
    if (this.roadblockCooldown > 0) {
      this.roadblockCooldown = Math.max(0, this.roadblockCooldown - safeDt);
    }

    // Update officer bullet tracers
    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (tr.life > 0) {
        tr.life -= safeDt;
        if (tr.life <= 0) tr.mesh.visible = false;
      }
    }

    if (isInRaceEvent) {
      this.standDownPursuitUnits();
      return {
        wantedLevel: 0,
        evading: false,
        evadeProgress: 0,
        bustedProgress: 0,
        wasBustedNow: false,
        wasEvadedNow: false,
        nearestDistanceM: 999,
        alertText: null,
        evadeReason: null,
        unitCount: 0,
        positions: [],
        roadblockPositions: [],
        officerPositions: [],
      };
    }

    const isHiddenInBuilding = Boolean(options?.isHiddenInBuilding);
    const playerHeading = options?.playerHeading ?? 0;
    const isMobile = Boolean(options?.mobileOptimized);

    // =========================================================================
    // 0 STARS: AMBIENT PATROL CRUISERS & PATROLLING OFFICERS
    // =========================================================================
    if (this.wantedLevel <= 0) {
      this.roadblock.active = false;
      this.roadblock.root.visible = false;

      const positions: PoliceUpdateResult['positions'] = [];
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.isAmbientPatrol) {
          u.mesh.visible = false;
          continue;
        }
        u.mesh.visible = true;
        const sp = this.patrolSplines[u.splineIdx];
        if (sp) {
          const patrolSpeed = 11.5 + i * 1.5;
          u.speedMs = patrolSpeed;
          u.splineT += ((patrolSpeed * safeDt) / sp.length) * u.splineDir;
          if (sp.closed) {
            u.splineT = ((u.splineT % 1) + 1) % 1;
          } else if (u.splineT >= 0.97 || u.splineT <= 0.03) {
            u.splineDir = u.splineDir === 1 ? -1 : 1;
            u.splineT = Math.max(0.03, Math.min(0.97, u.splineT));
          }
          this.syncUnitToPatrolSpline(u);
          const spinDelta = (u.speedMs * safeDt) / 0.35;
          for (let w = 0; w < u.wheels.length; w++) u.wheels[w].rotation.x += spinDelta;
        }

        // Gentle patrol marker blink
        u.sirenClock += safeDt * 2.2;
        u.redLightMat.emissiveIntensity = 0.25;
        u.blueLightMat.emissiveIntensity = 0.45 + Math.sin(u.sirenClock) * 0.2;

        // Check player ramming or reckless speeding right past an ambient cruiser
        const pdx = playerX - u.x;
        const pdz = playerZ - u.z;
        const pDistSq = pdx * pdx + pdz * pdz;
        if (pDistSq < 2.6 * 2.6 && Math.abs(playerY - u.y) < 2.8) {
          const pDist = Math.max(0.2, Math.sqrt(pDistSq));
          onPlayerImpact(pdx / pDist, pdz / pDist, Math.max(12, playerSpeedMs));
          this.reportCrime('rammed_police', playerX, playerZ, 125, 1, 'Police Cruiser Rammed!', true);
        } else if (pDistSq < 24 * 24 && playerSpeedMs * 3.6 > 142 && this.cooldownAfterClear <= 0) {
          this.reportCrime('reckless_driving', playerX, playerZ, 85, 1, 'Reckless Speeding Detected', true);
        }

        const culledFar = pdx * pdx + pdz * pdz > 250 * 250;
        u.mesh.visible = !culledFar;
        if (!culledFar) {
          positions.push({
            x: u.x,
            z: u.z,
            yaw: u.yaw,
            sirenPhase: 0,
            spotted: false,
            unitType: u.unitType,
          });
        }
      }

      // Ambient Precinct & Plaza foot officers
      const officerPositions: PoliceUpdateResult['officerPositions'] = [];
      for (let i = 0; i < this.officers.length; i++) {
        const o = this.officers[i];
        if (o.isRoadblockGuard) {
          o.group.visible = false;
          continue;
        }
        if (o.downTimer > 0) {
          o.downTimer -= safeDt;
          o.bodyGroup.rotation.x = THREE.MathUtils.damp(o.bodyGroup.rotation.x, -Math.PI * 0.48, 10, safeDt);
          if (o.downTimer <= 0) {
            o.health = o.maxHealth;
            o.bodyGroup.rotation.x = 0;
          }
          continue;
        }
        const dx = playerX - o.x;
        const dz = playerZ - o.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 180 * 180) {
          o.group.visible = false;
          continue;
        }
        o.group.visible = true;
        o.patrolPhase += safeDt * 0.75;
        const tx = o.patrolX + Math.sin(o.patrolPhase) * 3.5;
        const tz = o.patrolZ + Math.cos(o.patrolPhase * 0.7) * 2.5;
        const stepDx = tx - o.x;
        const stepDz = tz - o.z;
        const stepD = Math.hypot(stepDx, stepDz);
        if (stepD > 0.2) {
          o.x += (stepDx / stepD) * 1.15 * safeDt;
          o.z += (stepDz / stepD) * 1.15 * safeDt;
          o.yaw = Math.atan2(stepDx, stepDz);
          o.walkPhase += safeDt * 5.2;
          const sw = Math.sin(o.walkPhase) * 0.35;
          o.leftLeg.rotation.x = sw;
          o.rightLeg.rotation.x = -sw;
          o.leftArm.rotation.x = -sw * 0.6;
          o.rightArm.rotation.x = sw * 0.6;
        }
        o.y = getGroundHeight(o.x, o.z);
        o.group.position.set(o.x, o.y, o.z);
        o.group.rotation.y = o.yaw;
        officerPositions.push({ x: o.x, z: o.z, yaw: o.yaw, chasing: false });
      }

      return {
        wantedLevel: 0,
        evading: false,
        evadeProgress: 0,
        bustedProgress: 0,
        wasBustedNow: false,
        wasEvadedNow: false,
        nearestDistanceM: 999,
        alertText: this.alertText,
        evadeReason: null,
        unitCount: 0,
        positions,
        roadblockPositions: [],
        officerPositions,
      };
    }

    // =========================================================================
    // 1..5 STARS: ACTIVE POLICE PURSUIT, SIGHTLINES, ROADBLOCKS & ESCAPE
    // =========================================================================
    const desiredUnits = Math.min(isMobile && this.wantedLevel <= 2 ? 2 : 4, Math.max(1, this.wantedLevel));
    let nearestDist = 9999;
    let anyUnitSpotsPlayer = false;
    const maxSpeedMs = 29 + this.wantedLevel * 6.4; // up to ~220 km/h on 5 stars
    const sightRange = 64 + this.wantedLevel * 8;

    const activePositions: PoliceUpdateResult['positions'] = [];

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (i >= desiredUnits) {
        u.mesh.visible = false;
        continue;
      }

      // Activate freshly deployed backup cruiser cleanly around the player
      if (!u.mesh.visible) {
        const angle = (i * 1.9 + playerHeading + (Math.random() - 0.5) * 0.9) % (Math.PI * 2);
        const spawnDist = 78 + i * 22;
        u.x = Math.max(
          -WORLD_HALF_SIZE + 80,
          Math.min(WORLD_HALF_SIZE - 80, playerX + Math.sin(angle) * spawnDist)
        );
        u.z = Math.max(
          -WORLD_HALF_SIZE + 80,
          Math.min(WORLD_HALF_SIZE - 80, playerZ + Math.cos(angle) * spawnDist)
        );
        u.y = getGroundHeight(u.x, u.z);
        u.yaw = Math.atan2(playerX - u.x, playerZ - u.z);
        u.speedMs = 16;
        u.mesh.visible = true;
      }

      u.sirenClock += safeDt * (7.5 + this.wantedLevel * 0.9);
      const flash = Math.sin(u.sirenClock) > 0;
      u.redLightMat.emissiveIntensity = flash ? 4.4 : 0.35;
      u.blueLightMat.emissiveIntensity = flash ? 0.35 : 4.4;

      const dx = playerX - u.x;
      const dz = playerZ - u.z;
      const dist = Math.hypot(dx, dz);
      if (dist < nearestDist) nearestDist = dist;

      // Sightline detection: blocked if hidden inside building or obscured beyond sightRange
      const canSeePlayer =
        !isHiddenInBuilding &&
        dist < sightRange &&
        this.hasLineOfSight(u.x, u.z, playerX, playerZ, colliders);
      u.spottedPlayer = canSeePlayer;
      if (canSeePlayer) {
        anyUnitSpotsPlayer = true;
        this.lastKnownX = playerX;
        this.lastKnownZ = playerZ;
      }

      // Dynamic leapfrog relocation only when still actively spotted and far behind
      if (dist > 250 && !isHiddenInBuilding) {
        const respawnAngle = playerHeading + (i % 2 === 0 ? 0.65 : -0.65);
        u.x = Math.max(
          -WORLD_HALF_SIZE + 80,
          Math.min(WORLD_HALF_SIZE - 80, playerX + Math.sin(respawnAngle) * 118)
        );
        u.z = Math.max(
          -WORLD_HALF_SIZE + 80,
          Math.min(WORLD_HALF_SIZE - 80, playerZ + Math.cos(respawnAngle) * 118)
        );
        u.yaw = Math.atan2(playerX - u.x, playerZ - u.z);
        u.speedMs = maxSpeedMs * 0.7;
      }

      // Tactical lead intercept + flank formation (or patrol last-known search point when evading)
      const aimX = canSeePlayer ? playerX : this.lastKnownX;
      const aimZ = canSeePlayer ? playerZ : this.lastKnownZ;
      const leadSec = canSeePlayer && dist > 18 ? Math.min(1.1, dist / 45) : 0;
      const flankSign = i % 2 === 0 ? 1 : -1;
      const flankWidth = dist < 24 && canSeePlayer ? flankSign * 3.4 * (i === 0 ? 0.3 : 1) : 0;
      const pvx = Math.sin(playerHeading) * playerSpeedMs;
      const pvz = Math.cos(playerHeading) * playerSpeedMs;
      const tx = aimX + pvx * leadSec + Math.cos(playerHeading) * flankWidth;
      const tz = aimZ + pvz * leadSec - Math.sin(playerHeading) * flankWidth;

      let targetYaw = Math.atan2(tx - u.x, tz - u.z);

      // 3-ray lookahead obstacle avoidance against buildings & static structures
      const nearby = getNearbyColliders(colliders, u.x, u.z, 18);
      for (let k = 0; k < nearby.length; k++) {
        const c = nearby[k];
        const cdx = c.x - u.x;
        const cdz = c.z - u.z;
        const cd = Math.hypot(cdx, cdz);
        if (cd < c.radius + 7.5 && cd > 0.1) {
          const fx = Math.sin(u.yaw);
          const fz = Math.cos(u.yaw);
          const fwdProj = (cdx * fx + cdz * fz) / cd;
          if (fwdProj > 0.25) {
            const cross = fx * cdz - fz * cdx;
            targetYaw += cross >= 0 ? -0.68 : 0.68;
            break;
          }
        }
      }

      let diff = targetYaw - u.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnRate = dist < 18 ? 3.4 : 2.55;
      u.yaw += Math.max(-turnRate * safeDt, Math.min(turnRate * safeDt, diff));

      const searchCruise = canSeePlayer
        ? dist > 16
          ? maxSpeedMs
          : Math.max(9, playerSpeedMs + 7)
        : 15;
      u.speedMs += (searchCruise - u.speedMs) * (1 - Math.exp(-3.6 * safeDt));

      const fx = Math.sin(u.yaw);
      const fz = Math.cos(u.yaw);
      u.vx = fx * u.speedMs;
      u.vz = fz * u.speedMs;
      u.x += u.vx * safeDt;
      u.z += u.vz * safeDt;

      // Resolve static colliders cleanly
      for (let k = 0; k < nearby.length; k++) {
        const c = nearby[k];
        const odx = u.x - c.x;
        const odz = u.z - c.z;
        const minD = 1.25 + c.radius;
        const dSq = odx * odx + odz * odz;
        if (dSq < minD * minD && dSq > 1e-4) {
          const d = Math.sqrt(dSq);
          u.x += (odx / d) * (minD - d);
          u.z += (odz / d) * (minD - d);
          u.speedMs *= 0.62;
        }
      }

      u.y = getGroundHeight(u.x, u.z);
      u.mesh.position.set(u.x, u.y, u.z);
      u.mesh.rotation.y = u.yaw;

      const spinDelta = (u.speedMs * safeDt) / 0.35;
      for (let w = 0; w < u.wheels.length; w++) u.wheels[w].rotation.x += spinDelta;

      // Ram/contact with player
      const pdx = playerX - u.x;
      const pdz = playerZ - u.z;
      const pDistSq = pdx * pdx + pdz * pdz;
      const hitRadius = 2.4;
      if (pDistSq < hitRadius * hitRadius && pDistSq > 1e-4 && Math.abs(playerY - u.y) < 2.8) {
        const pDist = Math.sqrt(pDistSq);
        const nx = pdx / pDist;
        const nz = pdz / pDist;
        u.x -= nx * (hitRadius - pDist) * 0.5;
        u.z -= nz * (hitRadius - pDist) * 0.5;
        onPlayerImpact(nx, nz, u.speedMs);
        u.speedMs *= 0.6;
      }

      activePositions.push({
        x: u.x,
        z: u.z,
        yaw: u.yaw,
        sirenPhase: flash ? 1 : -1,
        spotted: canSeePlayer,
        unitType: u.unitType,
      });
    }

    // =========================================================================
    // POLICE ROADBLOCK MANAGEMENT (3..5 STARS)
    // =========================================================================
    const roadblockPositions: PoliceUpdateResult['roadblockPositions'] = [];
    if (this.wantedLevel >= 3 && !isHiddenInBuilding) {
      if (!this.roadblock.active && playerSpeedMs > 9 && this.roadblockCooldown <= 0) {
        this.placeRoadblockAhead(playerX, playerZ, playerHeading, colliders);
      }
      if (this.roadblock.active) {
        const rbDist = Math.hypot(playerX - this.roadblock.x, playerZ - this.roadblock.z);
        if (rbDist < nearestDist) nearestDist = rbDist;

        this.roadblock.sirenClock += safeDt * 8.5;
        const rbFlash = Math.sin(this.roadblock.sirenClock) > 0;
        for (let m = 0; m < this.roadblock.redLightMats.length; m++) {
          this.roadblock.redLightMats[m].emissiveIntensity = rbFlash ? 4.4 : 0.35;
          this.roadblock.blueLightMats[m].emissiveIntensity = rbFlash ? 0.35 : 4.4;
        }

        // Player collision vs roadblock cruisers & barriers
        const cosY = Math.cos(this.roadblock.yaw);
        const sinY = Math.sin(this.roadblock.yaw);
        const allBlockers = [...this.roadblock.cruiserOffsets, ...this.roadblock.barrierOffsets];
        for (let b = 0; b < allBlockers.length; b++) {
          const blk = allBlockers[b];
          const bx = this.roadblock.x + blk.lx * cosY + blk.lz * sinY;
          const bz = this.roadblock.z - blk.lx * sinY + blk.lz * cosY;
          const bdx = playerX - bx;
          const bdz = playerZ - bz;
          const bDistSq = bdx * bdx + bdz * bdz;
          const minR = blk.radius + 1.1;
          if (bDistSq < minR * minR && bDistSq > 1e-4) {
            const bDist = Math.sqrt(bDistSq);
            onPlayerImpact(bdx / bDist, bdz / bDist, Math.max(14, playerSpeedMs * 0.72));
            if (!this.roadblock.breached) {
              this.roadblock.breached = true;
              this.addHeat(65, this.wantedLevel, 'POLICE ROADBLOCK BREACHED!');
            }
          }
        }

        if (rbDist > 215) {
          this.roadblock.active = false;
          this.roadblock.root.visible = false;
          this.roadblockCooldown = 4.5;
        } else {
          roadblockPositions.push({
            x: this.roadblock.x,
            z: this.roadblock.z,
            yaw: this.roadblock.yaw,
          });
        }
      }
    } else if (this.roadblock.active) {
      this.roadblock.active = false;
      this.roadblock.root.visible = false;
    }

    // =========================================================================
    // ACTIVE POLICE OFFICERS (CHASING, AIMING, SHOOTING)
    // =========================================================================
    const desiredOfficers = Math.min(
      this.officers.length,
      this.wantedLevel >= 3 ? 5 : this.wantedLevel + 1
    );
    const officerPositions: PoliceUpdateResult['officerPositions'] = [];
    const nowSec = performance.now() * 0.001;

    for (let i = 0; i < desiredOfficers; i++) {
      const o = this.officers[i];
      if (o.isRoadblockGuard && !this.roadblock.active) {
        o.group.visible = false;
        continue;
      }

      if (o.downTimer > 0) {
        o.downTimer -= safeDt;
        o.bodyGroup.rotation.x = THREE.MathUtils.damp(o.bodyGroup.rotation.x, -Math.PI * 0.48, 10, safeDt);
        if (o.downTimer <= 0) {
          o.health = o.maxHealth;
          o.bodyGroup.rotation.x = 0;
        }
        continue;
      }

      if (o.hitFlashTimer > 0) {
        o.hitFlashTimer -= safeDt;
        o.torsoMat.emissive.setHex(o.hitFlashTimer > 0 ? 0xf97316 : 0x000000);
        o.torsoMat.emissiveIntensity = o.hitFlashTimer > 0 ? 1.3 : 0;
      }

      // Non-roadblock officers deploy near player if far away while spotted
      const dx = playerX - o.x;
      const dz = playerZ - o.z;
      let dist = Math.hypot(dx, dz);

      if (!o.isRoadblockGuard && !isHiddenInBuilding && dist > 110 && this.wantedLevel >= 2) {
        const ang = (i * 1.6 + playerHeading + 0.4) % (Math.PI * 2);
        o.x = playerX + Math.sin(ang) * 42;
        o.z = playerZ + Math.cos(ang) * 42;
        o.y = getGroundHeight(o.x, o.z);
        dist = 42;
      }

      if (dist > 165) {
        o.group.visible = false;
        continue;
      }
      o.group.visible = true;
      o.chasing = true;

      if (dist < nearestDist) nearestDist = dist;

      const sees =
        !isHiddenInBuilding &&
        dist < 52 &&
        this.hasLineOfSight(o.x, o.z, playerX, playerZ, colliders);
      o.spottedPlayer = sees;
      if (sees) {
        anyUnitSpotsPlayer = true;
        this.lastKnownX = playerX;
        this.lastKnownZ = playerZ;
      }

      const tx = sees ? playerX : this.lastKnownX;
      const tz = sees ? playerZ : this.lastKnownZ;
      const toDx = tx - o.x;
      const toDz = tz - o.z;
      const toDist = Math.hypot(toDx, toDz);
      o.yaw = Math.atan2(toDx, toDz);

      const keepDistance = this.wantedLevel >= 2 && sees ? 13 : 4.2;
      if (toDist > keepDistance && !o.isRoadblockGuard) {
        const runSpeed = 5.6 + this.wantedLevel * 0.25;
        o.x += (toDx / toDist) * runSpeed * safeDt;
        o.z += (toDz / toDist) * runSpeed * safeDt;
        o.walkPhase += safeDt * 11;
        const swing = Math.sin(o.walkPhase) * 0.65;
        o.leftLeg.rotation.x = swing;
        o.rightLeg.rotation.x = -swing;
        o.leftArm.rotation.x = -swing * 0.6;
        o.rightArm.rotation.x = sees ? -1.45 : swing * 0.6;
      } else {
        o.leftLeg.rotation.x = THREE.MathUtils.damp(o.leftLeg.rotation.x, 0, 10, safeDt);
        o.rightLeg.rotation.x = THREE.MathUtils.damp(o.rightLeg.rotation.x, 0, 10, safeDt);
        o.leftArm.rotation.x = THREE.MathUtils.damp(o.leftArm.rotation.x, -0.35, 10, safeDt);
        o.rightArm.rotation.x = THREE.MathUtils.damp(
          o.rightArm.rotation.x,
          sees ? -1.52 + Math.sin(nowSec * 3) * 0.04 : -0.25,
          10,
          safeDt
        );
      }

      o.y = getGroundHeight(o.x, o.z);
      o.group.position.set(o.x, o.y, o.z);
      o.group.rotation.y = o.yaw;

      // Armed police fire at wanted 2+ suspects when within line-of-sight & 36m
      if (sees && dist < 36 && this.wantedLevel >= 2) {
        o.fireCooldown -= safeDt;
        if (o.fireCooldown <= 0) {
          o.fireCooldown = Math.max(0.55, 1.8 - this.wantedLevel * 0.22) + Math.random() * 0.45;
          const spread = options?.isPlayerOnFoot ? 0.85 : 1.45;
          const endX = playerX + (Math.random() - 0.5) * spread;
          const endY = playerY + (options?.isPlayerOnFoot ? 1.15 : 0.75) + (Math.random() - 0.5) * 0.5;
          const endZ = playerZ + (Math.random() - 0.5) * spread;
          this.spawnOfficerTracer(o.x, o.y + 1.32, o.z, endX, endY, endZ);

          const hitRoll = Math.random() < (options?.isPlayerOnFoot ? 0.48 : 0.22);
          if (hitRoll && options?.onOfficerFired) {
            const shotDmg = 3 + this.wantedLevel * 1.4;
            options.onOfficerFired(shotDmg, o.x, o.z);
          }
        }
      }

      officerPositions.push({ x: o.x, z: o.z, yaw: o.yaw, chasing: true });
    }

    // =========================================================================
    // EVADE, HIDE & BUSTED RESOLUTION
    // =========================================================================
    const evadeThresholdDist = 78 + this.wantedLevel * 10;
    const evadeDurationNeeded = 8 + this.wantedLevel * 1.5;
    const outOfSight = isHiddenInBuilding || (!anyUnitSpotsPlayer && nearestDist > 36) || nearestDist > evadeThresholdDist;

    let wasEvadedNow = false;
    let wasBustedNow = false;
    let evadeReason: PoliceUpdateResult['evadeReason'] = null;

    if (outOfSight) {
      // Hiding inside a building cools down heat ~2.2x faster; out-of-sight outdoor stealth cools down ~1.25x when outside radar
      const evadeRate = isHiddenInBuilding
        ? 2.25
        : nearestDist > evadeThresholdDist
        ? 1.15
        : 0.78;
      this.evadeTimer += safeDt * evadeRate;
      this.bustedTimer = Math.max(0, this.bustedTimer - safeDt * 2.5);
      evadeReason = isHiddenInBuilding ? 'hidden_interior' : 'out_of_sight';
      if (this.evadeTimer >= evadeDurationNeeded) {
        this.clearAll(true);
        wasEvadedNow = true;
        evadeReason = 'heat_cleared';
        this.setAlert('ESCAPED POLICE! WANTED LEVEL CLEARED', 4.0);
      }
    } else {
      this.evadeTimer = Math.max(0, this.evadeTimer - safeDt * 1.5);
      // Busted if trapped nearly stationary right next to police cruiser or officer
      const bustDist = options?.isPlayerOnFoot ? 4.2 : 9.2;
      if (nearestDist < bustDist && playerSpeedMs < 2.2 && !isHiddenInBuilding) {
        this.bustedTimer += safeDt;
        if (this.bustedTimer >= 3.4) {
          this.clearAll(true);
          wasBustedNow = true;
          this.setAlert('BUSTED BY SOLIS PD', 4.0);
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - safeDt * 2.0);
      }
    }

    return {
      wantedLevel: this.wantedLevel,
      evading: outOfSight && this.wantedLevel > 0,
      evadeProgress: outOfSight && this.wantedLevel > 0 ? Math.min(1, this.evadeTimer / evadeDurationNeeded) : 0,
      bustedProgress: Math.min(1, this.bustedTimer / 3.2),
      wasBustedNow,
      wasEvadedNow,
      nearestDistanceM: Math.round(nearestDist),
      alertText: this.alertText,
      evadeReason,
      unitCount: activePositions.length,
      positions: activePositions,
      roadblockPositions,
      officerPositions,
    };
  }

  public getActivePoliceStats(): { visibleUnits: number; visibleOfficers: number } {
    if (!this.root.visible) {
      return { visibleUnits: 0, visibleOfficers: 0 };
    }
    let visibleUnits = 0;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].mesh.visible) visibleUnits++;
    }
    let visibleOfficers = 0;
    for (let i = 0; i < this.officers.length; i++) {
      if (this.officers[i].group.visible) visibleOfficers++;
    }
    return { visibleUnits, visibleOfficers };
  }

  public dispose() {
    this.root.parent?.remove(this.root);
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
