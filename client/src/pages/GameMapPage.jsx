import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, Radio, Navigation } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { useServerTimer } from '../hooks/useServerTimer';
import {
  TacticalMap,
  formatZoneRadius,
  getZoneMeta,
} from '../components/game/TacticalMap';
import { PoliceDashboard } from '../components/game/PoliceDashboard';
import { ThiefDashboard } from '../components/game/ThiefDashboard';
import { JailPanel } from '../components/game/JailPanel';
import { ThiefVoicePanel } from '../components/game/ThiefVoicePanel';
import { GameResultScreen } from '../components/game/GameResultScreen';
import { AlertBanner } from '../components/ui/AlertBanner';
import { NotificationFeed } from '../components/ui/NotificationFeed';
import { api } from '../services/api';

export function GameMapPage() {
  const { roomCode } = useParams();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [gameState, setGameState] = useState(null);
  const [matchResult, setMatchResult] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [banner, setBanner] = useState(null);
  const [simulateMode, setSimulateMode] = useState(false);
  const [droneMode, setDroneMode] = useState(false);

  const sendLocation = useCallback(
    (pos) => {
      if (!socket || !roomCode) return;
      socket.emit('game:location-update', {
        roomCode,
        lat: pos.lat,
        lng: pos.lng,
        accuracy: pos.accuracy,
      });
    },
    [socket, roomCode]
  );

  const { position, error: gpsError, setSimulated, setManualPosition } = useGeolocation({
    enabled: Boolean(gameState && !matchResult),
    onPosition: sendLocation,
  });

  const {
    nowMs,
    formattedRemaining,
    hidingRemainingSeconds,
    formattedHidingRemaining,
  } = useServerTimer(gameState?.endsAt, gameState?.hidingEndsAt, gameState?.serverNow);

  useEffect(() => {
    if (!socket || !roomCode) return;

    socket.emit('game:join-session', { roomCode }, (res) => {
      if (res?.ok) {
        setGameState(res.state);
      } else {
        api
          .get(`/games/${roomCode}/result`)
          .then(({ data }) => setMatchResult(data.match))
          .catch(() =>
            setBanner({ type: 'alert', message: res?.message || 'Match session unavailable' })
          );
      }
    });

    const onState = (state) => setGameState(state);
    const onNotification = (notif) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 30));
      setBanner({ type: notif.severity || 'info', message: notif.message });
    };
    const onEnded = (summary) => setMatchResult(summary);

    socket.on('game:state', onState);
    socket.on('game:notification', onNotification);
    socket.on('game:ended', onEnded);

    return () => {
      socket.off('game:state', onState);
      socket.off('game:notification', onNotification);
      socket.off('game:ended', onEnded);
    };
  }, [socket, roomCode]);

  const handlePoiInteract = (poiId) => {
    socket?.emit('game:poi-interact', { roomCode, poiId }, (res) => {
      setBanner({
        type: res?.ok ? 'success' : 'warning',
        message: res?.message || 'Action processed',
      });
    });
  };

  const handleDeployDecoy = () => {
    socket?.emit('game:deploy-decoy', { roomCode }, (res) => {
      setBanner({
        type: res?.ok ? 'success' : 'warning',
        message: res?.message || 'Decoy action processed',
      });
    });
  };

  const handleBecomeApprover = () => {
    socket?.emit('game:become-approver', { roomCode }, (res) => {
      setBanner({
        type: res?.ok ? 'info' : 'warning',
        message: res?.message || 'Approver action processed',
      });
    });
  };

  const handleBailoutThief = (targetUserId) => {
    socket?.emit('game:bailout-thief', { roomCode, targetUserId }, (res) => {
      setBanner({
        type: res?.ok ? 'success' : 'warning',
        message: res?.message || 'Bailout action processed',
      });
    });
  };

  const handleLaunchDrone = (lat, lng) => {
    setDroneMode(false);
    socket?.emit('game:launch-drone', { roomCode, lat, lng }, (res) => {
      setBanner({
        type: res?.ok ? 'info' : 'warning',
        message: res?.message || 'Drone scan processed',
      });
    });
  };

  if (matchResult) {
    return <GameResultScreen result={matchResult} />;
  }

  if (!gameState) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-4">
        {banner && <AlertBanner type={banner.type} message={banner.message} />}
        <p className="text-center text-slate-400">Connecting to live tactical GPS feed...</p>
      </div>
    );
  }

  const me = (gameState.players || []).find((p) => p.userId === user?.id);
  const isPolice = me?.team === 'police';
  const isThief = me?.team === 'thief';
  const currentRadiusMeters =
    gameState.currentMapRadiusMeters || (gameState.mapRadius || 5) * 1000;
  const zonePercent = gameState.zonePercent ?? 100;
  const zoneMeta = getZoneMeta(zonePercent);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 space-y-4">
      {/* Top Match Timer & Phase Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111827] border border-slate-800 rounded-xl px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 font-mono text-base font-black text-sky-400">
            <Clock className="w-4 h-4" />
            {formattedRemaining}
          </div>
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400 block">
              Phase
            </span>
            <span
              className={`text-xs sm:text-sm font-black uppercase ${
                gameState.phase === 'HIDING' ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {gameState.phase === 'HIDING'
                ? `Hiding (${formattedHidingRemaining})`
                : 'Leader Tracking Active'}
            </span>
          </div>
          <div
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${zoneMeta.badgeClass}`}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: zoneMeta.color }}
            />
            {formatZoneRadius(currentRadiusMeters)} ({zonePercent}%)
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
          <span className="text-slate-300">Room {gameState.roomCode}</span>
          {gpsError && !simulateMode && (
            <span className="text-amber-400 flex items-center gap-1">
              <Navigation className="w-3 h-3" /> GPS Waiting (use Sim GPS)
            </span>
          )}
        </div>
      </div>

      {banner && (
        <AlertBanner
          type={banner.type}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {gameState.phase === 'HIDING' && hidingRemainingSeconds > 0 && (
        <AlertBanner
          type="warning"
          message={`Hiding Phase: ${formattedHidingRemaining} remaining. Police cannot see Thief locations yet.`}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left/Main Map Column */}
        <div className="lg:col-span-2 space-y-4">
          <TacticalMap
            gameState={gameState}
            currentUserId={user?.id}
            myPosition={position}
            onPoiInteract={handlePoiInteract}
            simulateMode={simulateMode}
            onToggleSimulate={() => {
              const next = !simulateMode;
              setSimulateMode(next);
              setSimulated(next);
            }}
            onSimulateMove={(lat, lng) => setManualPosition(lat, lng)}
            droneMode={droneMode}
            onDroneTarget={handleLaunchDrone}
          />

          {isPolice && (
            <PoliceDashboard
              gameState={gameState}
              me={me}
              nowMs={nowMs}
              droneMode={droneMode}
              onToggleDroneMode={() => setDroneMode((v) => !v)}
            />
          )}
          {isThief && (
            <ThiefDashboard
              gameState={gameState}
              me={me}
              nowMs={nowMs}
              onDeployDecoy={handleDeployDecoy}
            />
          )}
        </div>

        {/* Right Tactical Comms & Jail Column */}
        <div className="space-y-4">
          <ThiefVoicePanel roomCode={gameState.roomCode} isThief={isThief} />
          <JailPanel
            gameState={gameState}
            currentUserId={user?.id}
            onBecomeApprover={handleBecomeApprover}
            onBailoutThief={handleBailoutThief}
          />
          <NotificationFeed notifications={notifications} />
        </div>
      </div>
    </div>
  );
}
