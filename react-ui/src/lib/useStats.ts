/**
 * Shared registry snapshot: `/api/stats` is fetched once for the shell and
 * polled every minute. The header only needs a compact status, while the
 * registry page renders the full breakdown, so both read the same snapshot
 * instead of polling the endpoint twice.
 */
import { useCallback, useEffect, useState } from 'react';
import { getStats } from './api';
import { freshnessFromHours, type Freshness } from './freshness';
import type { ConnectionStatus, Stats } from './types';

export interface RegistrySnapshot {
  status: ConnectionStatus;
  stats: Stats | null;
  lastSyncIso: string;
  freshness: Freshness;
  refresh: () => void;
}

export function useStats(): RegistrySnapshot {
  const [status, setStatus] = useState<ConnectionStatus>('Busy');
  const [stats, setStats] = useState<Stats | null>(null);
  const [lastSyncIso, setLastSyncIso] = useState('');
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    const payload = await getStats();
    if (!payload) {
      // Keep a good snapshot on screen if one poll fails.
      setStatus((prev) => (prev === 'Live' ? prev : 'Offline'));
      return;
    }
    if (payload.stats) {
      setStats(payload.stats);
      setStatus('Live');
    } else {
      setStatus((prev) => (prev === 'Live' ? prev : 'Offline'));
    }
    if (payload.lastSync) setLastSyncIso(payload.lastSync);
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      void load();
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const hours = lastSyncIso ? Math.max(0, (now.getTime() - Date.parse(lastSyncIso)) / 3_600_000) : null;

  return {
    status,
    stats,
    lastSyncIso,
    freshness: freshnessFromHours(hours),
    refresh: () => void load(),
  };
}
