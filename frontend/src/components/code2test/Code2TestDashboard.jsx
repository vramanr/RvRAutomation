import { useState, useEffect } from 'react';
import { useCode2TestStore } from '../../lib/code2testStore';
import { listProjects, getProject, deleteProject } from '../../lib/code2testApi';
import { FolderOpen, Trash2, Clock, FileCode2, BookOpen, TestTube2, Plus, Loader2 } from 'lucide-react';

const statusColors = {
  created: 'bg-surface-3 text-text-muted',
  analyzing: 'bg-amber-500/10 text-amber-400',
  analyzed: 'bg-blue-500/10 text-blue-400',
  generating: 'bg-purple-500/10 text-purple-400',
  completed: 'bg-passed/10 text-passed',
  error: 'bg-red-500/10 text-red-400',
};

export default function Code2TestDashboard({ onNewProject }) {
  const { dispatch } = useCode2TestStore();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProjects = async () => {
    try {
      const data = await listProjects();
      setProjects(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  const openProject = async (id) => {
    try {
      const full = await getProject(id);
      dispatch({ type: 'SET_ACTIVE_PROJECT', payload: full });
      const stepMap = { created: 0, analyzing: 1, analyzed: 1, generating: 2, completed: 3, error: 1 };
      dispatch({ type: 'SET_ACTIVE_STEP', payload: stepMap[full.status] ?? 0 });
    } catch {
      // ignore
    }
  };

  const removeProject = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Delete this project and all its data?')) return;
    await deleteProject(id);
    setProjects(prev => prev.filter(p => p.id !== id));
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-text-primary">Code2Test</h2>
          <p className="text-xs text-text-secondary">Generate test cases from legacy code using AI</p>
        </div>
        <button
          onClick={onNewProject}
          className="login-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25"
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </button>
      </div>

      <div className="app-premium-card overflow-hidden">
        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
        )}

        {/* Empty State */}
        {!loading && projects.length === 0 && (
          <div className="m-6 rounded-xl border border-dashed border-black/[0.08] bg-gradient-to-b from-indigo-500/[0.03] to-transparent p-10 text-center sm:p-12">
            <TestTube2 className="mx-auto mb-3 h-12 w-12 text-indigo-500/30" />
            <h3 className="mb-1 text-sm font-bold text-text-primary">No Projects Yet</h3>
            <p className="mx-auto mb-5 max-w-md text-xs leading-relaxed text-text-secondary">
              Upload legacy code files to get started. AI will analyze them and generate comprehensive test cases.
            </p>
            <button
              onClick={onNewProject}
              className="login-btn rounded-xl px-6 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20"
            >
              Create First Project
            </button>
          </div>
        )}

        {/* Project List */}
        {!loading && projects.length > 0 && (
        <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
          {projects.map(p => (
            <button
              key={p.id}
              onClick={() => openProject(p.id)}
              className="group flex flex-col gap-3 rounded-xl border border-black/[0.06] bg-surface-0/40 p-4 text-left transition-all hover:border-indigo-500/20 hover:bg-white hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-indigo-600" />
                  <span className="text-sm font-semibold text-text-primary">{p.name}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusColors[p.status] || statusColors.created}`}>
                    {p.status}
                  </span>
                  <button
                    onClick={e => removeProject(e, p.id)}
                    className="rounded p-1 text-text-muted opacity-0 transition group-hover:opacity-100 hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4 text-[10px] text-text-muted">
                <span className="flex items-center gap-1">
                  <FileCode2 className="h-3 w-3" /> {p.file_count || 0} files
                </span>
                <span className="flex items-center gap-1">
                  <BookOpen className="h-3 w-3" /> {p.rule_count || 0} rules
                </span>
                <span className="flex items-center gap-1">
                  <TestTube2 className="h-3 w-3" /> {p.testcase_count || 0} tests
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {new Date(p.created_at).toLocaleDateString()}
                </span>
              </div>
            </button>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}
