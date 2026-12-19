import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Shield,
  Crosshair,
  Shuffle,
  Sliders,
  Play,
  Copy,
  Check,
  Users,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { TacticalCard } from '../components/ui/TacticalCard';
import { TacticalButton } from '../components/ui/TacticalButton';
import { AlertBanner } from '../components/ui/AlertBanner';
import { RoomSettingsModal } from '../components/lobby/RoomSettingsModal';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { api } from '../services/api';

export function RoomLobbyPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let mounted = true;
    api
      .get(`/rooms/${code}`)
      .then(({ data }) => {
        if (!mounted) return;
        setRoom(data.room);
        if (data.room.status === 'playing') {
          navigate(`/game/${data.room.roomCode}`);
        }
      })
      .catch((err) => {
        if (mounted) setError(err.response?.data?.message || 'Room not found');
      });
    return () => {
      mounted = false;
    };
  }, [code, navigate]);

  useEffect(() => {
    if (!socket || !code) return;

    socket.emit('room:join', { roomCode: code }, (res) => {
      if (res?.ok) setRoom(res.room);
      else if (res?.message) setError(res.message);
    });

    const onUpdated = (updatedRoom) => setRoom(updatedRoom);
    const onMatchStarted = ({ roomCode }) => navigate(`/game/${roomCode}`);

    socket.on('room:updated', onUpdated);
    socket.on('room:match-started', onMatchStarted);

    return () => {
      socket.off('room:updated', onUpdated);
      socket.off('room:match-started', onMatchStarted);
    };
  }, [socket, code, navigate]);

  if (!room) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        {error ? (
          <AlertBanner type="alert" message={error} />
        ) : (
          <p className="text-center text-slate-400">Loading tactical lobby...</p>
        )}
      </div>
    );
  }

  const isHost = room.hostId === user?.id;
  const policePlayers = room.players.filter((p) => p.team === 'police');
  const thiefPlayers = room.players.filter((p) => p.team === 'thief');
  const unassignedPlayers = room.players.filter((p) => p.team === 'unassigned');
  const matchReady = policePlayers.length >= 1 && thiefPlayers.length >= 1;

  const copyCode = () => {
    navigator.clipboard.writeText(room.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const switchTeam = (team) => {
    setError('');
    socket?.emit('room:switch-team', { roomCode: room.roomCode, team }, (res) => {
      if (!res?.ok) setError(res?.message || 'Could not switch team');
    });
  };

  const randomizeTeams = () => {
    setError('');
    socket?.emit('room:randomize-teams', { roomCode: room.roomCode }, (res) => {
      if (!res?.ok) setError(res?.message || 'Failed to randomize teams');
    });
  };

  const startMatch = () => {
    setError('');
    setStarting(true);
    socket?.emit('room:start-match', { roomCode: room.roomCode }, (res) => {
      setStarting(false);
      if (!res?.ok) setError(res?.message || 'Cannot start match');
    });
  };

  const leaveRoom = () => {
    socket?.emit('room:leave', { roomCode: room.roomCode }, () => {
      navigate('/dashboard');
    });
  };

  const renderPlayerRow = (p) => (
    <div
      key={p.userId}
      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800"
    >
      <div className="flex items-center gap-2">
        {p.isOnline ? (
          <Wifi className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-slate-500" />
        )}
        <span className="text-sm font-semibold text-slate-100">{p.username}</span>
        {p.userId === room.hostId && (
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono uppercase">
            Host
          </span>
        )}
        {room.settings?.initialThiefLeaderId === p.userId && (
          <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-mono uppercase">
            Leader
          </span>
        )}
      </div>
      <span className="text-[11px] font-mono text-slate-500">
        {p.isOnline ? 'ONLINE' : 'OFFLINE'}
      </span>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
      {error && <AlertBanner type="alert" message={error} onDismiss={() => setError('')} />}

      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111827] border border-slate-800 rounded-xl p-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-white">{room.name}</h1>
            <button
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-sky-500/40 text-xs font-mono font-bold text-sky-400 hover:bg-slate-800"
            >
              {room.roomCode}
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            Duration: {room.settings?.gameDuration}m • Radius: {room.settings?.mapRadius}km •
            Capture: {room.settings?.captureRadiusMeters}m • Players: {room.players.length}/
            {room.maxPlayers}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHost && (
            <>
              <TacticalButton variant="ghost" size="sm" onClick={() => setShowSettings(true)}>
                <Sliders className="w-3.5 h-3.5" />
                Settings
              </TacticalButton>
              <TacticalButton variant="ghost" size="sm" onClick={randomizeTeams}>
                <Shuffle className="w-3.5 h-3.5" />
                Randomize
              </TacticalButton>
              <TacticalButton
                variant="emerald"
                size="sm"
                disabled={!matchReady || starting}
                onClick={startMatch}
              >
                <Play className="w-3.5 h-3.5" />
                {starting ? 'Deploying...' : 'Start Match'}
              </TacticalButton>
            </>
          )}
          <TacticalButton variant="danger" size="sm" onClick={leaveRoom}>
            <LogOut className="w-3.5 h-3.5" />
            Leave
          </TacticalButton>
        </div>
      </div>

      {!matchReady && (
        <AlertBanner
          type="warning"
          message="Match readiness: At least 1 Police and 1 Thief are required before the host can start."
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <TacticalCard
          title={`Police (${policePlayers.length}/${room.policeMaxSize})`}
          icon={Shield}
          accent="police"
          headerAction={
            <TacticalButton size="sm" variant="police" onClick={() => switchTeam('police')}>
              Join Police
            </TacticalButton>
          }
        >
          <div className="space-y-2">
            {policePlayers.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No officers assigned</p>
            ) : (
              policePlayers.map(renderPlayerRow)
            )}
          </div>
        </TacticalCard>

        <TacticalCard
          title={`Thieves (${thiefPlayers.length}/${room.thiefMaxSize})`}
          icon={Crosshair}
          accent="thief"
          headerAction={
            <TacticalButton size="sm" variant="thief" onClick={() => switchTeam('thief')}>
              Join Thief
            </TacticalButton>
          }
        >
          <div className="space-y-2">
            {thiefPlayers.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No thieves assigned</p>
            ) : (
              thiefPlayers.map(renderPlayerRow)
            )}
          </div>
        </TacticalCard>

        <TacticalCard
          title={`Unassigned (${unassignedPlayers.length})`}
          icon={Users}
          headerAction={
            <TacticalButton size="sm" variant="ghost" onClick={() => switchTeam('unassigned')}>
              Spectate / Wait
            </TacticalButton>
          }
        >
          <div className="space-y-2">
            {unassignedPlayers.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">Everyone has a squad</p>
            ) : (
              unassignedPlayers.map(renderPlayerRow)
            )}
          </div>
        </TacticalCard>
      </div>

      {showSettings && (
        <RoomSettingsModal
          room={room}
          onClose={() => setShowSettings(false)}
          onSaved={(updatedRoom) => {
            setRoom(updatedRoom);
            socket?.emit('room:settings-updated', { roomCode: updatedRoom.roomCode });
          }}
        />
      )}
    </div>
  );
}
