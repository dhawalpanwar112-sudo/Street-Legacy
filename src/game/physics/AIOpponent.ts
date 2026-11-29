import * as THREE from 'three';
import { CAR_CATALOG, createDefaultCustomization } from '../data/cars';
import { AIDifficulty, CarCustomization, CarSpec, WeatherType } from '../types';
import { StaticCollider, VehiclePhysics } from './VehiclePhysics';

interface SplineSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  dist: number;
  curvature: number;
}

interface CachedTrackSpline {
  samples: SplineSample[];
  totalLength: number;
  isLoop: boolean;
}

const trackSplineCache = new WeakMap<Array<{ x: number; z: number }>, CachedTrackSpline>();

function getTrackSpline(
  waypoints: Array<{ x: number; z: number }>,
  isLoop: boolean
): CachedTrackSpline {
  const existing = trackSplineCache.get(waypoints);
  if (existing && existing.isLoop === isLoop) return existing;

  const pts = waypoints.map((w) => new THREE.Vector3(w.x, 0, w.z));
  const curve = new THREE.CatmullRomCurve3(pts, isLoop, 'catmullrom', 0.35);
  const rawLen = Math.max(100, curve.getLength());
  const sampleCount = Math.min(360, Math.max(48, Math.round(rawLen / 14)));
  const samples: SplineSample[] = [];
  let accum = 0;
  let prevX = 0;
  let prevZ = 0;

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    if (i > 0) {
      accum += Math.hypot(p.x - prevX, p.z - prevZ);
    }
    prevX = p.x;
    prevZ = p.z;
    samples.push({
      x: p.x,
      z: p.z,
      tx: tan.x,
      tz: tan.z,
      dist: accum,
      curvature: 0,
    });
  }

  // Estimate local curvature using tangent delta across +-2 samples
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const prevIdx = isLoop ? (i - 2 + n) % n : Math.max(0, i - 2);
    const nextIdx = isLoop ? (i + 2) % n : Math.min(n - 1, i + 2);
    const a = samples[prevIdx];
    const b = samples[nextIdx];
    const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.tz * b.tz));
    const angle = Math.acos(dot);
    const segLen = Math.max(8, Math.hypot(b.x - a.x, b.z - a.z));
    samples[i].curvature = angle / segLen;
  }

  const built: CachedTrackSpline = {
    samples,
    totalLength: Math.max(1, accum),
    isLoop,
  };
  trackSplineCache.set(waypoints, built);
  return built;
}

export class AIOpponent {
  public id: string;
  public name: string;
  public car: CarSpec;
  public custom: CarCustomization;
  public physics: VehiclePhysics;
  public waypointIdx = 0;
  public lap = 1;
  public finished = false;
  public finishTime = 0;
  public totalProgress = 0;
  public lastBrakeInput = 0;
  public lastSteerInput = 0;
  private laneOffset: number;
  private skillFactor: number;
  private cornerSkill: number;
  private smoothSteer = 0;
  private splineCursor = 0;
  private stuckTimer = 0;

  constructor(
    id: string,
    name: string,
    carIndex: number,
    paintHex: string,
    laneOffset: number,
    difficulty: AIDifficulty
  ) {
    this.id = id;
    this.name = name;
    this.car = CAR_CATALOG[carIndex % CAR_CATALOG.length];
    this.custom = {
      ...createDefaultCustomization(this.car),
      paintColor: paintHex,
      engineLevel: difficulty === 'hard' ? 2 : difficulty === 'medium' ? 1 : 0,
      brakesLevel: difficulty === 'hard' ? 2 : 1,
      suspensionLevel: difficulty === 'hard' ? 2 : 1,
    };
    this.physics = new VehiclePhysics(this.car, this.custom);
    this.laneOffset = laneOffset;
    this.skillFactor = difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.9 : 0.78;
    this.cornerSkill = difficulty === 'hard' ? 1.02 : difficulty === 'medium' ? 0.9 : 0.78;
  }

