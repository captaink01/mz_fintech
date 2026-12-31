import { useEffect, useState } from 'react';
import api from '../lib/api';
import { AuthContext } from './auth';

export function AuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(() => !!sessionStorage.getItem('token'));
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    // Retire legacy persistent sessions and restore only from an authenticated profile.
    localStorage.removeItem('token');
    localStorage.removeItem('customer');
    if (!sessionStorage.getItem('token')) return;
    const controller = new AbortController();
    api
      .get('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setCustomer(data.customer);
      })
      .catch(() => {
        if (!controller.signal.aborted) setOffline(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    sessionStorage.setItem('token', data.token);
    setCustomer(data.customer);
  }
  async function register(fields) {
    await api.post('/auth/register', fields);
    await login(fields.email, fields.password);
  }
  async function logout() {
    try {
      await api.post('/auth/logout', {}, { timeout: 5000 });
    } catch {
      /* Always end this tab's session even while offline. */
    } finally {
      sessionStorage.removeItem('token');
      setCustomer(null);
    }
  }
  if (offline)
    return (
      <main className="p-8">
        Could not restore your session.{' '}
        <button className="underline" onClick={() => location.reload()}>
          Retry
        </button>
      </main>
    );
  return (
    <AuthContext.Provider
      value={{ customer, loading, login, register, logout, updateCustomer: setCustomer }}
    >
      {children}
    </AuthContext.Provider>
  );
}
