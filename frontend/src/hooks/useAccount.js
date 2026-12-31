import { useCallback, useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
export function useAccount() {
  const navigate = useNavigate();
  const [account, setAccount] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const request = useRef(0);
  const refresh = useCallback(async (signal) => {
    const current = ++request.current;
    setRefreshing(true);
    try {
      const { data } = await api.get('/accounts/balance', { signal });
      if (signal?.aborted || current !== request.current) return;
      setAccount((prev) => prev && { ...prev, balance: data.balance });
      setError('');
    } catch {
      if (!signal?.aborted && current === request.current)
        setError('Balance may be outdated. Refresh to check again.');
    } finally {
      if (!signal?.aborted && current === request.current) setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api
      .get('/accounts/me', { signal })
      .then(({ data }) => {
        if (signal.aborted) return;
        setAccount(data.account);
        refresh(signal);
      })
      .catch((err) => {
        if (signal.aborted) return;
        if (err.response?.status === 404) navigate('/onboarding', { replace: true });
        else setError('Unable to load account. Reload this page to try again.');
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [navigate, refresh]);
  return { account, loading, refresh, refreshing, error };
}
