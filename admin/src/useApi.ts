import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';

/** Loads `path`, exposing data, error and reload. A 401/403 signs the admin out. */
export function useApi<T>(path: string, onUnauthorized: () => void) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api<T>(path));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) onUnauthorized();
      else setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path, onUnauthorized]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
