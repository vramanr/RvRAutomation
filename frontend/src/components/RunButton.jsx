import { useStore } from '../lib/store';
import { useTestRunner } from '../lib/useTestRunner';
import { Play, Loader2, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react';

export default function RunButton() {
  const { state, dispatch } = useStore();
  const { canRun, run } = useTestRunner();

  const isRunning = state.running;
  const hasReport = !!state.report;
  const overallPassed = hasReport && state.report.total_failed === 0 && state.report.total_error === 0;

  function handleNewRun() {
    dispatch({ type: 'RESET_RUN' });
    dispatch({ type: 'SET_ACTIVE_STEP', payload: 0 });
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40">
      <div className="app-run-bar">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-3.5 sm:px-8">
          {/* Left — Status info */}
          <div className="hidden text-xs text-text-secondary sm:block">
            {isRunning && (
              <span className="flex items-center gap-2.5">
                <span className="dot-loader"><span /><span /><span /></span>
                <span>Running tests — <strong className="text-text-primary">{state.progress}%</strong> complete</span>
              </span>
            )}
            {!isRunning && hasReport && (
              <span className="flex items-center gap-2">
                {overallPassed
                  ? <><CheckCircle2 className="h-4 w-4 text-passed" /> <span className="font-medium text-passed">All tests passed</span></>
                  : <><AlertTriangle className="h-4 w-4 text-failed" /> <span className="font-medium text-failed">{state.report.total_failed} test(s) failed</span></>
                }
              </span>
            )}
            {!isRunning && !hasReport && (
              <span className="text-text-muted">Configure your tests and click Run</span>
            )}
          </div>

          {/* Right — Actions */}
          <div className="flex items-center gap-3 ml-auto">
            {hasReport && !isRunning && (
              <button
                onClick={handleNewRun}
                className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-5 py-2.5 text-xs font-semibold text-text-secondary transition-all duration-200 hover:border-border-hover hover:bg-surface-3 hover:shadow-sm"
              >
                <RotateCcw className="h-3.5 w-3.5" /> New Run
              </button>
            )}
            <button
              onClick={run}
              disabled={!canRun || isRunning}
              className={`login-btn flex items-center gap-3 rounded-xl px-9 py-3.5 text-sm font-bold text-white transition-all
                ${canRun && !isRunning ? 'animate-pulse-glow' : ''}
              `}
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  Running Tests...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" fill="currentColor" />
                  Run Tests
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
