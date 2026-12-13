import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { computeRemainingSeconds, timerService } from '../services/timerService';
import type { HackathonTimerState } from '../types/admin';

interface TimerContextValue {
  timerState: HackathonTimerState;
  remainingSeconds: number;
}

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: ReactNode }) {
  const [timerState, setTimerState] = useState<HackathonTimerState>(() => timerService.getState());
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    void timerService.fetchFromSupabase();
    const syncInterval = window.setInterval(() => {
      void timerService.fetchFromSupabase();
    }, 20_000);

    const unsub = timerService.subscribe((next) => {
      setTimerState(next);
      setNowMs(Date.now());
    });
    return () => {
      window.clearInterval(syncInterval);
      unsub();
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const remainingSeconds = useMemo(
    () => computeRemainingSeconds(timerState, nowMs),
    [timerState, nowMs],
  );

  const value = useMemo(
    () => ({ timerState, remainingSeconds }),
    [timerState, remainingSeconds],
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

export function useHackathonTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useHackathonTimer must be used within TimerProvider');
  return ctx;
}
