import React from 'react';
import { Crosshair, Landmark, EyeOff, ShieldCheck, Zap, Trees, Crown, Radio } from 'lucide-react';
import { TacticalCard } from '../ui/TacticalCard';
import { formatSeconds } from '../../hooks/useServerTimer';

export function ThiefDashboard({ gameState, me, nowMs, onDeployDecoy }) {
  if (!gameState || !me) return null;

  const heistRemaining = gameState.activeHeist
    ? Math.max(0, Math.ceil((gameState.activeHeist.completesAt - nowMs) / 1000))
    : 0;
  const decoyRemaining = gameState.decoyActive
    ? Math.max(0, Math.ceil((gameState.decoyActive.expiresAt - nowMs) / 1000))
    : 0;
  const decoyCost = gameState.decoyCost ?? 250;
  const decoyUsesRemaining = gameState.decoyUsesRemaining ?? 0;
  const canDeployDecoy =
    me.status === 'ACTIVE' &&
    !gameState.decoyActive &&
    decoyUsesRemaining > 0 &&
    (gameState.thiefBankCash || 0) >= decoyCost;

  return (
    <TacticalCard
      title="Thief Crew HUD"
      icon={Crosshair}
      accent="thief"
      headerAction={
        me.isLeader && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-mono font-bold text-amber-300">
            <Crown className="w-3 h-3" /> THIEF LEADER
          </span>
        )
      }
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
          <p className="text-[10px] font-mono uppercase text-slate-400">Crew Bank Cash</p>
          <p className="text-xl font-black text-amber-400">${gameState.thiefBankCash || 0}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
          <p className="text-[10px] font-mono uppercase text-slate-400">Your Loot</p>
          <p className="text-xl font-black text-emerald-400">${me.heistCash || 0}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 col-span-2 sm:col-span-1">
          <p className="text-[10px] font-mono uppercase text-slate-400">Status</p>
          <p
            className={`text-xl font-black ${
              me.status === 'ACTIVE' ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {me.status}
          </p>
        </div>
      </div>

      {gameState.activeHeist && (
        <div className="mt-3 p-3 rounded-lg bg-amber-950/50 border border-amber-500/40 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-amber-200">
            <Landmark className="w-4 h-4 text-amber-400 animate-pulse" />
            <span>
              <strong>{gameState.activeHeist.thiefName}</strong> robbing{' '}
              {gameState.activeHeist.poiName} (stay ≤50m)
            </span>
          </div>
          <span className="font-mono font-black text-amber-300 text-sm">
            {formatSeconds(heistRemaining)}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800/80">
        <button
          onClick={onDeployDecoy}
          disabled={!canDeployDecoy}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
            canDeployDecoy
              ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-md'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          {gameState.decoyActive
            ? `Fake GPS Active (${decoyRemaining}s)`
            : `Deploy Fake GPS ($${decoyCost} • 30s) [${decoyUsesRemaining} left]`}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mt-3">
        {me.stealthActive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-300">
            <EyeOff className="w-3.5 h-3.5" /> Stealth Mode Active
          </span>
        )}
        {me.safeZoneActive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-xs font-bold text-sky-300">
            <ShieldCheck className="w-3.5 h-3.5" /> Safe Zone Shield Active
          </span>
        )}
        {me.speedBoostActive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/20 border border-orange-400/40 text-xs font-bold text-orange-300">
            <Zap className="w-3.5 h-3.5" /> Speed Boost Active
          </span>
        )}
        {me.inParkHiding && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-500/20 border border-green-400/40 text-xs font-bold text-green-300">
            <Trees className="w-3.5 h-3.5" /> Park Hiding Spot
          </span>
        )}
      </div>
    </TacticalCard>
  );
}
