import { useStore } from '../lib/store';
import { useAuth } from '../lib/AuthContext';
import { NavLink, useLocation } from 'react-router-dom';
import { Settings, Check, FlaskConical, Play, Sparkles, LogOut } from 'lucide-react';
import LogoIcon from './LogoIcon';

const stepIcons = [Sparkles, Play];

const testRunnerSteps = [
  { label: 'Test Config' },
  { label: 'Run & Results' },
];

export default function Navbar() {
  const { state, dispatch } = useStore();
  const { user, logout } = useAuth();
  const location = useLocation();
  const isCode2Test = location.pathname.startsWith('/code2test');

  return (
    <nav className="app-nav-premium sticky top-0 z-50 border-b border-border glass">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-5 sm:px-8">
        {/* Brand + Feature Tabs */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <LogoIcon size={32} />
            <span className="hidden text-[15px] font-bold tracking-tight sm:inline">
              <span className="text-text-primary">Auto</span>
              <span className="bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">Test</span>
              <span className="text-text-primary">Builder</span>
            </span>
            <span className="hidden rounded-full bg-surface-2 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-text-muted sm:inline">
              Beta
            </span>
          </div>

          <div className="hidden h-7 w-px bg-border md:block" />

          <div className="hidden items-center gap-0.5 md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `nav-tab flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-accent/8 text-accent'
                    : 'text-text-muted hover:bg-surface-2 hover:text-text-secondary'
                }`
              }
            >
              {({ isActive }) => (
                <span className={`nav-tab flex items-center gap-2`} data-active={isActive}>
                  <Play className="h-3.5 w-3.5" />
                  Test Runner
                </span>
              )}
            </NavLink>
            <NavLink
              to="/code2test"
              className={({ isActive }) =>
                `nav-tab flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-accent/8 text-accent'
                    : 'text-text-muted hover:bg-surface-2 hover:text-text-secondary'
                }`
              }
            >
              {({ isActive }) => (
                <span className={`nav-tab flex items-center gap-2`} data-active={isActive}>
                  <FlaskConical className="h-3.5 w-3.5" />
                  Code2Test
                </span>
              )}
            </NavLink>
          </div>
        </div>

        {/* Test Runner Stepper */}
        {!isCode2Test && (
          <div className="hidden items-center gap-0.5 md:flex">
            {testRunnerSteps.map((step, i) => {
              const active = state.activeStep === i;
              const done = state.activeStep > i;
              const clickable = i <= state.activeStep || (i === 1 && state.report);
              const StepIcon = stepIcons[i];

              return (
                <div key={i} className="flex items-center">
                  {i > 0 && (
                    <div className="relative mx-1 h-px w-10 bg-border">
                      <div
                        className="absolute inset-y-0 left-0 bg-accent transition-all duration-500 ease-out"
                        style={{ width: done ? '100%' : active ? '50%' : '0%' }}
                      />
                    </div>
                  )}
                  <button
                    onClick={() => clickable && dispatch({ type: 'SET_ACTIVE_STEP', payload: i })}
                    disabled={!clickable}
                    className={`group flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-300
                      ${active
                        ? 'bg-accent/10 text-accent'
                        : done
                          ? 'text-passed'
                          : 'text-text-muted hover:text-text-secondary'
                      }
                      ${clickable ? 'cursor-pointer' : 'cursor-default'}
                    `}
                  >
                    <div className={`flex h-6 w-6 items-center justify-center rounded-full transition-all duration-300
                      ${active
                        ? 'bg-accent text-white shadow-lg shadow-accent/25'
                        : done
                          ? 'bg-passed/15 text-passed'
                          : 'bg-surface-3 text-text-muted group-hover:bg-surface-4'
                      }
                    `}>
                      {done
                        ? <Check className="h-3 w-3" strokeWidth={3} />
                        : <StepIcon className="h-3 w-3" />
                      }
                    </div>
                    <span className="hidden lg:inline">{step.label}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Right */}
        <div className="flex items-center gap-2">
          {!isCode2Test && (
            <span className="text-xs text-text-muted md:hidden">
              Step {state.activeStep + 1}/2
            </span>
          )}

          {/* Settings gear — with connection status indicator */}
          <button
            onClick={() => dispatch({ type: 'SET_SETTINGS_OPEN', payload: true })}
            className="relative rounded-lg p-2 text-text-muted transition-all duration-200 hover:bg-surface-2 hover:text-text-secondary"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
            {state.apiValid && (
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-passed opacity-40" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-passed ring-2 ring-surface-1" />
              </span>
            )}
            {state.apiValid === false && (
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5 rounded-full bg-failed ring-2 ring-surface-1" />
            )}
          </button>

          <div className="hidden h-7 w-px bg-border sm:block" />

          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500/25 to-purple-500/25 ring-2 ring-surface-3 text-[10px] font-bold text-indigo-600">
              {user?.username?.charAt(0).toUpperCase()}
            </div>
            <span className="hidden text-xs font-medium text-text-secondary sm:inline">
              {user?.username}
            </span>
            <button
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-2 text-text-muted transition-all duration-200 hover:bg-failed-bg hover:text-failed"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
