import { randomPointInRadius } from '../utils/geo.js';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

const POI_LABELS = {
  bank: 'City Vault Bank',
  police_boost: 'Tactical Radar Drop',
  petrol_bunk: 'Fuel Depot',
  food_stall: 'Street Food Stall',
  hospital: 'Field Hospital',
  police_station: 'Police Precinct',
  park: 'Central Park',
};

function classifyOverpassTags(tags = {}) {
  if (tags.amenity === 'bank') return 'bank';
  if (tags.amenity === 'fuel') return 'petrol_bunk';
  if (tags.amenity === 'fast_food' || tags.amenity === 'restaurant' || tags.amenity === 'cafe') {
    return 'food_stall';
  }
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') return 'hospital';
  if (tags.amenity === 'police') return 'police_station';
  if (tags.leisure === 'park') return 'park';
  return null;
}

function makePoi({ id, type, name, lat, lng, isSynthetic = false }) {
  return {
    id,
    type,
    name: name || POI_LABELS[type] || type,
    lat,
    lng,
    isSynthetic,
    cashRemaining: type === 'bank' ? 500 : 0,
    collected: false,
    hospitalUsed: false,
    cooldownUntil: null,
  };
}

export class PoiService {
  static async generateMapPois(centerLat, centerLng, radiusKm) {
    const radiusMeters = Math.round(radiusKm * 1000);
    const pois = [];

    try {
      const query = `
        [out:json][timeout:5];
        (
          node["amenity"~"bank|fuel|fast_food|restaurant|cafe|hospital|clinic|police"](around:${radiusMeters},${centerLat},${centerLng});
          node["leisure"="park"](around:${radiusMeters},${centerLat},${centerLng});
        );
        out body 60;
      `;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(OVERPASS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const counts = {};
        for (const el of data.elements || []) {
          const type = classifyOverpassTags(el.tags);
          if (!type || el.lat == null || el.lon == null) continue;
          counts[type] = (counts[type] || 0) + 1;
          if (counts[type] > 6) continue; // cap per type from OSM
          pois.push(
            makePoi({
              id: `osm-${el.id}`,
              type,
              name: el.tags?.name || POI_LABELS[type],
              lat: el.lat,
              lng: el.lon,
              isSynthetic: false,
            })
          );
        }
      }
    } catch {
      // Fallback to synthetic markers seamlessly if Overpass is unreachable or times out
    }

    // Guarantee minimum counts scaled by mapRadius
    const scale = Math.max(1, Math.round(radiusKm / 3));
    const minCounts = {
      bank: Math.min(8, 2 + scale),
      police_boost: Math.min(8, 2 + scale),
      petrol_bunk: Math.min(6, 1 + scale),
      food_stall: Math.min(6, 2 + scale),
      hospital: Math.min(4, 1 + Math.floor(scale / 2)),
      police_station: Math.min(4, 1 + Math.floor(scale / 2)),
      park: Math.min(6, 2 + scale),
    };

    for (const [type, minCount] of Object.entries(minCounts)) {
      const existing = pois.filter((p) => p.type === type).length;
      const needed = Math.max(0, minCount - existing);
      for (let i = 0; i < needed; i += 1) {
        const pt = randomPointInRadius(centerLat, centerLng, radiusKm);
        pois.push(
          makePoi({
            id: `syn-${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type,
            name: `${POI_LABELS[type]} #${existing + i + 1}`,
            lat: pt.lat,
            lng: pt.lng,
            isSynthetic: true,
          })
        );
      }
    }

    return pois;
  }
}
