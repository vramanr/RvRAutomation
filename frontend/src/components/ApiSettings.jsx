import { useState, useEffect } from 'react';
import { useStore } from '../lib/store';
import { validateApiKey, fetchModels } from '../lib/api';
import {
  Eye, EyeOff, CheckCircle2, XCircle, Loader2, KeyRound,
  Sparkles, ChevronDown, Shield, ArrowRight, RefreshCw
} from 'lucide-react';

const providers = [
  { id: 'anthropic', name: 'Anthropic', sub: 'Claude', letter: 'A', gradient: 'from-amber-500 to-orange-400', glow: 'rgba(245,158,11,0.07)', border: 'rgba(245,158,11,0.35)' },
  { id: 'openai',    name: 'OpenAI',    sub: 'GPT',    letter: 'O', gradient: 'from-emerald-500 to-teal-400',  glow: 'rgba(16,185,129,0.07)',  border: 'rgba(16,185,129,0.35)' },
  { id: 'google',    name: 'Google',    sub: 'Gemini',  letter: 'G', gradient: 'from-blue-500 to-sky-400',     glow: 'rgba(59,130,246,0.07)',  border: 'rgba(59,130,246,0.35)' },
];

export default function ApiSettings() {
  const { state, dispatch } = useStore();
  const [models, setModels] = useState([]);
  const [showKey, setShowKey] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validationMsg, setValidationMsg] = useState('');
  const collapsed = state.activeStep > 0;

  useEffect(() => {
    fetchModels(state.provider).then(d => {
      setModels(d.models || []);
      if (d.models?.length && !d.models.some(m => m.id === state.model)) {
        dispatch({ type: 'SET_MODEL', payload: d.models[0].id });
      }
    }).catch(() => {});
  }, [state.provider]);

  async function handleValidate() {
    if (!state.apiKey.trim()) { setValidationMsg('Please enter an API key'); return; }
    setValidating(true);
    setValidationMsg('');
    try {
      const res = await validateApiKey(state.provider, state.apiKey, state.model);
      dispatch({ type: 'SET_API_VALID', payload: res.valid });
      setValidationMsg(res.valid ? 'Connected successfully' : (res.message || 'Invalid API key'));
      if (res.valid) setTimeout(() => dispatch({ type: 'SET_ACTIVE_STEP', payload: 1 }), 600);
    } catch (e) {
      dispatch({ type: 'SET_API_VALID', payload: false });
      setValidationMsg(`Connection failed: ${e.message}`);
    } finally {
      setValidating(false);
    }
  }

  const prov = providers.find(p => p.id === state.provider);

  return (
    <section className="animate-fade-in rounded-2xl border border-border bg-surface-1 card-shadow card-lift overflow-hidden">
      {/* Header — always visible */}
      <button
        onClick={() => collapsed && dispatch({ type: 'SET_ACTIVE_STEP', payload: 0 })}
        className={`flex w-full items-center gap-3 px-6 py-4 text-left transition-all duration-200 ${collapsed ? 'cursor-pointer hover:bg-surface-0' : ''}`}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/10">
          <KeyRound className="h-4 w-4 text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-text-primary tracking-tight">API Configuration</h3>
          {collapsed && state.apiValid && (
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-passed/10 px-2 py-0.5 text-[10px] font-semibold text-passed">
                <span className="h-1.5 w-1.5 rounded-full bg-passed animate-breathe" />
                {prov?.name} Connected
              </span>
            </div>
          )}
        </div>
        {collapsed && <ChevronDown className="h-4 w-4 text-text-muted transition-transform" />}
      </button>

      {/* Body */}
      {!collapsed && (
        <div className="space-y-5 px-6 pb-6 animate-fade-in">
          {/* Provider Cards */}
          <div>
            <label className="mb-2.5 block text-[11px] font-bold uppercase tracking-widest text-text-secondary">
              Provider
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {providers.map(p => {
                const selected = state.provider === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => dispatch({ type: 'SET_PROVIDER', payload: p.id })}
                    className="group relative flex flex-col items-center gap-2 rounded-xl border p-3.5 transition-all duration-200"
                    style={{
                      borderColor: selected ? p.border : 'var(--color-border)',
                      backgroundColor: selected ? p.glow : 'transparent',
                      boxShadow: selected ? `0 0 20px ${p.glow}, 0 2px 8px rgba(0,0,0,0.06)` : 'none',
                    }}
                  >
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${p.gradient} text-base font-bold text-white shadow-lg`}>
                      {p.letter}
                    </div>
                    <span className="text-xs font-semibold text-text-primary">{p.name}</span>
                    <span className="text-[10px] text-text-muted">{p.sub}</span>
                    {selected && (
                      <div className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white shadow-md shadow-accent/30">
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
            <label className="mb-2 block text-[11px] font-bold uppercase tracking-widest text-text-secondary">
              Model
            </label>
            <div className="relative">
              <select
                value={state.model}
                onChange={e => dispatch({ type: 'SET_MODEL', payload: e.target.value })}
                className="input-focus w-full appearance-none rounded-xl border border-border bg-surface-2 px-4 py-2.5 pr-10 text-sm text-text-primary outline-none"
              >
                {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            </div>
          </div>

          {/* API Key */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-text-secondary">
              <KeyRound className="h-3 w-3" /> API Key
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={state.apiKey}
                onChange={e => dispatch({ type: 'SET_API_KEY', payload: e.target.value })}
                onKeyDown={e => e.key === 'Enter' && handleValidate()}
                placeholder="sk-..."
                className={`input-focus w-full rounded-xl border bg-surface-2 px-4 py-2.5 pr-20 text-sm text-text-primary outline-none
                  ${state.apiValid === true ? 'border-passed-border' : state.apiValid === false ? 'border-failed-border' : 'border-border'}`}
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                {state.apiValid === true && <CheckCircle2 className="h-4 w-4 text-passed" />}
                {state.apiValid === false && <XCircle className="h-4 w-4 text-failed" />}
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="rounded-md p-1 text-text-muted transition hover:bg-surface-4 hover:text-text-secondary"
                >
                  {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-text-muted">
              <Shield className="h-3 w-3" /> Your API key is encrypted and never stored on server
            </p>
          </div>

          {/* Validation Feedback */}
          {validationMsg && (
            <div className={`animate-fade-in-scale flex items-start gap-3 rounded-xl border p-3.5
              ${state.apiValid
                ? 'border-passed-border bg-passed-bg'
                : 'border-failed-border bg-failed-bg'
              }`}>
              {state.apiValid
                ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-passed" />
                : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-failed" />
              }
              <div className="flex-1">
                <p className={`text-xs font-semibold ${state.apiValid ? 'text-passed' : 'text-failed'}`}>
                  {state.apiValid ? 'Connected successfully' : 'Connection failed'}
                </p>
                <p className="mt-0.5 text-[11px] text-text-secondary">{validationMsg}</p>
              </div>
              {!state.apiValid && (
                <button onClick={handleValidate} className="flex items-center gap-1 rounded-lg bg-surface-3 px-2.5 py-1 text-[10px] font-semibold text-text-secondary transition hover:bg-surface-4">
                  <RefreshCw className="h-3 w-3" /> Retry
                </button>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2.5 pt-1">
            <button
              onClick={handleValidate}
              disabled={validating || !state.apiKey.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 px-4 py-2.5 text-xs font-semibold text-text-primary transition-all duration-200 hover:border-border-hover hover:bg-surface-3 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-35"
            >
              {validating
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Sparkles className="h-3.5 w-3.5 text-accent" />}
              {validating ? 'Verifying...' : 'Test Connection'}
            </button>
            {state.apiValid && (
              <button
                onClick={() => dispatch({ type: 'SET_ACTIVE_STEP', payload: 1 })}
                className="gradient-btn flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold text-white animate-fade-in-scale"
              >
                Continue <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
