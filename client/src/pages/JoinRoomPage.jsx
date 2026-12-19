import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { TacticalCard } from '../components/ui/TacticalCard';
import { TacticalButton } from '../components/ui/TacticalButton';
import { api } from '../services/api';

export function JoinRoomPage() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/rooms/join', {
        roomCode: roomCode.trim().toUpperCase(),
      });
      const r = data.room;
      navigate(r.status === 'playing' ? `/game/${r.roomCode}` : `/rooms/${r.roomCode}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to join room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <TacticalCard
          title="Join Room by Code"
          subtitle="Enter the 6-character uppercase tactical room code"
          icon={LogIn}
          accent="sky"
        >
          <form onSubmit={handleJoin} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200">
                {error}
              </div>
            )}
            <input
              type="text"
              required
              maxLength={6}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="A7K9P2"
              className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-center text-2xl font-mono font-black tracking-[0.3em] text-sky-400 uppercase focus:outline-none focus:border-sky-500"
            />
            <TacticalButton type="submit" className="w-full" disabled={loading}>
              {loading ? 'Connecting...' : 'Enter Lobby'}
            </TacticalButton>
          </form>
        </TacticalCard>
      </div>
    </div>
  );
}
