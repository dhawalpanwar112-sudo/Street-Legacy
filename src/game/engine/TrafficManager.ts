import * as THREE from 'three';
import { getGroundHeight, getRoadSurfaceElevationOffset, ROAD_PATHS } from '../data/worldMap';
import {
  TrafficDensity,
  TrafficSignalSnapshot,
  TrafficVehicleClass,
} from '../types';
import { ProceduralTexturePack } from './ProceduralTextures';

interface TrafficSpline {
  id: string;
  curve: THREE.CatmullRomCurve3;
  length: number;
  closed: boolean;
  width: number;
  lanes: number[]; // right-hand lane center offsets from road centerline
  allowBusTruck: boolean;
}

interface TurnConnection {
  fromSplineIdx: number;
  fromT: number;
  toSplineIdx: number;
  toT: number;
  interX: number;
  interZ: number;
}

interface ActiveTurnState {
  targetSplineIdx: number;
  targetT: number;
  targetDir: 1 | -1;
  targetLaneIdx: number;
  startX: number;
  startZ: number;
  ctrlX: number;
  ctrlZ: number;
  endX: number;
  endZ: number;
  progress: number;
  arcLength: number;
  turnSide: 'left' | 'right';
}

export interface EnterableVehicle {
  id: string;
  carSpecId: string;
  label: string;
  vehicleType: 'car' | 'motorcycle';
  source: 'owned' | 'parked' | 'traffic';
  occupied: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  paintHex: string;
}

export interface TrafficCarTelemetry {
  x: number;
  z: number;
  vx: number;
  vz: number;
  halfWidth: number;
  halfLength: number;
  mass: number;
  vehicleClass: TrafficVehicleClass;
  carIndex: number;
}

export interface TrafficUpdateOptions {
  signalState?: TrafficSignalSnapshot;
  playerVx?: number;
  playerVz?: number;
  isPlayerDriving?: boolean;
  mobileOptimized?: boolean;
  policePositions?: Array<{ x: number; z: number; spotted?: boolean }>;
  roadblockPositions?: Array<{ x: number; z: number }>;
  onHorn?: (
    vehicleClass: TrafficVehicleClass,
    distanceM: number,
    pattern: 'tap' | 'double' | 'blast'
  ) => void;
}

interface TrafficCar {
  id: string;
  active: boolean;
  vehicleClass: TrafficVehicleClass;
  hijackable: boolean;
  carSpecId: string;
  label: string;
  vehicleType: 'car' | 'motorcycle';
  paintHex: string;
  halfWidth: number;
  halfLength: number;
  wheelRadius: number;
  mass: number;
  splineIdx: number;
  t: number;
  direction: 1 | -1;
  laneIdx: number;
  currentLaneOffset: number;
  targetLaneIdx: number;
  baseSpeedMs: number;
  currentSpeedMs: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  leanRad: number;
  braking: boolean;
  turnSignal: 'none' | 'left' | 'right';
  turnSignalTimer: number;
  blockedTimer: number;
  hornCooldown: number;
  pendingCollisionHorn: boolean;
  turnCooldown: number;
  laneChangeCooldown: number;
  pendingTurn: ActiveTurnState | null;
  mesh: THREE.Group;
  bodyTiltGroup: THREE.Group;
  tailMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  leftIndMat: THREE.MeshStandardMaterial;
  rightIndMat: THREE.MeshStandardMaterial;
  wheels: THREE.Mesh[];
}

interface ParkedVehicle {
  id: string;
  carSpecId: string;
  label: string;
  vehicleType: 'car' | 'motorcycle';
  source: 'owned' | 'parked';
  paintHex: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mesh: THREE.Group;
  customDisposables: Array<{ dispose: () => void }>;
}

const MAX_TRAFFIC_POOL = 48;

const TRAFFIC_COLORS = [
  { hex: '#e2e8f0', num: 0xe2e8f0 },
  { hex: '#334155', num: 0x334155 },
  { hex: '#1d4ed8', num: 0x1d4ed8 },
  { hex: '#b91c1c', num: 0xb91c1c },
  { hex: '#0f766e', num: 0x0f766e },
  { hex: '#94a3b8', num: 0x94a3b8 },
  { hex: '#d97706', num: 0xd97706 },
  { hex: '#475569', num: 0x475569 },
  { hex: '#2563eb', num: 0x2563eb },
  { hex: '#7c3aed', num: 0x7c3aed },
];

const TRAFFIC_CAR_SPEC_IDS = [
  { carSpecId: 'apex_solis_gt', label: 'Solis M4 Coupe' },
  { carSpecId: 'solis_vanguard_s5', label: 'Solis Vanguard M5' },
  { carSpecId: 'kuroda_suprema_rz', label: 'Kuroda RZ Coupe' },
  { carSpecId: 'stallion_darkhorse', label: 'Ironhorse Darkline' },
  { carSpecId: 'solis_titan_x6', label: 'Titan X6M SUV' },
];

const TRAFFIC_MOTO_SPEC_IDS = [
  { carSpecId: 'solis_viper_900', label: 'Viper 900R Motorcycle' },
  { carSpecId: 'vanguard_scrambler_450', label: 'Trailblazer 450X Motorcycle' },
  { carSpecId: 'kuroda_hayate_rr', label: 'Hayate 1000RR Superbike' },
];

export class TrafficManager {
  private root = new THREE.Group();
  private splines: TrafficSpline[] = [];
  private connectionsBySpline: TurnConnection[][] = [];
  private cars: TrafficCar[] = [];
  private parked: ParkedVehicle[] = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private outputPositions: TrafficCarTelemetry[] = [];
  private visible = true;
  private renderCulled = false;
  private density: TrafficDensity = 'medium';
  private mobileOptimized = false;
  private activeCount = 32;

  private _pt = new THREE.Vector3();
  private _tan = new THREE.Vector3();
  private _pt2 = new THREE.Vector3();
  private _tan2 = new THREE.Vector3();

  private sharedAssets: {
    // Car / SUV
    sedanBodyGeo: THREE.BoxGeometry;
    sedanCabinGeo: THREE.BoxGeometry;
    suvBodyGeo: THREE.BoxGeometry;
    suvCabinGeo: THREE.BoxGeometry;
    bumperGeo: THREE.BoxGeometry;
    wheelGeo: THREE.CylinderGeometry;
    lightGeo: THREE.BoxGeometry;
    indGeo: THREE.BoxGeometry;
    shadowGeo: THREE.PlaneGeometry;
    // Motorcycle + Rider
    motoFrameGeo: THREE.BoxGeometry;
    motoTankGeo: THREE.BoxGeometry;
    motoForkGeo: THREE.BoxGeometry;
    motoWheelGeo: THREE.CylinderGeometry;
    riderTorsoGeo: THREE.BoxGeometry;
    riderHeadGeo: THREE.SphereGeometry;
    motoShadowGeo: THREE.PlaneGeometry;
    // City Bus
    busBodyGeo: THREE.BoxGeometry;
    busStripeGeo: THREE.BoxGeometry;
    busGlassGeo: THREE.BoxGeometry;
    busWindshieldGeo: THREE.BoxGeometry;
    busAcGeo: THREE.BoxGeometry;
    busMarqueeGeo: THREE.BoxGeometry;
    busWheelGeo: THREE.CylinderGeometry;
    busShadowGeo: THREE.PlaneGeometry;
    // Cargo Box Truck & Utility Pickup
    truckCabGeo: THREE.BoxGeometry;
    truckCabGlassGeo: THREE.BoxGeometry;
    truckCargoGeo: THREE.BoxGeometry;
    truckFrameGeo: THREE.BoxGeometry;
    truckWheelGeo: THREE.CylinderGeometry;
    truckShadowGeo: THREE.PlaneGeometry;
    pickupBedGeo: THREE.BoxGeometry;
    pickupCabGeo: THREE.BoxGeometry;
    // Shared materials
    glassMat: THREE.MeshStandardMaterial;
    tireMat: THREE.MeshStandardMaterial;
    chromeMat: THREE.MeshStandardMaterial;
    darkTrimMat: THREE.MeshStandardMaterial;
    cargoWhiteMat: THREE.MeshStandardMaterial;
    busBodyMat: THREE.MeshStandardMaterial;
    busTealMat: THREE.MeshStandardMaterial;
    busMarqueeMat: THREE.MeshStandardMaterial;
    riderJacketMat: THREE.MeshStandardMaterial;
    riderHelmetMat: THREE.MeshStandardMaterial;
    shadowMat: THREE.MeshBasicMaterial;
  };

