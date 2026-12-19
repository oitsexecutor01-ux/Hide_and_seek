import React from 'react';
import { Lock, HeartPulse, ShieldAlert, Banknote } from 'lucide-react';
import { TacticalCard } from '../ui/TacticalCard';

export function JailPanel({
  gameState,
  currentUserId,
  onBecomeApprover,
  onBailoutThief,
}) {
  if (!gameState) return null;

  const me = (gameState.players || []).find((p) => p.userId === currentUserId);
  const caughtThieves = (gameState.players || []).filter(
    (p) => p.team === 'thief' && p.status === 'CAUGHT'
  );
  const bailoutCost = gameState.bailoutCost ?? 1000;
  const canBailout =
    me?.team === 'thief' &&
    me?.status === 'ACTIVE' &&
    !gameState.cashReviveUsed &&
    (gameState.thiefBankCash || 0) >= bailoutCost;

  return (
    <TacticalCard
      title={`Jail Panel (${caughtThieves.length})`}
      icon={Lock}
      accent="slate"
      headerAction={
        <div className="flex flex-col items-end gap-0.5 text-[10px] font-mono text-slate-400">
          <span className="inline-flex items-center gap-1">
            <HeartPulse className="w-3 h-3 text-pink-400" />
            Hospital: {gameState.hospitalReviveUsed ? 'USED' : 'READY'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Banknote className="w-3 h-3 text-amber-400" />
            Bailout ($1000): {gameState.cashReviveUsed ? 'USED' : 'READY'}
          </span>
        </div>
      }
    >
      {caughtThieves.length === 0 ? (
        <p className="text-xs text-slate-500 py-2">No Thieves currently in custody.</p>
      ) : (
        <div className="space-y-2">
          {caughtThieves.map((p) => {
            const isMe = p.userId === currentUserId;
            return (
              <div
                key={p.userId}
                className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-500/30 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-rose-200">
                    {p.username} {isMe ? '(You)' : ''}
                  </span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-rose-900/70 text-rose-200">
                    IN JAIL
                  </span>
                </div>

                {isMe && (
                  <button
                    onClick={onBecomeApprover}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Turn Approver (Join Police)
                  </button>
                )}

                {me?.team === 'thief' && me?.status === 'ACTIVE' && (
                  <button
                    onClick={() => onBailoutThief?.(p.userId)}
                    disabled={!canBailout}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      canBailout
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    {gameState.cashReviveUsed
                      ? 'Cash Bailout Used'
                      : `Bailout for $${bailoutCost}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </TacticalCard>
  );
}
