import { getEffectiveCarStats } from '../data/cars';
import { getGroundHeight, getRoadInfo, WATER_LEVEL_Y, WORLD_HALF_SIZE } from '../data/worldMap';
import { DriveInput } from '../input/InputManager';
import { CarCustomization, CarSpec, SurfaceType, WeatherType } from '../types';

export interface StaticCollider {
  x: number;
  z: number;
  radius: number;
}

const GRID_CELL_SIZE = 44;

class SpatialColliderGrid {
  private cells = new Map<number, StaticCollider[]>();

  constructor(colliders: StaticCollider[]) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const minCx = Math.floor((c.x - c.radius) / GRID_CELL_SIZE);
      const maxCx = Math.floor((c.x + c.radius) / GRID_CELL_SIZE);
      const minCz = Math.floor((c.z - c.radius) / GRID_CELL_SIZE);
      const maxCz = Math.floor((c.z + c.radius) / GRID_CELL_SIZE);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = (cx + 512) * 1024 + (cz + 512);
          let bucket = this.cells.get(key);
          if (!bucket) {
            bucket = [];
            this.cells.set(key, bucket);
          }
          bucket.push(c);
        }
      }
    }
  }

  public query(x: number, z: number, radius: number, out: StaticCollider[]) {
    out.length = 0;
    const minCx = Math.floor((x - radius) / GRID_CELL_SIZE);
    const maxCx = Math.floor((x + radius) / GRID_CELL_SIZE);
    const minCz = Math.floor((z - radius) / GRID_CELL_SIZE);
    const maxCz = Math.floor((z + radius) / GRID_CELL_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = (cx + 512) * 1024 + (cz + 512);
        const bucket = this.cells.get(key);
        if (bucket) {
          for (let i = 0; i < bucket.length; i++) {
            out.push(bucket[i]);
          }
        }
      }
    }
  }
}

const colliderGridCache = new WeakMap<StaticCollider[], SpatialColliderGrid>();
const _nearbyScratch: StaticCollider[] = [];

export function getNearbyColliders(
  colliders: StaticCollider[],
  x: number,
  z: number,
  searchRadius: number
): StaticCollider[] {
  let grid = colliderGridCache.get(colliders);
  if (!grid) {
    grid = new SpatialColliderGrid(colliders);
    colliderGridCache.set(colliders, grid);
  }
  grid.query(x, z, searchRadius, _nearbyScratch);
  return _nearbyScratch;
}

function getRedlineForCar(car: CarSpec): number {
  switch (car.soundProfile) {
    case 'v10_na':
    case 'v12_exotic':
    case 'flat6_gt3':
    case 'v8_flatplane':
      return 9000;
    case 'w16_quad':
    case 'inline6_turbo':
      return 8200;
    case 'offroad_v8':
    case 'v8_supercharged':
      return 7000;
    default:
      return 7800;
  }
}

export class VehiclePhysics {
  public x = 0;
  public y = 2;
  public z = 0;
  public vx = 0;
  public vy = 0;
  public vz = 0;
  public yaw = 0; // radians, 0 = +Z forward? Let's define forward = (sin(yaw), 0, cos(yaw))
  public yawRate = 0;

  // Visual suspension & wheel kinematics
  public pitch = 0;
  public roll = 0;
  public steerAngle = 0;
  public wheelSpin = 0;
  public suspensionOffset = 0;
  private suspensionVel = 0;

  // Engine / Transmission
  public speedKmh = 0;
  public forwardSpeed = 0;
  public lateralSpeed = 0;
  public rpm = 950;
  public maxRpm = 8000;
  public gear = '1';
  private lastGearNum = 1;
  private limiterClock = 0;

  // Drift & Nitro
  public nitro = 100;
  public isBoosting = false;
  public isDrifting = false;
  public driftSlip = 0;
  public grounded = true;
  public surface: SurfaceType = 'asphalt';

  private car: CarSpec;
  private custom: CarCustomization;
  private stats: ReturnType<typeof getEffectiveCarStats>;

  public onGearShift?: (direction: 'up' | 'down', gear: number) => void;
  public onCollision?: (intensity: number) => void;
  public onSubmerged?: () => void;
  public isInWater = false;

