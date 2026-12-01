// src/lib/simClock.ts
/**
 * Lightweight real-time sub-day clock shared between useSimulation, TopBar, and WorldMap
 * so 60fps airplane animation and HH:MM clock stay perfectly synchronized without triggering React re-renders.
 */

interface ClockState {
  dayFraction: number; // 0.000 to <1.000
  lastPerfMs: number;
  lastDateIso: string;
}

const clockState: ClockState = {
  dayFraction: 0.25, // start visual day at 06:00 on initial load
  lastPerfMs: typeof performance !== 'undefined' ? performance.now() : 0,
  lastDateIso: '',
};

/** Called whenever gameDate rolls to a new day. */
export function notifyDayRollover(gameDateIso: string): void {
  if (clockState.lastDateIso === gameDateIso) return;
  clockState.lastDateIso = gameDateIso;
  clockState.dayFraction = 0;
  clockState.lastPerfMs = typeof performance !== 'undefined' ? performance.now() : 0;
}

/** Advance internal clock cleanly using current pause & speed without store mutations. */
export function sampleDayFraction(
  isPaused: boolean,
  isRunning: boolean,
  gameSpeed: number,
  realSecondsPerGameDay: number
): number {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const dtSec = Math.max(0, Math.min(1, (now - clockState.lastPerfMs) / 1000));
  clockState.lastPerfMs = now;

  if (!isPaused && isRunning && realSecondsPerGameDay > 0) {
    const secondsPerDay = realSecondsPerGameDay / Math.max(1, gameSpeed);
    clockState.dayFraction = (clockState.dayFraction + dtSec / secondsPerDay) % 1;
  }
  return clockState.dayFraction;
}

/** Freeze timestamp baseline on pause/resume or speed changes to avoid time jumps. */
export function syncClockAnchor(gameDateIso?: string): void {
  clockState.lastPerfMs = typeof performance !== 'undefined' ? performance.now() : 0;
  if (gameDateIso && clockState.lastDateIso !== gameDateIso) {
    clockState.lastDateIso = gameDateIso;
    clockState.dayFraction = 0;
  }
}

export function formatClockTime(dayFraction: number): string {
  const clamped = ((dayFraction % 1) + 1) % 1;
  const totalMinutes = Math.floor(clamped * 24 * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
