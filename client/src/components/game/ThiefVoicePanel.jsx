import React from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff } from 'lucide-react';
import { TacticalCard } from '../ui/TacticalCard';
import { TacticalButton } from '../ui/TacticalButton';
import { useThiefVoiceChat } from '../../hooks/useThiefVoiceChat';

export function ThiefVoicePanel({ roomCode, isThief }) {
  const { joined, muted, peers, error, joinVoice, leaveVoice, toggleMute } =
    useThiefVoiceChat(roomCode, isThief);

  if (!isThief) return null;

  return (
    <TacticalCard
      title="Thief-Only WebRTC Voice"
      subtitle="Encrypted peer-to-peer squad comms"
      icon={Mic}
      accent="thief"
    >
      {error && (
        <div className="mb-3 p-2 rounded bg-red-950/70 border border-red-500/40 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!joined ? (
          <TacticalButton variant="thief" size="sm" onClick={joinVoice}>
            <PhoneCall className="w-3.5 h-3.5" />
            Join Thief Voice
          </TacticalButton>
        ) : (
          <>
            <TacticalButton
              variant={muted ? 'gold' : 'ghost'}
              size="sm"
              onClick={toggleMute}
            >
              {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {muted ? 'Unmute' : 'Mute'}
            </TacticalButton>
            <TacticalButton variant="danger" size="sm" onClick={leaveVoice}>
              <PhoneOff className="w-3.5 h-3.5" />
              Disconnect
            </TacticalButton>
          </>
        )}
      </div>

      {joined && (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] font-mono uppercase text-slate-400">
            Connected Thieves ({peers.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {peers.map((p) => (
              <span
                key={p.userId}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border ${
                  p.isMuted
                    ? 'bg-slate-900 border-slate-700 text-slate-400'
                    : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                }`}
              >
                {p.isMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                {p.username}
              </span>
            ))}
          </div>
        </div>
      )}
    </TacticalCard>
  );
}
