import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import {
  CheckCircle2, XCircle, AlertTriangle, Loader2, Terminal,
  ChevronDown, ChevronRight, Clock, Download, Image,
  Zap, Sparkles, Brain, Play, RotateCcw, Lightbulb, Video,
  KeyRound, ListChecks, Rocket
} from 'lucide-react';

/* ── Status configuration ── */
const statusConfig = {
  running: { icon: Loader2, color: 'text-running', bg: 'bg-running-bg', border: 'border-running-border', label: 'Running', spin: true },
  passed:  { icon: CheckCircle2, color: 'text-passed', bg: 'bg-passed-bg', border: 'border-passed-border', label: 'Passed' },
  failed:  { icon: XCircle, color: 'text-failed', bg: 'bg-failed-bg', border: 'border-failed-border', label: 'Failed' },
  error:   { icon: AlertTriangle, color: 'text-warning', bg: 'bg-warning-bg', border: 'border-warning-border', label: 'Error' },
  log:     { icon: Terminal, color: 'text-text-muted', bg: 'bg-surface-3', border: 'border-border', label: 'Info' },
  skipped: { icon: ChevronRight, color: 'text-text-muted', bg: 'bg-surface-3', border: 'border-border', label: 'Skipped' },
  pending: { icon: Clock, color: 'text-text-muted', bg: 'bg-surface-3', border: 'border-border', label: 'Pending' },
};