  constructor(car: CarSpec, custom: CarCustomization) {
    this.car = car;
    this.custom = custom;
    this.stats = getEffectiveCarStats(car, custom);
    this.maxRpm = getRedlineForCar(car);
  }

  public setCar(car: CarSpec, custom: CarCustomization) {
    this.car = car;
    this.custom = custom;
    this.stats = getEffectiveCarStats(car, custom);
    this.maxRpm = getRedlineForCar(car);
  }

  public reset(x: number, z: number, yaw: number, floorOverrideY?: number | null) {
    this.x = x;
    this.z = z;
    this.y = (floorOverrideY ?? getGroundHeight(x, z)) + 0.05;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = yaw;
    this.yawRate = 0;
    this.pitch = 0;
    this.roll = 0;
    this.steerAngle = 0;
    this.suspensionOffset = 0;
    this.suspensionVel = 0;
    this.speedKmh = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.rpm = 950;
    this.gear = '1';
    this.lastGearNum = 1;
    this.isBoosting = false;
    this.isDrifting = false;
    this.driftSlip = 0;
    this.grounded = true;
    this.isInWater = false;
  }

  public step(
    dt: number,
    input: DriveInput,
    weather: WeatherType,
    colliders: StaticCollider[],
    lockToGrid = false,
    opts?: {
      floorOverride?: (x: number, z: number) => number | null;
      customCollider?: (
        x: number,
        z: number,
        vx: number,
        vz: number,
        radius: number
      ) => { x: number; z: number; vx: number; vz: number; hit: boolean };
    }
  ) {
    const safeDt = Math.min(dt, 0.04);
    if (lockToGrid) {
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.forwardSpeed = 0;
      this.lateralSpeed = 0;
      this.speedKmh = 0;
      this.gear = 'N';
      this.isDrifting = false;
      this.isBoosting = false;
      const targetRpm = 950 + input.throttle * (this.maxRpm * 0.72);
      this.rpm += (targetRpm - this.rpm) * (1 - Math.exp(-8 * safeDt));
      return;
    }
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);

    this.forwardSpeed = this.vx * fx + this.vz * fz;
    this.lateralSpeed = this.vx * rx + this.vz * rz;
    const horizSpeed = Math.hypot(this.vx, this.vz);
    this.speedKmh = horizSpeed * 3.6;

    // Ground & Surface query
    const groundY = opts?.floorOverride?.(this.x, this.z) ?? getGroundHeight(this.x, this.z);
    const roadInfo = getRoadInfo(this.x, this.z);
    this.surface = roadInfo.surface;

