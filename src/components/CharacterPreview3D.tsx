import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, RotateCcw, RotateCw, User } from 'lucide-react';
import {
  getHairstyleItemById,
  getHatItemById,
  getPantsItemById,
  getShoeItemById,
  getSkinToneById,
  getTopItemById,
} from '../game/data/characterItems';
import { buildProtagonistMesh, CharacterModel } from '../game/engine/CharacterController';
import { CharacterAppearance } from '../game/types';

export type CharacterCameraFraming = 'full' | 'head';

interface CharacterPreview3DProps {
  appearance: CharacterAppearance;
  framing: CharacterCameraFraming;
  accentColor?: string;
  isPreviewingUnowned?: boolean;
  onToggleFraming?: () => void;
}

export const CharacterPreview3D: React.FC<CharacterPreview3DProps> = ({
  appearance,
  framing,
  accentColor = '#38bdf8',
  isPreviewingUnowned = false,
  onToggleFraming,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const yawOffsetRef = useRef(0.32);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const autoSpinRef = useRef(true);
  const targetFramingRef = useRef<CharacterCameraFraming>(framing);
  targetFramingRef.current = framing;
  const [fallbackActive, setFallbackActive] = useState(false);

  const sceneRefs = useRef<{
    camera: THREE.PerspectiveCamera;
    rimLight: THREE.DirectionalLight;
    ringMat: THREE.MeshBasicMaterial;
    built: CharacterModel;
    camPos: THREE.Vector3;
    lookPos: THREE.Vector3;
  } | null>(null);

  const topItem = getTopItemById(appearance.topId);
  const pantsItem = getPantsItemById(appearance.pantsId);
  const shoeItem = getShoeItemById(appearance.shoesId);
  const hatItem = getHatItemById(appearance.hatId);
  const hairItem = getHairstyleItemById(appearance.hairstyleId);
  const skinPreset = getSkinToneById(appearance.skinToneId);

  // Single persistent WebGLRenderer + RoomEnvironment PMREM for Android performance
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let rafId = 0;
    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const extraDisposables: Array<{ dispose: () => void }> = [];

    try {
      const width = Math.max(200, container.clientWidth || 320);
      const height = Math.max(170, container.clientHeight || 280);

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
      renderer.toneMappingExposure = 1.12;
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

      const camera = new THREE.PerspectiveCamera(35, width / height, 0.08, 16);
      const startCamY = targetFramingRef.current === 'head' ? 1.58 : 1.14;
      const startCamZ = targetFramingRef.current === 'head' ? 1.24 : 3.05;
      const startLookY = targetFramingRef.current === 'head' ? 1.50 : 0.94;
      const camPos = new THREE.Vector3(0, startCamY, startCamZ);
      const lookPos = new THREE.Vector3(0, startLookY, 0);
      camera.position.copy(camPos);
      camera.lookAt(lookPos);

      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.12);
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
      keyLight.position.set(1.8, 2.7, 2.4);
      const fillLight = new THREE.DirectionalLight(0xfde68a, 0.55);
      fillLight.position.set(-1.6, 1.4, 1.6);
      const rimLight = new THREE.DirectionalLight(accentColor, 1.4);
      rimLight.position.set(-2.1, 1.9, -2.0);
      scene.add(hemi, keyLight, fillLight, rimLight);

      const pedestalGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.06, 36);
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.68,
        roughness: 0.34,
      });
      const ringGeo = new THREE.RingGeometry(0.62, 0.65, 40);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        side: THREE.DoubleSide,
      });
      extraDisposables.push(pedestalGeo, pedestalMat, ringGeo, ringMat);

      const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
      pedestal.position.y = -0.03;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.004;
      scene.add(pedestal, ring);

      const built = buildProtagonistMesh(appearance);
      built.shadow.visible = false;
      built.root.rotation.y = yawOffsetRef.current;
      scene.add(built.root);

      sceneRefs.current = {
        camera,
        rimLight,
        ringMat,
        built,
        camPos,
        lookPos,
      };

      const handleResize = () => {
        if (!renderer || disposed || !container) return;
        const w = Math.max(180, container.clientWidth || 320);
        const h = Math.max(150, container.clientHeight || 280);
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
      const desiredCam = new THREE.Vector3();
      const desiredLook = new THREE.Vector3();

      const renderLoop = (now: number) => {
        if (disposed || !renderer) return;
        rafId = requestAnimationFrame(renderLoop);
        if (isSoftwareGl && now - lastRender < 48) return;
        lastRender = now;

        const dt = Math.min(0.05, (now - prevTime) * 0.001);
        prevTime = now;

        if (!draggingRef.current && autoSpinRef.current) {
          yawOffsetRef.current += dt * 0.36;
        }
        built.root.rotation.y = yawOffsetRef.current;

        // Subtle idle breathing
        const breath = Math.sin(now * 0.0024);
        built.torso.position.y = 0.08 + breath * 0.006;
        built.leftArm.rotation.z = 0.08 + breath * 0.015;
        built.rightArm.rotation.z = -0.08 - breath * 0.015;

        // Smooth camera zoom between full body and head/face close-up
        const isHead = targetFramingRef.current === 'head';
        desiredCam.set(0, isHead ? 1.58 : 1.14, isHead ? 1.24 : 3.05);
        desiredLook.set(0, isHead ? 1.50 : 0.94, 0);
        const alpha = 1 - Math.exp(-dt * 8.5);
        camPos.lerp(desiredCam, alpha);
        lookPos.lerp(desiredLook, alpha);
        camera.position.copy(camPos);
        camera.lookAt(lookPos);

        renderer.render(scene, camera);
      };
      rafId = requestAnimationFrame(renderLoop);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        if (sceneRefs.current?.built) {
          sceneRefs.current.built.dispose();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dynamically apply appearance & accent colors with zero geometry rebuild
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.built.applyAppearance(appearance);
    refs.rimLight.color.set(accentColor);
    refs.ringMat.color.set(accentColor);
  }, [appearance, accentColor]);

  const rotateBy = (deltaRad: number) => {
    autoSpinRef.current = false;
    yawOffsetRef.current += deltaRad;
  };

  return (
    <div
      data-testid="character-3d-preview"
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
        yawOffsetRef.current += dx * 0.015;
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
      className="customize-preview-box relative h-48 sm:h-56 md:h-full md:min-h-[320px] lg:min-h-[380px] w-full overflow-hidden rounded-2xl border border-white/12 bg-[#070b13] cursor-grab active:cursor-grabbing select-none touch-none"
    >
      <div ref={mountRef} className="h-full w-full" />

      {fallbackActive && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 mb-2"
            style={{ backgroundColor: skinPreset.hex }}
          >
            <User className="h-6 w-6 text-slate-950" />
          </div>
          <div className="font-display text-sm font-bold text-white">{topItem.name}</div>
          <div className="mt-1 text-xs text-slate-400">
            {hairItem.name} · {pantsItem.name} · {shoeItem.name}
            {hatItem.shape !== 'none' ? ` · ${hatItem.name}` : ''}
          </div>
        </div>
      )}

      {/* Top Overlay Badges & Framing Toggle */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="rounded-md border border-white/15 bg-[#0a0e17]/92 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider"
            style={{ color: accentColor }}
          >
            LIVE 3D PREVIEW
          </span>
          {isPreviewingUnowned && (
            <span className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-amber-200">
              TRY-ON
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {onToggleFraming && (
            <button
              type="button"
              data-testid="preview-framing-btn"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFraming();
              }}
              className="flex min-h-[40px] items-center gap-1 rounded-lg border border-white/15 bg-[#0a0e17]/92 px-2.5 py-1 text-[10px] font-display font-bold text-slate-200 hover:bg-white/15 active:scale-95 transition cursor-pointer whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5 text-sky-400" />
              <span>{framing === 'head' ? 'FULL BODY' : 'FACE ZOOM'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Touch-Friendly Rotation Controls & Swatches */}
      <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
        <div className="pointer-events-auto flex items-center gap-1">
          <button
            type="button"
            data-testid="preview-rotate-left-btn"
            aria-label="Rotate Character Left"
            onClick={(e) => {
              e.stopPropagation();
              rotateBy(-Math.PI / 4);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0a0e17]/92 text-slate-200 hover:bg-white/15 active:scale-95 transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-testid="preview-rotate-right-btn"
            aria-label="Rotate Character Right"
            onClick={(e) => {
              e.stopPropagation();
              rotateBy(Math.PI / 4);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0a0e17]/92 text-slate-200 hover:bg-white/15 active:scale-95 transition cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-testid="preview-reset-spin-btn"
            aria-label="Reset Rotation and Auto-Spin"
            onClick={(e) => {
              e.stopPropagation();
              yawOffsetRef.current = 0.28;
              autoSpinRef.current = !autoSpinRef.current;
            }}
            className="hidden sm:flex h-10 items-center rounded-lg border border-white/15 bg-[#0a0e17]/92 px-2.5 font-display text-[10px] font-bold text-slate-300 hover:bg-white/15 active:scale-95 transition cursor-pointer whitespace-nowrap"
          >
            360° SPIN
          </button>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg bg-[#0a0e17]/88 px-2 py-1.5 border border-white/10">
          <span
            className="h-3 w-3 rounded-full border border-white/30"
            style={{ backgroundColor: skinPreset.hex }}
            title={skinPreset.name}
          />
          <span
            className="h-3 w-3 rounded-full border border-white/30"
            style={{ backgroundColor: appearance.hairColor }}
            title="Hair Color"
          />
          <span
            className="h-3 w-3 rounded-full border border-white/30"
            style={{ backgroundColor: topItem.color }}
            title={topItem.name}
          />
        </div>
      </div>
    </div>
  );
};
