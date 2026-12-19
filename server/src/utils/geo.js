const EARTH_RADIUS_METERS = 6371000;

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine distance between two GPS coordinates in meters.
 */
export function distanceMeters(lat1, lng1, lat2, lng2) {
  if (
    lat1 == null ||
    lng1 == null ||
    lat2 == null ||
    lng2 == null ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return Infinity;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Generate a uniformly distributed random GPS point within radiusKm of center.
 */
export function randomPointInRadius(centerLat, centerLng, radiusKm, minFraction = 0.08) {
  const radiusMeters = radiusKm * 1000;
  const u = Math.random();
  const r = radiusMeters * Math.sqrt(minFraction * minFraction + (1 - minFraction * minFraction) * u);
  const theta = Math.random() * 2 * Math.PI;

  const dLat = (r * Math.cos(theta)) / EARTH_RADIUS_METERS;
  const dLng =
    (r * Math.sin(theta)) / (EARTH_RADIUS_METERS * Math.cos(toRadians(centerLat)));

  return {
    lat: Number((centerLat + (dLat * 180) / Math.PI).toFixed(6)),
    lng: Number((centerLng + (dLng * 180) / Math.PI).toFixed(6)),
  };
}
