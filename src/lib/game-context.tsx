import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import {
  applyAnswer,
  completeRound,
  createFreshState,
  grantMockAdHeart,
  levelInfo,
  purchaseHint,
  tick,
  type AnswerResult,
  type GameState,
  type LevelInfo,
  type PaidHint,
} from '@/lib/game-engine';
import { loadGameState, saveGameState } from '@/lib/game-storage';

interface GameContextValue {
  /** False until AsyncStorage hydration finishes. Screens show loading. */
  ready: boolean;
  state: GameState;
  level: LevelInfo;
  /** Apply an answer immediately + persist. Returns the engine result. */
  answer: (input: {
    faceId: string;
    claimedKnow: boolean;
    pickedName: string | null;
    correctName: string;
  }) => AnswerResult;
  /** Buy a paid hint. Returns false when coins are insufficient. */
  buyHint: (hint: PaidHint) => boolean;
  /** Mock rewarded ad +1 heart (real AdMob in Phase 5). */
  mockAdHeart: () => void;
  /** Mark a round completed (streak + roundsCompleted) + persist. */
  finishRound: () => void;
  /** Re-apply refill/weekly rules (foreground, countdown reaching zero). */
  refresh: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<GameState>(() => createFreshState(new Date()));
  const stateRef = useRef(state);
  const readyRef = useRef(false);

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    if (readyRef.current) void saveGameState(next);
  }, []);

  // Hydrate once. Defaults are never saved before load completes, so a
  // stored profile can't be overwritten by the fresh placeholder state.
  useEffect(() => {
    let cancelled = false;
    loadGameState().then((loaded) => {
      if (cancelled) return;
      readyRef.current = true;
      commit(loaded);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [commit]);

  const refresh = useCallback(() => {
    if (!readyRef.current) return;
    const next = tick(stateRef.current, new Date());
    if (next !== stateRef.current) commit(next);
  }, [commit]);

  // Recalculate hearts/weekly when the app returns to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const answer = useCallback<GameContextValue['answer']>(
    (input) => {
      const result = applyAnswer(stateRef.current, input, new Date());
      commit(result.state);
      return result;
    },
    [commit],
  );

  const buyHint = useCallback(
    (hint: PaidHint) => {
      const result = purchaseHint(stateRef.current, hint, new Date());
      commit(result.state);
      return result.ok;
    },
    [commit],
  );

  const mockAdHeart = useCallback(() => {
    commit(grantMockAdHeart(stateRef.current, new Date().getTime()));
  }, [commit]);

  const finishRound = useCallback(() => {
    commit(completeRound(stateRef.current, new Date()));
  }, [commit]);

  const value = useMemo<GameContextValue>(
    () => ({
      ready,
      state,
      level: levelInfo(state.xp),
      answer,
      buyHint,
      mockAdHeart,
      finishRound,
      refresh,
    }),
    [ready, state, answer, buyHint, mockAdHeart, finishRound, refresh],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside <GameProvider>');
  return ctx;
}
