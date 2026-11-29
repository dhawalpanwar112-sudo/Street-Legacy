import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  additive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startSize: number;
  endSize: number;
  baseAlpha: number;
  r: number;
  g: number;
  b: number;
}

class ParticleLayer {
  private maxParticles: number;
  private pool: ParticleSlot[] = [];
  private positions: Float32Array;
  private colors: Float32Array;
  private sizes: Float32Array;
  private alphas: Float32Array;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private points: THREE.Points;
  private cursor = 0;

  constructor(scene: THREE.Scene, spriteTex: THREE.Texture, maxParticles: number, additive: boolean) {
    this.maxParticles = maxParticles;
    for (let i = 0; i < maxParticles; i++) {
      this.pool.push({
        active: false,
        additive,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        startSize: 1.4,
        endSize: 3.4,
        baseAlpha: 0.5,
        r: 1,
        g: 1,
        b: 1,
      });
    }

    this.positions = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);
    this.sizes = new Float32Array(maxParticles);
    this.alphas = new Float32Array(maxParticles);

    for (let i = 0; i < maxParticles; i++) {
      this.positions[i * 3 + 1] = -999;
      this.sizes[i] = 0;
      this.alphas[i] = 0;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: spriteTex },
        uScale: { value: 290 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uScale;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (uScale / max(1.0, -mvPosition.z)), 1.0, 96.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 10 : 8;
    scene.add(this.points);
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life: number,
    startSize: number,
    endSize: number,
    baseAlpha: number
  ) {
    const slot = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.age = 0;
    slot.life = Math.max(0.05, life);
    slot.startSize = startSize;
    slot.endSize = endSize;
    slot.baseAlpha = baseAlpha;
    slot.r = r;
    slot.g = g;
    slot.b = b;
  }

  public update(dt: number, gravity = 0) {
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      dirty = true;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.positions[i * 3 + 1] = -999;
        this.alphas[i] = 0;
        continue;
      }

      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const drag = Math.exp(-2.8 * dt);
      p.vx *= drag;
      p.vz *= drag;

      const t = p.age / p.life;
      const alphaCurve = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * (1 - t);
      this.positions[i * 3] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;
      this.colors[i * 3] = p.r;
      this.colors[i * 3 + 1] = p.g;
      this.colors[i * 3 + 2] = p.b;
      this.sizes[i] = p.startSize + (p.endSize - p.startSize) * t;
      this.alphas[i] = p.baseAlpha * alphaCurve;
    }

    if (dirty) {
      (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.geometry.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (this.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (this.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(scene: THREE.Scene) {
    scene.remove(this.points);
    this.geometry.dispose();
    this.material.dispose();
  }
}

export class ParticleSystem {
  private scene: THREE.Scene;
  private smokeLayer: ParticleLayer;
  private sparkLayer: ParticleLayer;

  constructor(scene: THREE.Scene, spriteTex: THREE.Texture) {
    this.scene = scene;
    this.smokeLayer = new ParticleLayer(scene, spriteTex, 260, false);
    this.sparkLayer = new ParticleLayer(scene, spriteTex, 120, true);
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life = 0.8,
    startSize = 1.6,
    endSize = 4.2,
    alpha = 0.45
  ) {
    this.smokeLayer.spawn(x, y, z, vx, vy, vz, r, g, b, life, startSize, endSize, alpha);
  }

  public spawnSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r = 1.0,
    g = 0.68,
    b = 0.22,
    life = 0.35,
    startSize = 0.75,
    endSize = 0.15
  ) {
    this.sparkLayer.spawn(x, y, z, vx, vy, vz, r, g, b, life, startSize, endSize, 0.95);
  }

  public update(dt: number) {
    this.smokeLayer.update(dt, 0.35);
    this.sparkLayer.update(dt, -12.0);
  }

  public dispose() {
    this.smokeLayer.dispose(this.scene);
    this.sparkLayer.dispose(this.scene);
  }
}

export class TireSkidSystem {
  private scene: THREE.Scene;
  private maxQuads = 340;
  private cursor = 0;
  private positions: Float32Array;
  private alphas: Float32Array;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const vertCount = this.maxQuads * 4;
    this.positions = new Float32Array(vertCount * 3);
    this.alphas = new Float32Array(vertCount);
    const indices: number[] = [];

    for (let i = 0; i < this.maxQuads; i++) {
      const b = i * 4;
      indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      this.positions[b * 3 + 1] = -999;
      this.positions[(b + 1) * 3 + 1] = -999;
      this.positions[(b + 2) * 3 + 1] = -999;
      this.positions[(b + 3) * 3 + 1] = -999;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geometry.setIndex(indices);

    this.material = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          if (vAlpha < 0.01) discard;
          gl_FragColor = vec4(0.03, 0.04, 0.06, vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -7,
      polygonOffsetUnits: -7,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }

  public addSegment(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    rightX: number,
    rightZ: number,
    halfWidth = 0.16,
    opacity = 0.55
  ) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    if (dx * dx + dz * dz < 0.04) return;

    const base = this.cursor * 4;
    this.cursor = (this.cursor + 1) % this.maxQuads;

    const wx = rightX * halfWidth;
    const wz = rightZ * halfWidth;

    const p = this.positions;
    // v0: start-left, v1: start-right, v2: end-left, v3: end-right
    p[base * 3] = x0 - wx;
    p[base * 3 + 1] = y0 + 0.08;
    p[base * 3 + 2] = z0 - wz;

    p[(base + 1) * 3] = x0 + wx;
    p[(base + 1) * 3 + 1] = y0 + 0.08;
    p[(base + 1) * 3 + 2] = z0 + wz;

    p[(base + 2) * 3] = x1 - wx;
    p[(base + 2) * 3 + 1] = y1 + 0.08;
    p[(base + 2) * 3 + 2] = z1 - wz;

    p[(base + 3) * 3] = x1 + wx;
    p[(base + 3) * 3 + 1] = y1 + 0.08;
    p[(base + 3) * 3 + 2] = z1 + wz;

    this.alphas[base] = opacity;
    this.alphas[base + 1] = opacity;
    this.alphas[base + 2] = opacity;
    this.alphas[base + 3] = opacity;

    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  }

  public clear() {
    for (let i = 0; i < this.maxQuads * 4; i++) {
      this.positions[i * 3 + 1] = -999;
      this.alphas[i] = 0;
    }
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