    const prevGrounded = this.grounded;
    if (this.y <= groundY + 0.12 && this.vy <= 1.5) {
      if (!prevGrounded && this.vy < -2) {
        this.suspensionVel += Math.max(-2.4, this.vy * 0.15);
        if (this.vy < -4) {
          this.onCollision?.(Math.min(1, Math.abs(this.vy) / 18));
        }
      }
      this.y = groundY;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // Surface grip & rolling drag
    let surfaceGrip = 1.0;
    let rollingDrag = 0.014;
    if (this.surface === 'circuit') {
      surfaceGrip = 1.08;
      rollingDrag = 0.012;
    } else if (this.surface === 'dirt') {
      surfaceGrip = 0.78 * this.stats.offroadBonus;
      rollingDrag = 0.032;
    } else if (this.surface === 'sand' || this.surface === 'grass') {
      surfaceGrip = 0.68 * this.stats.offroadBonus;
      rollingDrag = this.car.category === 'Off-Road' || this.car.category === 'SUV' || this.car.bodyStyle === 'moto_dirt' ? 0.028 : 0.058;
    }

    // Water splash & buoyancy drag when entering rivers/lakes
    this.isInWater = this.y < WATER_LEVEL_Y - 0.12 && this.surface !== 'bridge';
    if (this.isInWater) {
      rollingDrag += 0.14;
      surfaceGrip *= 0.68;
      if (this.y < WATER_LEVEL_Y - 1.35) {
        this.vx *= 0.6;
        this.vz *= 0.6;
        this.onSubmerged?.();
      }
    }

    // Weather grip penalty on paved roads
    if (this.surface === 'asphalt' || this.surface === 'circuit' || this.surface === 'bridge') {
      if (weather === 'rain') surfaceGrip *= 0.84;
      else if (weather === 'heavy_rain') surfaceGrip *= 0.72;
      else if (weather === 'fog') surfaceGrip *= 0.94;
    }
    if (this.car.drivetrain === 'AWD') {
      surfaceGrip *= 1.06;
    }

    // Effective top speed (m/s)
    const maxSpeedMs = (this.stats.maxSpeedKmh / 3.6) * (this.isBoosting ? 1.16 : 1.0);
    const accelForce = (26.5 / Math.max(1.8, this.stats.acceleration0to100)) * 2.15 * this.stats.accelMultiplier;

    // Nitro boost
    const canBoost = this.custom.nitroInstalled && input.nitro && this.nitro > 1 && input.throttle > 0.1;
    this.isBoosting = canBoost;
    if (canBoost) {
      this.nitro = Math.max(0, this.nitro - safeDt * 24);
    } else {
      const regen = this.isDrifting ? 8.5 : 2.2;
      this.nitro = Math.min(100, this.nitro + safeDt * regen);
    }

    // Steering smoothing (speed-sensitive)
    const maxSteer = 0.54;
    const speedSteerFactor = 1 / (1 + horizSpeed * 0.022);
    const targetSteer = input.steer * maxSteer * (0.42 + 0.58 * speedSteerFactor);
    const steerLerp = 1 - Math.exp(-10 * safeDt);
    this.steerAngle += (targetSteer - this.steerAngle) * steerLerp;

    if (this.grounded) {
      // Longitudinal acceleration / braking / reverse
      let driveAccel = 0;

      if (input.throttle > 0) {
        if (this.forwardSpeed < -1.0) {
          // Braking out of reverse
          driveAccel = input.throttle * 28 * this.stats.brakeMultiplier;
        } else {
          const speedRatio = Math.min(1, Math.max(0, this.forwardSpeed / maxSpeedMs));
          const torqueCurve = 1.05 - 0.55 * Math.pow(speedRatio, 1.4);
          const boostMul = this.isBoosting ? 1.48 : 1.0;
          driveAccel = input.throttle * accelForce * torqueCurve * boostMul * Math.min(1.15, surfaceGrip);
        }
      }

      if (input.brake > 0) {
        if (this.forwardSpeed > 1.2) {
          // Forward braking
          driveAccel -= input.brake * 26 * this.stats.brakeMultiplier * Math.min(1.1, surfaceGrip);
        } else {
          // Reverse gear
          const revMax = 19; // ~68 km/h
          if (this.forwardSpeed > -revMax) {
            driveAccel -= input.brake * accelForce * 0.65;
          }
        }
      }

      if (input.handbrake) {
        driveAccel -= Math.sign(this.forwardSpeed) * Math.min(Math.abs(this.forwardSpeed) * 5, 16);
      }

      // Aerodynamic + rolling drag
      const aeroDrag = 0.00058 * this.forwardSpeed * Math.abs(this.forwardSpeed);
      const rollResist = rollingDrag * this.forwardSpeed * 12;
      const netForwardAccel = driveAccel - aeroDrag - rollResist;

      this.forwardSpeed += netForwardAccel * safeDt;

      // Lateral tire grip & drift slip
      const isHandbraking = input.handbrake && horizSpeed > 5;
      const lateralGripBase =
        (isHandbraking ? 2.4 : 6.6) *
        surfaceGrip *
        this.stats.tireGripMult *
        this.stats.handlingMultiplier;

      const lateralFriction = -this.lateralSpeed * Math.min(1, lateralGripBase * safeDt);
      this.lateralSpeed += lateralFriction;

      // Angular turning rate
      if (horizSpeed > 0.4) {
        const reverseSign = this.forwardSpeed >= -0.2 ? 1 : -1;
        const driftYawBoost = isHandbraking ? 1.48 : 1.0;
        const turnResponsiveness =
          (this.stats.handlingRating / 82) *
          (0.65 + 0.35 * Math.min(1, horizSpeed / 12)) *
          driftYawBoost;
        const desiredYawRate =
          this.steerAngle * 3.15 * reverseSign * turnResponsiveness * Math.min(1.1, surfaceGrip);
        const yawLerp = 1 - Math.exp(-(isHandbraking ? 7 : 11) * safeDt);
        this.yawRate += (desiredYawRate - this.yawRate) * yawLerp;
      } else {
        this.yawRate *= Math.exp(-10 * safeDt);
      }

      this.yaw += this.yawRate * safeDt;

      // Reconstruct world velocity from updated local components
      const nfx = Math.sin(this.yaw);
      const nfz = Math.cos(this.yaw);
      const nrx = Math.cos(this.yaw);
      const nrz = -Math.sin(this.yaw);

      this.vx = nfx * this.forwardSpeed + nrx * this.lateralSpeed;
      this.vz = nfz * this.forwardSpeed + nrz * this.lateralSpeed;

      // Terrain slope pitch & lateral G roll (motorcycles lean INTO turns!)
      const hAhead = getGroundHeight(this.x + nfx * 2.2, this.z + nfz * 2.2);
      const hBehind = getGroundHeight(this.x - nfx * 2.2, this.z - nfz * 2.2);
      const terrainPitch = Math.atan2(hBehind - hAhead, 4.4);
      const accelPitch = -Math.max(-0.06, Math.min(0.06, netForwardAccel * 0.0022));
      const targetPitch = terrainPitch + accelPitch;
      const isMoto = this.car.vehicleType === 'motorcycle';
      const targetRoll = isMoto
        ? Math.max(-0.5, Math.min(0.5, this.yawRate * Math.min(1, horizSpeed / 12) * 0.25))
        : Math.max(-0.085, Math.min(0.085, -this.yawRate * (horizSpeed * 0.0024)));

      this.pitch += (targetPitch - this.pitch) * (1 - Math.exp(-10 * safeDt));
      this.roll += (targetRoll - this.roll) * (1 - Math.exp(-(isMoto ? 9 : 10) * safeDt));
    } else {
      // Airborne gravity
      this.vy -= 21.5 * safeDt;
      this.y += this.vy * safeDt;
      this.pitch += (-this.vy * 0.015 - this.pitch) * (1 - Math.exp(-4 * safeDt));
    }

    // Integrate position
    this.x += this.vx * safeDt;
    this.z += this.vz * safeDt;

    // Launch off steep crests if moving fast
    if (this.grounded) {
      const nextGroundY = opts?.floorOverride?.(this.x, this.z) ?? getGroundHeight(this.x, this.z);
      const dy = nextGroundY - this.y;
      if (dy < -0.45 && horizSpeed > 26) {
        // Launch airborne cleanly
        this.grounded = false;
        this.vy = -1.2;
      } else {
        this.y = nextGroundY;
      }
    }

    // World perimeter bounce
    const limit = WORLD_HALF_SIZE - 45;
    if (Math.abs(this.x) > limit) {
      this.x = Math.sign(this.x) * limit;
      this.vx *= -0.45;
      this.onCollision?.(Math.min(1, horizSpeed / 35));
    }
    if (Math.abs(this.z) > limit) {
      this.z = Math.sign(this.z) * limit;
      this.vz *= -0.45;
      this.onCollision?.(Math.min(1, horizSpeed / 35));
    }

    // Static building/barrier/tree collisions using O(1) spatial hash grid (2 passes prevent wedging)
    const carRadius = this.car.dimensions.width * 0.54;
    const nearby = getNearbyColliders(colliders, this.x, this.z, carRadius + 24);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < nearby.length; i++) {
        const c = nearby[i];
        const dx = this.x - c.x;
        const dz = this.z - c.z;
        const minDist = carRadius + c.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = distSq > 1e-5 ? Math.sqrt(distSq) : 0.001;
          const nx = distSq > 1e-5 ? dx / dist : -fx;
          const nz = distSq > 1e-5 ? dz / dist : -fz;
          const overlap = minDist - dist;
          this.x += nx * overlap;
          this.z += nz * overlap;
          const vn = this.vx * nx + this.vz * nz;
          if (vn < 0) {
            const impact = Math.abs(vn);
            this.vx -= 1.38 * vn * nx;
            this.vz -= 1.38 * vn * nz;
            this.vx *= 0.86;
            this.vz *= 0.86;
            if (impact > 3.5 && pass === 0) {
              this.onCollision?.(Math.min(1, impact / 28));
            }
          }
        }
      }
    }

    if (opts?.customCollider) {
      const res = opts.customCollider(this.x, this.z, this.vx, this.vz, carRadius);
      this.x = res.x;
      this.z = res.z;
      this.vx = res.vx;
      this.vz = res.vz;
      if (res.hit) {
        this.onCollision?.(Math.min(1, horizSpeed / 28));
      }
    }

    // Re-clamp ground floor after horizontal collision push-out so car never clips below slopes
    const postColGround = opts?.floorOverride?.(this.x, this.z) ?? getGroundHeight(this.x, this.z);
    if (this.y < postColGround) {
      this.y = postColGround;
      if (this.vy < 0) this.vy = 0;
      this.grounded = true;
    }

    // Wheel spin, spring-damped vertical suspension & drift detection
    this.wheelSpin += (this.forwardSpeed / this.car.dimensions.wheelRadius) * safeDt;
    const isRoughSurface =
      this.surface === 'dirt' || this.surface === 'sand' || this.surface === 'grass';
    const surfaceChatter =
      this.grounded && isRoughSurface
        ? Math.sin(this.wheelSpin * 2.2) * Math.min(1, horizSpeed / 16) * 0.42
        : 0;
    const springAccel =
      -62 * this.suspensionOffset - 11 * this.suspensionVel + surfaceChatter;
    this.suspensionVel += springAccel * safeDt;
    this.suspensionOffset = Math.max(
      -0.08,
      Math.min(0.06, this.suspensionOffset + this.suspensionVel * safeDt)
    );
    const slipRatio = horizSpeed > 5 ? Math.abs(this.lateralSpeed) / Math.max(4, horizSpeed) : 0;
    this.driftSlip = slipRatio;
    this.isDrifting = this.grounded && this.speedKmh > 26 && slipRatio > 0.22;

    // 6-speed transmission + RPM calculation
    this.limiterClock += safeDt;
    this.updateTransmission(input.throttle);
  }

  private updateTransmission(throttle: number) {
    if (this.forwardSpeed < -0.8) {
      this.gear = 'R';
      const revRatio = Math.min(1, Math.abs(this.forwardSpeed) / 19);
      this.rpm = 1200 + revRatio * (this.maxRpm * 0.72);
      return;
    }
    if (this.speedKmh < 1.5 && throttle < 0.05) {
      this.gear = 'N';
      this.rpm = 920;
      return;
    }

    const topScale = Math.max(0.72, this.stats.maxSpeedKmh / 310);
    const gearThresholds = [
      0,
      Math.round(52 * topScale),
      Math.round(98 * topScale),
      Math.round(150 * topScale),
      Math.round(206 * topScale),
      Math.round(268 * topScale),
      Math.round(this.stats.maxSpeedKmh * 1.18),
    ];

    let gearNum = 1;
    for (let g = 1; g <= 6; g++) {
      if (this.speedKmh >= gearThresholds[g - 1]) {
        gearNum = g;
      }
    }
    if (gearNum !== this.lastGearNum) {
      if (Math.abs(gearNum - this.lastGearNum) === 1 && this.speedKmh > 15) {
        this.onGearShift?.(gearNum > this.lastGearNum ? 'up' : 'down', gearNum);
      }
      this.lastGearNum = gearNum;
    }
    this.gear = String(gearNum);

    const low = gearThresholds[gearNum - 1];
    const high = Math.max(low + 25, gearThresholds[gearNum]);
    const ratio = Math.max(0, Math.min(1.03, (this.speedKmh - low * 0.56) / Math.max(20, high - low * 0.56)));
    let nextRpm = 1650 + ratio * (this.maxRpm - 1850) + throttle * 380;
    if (nextRpm >= this.maxRpm * 0.985 && throttle > 0.4) {
      // Crisp rev-limiter bounce near redline
      nextRpm = this.maxRpm - (Math.sin(this.limiterClock * 42) > 0 ? 180 : 40);
    }
    this.rpm = Math.min(this.maxRpm, Math.round(nextRpm));
  }
}
