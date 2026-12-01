'use client';
// src/hooks/useSimulation.ts
import { useEffect, useRef, useCallback } from 'react';
import { useGameStore } from '../store/gameStore';
import { GAME_CONFIG } from '../data/gameConfig';
import { notifyDayRollover, syncClockAnchor } from '../lib/simClock';
import type { GameSpeed } from '../types';

export function useSimulation(runTicker = false) {
  const isRunning = useGameStore((s) => s.isRunning);
  const isPaused = useGameStore((s) => s.isPaused);
  const gameSpeed = useGameStore((s) => s.gameSpeed);
  const gameDate = useGameStore((s) => s.gameDate);
  const advanceDay = useGameStore((s) => s.advanceDay);
  const startGame = useGameStore((s) => s.startGame);
  const pauseGame = useGameStore((s) => s.pauseGame);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const setSpeed = useGameStore((s) => s.setSpeed);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const clearTick = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearTick();
    syncClockAnchor(gameDate);
    if (runTicker && isRunning && !isPaused) {
      const msPerTick = Math.max(120, Math.round((GAME_CONFIG.realSecondsPerGameDay * 1000) / gameSpeed));
      intervalRef.current = setInterval(() => {
        advanceDay();
      }, msPerTick);
    }
    return clearTick;
  }, [runTicker, isRunning, isPaused, gameSpeed, gameDate, advanceDay, clearTick]);

  useEffect(() => {
    if (runTicker) {
      notifyDayRollover(gameDate);
    }
  }, [runTicker, gameDate]);

  const togglePause = useCallback(() => {
    if (isPaused) resumeGame();
    else pauseGame();
  }, [isPaused, pauseGame, resumeGame]);

  const handleSetSpeed = useCallback((speed: GameSpeed) => {
    setSpeed(speed);
  }, [setSpeed]);

  return {
    isRunning,
    isPaused,
    gameSpeed,
    gameDate: new Date(gameDate),
    start: startGame,
    togglePause,
    setSpeed: handleSetSpeed,
    stepDay: advanceDay,
  };
}
