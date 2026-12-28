import AsyncStorage from '@react-native-async-storage/async-storage';

import { createFreshState, sanitizeState, type GameState } from '@/lib/game-engine';

/**
 * Phase 3 local persistence. AsyncStorage only — the server becomes the
 * source of truth in Phase 4. Key is versioned; sanitizeState handles
 * corrupt/old payloads by falling back to a fresh profile.
 */
export const GAME_STORAGE_KEY = 'knoworno.game-state.v1';

export async function loadGameState(now: Date = new Date()): Promise<GameState> {
  try {
    const raw = await AsyncStorage.getItem(GAME_STORAGE_KEY);
    if (!raw) return createFreshState(now);
    return sanitizeState(JSON.parse(raw), now);
  } catch {
    return createFreshState(now);
  }
}

export async function saveGameState(state: GameState): Promise<void> {
  try {
    await AsyncStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage failure must never crash gameplay; next change retries.
  }
}
