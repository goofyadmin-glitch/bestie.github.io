import { useState, type FormEvent } from 'react';
import { useAuth } from '../lib/auth';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@bakery.local');
  const [password, setPassword] = useState('bakery123');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-smoke-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-smoke-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <img
            src="/bestie-bakery.jpg"
            alt="Bestie Bakery logo"
            className="mx-auto max-h-36 w-full rounded-xl object-contain"
          />
          <h1 className="mt-3 text-lg font-semibold text-smoke-900">Bestie Bakery</h1>
          <p className="text-xs text-smoke-500">Staff Operations Sign In</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-smoke-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm focus:border-pink-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-smoke-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm focus:border-pink-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-pink-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-pink-700 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 rounded-lg bg-smoke-50 p-3 text-xs text-smoke-600">
          <p className="font-medium text-smoke-700">Seeded Dev Accounts (password: bakery123)</p>
          <p className="mt-1">admin@bakery.local · baker@bakery.local · cashier@bakery.local</p>
        </div>
      </div>
    </div>
  );
}
