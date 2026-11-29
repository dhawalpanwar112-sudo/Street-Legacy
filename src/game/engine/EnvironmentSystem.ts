import * as THREE from 'three';
import { TimeOfDay, WeatherType } from '../types';

export interface SkyProbePalette {
  zenith: number;
  mid: number;
  horizon: number;
  sunColor: number;
  sunDir: [number, number, number];
  groundBounce: number;
}

interface TimePreset {
  sunElevation: number;
  sunAzimuth: number;
  sunColor: number;
  sunIntensity: number;
  skyZenith: number;
  skyMid: number;
  skyHorizon: number;
  hemiGround: number;
  hemiIntensity: number;
  cloudTint: number;
  envIntensity: number;
  nightFactor: number;
  sunsetFactor: number;
}

export function getSkyProbePalette(timeOfDay: TimeOfDay): SkyProbePalette {
  const p = TIME_PRESETS[timeOfDay];
  const elev = p.sunElevation;
  const azim = p.sunAzimuth;
  return {
    zenith: p.skyZenith,
    mid: p.skyMid,
    horizon: p.skyHorizon,
    sunColor: p.sunColor,
    sunDir: [Math.cos(elev) * Math.sin(azim), Math.sin(elev), Math.cos(elev) * Math.cos(azim)],
    groundBounce: p.hemiGround,
  };
}

const TIME_PRESETS: Record<TimeOfDay, TimePreset> = {
  sunrise: {
    sunElevation: 0.2,
    sunAzimuth: 1.15,
    sunColor: 0xffaa5e,
    sunIntensity: 1.75,
    skyZenith: 0x1e3566,
    skyMid: 0x5c6f9c,
    skyHorizon: 0xf48c5b,
    hemiGround: 0x3b2f2f,
    hemiIntensity: 0.78,
    cloudTint: 0xffcfb3,
    envIntensity: 0.68,
    nightFactor: 0.15,
    sunsetFactor: 0.85,
  },
  morning: {
    sunElevation: 0.62,
    sunAzimuth: 0.9,
    sunColor: 0xfff3d8,
    sunIntensity: 2.2,
    skyZenith: 0x174ea6,
    skyMid: 0x4b93e6,
    skyHorizon: 0xc2e6ff,
    hemiGround: 0x465144,
    hemiIntensity: 0.88,
    cloudTint: 0xffffff,
    envIntensity: 0.95,
    nightFactor: 0.0,
    sunsetFactor: 0.0,
  },
  afternoon: {
    sunElevation: 0.95,
    sunAzimuth: -0.6,
    sunColor: 0xfff8ea,
    sunIntensity: 2.35,
    skyZenith: 0x12429c,
    skyMid: 0x3b82dc,
    skyHorizon: 0xaed7fc,
    hemiGround: 0x4d5247,
    hemiIntensity: 0.92,
    cloudTint: 0xf8fafc,
    envIntensity: 1.0,
    nightFactor: 0.0,
    sunsetFactor: 0.0,
  },
  sunset: {
    sunElevation: 0.15,
    sunAzimuth: -1.35,
    sunColor: 0xff7744,
    sunIntensity: 1.85,
    skyZenith: 0x14173c,
    skyMid: 0x6b3a66,
    skyHorizon: 0xf97362,
    hemiGround: 0x2b2236,
    hemiIntensity: 0.7,
    cloudTint: 0xfca5a5,
    envIntensity: 0.6,
    nightFactor: 0.25,
    sunsetFactor: 1.0,
  },
  night: {
    sunElevation: 0.48,
    sunAzimuth: 2.15,
    sunColor: 0x93c5fd,
    sunIntensity: 0.58,
    skyZenith: 0x030612,
    skyMid: 0x091124,
    skyHorizon: 0x15223d,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.42,
    cloudTint: 0x1e293b,
    envIntensity: 0.26,
    nightFactor: 1.0,
    sunsetFactor: 0.0,
  },
};

const CYCLE_ORDER: TimeOfDay[] = ['sunrise', 'morning', 'afternoon', 'sunset', 'night'];

export class EnvironmentSystem {
  public sunLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;
  public skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  public fog: THREE.FogExp2;