function StatusBadge({ status }) {
  const cfg = statusConfig[status] || statusConfig.log;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${cfg.color} ${cfg.bg}`}>
      <Icon className={`h-3 w-3 ${cfg.spin ? 'animate-spin' : ''}`} />
      {cfg.label}
    </span>
  );
}

/* ── Log entry ── */
function LogEntry({ log, index }) {
  const borderColors = {
    running: 'border-l-running',
    passed: 'border-l-passed',
    failed: 'border-l-failed',
    error: 'border-l-warning',
    log: 'border-l-text-muted/20',
  };

  return (
    <div
      className={`animate-fade-in flex items-start gap-3 rounded-xl border border-border bg-surface-2 p-3 border-l-2 ${borderColors[log.status] || borderColors.log}`}
      style={{ animationDelay: `${index * 30}ms` }}
    >
      <StatusBadge status={log.status} />
      <div className="min-w-0 flex-1">
        {log.stepNumber && (
          <span className="mr-2 text-[10px] font-bold text-text-muted">STEP {log.stepNumber}</span>
        )}
        <span className="text-sm text-text-primary">{log.content}</span>
        {log.reasoning && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-text-secondary">
            <Brain className="mt-0.5 h-3 w-3 shrink-0 text-accent/60" />
            {log.reasoning}
          </p>
        )}
      </div>
    </div>
  );
}

/* ── Summary stats ── */
function SummaryBar({ report }) {
  if (!report) return null;
  const total = report.test_cases?.length || 0;
  const items = [
    { label: 'Total', value: total, color: 'text-text-primary', bg: 'bg-surface-2' },
    { label: 'Passed', value: report.total_passed, color: 'text-passed', bg: 'bg-passed-bg' },
    { label: 'Failed', value: report.total_failed, color: 'text-failed', bg: 'bg-failed-bg' },
    { label: 'Errors', value: report.total_error, color: 'text-warning', bg: 'bg-warning-bg' },
  ];
  return (
    <div className="grid grid-cols-4 gap-3">
      {items.map(it => (
        <div key={it.label} className={`flex flex-col items-center rounded-xl border border-border ${it.bg} py-4 transition-all duration-200 hover:scale-[1.03] hover:shadow-sm`}>
          <span className={`text-2xl font-extrabold tracking-tight ${it.color}`}>{it.value}</span>
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">{it.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Step detail in report ── */
function StepDetail({ step }) {
  const cfg = statusConfig[step.status] || statusConfig.pending;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-2 p-3 transition hover:bg-surface-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-4 text-xs font-bold text-text-muted">
        {step.step_number}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text-primary">{step.action}</p>
        <p className="mt-0.5 text-xs text-text-muted">Expected: {step.expected}</p>
        {step.actual_result && (
          <p className="mt-1 text-xs text-text-secondary">Actual: {step.actual_result}</p>
        )}
        {step.ai_reasoning && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-accent/80">
            <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
            {step.ai_reasoning}
          </p>
        )}
        {step.duration_seconds != null && (
          <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-text-muted">
            <Clock className="h-3 w-3" /> {step.duration_seconds}s
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={step.status} />
        {step.screenshot_path && (
          <a href={`/${step.screenshot_path}`} target="_blank" rel="noreferrer"
             className="rounded-lg border border-border p-1.5 text-text-muted transition hover:border-accent/40 hover:text-accent">
            <Image className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}

/* ── AI Insights ── */
function AiInsights({ report }) {
  const failedCases = (report?.test_cases || []).filter(
    tc => tc.status === 'failed' || tc.status === 'error'
  );
  if (failedCases.length === 0) return null;

  return (
    <div className="animate-fade-in rounded-xl border border-accent/20 bg-accent/5 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-accent" />
        <h4 className="text-sm font-semibold text-accent">AI Insights</h4>
      </div>
      <div className="space-y-2">
        {failedCases.map(tc => {
          const step = tc.steps?.[0];
          return (
            <div key={tc.id} className="rounded-lg bg-surface-2/60 p-3">
              <p className="text-xs font-semibold text-failed">
                Failed: {tc.description}
              </p>
              {step?.ai_reasoning && (
                <p className="mt-1 text-xs text-text-secondary">{step.ai_reasoning}</p>
              )}
              {step?.error && (
                <p className="mt-1 text-xs text-text-muted">Error: {step.error}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Single test case card ── */
function TestCaseCard({ tc, index, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const step = tc.steps?.[0];

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 bg-surface-3 px-4 py-3 text-left transition hover:bg-surface-4"
      >
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-4 text-xs font-bold text-text-muted">
          {index + 1}
        </div>
        {open
          ? <ChevronDown className="h-4 w-4 text-text-muted" />
          : <ChevronRight className="h-4 w-4 text-text-muted" />}
        <span className="flex-1 text-sm font-semibold text-text-primary">
          {tc.description?.slice(0, 80) || 'Test Case'}
        </span>
        <StatusBadge status={tc.status} />
      </button>
      {open && step && (
        <div className="space-y-2 p-3">
          <StepDetail step={step} />
        </div>
      )}
    </div>
  );
}

/* ── Recording player ── */
function RecordingPlayer({ videoPath }) {
  const [expanded, setExpanded] = useState(!!videoPath);

  return (
    <div className="animate-fade-in rounded-xl border border-accent/20 bg-surface-2 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-3"
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/10">
          <Video className="h-3.5 w-3.5 text-accent" />
        </div>
        <span className="flex-1 text-sm font-semibold text-text-primary">Session Recording</span>
        {videoPath
          ? <span className="rounded-md bg-passed-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-passed">Available</span>
          : <span className="rounded-md bg-surface-3 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">Not Available</span>}
        {expanded
          ? <ChevronDown className="h-4 w-4 text-text-muted" />
          : <ChevronRight className="h-4 w-4 text-text-muted" />}
      </button>
      {expanded && (
        <div className="px-4 pb-4">
          {videoPath ? (
            <video
              controls
              className="w-full rounded-lg border border-border bg-black"
              src={`/${videoPath}`}
            >
              Your browser does not support video playback.
            </video>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-surface-1 py-6 text-center">
              <Video className="h-6 w-6 text-text-muted/40" />
              <p className="text-xs text-text-muted">
                No recording was captured for this run.
              </p>
              <p className="max-w-xs text-[11px] text-text-muted/60">
                Recordings are generated automatically when the browser executes your test steps. Run with a visible browser (headless off) for best results.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Report view ── */
function ReportView({ report }) {
  if (!report) return null;
  const testCases = report.test_cases || [];
  if (testCases.length === 0) return null;

  const overallPassed = report.total_failed === 0 && report.total_error === 0;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Overall status banner */}
      <div className={`flex items-center gap-3 rounded-xl border p-4 ${
        overallPassed
          ? 'border-passed-border bg-passed-bg'
          : 'border-failed-border bg-failed-bg'
      }`}>
        {overallPassed
          ? <CheckCircle2 className="h-6 w-6 text-passed" />
          : <XCircle className="h-6 w-6 text-failed" />}
        <div>
          <p className={`text-base font-bold ${overallPassed ? 'text-passed' : 'text-failed'}`}>
            {overallPassed ? 'All Tests Passed' : 'Tests Failed'}
          </p>
          <p className="text-xs text-text-secondary">
            {report.total_passed} passed, {report.total_failed} failed
            {report.total_error > 0 && `, ${report.total_error} errors`}
          </p>
        </div>
      </div>

      <SummaryBar report={report} />

      {/* Session recording */}
      <RecordingPlayer videoPath={report.video_path} />

      <AiInsights report={report} />

      {/* Test case cards */}
      <div className="space-y-3">
        {testCases.map((tc, i) => (
          <TestCaseCard key={tc.id} tc={tc} index={i} defaultOpen={testCases.length <= 5} />
        ))}
      </div>

      {/* Download links */}
      <div className="flex gap-3">
        <a href={`/reports/${report.run_id}.json`} target="_blank" rel="noreferrer"
           className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-4 py-2.5 text-xs font-semibold text-text-secondary transition-all duration-200 hover:border-accent/40 hover:text-accent hover:shadow-sm">
          <Download className="h-3.5 w-3.5" /> JSON Report
        </a>
        <a href={`/reports/${report.run_id}.html`} target="_blank" rel="noreferrer"
           className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-4 py-2.5 text-xs font-semibold text-text-secondary transition-all duration-200 hover:border-accent/40 hover:text-accent hover:shadow-sm">
          <Download className="h-3.5 w-3.5" /> HTML Report
        </a>
      </div>
    </div>
  );
}

/* ── Empty state ── */
const onboardingSteps = [
  { icon: KeyRound, title: 'Configure API', desc: 'Open Settings (gear) and connect your AI provider' },
  { icon: ListChecks, title: 'Add test cases', desc: 'Describe scenarios or let AI generate them' },
  { icon: Rocket, title: 'Run tests', desc: 'Execute and review AI-powered results' },
];

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-black/[0.1] bg-gradient-to-b from-indigo-500/[0.03] via-surface-0/50 to-purple-500/[0.02] py-14 px-6 text-center sm:py-16 sm:px-8">
      <div className="relative mb-6">
        <div className="absolute -inset-4 rounded-3xl bg-indigo-500/[0.06] blur-2xl" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/15 to-purple-500/10 ring-1 ring-indigo-500/10 animate-float">
          <Zap className="h-9 w-9 text-indigo-500/70" />
        </div>
        <div className="absolute -right-2 -bottom-2 flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-md shadow-indigo-500/15 ring-1 ring-indigo-500/10">
          <Sparkles className="h-4.5 w-4.5 text-purple-500/80 animate-breathe" />
        </div>
      </div>

      <h4 className="text-base font-extrabold tracking-tight text-text-primary">
        Ready to run your first test
      </h4>
      <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-text-secondary">
        Set up your environment and let AI handle the rest
      </p>

      <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
        {onboardingSteps.map((step, i) => {
          const Icon = step.icon;
          return (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-black/[0.06] bg-white/90 p-3.5 text-left shadow-sm transition-all duration-200 hover:border-indigo-500/15 hover:shadow-md">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/[0.08]">
                <Icon className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-text-primary">{step.title}</p>
                <p className="text-[11px] text-text-muted leading-snug">{step.desc}</p>
              </div>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-3 text-[10px] font-bold text-text-muted">
                {i + 1}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Running state ── */
function RunningState({ logs, progress, runId }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [logs.length]);

  return (
    <div className="space-y-4">
      {/* Progress bar */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-text-muted">
          <span className="flex items-center gap-2">
            <Loader2 className="h-3 w-3 animate-spin text-accent" />
            Executing test steps...
          </span>
          <span className="font-mono">{progress}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-4">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent to-blue-400 transition-all duration-700 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Run ID */}
      {runId && (
        <div className="flex items-center gap-2 text-[11px] text-text-muted">
          <Terminal className="h-3 w-3" />
          Run: <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-text-secondary">{runId}</code>
        </div>
      )}

      {/* Live logs */}
      <div ref={scrollRef} className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
        {logs.map((log, i) => <LogEntry key={log.id} log={log} index={i} />)}
      </div>
    </div>
  );
}

/* ── Main panel ── */
export default function ExecutionPanel() {
  const { state } = useStore();
  const hasLogs = state.logs.length > 0;
  const isRunning = state.running;
  const hasReport = !!state.report;

  return (
    <div className="sticky top-20 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center gap-3 px-0.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/10">
          <Play className="h-4 w-4 text-indigo-600" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold tracking-tight text-text-primary">Execution &amp; Results</h3>
          <p className="text-[11px] text-text-secondary">
            {isRunning ? 'Tests running...' : hasReport ? 'Run complete' : 'Waiting for test run'}
          </p>
        </div>
      </div>

      <div className="app-premium-card min-h-[380px] p-6 sm:p-8">
        {isRunning && <RunningState logs={state.logs} progress={state.progress} runId={state.runId} />}
        {!isRunning && hasReport && <ReportView report={state.report} />}
        {!isRunning && !hasReport && hasLogs && (
          <RunningState logs={state.logs} progress={state.progress} runId={state.runId} />
        )}
        {!isRunning && !hasReport && !hasLogs && <EmptyState />}
      </div>
    </div>
  );
}
