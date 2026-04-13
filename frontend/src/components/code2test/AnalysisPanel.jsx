import { useCode2TestStore } from '../../lib/code2testStore';
import { useStore } from '../../lib/store';
import { analyzeProject } from '../../lib/code2testApi';
import { Scan, Loader2, AlertCircle, CheckCircle2, Brain } from 'lucide-react';
import FilePreview from './FilePreview';
import RuleEditor from './RuleEditor';

export default function AnalysisPanel() {
  const { state: c2t, dispatch, pollProject } = useCode2TestStore();
  const { state: mainState } = useStore();
  const project = c2t.activeProject;

  const isAnalyzing = project?.status === 'analyzing' || c2t.analyzing;
  const isAnalyzed = ['analyzed', 'generating', 'completed'].includes(project?.status);
  const hasRules = project?.rules?.length > 0;

  const handleAnalyze = async () => {
    if (!mainState.apiKey) return;
    dispatch({ type: 'SET_ANALYZING', payload: true });
    try {
      await analyzeProject(project.id, {
        provider: mainState.provider,
        api_key: mainState.apiKey,
        model: mainState.model,
      });
      const timerId = pollProject(project.id, dispatch);
      dispatch({ type: 'SET_POLL_TIMER', payload: timerId });
    } catch {
      dispatch({ type: 'SET_ANALYZING', payload: false });
    }
  };

  if (!project) return null;

  return (
    <div className="flex flex-col gap-5">
      {/* Files Preview */}
      <FilePreview files={project.files || []} />

      {/* Analyze Button */}
      {!isAnalyzed && !isAnalyzing && (
        <div className="rounded-xl border border-border bg-surface-1 p-6 text-center">
          <Brain className="mx-auto mb-3 h-10 w-10 text-accent/60" />
          <h3 className="text-sm font-semibold text-text-primary mb-1">
            Ready to Analyze
          </h3>
          <p className="text-xs text-text-muted mb-4">
            AI will parse your code, identify functions, extract business rules, and assign confidence scores.
          </p>
          {!mainState.apiKey ? (
            <div className="flex items-center justify-center gap-2 text-xs text-amber-400">
              <AlertCircle className="h-3.5 w-3.5" />
              Set your LLM API key in the Test Runner tab first
            </div>
          ) : (
            <button
              onClick={handleAnalyze}
              className="rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:brightness-110"
            >
              <span className="flex items-center gap-2">
                <Scan className="h-4 w-4" />
                Analyze Code
              </span>
            </button>
          )}
        </div>
      )}

      {/* Analyzing Progress */}
      {isAnalyzing && (
        <div className="rounded-xl border border-accent/20 bg-accent/5 p-6 text-center">
          <Loader2 className="mx-auto mb-3 h-10 w-10 text-accent animate-spin" />
          <h3 className="text-sm font-semibold text-text-primary mb-1">
            Analyzing Code...
          </h3>
          <p className="text-xs text-text-muted">
            Parsing functions, extracting conditions, identifying business rules. This may take a minute.
          </p>
        </div>
      )}

      {/* Error */}
      {project.status === 'error' && project.error_message && (
        <div className="flex items-start gap-2 rounded-lg bg-red-500/10 px-4 py-3 text-xs text-red-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold mb-1">Analysis failed</p>
            <p>{project.error_message}</p>
            <button onClick={handleAnalyze}
              className="mt-2 rounded bg-red-500/20 px-3 py-1 text-xs font-medium hover:bg-red-500/30 transition">
              Retry Analysis
            </button>
          </div>
        </div>
      )}

      {/* Extracted Rules */}
      {isAnalyzed && hasRules && (
        <div>
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-passed" />
            <span className="text-sm font-semibold text-text-primary">
              {project.rules.length} Business Rule{project.rules.length !== 1 ? 's' : ''} Extracted
            </span>
          </div>
          <RuleEditor rules={project.rules} projectId={project.id} />
        </div>
      )}

      {isAnalyzed && !hasRules && (
        <div className="rounded-lg border border-border bg-surface-1 p-4 text-center text-xs text-text-muted">
          No business rules were extracted. Try uploading files with more business logic.
        </div>
      )}

      {/* Next Step */}
      {isAnalyzed && hasRules && (
        <button
          onClick={() => dispatch({ type: 'SET_ACTIVE_STEP', payload: 2 })}
          className="w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:brightness-110"
        >
          Continue to Test Case Generation
        </button>
      )}
    </div>
  );
}
