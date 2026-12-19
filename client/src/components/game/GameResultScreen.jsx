import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy, Shield, Crosshair, ArrowLeft } from 'lucide-react';
import { TacticalCard } from '../ui/TacticalCard';
import { TacticalButton } from '../ui/TacticalButton';
import { formatSeconds } from '../../hooks/useServerTimer';

export function GameResultScreen({ result }) {
  const navigate = useNavigate();
  if (!result) return null;

  const isPoliceWin = result.winner === 'POLICE_WIN';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div
        className={`p-6 rounded-2xl border text-center space-y-2 ${
          isPoliceWin
            ? 'bg-blue-950/40 border-blue-500/50'
            : 'bg-red-950/40 border-red-500/50'
        }`}
      >
        <Trophy
          className={`w-10 h-10 mx-auto ${isPoliceWin ? 'text-blue-400' : 'text-red-400'}`}
        />
        <h1 className="text-3xl font-black text-white">
          {isPoliceWin ? 'POLICE VICTORY' : 'THIEF CREW VICTORY'}
        </h1>
        <p className="text-sm text-slate-300">{result.reason}</p>
        <p className="text-xs font-mono text-slate-400">
          Duration: {formatSeconds(result.durationSeconds)} • Crew Heist Cash: $
          {result.thiefBankCash || 0}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <TacticalCard title="Police Team Total" icon={Shield} accent="police">
          <p className="text-3xl font-black text-blue-400">
            {result.teamScores?.police || 0} <span className="text-xs font-mono">PTS</span>
          </p>
        </TacticalCard>
        <TacticalCard title="Thief Team Total" icon={Crosshair} accent="thief">
          <p className="text-3xl font-black text-red-400">
            {result.teamScores?.thief || 0} <span className="text-xs font-mono">PTS</span>
          </p>
        </TacticalCard>
      </div>

      <TacticalCard title="Operative Score Breakdown" accent="gold">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 font-mono uppercase">
              <tr>
                <th className="py-2 pr-3">Player</th>
                <th className="py-2 pr-3">Team</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Win</th>
                <th className="py-2 pr-3">Survival</th>
                <th className="py-2 pr-3">Captures</th>
                <th className="py-2 pr-3">Heist</th>
                <th className="py-2 pr-3">Teamwork</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(result.playerResults || []).map((pr) => (
                <tr key={pr.userId} className="text-slate-200">
                  <td className="py-2.5 pr-3 font-bold">{pr.username}</td>
                  <td className="py-2.5 pr-3 uppercase font-mono">
                    <span className={pr.team === 'police' ? 'text-blue-400' : 'text-red-400'}>
                      {pr.team}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono">{pr.status}</td>
                  <td className="py-2.5 pr-3">{pr.breakdown?.baseWinPoints || 0}</td>
                  <td className="py-2.5 pr-3">{pr.breakdown?.survivalPoints || 0}</td>
                  <td className="py-2.5 pr-3">{pr.breakdown?.capturePoints || 0}</td>
                  <td className="py-2.5 pr-3">{pr.breakdown?.heistPoints || 0}</td>
                  <td className="py-2.5 pr-3">{pr.breakdown?.teamworkPoints || 0}</td>
                  <td className="py-2.5 text-right font-black text-amber-400">{pr.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TacticalCard>

      <div className="flex justify-center">
        <TacticalButton onClick={() => navigate('/dashboard')}>
          <ArrowLeft className="w-4 h-4" />
          Return to Dashboard
        </TacticalButton>
      </div>
    </div>
  );
}
