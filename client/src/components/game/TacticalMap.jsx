import React, { useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Circle,
  CircleMarker,
  Marker,
  Polyline,
  Popup,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { Eye, EyeOff, Navigation } from 'lucide-react';

function createDivIcon(color, label, pulse = false) {
  return L.divIcon({
    className: 'custom-tactical-marker',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};border:2px solid #fff;color:#fff;font-weight:800;font-size:11px;box-shadow:0 2px 10px rgba(0,0,0,0.65);${
      pulse ? 'animation:tacticalPulse 1.5s infinite;' : ''
    }">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const POI_META = {
  bank: { color: '#f59e0b', short: '$', label: 'Bank ($500)' },
  police_boost: { color: '#38bdf8', short: 'R', label: 'Radar Boost' },
  petrol_bunk: { color: '#f97316', short: 'F', label: 'Petrol Bunk' },
  food_stall: { color: '#10b981', short: 'S', label: 'Food Stall (Stealth)' },
  hospital: { color: '#ec4899', short: '+', label: 'Hospital (Revive/Shield)' },
  police_station: { color: '#3b82f6', short: 'P', label: 'Police Station' },
  park: { color: '#22c55e', short: 'T', label: 'Park (Hiding)' },
};

function MapClickSimulator({ enabled, onSelect }) {
  useMapEvents({
    click(e) {
      if (enabled) {
        onSelect(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

export function formatZoneRadius(meters) {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2).replace(/\.00$/, '')} km`;
  }
  return `${Math.round(meters)} m`;
}

export function getZoneMeta(zonePercent = 100) {
  if (zonePercent <= 25) {
    return {
      color: '#ef4444',
      label: 'Red Zone',
      badgeClass: 'bg-red-500/20 border-red-500/60 text-red-300',
    };
  }
  if (zonePercent <= 50) {
    return {
      color: '#f97316',
      label: 'Orange Zone',
      badgeClass: 'bg-orange-500/20 border-orange-500/60 text-orange-300',
    };
  }
  if (zonePercent <= 75) {
    return {
      color: '#eab308',
      label: 'Yellow Zone',
      badgeClass: 'bg-yellow-500/20 border-yellow-500/60 text-yellow-300',
    };
  }
  return {
    color: '#22c55e',
    label: 'Green Zone',
    badgeClass: 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300',
  };
}

export function TacticalMap({
  gameState,
  currentUserId,
  myPosition,
  onPoiInteract,
  simulateMode,
  onToggleSimulate,
  onSimulateMove,
  droneMode = false,
  onDroneTarget,
}) {
  const [showPois, setShowPois] = useState(true);

  if (!gameState) return null;

  const center = [gameState.mapCenter.lat, gameState.mapCenter.lng];
  const initialRadiusMeters =
    gameState.initialMapRadiusMeters || (gameState.mapRadius || 5) * 1000;
  const currentRadiusMeters =
    gameState.currentMapRadiusMeters || initialRadiusMeters;
  const zonePercent = gameState.zonePercent ?? 100;
  const zoneMeta = getZoneMeta(zonePercent);

  return (
    <div className="relative w-full h-[420px] sm:h-[520px] rounded-xl overflow-hidden border border-slate-800 shadow-2xl">
      {/* Zone Radius Badge Overlay */}
      <div className="absolute top-3 left-14 z-[400] pointer-events-none">
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border backdrop-blur-md text-xs font-bold shadow-lg ${zoneMeta.badgeClass}`}
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: zoneMeta.color }}
          />
          <span>
            {zoneMeta.label}: {formatZoneRadius(currentRadiusMeters)} ({zonePercent}%)
          </span>
        </div>
      </div>

      {/* Map Controls Overlay */}
      <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
        <button
          onClick={() => setShowPois((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d1422]/90 border border-slate-700 text-xs font-bold text-slate-200 hover:border-sky-400 shadow-lg"
        >
          {showPois ? <Eye className="w-3.5 h-3.5 text-sky-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
          POIs {showPois ? 'ON' : 'OFF'}
        </button>

        <button
          onClick={onToggleSimulate}
          title="Click map to move GPS (useful for indoor testing)"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold shadow-lg ${
            simulateMode
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : 'bg-[#0d1422]/90 text-slate-300 border-slate-700 hover:border-amber-400'
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          {simulateMode ? 'Tap Map = Move' : 'Sim GPS'}
        </button>
      </div>

      <MapContainer center={center} zoom={14} className="w-full h-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickSimulator
          enabled={droneMode || simulateMode}
          onSelect={(lat, lng) => {
            if (droneMode) {
              onDroneTarget?.(lat, lng);
            } else if (simulateMode) {
              onSimulateMove?.(lat, lng);
            }
          }}
        />

        {/* Initial Outer Boundary Reference (when shrunk) */}
        {currentRadiusMeters < initialRadiusMeters && (
          <Circle
            center={center}
            radius={initialRadiusMeters}
            pathOptions={{
              color: '#64748b',
              weight: 1.5,
              dashArray: '4 6',
              fillOpacity: 0,
            }}
          />
        )}

        {/* Active Shrinking Zone Boundary */}
        <Circle
          center={center}
          radius={currentRadiusMeters}
          pathOptions={{
            color: zoneMeta.color,
            weight: 3,
            dashArray: '8 6',
            fillColor: zoneMeta.color,
            fillOpacity: 0.08,
          }}
        >
          <Popup>
            <div className="text-xs space-y-0.5">
              <p className="font-bold">{zoneMeta.label}</p>
              <p>
                Radius: {formatZoneRadius(currentRadiusMeters)} ({zonePercent}%)
              </p>
              <p className="text-slate-400">
                Initial: {formatZoneRadius(initialRadiusMeters)}
              </p>
            </div>
          </Popup>
        </Circle>

        {/* POIs */}
        {showPois &&
          (gameState.pois || []).map((poi) => {
            if (poi.type === 'police_boost' && poi.collected) return null;
            const meta = POI_META[poi.type] || { color: '#94a3b8', short: '?', label: poi.type };
            return (
              <Marker
                key={poi.id}
                position={[poi.lat, poi.lng]}
                icon={createDivIcon(meta.color, meta.short)}
              >
                <Popup>
                  <div className="min-w-[170px] space-y-2 text-xs">
                    <div>
                      <p className="font-bold text-slate-100">{poi.name}</p>
                      <p className="text-slate-400">{meta.label}</p>
                      {poi.type === 'bank' && (
                        <p className="text-amber-400 font-mono mt-0.5">
                          Vault: ${poi.cashRemaining}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => onPoiInteract(poi.id)}
                      className="w-full py-1.5 px-2.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
                    >
                      Trigger (within 50m)
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {/* Active 200m Police Drone Scan */}
        {gameState.activeDroneScan && (
          <>
            <Circle
              center={[gameState.activeDroneScan.lat, gameState.activeDroneScan.lng]}
              radius={gameState.activeDroneScan.radiusMeters || 200}
              pathOptions={{
                color: '#06b6d4',
                weight: 2.5,
                dashArray: '4 4',
                fillColor: '#06b6d4',
                fillOpacity: 0.14,
              }}
            />
            {(gameState.activeDroneScan.detectedThieves || []).map((t) => (
              <Marker
                key={`drone-${t.userId}`}
                position={[t.lat, t.lng]}
                icon={createDivIcon('#ef4444', '!', true)}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold text-red-400">Drone Detected Thief</p>
                    <p>{t.username}</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </>
        )}

        {/* 5-Minute Delayed Thief Footprint Trails (visible to Police) */}
        {(gameState.thiefTrails || []).map((trail) => {
          const coords = trail.points.map((pt) => [pt.lat, pt.lng]);
          const latest = trail.points[trail.points.length - 1];
          return (
            <React.Fragment key={`trail-${trail.userId}`}>
              {coords.length >= 2 && (
                <Polyline
                  positions={coords}
                  pathOptions={{
                    color: '#f97316',
                    weight: 3,
                    dashArray: '4 6',
                    opacity: 0.75,
                  }}
                />
              )}
              {latest && (
                <CircleMarker
                  center={[latest.lat, latest.lng]}
                  radius={5}
                  pathOptions={{
                    color: '#f97316',
                    fillColor: '#fb923c',
                    fillOpacity: 0.85,
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <p className="font-bold text-orange-400">Footprint Trail (5m delayed)</p>
                      <p>{trail.username}</p>
                    </div>
                  </Popup>
                </CircleMarker>
              )}
            </React.Fragment>
          );
        })}

        {/* Fake GPS Decoy (visible to Thieves only) */}
        {gameState.decoyActive && (
          <Marker
            position={[gameState.decoyActive.lat, gameState.decoyActive.lng]}
            icon={createDivIcon('#a855f7', 'D', true)}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-purple-400">Fake GPS Decoy (Active)</p>
                <p>Deployed by {gameState.decoyActive.activatedBy}</p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Thief Leader Last Ping (visible to Police in LEADER_TRACKING) */}
        {gameState.lastBroadcastedLeaderPos && (
          <Marker
            position={[
              gameState.lastBroadcastedLeaderPos.lat,
              gameState.lastBroadcastedLeaderPos.lng,
            ]}
            icon={createDivIcon('#dc2626', 'L', true)}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-red-400">Thief Leader Ping</p>
                <p>{gameState.lastBroadcastedLeaderPos.username}</p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Visible Players */}
        {(gameState.players || []).map((p) => {
          if (!p.locationVisible || p.lat == null || p.lng == null) return null;
          const isMe = p.userId === currentUserId;
          const color =
            p.status === 'CAUGHT' || p.status === 'ELIMINATED'
              ? '#64748b'
              : p.team === 'police'
              ? '#2563eb'
              : '#ef4444';
          const label =
            p.status === 'ELIMINATED'
              ? '✕'
              : p.isLeader
              ? '★'
              : p.team === 'police'
              ? 'P'
              : 'T';

          return (
            <Marker
              key={p.userId}
              position={[p.lat, p.lng]}
              icon={createDivIcon(color, label, isMe)}
            >
              <Popup>
                <div className="text-xs space-y-0.5">
                  <p className="font-bold">
                    {p.username} {isMe ? '(You)' : ''}
                  </p>
                  <p className="uppercase font-mono text-[10px] text-slate-400">
                    {p.team} • {p.status}
                  </p>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Local high-precision GPS ring */}
        {myPosition && (
          <Circle
            center={[myPosition.lat, myPosition.lng]}
            radius={gameState.captureRadiusMeters || 5}
            pathOptions={{
              color: '#10b981',
              weight: 1.5,
              fillOpacity: 0.15,
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}