  constructor(scene: THREE.Scene, textures: ProceduralTexturePack) {
    scene.add(this.root);

    // Build shared procedural geometries (zero per-instance geometry allocations)
    const sedanBodyGeo = new THREE.BoxGeometry(1.92, 0.68, 4.46);
    const sedanCabinGeo = new THREE.BoxGeometry(1.62, 0.52, 2.18);
    const suvBodyGeo = new THREE.BoxGeometry(2.04, 0.84, 4.66);
    const suvCabinGeo = new THREE.BoxGeometry(1.82, 0.62, 2.75);
    const bumperGeo = new THREE.BoxGeometry(1.86, 0.22, 0.16);
    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const lightGeo = new THREE.BoxGeometry(0.36, 0.14, 0.08);
    const indGeo = new THREE.BoxGeometry(0.16, 0.12, 0.09);
    const shadowGeo = new THREE.PlaneGeometry(2.6, 5.2);
    shadowGeo.rotateX(-Math.PI / 2);

    const motoFrameGeo = new THREE.BoxGeometry(0.34, 0.4, 1.48);
    const motoTankGeo = new THREE.BoxGeometry(0.38, 0.24, 0.58);
    const motoForkGeo = new THREE.BoxGeometry(0.24, 0.62, 0.14);
    const motoWheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 14);
    motoWheelGeo.rotateZ(Math.PI / 2);
    const riderTorsoGeo = new THREE.BoxGeometry(0.42, 0.52, 0.28);
    const riderHeadGeo = new THREE.SphereGeometry(0.16, 10, 8);
    const motoShadowGeo = new THREE.PlaneGeometry(1.15, 2.55);
    motoShadowGeo.rotateX(-Math.PI / 2);

