import { useState, useRef } from 'react';
import { Upload, FileCode2, X, FolderArchive, AlertCircle } from 'lucide-react';
import { useCode2TestStore } from '../../lib/code2testStore';
import { createProject } from '../../lib/code2testApi';
import { useStore } from '../../lib/store';

const ALLOWED_EXT = ['.prg', '.fxp', '.cs', '.aspx', '.cshtml', '.vb', '.asp', '.bas', '.frm',
  '.py', '.js', '.ts', '.java', '.zip', '.txt', '.sql', '.cfg', '.ini', '.xml', '.json', '.html'];

function getFileIcon(name) {
  if (name.endsWith('.zip')) return <FolderArchive className="h-4 w-4 text-amber-400" />;
  return <FileCode2 className="h-4 w-4 text-accent" />;
}

export default function CodeUpload() {
  const { dispatch, pollProject } = useCode2TestStore();
  const { state: mainState } = useStore();
  const [projectName, setProjectName] = useState('');
  const [files, setFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef();

  const addFiles = (newFiles) => {
    const valid = [...newFiles].filter(f =>
      ALLOWED_EXT.some(ext => f.name.toLowerCase().endsWith(ext))
    );
    if (valid.length < newFiles.length) {
      setError(`Some files were skipped (unsupported type). Allowed: ${ALLOWED_EXT.join(', ')}`);
    } else {
      setError('');
    }
    setFiles(prev => {
      const existing = new Set(prev.map(f => f.name));
      return [...prev, ...valid.filter(f => !existing.has(f.name))];
    });
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    addFiles(e.dataTransfer.files);
  };

  const removeFile = (name) => {
    setFiles(prev => prev.filter(f => f.name !== name));
  };

  const handleSubmit = async () => {
    if (!projectName.trim()) { setError('Project name is required'); return; }
    if (files.length === 0) { setError('Upload at least one code file'); return; }

    setUploading(true);
    setError('');
    try {
      const project = await createProject(projectName.trim(), files);
      dispatch({ type: 'SET_ACTIVE_PROJECT', payload: project });
      dispatch({ type: 'SET_ACTIVE_STEP', payload: 1 });
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Project Name */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
          Project Name
        </label>
        <input
          type="text"
          value={projectName}
          onChange={e => setProjectName(e.target.value)}
          placeholder="e.g. Legacy ERP System"
          className="w-full rounded-lg border border-border bg-surface-1 px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/30"
        />
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-all duration-200
          ${dragOver
            ? 'border-accent bg-accent/5 scale-[1.01]'
            : 'border-border hover:border-accent/40 hover:bg-surface-1'
          }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ALLOWED_EXT.join(',')}
          onChange={e => addFiles(e.target.files)}
          className="hidden"
        />
        <Upload className={`mx-auto mb-3 h-10 w-10 ${dragOver ? 'text-accent' : 'text-text-muted'}`} />
        <p className="text-sm font-medium text-text-secondary">
          Drag & drop code files here, or click to browse
        </p>
        <p className="mt-1 text-xs text-text-muted">
          Supports VFP (.prg, .fxp), ASP.NET (.cs, .aspx), and more. ZIP archives accepted.
        </p>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="rounded-lg border border-border bg-surface-1">
          <div className="border-b border-border px-3 py-2">
            <span className="text-xs font-semibold text-text-secondary">
              {files.length} file{files.length > 1 ? 's' : ''} selected
            </span>
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-border/50">
            {files.map(f => (
              <div key={f.name} className="flex items-center justify-between px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  {getFileIcon(f.name)}
                  <span className="truncate text-xs text-text-primary">{f.name}</span>
                  <span className="shrink-0 text-[10px] text-text-muted">
                    {(f.size / 1024).toFixed(1)} KB
                  </span>
                </div>
                <button onClick={(e) => { e.stopPropagation(); removeFile(f.name); }}
                  className="rounded p-1 text-text-muted hover:bg-surface-3 hover:text-red-400">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {/* LLM info */}
      {!mainState.apiKey && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Configure your LLM API key in the Test Runner tab first. Code2Test shares the same settings.
        </div>
      )}

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={uploading || !files.length || !projectName.trim()}
        className="w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {uploading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Uploading...
          </span>
        ) : (
          'Create Project & Upload Files'
        )}
      </button>
    </div>
  );
}
