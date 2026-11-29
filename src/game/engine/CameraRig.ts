import * as THREE from 'three';
import { getGroundHeight } from '../data/worldMap';
import { getNearbyColliders, StaticCollider } from '../physics/VehiclePhysics';
import { CameraMode } from '../types';

export class CameraRig {
  private smoothPos = new THREE.Vector3(0, 6, -12);
  private smoothLook = new THREE.Vector3(0, 2, 10);
  private smoothYaw = 0;
  private onFootYaw = 0;
  private onFootPitch = 0.28;
  private firstPersonPitch = 0;
  private shakeIntensity = 0;
  private titleAngle = 0.55;
  private garageAngle = 0.65;
  private garagePitch = 0.24;
  private garageDistance = 6.6;
  private garageAutoRotate = true;

  private _desiredPos = new THREE.Vector3();
  private _desiredLook = new THREE.Vector3();

  private recoilPitch = 0;
  private recoilYaw = 0;

  public triggerShake(amount: number) {
    this.shakeIntensity = Math.min(0.85, Math.max(this.shakeIntensity, amount));
  }

  public addRecoilPitch(rad: number) {
    this.recoilPitch = Math.min(0.22, this.recoilPitch + rad);
  }

  public addRecoilImpulse(pitchRad: number, yawRad = 0) {
    this.recoilPitch = Math.min(0.22, this.recoilPitch + pitchRad);
    this.recoilYaw = Math.max(-0.14, Math.min(0.14, this.recoilYaw + yawRad));
  }

  public getOnFootPitch(): number {
    return this.firstPersonPitch;
  }

  public snapToCar(x: number, y: number, z: number, yaw: number) {
    this.smoothYaw = yaw;
    this.onFootYaw = yaw;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const sx = x - fx * 8.2;
    const sz = z - fz * 8.2;
    const minSy = getGroundHeight(sx, sz) + 1.2;
    this.smoothPos.set(sx, Math.max(y + 3.2, minSy), sz);
    this.smoothLook.set(x + fx * 6, y + 1.4, z + fz * 6);
  }

  public snapToPlayer(x: number, y: number, z: number, yaw: number, isFirstPerson = false) {
    this.onFootYaw = yaw;
    this.smoothYaw = yaw;
    this.firstPersonPitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    if (isFirstPerson) {
      this.smoothPos.set(x, y + 1.62, z);
      this.smoothLook.set(x + fx * 6, y + 1.62, z + fz * 6);
    } else {
      this.smoothPos.set(x - fx * 4.0, y + 2.15, z - fz * 4.0);
      this.smoothLook.set(x + fx * 4, y + 1.35, z + fz * 4);
    }
  }

  public rotateOnFoot(deltaX: number, deltaY = 0, isFirstPerson = false, sensitivityScale = 1.0) {
    this.onFootYaw -= deltaX * 0.0055 * sensitivityScale;
    if (isFirstPerson) {
      this.firstPersonPitch = Math.max(
        -0.55,
        Math.min(0.55, this.firstPersonPitch + deltaY * 0.004 * sensitivityScale)
      );
    } else {
      this.onFootPitch = Math.max(
        -0.18,
        Math.min(0.75, this.onFootPitch + deltaY * 0.004 * sensitivityScale)
      );
    }
  }

  public getOnFootYaw(): number {
    return this.onFootYaw;
  }

