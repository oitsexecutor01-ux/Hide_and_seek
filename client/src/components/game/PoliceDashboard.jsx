import React from 'react';
import { Shield, Radar, Zap, Crosshair, Radio } from 'lucide-react';
import { TacticalCard } from '../ui/TacticalCard';
import { formatSeconds } from '../../hooks/useServerTimer';

export function PoliceDashboard({
  gameState,
  me,
  nowMs,
  droneMode,
  onToggleDroneMode,
}) {
  if (!gameState || !me) return null;

  const activeThieves = (gameState.players || []).filter(
    (p) => p.team === 'thief' && p.status === 'ACTIVE'
  ).length;
  const caughtThieves = (gameState.players || []).filter(
    (p) => p.team === 'thief' && p.status === 'CAUGHT'
  ).length;
  const droneChargeRemaining = gameState.activeDroneCharge
    ? Math.max(0, Math.ceil((gameState.activeDroneCharge.completesAt - nowMs) / 1000))
    : 0;
  const droneScanRemaining = gameState.activeDroneScan
    ? Math.max(0, Math.ceil((gameState.activeDroneScan.expiresAt - nowMs) / 1000))
    : 0;
  const droneCharges = me.droneCharges || 0;

  return (
    <TacticalCard title="Police Tactical HUD" icon={Shield} accent="police">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
          <p className="text-[10px] font-mono uppercase text-slate-400">Active Thieves</p>
          <p className="text-xl font-black text-red-400">{activeThieves}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
          <p className="text-[10px] font-mono uppercase text-slate-400">Captured</p>
          <p className="text-xl font-black text-emerald-400">{caughtThieves}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
          <p className="text-[10px] font-mono uppercase text-slate-400">Your Captures</p>
          <p className="text-xl font-black text-blue-400">{me.captures || 0}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
          <p className="text-[10px] font-mono uppercase text-slate-400">Capture Range</p>
          <p className="text-xl font-black text-sky-400">{gameState.captureRadiusMeters}m</p>
        </div>
      </div>

      {gameState.activeDroneCharge && (
        <div className="mt-3 p-2.5 rounded-lg bg-sky-950/50 border border-sky-500/40 flex items-center justify-between text-xs text-sky-200">
          <span>
            Charging Drone at <strong>{gameState.activeDroneCharge.poiName}</strong> (stay ≤50m)
          </span>
          <span className="font-mono font-black text-sky-300">
            {formatSeconds(droneChargeRemaining)}
          </span>
        </div>
      )}

      {gameState.activeDroneScan && (
        <div className="mt-3 p-2.5 rounded-lg bg-cyan-950/50 border border-cyan-500/40 flex items-center justify-between text-xs text-cyan-200">
          <span>
            200m Drone Scan Active —{' '}
            <strong>{gameState.activeDroneScan.detectedThieves?.length ?? 0}</strong> detected
          </span>
          <span className="font-mono font-black text-cyan-300">
            {formatSeconds(droneScanRemaining)}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-800/80">
        <button
          onClick={onToggleDroneMode}
          disabled={droneCharges <= 0}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
            droneCharges <= 0
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
              : droneMode
              ? 'bg-cyan-400 text-slate-950 shadow-md animate-pulse'
              : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-md'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          {droneMode
            ? 'Tap Map to Scan 200m (Cancel)'
            : `Launch 200m Drone Scan (${droneCharges} ready)`}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mt-3">
        {gameState.policeRadarAllActive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-xs font-bold text-sky-300">
            <Radar className="w-3.5 h-3.5 animate-spin" />
            All Thieves Revealed (Radar Boost)
          </span>
        )}
        {gameState.fastTrackingActive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-xs font-bold text-blue-300">
            <Zap className="w-3.5 h-3.5" />
            Fast Tracking (15s Leader Pings)
          </span>
        )}
        {me.radarRangeBoostActive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-xs font-bold text-amber-300">
            <Crosshair className="w-3.5 h-3.5" />
            200m Proximity Radar Active
          </span>
        )}
      </div>
    </TacticalCard>
  );
}
