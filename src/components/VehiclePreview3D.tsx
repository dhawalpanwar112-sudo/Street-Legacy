import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Car, Lightbulb, RotateCcw, RotateCw } from 'lucide-react';
import { buildCarMesh, CarMeshRig } from '../game/engine/CarBuilder';
import { CarCustomization, CarSpec } from '../game/types';

interface VehiclePreview3DProps {
  car: CarSpec;
  customization: CarCustomization;
  bayLabel?: string;
  isOutsideGarage?: boolean;
  isFavorite?: boolean;
}

function createPreviewShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const VehiclePreview3D: React.FC<VehiclePreview3DProps> = ({
  car,
  customization,
  bayLabel,
  isOutsideGarage = false,
  isFavorite = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef(0.58);
  const pitchRef = useRef(0.2);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const autoSpinRef = useRef(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const headlightsRef = useRef(true);
  headlightsRef.current = headlightsOn;
  const [fallbackActive, setFallbackActive] = useState(false);

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    rig: CarMeshRig | null;
    shadowTex: THREE.CanvasTexture;
    isSoftwareGl: boolean;
    ringMat: THREE.MeshBasicMaterial;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let frameId = 0;
    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const extraDisposables: Array<{ dispose: () => void }> = [];

    try {
      const width = Math.max(220, container.clientWidth || 420);
      const height = Math.max(180, container.clientHeight || 280);

      let isSoftwareGl = false;
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (probe) {
          const ext = probe.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
          const gpu = String(probe.getParameter(param));
          isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
          probe.getExtension('WEBGL_lose_context')?.loseContext();
        }
      } catch {
        isSoftwareGl = false;
      }

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'default',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.domElement.className = 'h-full w-full block';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleLost = (ev: Event) => {
        ev.preventDefault();
        setFallbackActive(true);
      };
      const handleRestored = () => setFallbackActive(false);
      renderer.domElement.addEventListener('webglcontextlost', handleLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      scene.environment = envTex;
      scene.environmentIntensity = 0.95;
      extraDisposables.push(envTex);

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.95);
      const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.0);
      keyLight.position.set(4.5, 6.2, 5.4);
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
      rimLight.position.set(-5.0, 3.2, -4.5);
      scene.add(hemi, keyLight, rimLight);

      const turntableGeo = new THREE.CylinderGeometry(2.85, 3.05, 0.1, 48);
      const turntableMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.72,
        roughness: 0.3,
      });
      const ringGeo = new THREE.RingGeometry(2.82, 2.9, 52);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide });
      const shadowTex = createPreviewShadowTexture();
      extraDisposables.push(turntableGeo, turntableMat, ringGeo, ringMat, shadowTex);

      const turntable = new THREE.Mesh(turntableGeo, turntableMat);
      turntable.position.y = -0.05;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.005;
      scene.add(turntable, ring);

      sceneRef.current = {
        scene,
        camera,
        rig: null,
        shadowTex,
        isSoftwareGl,
        ringMat,
      };

      const handleResize = () => {
        if (!renderer || disposed || !container) return;
        const w = Math.max(200, container.clientWidth || 420);
        const h = Math.max(160, container.clientHeight || 280);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);
      }

      setFallbackActive(false);

      let prevTime = performance.now();
      const afterDraw = (cb: () => void) => {
        if (!renderer || disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      };

      const tick = () => {
        if (disposed || !renderer) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - prevTime) * 0.001);
        prevTime = now;

        if (!draggingRef.current && autoSpinRef.current) {
          yawRef.current += dt * 0.34;
        }

        const refs = sceneRef.current;
        if (refs?.rig) {
          refs.rig.headlightMat.emissiveIntensity = headlightsRef.current ? 2.2 : 0.25;
          refs.rig.brakeLightMat.emissiveIntensity = headlightsRef.current ? 1.0 : 0.25;
        }

        const dist = Math.max(5.0, car.dimensions.length * 1.24);
        const cx = Math.sin(yawRef.current) * dist * Math.cos(pitchRef.current);
        const cz = Math.cos(yawRef.current) * dist * Math.cos(pitchRef.current);
        const cy = 0.72 + Math.sin(pitchRef.current) * dist;
        camera.position.set(cx, cy, cz);
        camera.lookAt(0, 0.58, 0);

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 30);
      } else {
        frameId = requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver?.disconnect();
        if (sceneRef.current?.rig) {
          sceneRef.current.scene.remove(sceneRef.current.rig.root);
          sceneRef.current.rig.dispose();
          sceneRef.current.rig = null;
        }
        sceneRef.current = null;
        extraDisposables.forEach((d) => d.dispose());
        if (renderer) {
          renderer.domElement.removeEventListener('webglcontextlost', handleLost);
          renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
          renderer.dispose();
          renderer.domElement.remove();
        }
      };
    } catch {
      setFallbackActive(true);
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap car mesh whenever selected car or customization changes
  useEffect(() => {
    const refs = sceneRef.current;
    if (!refs) return;

    if (refs.rig) {
      refs.scene.remove(refs.rig.root);
      refs.rig.dispose();
      refs.rig = null;
    }

    const nextRig = buildCarMesh(
      car,
      customization,
      refs.shadowTex,
      false,
      refs.isSoftwareGl
    );
    nextRig.setRiderVisible?.(false);
    nextRig.root.position.set(0, 0, 0);
    refs.scene.add(nextRig.root);
    refs.rig = nextRig;
    refs.ringMat.color.setHex(isFavorite ? 0xf59e0b : 0x38bdf8);
  }, [car, customization, isFavorite]);

  return (
    <div
      data-testid="vehicle-3d-preview"
      onPointerDown={(e) => {
        draggingRef.current = true;
        autoSpinRef.current = false;
        pointerIdRef.current = e.pointerId;
        lastXRef.current = e.clientX;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer events
        }
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        if (pointerIdRef.current !== null && pointerIdRef.current !== e.pointerId) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        yawRef.current -= dx * 0.014;
      }}
      onPointerUp={(e) => {
        draggingRef.current = false;
        pointerIdRef.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        pointerIdRef.current = null;
      }}
      className="relative h-52 sm:h-64 lg:h-72 w-full overflow-hidden rounded-2xl border border-white/12 bg-[#070b14] cursor-grab active:cursor-grabbing select-none touch-none"
    >
      <div ref={mountRef} className="h-full w-full" />

      {fallbackActive && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
          <Car className="h-9 w-9 text-amber-400 mb-2" />
          <div className="font-display text-base font-bold text-white">{car.name}</div>
          <div className="mt-1 text-xs text-slate-400">
            {car.manufacturer} · {car.horsepower} HP · {car.maxSpeedKmh} km/h
          </div>
        </div>
      )}

      {/* Clean unboxed top status line */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-xs">
        <div className="rounded-lg bg-[#090d16]/90 border border-white/10 px-2.5 py-1 text-slate-200 font-medium">
          {bayLabel ? `Bay ${bayLabel}` : 'Personal Bay'}
          <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span>
          <span className={isOutsideGarage ? 'text-amber-300' : 'text-emerald-300'}>
            {isOutsideGarage ? 'Parked in City' : 'In Garage'}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setHeadlightsOn((v) => !v);
          }}
          className={`pointer-events-auto flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
            headlightsOn
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
              : 'border-white/15 bg-[#090d16]/90 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Lightbulb className="h-3.5 w-3.5" />
          <span>Lights</span>
        </button>
      </div>

      {/* Bottom Touch-Friendly Orbit Controls */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Rotate Vehicle Left"
            onClick={(e) => {
              e.stopPropagation();
              autoSpinRef.current = false;
              yawRef.current -= Math.PI / 5;
            }}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#090d16]/90 text-slate-200 hover:bg-white/15 active:scale-95 transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Rotate Vehicle Right"
            onClick={(e) => {
              e.stopPropagation();
              autoSpinRef.current = false;
              yawRef.current += Math.PI / 5;
            }}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#090d16]/90 text-slate-200 hover:bg-white/15 active:scale-95 transition cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              autoSpinRef.current = !autoSpinRef.current;
            }}
            className="flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#090d16]/90 px-3 text-xs font-semibold text-slate-200 hover:bg-white/15 active:scale-95 transition cursor-pointer whitespace-nowrap"
          >
            Spin
          </button>
        </div>

        <div className="rounded-lg bg-[#090d16]/90 border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-400 hidden sm:block">
          Drag to orbit
        </div>
      </div>
    </div>
  );
};