  public updateOnFoot(
    camera: THREE.PerspectiveCamera,
    dt: number,
    px: number,
    py: number,
    pz: number,
    speedMs: number,
    colliders?: StaticCollider[],
    opts?: {
      isFirstPerson?: boolean;
      isInsideShop?: boolean;
      isAiming?: boolean;
      aimFov?: number;
      tpsAimDist?: number;
      clampInsideShop?: (pos: THREE.Vector3) => boolean;
    }
  ) {
    const isFirstPerson = Boolean(opts?.isFirstPerson);
    const isInsideShop = Boolean(opts?.isInsideShop);
    const isAiming = Boolean(opts?.isAiming);

    this.recoilPitch *= Math.exp(-10 * dt);
    if (this.recoilPitch < 0.0004) this.recoilPitch = 0;
    this.recoilYaw *= Math.exp(-11 * dt);
    if (Math.abs(this.recoilYaw) < 0.0004) this.recoilYaw = 0;

    const effectiveYaw = this.onFootYaw + this.recoilYaw;

    if (isFirstPerson) {
      const bobAmp = isAiming ? 0.006 : 0.025;
      const walkBob = speedMs > 0.45 ? Math.sin(performance.now() * 0.013) * bobAmp : 0;
      const eyeY = py + 1.62 + walkBob;
      const effectivePitch = Math.max(-0.62, Math.min(0.62, this.firstPersonPitch - this.recoilPitch));
      const cosP = Math.cos(effectivePitch);
      const sinP = Math.sin(effectivePitch);
      const fx = Math.sin(effectiveYaw) * cosP;
      const fz = Math.cos(effectiveYaw) * cosP;

      this._desiredPos.set(px, eyeY, pz);
      this._desiredLook.set(px + fx * 12, eyeY - sinP * 12, pz + fz * 12);

      this.smoothPos.x = THREE.MathUtils.damp(this.smoothPos.x, this._desiredPos.x, 28, dt);
      this.smoothPos.y = THREE.MathUtils.damp(this.smoothPos.y, this._desiredPos.y, 28, dt);
      this.smoothPos.z = THREE.MathUtils.damp(this.smoothPos.z, this._desiredPos.z, 28, dt);
      this.smoothLook.x = THREE.MathUtils.damp(this.smoothLook.x, this._desiredLook.x, 30, dt);
      this.smoothLook.y = THREE.MathUtils.damp(this.smoothLook.y, this._desiredLook.y, 30, dt);
      this.smoothLook.z = THREE.MathUtils.damp(this.smoothLook.z, this._desiredLook.z, 30, dt);

      const targetFov = isAiming
        ? opts?.aimFov ?? 52
        : isInsideShop
        ? 72
        : 68 + Math.min(5, speedMs * 0.45);
      const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 11, dt);
      if (Math.abs(camera.fov - nextFov) > 0.015) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      camera.position.copy(this.smoothPos);
      if (this.shakeIntensity > 0.002) {
        camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
        camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.6;
        this.shakeIntensity *= Math.exp(-9 * dt);
      } else {
        this.shakeIntensity = 0;
      }
      camera.lookAt(this.smoothLook);
      return;
    }

    const dist = isInsideShop
      ? 2.25
      : isAiming
      ? opts?.tpsAimDist ?? 2.45
      : 4.6 + Math.min(0.7, speedMs * 0.06);
    const effectivePitch = Math.max(-0.22, Math.min(0.72, this.onFootPitch - this.recoilPitch * 0.75));
    const cosP = Math.cos(effectivePitch);
    const camOffX = Math.sin(effectiveYaw) * dist * cosP;
    const camOffZ = Math.cos(effectiveYaw) * dist * cosP;
    const shoulderSide = isAiming && !isInsideShop ? 0.58 : 0.0;
    const rightX = -Math.cos(effectiveYaw) * shoulderSide;
    const rightZ = Math.sin(effectiveYaw) * shoulderSide;

    const camH = isInsideShop
      ? 1.48 + Math.sin(effectivePitch) * 1.1
      : isAiming
      ? 1.56 + Math.sin(effectivePitch) * (dist * 0.75)
      : 1.65 + Math.sin(effectivePitch) * dist;

    this._desiredPos.set(px - camOffX + rightX, py + camH, pz - camOffZ + rightZ);
    const lookDist = isAiming ? 18 : 3.5;
    this._desiredLook.set(
      px + Math.sin(effectiveYaw) * lookDist + rightX * 0.85,
      py + (isAiming ? 1.46 - Math.sin(effectivePitch) * 5.2 : 1.42),
      pz + Math.cos(effectiveYaw) * lookDist + rightZ * 0.85
    );

    const groundY = getGroundHeight(this._desiredPos.x, this._desiredPos.z);
    if (this._desiredPos.y < groundY + 0.85) {
      this._desiredPos.y = groundY + 0.85;
    }

    if (isInsideShop && opts?.clampInsideShop) {
      opts.clampInsideShop(this._desiredPos);
    } else if (colliders && colliders.length > 0) {
      const nearby = getNearbyColliders(colliders, this._desiredPos.x, this._desiredPos.z, 18);
      for (let i = 0; i < nearby.length; i++) {
        const c = nearby[i];
        if (c.radius < 2.0) continue;
        const dx = this._desiredPos.x - c.x;
        const dz = this._desiredPos.z - c.z;
        const safeR = c.radius + 0.9;
        if (dx * dx + dz * dz < safeR * safeR) {
          this._desiredPos.x = px - camOffX * 0.45 + rightX;
          this._desiredPos.z = pz - camOffZ * 0.45 + rightZ;
          this._desiredPos.y = Math.max(this._desiredPos.y, py + 2.4);
          break;
        }
      }
    }

    this.smoothPos.x = THREE.MathUtils.damp(this.smoothPos.x, this._desiredPos.x, isAiming ? 18 : 11, dt);
    this.smoothPos.y = THREE.MathUtils.damp(this.smoothPos.y, this._desiredPos.y, isAiming ? 18 : 10, dt);
    this.smoothPos.z = THREE.MathUtils.damp(this.smoothPos.z, this._desiredPos.z, isAiming ? 18 : 11, dt);

