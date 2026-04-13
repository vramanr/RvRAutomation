import { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { Eye, EyeOff, ArrowRight, AlertCircle, Loader2, User, Lock } from 'lucide-react';
import LogoIcon from './LogoIcon';

export default function LoginPage() {
  const { login, loading, error, setError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password');
      return;
    }
    await login(username.trim(), password.trim());
  };

  return (
    <div className="login-page relative flex min-h-screen items-center justify-center px-4">
      {/* Layered background glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-[20%] left-1/2 h-[700px] w-[900px] -translate-x-1/2 rounded-full bg-indigo-400/[0.06] blur-[140px]" />
        <div className="absolute -bottom-[10%] -left-[10%] h-[500px] w-[600px] rounded-full bg-blue-400/[0.04] blur-[120px]" />
        <div className="absolute -right-[5%] top-[20%] h-[400px] w-[400px] rounded-full bg-violet-400/[0.04] blur-[100px]" />
      </div>

      {/* Subtle grid pattern overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.015]"
        style={{ backgroundImage: 'radial-gradient(circle, #635bff 1px, transparent 1px)', backgroundSize: '32px 32px' }}
      />

      <div className="relative w-full max-w-[420px]">
        {/* Brand — staggered entrance */}
        <div className="login-stagger-1 mb-10 flex flex-col items-center">
          <div className="relative mb-5">
            <div className="absolute -inset-4 rounded-3xl bg-indigo-500/[0.07] blur-2xl" />
            <LogoIcon size={64} className="relative drop-shadow-lg" />
          </div>
          <h1 className="flex items-center gap-1 text-[26px] font-extrabold tracking-[-0.02em]">
            <span className="text-text-primary">Auto</span>
            <span className="bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">Test</span>
            <span className="text-text-primary">Builder</span>
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-text-secondary">
            Sign in to continue to your workspace
          </p>
        </div>

        {/* Card */}
        <div className="login-stagger-2 rounded-2xl border border-black/[0.06] bg-white p-9 shadow-[0_4px_32px_rgba(0,0,0,0.06),0_1px_4px_rgba(0,0,0,0.04)] transition-shadow duration-500 hover:shadow-[0_8px_40px_rgba(0,0,0,0.08),0_2px_8px_rgba(0,0,0,0.04)]">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Error banner */}
            {error && (
              <div className="flex items-center gap-2.5 rounded-xl border border-failed-border bg-failed-bg px-4 py-3 text-[13px] font-medium text-failed animate-fade-in">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Username */}
            <div className="flex flex-col gap-2">
              <label htmlFor="username" className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                Username
              </label>
              <div className="group relative">
                <div className="pointer-events-none absolute left-0 top-0 flex h-full w-11 items-center justify-center text-text-muted/50 transition-colors duration-200 group-focus-within:text-indigo-500">
                  <User className="h-[15px] w-[15px]" strokeWidth={2} />
                </div>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  autoComplete="username"
                  autoFocus
                  className="login-input h-[46px] w-full rounded-xl border border-black/[0.08] bg-surface-0/80 pl-11 pr-4 text-[13.5px] text-text-primary placeholder:text-text-muted/45 outline-none"
                />
              </div>
            </div>

            {/* Password */}
            <div className="flex flex-col gap-2">
              <label htmlFor="password" className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                Password
              </label>
              <div className="group relative">
                <div className="pointer-events-none absolute left-0 top-0 flex h-full w-11 items-center justify-center text-text-muted/50 transition-colors duration-200 group-focus-within:text-indigo-500">
                  <Lock className="h-[15px] w-[15px]" strokeWidth={2} />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="login-input h-[46px] w-full rounded-xl border border-black/[0.08] bg-surface-0/80 pl-11 pr-12 text-[13.5px] text-text-primary placeholder:text-text-muted/45 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-text-muted/50 transition-colors duration-200 hover:text-text-secondary"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Remember me + Forgot */}
            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-[15px] w-[15px] cursor-pointer rounded border-black/[0.12] text-indigo-500 accent-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:ring-offset-0"
                />
                <span className="text-[12.5px] text-text-muted transition-colors hover:text-text-secondary">
                  Remember me
                </span>
              </label>
              <button
                type="button"
                className="text-[12.5px] font-medium text-indigo-500/80 transition-colors duration-200 hover:text-indigo-600"
              >
                Forgot password?
              </button>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="login-btn group mt-1 flex h-[46px] items-center justify-center gap-2.5 rounded-xl text-[13.5px] font-semibold text-white outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="login-stagger-3 mt-8 text-center text-[11px] tracking-wide text-text-muted/60">
          &copy; 2026 AutoTestBuilder. All rights reserved.
        </p>
      </div>
    </div>
  );
}
