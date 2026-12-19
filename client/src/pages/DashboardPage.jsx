import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  LogIn,
  Trophy,
  Shield,
  Crosshair,
  Gamepad2,
  RefreshCw,
  Users,
} from 'lucide-react';
import { TacticalCard } from '../components/ui/TacticalCard';
import { TacticalButton } from '../components/ui/TacticalButton';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export function DashboardPage() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [myRooms, setMyRooms] = useState([]);
  const [publicRooms, setPublicRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const [myRes, pubRes] = await Promise.all([
        api.get('/rooms/my-rooms'),
        api.get('/rooms/public'),
      ]);
      setMyRooms(myRes.data.rooms || []);
      setPublicRooms(pubRes.data.rooms || []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
    loadRooms();
  }, [loadRooms, refreshProfile]);

  const handleJoinPublic = async (room) => {
    try {
      await api.post('/rooms/join', { roomCode: room.roomCode });
      navigate(
        room.status === 'playing' ? `/game/${room.roomCode}` : `/rooms/${room.roomCode}`
      );
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to join room');
    }
  };

  const stats = user?.stats || {};

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">
            Command Center — <span className="text-sky-400">{user?.username}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Review career stats, rejoin active squads, or deploy into a public heist.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/rooms/join">
            <TacticalButton variant="ghost">
              <LogIn className="w-4 h-4" />
              Join by Code
            </TacticalButton>
          </Link>
          <Link to="/rooms/create">
            <TacticalButton>
              <PlusCircle className="w-4 h-4" />
              Create Room
            </TacticalButton>
          </Link>
        </div>
      </div>

      {/* Career Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <TacticalCard accent="sky">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Games Played</p>
              <p className="text-2xl font-black text-white mt-1">{stats.gamesPlayed || 0}</p>
            </div>
            <Gamepad2 className="w-6 h-6 text-sky-400" />
          </div>
        </TacticalCard>

        <TacticalCard accent="gold">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Total Wins</p>
              <p className="text-2xl font-black text-amber-400 mt-1">{stats.wins || 0}</p>
            </div>
            <Trophy className="w-6 h-6 text-amber-400" />
          </div>
        </TacticalCard>

        <TacticalCard accent="police">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Police Games</p>
              <p className="text-2xl font-black text-blue-400 mt-1">{stats.policeGames || 0}</p>
            </div>
            <Shield className="w-6 h-6 text-blue-400" />
          </div>
        </TacticalCard>

        <TacticalCard accent="thief">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Thief Games</p>
              <p className="text-2xl font-black text-red-400 mt-1">{stats.thiefGames || 0}</p>
            </div>
            <Crosshair className="w-6 h-6 text-red-400" />
          </div>
        </TacticalCard>
      </div>

      {/* Rooms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TacticalCard
          title="My Active Rooms"
          icon={Users}
          accent="emerald"
          headerAction={
            <button
              onClick={loadRooms}
              className="text-slate-400 hover:text-white p-1"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          }
        >
          {myRooms.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">
              You are not in any active rooms.
            </p>
          ) : (
            <div className="space-y-2.5">
              {myRooms.map((r) => (
                <div
                  key={r.roomCode}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-900/90 border border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{r.name}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-mono text-sky-400">
                        {r.roomCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {r.players.length}/{r.maxPlayers} players •{' '}
                      <span className="uppercase font-mono text-emerald-400">{r.status}</span>
                    </p>
                  </div>
                  <TacticalButton
                    size="sm"
                    variant={r.status === 'playing' ? 'emerald' : 'primary'}
                    onClick={() =>
                      navigate(
                        r.status === 'playing' ? `/game/${r.roomCode}` : `/rooms/${r.roomCode}`
                      )
                    }
                  >
                    {r.status === 'playing' ? 'Rejoin Match' : 'Enter Lobby'}
                  </TacticalButton>
                </div>
              ))}
            </div>
          )}
        </TacticalCard>

        <TacticalCard title="Public Rooms" icon={RadioIcon} accent="sky">
          {publicRooms.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">
              No public rooms open right now. Create one!
            </p>
          ) : (
            <div className="space-y-2.5">
              {publicRooms.map((r) => (
                <div
                  key={r.roomCode}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-900/90 border border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{r.name}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-mono text-sky-400">
                        {r.roomCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {r.players.length}/{r.maxPlayers} players • {r.settings?.mapRadius || 5}km •{' '}
                      {r.settings?.gameDuration || 20}m
                    </p>
                  </div>
                  <TacticalButton
                    size="sm"
                    disabled={r.status === 'playing' || r.players.length >= r.maxPlayers}
                    onClick={() => handleJoinPublic(r)}
                  >
                    {r.status === 'playing' ? 'In Progress' : 'Join'}
                  </TacticalButton>
                </div>
              ))}
            </div>
          )}
        </TacticalCard>
      </div>
    </div>
  );
}

function RadioIcon(props) {
  return <Users {...props} />;
}