    const busBodyGeo = new THREE.BoxGeometry(2.48, 2.38, 9.4);
    const busStripeGeo = new THREE.BoxGeometry(2.52, 0.34, 9.32);
    const busGlassGeo = new THREE.BoxGeometry(2.51, 0.88, 7.8);
    const busWindshieldGeo = new THREE.BoxGeometry(2.26, 1.05, 0.12);
    const busAcGeo = new THREE.BoxGeometry(1.45, 0.26, 2.2);
    const busMarqueeGeo = new THREE.BoxGeometry(1.5, 0.22, 0.1);
    const busWheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14);
    busWheelGeo.rotateZ(Math.PI / 2);
    const busShadowGeo = new THREE.PlaneGeometry(3.2, 10.2);
    busShadowGeo.rotateX(-Math.PI / 2);

    const truckCabGeo = new THREE.BoxGeometry(2.3, 1.72, 2.15);
    const truckCabGlassGeo = new THREE.BoxGeometry(2.1, 0.66, 0.12);
    const truckCargoGeo = new THREE.BoxGeometry(2.44, 2.26, 5.15);
    const truckFrameGeo = new THREE.BoxGeometry(2.15, 0.36, 7.25);
    const truckWheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 14);
    truckWheelGeo.rotateZ(Math.PI / 2);
    const truckShadowGeo = new THREE.PlaneGeometry(3.1, 8.3);
    truckShadowGeo.rotateX(-Math.PI / 2);

    const pickupBedGeo = new THREE.BoxGeometry(2.04, 0.78, 4.92);
    const pickupCabGeo = new THREE.BoxGeometry(1.8, 0.64, 1.85);

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.85,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.25,
      metalness: 0.85,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.25,
    });
    const cargoWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.5,
      metalness: 0.18,
    });
    const busBodyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.38,
      metalness: 0.35,
    });
    const busTealMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.34,
      metalness: 0.42,
    });
    const busMarqueeMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.45,
      roughness: 0.25,
    });
    const riderJacketMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.75,
    });
    const riderHelmetMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.45,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });

    this.sharedAssets = {
      sedanBodyGeo,
      sedanCabinGeo,
      suvBodyGeo,
      suvCabinGeo,
      bumperGeo,
      wheelGeo,
      lightGeo,
      indGeo,
      shadowGeo,
      motoFrameGeo,
      motoTankGeo,
      motoForkGeo,
      motoWheelGeo,
      riderTorsoGeo,
      riderHeadGeo,
      motoShadowGeo,
      busBodyGeo,
      busStripeGeo,
      busGlassGeo,
      busWindshieldGeo,
      busAcGeo,
      busMarqueeGeo,
      busWheelGeo,
      busShadowGeo,
      truckCabGeo,
      truckCabGlassGeo,
      truckCargoGeo,
      truckFrameGeo,
      truckWheelGeo,
      truckShadowGeo,
      pickupBedGeo,
      pickupCabGeo,
      glassMat,
      tireMat,
      chromeMat,
      darkTrimMat,
      cargoWhiteMat,
      busBodyMat,
      busTealMat,
      busMarqueeMat,
      riderJacketMat,
      riderHelmetMat,
      shadowMat,
    };

    this.disposables.push(
      sedanBodyGeo,
      sedanCabinGeo,
      suvBodyGeo,
      suvCabinGeo,
      bumperGeo,
      wheelGeo,
      lightGeo,
      indGeo,
      shadowGeo,
      motoFrameGeo,
      motoTankGeo,
      motoForkGeo,
      motoWheelGeo,
      riderTorsoGeo,
      riderHeadGeo,
      motoShadowGeo,
      busBodyGeo,
      busStripeGeo,
      busGlassGeo,
      busWindshieldGeo,
      busAcGeo,
      busMarqueeGeo,
      busWheelGeo,
      busShadowGeo,
      truckCabGeo,
      truckCabGlassGeo,
      truckCargoGeo,
      truckFrameGeo,
      truckWheelGeo,
      truckShadowGeo,
      pickupBedGeo,
      pickupCabGeo,
      glassMat,
      tireMat,
      chromeMat,
      darkTrimMat,
      cargoWhiteMat,
      busBodyMat,
      busTealMat,
      busMarqueeMat,
      riderJacketMat,
      riderHelmetMat,
      shadowMat
    );

    this.buildRoadNetwork();
    this.initTrafficPool();
    this.applyDensityCount();

    // Spawn parked interactive cars & motorcycles near key Solis City hubs (always clear of road lanes)
    const initialParked: Array<{
      carSpecId: string;
      label: string;
      vehicleType: 'car' | 'motorcycle';
      x: number;
      z: number;
      yaw: number;
      paintHex: string;
    }> = [
      {
        carSpecId: 'vanguard_scrambler_450',
        label: 'Trailblazer 450X',
        vehicleType: 'motorcycle',
        x: -24,
        z: -86,
        yaw: 0.35,
        paintHex: '#f59e0b',
      },
      {
        carSpecId: 'kuroda_hayate_rr',
        label: 'Hayate 1000RR',
        vehicleType: 'motorcycle',
        x: -20,
        z: 18,
        yaw: -0.5,
        paintHex: '#e11d48',
      },
      {
        carSpecId: 'solis_viper_900',
        label: 'Viper 900R',
        vehicleType: 'motorcycle',
        x: 205,
        z: 182,
        yaw: 1.1,
        paintHex: '#06b6d4',
      },
      {
        carSpecId: 'kuroda_suprema_rz',
        label: 'Kuroda RZ Coupe',
        vehicleType: 'car',
        x: 22,
        z: -56,
        yaw: Math.PI,
        paintHex: '#2563eb',
      },
      {
        carSpecId: 'solis_baja_nomad',
        label: 'Nomad Trophy Baja',
        vehicleType: 'car',
        x: -972,
        z: -306,
        yaw: 0.7,
        paintHex: '#f97316',
      },
      {
        carSpecId: 'horizon_gt3_r',
        label: 'Horizon GT3-R',
        vehicleType: 'car',
        x: 814,
        z: -146,
        yaw: 1.5,
        paintHex: '#ef4444',
      },
    ];

    initialParked.forEach((p, idx) => {
      this.addParkedVehicle(
        `world_parked_${idx}`,
        p.carSpecId,
        p.label,
        p.vehicleType,
        'parked',
        p.x,
        p.z,
        p.yaw,
        p.paintHex
      );
    });
  }

  private buildRoadNetwork() {
    const routeConfigs: Array<{
      id: string;
      lanes: number[];
      allowBusTruck: boolean;
    }> = [
      { id: 'grand_highway', lanes: [3.3, 7.3], allowBusTruck: true },
      { id: 'metro_ns', lanes: [3.1, 6.0], allowBusTruck: true },
      { id: 'metro_ew', lanes: [3.1, 6.0], allowBusTruck: true },
      { id: 'city_ring', lanes: [3.8], allowBusTruck: true },
      { id: 'suburb_parkway', lanes: [3.4], allowBusTruck: false },
      { id: 'mountain_pass', lanes: [3.3], allowBusTruck: false },
      { id: 'country_lane', lanes: [3.0], allowBusTruck: false },
    ];

    for (const cfg of routeConfigs) {
      const road = ROAD_PATHS.find((r) => r.id === cfg.id);
      if (!road) continue;
      const curvePts = road.points.map((p) => new THREE.Vector3(p.x, 0, p.z));
      const curve = new THREE.CatmullRomCurve3(curvePts, road.closed, 'catmullrom', 0.35);
      this.splines.push({
        id: cfg.id,
        curve,
        length: curve.getLength(),
        closed: road.closed,
        width: road.width,
        lanes: cfg.lanes,
        allowBusTruck: cfg.allowBusTruck,
      });
    }

    // Auto-discover road intersections for smooth AI turning maneuvers
    this.connectionsBySpline = this.splines.map(() => []);
    const samplesPerRoad: Array<Array<{ t: number; x: number; z: number }>> = this.splines.map((sp) => {
      const steps = Math.max(48, Math.round(sp.length / 10));
      const pts: Array<{ t: number; x: number; z: number }> = [];
      for (let k = 0; k <= steps; k++) {
        const t = Math.min(0.999, k / steps);
        sp.curve.getPointAt(t, this._pt);
        pts.push({ t, x: this._pt.x, z: this._pt.z });
      }
      return pts;
    });

    for (let a = 0; a < this.splines.length; a++) {
      for (let b = a + 1; b < this.splines.length; b++) {
        const ptsA = samplesPerRoad[a];
        const ptsB = samplesPerRoad[b];
        const recorded: Array<{ x: number; z: number }> = [];

        for (let ia = 0; ia < ptsA.length; ia++) {
          const pa = ptsA[ia];
          for (let ib = 0; ib < ptsB.length; ib++) {
            const pb = ptsB[ib];
            const dist = Math.hypot(pa.x - pb.x, pa.z - pb.z);
            if (dist < 6.5) {
              const ix = (pa.x + pb.x) * 0.5;
              const iz = (pa.z + pb.z) * 0.5;
              if (!recorded.some((r) => Math.hypot(r.x - ix, r.z - iz) < 35)) {
                recorded.push({ x: ix, z: iz });
                this.connectionsBySpline[a].push({
                  fromSplineIdx: a,
                  fromT: pa.t,
                  toSplineIdx: b,
                  toT: pb.t,
                  interX: ix,
                  interZ: iz,
                });
                this.connectionsBySpline[b].push({
                  fromSplineIdx: b,
                  fromT: pb.t,
                  toSplineIdx: a,
                  toT: pa.t,
                  interX: ix,
                  interZ: iz,
                });
              }
            }
          }
        }
      }
    }
  }

  private initTrafficPool() {
    // Weighted distribution across routes & lanes to keep city intersections lively
    const routeSlots: Array<{ splineId: string; baseKmh: number; classBias: TrafficVehicleClass }> = [
      // Metro N/S (0..11)
      { splineId: 'metro_ns', baseKmh: 48, classBias: 'car' },
      { splineId: 'metro_ns', baseKmh: 42, classBias: 'bus' },
      { splineId: 'metro_ns', baseKmh: 50, classBias: 'car' },
      { splineId: 'metro_ns', baseKmh: 46, classBias: 'truck' },
      { splineId: 'metro_ns', baseKmh: 54, classBias: 'motorcycle' },
      { splineId: 'metro_ns', baseKmh: 48, classBias: 'car' },
      { splineId: 'metro_ns', baseKmh: 42, classBias: 'bus' },
      { splineId: 'metro_ns', baseKmh: 48, classBias: 'truck' },
      { splineId: 'metro_ns', baseKmh: 52, classBias: 'car' },
      { splineId: 'metro_ns', baseKmh: 56, classBias: 'motorcycle' },
      // Metro E/W (10..19)
      { splineId: 'metro_ew', baseKmh: 48, classBias: 'car' },
      { splineId: 'metro_ew', baseKmh: 42, classBias: 'bus' },
      { splineId: 'metro_ew', baseKmh: 50, classBias: 'car' },
      { splineId: 'metro_ew', baseKmh: 46, classBias: 'truck' },
      { splineId: 'metro_ew', baseKmh: 54, classBias: 'motorcycle' },
      { splineId: 'metro_ew', baseKmh: 50, classBias: 'car' },
      { splineId: 'metro_ew', baseKmh: 42, classBias: 'bus' },
      { splineId: 'metro_ew', baseKmh: 46, classBias: 'truck' },
      { splineId: 'metro_ew', baseKmh: 52, classBias: 'car' },
      { splineId: 'metro_ew', baseKmh: 56, classBias: 'motorcycle' },
      // City Ring (20..27)
      { splineId: 'city_ring', baseKmh: 52, classBias: 'car' },
      { splineId: 'city_ring', baseKmh: 42, classBias: 'bus' },
      { splineId: 'city_ring', baseKmh: 46, classBias: 'truck' },
      { splineId: 'city_ring', baseKmh: 56, classBias: 'car' },
      { splineId: 'city_ring', baseKmh: 58, classBias: 'motorcycle' },
      { splineId: 'city_ring', baseKmh: 50, classBias: 'car' },
      { splineId: 'city_ring', baseKmh: 48, classBias: 'truck' },
      { splineId: 'city_ring', baseKmh: 54, classBias: 'car' },
      // Grand Highway (28..41)
      { splineId: 'grand_highway', baseKmh: 92, classBias: 'car' },
      { splineId: 'grand_highway', baseKmh: 76, classBias: 'truck' },
      { splineId: 'grand_highway', baseKmh: 98, classBias: 'motorcycle' },
      { splineId: 'grand_highway', baseKmh: 88, classBias: 'car' },
      { splineId: 'grand_highway', baseKmh: 74, classBias: 'bus' },
      { splineId: 'grand_highway', baseKmh: 94, classBias: 'car' },
      { splineId: 'grand_highway', baseKmh: 78, classBias: 'truck' },
      { splineId: 'grand_highway', baseKmh: 90, classBias: 'car' },
      { splineId: 'grand_highway', baseKmh: 96, classBias: 'motorcycle' },
      { splineId: 'grand_highway', baseKmh: 86, classBias: 'car' },
      { splineId: 'grand_highway', baseKmh: 74, classBias: 'truck' },
      { splineId: 'grand_highway', baseKmh: 92, classBias: 'car' },
      { splineId: 'grand_highway', baseKmh: 76, classBias: 'bus' },
      { splineId: 'grand_highway', baseKmh: 88, classBias: 'car' },
      // Suburban, Mountain & Countryside (42..47)
      { splineId: 'suburb_parkway', baseKmh: 54, classBias: 'car' },
      { splineId: 'suburb_parkway', baseKmh: 52, classBias: 'truck' },
      { splineId: 'mountain_pass', baseKmh: 62, classBias: 'car' },
      { splineId: 'mountain_pass', baseKmh: 66, classBias: 'motorcycle' },
      { splineId: 'country_lane', baseKmh: 52, classBias: 'truck' },
      { splineId: 'country_lane', baseKmh: 54, classBias: 'car' },
    ];

    // Interleave routes so even Low/Medium density spreads evenly across downtown + highway
    const orderedSlots: typeof routeSlots = [];
    const byRoad = new Map<string, typeof routeSlots>();
    for (const s of routeSlots) {
      const list = byRoad.get(s.splineId) || [];
      list.push(s);
      byRoad.set(s.splineId, list);
    }
    const keys = [
      'metro_ns',
      'metro_ew',
      'city_ring',
      'metro_ns',
      'metro_ew',
      'grand_highway',
      'suburb_parkway',
      'mountain_pass',
      'country_lane',
    ];
    while (orderedSlots.length < MAX_TRAFFIC_POOL) {
      let addedAny = false;
      for (const k of keys) {
        const list = byRoad.get(k);
        if (list && list.length > 0) {
          orderedSlots.push(list.shift()!);
          addedAny = true;
          if (orderedSlots.length >= MAX_TRAFFIC_POOL) break;
        }
      }
      if (!addedAny) break;
    }

    const roadSpawnCounts = new Map<number, number>();

    for (let i = 0; i < orderedSlots.length; i++) {
      const slot = orderedSlots[i];
      const splineIdx = Math.max(
        0,
        this.splines.findIndex((s) => s.id === slot.splineId)
      );
      const sp = this.splines[splineIdx];
      const localIdx = roadSpawnCounts.get(splineIdx) ?? 0;
      roadSpawnCounts.set(splineIdx, localIdx + 1);

      const vClass = slot.classBias;
      const paint = TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];

      const isPickupTruck = vClass === 'truck' && (i % 3 === 0 || !sp.allowBusTruck);
      const isSuv = vClass === 'car' && i % 4 === 3;

      const built = this.buildVehicleGroup(vClass, paint.num, isPickupTruck, isSuv);
      this.root.add(built.group);

      const direction: 1 | -1 = localIdx % 2 === 0 ? 1 : -1;
      const laneIdx =
        sp.lanes.length > 1
          ? vClass === 'bus' || (vClass === 'truck' && !isPickupTruck)
            ? 1
            : localIdx % 2
          : 0;
      const laneOffset = sp.lanes[Math.min(laneIdx, sp.lanes.length - 1)];

      const spacingStep = sp.closed ? 0.145 : 0.135;
      const t = sp.closed
        ? ((localIdx * spacingStep + 0.06) % 1)
        : 0.08 + ((Math.floor(localIdx / 2) * spacingStep + (direction === 1 ? 0.03 : 0.48)) % 0.84);

      const specPick =
        vClass === 'motorcycle'
          ? TRAFFIC_MOTO_SPEC_IDS[i % TRAFFIC_MOTO_SPEC_IDS.length]
          : isPickupTruck
          ? { carSpecId: 'solis_baja_nomad', label: 'Nomad Utility Pickup' }
          : vClass === 'truck'
          ? { carSpecId: 'solis_baja_nomad', label: 'Solis Cargo Hauler' }
          : vClass === 'bus'
          ? { carSpecId: 'solis_titan_x6', label: 'Solis Metro Transit Bus' }
          : TRAFFIC_CAR_SPEC_IDS[i % TRAFFIC_CAR_SPEC_IDS.length];

      const car: TrafficCar = {
        id: `traffic_${i + 1}`,
        active: true,
        vehicleClass: vClass,
        hijackable: vClass === 'car' || vClass === 'motorcycle' || isPickupTruck,
        carSpecId: specPick.carSpecId,
        label: specPick.label,
        vehicleType: vClass === 'motorcycle' ? 'motorcycle' : 'car',
        paintHex: vClass === 'bus' ? '#0284c7' : paint.hex,
        halfWidth: built.halfWidth,
        halfLength: built.halfLength,
        wheelRadius: built.wheelRadius,
        mass:
          vClass === 'bus'
            ? 3.6
            : vClass === 'truck'
            ? isPickupTruck
              ? 1.65
              : 2.85
            : vClass === 'motorcycle'
            ? 0.42
            : isSuv
            ? 1.35
            : 1.0,
        splineIdx,
        t,
        direction,
        laneIdx,
        currentLaneOffset: laneOffset,
        targetLaneIdx: laneIdx,
        baseSpeedMs: (slot.baseKmh + (i % 3) * 3.5) / 3.6,
        currentSpeedMs: (slot.baseKmh * 0.72) / 3.6,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        vx: 0,
        vz: 0,
        leanRad: 0,
        braking: false,
        turnSignal: 'none',
        turnSignalTimer: 0,
        blockedTimer: 0,
        hornCooldown: 1.5 + (i % 4),
        pendingCollisionHorn: false,
        turnCooldown: 1 + (i % 3),
        laneChangeCooldown: 3 + (i % 4),
        pendingTurn: null,
        mesh: built.group,
        bodyTiltGroup: built.bodyTiltGroup,
        tailMat: built.tailMat,
        headMat: built.headMat,
        leftIndMat: built.leftIndMat,
        rightIndMat: built.rightIndMat,
        wheels: built.wheels,
      };

      this.syncCarPose(car, 0, 0);
      this.cars.push(car);
    }
  }

  private buildVehicleGroup(
    vClass: TrafficVehicleClass,
    colorNum: number,
    isPickupTruck = false,
    isSuv = false
  ) {
    const a = this.sharedAssets;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorNum,
      roughness: 0.3,
      metalness: 0.56,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.55,
      roughness: 0.12,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const leftIndMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.08,
      roughness: 0.25,
    });
    const rightIndMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.08,
      roughness: 0.25,
    });
    this.disposables.push(bodyMat, headMat, tailMat, leftIndMat, rightIndMat);

    const group = new THREE.Group();
    const bodyTiltGroup = new THREE.Group();
    group.add(bodyTiltGroup);
    const wheels: THREE.Mesh[] = [];

    let halfWidth = 0.98;
    let halfLength = 2.25;
    let wheelRadius = 0.34;

    if (vClass === 'motorcycle') {
      halfWidth = 0.42;
      halfLength = 1.05;
      wheelRadius = 0.32;

      const shadow = new THREE.Mesh(a.motoShadowGeo, a.shadowMat);
      shadow.position.y = 0.04;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const frame = new THREE.Mesh(a.motoFrameGeo, a.darkTrimMat);
      frame.position.y = 0.52;
      bodyTiltGroup.add(frame);

      const tank = new THREE.Mesh(a.motoTankGeo, bodyMat);
      tank.position.set(0, 0.78, 0.16);
      bodyTiltGroup.add(tank);

      const fork = new THREE.Mesh(a.motoForkGeo, a.chromeMat);
      fork.position.set(0, 0.58, 0.56);
      fork.rotation.x = -0.32;
      bodyTiltGroup.add(fork);

      // Stylized motorcycle rider silhouette
      const torso = new THREE.Mesh(a.riderTorsoGeo, a.riderJacketMat);
      torso.position.set(0, 1.04, -0.08);
      torso.rotation.x = 0.28;
      bodyTiltGroup.add(torso);

      const helmet = new THREE.Mesh(a.riderHeadGeo, a.riderHelmetMat);
      helmet.position.set(0, 1.38, 0.02);
      bodyTiltGroup.add(helmet);

      const hl = new THREE.Mesh(a.lightGeo, headMat);
      hl.scale.set(0.55, 0.8, 1);
      hl.position.set(0, 0.78, 0.74);
      const tl = new THREE.Mesh(a.lightGeo, tailMat);
      tl.scale.set(0.5, 0.65, 1);
      tl.position.set(0, 0.76, -0.78);
      const lInd = new THREE.Mesh(a.indGeo, leftIndMat);
      lInd.position.set(0.24, 0.76, -0.76);
      const rInd = new THREE.Mesh(a.indGeo, rightIndMat);
      rInd.position.set(-0.24, 0.76, -0.76);
      bodyTiltGroup.add(hl, tl, lInd, rInd);

      [0.72, -0.72].forEach((wz) => {
        const w = new THREE.Mesh(a.motoWheelGeo, a.tireMat);
        w.position.set(0, 0.32, wz);
        bodyTiltGroup.add(w);
        wheels.push(w);
      });
    } else if (vClass === 'bus') {
      halfWidth = 1.28;
      halfLength = 4.78;
      wheelRadius = 0.46;

      const shadow = new THREE.Mesh(a.busShadowGeo, a.shadowMat);
      shadow.position.y = 0.04;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const body = new THREE.Mesh(a.busBodyGeo, a.busBodyMat);
      body.position.y = 1.52;
      bodyTiltGroup.add(body);

      const stripe = new THREE.Mesh(a.busStripeGeo, a.busTealMat);
      stripe.position.y = 0.88;
      bodyTiltGroup.add(stripe);

      const windowBand = new THREE.Mesh(a.busGlassGeo, a.glassMat);
      windowBand.position.set(0, 1.88, -0.1);
      bodyTiltGroup.add(windowBand);

      const windshield = new THREE.Mesh(a.busWindshieldGeo, a.glassMat);
      windshield.position.set(0, 1.86, 4.71);
      bodyTiltGroup.add(windshield);

      const marquee = new THREE.Mesh(a.busMarqueeGeo, a.busMarqueeMat);
      marquee.position.set(0, 2.52, 4.72);
      bodyTiltGroup.add(marquee);

      [-2.1, 1.8].forEach((az) => {
        const ac = new THREE.Mesh(a.busAcGeo, a.cargoWhiteMat);
        ac.position.set(0, 2.82, az);
        bodyTiltGroup.add(ac);
      });

      [-0.88, 0.88].forEach((lx) => {
        const hl = new THREE.Mesh(a.lightGeo, headMat);
        hl.position.set(lx, 0.72, 4.72);
        const tl = new THREE.Mesh(a.lightGeo, tailMat);
        tl.position.set(lx, 0.88, -4.72);
        bodyTiltGroup.add(hl, tl);
      });

      const lInd = new THREE.Mesh(a.indGeo, leftIndMat);
      lInd.position.set(1.14, 0.86, 4.72);
      const lIndR = new THREE.Mesh(a.indGeo, leftIndMat);
      lIndR.position.set(1.14, 0.9, -4.72);
      const rInd = new THREE.Mesh(a.indGeo, rightIndMat);
      rInd.position.set(-1.14, 0.86, 4.72);
      const rIndR = new THREE.Mesh(a.indGeo, rightIndMat);
      rIndR.position.set(-1.14, 0.9, -4.72);
      bodyTiltGroup.add(lInd, lIndR, rInd, rIndR);

      [
        [1.18, 0.46, 2.95],
        [-1.18, 0.46, 2.95],
        [1.18, 0.46, -2.85],
        [-1.18, 0.46, -2.85],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(a.busWheelGeo, a.tireMat);
        w.position.set(wx, wy, wz);
        bodyTiltGroup.add(w);
        wheels.push(w);
      });
    } else if (vClass === 'truck' && !isPickupTruck) {
      halfWidth = 1.24;
      halfLength = 3.85;
      wheelRadius = 0.44;

      const shadow = new THREE.Mesh(a.truckShadowGeo, a.shadowMat);
      shadow.position.y = 0.04;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const frame = new THREE.Mesh(a.truckFrameGeo, a.darkTrimMat);
      frame.position.set(0, 0.56, 0);
      bodyTiltGroup.add(frame);

      const cab = new THREE.Mesh(a.truckCabGeo, bodyMat);
      cab.position.set(0, 1.54, 2.58);
      bodyTiltGroup.add(cab);

      const cabGlass = new THREE.Mesh(a.truckCabGlassGeo, a.glassMat);
      cabGlass.position.set(0, 1.88, 3.66);
      bodyTiltGroup.add(cabGlass);

      const cargo = new THREE.Mesh(a.truckCargoGeo, a.cargoWhiteMat);
      cargo.position.set(0, 1.86, -1.12);
      bodyTiltGroup.add(cargo);

      [-0.84, 0.84].forEach((lx) => {
        const hl = new THREE.Mesh(a.lightGeo, headMat);
        hl.position.set(lx, 0.84, 3.68);
        const tl = new THREE.Mesh(a.lightGeo, tailMat);
        tl.position.set(lx, 0.72, -3.68);
        bodyTiltGroup.add(hl, tl);
      });

      const lInd = new THREE.Mesh(a.indGeo, leftIndMat);
      lInd.position.set(1.06, 0.84, 3.68);
      const lIndR = new THREE.Mesh(a.indGeo, leftIndMat);
      lIndR.position.set(1.08, 0.72, -3.68);
      const rInd = new THREE.Mesh(a.indGeo, rightIndMat);
      rInd.position.set(-1.06, 0.84, 3.68);
      const rIndR = new THREE.Mesh(a.indGeo, rightIndMat);
      rIndR.position.set(-1.08, 0.72, -3.68);
      bodyTiltGroup.add(lInd, lIndR, rInd, rIndR);

      [
        [1.14, 0.44, 2.5],
        [-1.14, 0.44, 2.5],
        [1.14, 0.44, -1.25],
        [-1.14, 0.44, -1.25],
        [1.14, 0.44, -2.55],
        [-1.14, 0.44, -2.55],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(a.truckWheelGeo, a.tireMat);
        w.position.set(wx, wy, wz);
        bodyTiltGroup.add(w);
        wheels.push(w);
      });
    } else if (vClass === 'truck' && isPickupTruck) {
      halfWidth = 1.04;
      halfLength = 2.48;
      wheelRadius = 0.38;

      const shadow = new THREE.Mesh(a.shadowGeo, a.shadowMat);
      shadow.scale.set(1.12, 1, 1.1);
      shadow.position.y = 0.04;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const bed = new THREE.Mesh(a.pickupBedGeo, bodyMat);
      bed.position.y = 0.72;
      bodyTiltGroup.add(bed);

      const cab = new THREE.Mesh(a.pickupCabGeo, a.glassMat);
      cab.position.set(0, 1.38, 0.38);
      bodyTiltGroup.add(cab);

      const bumperF = new THREE.Mesh(a.bumperGeo, a.chromeMat);
      bumperF.position.set(0, 0.42, 2.46);
      bodyTiltGroup.add(bumperF);

      [-0.72, 0.72].forEach((lx) => {
        const hl = new THREE.Mesh(a.lightGeo, headMat);
        hl.position.set(lx, 0.78, 2.46);
        const tl = new THREE.Mesh(a.lightGeo, tailMat);
        tl.position.set(lx, 0.82, -2.46);
        bodyTiltGroup.add(hl, tl);
      });

      const lInd = new THREE.Mesh(a.indGeo, leftIndMat);
      lInd.position.set(0.92, 0.78, 2.46);
      const lIndR = new THREE.Mesh(a.indGeo, leftIndMat);
      lIndR.position.set(0.92, 0.82, -2.46);
      const rInd = new THREE.Mesh(a.indGeo, rightIndMat);
      rInd.position.set(-0.92, 0.78, 2.46);
      const rIndR = new THREE.Mesh(a.indGeo, rightIndMat);
      rIndR.position.set(-0.92, 0.82, -2.46);
      bodyTiltGroup.add(lInd, lIndR, rInd, rIndR);

      [
        [0.98, 0.38, 1.56],
        [-0.98, 0.38, 1.56],
        [0.98, 0.38, -1.52],
        [-0.98, 0.38, -1.52],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(a.wheelGeo, a.tireMat);
        w.scale.set(1.12, 1.12, 1.12);
        w.position.set(wx, wy, wz);
        bodyTiltGroup.add(w);
        wheels.push(w);
      });
    } else {
      // Sedan / Coupe / Urban SUV
      halfWidth = isSuv ? 1.04 : 0.98;
      halfLength = isSuv ? 2.35 : 2.25;
      wheelRadius = 0.34;

      const shadow = new THREE.Mesh(a.shadowGeo, a.shadowMat);
      shadow.position.y = 0.04;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const body = new THREE.Mesh(isSuv ? a.suvBodyGeo : a.sedanBodyGeo, bodyMat);
      body.position.y = isSuv ? 0.7 : 0.62;
      bodyTiltGroup.add(body);

      const cabin = new THREE.Mesh(isSuv ? a.suvCabinGeo : a.sedanCabinGeo, a.glassMat);
      cabin.position.set(0, isSuv ? 1.38 : 1.18, isSuv ? -0.22 : -0.15);
      bodyTiltGroup.add(cabin);

      const bumperF = new THREE.Mesh(a.bumperGeo, a.darkTrimMat);
      bumperF.position.set(0, 0.36, halfLength - 0.02);
      const bumperR = new THREE.Mesh(a.bumperGeo, a.darkTrimMat);
      bumperR.position.set(0, 0.36, -halfLength + 0.02);
      bodyTiltGroup.add(bumperF, bumperR);

      [-0.64, 0.64].forEach((lx) => {
        const hl = new THREE.Mesh(a.lightGeo, headMat);
        hl.position.set(lx, isSuv ? 0.76 : 0.68, halfLength - 0.01);
        const tl = new THREE.Mesh(a.lightGeo, tailMat);
        tl.position.set(lx, isSuv ? 0.82 : 0.72, -halfLength + 0.01);
        bodyTiltGroup.add(hl, tl);
      });

      const lInd = new THREE.Mesh(a.indGeo, leftIndMat);
      lInd.position.set(halfWidth - 0.1, isSuv ? 0.76 : 0.68, halfLength - 0.01);
      const lIndR = new THREE.Mesh(a.indGeo, leftIndMat);
      lIndR.position.set(halfWidth - 0.1, isSuv ? 0.82 : 0.72, -halfLength + 0.01);
      const rInd = new THREE.Mesh(a.indGeo, rightIndMat);
      rInd.position.set(-halfWidth + 0.1, isSuv ? 0.76 : 0.68, halfLength - 0.01);
      const rIndR = new THREE.Mesh(a.indGeo, rightIndMat);
      rIndR.position.set(-halfWidth + 0.1, isSuv ? 0.82 : 0.72, -halfLength + 0.01);
      bodyTiltGroup.add(lInd, lIndR, rInd, rIndR);

      [
        [halfWidth - 0.06, 0.34, 1.38],
        [-halfWidth + 0.06, 0.34, 1.38],
        [halfWidth - 0.06, 0.34, -1.38],
        [-halfWidth + 0.06, 0.34, -1.38],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(a.wheelGeo, a.tireMat);
        w.position.set(wx, wy, wz);
        bodyTiltGroup.add(w);
        wheels.push(w);
      });
    }

    return {
      group,
      bodyTiltGroup,
      headMat,
      tailMat,
      leftIndMat,
      rightIndMat,
      wheels,
      halfWidth,
      halfLength,
      wheelRadius,
      localDisposables: [bodyMat, headMat, tailMat, leftIndMat, rightIndMat],
    };
  }

  public setTrafficDensity(density: TrafficDensity, mobileOptimized = false) {
    this.density = density;
    this.mobileOptimized = mobileOptimized;
    this.applyDensityCount();
  }

  private applyDensityCount() {
    if (this.density === 'off') {
      this.activeCount = 0;
    } else if (this.density === 'low') {
      this.activeCount = this.mobileOptimized ? 12 : 16;
    } else if (this.density === 'medium') {
      this.activeCount = this.mobileOptimized ? 22 : 32;
    } else {
      this.activeCount = this.mobileOptimized ? 32 : MAX_TRAFFIC_POOL;
    }

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      car.active = i < this.activeCount;
      if (!car.active) {
        car.mesh.visible = false;
      } else if (this.visible) {
        car.mesh.visible = true;
      }
    }
  }

  public addParkedVehicle(
    id: string,
    carSpecId: string,
    label: string,
    vehicleType: 'car' | 'motorcycle',
    source: 'owned' | 'parked',
    x: number,
    z: number,
    yaw: number,
    paintHex: string
  ) {
    const colorNum = new THREE.Color(paintHex).getHex();
    const built = this.buildVehicleGroup(vehicleType, colorNum);
    const y = getGroundHeight(x, z);
    built.group.position.set(x, y, z);
    built.group.rotation.y = yaw;
    this.root.add(built.group);
    this.parked.push({
      id,
      carSpecId,
      label,
      vehicleType,
      source,
      paintHex,
      x,
      y,
      z,
      yaw,
      mesh: built.group,
      customDisposables: built.localDisposables,
    });
  }

  public removeParkedOwned() {
    for (let i = this.parked.length - 1; i >= 0; i--) {
      if (this.parked[i].source === 'owned') {
        const p = this.parked.splice(i, 1)[0];
        this.root.remove(p.mesh);
        p.customDisposables.forEach((d) => d.dispose());
      }
    }
  }

  public getParkedPositions(): Array<{ x: number; z: number; vehicleType: 'car' | 'motorcycle' }> {
    return this.parked.map((p) => ({ x: p.x, z: p.z, vehicleType: p.vehicleType }));
  }

  public findNearestEnterable(x: number, z: number, maxDist = 4.6): EnterableVehicle | null {
    let best: EnterableVehicle | null = null;
    let bestD = maxDist;

    for (let i = 0; i < this.parked.length; i++) {
      const p = this.parked[i];
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = {
          id: p.id,
          carSpecId: p.carSpecId,
          label: p.label,
          vehicleType: p.vehicleType,
          source: p.source,
          occupied: false,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          paintHex: p.paintHex,
        };
      }
    }

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!c.active || !c.hijackable) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) {
        bestD = d;
        best = {
          id: c.id,
          carSpecId: c.carSpecId,
          label: c.label,
          vehicleType: c.vehicleType,
          source: 'traffic',
          occupied: true,
          x: c.x,
          y: c.y,
          z: c.z,
          yaw: c.yaw,
          paintHex: c.paintHex,
        };
      }
    }
    return best;
  }

  public takeVehicle(id: string): EnterableVehicle | null {
    const parkedIdx = this.parked.findIndex((p) => p.id === id);
    if (parkedIdx >= 0) {
      const p = this.parked.splice(parkedIdx, 1)[0];
      this.root.remove(p.mesh);
      p.customDisposables.forEach((d) => d.dispose());
      return {
        id: p.id,
        carSpecId: p.carSpecId,
        label: p.label,
        vehicleType: p.vehicleType,
        source: p.source,
        occupied: false,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        paintHex: p.paintHex,
      };
    }

    const trafficCar = this.cars.find((c) => c.id === id && c.active);
    if (trafficCar) {
      const snap: EnterableVehicle = {
        id: trafficCar.id,
        carSpecId: trafficCar.carSpecId,
        label: trafficCar.label,
        vehicleType: trafficCar.vehicleType,
        source: 'traffic',
        occupied: true,
        x: trafficCar.x,
        y: trafficCar.y,
        z: trafficCar.z,
        yaw: trafficCar.yaw,
        paintHex: trafficCar.paintHex,
      };
      // Respawn this traffic agent far along its spline so ambient traffic stays populated
      trafficCar.pendingTurn = null;
      trafficCar.turnSignal = 'none';
      trafficCar.t = (trafficCar.t + 0.5) % 1;
      trafficCar.currentSpeedMs = trafficCar.baseSpeedMs * 0.7;
      this.syncCarPose(trafficCar, 0, 0);
      return snap;
    }

    return null;
  }

  public notifyCollisionImpact(carIndex: number, impactSpeedMs: number) {
    const car = this.cars[carIndex];
    if (!car || !car.active) return;
    car.currentSpeedMs = Math.max(0, car.currentSpeedMs * 0.25);
    car.braking = true;
    car.blockedTimer = Math.max(car.blockedTimer, 1.2);
    if (impactSpeedMs > 3.5 && car.hornCooldown <= 0) {
      car.pendingCollisionHorn = true;
    }
  }

  private computeRightHandPointOnSpline(
    splineIdx: number,
    t: number,
    dir: 1 | -1,
    laneOffset: number
  ): { x: number; z: number; yaw: number; tx: number; tz: number } {
    const sp = this.splines[splineIdx];
    const clampedT = sp.closed ? ((t % 1) + 1) % 1 : Math.max(0.002, Math.min(0.998, t));
    sp.curve.getPointAt(clampedT, this._pt2);
    sp.curve.getTangentAt(clampedT, this._tan2).normalize();
    const tx = this._tan2.x * dir;
    const tz = this._tan2.z * dir;
    const yaw = Math.atan2(tx, tz);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    return {
      x: this._pt2.x - rx * laneOffset,
      z: this._pt2.z - rz * laneOffset,
      yaw,
      tx,
      tz,
    };
  }

  private tryInitiateIntersectionTurn(car: TrafficCar) {
    if (car.pendingTurn || car.turnCooldown > 0) return;
    const sp = this.splines[car.splineIdx];
    const conns = this.connectionsBySpline[car.splineIdx];
    if (!conns || conns.length === 0) return;

    for (let i = 0; i < conns.length; i++) {
      const c = conns[i];
      // Longitudinal parameter distance ahead along vehicle travel direction
      let dtAhead = (c.fromT - car.t) * car.direction;
      if (sp.closed && dtAhead < -0.5) dtAhead += 1;
      if (sp.closed && dtAhead > 0.5) dtAhead -= 1;

      const distAhead = dtAhead * sp.length;
      if (distAhead < 10.5 || distAhead > 21) continue;

      const targetSp = this.splines[c.toSplineIdx];
      if (!targetSp.allowBusTruck && (car.vehicleClass === 'bus' || car.vehicleClass === 'truck')) {
        continue;
      }

      // Deterministic pseudo-random gate so ~34% of vehicles turn cleanly at junctions
      const turnChance = car.vehicleClass === 'bus' ? 0.24 : 0.36;
      if (Math.random() > turnChance) {
        car.turnCooldown = 2.6;
        return;
      }

      // Current forward vector
      const fx = Math.sin(car.yaw);
      const fz = Math.cos(car.yaw);

      // Evaluate target spline tangent to decide outgoing direction
      targetSp.curve.getTangentAt(c.toT, this._tan2).normalize();
      const crossTurn = fx * this._tan2.z - fz * this._tan2.x; // > 0 means +1 tangent is to the left
      let chosenDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;

      // Never pick an endpoint direction on an open road that immediately dead-ends
      if (!targetSp.closed) {
        if (c.toT < 0.08) chosenDir = 1;
        else if (c.toT > 0.92) chosenDir = -1;
      }

      const finalCross = crossTurn * chosenDir;
      const turnSide: 'left' | 'right' = finalCross >= 0 ? 'left' : 'right';

      // Target exit T on destination spline ~14m past intersection center
      const exitOffsetT = (14.5 / targetSp.length) * chosenDir;
      const targetT = targetSp.closed
        ? ((c.toT + exitOffsetT) % 1 + 1) % 1
        : Math.max(0.03, Math.min(0.97, c.toT + exitOffsetT));
      const targetLaneIdx =
        targetSp.lanes.length > 1
          ? car.vehicleClass === 'bus' || car.vehicleClass === 'truck'
            ? 1
            : Math.min(car.laneIdx, targetSp.lanes.length - 1)
          : 0;
      const targetLaneOff = targetSp.lanes[targetLaneIdx];

      const endPose = this.computeRightHandPointOnSpline(
        c.toSplineIdx,
        targetT,
        chosenDir,
        targetLaneOff
      );

      // Control point near the intersection corner tangent
      const chord = Math.hypot(endPose.x - car.x, endPose.z - car.z);
      const ctrlDist = Math.max(6, Math.min(14, chord * 0.48));
      const ctrlX = car.x + fx * ctrlDist;
      const ctrlZ = car.z + fz * ctrlDist;
      const arcLength = Math.max(12, chord * 1.18);

      car.pendingTurn = {
        targetSplineIdx: c.toSplineIdx,
        targetT,
        targetDir: chosenDir,
        targetLaneIdx,
        startX: car.x,
        startZ: car.z,
        ctrlX,
        ctrlZ,
        endX: endPose.x,
        endZ: endPose.z,
        progress: 0,
        arcLength,
        turnSide,
      };
      car.turnSignal = turnSide;
      car.turnCooldown = 4.5;
      return;
    }
  }

  private syncCarPose(car: TrafficCar, stepDist: number, dt: number, detailActive = true) {
    const sp = this.splines[car.splineIdx];
    const desiredLaneOff = sp.lanes[Math.min(car.laneIdx, sp.lanes.length - 1)];
    if (dt > 0) {
      car.currentLaneOffset +=
        (desiredLaneOff - car.currentLaneOffset) * (1 - Math.exp(-3.4 * dt));
    } else {
      car.currentLaneOffset = desiredLaneOff;
    }

    const prevYaw = car.yaw;

    if (car.pendingTurn) {
      const tr = car.pendingTurn;
      const u = Math.min(1, tr.progress);
      const omt = 1 - u;
      // Quadratic Bézier position
      car.x = omt * omt * tr.startX + 2 * omt * u * tr.ctrlX + u * u * tr.endX;
      car.z = omt * omt * tr.startZ + 2 * omt * u * tr.ctrlZ + u * u * tr.endZ;
      // Analytical tangent for smooth yaw
      const dux = 2 * omt * (tr.ctrlX - tr.startX) + 2 * u * (tr.endX - tr.ctrlX);
      const duz = 2 * omt * (tr.ctrlZ - tr.startZ) + 2 * u * (tr.endZ - tr.ctrlZ);
      if (dux * dux + duz * duz > 1e-4) {
        car.yaw = Math.atan2(dux, duz);
      }
      car.y = getGroundHeight(car.x, car.z) + getRoadSurfaceElevationOffset(sp.id);
    } else {
      sp.curve.getPointAt(car.t, this._pt);
      sp.curve.getTangentAt(car.t, this._tan).normalize();

      const dir = car.direction;
      const tx = this._tan.x * dir;
      const tz = this._tan.z * dir;
      const yaw = Math.atan2(tx, tz);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);

      car.x = this._pt.x - rx * car.currentLaneOffset;
      car.z = this._pt.z - rz * car.currentLaneOffset;
      car.y = getGroundHeight(car.x, car.z) + getRoadSurfaceElevationOffset(sp.id);
      car.yaw = yaw;
    }

    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    car.vx = fx * car.currentSpeedMs;
    car.vz = fz * car.currentSpeedMs;

    if (!detailActive) return;

    car.mesh.position.set(car.x, car.y, car.z);
    car.mesh.rotation.y = car.yaw;

    // Motorcycle corner lean & car subtle brake pitch
    if (dt > 0) {
      let yawDelta = car.yaw - prevYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      const yawRate = yawDelta / dt;
      if (car.vehicleClass === 'motorcycle') {
        const targetLean = Math.max(-0.42, Math.min(0.42, -yawRate * 0.28 * Math.min(1, car.currentSpeedMs / 10)));
        car.leanRad += (targetLean - car.leanRad) * (1 - Math.exp(-8 * dt));
        car.bodyTiltGroup.rotation.z = car.leanRad;
      } else {
        const pitchTarget = car.braking && car.currentSpeedMs > 1 ? 0.025 : 0;
        car.bodyTiltGroup.rotation.x += (pitchTarget - car.bodyTiltGroup.rotation.x) * (1 - Math.exp(-7 * dt));
      }
    }

    if (stepDist !== 0) {
      const wheelSpin = stepDist / car.wheelRadius;
      for (let i = 0; i < car.wheels.length; i++) {
        car.wheels[i].rotation.x += wheelSpin;
      }
    }
  }

  public setEnabled(enabled: boolean) {
    this.visible = enabled;
    this.root.visible = enabled && !this.renderCulled;
  }

  private compileVisBackup: { root: boolean; cars: boolean[]; parked: boolean[] } | null = null;

  public setRenderCulled(culled: boolean) {
    if (this.renderCulled === culled) return;
    this.renderCulled = culled;
    this.root.visible = this.visible && !culled;
  }

  public setAllVisibleForCompile(force: boolean) {
    if (force) {
      if (!this.compileVisBackup) {
        this.compileVisBackup = {
          root: this.root.visible,
          cars: this.cars.map((c) => c.mesh.visible),
          parked: this.parked.map((p) => p.mesh.visible),
        };
      }
      this.root.visible = true;
      for (let i = 0; i < this.cars.length; i++) {
        this.cars[i].mesh.visible = true;
      }
      for (let i = 0; i < this.parked.length; i++) {
        this.parked[i].mesh.visible = true;
      }
    } else if (this.compileVisBackup) {
      const b = this.compileVisBackup;
      this.root.visible = b.root;
      for (let i = 0; i < this.cars.length; i++) {
        this.cars[i].mesh.visible = b.cars[i] ?? false;
      }
      for (let i = 0; i < this.parked.length; i++) {
        this.parked[i].mesh.visible = b.parked[i] ?? true;
      }
      this.compileVisBackup = null;
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    headlightsOn: boolean,
    nsSignalGreenOrOptions: boolean | TrafficUpdateOptions = true
  ): TrafficCarTelemetry[] {
    if (!this.visible || this.renderCulled || this.activeCount === 0) {
      this.outputPositions.length = 0;
      return this.outputPositions;
    }

    const opts: TrafficUpdateOptions =
      typeof nsSignalGreenOrOptions === 'boolean' ? {} : nsSignalGreenOrOptions;
    const legacyNsGreen =
      typeof nsSignalGreenOrOptions === 'boolean' ? nsSignalGreenOrOptions : true;

    const signalState = opts.signalState;
    const policePositions = opts.policePositions;
    const roadblockPositions = opts.roadblockPositions;
    const playerVx = opts.playerVx ?? 0;
    const playerVz = opts.playerVz ?? 0;
    const isPlayerDriving = opts.isPlayerDriving ?? true;
    const onHorn = opts.onHorn;

    const maxRenderDistSq = this.mobileOptimized ? 230 * 230 : 295 * 295;
    const detailDistSq = this.mobileOptimized ? 140 * 140 : 210 * 210;

    this.outputPositions.length = 0;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (!car.active) continue;

      const sp = this.splines[car.splineIdx];
      if (car.hornCooldown > 0) car.hornCooldown = Math.max(0, car.hornCooldown - dt);
      if (car.turnCooldown > 0) car.turnCooldown = Math.max(0, car.turnCooldown - dt);
      if (car.laneChangeCooldown > 0) car.laneChangeCooldown = Math.max(0, car.laneChangeCooldown - dt);

      const pdxPlayer = playerX - car.x;
      const pdzPlayer = playerZ - car.z;
      const distPlayerSq = pdxPlayer * pdxPlayer + pdzPlayer * pdzPlayer;

      // Far vehicles skip detailed scans & mesh updates on Android/mobile for smooth FPS
      if (distPlayerSq > maxRenderDistSq) {
        if (car.mesh.visible) car.mesh.visible = false;
        const cruiseStep = car.baseSpeedMs * 0.85 * dt;
        if (car.pendingTurn) {
          car.pendingTurn.progress += cruiseStep / car.pendingTurn.arcLength;
          if (car.pendingTurn.progress >= 1) {
            car.splineIdx = car.pendingTurn.targetSplineIdx;
            car.t = car.pendingTurn.targetT;
            car.direction = car.pendingTurn.targetDir;
            car.laneIdx = car.pendingTurn.targetLaneIdx;
            car.currentLaneOffset = this.splines[car.splineIdx].lanes[car.laneIdx];
            car.pendingTurn = null;
            car.turnSignal = 'none';
          }
        } else {
          car.t += (cruiseStep / sp.length) * car.direction;
          if (sp.closed) {
            car.t = ((car.t % 1) + 1) % 1;
          } else if (car.t >= 0.985) {
            car.t = 0.985;
            car.direction = -1;
          } else if (car.t <= 0.015) {
            car.t = 0.015;
            car.direction = 1;
          }
        }
        this.syncCarPose(car, 0, 0, false);
        continue;
      }

      if (!car.mesh.visible) car.mesh.visible = true;
      const detailActive = distPlayerSq < detailDistSq;

      const fx = Math.sin(car.yaw);
      const fz = Math.cos(car.yaw);

      // Slow down moderately while cornering through an intersection turn arc
      let desiredSpeed = car.pendingTurn
        ? Math.min(car.baseSpeedMs, car.vehicleClass === 'bus' ? 6.8 : 8.4)
        : car.baseSpeedMs;
      let braking = false;
      let blockedReason: 'signal' | 'traffic' | 'player' | null = null;

      // 1. TRAFFIC LIGHTS & SIGNALS AT ALL 5 CITY INTERSECTIONS
      if (!car.pendingTurn) {
        if (signalState) {
          const isNsApproach = Math.abs(fz) >= Math.abs(fx);
          const isGreen = isNsApproach
            ? signalState.phase === 'ns_green'
            : signalState.phase === 'ew_green';
          const isAmber = isNsApproach
            ? signalState.phase === 'ns_amber'
            : signalState.phase === 'ew_amber';

          if (!isGreen) {
            for (let k = 0; k < signalState.intersections.length; k++) {
              const inter = signalState.intersections[k];
              const ix = inter.x - car.x;
              const iz = inter.z - car.z;
              const fwdToInter = ix * fx + iz * fz;
              const latToInter = Math.abs(ix * fz - iz * fx);
              const stopDistFromCenter = (isNsApproach ? inter.halfWidthNs : inter.halfWidthEw) + 1.9;
              const bumperDistToLine = fwdToInter - stopDistFromCenter - car.halfLength;

              if (latToInter < 10.5 && fwdToInter > stopDistFromCenter - 1.5 && fwdToInter < 40) {
                // On amber, only brake if we can comfortably stop before entering intersection
                if (isAmber && bumperDistToLine < 2.2) continue;
                if (bumperDistToLine <= 1.2) {
                  desiredSpeed = 0;
                  braking = true;
                  blockedReason = 'signal';
                } else {
                  const approachCap = Math.min(desiredSpeed, Math.max(0.8, bumperDistToLine * 0.92));
                  if (approachCap < desiredSpeed) {
                    desiredSpeed = approachCap;
                    braking = true;
                    if (desiredSpeed < 2.5) blockedReason = 'signal';
                  }
                }
                break;
              }
            }
          }
        } else if ((sp.id === 'metro_ns' && !legacyNsGreen) || (sp.id === 'metro_ew' && legacyNsGreen)) {
          const toCenterFwd = -car.x * fx - car.z * fz;
          const distCenter = Math.hypot(car.x, car.z);
          if (toCenterFwd > 8 && distCenter < 34) {
            desiredSpeed = 0;
            braking = true;
            blockedReason = 'signal';
          }
        }
      }

      // Trigger intersection turning if cruising toward a junction and not held at red stop line
      if (blockedReason !== 'signal') {
        this.tryInitiateIntersectionTurn(car);
      }

      // 2. PLAYER VEHICLE / PEDESTRIAN COLLISION AVOIDANCE
      const pForward = pdxPlayer * fx + pdzPlayer * fz;
      const pSide = Math.abs(pdxPlayer * fz - pdzPlayer * fx);
      const playerLateralClear = car.halfWidth + (isPlayerDriving ? 1.45 : 0.85);
      const stopDistPlayer = car.halfLength + (isPlayerDriving ? 4.4 : 2.8);
      if (pForward > 0 && pForward < 26 + car.halfLength && pSide < playerLateralClear) {
        const pFwdVel = playerVx * fx + playerVz * fz;
        if (pForward < stopDistPlayer) {
          desiredSpeed = 0;
          braking = true;
          blockedReason = 'player';
        } else {
          const cap = Math.max(0, Math.min(desiredSpeed, Math.max(0, pFwdVel * 0.9) + (pForward - stopDistPlayer) * 0.75));
          if (cap < desiredSpeed) {
            desiredSpeed = cap;
            braking = true;
            if (pForward < stopDistPlayer + 5) blockedReason = 'player';
          }
        }
      }

      // 3. POLICE ROADBLOCKS & PURSUIT YIELD
      if (roadblockPositions && roadblockPositions.length > 0) {
        for (let r = 0; r < roadblockPositions.length; r++) {
          const rb = roadblockPositions[r];
          const rdx = rb.x - car.x;
          const rdz = rb.z - car.z;
          const rFwd = rdx * fx + rdz * fz;
          const rLat = Math.abs(rdx * fz - rdz * fx);
          if (rFwd > 0 && rFwd < 28 && rLat < 9.5) {
            desiredSpeed = rFwd < 12 ? 0 : Math.min(desiredSpeed, 4);
            braking = true;
          }
        }
      }
      if (policePositions && policePositions.length > 0) {
        for (let p = 0; p < policePositions.length; p++) {
          const pol = policePositions[p];
          const polDx = pol.x - car.x;
          const polDz = pol.z - car.z;
          const polDistSq = polDx * polDx + polDz * polDz;
          if (polDistSq < 26 * 26) {
            const polFwd = polDx * fx + polDz * fz;
            const polLat = Math.abs(polDx * fz - polDz * fx);
            if (polFwd > 0 && polFwd < 22 && polLat < car.halfWidth + 1.55) {
              desiredSpeed = polFwd < car.halfLength + 4.5 ? 0 : Math.min(desiredSpeed, 5.5);
              braking = true;
            }
          }
        }
      }

      // 4. INTER-TRAFFIC COLLISION AVOIDANCE & INTERSECTION CONGESTION QUEUES
      let slowLeadAhead = false;
      for (let j = 0; j < this.cars.length; j++) {
        if (i === j) continue;
        const other = this.cars[j];
        if (!other.active) continue;

        const dx = other.x - car.x;
        const dz = other.z - car.z;
        // Fast bounding reject
        if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue;

        const fwd = dx * fx + dz * fz;
        if (fwd <= 0) continue;

        const lat = Math.abs(dx * fz - dz * fx);
        const headingDot = fx * Math.sin(other.yaw) + fz * Math.cos(other.yaw);

        const sameLaneThreshold = car.halfWidth + other.halfWidth + 0.45;
        const safeStopGap = car.halfLength + other.halfLength + 1.85;
        const lookAhead = safeStopGap + 18;

        if (headingDot > 0.65) {
          // Same-direction traffic in lane -> smooth queue spacing & speed matching
          if (lat < sameLaneThreshold && fwd < lookAhead) {
            const gap = fwd - (car.halfLength + other.halfLength);
            if (gap <= 2.15) {
              desiredSpeed = 0;
              braking = true;
              blockedReason = blockedReason || 'traffic';
            } else {
              const followCap = Math.max(
                0,
                other.currentSpeedMs * 0.92 + (gap - 2.15) * 0.85
              );
              if (followCap < desiredSpeed) {
                desiredSpeed = followCap;
                if (followCap < car.baseSpeedMs * 0.72) {
                  braking = true;
                  slowLeadAhead = true;
                  if (other.currentSpeedMs < 2.2) blockedReason = blockedReason || 'traffic';
                }
              }
            }
          }
        } else if (headingDot > -0.55) {
          // Cross-traffic inside junctions -> yield right-of-way cleanly
          if (lat < car.halfWidth + other.halfLength + 1.2 && fwd < car.halfLength + other.halfWidth + 8.5) {
            const yieldSpeed = fwd < car.halfLength + 4.5 ? 0 : 3.2;
            if (yieldSpeed < desiredSpeed) {
              desiredSpeed = yieldSpeed;
              braking = true;
              blockedReason = blockedReason || 'traffic';
            }
          }
        }
      }

      // 5. MULTI-LANE OVERTAKING WHEN STUCK BEHIND SLOW BUS/TRUCK ON 2-LANE ROADS
      if (
        slowLeadAhead &&
        !car.pendingTurn &&
        sp.lanes.length > 1 &&
        car.laneChangeCooldown <= 0 &&
        car.vehicleClass !== 'bus' &&
        blockedReason !== 'signal'
      ) {
        const nextLaneIdx = car.laneIdx === 0 ? 1 : 0;
        const nextOffset = sp.lanes[nextLaneIdx];
        const rx = Math.cos(car.yaw);
        const rz = -Math.sin(car.yaw);
        const testX = car.x - rx * (nextOffset - car.currentLaneOffset);
        const testZ = car.z - rz * (nextOffset - car.currentLaneOffset);
        let laneClear = true;
        for (let j = 0; j < this.cars.length; j++) {
          if (i === j || !this.cars[j].active) continue;
          const o = this.cars[j];
          const odx = o.x - testX;
          const odz = o.z - testZ;
          if (Math.hypot(odx, odz) < car.halfLength + o.halfLength + 7.5) {
            laneClear = false;
            break;
          }
        }
        if (laneClear) {
          car.laneIdx = nextLaneIdx;
          car.laneChangeCooldown = 6.5;
          car.turnSignal = nextLaneIdx === 0 ? 'left' : 'right';
          car.turnSignalTimer = 1.4;
        }
      }

      // 6. REALISTIC ACCELERATION, BRAKING & IMPATIENT JAM HORN TRIGGERS
      const accelRate = braking ? (car.vehicleClass === 'bus' ? 5.6 : 7.8) : car.vehicleClass === 'bus' || car.vehicleClass === 'truck' ? 2.2 : 3.4;
      car.currentSpeedMs += (desiredSpeed - car.currentSpeedMs) * (1 - Math.exp(-accelRate * dt));
      if (desiredSpeed === 0 && car.currentSpeedMs < 0.18) car.currentSpeedMs = 0;
      car.braking = braking || (desiredSpeed < car.baseSpeedMs * 0.5 && car.currentSpeedMs > 0.4);

      if (car.pendingCollisionHorn) {
        car.pendingCollisionHorn = false;
        if (car.hornCooldown <= 0) {
          car.hornCooldown = 5.5;
          if (onHorn && distPlayerSq < 92 * 92) {
            onHorn(car.vehicleClass, Math.sqrt(distPlayerSq), 'blast');
          }
        }
      } else if (car.currentSpeedMs < 1.2 && (blockedReason === 'traffic' || blockedReason === 'player')) {
        car.blockedTimer += dt;
        const triggerThreshold = blockedReason === 'player' ? 0.95 : 2.8;
        if (car.blockedTimer > triggerThreshold && car.hornCooldown <= 0) {
          car.hornCooldown = blockedReason === 'player' ? 4.5 : 8.5 + Math.random() * 4.5;
          car.blockedTimer = 0;
          if (onHorn && distPlayerSq < 92 * 92) {
            const distM = Math.sqrt(distPlayerSq);
            const pattern =
              blockedReason === 'player'
                ? 'double'
                : car.vehicleClass === 'truck'
                ? 'blast'
                : 'tap';
            onHorn(car.vehicleClass, distM, pattern);
          }
        }
      } else {
        car.blockedTimer = Math.max(0, car.blockedTimer - dt * 2);
      }

      // 7. ADVANCE SPLINE OR INTERSECTION TURN ARC
      const stepDist = car.currentSpeedMs * dt;
      if (car.pendingTurn) {
        car.pendingTurn.progress += stepDist / car.pendingTurn.arcLength;
        if (car.pendingTurn.progress >= 1) {
          car.splineIdx = car.pendingTurn.targetSplineIdx;
          car.t = car.pendingTurn.targetT;
          car.direction = car.pendingTurn.targetDir;
          car.laneIdx = car.pendingTurn.targetLaneIdx;
          car.currentLaneOffset = this.splines[car.splineIdx].lanes[car.laneIdx];
          car.pendingTurn = null;
          car.turnSignal = 'none';
        }
      } else {
        const dtParam = (stepDist / sp.length) * car.direction;
        car.t += dtParam;

        if (sp.closed) {
          car.t = ((car.t % 1) + 1) % 1;
        } else {
          if (car.t >= 0.99) {
            car.t = 0.99;
            car.direction = -1;
          } else if (car.t <= 0.01) {
            car.t = 0.01;
            car.direction = 1;
          }
        }
      }

      this.syncCarPose(car, stepDist, dt, detailActive);

      // Headlights, brake lights & blinking turn indicators
      if (detailActive) {
        car.headMat.emissiveIntensity = headlightsOn ? 2.4 : 0.45;
        car.tailMat.emissiveIntensity = car.braking ? 2.8 : headlightsOn ? 0.9 : 0.32;

        if (car.turnSignalTimer > 0) {
          car.turnSignalTimer -= dt;
          if (car.turnSignalTimer <= 0 && !car.pendingTurn) {
            car.turnSignal = 'none';
          }
        }
        const blinkOn = car.turnSignal !== 'none' && Math.floor(performance.now() * 0.004) % 2 === 0;
        car.leftIndMat.emissiveIntensity = car.turnSignal === 'left' && blinkOn ? 2.8 : 0.08;
        car.rightIndMat.emissiveIntensity = car.turnSignal === 'right' && blinkOn ? 2.8 : 0.08;
      }

      this.outputPositions.push({
        x: car.x,
        z: car.z,
        vx: car.vx,
        vz: car.vz,
        halfWidth: car.halfWidth,
        halfLength: car.halfLength,
        mass: car.mass,
        vehicleClass: car.vehicleClass,
        carIndex: i,
      });
    }

    return this.outputPositions;
  }

  public getActiveVehicleStats(): {
    activeTraffic: number;
    visibleTraffic: number;
    parkedCount: number;
  } {
    if (!this.visible || this.renderCulled) {
      return { activeTraffic: this.activeCount, visibleTraffic: 0, parkedCount: 0 };
    }
    let visibleTraffic = 0;
    for (let i = 0; i < this.cars.length; i++) {
      if (this.cars[i].active && this.cars[i].mesh.visible) visibleTraffic++;
    }
    let parkedCount = 0;
    for (let i = 0; i < this.parked.length; i++) {
      if (this.parked[i].mesh.visible) parkedCount++;
    }
    return {
      activeTraffic: this.activeCount,
      visibleTraffic,
      parkedCount,
    };
  }

  public dispose() {
    this.parked.forEach((p) => {
      this.root.remove(p.mesh);
      p.customDisposables.forEach((d) => d.dispose());
    });
    this.parked = [];
    this.root.parent?.remove(this.root);
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
