import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WEAPON_SPECS } from '../game/data/weapons';
import { BuiltWeaponModel, buildWeaponMesh } from '../game/engine/WeaponModels';
import { WeaponId } from '../game/types';

interface WeaponPreview3DProps {
  weaponId: WeaponId;
}

function getWeaponFraming(weaponId: WeaponId) {
  switch (weaponId) {
    case 'pistol':
      return { camZ: 0.86, scale: 1.55, offsetX: 0.04 };
    case 'shotgun':
      return { camZ: 1.26, scale: 1.2, offsetX: 0.08 };
    case 'sniper_rifle':
      return { camZ: 1.56, scale: 1.05, offsetX: 0.08 };
    case 'assault_rifle':
    default:
      return { camZ: 1.24, scale: 1.22, offsetX: 0.08 };
  }
}

export const WeaponPreview3D: React.FC<WeaponPreview3DProps> = ({ weaponId }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const yawOffsetRef = useRef(0.42);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const [fallbackActive, setFallbackActive] = useState(false);

  const sceneRefs = useRef<{
    holder: THREE.Group;
    camera: THREE.PerspectiveCamera;
    rimLight: THREE.DirectionalLight;
    ringMat: THREE.MeshBasicMaterial;
    built: BuiltWeaponModel | null;
  } | null>(null);

  const spec = WEAPON_SPECS[weaponId];

  // Persistent single WebGLRenderer + RoomEnvironment PMREM for zero context churn
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let rafId = 0;
    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const extraDisposables: Array<{ dispose: () => void }> = [];

    try {
      const width = Math.max(240, container.clientWidth || 320);
      const height = Math.max(140, container.clientHeight || 190);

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

      const handleContextLost = (ev: Event) => {
        ev.preventDefault();
        setFallbackActive(true);
      };
      const handleContextRestored = () => {
        setFallbackActive(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      scene.environment = envTex;
      scene.environmentIntensity = 0.85;
      extraDisposables.push(envTex);

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 12);
      camera.position.set(0, 0.12, 1.24);
      camera.lookAt(0, 0.02, 0);

      const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 1.05);
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
      keyLight.position.set(1.8, 2.4, 2.2);
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.55);
      rimLight.position.set(-2.2, 1.2, -1.6);
      scene.add(hemi, keyLight, rimLight);

      const pedestalGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.035, 32);
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.72,
        roughness: 0.3,
      });
      const ringGeo = new THREE.RingGeometry(0.46, 0.485, 36);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
      });
      extraDisposables.push(pedestalGeo, pedestalMat, ringGeo, ringMat);

      const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
      pedestal.position.y = -0.17;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = -0.15;
      scene.add(pedestal, ring);

      const holder = new THREE.Group();
      scene.add(holder);

      sceneRefs.current = {
        holder,
        camera,
        rimLight,
        ringMat,
        built: null,
      };

      const handleResize = () => {
        if (!renderer || disposed || !container) return;
        const w = Math.max(200, container.clientWidth || 320);
        const h = Math.max(120, container.clientHeight || 180);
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
      let lastRender = 0;
      const renderLoop = (now: number) => {
        if (disposed || !renderer) return;
        rafId = requestAnimationFrame(renderLoop);
        if (isSoftwareGl && now - lastRender < 48) return;
        lastRender = now;

        const dt = Math.min(0.05, (now - prevTime) * 0.001);
        prevTime = now;
        if (!draggingRef.current) {
          yawOffsetRef.current += dt * 0.55;
        }
        holder.rotation.y = yawOffsetRef.current;
        holder.position.y = Math.sin(now * 0.0022) * 0.012;
        renderer.render(scene, camera);
      };
      rafId = requestAnimationFrame(renderLoop);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        if (sceneRefs.current?.built) {
          sceneRefs.current.built.dispose();
          sceneRefs.current.built = null;
        }
        sceneRefs.current = null;
        extraDisposables.forEach((d) => d.dispose());
        if (renderer) {
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
          renderer.dispose();
          renderer.domElement.remove();
        }
      };
    } catch {
      setFallbackActive(true);
      return undefined;
    }
  }, []);

  // Swap only the weapon geometry & accent light when switching weapons
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    if (refs.built) {
      refs.holder.remove(refs.built.group);
      refs.built.dispose();
      refs.built = null;
    }

    const built = buildWeaponMesh(weaponId);
    const framing = getWeaponFraming(weaponId);
    built.group.rotation.y = Math.PI * 0.5;
    built.group.scale.setScalar(framing.scale);
    built.group.position.set(framing.offsetX, 0.01, 0);
    refs.holder.add(built.group);
    refs.built = built;

    refs.camera.position.set(0, 0.12, framing.camZ);
    refs.camera.lookAt(0, 0.02, 0);
    refs.rimLight.color.set(spec.accentColor);
    refs.ringMat.color.set(spec.accentColor);
  }, [weaponId, spec.accentColor]);

  return (
    <div
      data-testid="weapon-3d-preview"
      onPointerDown={(e) => {
        draggingRef.current = true;
        pointerIdRef.current = e.pointerId;
        lastXRef.current = e.clientX;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic events
        }
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        if (pointerIdRef.current !== null && pointerIdRef.current !== e.pointerId) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        yawOffsetRef.current += dx * 0.014;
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
      onPointerLeave={() => {
        if (pointerIdRef.current === null) draggingRef.current = false;
      }}
      className="relative h-40 sm:h-48 w-full overflow-hidden rounded-xl border border-white/12 bg-[#080c15] cursor-grab active:cursor-grabbing select-none touch-none"
    >
      <div ref={mountRef} className="h-full w-full" />
      {fallbackActive && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
          <div
            className="font-display text-sm font-bold tracking-wider"
            style={{ color: spec.accentColor }}
          >
            {spec.name}
          </div>
          <div className="mt-1 text-xs text-slate-400">{spec.category}</div>
        </div>
      )}
      <div className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-2">
        <span
          className="rounded border border-white/15 bg-[#0a0e17]/90 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider"
          style={{ color: spec.accentColor }}
        >
          3D INSPECT
        </span>
        <span className="text-[10px] text-slate-400">Drag to rotate</span>
      </div>
    </div>
  );
};
