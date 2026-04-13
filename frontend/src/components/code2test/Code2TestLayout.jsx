import { useCode2TestStore } from '../../lib/code2testStore';
import { Upload, Scan, TestTube2, Download, Check, ArrowLeft } from 'lucide-react';
import Code2TestDashboard from './Code2TestDashboard';
import CodeUpload from './CodeUpload';
import AnalysisPanel from './AnalysisPanel';
import TestCaseTable from './TestCaseTable';
import ExportPanel from './ExportPanel';

const steps = [
  { label: 'Upload', icon: Upload },
  { label: 'Analyze', icon: Scan },
  { label: 'Test Cases', icon: TestTube2 },
  { label: 'Export', icon: Download },
];

function Code2TestStepper({ activeStep, onStepClick, project }) {
  return (
    <div className="flex items-center gap-1">
      {steps.map((step, i) => {
        const active = activeStep === i;
        const done = activeStep > i;
        const StepIcon = step.icon;
        const clickable = project && i <= activeStep;

        return (
          <div key={i} className="flex items-center">
            {i > 0 && (
              <div className={`mx-1 h-px w-6 transition-all duration-500 ${done ? 'bg-accent' : 'bg-border'}`} />
            )}
            <button
              onClick={() => clickable && onStepClick(i)}
              disabled={!clickable}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all duration-200
                ${active
                  ? 'bg-accent/12 text-accent'
                  : done
                    ? 'text-passed'
                    : 'text-text-muted'
                }
                ${clickable ? 'cursor-pointer hover:bg-surface-2' : 'cursor-default'}
              `}
            >
              <div className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold transition-all
                ${active
                  ? 'bg-accent text-white shadow-md shadow-accent/30'
                  : done
                    ? 'bg-passed/20 text-passed'
                    : 'bg-surface-3 text-text-muted'
                }
              `}>
                {done ? <Check className="h-3 w-3" /> : <StepIcon className="h-3 w-3" />}
              </div>
              <span className="hidden sm:inline">{step.label}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default function Code2TestLayout() {
  const { state, dispatch } = useCode2TestStore();
  const { activeProject, activeStep } = state;

  const showDashboard = !activeProject;

  const goBack = () => {
    if (state.pollTimer) clearInterval(state.pollTimer);
    dispatch({ type: 'CLEAR_PROJECT' });
  };

  const startNewProject = () => {
    dispatch({ type: 'CLEAR_PROJECT' });
    dispatch({ type: 'SET_ACTIVE_PROJECT', payload: { _new: true } });
    dispatch({ type: 'SET_ACTIVE_STEP', payload: 0 });
  };

  const isNewUpload = activeProject && activeProject._new;

  return (
    <>
      <main className="relative flex-1 px-4 pt-5 pb-12 sm:px-6 app-page-enter">
        <div className="mx-auto max-w-4xl">
          {showDashboard ? (
            <Code2TestDashboard onNewProject={startNewProject} />
          ) : (
            <div className="flex flex-col gap-5">
              {/* Top bar: back + stepper */}
              <div className="flex items-center justify-between">
                <button
                  onClick={goBack}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-text-muted transition hover:bg-surface-2 hover:text-text-secondary"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Projects
                </button>
                {!isNewUpload && (
                  <Code2TestStepper
                    activeStep={activeStep}
                    onStepClick={step => dispatch({ type: 'SET_ACTIVE_STEP', payload: step })}
                    project={activeProject}
                  />
                )}
              </div>

              {/* Project title */}
              {activeProject?.name && (
                <h2 className="text-lg font-bold text-text-primary">{activeProject.name}</h2>
              )}

              {/* Step content */}
              <div className="app-premium-card p-6 sm:p-7">
                {(activeStep === 0 || isNewUpload) && <CodeUpload />}
                {activeStep === 1 && !isNewUpload && <AnalysisPanel />}
                {activeStep === 2 && !isNewUpload && <TestCaseTable />}
                {activeStep === 3 && !isNewUpload && <ExportPanel />}
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
