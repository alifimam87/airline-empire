// src/lib/saveGame.ts
import type { GameState } from '../types';

const SAVE_KEY_PREFIX = 'airline_empire_slot_';
const MAX_SLOTS = 5;

export interface SaveSlot {
  slot: number;
  airlineName: string;
  stage: string;
  cash: number;
  date: string;
  savedAt: string;
  fleetSize: number;
  routeCount: number;
}

export function saveGameToSlot(state: GameState, slot: number): void {
  try {
    const key = `${SAVE_KEY_PREFIX}${slot}`;
    const payload = JSON.stringify({ ...state, savedAt: new Date().toISOString() });
    localStorage.setItem(key, payload);
  } catch (e) {
    console.error('Failed to save game:', e);
  }
}

export function loadGameFromSlot(slot: number): GameState | null {
  try {
    const key = `${SAVE_KEY_PREFIX}${slot}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as GameState;
  } catch (e) {
    console.error('Failed to load game:', e);
    return null;
  }
}

export function listSaveSlots(): SaveSlot[] {
  if (typeof window === 'undefined') return [];
  const slots: SaveSlot[] = [];
  for (let i = 1; i <= MAX_SLOTS; i++) {
    const key = `${SAVE_KEY_PREFIX}${i}`;
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const data = JSON.parse(raw);
      slots.push({
        slot: i,
        airlineName: data.airline?.name ?? 'Unknown',
        stage: data.gameStage ?? 'startup',
        cash: data.cash ?? 0,
        date: data.gameDate ?? '',
        savedAt: data.savedAt ?? '',
        fleetSize: (data.fleet ?? []).length,
        routeCount: (data.routes ?? []).length,
      });
    } catch {
      // skip corrupt slot
    }
  }
  return slots;
}

export function deleteSaveSlot(slot: number): void {
  localStorage.removeItem(`${SAVE_KEY_PREFIX}${slot}`);
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

export function importSaveJson(json: string): GameState | null {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || !parsed.airline) return null;
    return parsed as GameState;
  } catch {
    return null;
  }
}
