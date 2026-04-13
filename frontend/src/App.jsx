import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { StoreProvider, useStore } from './lib/store';
import { Code2TestStoreProvider } from './lib/code2testStore';
import { AuthProvider, useAuth } from './lib/AuthContext';
import Navbar from './components/Navbar';
import TestConfig from './components/TestConfig';
import ExecutionPanel from './components/ExecutionPanel';
import RunButton from './components/RunButton';
import SettingsDrawer from './components/SettingsDrawer';
import Code2TestLayout from './components/code2test/Code2TestLayout';
import LoginPage from './components/LoginPage';

function ApiPromptBanner() {
  const { state, dispatch } = useStore();
  if (state.apiValid || state.apiKey) return null;

  return (
    <div className="animate-fade-in mx-auto mb-6 flex max-w-xl items-center gap-4 rounded-2xl border border-indigo-500/15 bg-gradient-to-r from-indigo-500/[0.05] to-purple-500/[0.04] px-6 py-4 shadow-[0_4px_24px_rgba(99,102,241,0.06)]">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/10">
        <svg className="h-5 w-5 text-indigo-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7 7 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a7 7 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a7 7 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a7 7 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124q.108-.066.22-.128c.332-.183.582-.495.644-.869z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
        </svg>
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-text-primary">Configure your AI provider</p>
        <p className="mt-0.5 text-[12px] text-text-secondary">Add your API key in Settings to enable test generation and execution.</p>
      </div>
      <button
        onClick={() => dispatch({ type: 'SET_SETTINGS_OPEN', payload: true })}
        className="shrink-0 rounded-xl bg-indigo-500/10 px-4 py-2 text-xs font-bold text-indigo-600 transition-all duration-200 hover:bg-indigo-500/15"
      >
        Open Settings
      </button>
    </div>
  );
}

function TestRunnerLayout() {
  return (
    <>
      <main className="relative flex-1 px-5 pt-8 pb-28 sm:px-8 app-page-enter">
        <div className="mx-auto max-w-[1440px]">
          <ApiPromptBanner />
          <div className="workspace-grid">
            <div className="flex flex-col gap-6">
              <TestConfig />
            </div>
            <div className="min-h-0">
              <ExecutionPanel />
            </div>
          </div>
        </div>
      </main>

      <RunButton />
    </>
  );
}

function AuthenticatedApp() {
  return (
    <StoreProvider>
      <Code2TestStoreProvider>
        <div className="app-shell">
          <div className="app-shell-glows" aria-hidden="true">
            <div className="absolute -top-[20%] left-1/2 h-[700px] w-[900px] -translate-x-1/2 rounded-full bg-indigo-400/[0.06] blur-[140px]" />
            <div className="absolute -bottom-[10%] -left-[10%] h-[500px] w-[600px] rounded-full bg-blue-400/[0.04] blur-[120px]" />
            <div className="absolute -right-[5%] top-[20%] h-[400px] w-[400px] rounded-full bg-violet-400/[0.04] blur-[100px]" />
          </div>
          <div className="app-shell-grid" aria-hidden="true" />
          <Navbar />
          <div className="app-shell-content flex flex-1 flex-col min-h-0">
            <Routes>
              <Route path="/" element={<TestRunnerLayout />} />
              <Route path="/code2test/*" element={<Code2TestLayout />} />
            </Routes>
          </div>
          <SettingsDrawer />
        </div>
      </Code2TestStoreProvider>
    </StoreProvider>
  );
}

function AppShell() {
  const { user } = useAuth();

  if (!user) {
    return <LoginPage />;
  }

  return <AuthenticatedApp />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
