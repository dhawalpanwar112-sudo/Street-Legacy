import React from 'react';
import { Activity, X } from 'lucide-react';
import { PerfDiagnosticsSnapshot } from '../game/types';

interface PerfMonitorOverlayProps {
  perf: PerfDiagnosticsSnapshot;
  onClose: () => void;
}

function formatTriangles(tri: number): string {
  if (tri >= 1_000_000) return `${(tri / 1_000_000).toFixed(2)}M`;
  if (tri >= 1_000) return `${(tri / 1_000).toFixed(1)}k`;
  return String(tri);
}

export const PerfMonitorOverlay: React.FC<PerfMonitorOverlayProps> = ({ perf, onClose }) => {
  const fpsColor =
    perf.fps >= 50
      ? 'text-emerald-400'
      : perf.fps >= 30
      ? 'text-amber-300'
      : 'text-rose-400';

  return (
    <div
      data-testid="dev-perf-monitor"
      className="pointer-events-none fixed right-2 top-14 sm:right-4 sm:top-16 z-30 w-[248px] sm:w-[272px] rounded-xl border border-sky-400/35 bg-[#070b12]/90 px-3 py-2 text-[10px] sm:text-[11px] font-mono-num text-slate-200 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-1 mb-1.5">
        <div className="flex items-center gap-1.5 font-display text-[10px] font-bold tracking-wider text-sky-300">
          <Activity className="h-3.5 w-3.5 text-sky-400" />
          <span>DEV PERF MONITOR</span>
        </div>
        <button
          type="button"
          data-testid="perf-monitor-close-btn"
          onClick={onClose}
          title="Hide Performance Monitor (F3)"
          className="pointer-events-auto rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 leading-tight">
        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">FPS</span>
          <span className={`font-bold text-xs ${fpsColor}`}>{perf.fps.toFixed(1)}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Frame</span>
          <span className="text-white">
            {perf.frameTimeMs.toFixed(1)}
            <span className="text-slate-500 text-[9px]">/{perf.maxFrameTimeMs.toFixed(0)}ms</span>
          </span>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">CPU</span>
          <span className="text-amber-300">{perf.cpuUpdateMs.toFixed(2)} ms</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Sim/Rnd</span>
          <span className="text-slate-200">
            {perf.cpuSimMs.toFixed(1)}/{perf.cpuRenderMs.toFixed(1)}
          </span>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Objects</span>
          <span className="text-white">{perf.renderedObjects.toLocaleString()}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Draws</span>
          <span className="text-sky-300">{perf.drawCalls.toLocaleString()}</span>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Tris</span>
          <span className="text-white">{formatTriangles(perf.triangles)}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Shaders</span>
          <span className="text-slate-200">{perf.shaderPrograms}</span>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">NPCs</span>
          <span className="text-emerald-300">{perf.activeNpcs}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Vehicles</span>
          <span className="text-emerald-300">{perf.activeVehicles}</span>
        </div>

        <div className="col-span-2 flex items-baseline justify-between border-t border-white/10 pt-1 mt-0.5">
          <span className="text-slate-400">Memory</span>
          <span className="text-slate-200">
            {perf.memoryUsedMb !== null
              ? `${perf.memoryUsedMb} / ${perf.memoryLimitMb} MB`
              : 'JS Heap N/A'}
            <span className="text-slate-500"> · G:{perf.geometries} T:{perf.textures}</span>
          </span>
        </div>

        <div className="col-span-2 flex items-baseline justify-between text-[9px] text-slate-400">
          <span className="truncate max-w-[125px] text-slate-300">{perf.zoneLabel}</span>
          <span>
            {perf.renderWidth}×{perf.renderHeight} · {perf.qualityTier}
            {perf.indoorCulled ? ' · culled' : ''}
            {perf.usingComposer ? ' · pp' : ''}
          </span>
        </div>
      </div>
    </div>
  );
};
