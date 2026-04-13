import { useState } from 'react';
import { useCode2TestStore } from '../../lib/code2testStore';
import { useStore } from '../../lib/store';
import { generateTestCases } from '../../lib/code2testApi';
import { Loader2, Sparkles, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';

const typeBadge = {
  functional: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  negative: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  boundary: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  edge: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  integration: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
};

const priorityBadge = {
  high: 'bg-red-500/10 text-red-400',
  medium: 'bg-amber-500/10 text-amber-400',
  low: 'bg-surface-3 text-text-muted',
};

const typeLabels = {
  functional: 'Functional Test Case',
  negative: 'Negative Test Case',
  boundary: 'Boundary Test Case',
  edge: 'Edge Case Test',
  integration: 'Integration Test Case',
};

function parseStepsToTable(tc) {
  if (tc.test_steps?.length) return tc.test_steps;

  const flat = (tc.steps || '').replace(/\\n/g, '\n');
  const lines = flat.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];

  return lines.map((line, i) => {
    const clean = line.replace(/^\d+[\.\)\-]\s*/, '').trim();
    return {
      step_number: i + 1,
      user_action: clean || line,
      expected_result: i === lines.length - 1 ? (tc.expected_result || '') : '',
    };
  });
}

function TCRow({ tc }) {
  const [expanded, setExpanded] = useState(false);
  const testSteps = parseStepsToTable(tc);

  return (
    <div className="border-b border-border/50 last:border-0">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-surface-2/50 transition"
      >
        {expanded
          ? <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" />
          : <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" />}
        <span className="shrink-0 rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-mono font-bold text-accent">
          {tc.test_case_label}
        </span>
        <span className="flex-1 text-xs text-text-primary leading-relaxed">
          {tc.test_objective || tc.description}
        </span>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeBadge[tc.type] || typeBadge.functional}`}>
          {tc.type}
        </span>
        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${priorityBadge[tc.priority] || priorityBadge.medium}`}>
          {tc.priority}
        </span>
      </button>
      {expanded && (
        <div className="ml-8 mr-3 mb-3 rounded-lg border border-border/50 bg-surface-0 p-3 text-xs space-y-3">
          {/* Metadata fields */}
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            {tc.test_objective && (
              <>
                <span className="font-semibold text-text-secondary whitespace-nowrap">Test Objective:</span>
                <span className="text-text-muted">{tc.test_objective}</span>
              </>
            )}
            {tc.description && (
              <>
                <span className="font-semibold text-text-secondary whitespace-nowrap">Description:</span>
                <span className="text-text-muted">{tc.description}</span>
              </>
            )}
            {tc.module && (
              <>
                <span className="font-semibold text-text-secondary whitespace-nowrap">Module:</span>
                <span className="text-text-muted">{tc.module}</span>
              </>
            )}
            <span className="font-semibold text-text-secondary whitespace-nowrap">Test Type:</span>
            <span className="text-text-muted">{typeLabels[tc.type] || tc.type}</span>
          </div>

          {tc.preconditions && (
            <div>
              <span className="font-semibold text-text-secondary">Preconditions:</span>
              <p className="mt-0.5 text-text-muted whitespace-pre-wrap">{tc.preconditions}</p>
            </div>
          )}

          {/* Test Steps table */}
          {testSteps.length > 0 ? (
            <div>
              <span className="font-semibold text-text-secondary">Test Steps:</span>
              <div className="mt-1.5 rounded border border-border/50 overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-surface-3">
                      <th className="px-2 py-1.5 text-left font-semibold text-text-secondary w-12">Step #</th>
                      <th className="px-2 py-1.5 text-left font-semibold text-text-secondary">User Action</th>
                      <th className="px-2 py-1.5 text-left font-semibold text-text-secondary">Expected Result</th>
                      <th className="px-2 py-1.5 text-left font-semibold text-text-secondary">Actual Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {testSteps.map((step, i) => (
                      <tr key={i} className={i % 2 === 1 ? 'bg-surface-2/30' : ''}>
                        <td className="px-2 py-1.5 text-center text-text-muted font-mono">{step.step_number}</td>
                        <td className="px-2 py-1.5 text-text-primary whitespace-pre-wrap">{step.user_action}</td>
                        <td className="px-2 py-1.5 text-text-muted whitespace-pre-wrap">{step.expected_result}</td>
                        <td className="px-2 py-1.5 text-text-muted/50 italic whitespace-pre-wrap">
                          {step.actual_result || '[Tester to fill after execution]'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            tc.steps && (
              <div>
                <span className="font-semibold text-text-secondary">Steps:</span>
                <p className="mt-0.5 text-text-muted whitespace-pre-wrap">{tc.steps}</p>
              </div>
            )
          )}

          {tc.post_condition && (
            <div>
              <span className="font-semibold text-text-secondary">Post Condition:</span>
              <p className="mt-0.5 text-text-muted whitespace-pre-wrap">{tc.post_condition}</p>
            </div>
          )}

          {tc.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tc.tags.map(tag => (
                <span key={tag} className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] text-accent font-medium">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TestCaseTable() {
  const { state: c2t, dispatch, pollProject } = useCode2TestStore();
  const { state: mainState } = useStore();
  const project = c2t.activeProject;
  const [typeFilter, setTypeFilter] = useState('all');

  const isGenerating = project?.status === 'generating' || c2t.generating;
  const testCases = project?.test_cases || [];
  const hasTestCases = testCases.length > 0;

  const handleGenerate = async () => {
    if (!mainState.apiKey) return;
    dispatch({ type: 'SET_GENERATING', payload: true });
    try {
      await generateTestCases(project.id, {
        provider: mainState.provider,
        api_key: mainState.apiKey,
        model: mainState.model,
      });
      const timerId = pollProject(project.id, dispatch);
      dispatch({ type: 'SET_POLL_TIMER', payload: timerId });
    } catch {
      dispatch({ type: 'SET_GENERATING', payload: false });
    }
  };

  if (!project) return null;

  const typeCounts = {};
  for (const tc of testCases) {
    typeCounts[tc.type] = (typeCounts[tc.type] || 0) + 1;
  }

  const filtered = typeFilter === 'all'
    ? testCases
    : testCases.filter(tc => tc.type === typeFilter);

  return (
    <div className="flex flex-col gap-5">
      {/* Generate Button */}
      {!hasTestCases && !isGenerating && (
        <div className="rounded-xl border border-border bg-surface-1 p-6 text-center">
          <Sparkles className="mx-auto mb-3 h-10 w-10 text-accent/60" />
          <h3 className="text-sm font-semibold text-text-primary mb-1">
            Generate Test Cases
          </h3>
          <p className="text-xs text-text-muted mb-4">
            AI will create detailed test cases with structured steps, expected results per step, and metadata.
          </p>
          {!mainState.apiKey ? (
            <div className="flex items-center justify-center gap-2 text-xs text-amber-400">
              <AlertCircle className="h-3.5 w-3.5" />
              Set your LLM API key first
            </div>
          ) : (
            <button onClick={handleGenerate}
              className="rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:brightness-110">
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Generate Test Cases
              </span>
            </button>
          )}
        </div>
      )}

      {/* Generating Progress */}
      {isGenerating && (
        <div className="rounded-xl border border-accent/20 bg-accent/5 p-6 text-center">
          <Loader2 className="mx-auto mb-3 h-10 w-10 text-accent animate-spin" />
          <h3 className="text-sm font-semibold text-text-primary mb-1">Generating Test Cases...</h3>
          <p className="text-xs text-text-muted">
            Creating comprehensive test coverage with structured steps and per-step validations.
          </p>
        </div>
      )}

      {/* Error */}
      {project.status === 'error' && !isGenerating && project.error_message && (
        <div className="flex items-start gap-2 rounded-lg bg-red-500/10 px-4 py-3 text-xs text-red-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold mb-1">Generation failed</p>
            <p>{project.error_message}</p>
            <button onClick={handleGenerate}
              className="mt-2 rounded bg-red-500/20 px-3 py-1 text-xs font-medium hover:bg-red-500/30 transition">
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Test Cases */}
      {hasTestCases && (
        <>
          {/* Filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setTypeFilter('all')}
              className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                typeFilter === 'all' ? 'bg-accent/12 text-accent' : 'text-text-muted hover:bg-surface-2'
              }`}
            >
              All ({testCases.length})
            </button>
            {Object.entries(typeCounts).map(([type, count]) => (
              <button
                key={type}
                onClick={() => setTypeFilter(type)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                  typeFilter === type ? 'bg-accent/12 text-accent' : 'text-text-muted hover:bg-surface-2'
                }`}
              >
                {type} ({count})
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="rounded-lg border border-border bg-surface-1 overflow-hidden">
            <div className="max-h-[600px] overflow-y-auto">
              {filtered.map(tc => (
                <TCRow key={tc.id} tc={tc} />
              ))}
              {filtered.length === 0 && (
                <p className="py-6 text-center text-xs text-text-muted">No test cases match this filter.</p>
              )}
            </div>
          </div>

          {/* Next Step */}
          <button
            onClick={() => dispatch({ type: 'SET_ACTIVE_STEP', payload: 3 })}
            className="w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:brightness-110"
          >
            Continue to Export
          </button>
        </>
      )}
    </div>
  );
}
