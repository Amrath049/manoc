import { useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api';

export function AdminLoginPage({
  onLogin,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the MANOC API. Ensure the backend server is running.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-canvas text-ink lg:grid-cols-[1.05fr_0.95fr]">
      <div className="hidden flex-col justify-between border-r border-border bg-slate-900 p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-md bg-primary text-base font-bold text-white">
            M
          </div>
          <div>
            <div className="text-sm font-bold tracking-wider">MANOC</div>
            <div className="text-xs text-slate-400">Operations &amp; Admin Workspace</div>
          </div>
        </div>
        <div className="max-w-md space-y-4">
          <span className="inline-flex rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-[11px] font-medium text-indigo-300">
            Internal Control Panel
          </span>
          <h1 className="text-3xl font-bold tracking-tight">
            Manage catalogue, DTF production, quotations &amp; orders in one place.
          </h1>
          <p className="text-sm leading-6 text-slate-400">
            Role-protected access with immutable quotation versioning, inventory reservation
            ledgers, and full audit logging.
          </p>
        </div>
        <div className="text-xs text-slate-500">
          © {new Date().getFullYear()} MANOC Custom Apparel &amp; Merchandise
        </div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-card sm:p-8">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="grid size-9 place-items-center rounded-md bg-primary text-sm font-bold text-white">
              M
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide">MANOC</div>
              <div className="text-xs text-muted">Admin panel</div>
            </div>
          </div>

          <h2 className="text-xl font-bold tracking-tight">Sign in to MANOC Admin</h2>
          <p className="mt-1.5 text-xs text-muted">
            Enter your administrator credentials to access the workspace.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email address
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@manoc.in"
                className="h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-indigo-100"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Password</span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-10 w-full rounded-md border border-border bg-white pl-3 pr-14 text-xs outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
