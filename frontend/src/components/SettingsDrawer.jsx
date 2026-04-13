import { useState, useEffect, useRef } from 'react';
import { useStore } from '../lib/store';
import { validateApiKey, fetchModels } from '../lib/api';
import {
  X, Eye, EyeOff, CheckCircle2, XCircle, Loader2, KeyRound,
  Sparkles, ChevronDown, Shield, RefreshCw, Settings
} from 'lucide-react';

const providers = [
  { id: 'anthropic', name: 'Anthropic', sub: 'Claude', letter: 'A', gradient: 'from-amber-500 to-orange-400', glow: 'rgba(245,158,11,0.07)', border: 'rgba(245,158,11,0.35)' },
  { id: 'openai',    name: 'OpenAI',    sub: 'GPT',    letter: 'O', gradient: 'from-emerald-500 to-teal-400',  glow: 'rgba(16,185,129,0.07)',  border: 'rgba(16,185,129,0.35)' },
  { id: 'google',    name: 'Google',    sub: 'Gemini',  letter: 'G', gradient: 'from-blue-500 to-sky-400',     glow: 'rgba(59,130,246,0.07)',  border: 'rgba(59,130,246,0.35)' },
];

export default function SettingsDrawer() {
  const { state, dispatch } = useStore();
  const [models, setModels] = useState([]);
  const [showKey, setShowKey] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validationMsg, setValidationMsg] = useState('');
  const drawerRef = useRef(null);

  const isOpen = state.settingsOpen;
  const close = () => dispatch({ type: 'SET_SETTINGS_OPEN', payload: false });

  useEffect(() => {
    if (!isOpen) return;
    fetchModels(state.provider).then(d => {
      setModels(d.models || []);
      if (d.models?.length && !d.models.some(m => m.id === state.model)) {
        dispatch({ type: 'SET_MODEL', payload: d.models[0].id });
      }
    }).catch(() => {});
  }, [state.provider, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen]);

  async function handleValidate() {
    if (!state.apiKey.trim()) { setValidationMsg('Please enter an API key'); return; }
    setValidating(true);
    setValidationMsg('');
    try {
      const res = await validateApiKey(state.provider, state.apiKey, state.model);
      dispatch({ type: 'SET_API_VALID', payload: res.valid });
      setValidationMsg(res.valid ? 'Connected successfully' : (res.message || 'Invalid API key'));
    } catch (e) {
      dispatch({ type: 'SET_API_VALID', payload: false });
      setValidationMsg(`Connection failed: ${e.message}`);
    } finally {
      setValidating(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="settings-drawer-title">
      {/* Backdrop — match login atmosphere */}
      <div
        className="absolute inset-0 bg-black/25 backdrop-blur-md settings-backdrop-in"
        onClick={close}
      />

      {/* Drawer */}
      <aside
        ref={drawerRef}
        className="settings-drawer-in absolute right-0 top-0 flex h-full w-full max-w-[420px] flex-col overflow-hidden rounded-l-2xl border border-black/[0.06] border-r-0 bg-white shadow-[-20px_0_56px_rgba(0,0,0,0.08)]"
      >
        {/* Top accent line */}
        <div className="h-px shrink-0 bg-gradient-to-r from-transparent via-indigo-500/35 to-transparent" />

        {/* Header */}
        <div className="app-premium-card-header sticky top-0 z-10 flex items-center justify-between bg-white/92 px-7 py-5 backdrop-blur-xl">
          <div className="flex items-center gap-3.5">
            <div className="relative">
              <div className="absolute -inset-2 rounded-2xl bg-indigo-500/[0.12] blur-lg" />
              <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
                <Settings className="h-5 w-5 text-white" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 id="settings-drawer-title" className="text-[15px] font-extrabold tracking-tight text-text-primary">
                Settings
              </h2>
              <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">
                API configuration &amp; preferences
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            className="rounded-xl p-2.5 text-text-muted transition-all duration-200 hover:bg-surface-2 hover:text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="space-y-6 bg-gradient-to-b from-indigo-500/[0.02] to-transparent px-7 pb-10 pt-2">
            {/* Section label */}
            <div className="flex items-center gap-2 pt-2">
              <KeyRound className="h-3.5 w-3.5 text-indigo-600" strokeWidth={2} />
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-text-secondary">
                API Configuration
              </span>
              {state.apiValid && (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-passed-border bg-passed-bg px-2.5 py-0.5 text-[10px] font-semibold text-passed">
                  <span className="h-1.5 w-1.5 rounded-full bg-passed animate-breathe" />
                  Connected
                </span>
              )}
            </div>

            {/* Provider Cards */}
            <div>
              <label className="mb-2.5 block text-[11px] font-bold uppercase tracking-[0.06em] text-text-secondary">
                Provider
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {providers.map(p => {
                  const selected = state.provider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_PROVIDER', payload: p.id })}
                      className="group relative flex flex-col items-center gap-2 rounded-xl border p-3.5 transition-all duration-200"
                      style={{
                        borderColor: selected ? p.border : 'rgba(0,0,0,0.08)',
                        backgroundColor: selected ? p.glow : 'rgba(255,255,255,0.6)',
                        boxShadow: selected ? `0 0 24px ${p.glow}, 0 4px 12px rgba(0,0,0,0.05)` : '0 1px 2px rgba(0,0,0,0.04)',
                      }}
                    >
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${p.gradient} text-base font-bold text-white shadow-md`}>
                        {p.letter}
                      </div>
                      <span className="text-xs font-semibold text-text-primary">{p.name}</span>
                      <span className="text-[10px] text-text-muted">{p.sub}</span>
                      {selected && (
                        <div className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/30">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Model */}
            <div>
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.06em] text-text-secondary">
                Model
              </label>
              <div className="relative">
                <select
                  value={state.model}
                  onChange={e => dispatch({ type: 'SET_MODEL', payload: e.target.value })}
                  className="login-input h-[46px] w-full cursor-pointer appearance-none rounded-xl border border-black/[0.08] bg-surface-0/80 px-4 pr-10 text-[13.5px] text-text-primary outline-none"
                >
                  {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              </div>
            </div>

            {/* API Key */}
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-text-secondary">
                <KeyRound className="h-3 w-3" /> API Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={state.apiKey}
                  onChange={e => dispatch({ type: 'SET_API_KEY', payload: e.target.value })}
                  onKeyDown={e => e.key === 'Enter' && handleValidate()}
                  placeholder="sk-..."
                  autoComplete="off"
                  className={`login-input h-[46px] w-full rounded-xl border border-black/[0.08] bg-surface-0/80 px-4 py-2.5 pr-20 text-[13.5px] text-text-primary placeholder:text-text-muted/45 outline-none
                    ${state.apiValid === true ? '!border-passed-border' : state.apiValid === false ? '!border-failed-border' : ''}`}
                />
                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  {state.apiValid === true && <CheckCircle2 className="h-4 w-4 text-passed" />}
                  {state.apiValid === false && <XCircle className="h-4 w-4 text-failed" />}
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="rounded-lg p-2 text-text-muted/60 transition-colors hover:bg-surface-2 hover:text-text-secondary"
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  >
                    {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-[10px] leading-relaxed text-text-secondary">
                <Shield className="h-3 w-3 shrink-0 text-text-muted" />
                Your API key is encrypted and never stored on server
              </p>
            </div>

            {/* Validation Feedback */}
            {validationMsg && (
              <div className={`animate-fade-in-scale flex items-start gap-3 rounded-xl border p-4
                ${state.apiValid
                  ? 'border-passed-border bg-passed-bg'
                  : 'border-failed-border bg-failed-bg'
                }`}>
                {state.apiValid
                  ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-passed" />
                  : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-failed" />
                }
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold ${state.apiValid ? 'text-passed' : 'text-failed'}`}>
                    {state.apiValid ? 'Connected successfully' : 'Connection failed'}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-text-secondary">{validationMsg}</p>
                </div>
                {!state.apiValid && (
                  <button
                    type="button"
                    onClick={handleValidate}
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-text-secondary transition hover:bg-surface-2"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </button>
                )}
              </div>
            )}

            {/* Primary CTA — same as login Sign In */}
            <button
              type="button"
              onClick={handleValidate}
              disabled={validating || !state.apiKey.trim()}
              className="login-btn group mt-1 flex h-[46px] w-full items-center justify-center gap-2.5 rounded-xl text-[13px] font-semibold text-white outline-none transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              {validating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 opacity-95" />
                  <span>Test Connection</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
