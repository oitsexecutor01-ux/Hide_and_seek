import React, { useState } from 'react';
import { Sliders, X, MapPin } from 'lucide-react';
import { TacticalButton } from '../ui/TacticalButton';
import { api } from '../../services/api';

const CAPTURE_PRESETS = [1, 5, 10];

export function RoomSettingsModal({ room, onClose, onSaved }) {
  const [gameDuration, setGameDuration] = useState(room.settings?.gameDuration ?? 20);
  const [mapRadius, setMapRadius] = useState(room.settings?.mapRadius ?? 5);
  const [captureRadiusMeters, setCaptureRadiusMeters] = useState(
    room.settings?.captureRadiusMeters ?? 5
  );
  const [initialThiefLeaderId, setInitialThiefLeaderId] = useState(
    room.settings?.initialThiefLeaderId || ''
  );
  const [mapCenter, setMapCenter] = useState(
    room.settings?.mapCenter || { lat: 13.0827, lng: 80.2707 }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const thiefPlayers = (room.players || []).filter((p) => p.team === 'thief');

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMapCenter({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => setError('Could not read GPS location. Enter coordinates manually.')
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.patch(`/rooms/${room.roomCode}/settings`, {
        gameDuration: Number(gameDuration),
        mapRadius: Number(mapRadius),
        captureRadiusMeters: Number(captureRadiusMeters),
        initialThiefLeaderId: initialThiefLeaderId || null,
        mapCenter,
      });
      onSaved(data.room);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-[#111827] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1422]">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-400" />
            <h2 className="font-bold text-sm uppercase tracking-wider text-slate-100">
              Host Match Settings
            </h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Match Duration: <span className="text-sky-400">{gameDuration} min</span> (5–180)
            </label>
            <input
              type="range"
              min={5}
              max={180}
              value={gameDuration}
              onChange={(e) => setGameDuration(e.target.value)}
              className="w-full accent-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Play Zone Radius: <span className="text-sky-400">{mapRadius} km</span> (1–25)
            </label>
            <input
              type="range"
              min={1}
              max={25}
              value={mapRadius}
              onChange={(e) => setMapRadius(e.target.value)}
              className="w-full accent-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Capture Radius: <span className="text-emerald-400">{captureRadiusMeters}m</span>
            </label>
            <div className="flex items-center gap-2 mb-2">
              {CAPTURE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCaptureRadiusMeters(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition ${
                    Number(captureRadiusMeters) === preset
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {preset}m
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={200}
                value={captureRadiusMeters}
                onChange={(e) => setCaptureRadiusMeters(e.target.value)}
                className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100"
                placeholder="1-200m"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Initial Thief Leader
            </label>
            <select
              value={initialThiefLeaderId}
              onChange={(e) => setInitialThiefLeaderId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-100"
            >
              <option value="">Auto-Assign by Server</option>
              {thiefPlayers.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.username}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Arena Center GPS
              </label>
              <button
                type="button"
                onClick={handleUseMyLocation}
                className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
              >
                <MapPin className="w-3.5 h-3.5" /> Use My GPS
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.000001"
                value={mapCenter.lat}
                onChange={(e) => setMapCenter({ ...mapCenter, lat: Number(e.target.value) })}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100"
                placeholder="Latitude"
              />
              <input
                type="number"
                step="0.000001"
                value={mapCenter.lng}
                onChange={(e) => setMapCenter({ ...mapCenter, lng: Number(e.target.value) })}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100"
                placeholder="Longitude"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <TacticalButton type="button" variant="ghost" onClick={onClose}>
              Cancel
            </TacticalButton>
            <TacticalButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </TacticalButton>
          </div>
        </form>
      </div>
    </div>
  );
}
