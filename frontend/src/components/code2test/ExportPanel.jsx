import { useState } from 'react';
import { useCode2TestStore } from '../../lib/code2testStore';
import { exportTestCases } from '../../lib/code2testApi';
import { Download, FileSpreadsheet, FileJson, FileText, FileCode, Loader2, CheckCircle2 } from 'lucide-react';

const formats = [
  { id: 'excel', label: 'Excel (.xlsx)', desc: 'Formatted spreadsheet with color-coded types', icon: FileSpreadsheet, color: 'text-emerald-400' },
  { id: 'csv', label: 'CSV (.csv)', desc: 'Simple comma-separated values', icon: FileText, color: 'text-blue-400' },
  { id: 'json', label: 'JSON (.json)', desc: 'Structured data for automation pipelines', icon: FileJson, color: 'text-amber-400' },
  { id: 'gherkin', label: 'Gherkin (.feature)', desc: 'BDD-style Given/When/Then scenarios', icon: FileCode, color: 'text-purple-400' },
];

export default function ExportPanel() {
  const { state: c2t } = useCode2TestStore();
  const project = c2t.activeProject;
  const [selected, setSelected] = useState('excel');
  const [exporting, setExporting] = useState(false);
  const [downloaded, setDownloaded] = useState(null);

  const testCases = project?.test_cases || [];

  const handleExport = async () => {
    if (!project?.id) return;
    setExporting(true);
    setDownloaded(null);
    try {
      const { blob, filename } = await exportTestCases(project.id, selected);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setDownloaded(filename);
    } catch (e) {
      console.error('Export failed:', e);
    } finally {
      setExporting(false);
    }
  };

  if (!project) return null;

  return (
    <div className="flex flex-col gap-5">
      {/* Summary */}
      <div className="rounded-lg border border-border bg-surface-1 p-4">
        <h3 className="text-sm font-semibold text-text-primary mb-2">Export Summary</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-surface-2 p-3 text-center">
            <p className="text-lg font-bold text-accent">{testCases.length}</p>
            <p className="text-[10px] text-text-muted">Total Cases</p>
          </div>
          <div className="rounded-lg bg-surface-2 p-3 text-center">
            <p className="text-lg font-bold text-emerald-400">
              {testCases.filter(t => t.type === 'functional').length}
            </p>
            <p className="text-[10px] text-text-muted">Functional</p>
          </div>
          <div className="rounded-lg bg-surface-2 p-3 text-center">
            <p className="text-lg font-bold text-rose-400">
              {testCases.filter(t => t.type === 'negative').length}
            </p>
            <p className="text-[10px] text-text-muted">Negative</p>
          </div>
          <div className="rounded-lg bg-surface-2 p-3 text-center">
            <p className="text-lg font-bold text-amber-400">
              {testCases.filter(t => ['boundary', 'edge'].includes(t.type)).length}
            </p>
            <p className="text-[10px] text-text-muted">Boundary/Edge</p>
          </div>
        </div>
      </div>

      {/* Format Selection */}
      <div>
        <h3 className="mb-2 text-xs font-semibold text-text-secondary">Export Format</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {formats.map(fmt => {
            const Icon = fmt.icon;
            const active = selected === fmt.id;
            return (
              <button
                key={fmt.id}
                onClick={() => setSelected(fmt.id)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-all ${
                  active
                    ? 'border-accent bg-accent/5 ring-1 ring-accent/20'
                    : 'border-border bg-surface-1 hover:bg-surface-2'
                }`}
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${active ? 'text-accent' : fmt.color}`} />
                <div>
                  <p className={`text-xs font-semibold ${active ? 'text-accent' : 'text-text-primary'}`}>
                    {fmt.label}
                  </p>
                  <p className="text-[10px] text-text-muted mt-0.5">{fmt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Download Button */}
      <button
        onClick={handleExport}
        disabled={exporting || testCases.length === 0}
        className="w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {exporting ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Exporting...
          </span>
        ) : (
          <span className="flex items-center justify-center gap-2">
            <Download className="h-4 w-4" />
            Download {formats.find(f => f.id === selected)?.label}
          </span>
        )}
      </button>

      {/* Success */}
      {downloaded && (
        <div className="flex items-center gap-2 rounded-lg bg-passed/10 px-3 py-2 text-xs text-passed">
          <CheckCircle2 className="h-4 w-4" />
          Downloaded: {downloaded}
        </div>
      )}
    </div>
  );
}