    this.smoothLook.x = THREE.MathUtils.damp(this.smoothLook.x, this._desiredLook.x, isAiming ? 22 : 14, dt);
    this.smoothLook.y = THREE.MathUtils.damp(this.smoothLook.y, this._desiredLook.y, isAiming ? 22 : 12, dt);
    this.smoothLook.z = THREE.MathUtils.damp(this.smoothLook.z, this._desiredLook.z, isAiming ? 22 : 14, dt);

    const targetFov = isInsideShop
      ? 66
      : isAiming
      ? Math.max(38, opts?.aimFov ?? 48)
      : 60 + Math.min(6, speedMs * 0.5);
    const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 10, dt);
    if (Math.abs(camera.fov - nextFov) > 0.015) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    camera.position.copy(this.smoothPos);
    if (this.shakeIntensity > 0.002) {
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.6;
      this.shakeIntensity *= Math.exp(-9 * dt);
    } else {
      this.shakeIntensity = 0;
    }
    camera.lookAt(this.smoothLook);
  }

  public snapGarage(angle = 0.65, pitch = 0.24, distance = 6.6) {
    this.garageAngle = angle;
    this.garagePitch = pitch;
    this.garageDistance = distance;
    this.garageAutoRotate = true;
  }

  public setGarageView(angle: number, pitch = 0.22, autoRotate = false, distance = 6.4) {
    this.garageAngle = angle;
    this.garagePitch = pitch;
    this.garageDistance = Math.max(4.1, Math.min(9.8, distance));
    this.garageAutoRotate = autoRotate;
  }

  public zoomGarage(delta: number) {
    this.garageDistance = Math.max(4.1, Math.min(9.8, this.garageDistance + delta * 0.005));
  }

  public rotateGarage(deltaX: number, deltaY = 0) {
    this.garageAutoRotate = false;
    this.garageAngle += deltaX * 0.008;
    this.garagePitch = Math.max(0.06, Math.min(0.78, this.garagePitch + deltaY * 0.004));
  }

  public updateDriving(
    camera: THREE.PerspectiveCamera,
    dt: number,
    mode: CameraMode,
    carX: number,
    carY: number,
    carZ: number,
    carYaw: number,
    carPitch: number,
    speedKmh: number,
    isBoosting: boolean,
    carHeight: number,
    colliders?: StaticCollider[]
  ) {
    let yawDiff = carYaw - this.smoothYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const yawFollowRate = mode === 'hood' || mode === 'cockpit' ? 18 : 6.5;
    this.smoothYaw += yawDiff * (1 - Math.exp(-yawFollowRate * dt));

    const fx = Math.sin(this.smoothYaw);
    const fz = Math.cos(this.smoothYaw);
    const carFx = Math.sin(carYaw);
    const carFz = Math.cos(carYaw);

    let targetFov = 62 + Math.min(18, (speedKmh / 320) * 16) + (isBoosting ? 7 : 0);

    if (mode === 'chase') {
      const dist = 7.6 + Math.min(1.8, speedKmh / 200);
      this._desiredPos.set(carX - fx * dist, carY + 3.05, carZ - fz * dist);
      this._desiredLook.set(carX + fx * 7.5, carY + 1.35, carZ + fz * 7.5);
    } else if (mode === 'close') {
      const dist = 5.4 + Math.min(1.0, speedKmh / 240);
      this._desiredPos.set(carX - fx * dist, carY + 2.15, carZ - fz * dist);
      this._desiredLook.set(carX + fx * 9.0, carY + 1.15, carZ + fz * 9.0);
    } else if (mode === 'hood') {
      targetFov = 68 + Math.min(14, (speedKmh / 300) * 12);
      this._desiredPos.set(carX + carFx * 0.6, carY + carHeight * 0.82, carZ + carFz * 0.6);
      this._desiredLook.set(
        carX + carFx * 22,
        carY + carHeight * 0.72 - Math.sin(carPitch) * 6,
        carZ + carFz * 22
      );
    } else {
      // cockpit
      targetFov = 72 + Math.min(10, (speedKmh / 300) * 10);
      const rx = Math.cos(carYaw);
      const rz = -Math.sin(carYaw);
      this._desiredPos.set(
        carX + carFx * 0.05 + rx * 0.3,
        carY + carHeight * 0.86,
        carZ + carFz * 0.05 + rz * 0.3
      );
      this._desiredLook.set(
        carX + carFx * 24 + rx * 0.2,
        carY + carHeight * 0.8 - Math.sin(carPitch) * 7,
        carZ + carFz * 24 + rz * 0.2
      );
    }

    if (mode === 'hood' || mode === 'cockpit') {
      this.smoothPos.copy(this._desiredPos);
      this.smoothLook.copy(this._desiredLook);
    } else {
      // Prevent desired camera position from dipping below terrain or clipping inside buildings
      const desiredGroundY = getGroundHeight(this._desiredPos.x, this._desiredPos.z);
      if (this._desiredPos.y < desiredGroundY + 1.1) {
        this._desiredPos.y = desiredGroundY + 1.1;
      }

      if (colliders && colliders.length > 0) {
        const camOffsetX = this._desiredPos.x - carX;
        const camOffsetZ = this._desiredPos.z - carZ;
        const camDist = Math.hypot(camOffsetX, camOffsetZ);
        if (camDist > 1.5) {
          const nearby = getNearbyColliders(colliders, this._desiredPos.x, this._desiredPos.z, 26);
          for (let i = 0; i < nearby.length; i++) {
            const c = nearby[i];
            if (c.radius < 2.2) continue; // Ignore narrow street-light poles/trees for camera push
            const dx = this._desiredPos.x - c.x;
            const dz = this._desiredPos.z - c.z;
            const safeR = c.radius + 1.1;
            if (dx * dx + dz * dz < safeR * safeR) {
              // Pull camera forward toward car to keep building outside view
              const pullScale = Math.max(0.42, (camDist - safeR * 0.85) / camDist);
              this._desiredPos.x = carX + camOffsetX * pullScale;
              this._desiredPos.z = carZ + camOffsetZ * pullScale;
              this._desiredPos.y = Math.max(this._desiredPos.y, carY + 3.2);
              break;
            }
          }
        }
      }

      this.smoothPos.x = THREE.MathUtils.damp(this.smoothPos.x, this._desiredPos.x, 9, dt);
      this.smoothPos.y = THREE.MathUtils.damp(this.smoothPos.y, this._desiredPos.y, 8, dt);
      this.smoothPos.z = THREE.MathUtils.damp(this.smoothPos.z, this._desiredPos.z, 9, dt);

      const finalGroundY = getGroundHeight(this.smoothPos.x, this.smoothPos.z);
      if (this.smoothPos.y < finalGroundY + 0.95) {
        this.smoothPos.y = finalGroundY + 0.95;
      }

      this.smoothLook.x = THREE.MathUtils.damp(this.smoothLook.x, this._desiredLook.x, 12, dt);
      this.smoothLook.y = THREE.MathUtils.damp(this.smoothLook.y, this._desiredLook.y, 10, dt);
      this.smoothLook.z = THREE.MathUtils.damp(this.smoothLook.z, this._desiredLook.z, 12, dt);
    }

    const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
    if (Math.abs(camera.fov - nextFov) > 0.015) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    camera.position.copy(this.smoothPos);

    if (this.shakeIntensity > 0.002) {
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.7;
      this.shakeIntensity *= Math.exp(-9 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    camera.lookAt(this.smoothLook);
  }

  public updateTitlePan(
    camera: THREE.PerspectiveCamera,
    dt: number,
    targetX: number,
    targetY: number,
    targetZ: number
  ) {
    this.titleAngle += dt * 0.2;
    const radius = 8.4;
    const nextFov = THREE.MathUtils.damp(camera.fov, 46, 4, dt);
    if (Math.abs(camera.fov - nextFov) > 0.015) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    const camX = targetX + Math.sin(this.titleAngle) * radius;
    const camZ = targetZ + Math.cos(this.titleAngle) * radius;
    const groundY = getGroundHeight(camX, camZ);
    camera.position.set(
      camX,
      Math.max(targetY + 2.35 + Math.sin(this.titleAngle * 0.5) * 0.35, groundY + 1.15),
      camZ
    );
    camera.lookAt(targetX, targetY + 0.85, targetZ);
  }

  public updateGarageOrbit(
    camera: THREE.PerspectiveCamera,
    dt: number,
    targetX: number,
    targetY: number,
    targetZ: number
  ) {
    if (this.garageAutoRotate) {
      this.garageAngle += dt * 0.16;
    }
    const radius = this.garageDistance;
    const nextFov = THREE.MathUtils.damp(camera.fov, 42, 6, dt);
    if (Math.abs(camera.fov - nextFov) > 0.015) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    const cosP = Math.cos(this.garagePitch);
    const gx = targetX + Math.sin(this.garageAngle) * radius * cosP;
    const gy = targetY + 0.72 + Math.sin(this.garagePitch) * radius;
    const gz = targetZ + Math.cos(this.garageAngle) * radius * cosP;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, gx, 7, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, gy, 7, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, gz, 7, dt);
    camera.lookAt(targetX, targetY + 0.75, targetZ);
  }
}
