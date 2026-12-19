import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, MapPin } from 'lucide-react';
import { TacticalCard } from '../components/ui/TacticalCard';
import { TacticalButton } from '../components/ui/TacticalButton';
import { api } from '../services/api';

export function CreateRoomPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [policeMaxSize, setPoliceMaxSize] = useState(5);
  const [thiefMaxSize, setThiefMaxSize] = useState(5);
  const [allowTeamSwitch, setAllowTeamSwitch] = useState(true);
  const [gameDuration, setGameDuration] = useState(20);
  const [mapRadius, setMapRadius] = useState(5);
  const [captureRadiusMeters, setCaptureRadiusMeters] = useState(5);
  const [mapCenter, setMapCenter] = useState({ lat: 13.0827, lng: 80.2707 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleUseGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMapCenter({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => setError('GPS permission denied; using default coordinates.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/rooms', {
        name,
        visibility,
        maxPlayers: Number(maxPlayers),
        policeMaxSize: Number(policeMaxSize),
        thiefMaxSize: Number(thiefMaxSize),
        allowTeamSwitch,
        settings: {
          gameDuration: Number(gameDuration),
          mapRadius: Number(mapRadius),
          captureRadiusMeters: Number(captureRadiusMeters),
          mapCenter,
        },
      });
      navigate(`/rooms/${data.room.roomCode}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <TacticalCard
        title="Create Tactical Room"
        subtitle="Configure squad limits, arena GPS center, and capture rules"
        icon={PlusCircle}
        accent="sky"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
              Room Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Downtown Night Heist"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              >
                <option value="public">Public (Browsable)</option>
                <option value="private">Private (Code Only)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                Max Players (2–20)
              </label>
              <input
                type="number"
                min={2}
                max={20}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-blue-400 mb-1">
                Police Max Size
              </label>
              <input
                type="number"
                min={1}
                max={19}
                value={policeMaxSize}
                onChange={(e) => setPoliceMaxSize(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-red-400 mb-1">
                Thief Max Size
              </label>
              <input
                type="number"
                min={1}
                max={19}
                value={thiefMaxSize}
                onChange={(e) => setThiefMaxSize(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                Duration (5–180m)
              </label>
              <input
                type="number"
                min={5}
                max={180}
                value={gameDuration}
                onChange={(e) => setGameDuration(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                Map Radius (1–25km)
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={mapRadius}
                onChange={(e) => setMapRadius(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                Capture Radius (m)
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={captureRadiusMeters}
                onChange={(e) => setCaptureRadiusMeters(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold uppercase text-slate-400">
                Arena Center GPS
              </label>
              <button
                type="button"
                onClick={handleUseGPS}
                className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
              >
                <MapPin className="w-3.5 h-3.5" /> Detect My Location
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="0.000001"
                value={mapCenter.lat}
                onChange={(e) => setMapCenter({ ...mapCenter, lat: Number(e.target.value) })}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white"
              />
              <input
                type="number"
                step="0.000001"
                value={mapCenter.lng}
                onChange={(e) => setMapCenter({ ...mapCenter, lng: Number(e.target.value) })}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allowTeamSwitch}
              onChange={(e) => setAllowTeamSwitch(e.target.checked)}
              className="w-4 h-4 accent-sky-500"
            />
            Allow players to switch teams freely in lobby
          </label>

          <TacticalButton type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating Room...' : 'Launch Lobby'}
          </TacticalButton>
        </form>
      </TacticalCard>
    </div>
  );
}
