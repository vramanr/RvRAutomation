import { useState } from 'react';
import { updateRule } from '../../lib/code2testApi';
import { Check, X, Pencil, ShieldCheck, ShieldAlert, ShieldQuestion } from 'lucide-react';

const confidenceConfig = {
  high: { icon: ShieldCheck, color: 'text-passed', bg: 'bg-passed/10', label: 'High' },
  medium: { icon: ShieldAlert, color: 'text-amber-400', bg: 'bg-amber-400/10', label: 'Medium' },
  low: { icon: ShieldQuestion, color: 'text-red-400', bg: 'bg-red-400/10', label: 'Low' },
};

function RuleCard({ rule, projectId }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(rule.rule_text);
  const [approved, setApproved] = useState(rule.approved === 1 || rule.approved === true);

  const conf = confidenceConfig[rule.confidence] || confidenceConfig.medium;
  const ConfIcon = conf.icon;

  const saveText = async () => {
    await updateRule(projectId, rule.id, { rule_text: text });
    setEditing(false);
  };

  const toggleApproval = async () => {
    const next = !approved;
    setApproved(next);
    await updateRule(projectId, rule.id, { approved: next });
  };

  return (
    <div className={`rounded-lg border p-3 transition-all ${
      approved ? 'border-border bg-surface-1' : 'border-border/50 bg-surface-0 opacity-60'
    }`}>
      <div className="flex items-start gap-2">
        {/* Approval toggle */}
        <button
          onClick={toggleApproval}
          title={approved ? 'Click to exclude from test generation' : 'Click to include'}
          className={`mt-0.5 shrink-0 rounded-md p-1 transition ${
            approved
              ? 'bg-passed/15 text-passed hover:bg-passed/25'
              : 'bg-surface-3 text-text-muted hover:bg-surface-3/80'
          }`}
        >
          {approved ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
        </button>

        {/* Rule content */}
        <div className="flex-1 min-w-0">
          {editing ? (
            <div className="flex gap-2">
              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                rows={2}
                className="flex-1 rounded-md border border-accent/30 bg-surface-0 px-2 py-1.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-accent/40"
              />
              <div className="flex flex-col gap-1">
                <button onClick={saveText}
                  className="rounded p-1 bg-passed/15 text-passed hover:bg-passed/25">
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => { setText(rule.rule_text); setEditing(false); }}
                  className="rounded p-1 bg-surface-3 text-text-muted hover:bg-surface-3/80">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-text-primary">{text}</p>
          )}

          <div className="mt-1.5 flex items-center gap-3">
            <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${conf.bg} ${conf.color}`}>
              <ConfIcon className="h-3 w-3" />
              {conf.label}
            </span>
            {rule.source_function && (
              <span className="text-[10px] text-text-muted">
                from <code className="font-mono text-accent/80">{rule.source_function}</code>
              </span>
            )}
          </div>
        </div>

        {/* Edit button */}
        {!editing && (
          <button onClick={() => setEditing(true)}
            className="shrink-0 rounded p-1 text-text-muted hover:bg-surface-3 hover:text-text-secondary">
            <Pencil className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function RuleEditor({ rules, projectId }) {
  const [filter, setFilter] = useState('all');

  const filtered = filter === 'all'
    ? rules
    : rules.filter(r => r.confidence === filter);

  const counts = {
    all: rules.length,
    high: rules.filter(r => r.confidence === 'high').length,
    medium: rules.filter(r => r.confidence === 'medium').length,
    low: rules.filter(r => r.confidence === 'low').length,
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Filter */}
      <div className="flex items-center gap-1.5">
        {['all', 'high', 'medium', 'low'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
              filter === f
                ? 'bg-accent/12 text-accent'
                : 'text-text-muted hover:text-text-secondary hover:bg-surface-2'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)} ({counts[f]})
          </button>
        ))}
      </div>

      {/* Rules */}
      <div className="flex flex-col gap-2 max-h-[500px] overflow-y-auto">
        {filtered.map(rule => (
          <RuleCard key={rule.id} rule={rule} projectId={projectId} />
        ))}
        {filtered.length === 0 && (
          <p className="py-4 text-center text-xs text-text-muted">No rules match this filter.</p>
        )}
      </div>
    </div>
  );
}
