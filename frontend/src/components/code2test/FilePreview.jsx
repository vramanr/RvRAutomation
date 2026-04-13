import { useState } from 'react';
import { FileCode2, ChevronDown, ChevronRight } from 'lucide-react';

const LANG_LABELS = {
  vfp: 'Visual FoxPro',
  csharp: 'C#',
  aspnet: 'ASP.NET',
  razor: 'Razor',
  vbnet: 'VB.NET',
  asp: 'Classic ASP',
  vb: 'Visual Basic',
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  java: 'Java',
  unknown: 'Unknown',
};

export default function FilePreview({ files }) {
  const [expanded, setExpanded] = useState(null);

  if (!files || files.length === 0) return null;

  return (
    <div className="rounded-lg border border-border bg-surface-1">
      <div className="border-b border-border px-3 py-2">
        <span className="text-xs font-semibold text-text-secondary">
          Uploaded Files ({files.length})
        </span>
      </div>
      <div className="divide-y divide-border/50">
        {files.map(f => {
          const isOpen = expanded === f.id;
          const lines = f.content ? f.content.split('\n').length : 0;
          return (
            <div key={f.id}>
              <button
                onClick={() => setExpanded(isOpen ? null : f.id)}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-surface-2 transition-colors"
              >
                {isOpen
                  ? <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
                  : <ChevronRight className="h-3.5 w-3.5 text-text-muted" />
                }
                <FileCode2 className="h-4 w-4 text-accent" />
                <span className="flex-1 truncate text-xs font-medium text-text-primary">
                  {f.filename}
                </span>
                <span className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                  {LANG_LABELS[f.language] || f.language}
                </span>
                <span className="text-[10px] text-text-muted">{lines} lines</span>
              </button>
              {isOpen && f.content && (
                <div className="max-h-64 overflow-auto border-t border-border/50 bg-surface-0">
                  <pre className="p-3 text-[11px] leading-relaxed text-text-secondary font-mono whitespace-pre-wrap">
                    {f.content.slice(0, 5000)}
                    {f.content.length > 5000 && '\n\n... (truncated)'}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
