import { useEffect, useState } from 'react';

export function formatSeconds(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useServerTimer(endsAt, hidingEndsAt, serverNow) {
  const [offsetMs, setOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (serverNow) {
      setOffsetMs(serverNow - Date.now());
    }
  }, [serverNow]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + offsetMs);
    }, 500);
    return () => clearInterval(id);
  }, [offsetMs]);

  const remainingSeconds = endsAt ? Math.max(0, Math.ceil((endsAt - nowMs) / 1000)) : 0;
  const hidingRemainingSeconds = hidingEndsAt
    ? Math.max(0, Math.ceil((hidingEndsAt - nowMs) / 1000))
    : 0;

  return {
    nowMs,
    remainingSeconds,
    hidingRemainingSeconds,
    formattedRemaining: formatSeconds(remainingSeconds),
    formattedHidingRemaining: formatSeconds(hidingRemainingSeconds),
  };
}
