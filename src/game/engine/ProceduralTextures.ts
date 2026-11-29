import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltBumpMap: THREE.CanvasTexture;
  asphaltNormalMap: THREE.CanvasTexture;
  asphaltRoughnessMap: THREE.CanvasTexture;
  wetRoadRoughnessMap: THREE.CanvasTexture;
  carPaintFlakeNormalMap: THREE.CanvasTexture;
  highwayMap: THREE.CanvasTexture;
  mountainRoadMap: THREE.CanvasTexture;
  circuitMap: THREE.CanvasTexture;
  dirtMap: THREE.CanvasTexture;
  intersectionMap: THREE.CanvasTexture;
  roadArrowMap: THREE.CanvasTexture;
  speedLimit50PavementMap: THREE.CanvasTexture;
  speedLimit80PavementMap: THREE.CanvasTexture;
  signSpeed50Map: THREE.CanvasTexture;
  signSpeed80Map: THREE.CanvasTexture;
  signStopMap: THREE.CanvasTexture;
  signCurveMap: THREE.CanvasTexture;
  buildingGlassMap: THREE.CanvasTexture;
  buildingGlassEmissive: THREE.CanvasTexture;
  buildingTowerMap: THREE.CanvasTexture;
  buildingTowerEmissive: THREE.CanvasTexture;
  buildingResidentialMap: THREE.CanvasTexture;
  buildingResidentialEmissive: THREE.CanvasTexture;
  buildingMallMap: THREE.CanvasTexture;
  buildingMallEmissive: THREE.CanvasTexture;
  buildingShopMap: THREE.CanvasTexture;
  buildingShopEmissive: THREE.CanvasTexture;
  parkingFacadeMap: THREE.CanvasTexture;
  houseWallMap: THREE.CanvasTexture;
  houseWallEmissive: THREE.CanvasTexture;
  roofShingleMap: THREE.CanvasTexture;
  tunnelStoneMap: THREE.CanvasTexture;
  petrolCanopyMap: THREE.CanvasTexture;
  highwayGantryMap: THREE.CanvasTexture;
  woodBarkMap: THREE.CanvasTexture;
  waterRippleMap: THREE.CanvasTexture;
  showroomFloorMap: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  lightPoolMap: THREE.CanvasTexture;
  particleSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeTex(
  canvas: HTMLCanvasElement,
  aniso: number,
  srgb = true,
  repeat = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = aniso;
  return tex;
}

function fillAggregateNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseR: number,
  baseG: number,
  baseB: number,
  spread: number
) {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  let s = (w * 31 + h * 17 + baseR) | 1;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const n = ((s >>> 24) / 255 - 0.5) * spread;
    d[i] = Math.max(0, Math.min(255, baseR + n));
    d[i + 1] = Math.max(0, Math.min(255, baseG + n));
    d[i + 2] = Math.max(0, Math.min(255, baseB + n + 2));
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function makeRoadDecalText(text: string, subArrow: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
  if (subArrow) {
    // Crisp lane forward + right/straight arrow
    ctx.fillRect(114, 150, 28, 280);
    ctx.beginPath();
    ctx.moveTo(128, 40);
    ctx.lineTo(54, 170);
    ctx.lineTo(202, 170);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = 'bold 124px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 256);
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.beginPath();
    ctx.arc(128, 256, 108, 0, Math.PI * 2);
    ctx.stroke();
  }
  return c;
}

function makeRoadSignCanvas(kind: '50' | '80' | 'stop' | 'curve'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);

  if (kind === '50' || kind === '80') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(10, 10, 236, 236);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 104px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kind, 128, 134);
  } else if (kind === 'stop') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(10, 10, 236, 236);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 12;
    ctx.strokeRect(20, 20, 216, 216);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', 128, 132);
  } else {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(10, 10, 236, 236);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 12;
    ctx.strokeRect(20, 20, 216, 216);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(86, 198);
    ctx.quadraticCurveTo(82, 118, 158, 78);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(186, 62);
    ctx.lineTo(132, 54);
    ctx.lineTo(156, 104);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

function drawBitumenSeams(ctx: CanvasRenderingContext2D, w: number, h: number, seedOffset: number) {
  let s = (w * 73 + seedOffset * 131) | 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  ctx.strokeStyle = 'rgba(10, 12, 18, 0.36)';
  ctx.lineCap = 'round';
  for (let c = 0; c < 6; c++) {
    ctx.lineWidth = 1.2 + rnd() * 1.4;
    let cx = 60 + rnd() * (w - 120);
    let cy = rnd() * h;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let step = 0; step < 5; step++) {
      cx += (rnd() - 0.5) * 90;
      cy += 35 + rnd() * 65;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(16, Math.max(1, maxAnisotropy));

  // 1A. High-Definition City Asphalt Texture (1024x1024 multi-scale aggregate, seams, tracks & crisp lines)
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 1024;
  asphaltCanvas.height = 1024;
  const actx = asphaltCanvas.getContext('2d')!;
  fillAggregateNoise(actx, 1024, 1024, 37, 40, 47, 24);
  drawBitumenSeams(actx, 1024, 1024, 11);
  // Dual lane tire wear wheel tracks
  actx.fillStyle = 'rgba(12, 15, 22, 0.24)';
  actx.fillRect(184, 0, 124, 1024);
  actx.fillRect(716, 0, 124, 1024);
  // Crisp white shoulder edge lines with subtle weathered noise
  actx.fillStyle = '#e2e8f0';
  actx.fillRect(28, 0, 18, 1024);
  actx.fillRect(978, 0, 18, 1024);
  // Double solid amber-yellow center divider
  actx.fillStyle = '#f59e0b';
  actx.fillRect(490, 0, 16, 1024);
  actx.fillRect(518, 0, 16, 1024);
  const asphaltMap = makeTex(asphaltCanvas, aniso);

  // 1B. Asphalt Micro-Bump Map & Tangent-Space Normal Map (Linear 512x512 Sobel gradient)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const heightBuf = new Float32Array(512 * 512);
  let hs = 918273;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      hs = (hs * 1664525 + 1013904223) >>> 0;
      const fine = (hs >>> 24) / 255;
      const macro =
        Math.sin((x / 512) * Math.PI * 12) * Math.cos((y / 512) * Math.PI * 12) * 0.18 +
        Math.sin((x / 512) * Math.PI * 24 + 1.2) * Math.sin((y / 512) * Math.PI * 24) * 0.1;
      heightBuf[y * 512 + x] = fine * 0.72 + (macro + 0.28) * 0.5;
    }
  }
  const bumpImg = bumpCtx.createImageData(512, 512);
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = 512;
  normalCanvas.height = 512;
  const nctx = normalCanvas.getContext('2d')!;
  const normImg = nctx.createImageData(512, 512);
  const strength = 2.6;
  for (let y = 0; y < 512; y++) {
    const ym = (y + 511) & 511;
    const yp = (y + 1) & 511;
    for (let x = 0; x < 512; x++) {
      const xm = (x + 511) & 511;
      const xp = (x + 1) & 511;
      const idx = y * 512 + x;
      const hv = Math.max(0, Math.min(255, Math.round(heightBuf[idx] * 255)));
      const p4 = idx * 4;
      bumpImg.data[p4] = hv;
      bumpImg.data[p4 + 1] = hv;
      bumpImg.data[p4 + 2] = hv;
      bumpImg.data[p4 + 3] = 255;

      const dX = (heightBuf[y * 512 + xp] - heightBuf[y * 512 + xm]) * strength;
      const dY = (heightBuf[yp * 512 + x] - heightBuf[ym * 512 + x]) * strength;
      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      normImg.data[p4] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normImg.data[p4 + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normImg.data[p4 + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      normImg.data[p4 + 3] = 255;
    }
  }
  bumpCtx.putImageData(bumpImg, 0, 0);
  nctx.putImageData(normImg, 0, 0);
  const asphaltBumpMap = makeTex(bumpCanvas, aniso, false);
  const asphaltNormalMap = makeTex(normalCanvas, aniso, false);

  // 1C. Dry & Wet-Puddle Roughness Maps (512x512)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rghCtx = roughCanvas.getContext('2d')!;
  fillAggregateNoise(rghCtx, 512, 512, 222, 222, 222, 30);
  rghCtx.fillStyle = 'rgba(155, 155, 155, 0.58)';
  rghCtx.fillRect(92, 0, 68, 512);
  rghCtx.fillRect(352, 0, 68, 512);
  const asphaltRoughnessMap = makeTex(roughCanvas, aniso, false);

  // Seamless tileable Wet Road Puddle Roughness Map (puddles = ~0.07 mirror smooth, damp asphalt = ~0.38)
  const wetCanvas = document.createElement('canvas');
  wetCanvas.width = 512;
  wetCanvas.height = 512;
  const wetCtx = wetCanvas.getContext('2d')!;
  const wetImg = wetCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    const v = (y / 512) * Math.PI * 2;
    for (let x = 0; x < 512; x++) {
      const u = (x / 512) * Math.PI * 2;
      // Seamless multi-harmonic puddle field + deeper water retention in wheel ruts
      const rutBoost =
        Math.exp(-Math.pow((x - 128) / 48, 2)) * 0.25 +
        Math.exp(-Math.pow((x - 384) / 48, 2)) * 0.25;
      const n =
        0.5 +
        0.26 * Math.sin(u * 2 + Math.cos(v * 2)) +
        0.18 * Math.cos(v * 3 - Math.sin(u * 3)) +
        0.12 * Math.sin(u * 5 + v * 4) +
        rutBoost;
      // Puddle where n > 0.62 -> low roughness (16..34), otherwise damp grainy roughness (96..135)
      const puddleFactor = Math.max(0, Math.min(1, (n - 0.58) / 0.16));
      const grain = ((heightBuf[y * 512 + x] - 0.5) * 32);
      const val = Math.max(14, Math.min(200, Math.round(118 * (1 - puddleFactor) + 18 * puddleFactor + grain * (1 - puddleFactor * 0.85))));
      const p4 = (y * 512 + x) * 4;
      wetImg.data[p4] = val;
      wetImg.data[p4 + 1] = val;
      wetImg.data[p4 + 2] = val;
      wetImg.data[p4 + 3] = 255;
    }
  }
  wetCtx.putImageData(wetImg, 0, 0);
  const wetRoadRoughnessMap = makeTex(wetCanvas, aniso, false);

  // 1C-2. Metallic Car Paint Micro-Flake Normal Map (256x256)
  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = 256;
  flakeCanvas.height = 256;
  const flCtx = flakeCanvas.getContext('2d')!;
  const flImg = flCtx.createImageData(256, 256);
  let fs = 424242;
  for (let i = 0; i < flImg.data.length; i += 4) {
    fs = (fs * 1664525 + 1013904223) >>> 0;
    const rx = ((fs >>> 24) / 255 - 0.5) * 0.45;
    fs = (fs * 1664525 + 1013904223) >>> 0;
    const ry = ((fs >>> 24) / 255 - 0.5) * 0.45;
    const inv = 1 / Math.hypot(rx, ry, 1.0);
    flImg.data[i] = Math.round((rx * inv * 0.5 + 0.5) * 255);
    flImg.data[i + 1] = Math.round((ry * inv * 0.5 + 0.5) * 255);
    flImg.data[i + 2] = Math.round((1.0 * inv * 0.5 + 0.5) * 255);
    flImg.data[i + 3] = 255;
  }
  flCtx.putImageData(flImg, 0, 0);
  const carPaintFlakeNormalMap = makeTex(flakeCanvas, aniso, false);
  carPaintFlakeNormalMap.repeat.set(14, 14);

  // 1D. Wide 4-Lane Grand Highway Texture (1024x1024 crisp markings & median)
  const hwCanvas = document.createElement('canvas');
  hwCanvas.width = 1024;
  hwCanvas.height = 1024;
  const hwCtx = hwCanvas.getContext('2d')!;
  fillAggregateNoise(hwCtx, 1024, 1024, 34, 38, 45, 22);
  drawBitumenSeams(hwCtx, 1024, 1024, 29);
  hwCtx.fillStyle = 'rgba(12, 15, 22, 0.25)';
  [132, 356, 668, 892].forEach((tx) => hwCtx.fillRect(tx - 40, 0, 80, 1024));
  hwCtx.fillStyle = '#f1f5f9';
  hwCtx.fillRect(32, 0, 18, 1024);
  hwCtx.fillRect(974, 0, 18, 1024);
  hwCtx.fillStyle = 'rgba(15, 23, 42, 0.48)';
  for (let y = 0; y < 1024; y += 36) {
    hwCtx.fillRect(8, y, 18, 16);
    hwCtx.fillRect(998, y, 18, 16);
  }
  hwCtx.fillStyle = '#f8fafc';
  for (let y = 32; y < 1024; y += 256) {
    hwCtx.fillRect(252, y, 16, 136);
    hwCtx.fillRect(756, y, 16, 136);
  }
  hwCtx.fillStyle = '#fbbf24';
  hwCtx.fillRect(494, 0, 14, 1024);
  hwCtx.fillRect(520, 0, 14, 1024);
  const highwayMap = makeTex(hwCanvas, aniso);

  // 1E. Mountain Pass Road Texture (1024x1024 weathered tarmac + dashed yellow center + fog lines)
  const mtCanvas = document.createElement('canvas');
  mtCanvas.width = 1024;
  mtCanvas.height = 1024;
  const mtCtx = mtCanvas.getContext('2d')!;
  fillAggregateNoise(mtCtx, 1024, 1024, 46, 50, 58, 28);
  drawBitumenSeams(mtCtx, 1024, 1024, 43);
  mtCtx.fillStyle = '#f1f5f9';
  mtCtx.fillRect(36, 0, 18, 1024);
  mtCtx.fillRect(970, 0, 18, 1024);
  mtCtx.fillStyle = '#f59e0b';
  for (let y = 36; y < 1024; y += 256) {
    mtCtx.fillRect(502, y, 20, 144);
  }
  const mountainRoadMap = makeTex(mtCanvas, aniso);

  // 2. Racing Circuit Tarmac (1024x1024 FIA kerbs + rubber racing line + crisp edge borders)
  const circuitCanvas = document.createElement('canvas');
  circuitCanvas.width = 1024;
  circuitCanvas.height = 1024;
  const cctx = circuitCanvas.getContext('2d')!;
  fillAggregateNoise(cctx, 1024, 1024, 30, 34, 42, 20);
  for (let y = 0; y < 1024; y += 128) {
    cctx.fillStyle = (y / 128) % 2 === 0 ? '#ef4444' : '#f8fafc';
    cctx.fillRect(0, y, 56, 128);
    cctx.fillRect(968, y, 56, 128);
  }
  cctx.fillStyle = '#e2e8f0';
  cctx.fillRect(64, 0, 14, 1024);
  cctx.fillRect(946, 0, 14, 1024);
  cctx.fillStyle = 'rgba(8, 10, 14, 0.34)';
  cctx.fillRect(236, 0, 116, 1024);
  cctx.fillRect(672, 0, 116, 1024);
  const circuitMap = makeTex(circuitCanvas, aniso);

  // 3. Dirt Off-Road Texture (1024x1024 soil/gravel grain + rut tracks)
  const dirtCanvas = document.createElement('canvas');
  dirtCanvas.width = 1024;
  dirtCanvas.height = 1024;
  const dctx = dirtCanvas.getContext('2d')!;
  fillAggregateNoise(dctx, 1024, 1024, 134, 88, 52, 48);
  dctx.fillStyle = 'rgba(64, 36, 18, 0.34)';
  dctx.fillRect(240, 0, 112, 1024);
  dctx.fillRect(672, 0, 112, 1024);
  const dirtMap = makeTex(dirtCanvas, aniso);

  // 3B. Urban Intersection Plaza with Zebra Crossings & Stop Lines
  const interCanvas = document.createElement('canvas');
  interCanvas.width = 512;
  interCanvas.height = 512;
  const ictx = interCanvas.getContext('2d')!;
  fillAggregateNoise(ictx, 512, 512, 36, 39, 46, 18);
  // Crisp white stop bars on all 4 approaches
  ictx.fillStyle = '#f8fafc';
  ictx.fillRect(46, 16, 420, 12);
  ictx.fillRect(46, 484, 420, 12);
  ictx.fillRect(16, 46, 12, 420);
  ictx.fillRect(484, 46, 12, 420);
  // Zebra crosswalk stripes on all 4 edges
  for (let i = 68; i < 444; i += 36) {
    ictx.fillRect(i, 36, 20, 54);
    ictx.fillRect(i, 422, 20, 54);
    ictx.fillRect(36, i, 54, 20);
    ictx.fillRect(422, i, 54, 20);
  }
  const intersectionMap = makeTex(interCanvas, aniso, true, false);

  // 3C. Pavement Markings (Directional Arrows & Speed Limit Stencils) + Road Signs
  const roadArrowMap = makeTex(makeRoadDecalText('', true), aniso, true, false);
  const speedLimit50PavementMap = makeTex(makeRoadDecalText('50', false), aniso, true, false);
  const speedLimit80PavementMap = makeTex(makeRoadDecalText('80', false), aniso, true, false);
  const signSpeed50Map = makeTex(makeRoadSignCanvas('50'), aniso, true, false);
  const signSpeed80Map = makeTex(makeRoadSignCanvas('80'), aniso, true, false);
  const signStopMap = makeTex(makeRoadSignCanvas('stop'), aniso, true, false);
  const signCurveMap = makeTex(makeRoadSignCanvas('curve'), aniso, true, false);

  // 4A. Modern Skyscraper Curtain-Wall Glass (Diffuse + Window-Only Emissive)
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 512;
  gCanvas.height = 1024;
  const gctx = gCanvas.getContext('2d')!;
  const geCanvas = document.createElement('canvas');
  geCanvas.width = 512;
  geCanvas.height = 1024;
  const gectx = geCanvas.getContext('2d')!;
  gctx.fillStyle = '#141e2e';
  gctx.fillRect(0, 0, 512, 1024);
  gectx.fillStyle = '#000000';
  gectx.fillRect(0, 0, 512, 1024);
  for (let row = 8; row < 1016; row += 28) {
    gctx.fillStyle = '#263244';
    gctx.fillRect(0, row + 21, 512, 7);
    for (let col = 6; col < 506; col += 32) {
      const lit = Math.random() > 0.36;
      gctx.fillStyle = lit ? '#335c81' : '#1b314b';
      gctx.fillRect(col, row, 24, 20);
      gctx.fillStyle = 'rgba(255,255,255,0.14)';
      gctx.fillRect(col + 2, row + 2, 6, 14);
      if (lit) {
        gectx.fillStyle = Math.random() > 0.45 ? '#fde68a' : '#bae6fd';
        gectx.fillRect(col + 1, row + 1, 22, 18);
      }
    }
  }
  const buildingGlassMap = makeTex(gCanvas, aniso);
  const buildingGlassEmissive = makeTex(geCanvas, aniso);

  // 4B. Corporate Stone/Aluminum Office Tower (Diffuse + Emissive)
  const tCanvas = document.createElement('canvas');
  tCanvas.width = 512;
  tCanvas.height = 1024;
  const tctx = tCanvas.getContext('2d')!;
  const teCanvas = document.createElement('canvas');
  teCanvas.width = 512;
  teCanvas.height = 1024;
  const tectx = teCanvas.getContext('2d')!;
  tctx.fillStyle = '#475569';
  tctx.fillRect(0, 0, 512, 1024);
  tectx.fillStyle = '#000000';
  tectx.fillRect(0, 0, 512, 1024);
  for (let col = 0; col < 512; col += 64) {
    tctx.fillStyle = '#64748b';
    tctx.fillRect(col, 0, 12, 1024);
  }
  for (let row = 12; row < 1010; row += 34) {
    for (let col = 16; col < 496; col += 64) {
      const lit = Math.random() > 0.34;
      tctx.fillStyle = '#1e293b';
      tctx.fillRect(col, row, 42, 20);
      if (lit) {
        tectx.fillStyle = Math.random() > 0.48 ? '#fef08a' : '#e0f2fe';
        tectx.fillRect(col + 2, row + 2, 38, 16);
      }
    }
  }
  const buildingTowerMap = makeTex(tCanvas, aniso);
  const buildingTowerEmissive = makeTex(teCanvas, aniso);

  // 4C. Residential Apartment Brick/Warm Plaster Facade (Diffuse + Emissive)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rctx = rCanvas.getContext('2d')!;
  const reCanvas = document.createElement('canvas');
  reCanvas.width = 512;
  reCanvas.height = 512;
  const rectx = reCanvas.getContext('2d')!;
  rctx.fillStyle = '#786c63';
  rctx.fillRect(0, 0, 512, 512);
  rectx.fillStyle = '#000000';
  rectx.fillRect(0, 0, 512, 512);
  for (let row = 12; row < 500; row += 44) {
    rctx.fillStyle = '#57534e';
    rctx.fillRect(0, row + 32, 512, 8);
    for (let col = 18; col < 494; col += 62) {
      const lit = Math.random() > 0.3;
      rctx.fillStyle = '#292524';
      rctx.fillRect(col, row, 36, 26);
      rctx.fillStyle = '#a8a29e';
      rctx.fillRect(col + 17, row, 2, 26);
      if (lit) {
        rectx.fillStyle = Math.random() > 0.25 ? '#fed7aa' : '#fef3c7';
        rectx.fillRect(col + 2, row + 2, 32, 22);
      }
    }
  }
  const buildingResidentialMap = makeTex(rCanvas, aniso);
  const buildingResidentialEmissive = makeTex(reCanvas, aniso);

  // 4D. Shopping Mall / Hotel Commercial Plaza Facade (Diffuse + Emissive)
  const mCanvas = document.createElement('canvas');
  mCanvas.width = 512;
  mCanvas.height = 256;
  const mctx = mCanvas.getContext('2d')!;
  const meCanvas = document.createElement('canvas');
  meCanvas.width = 512;
  meCanvas.height = 256;
  const mectx = meCanvas.getContext('2d')!;
  mctx.fillStyle = '#1e293b';
  mctx.fillRect(0, 0, 512, 256);
  mectx.fillStyle = '#000000';
  mectx.fillRect(0, 0, 512, 256);
  mctx.fillStyle = '#0284c7';
  mctx.fillRect(0, 22, 512, 16);
  mectx.fillStyle = '#38bdf8';
  mectx.fillRect(0, 24, 512, 12);
  mctx.fillStyle = '#f59e0b';
  mctx.fillRect(0, 44, 512, 8);
  mectx.fillStyle = '#fbbf24';
  mectx.fillRect(0, 45, 512, 6);
  for (let col = 18; col < 490; col += 82) {
    mctx.fillStyle = '#1e3a5f';
    mctx.fillRect(col, 88, 64, 134);
    mectx.fillStyle = '#fef3c7';
    mectx.fillRect(col + 4, 94, 56, 122);
  }
  const buildingMallMap = makeTex(mCanvas, aniso);
  const buildingMallEmissive = makeTex(meCanvas, aniso);

  // 4E. Restaurant / Roadside Shop / Cafe Storefront (Diffuse + Emissive)
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 256;
  const sctx = sCanvas.getContext('2d')!;
  const seCanvas = document.createElement('canvas');
  seCanvas.width = 512;
  seCanvas.height = 256;
  const sectx = seCanvas.getContext('2d')!;
  sctx.fillStyle = '#44403c';
  sctx.fillRect(0, 0, 512, 256);
  sectx.fillStyle = '#000000';
  sectx.fillRect(0, 0, 512, 256);
  sctx.fillStyle = '#b91c1c';
  sctx.fillRect(24, 24, 464, 38);
  sectx.fillStyle = '#fca5a5';
  sectx.fillRect(36, 30, 440, 24);
  sctx.fillStyle = '#1c1917';
  sctx.fillRect(28, 92, 180, 130);
  sctx.fillRect(304, 92, 180, 130);
  sctx.fillStyle = '#334155';
  sctx.fillRect(224, 102, 64, 150);
  sectx.fillStyle = '#fde68a';
  sectx.fillRect(34, 98, 168, 118);
  sectx.fillRect(310, 98, 168, 118);
  sectx.fillStyle = '#fef3c7';
  sectx.fillRect(232, 110, 48, 90);
  const buildingShopMap = makeTex(sCanvas, aniso);
  const buildingShopEmissive = makeTex(seCanvas, aniso);

  // 4F. Multi-level Parking Garage Facade
  const pkCanvas = document.createElement('canvas');
  pkCanvas.width = 512;
  pkCanvas.height = 512;
  const pkctx = pkCanvas.getContext('2d')!;
  pkctx.fillStyle = '#475569';
  pkctx.fillRect(0, 0, 512, 512);
  for (let row = 16; row < 500; row += 96) {
    pkctx.fillStyle = '#0f172a';
    pkctx.fillRect(16, row, 480, 48);
    pkctx.fillStyle = '#64748b';
    for (let p = 128; p < 480; p += 128) {
      pkctx.fillRect(p, row, 18, 48);
    }
    pkctx.fillStyle = '#94a3b8';
    pkctx.fillRect(0, row + 48, 512, 18);
    pkctx.fillStyle = '#f59e0b';
    pkctx.fillRect(0, row + 66, 512, 4);
  }
  const parkingFacadeMap = makeTex(pkCanvas, aniso);

  // 4G. Countryside House & Villa Wall Facade (Warm Brick/Stucco + Window Sills + Night Glow)
  const hwWallCanvas = document.createElement('canvas');
  hwWallCanvas.width = 512;
  hwWallCanvas.height = 256;
  const hwc = hwWallCanvas.getContext('2d')!;
  const hweCanvas = document.createElement('canvas');
  hweCanvas.width = 512;
  hweCanvas.height = 256;
  const hwe = hweCanvas.getContext('2d')!;
  fillAggregateNoise(hwc, 512, 256, 224, 214, 200, 14);
  hwe.fillStyle = '#000000';
  hwe.fillRect(0, 0, 512, 256);
  // Subtle stone base plinth
  hwc.fillStyle = '#64748b';
  hwc.fillRect(0, 216, 512, 40);
  // Framed windows with crossbars and dark shutters
  [54, 198, 342].forEach((wx, idx) => {
    hwc.fillStyle = '#334155';
    hwc.fillRect(wx - 12, 62, 108, 92);
    hwc.fillStyle = '#e2e8f0';
    hwc.fillRect(wx - 4, 68, 92, 80);
    hwc.fillStyle = '#1e293b';
    hwc.fillRect(wx + 2, 74, 80, 68);
    hwc.fillStyle = '#cbd5e1';
    hwc.fillRect(wx + 40, 74, 4, 68);
    hwc.fillRect(wx + 2, 106, 80, 4);
    if (idx !== 1) {
      hwe.fillStyle = '#fde68a';
      hwe.fillRect(wx + 4, 76, 76, 64);
    } else {
      hwe.fillStyle = '#fed7aa';
      hwe.fillRect(wx + 4, 76, 76, 64);
    }
  });
  const houseWallMap = makeTex(hwWallCanvas, aniso);
  const houseWallEmissive = makeTex(hweCanvas, aniso);

  // 4H. Pitched Roof Terracotta / Slate Shingle Pattern
  const rfCanvas = document.createElement('canvas');
  rfCanvas.width = 256;
  rfCanvas.height = 256;
  const rfc = rfCanvas.getContext('2d')!;
  rfc.fillStyle = '#7c2d12';
  rfc.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    const offset = ((y / 24) % 2) * 16;
    for (let x = -16; x < 256; x += 32) {
      rfc.fillStyle = (x + y) % 64 === 0 ? '#9a3412' : '#882b12';
      rfc.fillRect(x + offset + 2, y + 2, 28, 20);
      rfc.fillStyle = 'rgba(0,0,0,0.28)';
      rfc.fillRect(x + offset, y + 21, 32, 3);
    }
  }
  const roofShingleMap = makeTex(rfCanvas, aniso);
  roofShingleMap.repeat.set(3, 3);

  // 4I. Ashlar Granite / Concrete Masonry for Tunnel Portals & Bridge Abutments
  const tsCanvas = document.createElement('canvas');
  tsCanvas.width = 512;
  tsCanvas.height = 512;
  const tsc = tsCanvas.getContext('2d')!;
  fillAggregateNoise(tsc, 512, 512, 92, 98, 108, 22);
  tsc.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  tsc.lineWidth = 4;
  for (let y = 0; y < 512; y += 64) {
    tsc.beginPath();
    tsc.moveTo(0, y);
    tsc.lineTo(512, y);
    tsc.stroke();
    const shift = ((y / 64) % 2) * 64;
    for (let x = shift; x < 512; x += 128) {
      tsc.beginPath();
      tsc.moveTo(x, y);
      tsc.lineTo(x, y + 64);
      tsc.stroke();
    }
  }
  const tunnelStoneMap = makeTex(tsCanvas, aniso);
  tunnelStoneMap.repeat.set(2, 2);

  // 4J. Petrol Station Illuminated Canopy Fascia
  const pcCanvas = document.createElement('canvas');
  pcCanvas.width = 512;
  pcCanvas.height = 128;
  const pcc = pcCanvas.getContext('2d')!;
  pcc.fillStyle = '#0f172a';
  pcc.fillRect(0, 0, 512, 128);
  pcc.fillStyle = '#0284c7';
  pcc.fillRect(0, 0, 512, 24);
  pcc.fillStyle = '#f59e0b';
  pcc.fillRect(0, 106, 512, 22);
  pcc.fillStyle = '#f8fafc';
  pcc.font = 'bold 42px sans-serif';
  pcc.textAlign = 'center';
  pcc.textBaseline = 'middle';
  pcc.fillText('APEX FUEL  •  NITRO+', 256, 66);
  const petrolCanopyMap = makeTex(pcCanvas, aniso, true, false);

  // 4K. Overhead Highway Directional Gantry Signboard
  const hgCanvas = document.createElement('canvas');
  hgCanvas.width = 1024;
  hgCanvas.height = 256;
  const hgc = hgCanvas.getContext('2d')!;
  hgc.fillStyle = '#065f46';
  hgc.fillRect(0, 0, 1024, 256);
  hgc.strokeStyle = '#f8fafc';
  hgc.lineWidth = 10;
  hgc.strokeRect(14, 14, 996, 228);
  hgc.fillStyle = '#f8fafc';
  hgc.fillRect(510, 26, 4, 204);
  hgc.font = 'bold 44px sans-serif';
  hgc.textAlign = 'center';
  hgc.fillText('SOLIS METRO  ↑', 262, 104);
  hgc.fillText('APEX GP CIRCUIT  ↗', 762, 104);
  hgc.fillStyle = '#fde047';
  hgc.font = 'bold 30px sans-serif';
  hgc.fillText('80 KM/H  •  CENTER LANES', 262, 178);
  hgc.fillText('EAGLE CREST PASS  •  EXIT', 762, 178);
  const highwayGantryMap = makeTex(hgCanvas, aniso, true, false);

  // 4L. Tree Bark Texture & Water Ripple Bump Map
  const bkCanvas = document.createElement('canvas');
  bkCanvas.width = 128;
  bkCanvas.height = 256;
  const bkc = bkCanvas.getContext('2d')!;
  fillAggregateNoise(bkc, 128, 256, 86, 60, 44, 24);
  bkc.fillStyle = 'rgba(35, 22, 14, 0.42)';
  for (let x = 4; x < 128; x += 14) {
    bkc.fillRect(x, 0, 4, 256);
  }
  const woodBarkMap = makeTex(bkCanvas, aniso);

  const wrCanvas = document.createElement('canvas');
  wrCanvas.width = 256;
  wrCanvas.height = 256;
  const wrc = wrCanvas.getContext('2d')!;
  fillAggregateNoise(wrc, 256, 256, 128, 128, 128, 24);
  wrc.strokeStyle = 'rgba(210, 210, 210, 0.35)';
  wrc.lineWidth = 3;
  for (let y = 12; y < 256; y += 26) {
    wrc.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4 + y) * 5;
      if (x === 0) wrc.moveTo(x, wy);
      else wrc.lineTo(x, wy);
    }
    wrc.stroke();
  }
  const waterRippleMap = makeTex(wrCanvas, aniso, false);
  waterRippleMap.repeat.set(8, 8);

  // 5. Showroom Polished Terrazzo Floor Texture (1024x1024 sharp for 1440p/4K)
  const srCanvas = document.createElement('canvas');
  srCanvas.width = 1024;
  srCanvas.height = 1024;
  const srctx = srCanvas.getContext('2d')!;
  fillAggregateNoise(srctx, 1024, 1024, 22, 27, 36, 16);
  srctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  srctx.lineWidth = 3;
  for (let g = 0; g <= 1024; g += 128) {
    srctx.beginPath();
    srctx.moveTo(g, 0);
    srctx.lineTo(g, 1024);
    srctx.stroke();
    srctx.beginPath();
    srctx.moveTo(0, g);
    srctx.lineTo(1024, g);
    srctx.stroke();
  }
  const showroomFloorMap = makeTex(srCanvas, aniso);
  showroomFloorMap.repeat.set(8, 8);

  // 6. Carbon Fiber Weave Texture
  const cbCanvas = document.createElement('canvas');
  cbCanvas.width = 128;
  cbCanvas.height = 128;
  const cbctx = cbCanvas.getContext('2d')!;
  cbctx.fillStyle = '#0f1116';
  cbctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const shift = (y / 8) % 2 === 0 ? 0 : 4;
      cbctx.fillStyle = '#1e222b';
      cbctx.fillRect((x + shift) % 128, y, 4, 6);
    }
  }
  const carbonMap = makeTex(cbCanvas, aniso);
  carbonMap.repeat.set(10, 10);

  // 7. Soft Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const shctx = shadowCanvas.getContext('2d')!;
  const grad = shctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.9)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.48)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);

  // 8. Warm White Street Light Ground Illumination Pool Texture
  const lpCanvas = document.createElement('canvas');
  lpCanvas.width = 256;
  lpCanvas.height = 256;
  const lpctx = lpCanvas.getContext('2d')!;
  const lpgrad = lpctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  lpgrad.addColorStop(0, 'rgba(255, 240, 200, 0.72)');
  lpgrad.addColorStop(0.38, 'rgba(255, 224, 165, 0.36)');
  lpgrad.addColorStop(0.75, 'rgba(255, 210, 140, 0.12)');
  lpgrad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  lpctx.fillStyle = lpgrad;
  lpctx.fillRect(0, 0, 256, 256);
  const lightPoolMap = new THREE.CanvasTexture(lpCanvas);
  lightPoolMap.colorSpace = THREE.SRGBColorSpace;

  // 9. Soft Particle Sprite
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pctx = pCanvas.getContext('2d')!;
  const pgrad = pctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pgrad.addColorStop(0, 'rgba(255,255,255,1)');
  pgrad.addColorStop(0.45, 'rgba(255,255,255,0.6)');
  pgrad.addColorStop(1, 'rgba(255,255,255,0)');
  pctx.fillStyle = pgrad;
  pctx.fillRect(0, 0, 64, 64);
  const particleSprite = new THREE.CanvasTexture(pCanvas);

  return {
    asphaltMap,
    asphaltBumpMap,
    asphaltNormalMap,
    asphaltRoughnessMap,
    wetRoadRoughnessMap,
    carPaintFlakeNormalMap,
    highwayMap,
    mountainRoadMap,
    circuitMap,
    dirtMap,
    intersectionMap,
    roadArrowMap,
    speedLimit50PavementMap,
    speedLimit80PavementMap,
    signSpeed50Map,
    signSpeed80Map,
    signStopMap,
    signCurveMap,
    buildingGlassMap,
    buildingGlassEmissive,
    buildingTowerMap,
    buildingTowerEmissive,
    buildingResidentialMap,
    buildingResidentialEmissive,
    buildingMallMap,
    buildingMallEmissive,
    buildingShopMap,
    buildingShopEmissive,
    parkingFacadeMap,
    houseWallMap,
    houseWallEmissive,
    roofShingleMap,
    tunnelStoneMap,
    petrolCanopyMap,
    highwayGantryMap,
    woodBarkMap,
    waterRippleMap,
    showroomFloorMap,
    carbonMap,
    contactShadowMap,
    lightPoolMap,
    particleSprite,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBumpMap.dispose();
      asphaltNormalMap.dispose();
      asphaltRoughnessMap.dispose();
      wetRoadRoughnessMap.dispose();
      carPaintFlakeNormalMap.dispose();
      highwayMap.dispose();
      mountainRoadMap.dispose();
      circuitMap.dispose();
      dirtMap.dispose();
      intersectionMap.dispose();
      roadArrowMap.dispose();
      speedLimit50PavementMap.dispose();
      speedLimit80PavementMap.dispose();
      signSpeed50Map.dispose();
      signSpeed80Map.dispose();
      signStopMap.dispose();
      signCurveMap.dispose();
      buildingGlassMap.dispose();
      buildingGlassEmissive.dispose();
      buildingTowerMap.dispose();
      buildingTowerEmissive.dispose();
      buildingResidentialMap.dispose();
      buildingResidentialEmissive.dispose();
      buildingMallMap.dispose();
      buildingMallEmissive.dispose();
      buildingShopMap.dispose();
      buildingShopEmissive.dispose();
      parkingFacadeMap.dispose();
      houseWallMap.dispose();
      houseWallEmissive.dispose();
      roofShingleMap.dispose();
      tunnelStoneMap.dispose();
      petrolCanopyMap.dispose();
      highwayGantryMap.dispose();
      woodBarkMap.dispose();
      waterRippleMap.dispose();
      showroomFloorMap.dispose();
      carbonMap.dispose();
      contactShadowMap.dispose();
      lightPoolMap.dispose();
      particleSprite.dispose();
    },
  };
}