  public resetToTrack(
    waypoints: Array<{ x: number; z: number }>,
    startIndex: number,
    lateralOffset: number,
    backOffset: number
  ) {
    const p0 = waypoints[startIndex % waypoints.length];
    const p1 = waypoints[(startIndex + 1) % waypoints.length];
    const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    this.physics.reset(
      p0.x - fx * backOffset + rx * lateralOffset,
      p0.z - fz * backOffset + rz * lateralOffset,
      yaw
    );
    this.waypointIdx = (startIndex + 1) % waypoints.length;
    this.lap = 1;
    this.finished = false;
    this.finishTime = 0;
    this.totalProgress = 0;
    this.lastBrakeInput = 0;
    this.lastSteerInput = 0;
    this.smoothSteer = 0;
    this.splineCursor = 0;
    this.stuckTimer = 0;
  }

  public step(
    dt: number,
    waypoints: Array<{ x: number; z: number; width?: number }>,
    isLoop: boolean,
    totalLaps: number,
    weather: WeatherType,
    colliders: StaticCollider[],
    otherCars: Array<{ x: number; z: number }>,
    raceStarted: boolean,
    elapsedTime: number
  ) {
    if (!raceStarted) {
      this.lastBrakeInput = 1;
      this.lastSteerInput = 0;
      this.physics.step(
        dt,
        { throttle: 0, brake: 1, steer: 0, handbrake: true, nitro: false },
        weather,
        colliders
      );
      return;
    }

    const wp = waypoints[this.waypointIdx];
    const nextWp = waypoints[(this.waypointIdx + 1) % waypoints.length];
    const prevWp = waypoints[(this.waypointIdx - 1 + waypoints.length) % waypoints.length];

    // Check waypoint arrival OR clean plane crossing near checkpoint gate
    const distToWp = Math.hypot(wp.x - this.physics.x, wp.z - this.physics.z);
    const segDx = wp.x - prevWp.x;
    const segDz = wp.z - prevWp.z;
    const segLen = Math.max(1, Math.hypot(segDx, segDz));
    const passedGate =
      distToWp < 46 &&
      ((this.physics.x - wp.x) * segDx + (this.physics.z - wp.z) * segDz) / segLen > -6;
    const triggerRadius = Math.max(28, (wp.width || 22) * 1.35);

    if (distToWp < triggerRadius || passedGate) {
      if (isLoop) {
        if (this.waypointIdx === 0) {
          if (this.lap >= totalLaps) {
            if (!this.finished) {
              this.finished = true;
              this.finishTime = elapsedTime;
            }
          } else {
            this.lap++;
            this.waypointIdx = 1 % waypoints.length;
          }
        } else {
          this.waypointIdx = (this.waypointIdx + 1) % waypoints.length;
        }
      } else {
        if (this.waypointIdx < waypoints.length - 1) {
          this.waypointIdx++;
        } else if (!this.finished) {
          this.finished = true;
          this.finishTime = elapsedTime;
        }
      }
    }

    const lapStep = isLoop && this.waypointIdx === 0 ? waypoints.length : this.waypointIdx;
    this.totalProgress =
      (this.lap - 1) * waypoints.length + lapStep + Math.max(0, 1 - distToWp / 160);

    // Spline-guided look-ahead & corner speed prediction
    const spline = getTrackSpline(waypoints, isLoop);
    const samples = spline.samples;
    const n = samples.length;

    // Local search around splineCursor so we follow the racing line smoothly
    let bestIdx = this.splineCursor % n;
    let bestDistSq = Infinity;
    const searchWindow = 28;
    for (let offset = -4; offset <= searchWindow; offset++) {
      let idx = this.splineCursor + offset;
      if (isLoop) {
        idx = ((idx % n) + n) % n;
      } else {
        idx = Math.max(0, Math.min(n - 1, idx));
      }
      const s = samples[idx];
      const dSq = (s.x - this.physics.x) * (s.x - this.physics.x) + (s.z - this.physics.z) * (s.z - this.physics.z);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    this.splineCursor = bestIdx;

    const speedMs = Math.max(0, this.physics.speedKmh / 3.6);
    const lookSteps = Math.max(2, Math.min(7, Math.round((20 + speedMs * 0.62) / 14)));
    let targetIdx = bestIdx + lookSteps;
    if (isLoop) targetIdx %= n;
    else targetIdx = Math.min(n - 1, targetIdx);

    const lookSample = samples[targetIdx];
    const segYaw = Math.atan2(lookSample.tx, lookSample.tz);

    // Overtake & car avoidance lateral offset
    let avoidOffset = this.laneOffset;
    const fx = Math.sin(this.physics.yaw);
    const fz = Math.cos(this.physics.yaw);
    const rx = Math.cos(this.physics.yaw);
    const rz = -Math.sin(this.physics.yaw);

    for (let i = 0; i < otherCars.length; i++) {
      const oc = otherCars[i];
      const dx = oc.x - this.physics.x;
      const dz = oc.z - this.physics.z;
      const forwardDot = dx * fx + dz * fz;
      const d = Math.hypot(dx, dz);
      if (d > 0.2 && d < 18 && forwardDot > -2) {
        const side = dx * rx + dz * rz;
        avoidOffset += side >= 0 ? -4.2 : 4.2;
      }
    }
    const maxOffset = ((wp.width || 20) * 0.34);
    avoidOffset = Math.max(-maxOffset, Math.min(maxOffset, avoidOffset));

    // Blend spline look-ahead with direct next-waypoint pull near end of sprint
    const targetX = lookSample.x + Math.cos(segYaw) * avoidOffset;
    const targetZ = lookSample.z - Math.sin(segYaw) * avoidOffset;

    const desiredYaw = Math.atan2(targetX - this.physics.x, targetZ - this.physics.z);
    let angleDiff = desiredYaw - this.physics.yaw;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const rawSteer = Math.max(-1, Math.min(1, angleDiff * 2.2));
    this.smoothSteer += (rawSteer - this.smoothSteer) * (1 - Math.exp(-13 * dt));

    // Peak curvature over braking look-ahead distance
    const brakeWindowSteps = Math.max(4, Math.min(12, Math.round((32 + speedMs * 1.15) / 14)));
    let maxCurv = 0;
    for (let k = 1; k <= brakeWindowSteps; k++) {
      let cIdx = bestIdx + k;
      if (isLoop) cIdx %= n;
      else cIdx = Math.min(n - 1, cIdx);
      if (samples[cIdx].curvature > maxCurv) {
        maxCurv = samples[cIdx].curvature;
      }
    }

    const wetPenalty = weather === 'heavy_rain' ? 0.84 : weather === 'rain' ? 0.92 : 1.0;
    const offroadBonus = this.car.category === 'Off-Road' || this.car.category === 'SUV' ? 1.06 : 1.0;
    const curveRadius = maxCurv > 0.002 ? 1 / maxCurv : 500;
    const safeCornerKmh = Math.min(
      360,
      Math.max(66, Math.sqrt(curveRadius * 19.5) * 3.6 * this.cornerSkill * wetPenalty * offroadBonus)
    );

    // Stuck recovery if AI gets pinned against wall/barrier
    if (!this.finished && this.physics.speedKmh < 10) {
      this.stuckTimer += dt;
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
    }

    let throttle = this.skillFactor;
    let brake = 0;
    let steer = this.smoothSteer;

    if (this.finished) {
      throttle = 0.22;
      brake = this.physics.speedKmh > 110 ? 0.35 : 0;
    } else if (this.stuckTimer > 2.4) {
      // Brief reverse & turn recovery toward track
      throttle = 0;
      brake = 0.85;
      steer = -Math.sign(angleDiff || 1);
      if (this.stuckTimer > 3.6) {
        this.physics.reset(lookSample.x, lookSample.z, segYaw);
        this.stuckTimer = 0;
      }
    } else if (this.physics.speedKmh > safeCornerKmh * 1.06) {
      const excess = (this.physics.speedKmh - safeCornerKmh) / 48;
      brake = Math.min(0.88, Math.max(0.18, excess));
      throttle = 0.1;
    } else if (Math.abs(angleDiff) > 0.42 && this.physics.speedKmh > 125) {
      throttle = 0.45;
      brake = 0.35;
    } else if (this.physics.speedKmh < safeCornerKmh * 0.96) {
      throttle = this.skillFactor;
      brake = 0;
    } else {
      throttle = this.skillFactor * 0.82;
      brake = 0;
    }

    const nitro =
      !this.finished &&
      brake === 0 &&
      Math.abs(angleDiff) < 0.16 &&
      maxCurv < 0.008 &&
      this.physics.speedKmh > 95 &&
      this.skillFactor >= 0.88 &&
      Math.hypot(nextWp.x - wp.x, nextWp.z - wp.z) > 10;

    this.lastBrakeInput = brake;
    this.lastSteerInput = steer;

    this.physics.step(
      dt,
      { throttle, brake, steer, handbrake: false, nitro },
      weather,
      colliders
    );
  }
}
