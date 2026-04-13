import { useState } from 'react';
import { useStore } from '../lib/store';
import { generateSteps } from '../lib/api';
import {
  Globe, Plus, Trash2, GripVertical, Wand2,
  ToggleLeft, ToggleRight, RotateCcw, Sparkles,
  Loader2, ArrowUp, ArrowDown, Info, ChevronDown
} from 'lucide-react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors
} from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy,
  useSortable, arrayMove
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function SortableStep({ step, index, onUpdate, onRemove, onMoveUp, onMoveDown, total }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: step.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-start gap-2 rounded-xl border p-3 transition-all duration-200
        ${isDragging
          ? 'z-10 border-accent/50 bg-surface-3 shadow-xl shadow-accent/10'
          : 'border-border bg-surface-2 hover:border-border-hover hover:bg-surface-2/80'
        }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="mt-2.5 cursor-grab text-text-muted/40 transition hover:text-text-muted active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-[10px] font-bold text-accent mt-2">
        {index + 1}
      </div>
      <input
        type="text"
        value={step.text}
        onChange={e => onUpdate(step.id, e.target.value)}
        placeholder={index === 0 ? 'e.g. Test the login functionality' : 'Describe what to test...'}
        className="flex-1 rounded-lg bg-transparent px-2 py-2 text-sm text-text-primary outline-none transition-colors placeholder:text-text-muted/50 focus:bg-surface-1"
      />
      <div className="mt-1.5 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        {index > 0 && (
          <button onClick={() => onMoveUp(index)} className="rounded p-1 text-text-muted/60 hover:bg-surface-4 hover:text-text-secondary">
            <ArrowUp className="h-3 w-3" />
          </button>
        )}
        {index < total - 1 && (
          <button onClick={() => onMoveDown(index)} className="rounded p-1 text-text-muted/60 hover:bg-surface-4 hover:text-text-secondary">
            <ArrowDown className="h-3 w-3" />
          </button>
        )}
        {total > 1 && (
          <button onClick={() => onRemove(step.id)} className="rounded p-1 text-text-muted/60 hover:bg-failed-bg hover:text-failed">
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function TestConfig() {
  const { state, dispatch } = useStore();
  const [aiLoading, setAiLoading] = useState(false);
  const [showTooltip, setShowTooltip] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function updateStep(id, text) {
    dispatch({ type: 'SET_STEPS', payload: state.steps.map(s => s.id === id ? { ...s, text } : s) });
  }
  function removeStep(id) {
    dispatch({ type: 'SET_STEPS', payload: state.steps.filter(s => s.id !== id) });
  }
  function addStep() {
    dispatch({ type: 'SET_STEPS', payload: [...state.steps, { id: crypto.randomUUID(), text: '' }] });
  }
  function moveUp(index) {
    if (index <= 0) return;
    dispatch({ type: 'SET_STEPS', payload: arrayMove([...state.steps], index, index - 1) });
  }
  function moveDown(index) {
    if (index >= state.steps.length - 1) return;
    dispatch({ type: 'SET_STEPS', payload: arrayMove([...state.steps], index, index + 1) });
  }
  function handleDragEnd(event) {
    const { active, over } = event;
    if (active.id !== over?.id) {
      const oldIdx = state.steps.findIndex(s => s.id === active.id);
      const newIdx = state.steps.findIndex(s => s.id === over.id);
      dispatch({ type: 'SET_STEPS', payload: arrayMove(state.steps, oldIdx, newIdx) });
    }
  }

  async function handleGenerateSteps() {
    if (!state.url.trim()) return;
    setAiLoading(true);
    try {
      const res = await generateSteps(state.url, state.provider, state.apiKey, state.model);
      if (res.steps?.length) {
        const newSteps = res.steps.map(text => ({ id: crypto.randomUUID(), text }));
        dispatch({ type: 'SET_STEPS', payload: newSteps });
      }
    } catch {
      // Endpoint may not exist yet
    } finally {
      setAiLoading(false);
    }
  }

  const filledSteps = state.steps.filter(s => s.text.trim()).length;

  return (
    <section className="app-premium-card animate-fade-in overflow-hidden">
      {/* Header */}
      <div className="app-premium-card-header flex items-center gap-3 px-6 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/10">
          <Sparkles className="h-4 w-4 text-indigo-600" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-extrabold tracking-tight text-text-primary">Test Configuration</h3>
          <p className="text-[11px] text-text-secondary">Define what to test</p>
        </div>
      </div>

      <div className="space-y-6 px-6 py-6">
        {/* URL */}
        <div>
          <label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-text-secondary">
            <Globe className="h-3 w-3" /> Application URL
          </label>
          <div className="relative">
            <input
              type="url"
              value={state.url}
              onChange={e => dispatch({ type: 'SET_URL', payload: e.target.value })}
              placeholder="https://your-app.com"
              className="input-focus w-full rounded-xl border border-border bg-surface-2 px-4 py-3.5 pl-10 text-[13px] font-medium text-text-primary outline-none placeholder:text-text-muted/50"
            />
            <Globe className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted/50" />
          </div>
        </div>

        {/* Section Divider */}
        <div className="section-divider" />

        {/* Steps Editor */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-text-secondary">
              Test Cases
            </label>
            <span className="rounded-full bg-accent/8 px-2.5 py-0.5 text-[10px] font-bold text-accent">
              {filledSteps} test case{filledSteps !== 1 ? 's' : ''}
            </span>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={state.steps.map(s => s.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {state.steps.map((step, i) => (
                  <SortableStep
                    key={step.id}
                    step={step}
                    index={i}
                    onUpdate={updateStep}
                    onRemove={removeStep}
                    onMoveUp={moveUp}
                    onMoveDown={moveDown}
                    total={state.steps.length}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {/* Step Actions */}
          <div className="mt-3 flex gap-2.5">
            <button
              onClick={addStep}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-border py-2.5 text-xs font-semibold text-text-muted transition-all duration-200 hover:border-accent/40 hover:bg-accent/5 hover:text-accent hover:shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> Add Test Case
            </button>
            <button
              onClick={handleGenerateSteps}
              disabled={!state.url.trim() || aiLoading}
              className="flex items-center gap-2 rounded-xl border border-accent/25 bg-accent/6 px-5 py-2.5 text-xs font-bold text-accent transition-all duration-200 hover:bg-accent/12 hover:border-accent/40 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              {aiLoading
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Wand2 className="h-3.5 w-3.5" />}
              {aiLoading ? 'Generating...' : 'AI Generate'}
            </button>
          </div>
        </div>

        {/* Section Divider */}
        <div className="section-divider" />

        {/* Execution Settings */}
        <div className="flex items-center gap-5 rounded-xl border border-border bg-surface-0 px-5 py-3.5">
          <div className="relative">
            <button
              onClick={() => dispatch({ type: 'SET_HEADLESS', payload: !state.headless })}
              className="flex items-center gap-2 text-sm text-text-secondary transition hover:text-text-primary"
              onMouseEnter={() => setShowTooltip('headless')}
              onMouseLeave={() => setShowTooltip(null)}
            >
              {state.headless
                ? <ToggleRight className="h-5 w-5 text-accent" />
                : <ToggleLeft className="h-5 w-5 text-text-muted" />}
              <span className="text-xs">Headless</span>
            </button>
            {showTooltip === 'headless' && (
              <div className="absolute bottom-full left-0 mb-2 w-48 rounded-lg bg-surface-4 p-2 text-[10px] text-text-secondary shadow-xl animate-fade-in-scale">
                Run browser without visible window. Faster on servers.
              </div>
            )}
          </div>

          <div className="h-5 w-px bg-border" />

          <div className="relative flex items-center gap-2 text-sm text-text-secondary">
            <RotateCcw className="h-3.5 w-3.5 text-text-muted" />
            <span className="text-xs">Retries</span>
            <select
              value={state.maxRetries}
              onChange={e => dispatch({ type: 'SET_MAX_RETRIES', payload: Number(e.target.value) })}
              className="appearance-none rounded-lg bg-surface-4 px-2.5 py-1 pr-6 text-xs text-text-primary outline-none transition focus:ring-1 focus:ring-accent/20"
            >
              {[0,1,2,3].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1 top-1/2 h-3 w-3 -translate-y-1/2 text-text-muted" />
          </div>
        </div>
      </div>
    </section>
  );
}
