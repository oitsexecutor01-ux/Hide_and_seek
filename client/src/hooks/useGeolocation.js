import { useEffect, useState, useCallback } from 'react';

export function useGeolocation({ enabled = true, onPosition } = {}) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);
  const [simulated, setSimulated] = useState(false);

  useEffect(() => {
    if (!enabled || simulated) return;
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        };
        setPosition(next);
        setError(null);
        onPosition?.(next);
      },
      (err) => {
        setError(err.message || 'Unable to retrieve GPS location');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 10000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled, simulated, onPosition]);

  const setManualPosition = useCallback(
    (lat, lng) => {
      setSimulated(true);
      const next = { lat, lng, accuracy: 5, timestamp: Date.now() };
      setPosition(next);
      setError(null);
      onPosition?.(next);
    },
    [onPosition]
  );

  return { position, error, simulated, setSimulated, setManualPosition };
}