  private rainPoints: THREE.Points;
  private rainGeo: THREE.BufferGeometry;
  private rainPositions: Float32Array;
  private rainCount = 1200;

  private currentTimeOfDay: TimeOfDay = 'afternoon';
  private currentWeather: WeatherType = 'sunny';
  private dynamicPhase = 0.42;
  private elapsedClock = 0;
  public isNightOrDark = false;
  public recommendedEnvIntensity = 1.0;
  private cloudsEnabled = true;
  private indoorSuppressed = false;
  private outdoorFogDensity = 0.00048;
  private outdoorSunIntensity = 2.35;

  private shadowMapSize = 1024;
  private shadowHalfExtent = 95;

  private _sunDir = new THREE.Vector3();
  private _moonDir = new THREE.Vector3(-0.48, 0.52, -0.7).normalize();
  private _lightRight = new THREE.Vector3();
  private _lightUp = new THREE.Vector3();
  private _worldUp = new THREE.Vector3(0, 1, 0);
  private _colA = new THREE.Color();
  private _colB = new THREE.Color();
  private _colC = new THREE.Color();
  private _colD = new THREE.Color();
  private _colE = new THREE.Color();
  private _colF = new THREE.Color();
  private _colTemp = new THREE.Color();

  constructor(scene: THREE.Scene, isSoftwareGl: boolean, shadowsEnabled: boolean) {
    // High-resolution procedural atmospheric SkyDome with continuous scattering, volumetric-style clouds, stars & moon
    const skyGeo = new THREE.SphereGeometry(2850, 40, 28);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(0x12429c) },
        uMidColor: { value: new THREE.Color(0x3b82dc) },
        uHorizonColor: { value: new THREE.Color(0xaed7fc) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
        uMoonDir: { value: new THREE.Vector3(-0.48, 0.52, -0.7).normalize() },
        uSunColor: { value: new THREE.Color(0xfff8ea) },
        uCloudColor: { value: new THREE.Color(0xf8fafc) },
        uCloudDensity: { value: 0.42 },
        uStormFactor: { value: 0.0 },
        uNightFactor: { value: 0.0 },
        uSunsetFactor: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uMoonDir;
        uniform vec3 uSunColor;
        uniform vec3 uCloudColor;
        uniform float uCloudDensity;
        uniform float uStormFactor;
        uniform float uNightFactor;
        uniform float uSunsetFactor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash31(vec3 p) {
          p = fract(p * vec3(443.897, 441.423, 437.195));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float noise2D(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * noise2D(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        // Crisp circular star field on unit sphere (no stretched/square horizon artifacts)
        float starLayer(vec3 dir, float scale, float threshold) {
          vec3 grid = dir * scale;
          vec3 id = floor(grid);
          vec3 f = fract(grid) - 0.5;
          float h = hash31(id);
          if (h < threshold) return 0.0;
          vec3 jitter = vec3(hash31(id + 1.1), hash31(id + 2.3), hash31(id + 3.7)) - 0.5;
          float d = length(f - jitter * 0.45);
          float twinkle = 0.72 + 0.28 * sin(uTime * (1.8 + h * 4.0) + h * 40.0);
          return smoothstep(0.18, 0.01, d) * twinkle * smoothstep(threshold, 1.0, h);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Multi-stop Rayleigh atmospheric scattering gradient
          vec3 skyCol = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          skyCol = mix(skyCol, uZenithColor, smoothstep(0.22, 0.94, h));

          // Subtle horizon atmospheric haze + warm golden-hour Mie scattering near sun azimuth
          vec3 sunDir = normalize(uSunDir);
          float sunDot = max(dot(dir, sunDir), 0.0);
          float dayWeight = 1.0 - smoothstep(0.55, 0.95, uNightFactor);
          float horizonHaze = pow(1.0 - h, 5.2);
          skyCol = mix(skyCol, uHorizonColor * 1.12, horizonHaze * 0.50);
          if (uSunsetFactor > 0.02) {
            float warmBand = pow(1.0 - h, 3.6) * (0.35 + 0.65 * pow(sunDot, 2.2));
            skyCol += vec3(1.0, 0.48, 0.22) * warmBand * uSunsetFactor * 0.34 * dayWeight * (1.0 - uStormFactor * 0.65);
          }

          // Crisp solar disc + Mie corona glow (subdued behind storm clouds)
          float cloudAtten = 1.0 - uStormFactor * 0.65;
          skyCol += uSunColor * pow(sunDot, 5.0) * (0.22 + uSunsetFactor * 0.38) * dayWeight * cloudAtten;
          skyCol += uSunColor * pow(sunDot, 42.0) * 0.50 * dayWeight * cloudAtten;
          skyCol += uSunColor * smoothstep(0.9991, 0.99978, sunDot) * 2.4 * dayWeight * cloudAtten;

          // Night starfield, subtle Milky Way band & realistic shaded Moon
          if (uNightFactor > 0.08 && dir.y > -0.02) {
            float skyMask = smoothstep(0.0, 0.22, dir.y) * smoothstep(0.08, 0.85, uNightFactor) * (1.0 - uStormFactor * 0.85);
            float s1 = starLayer(dir, 105.0, 0.972);
            float s2 = starLayer(dir, 175.0, 0.985) * 0.65;
            skyCol += vec3(0.86, 0.92, 1.0) * (s1 + s2) * skyMask;

            // Subtle Milky Way soft band
            float band = exp(-pow(abs(dir.x * 0.6 + dir.y * 0.45 - dir.z * 0.65) * 3.8, 2.0));
            skyCol += vec3(0.06, 0.09, 0.16) * band * skyMask * 0.7;

            // Moon disc + lunar surface shading + atmospheric halo
            vec3 moonDir = normalize(uMoonDir);
            float moonDot = max(dot(dir, moonDir), 0.0);
            skyCol += vec3(0.45, 0.62, 0.95) * pow(moonDot, 45.0) * 0.28 * skyMask;
            float moonDisc = smoothstep(0.9986, 0.9992, moonDot);
            if (moonDisc > 0.01) {
              vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
              vec3 mUp = cross(moonDir, mRight);
              vec2 mUv = vec2(dot(dir, mRight), dot(dir, mUp)) * 28.0;
              float maria = fbm(mUv * 1.8 + 4.2);
              vec3 moonSurface = mix(vec3(0.68, 0.74, 0.84), vec3(0.96, 0.98, 1.0), smoothstep(0.38, 0.68, maria));
              skyCol = mix(skyCol, moonSurface * 1.15, moonDisc * skyMask);
            }
          }

          // Multi-layered domain-warped cumulus + high cirrus clouds with sunlit tops & storm bases
          if (uCloudDensity > 0.01 && dir.y > 0.015) {
            vec2 skyPlane = dir.xz / (dir.y + 0.16);
            vec2 warp = vec2(
              fbm(skyPlane * 0.65 + vec2(uTime * 0.008, 0.0)),
              fbm(skyPlane * 0.65 + vec2(3.1, uTime * 0.006))
            );
            vec2 cloudUv = skyPlane * 1.15 + warp * 0.48 + vec2(uTime * 0.012, uTime * 0.005);
            float n = fbm(cloudUv);
            float cirrus = fbm(skyPlane * 2.4 + vec2(uTime * 0.018, -uTime * 0.004));

            float thresh = mix(0.66, 0.32, uCloudDensity);
            float cloudAlpha = smoothstep(thresh, thresh + 0.22, n) * smoothstep(0.015, 0.20, dir.y);
            float cirrusAlpha = smoothstep(0.60, 0.85, cirrus) * 0.34 * smoothstep(0.04, 0.3, dir.y);

            // Directional silver-lining sun scattering & dense core self-shadowing
            float coreDensity = smoothstep(thresh, thresh + 0.34, n);
            float silver = pow(sunDot, 8.0) * 0.52 * dayWeight * (1.0 - uStormFactor * 0.55);
            vec3 shadowTint = mix(uCloudColor * 0.64, uCloudColor * 0.38, uStormFactor);
            vec3 litTint = mix(uCloudColor * 1.08, uCloudColor * 0.74, uStormFactor);
            vec3 cloudBase = mix(shadowTint, litTint, 1.0 - coreDensity * 0.65);
            cloudBase += uSunColor * silver * (1.0 - coreDensity * 0.45);
            if (uSunsetFactor > 0.05) {
              cloudBase = mix(cloudBase, vec3(1.0, 0.58, 0.36), uSunsetFactor * 0.50 * (1.0 - coreDensity * 0.45));
            }

            float totalCloud = clamp(cloudAlpha * 0.88 + cirrusAlpha * 0.45, 0.0, 0.94);
            float distFade = smoothstep(0.015, 0.16, dir.y);
            skyCol = mix(skyCol, cloudBase, totalCloud * distFade);
          }

          // Subtle below-horizon ground hemisphere blend so no seam ever appears
          if (dir.y < 0.0) {
            skyCol = mix(uHorizonColor, uHorizonColor * 0.45, clamp(-dir.y * 4.0, 0.0, 1.0));
          }

          gl_FragColor = vec4(skyCol, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.renderOrder = -10;
    this.skyMesh.frustumCulled = false;
    this.skyMesh.userData.skipAO = true;
    scene.add(this.skyMesh);

    this.fog = new THREE.FogExp2(0xaed7fc, 0.00048);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0xaed7fc);

    this.sunLight = new THREE.DirectionalLight(0xfff8ea, 2.35);
    this.sunLight.castShadow = shadowsEnabled && !isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = this.shadowHalfExtent;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 310;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.radius = 2.5;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0xaed7fc, 0x4d5247, 0.92);
    scene.add(this.hemiLight);

    // Rain Streak Particles
    this.rainGeo = new THREE.BufferGeometry();
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 95;
      this.rainPositions[i * 3 + 1] = Math.random() * 45;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 95;
    }
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.28,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(this.rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    scene.add(this.rainPoints);

    this.applyAtmosphere('afternoon', 'sunny', scene);
  }

  public setCloudsEnabled(enabled: boolean) {
    this.cloudsEnabled = enabled;
    this.applyAtmosphere(this.currentTimeOfDay, this.currentWeather, null);
  }

  public setIndoorSuppressed(suppressed: boolean) {
    if (this.indoorSuppressed === suppressed) return;
    this.indoorSuppressed = suppressed;
    this.fog.density = suppressed ? 0 : this.outdoorFogDensity;
    this.sunLight.intensity = suppressed ? 0 : this.outdoorSunIntensity;
  }

  public setShadowQuality(enabled: boolean, size: number, halfExtent = 95) {
    this.sunLight.castShadow = enabled;
    this.shadowMapSize = size;
    if (this.shadowHalfExtent !== halfExtent) {
      this.shadowHalfExtent = halfExtent;
      this.sunLight.shadow.camera.left = -halfExtent;
      this.sunLight.shadow.camera.right = halfExtent;
      this.sunLight.shadow.camera.top = halfExtent;
      this.sunLight.shadow.camera.bottom = -halfExtent;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
    if (this.sunLight.shadow.mapSize.x !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  private applyBlendedPreset(
    a: TimePreset,
    b: TimePreset,
    blend: number,
    weather: WeatherType,
    scene: THREE.Scene | null
  ) {
    const elev = THREE.MathUtils.lerp(a.sunElevation, b.sunElevation, blend);
    const azim = THREE.MathUtils.lerp(a.sunAzimuth, b.sunAzimuth, blend);
    this._sunDir
      .set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), Math.cos(elev) * Math.cos(azim))
      .normalize();

    const nightFactor = THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, blend);
    const sunsetFactor = THREE.MathUtils.lerp(a.sunsetFactor, b.sunsetFactor, blend);
    const envIntensity = THREE.MathUtils.lerp(a.envIntensity, b.envIntensity, blend);

    this.isNightOrDark =
      nightFactor > 0.45 || weather === 'heavy_rain' || weather === 'fog';

    const weatherDim =
      weather === 'heavy_rain'
        ? 0.48
        : weather === 'rain'
        ? 0.65
        : weather === 'cloudy'
        ? 0.78
        : weather === 'fog'
        ? 0.72
        : 1.0;

    this.recommendedEnvIntensity = envIntensity * (0.65 + 0.35 * weatherDim);

    const zenithCol = this._colA.setHex(a.skyZenith).lerp(this._colTemp.setHex(b.skyZenith), blend);
    const midCol = this._colE.setHex(a.skyMid).lerp(this._colTemp.setHex(b.skyMid), blend);
    const horizonCol = this._colB.setHex(a.skyHorizon).lerp(this._colTemp.setHex(b.skyHorizon), blend);
    const cloudCol = this._colC.setHex(a.cloudTint).lerp(this._colTemp.setHex(b.cloudTint), blend);
    const sunCol = this._colF.setHex(a.sunColor).lerp(this._colTemp.setHex(b.sunColor), blend);

    let stormFactor = 0.0;
    if (weather === 'cloudy' || weather === 'rain' || weather === 'heavy_rain') {
      const gray = this._colTemp.setHex(nightFactor > 0.5 ? 0x0f172a : 0x64748b);
      const amt = weather === 'heavy_rain' ? 0.65 : weather === 'rain' ? 0.52 : 0.38;
      stormFactor = weather === 'heavy_rain' ? 1.0 : weather === 'rain' ? 0.68 : 0.25;
      horizonCol.lerp(gray, amt);
      midCol.lerp(gray, amt);
      zenithCol.lerp(gray, amt);
      cloudCol.lerp(this._colD.setHex(0x475569), weather === 'heavy_rain' ? 0.72 : 0.4);
    } else if (weather === 'fog') {
      const fogGray = this._colTemp.setHex(nightFactor > 0.5 ? 0x1e293b : 0xcbd5e1);
      stormFactor = 0.3;
      horizonCol.lerp(fogGray, 0.74);
      midCol.lerp(fogGray, 0.6);
      zenithCol.lerp(fogGray, 0.52);
    }

    this.skyMat.uniforms.uZenithColor.value.copy(zenithCol);
    this.skyMat.uniforms.uMidColor.value.copy(midCol);
    this.skyMat.uniforms.uHorizonColor.value.copy(horizonCol);
    this.skyMat.uniforms.uSunDir.value.copy(this._sunDir);
    this.skyMat.uniforms.uMoonDir.value.copy(this._moonDir);
    this.skyMat.uniforms.uSunColor.value.copy(sunCol);
    this.skyMat.uniforms.uCloudColor.value.copy(cloudCol);
    this.skyMat.uniforms.uStormFactor.value = stormFactor;
    this.skyMat.uniforms.uNightFactor.value = nightFactor;
    this.skyMat.uniforms.uSunsetFactor.value = sunsetFactor;
    this.skyMat.uniforms.uCloudDensity.value = !this.cloudsEnabled
      ? 0.0
      : weather === 'cloudy' || weather === 'rain' || weather === 'heavy_rain'
      ? 0.88
      : weather === 'fog'
      ? 0.6
      : 0.42;

    this.sunLight.color.copy(sunCol);
    this.outdoorSunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, blend) * weatherDim;
    this.sunLight.intensity = this.indoorSuppressed ? 0 : this.outdoorSunIntensity;

    this.hemiLight.color.copy(horizonCol);
    this.hemiLight.groundColor.setHex(a.hemiGround).lerp(this._colTemp.setHex(b.hemiGround), blend);
    this.hemiLight.intensity =
      THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, blend) * (0.72 + 0.28 * weatherDim);

    this.fog.color.copy(horizonCol);
    if (scene && scene.background instanceof THREE.Color) {
      scene.background.copy(horizonCol);
    }

    if (weather === 'fog') {
      this.outdoorFogDensity = 0.0042;
    } else if (weather === 'heavy_rain') {
      this.outdoorFogDensity = 0.0021;
    } else if (weather === 'rain') {
      this.outdoorFogDensity = 0.0013;
    } else if (weather === 'cloudy') {
      this.outdoorFogDensity = 0.0008;
    } else {
      this.outdoorFogDensity = nightFactor > 0.5 ? 0.00085 : 0.00046;
    }
    this.fog.density = this.indoorSuppressed ? 0 : this.outdoorFogDensity;

    this.rainPoints.visible = !this.indoorSuppressed && (weather === 'rain' || weather === 'heavy_rain');
  }

  public applyAtmosphere(timeOfDay: TimeOfDay, weather: WeatherType, scene: THREE.Scene | null) {
    this.currentTimeOfDay = timeOfDay;
    this.currentWeather = weather;
    const idx = CYCLE_ORDER.indexOf(timeOfDay);
    if (idx >= 0) {
      this.dynamicPhase = idx / CYCLE_ORDER.length;
    }
    const preset = TIME_PRESETS[timeOfDay];
    this.applyBlendedPreset(preset, preset, 0, weather, scene);
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    dynamicTime: boolean,
    scene: THREE.Scene,
    onTimeChange?: (t: TimeOfDay) => void
  ) {
    this.elapsedClock += dt;
    this.skyMat.uniforms.uTime.value = this.elapsedClock;
    this.skyMesh.position.set(playerX, playerY, playerZ);

    // Smooth continuous dynamic day/night interpolation
    if (dynamicTime) {
      this.dynamicPhase = (this.dynamicPhase + dt * 0.008) % 1;
      const scaled = this.dynamicPhase * CYCLE_ORDER.length;
      const idxA = Math.floor(scaled) % CYCLE_ORDER.length;
      const idxB = (idxA + 1) % CYCLE_ORDER.length;
      const frac = scaled - Math.floor(scaled);
      const tA = CYCLE_ORDER[idxA];
      const tB = CYCLE_ORDER[idxB];
      this.applyBlendedPreset(TIME_PRESETS[tA], TIME_PRESETS[tB], frac, this.currentWeather, scene);
      if (tA !== this.currentTimeOfDay) {
        this.currentTimeOfDay = tA;
        onTimeChange?.(tA);
      }
    }

    // Texel-snapped directional shadow frustum eliminates shadow edge shimmering while moving
    const texelSize = (this.shadowHalfExtent * 2) / Math.max(256, this.shadowMapSize);
    this._lightRight.crossVectors(this._worldUp, this._sunDir).normalize();
    this._lightUp.crossVectors(this._sunDir, this._lightRight).normalize();

    const projRight =
      Math.round((playerX * this._lightRight.x + playerY * this._lightRight.y + playerZ * this._lightRight.z) / texelSize) *
      texelSize;
    const projUp =
      Math.round((playerX * this._lightUp.x + playerY * this._lightUp.y + playerZ * this._lightUp.z) / texelSize) *
      texelSize;
    const projFwd = playerX * this._sunDir.x + playerY * this._sunDir.y + playerZ * this._sunDir.z;

    const snapX = this._lightRight.x * projRight + this._lightUp.x * projUp + this._sunDir.x * projFwd;
    const snapY = this._lightRight.y * projRight + this._lightUp.y * projUp + this._sunDir.y * projFwd;
    const snapZ = this._lightRight.z * projRight + this._lightUp.z * projUp + this._sunDir.z * projFwd;

    this.sunLight.target.position.set(snapX, snapY, snapZ);
    this.sunLight.position.set(
      snapX + this._sunDir.x * 130,
      snapY + this._sunDir.y * 130,
      snapZ + this._sunDir.z * 130
    );
    this.sunLight.target.updateMatrixWorld();

    if (this.rainPoints.visible) {
      this.rainPoints.position.set(playerX, playerY, playerZ);
      const isHeavy = this.currentWeather === 'heavy_rain';
      const speed = isHeavy ? 46 : 32;
      const windX = isHeavy ? 6.5 : 2.5;
      const activeCount = isHeavy ? this.rainCount : Math.floor(this.rainCount * 0.55);
      this.rainGeo.setDrawRange(0, activeCount);
      for (let i = 0; i < activeCount; i++) {
        let rx = this.rainPositions[i * 3] + windX * dt;
        let ry = this.rainPositions[i * 3 + 1] - speed * dt;
        if (rx > 47.5) rx -= 95;
        if (ry < -2) {
          ry = 38 + Math.random() * 8;
        }
        this.rainPositions[i * 3] = rx;
        this.rainPositions[i * 3 + 1] = ry;
      }
      (this.rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose() {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.rainGeo.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
  }
}
