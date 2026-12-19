import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { groupSteps } from "../queries/steps";
import { GripHandle, useReorderRows } from "./reorder-rows";
import {
  useCreateStep,
  useDeleteStep,
  useReorderSteps,
  useSteps,
  useUpdateStep,
  type StepRecord,
} from "../queries/steps";

/** Steps of one task, in order. Empty when the task has none. */
export function useTaskSteps(taskId: number) {
  const query = useSteps();
  return useMemo(() => {
    const all = query.data ?? [];
    return all
      .filter((s) => s.taskId === taskId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  }, [query.data, taskId]);
}

/** The first unfinished step — the one the row is showing right now. */
export function currentStep(steps: StepRecord[]) {
  return steps.find((s) => !s.done) ?? null;
}

/**
 * The step a row should display: the current one, or the last one once the
 * whole task is finished.
 */
export function visibleStep(steps: StepRecord[]) {
  if (steps.length === 0) return null;
  return currentStep(steps) ?? steps[steps.length - 1];
}

/** The first step gives later steps context, without repeating itself. */
export function firstStepContext(steps: StepRecord[], shown = visibleStep(steps)) {
  const first = steps[0];
  return first?.done && shown && shown.id !== first.id ? first.label : null;
}

export function StepContext({ label, className }: { label?: string | null; className?: string }) {
  if (!label) return null;
  return (
    <span
      data-step-context
      className={cn(
        "mb-1 block w-fit max-w-full rounded-md bg-primary-soft px-1.5 py-0.5 text-xs leading-snug font-medium text-accent-foreground ring-1 ring-primary/35 ring-inset [overflow-wrap:anywhere]",
        className,
      )}
      title={label}
    >
      {label}
    </span>
  );
}

/** Active-step label and context shared by the Week task surfaces. */
export function useStepView() {
  const query = useSteps();
  return useMemo(() => {
    const grouped = groupSteps(query.data);
    for (const list of grouped.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    }
    return (task: { id: number; title: string; done: boolean }) => {
      const list = grouped.get(task.id) ?? [];
      if (list.length === 0) {
        return { label: task.title, context: null, hasSteps: false, index: 0, total: 0 };
      }
      const doneCount = list.filter((s) => s.done).length;
      const step = visibleStep(list);
      return {
        label: step?.label ?? task.title,
        context: firstStepContext(list, step),
        hasSteps: true,
        index: Math.min(doneCount + (task.done ? 0 : 1), list.length),
        total: list.length,
      };
    };
  }, [query.data]);
}

/**
 * Step editor — lives inside the row's three-dot popover, so the board never
 * shows more than the one step that is currently active.
 */
export function StepEditor({
  taskId,
  taskTitle,
  steps,
  autoFocusAdd = false,
  onRenameTask,
}: {
  taskId: number;
  taskTitle: string;
  steps: StepRecord[];
  autoFocusAdd?: boolean;
  onRenameTask: (title: string) => void;
}) {
  const createStep = useCreateStep();
  const updateStep = useUpdateStep();
  const deleteStep = useDeleteStep();
  const reorderSteps = useReorderSteps();

  const reorder = useReorderRows(
    steps.map((s) => s.id),
    (ids) => reorderSteps.mutate({ taskId, ids }),
  );

  const [draft, setDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState(taskTitle);
  const addRef = useRef<HTMLInputElement>(null);

  useEffect(() => setTitleDraft(taskTitle), [taskTitle]);

  useEffect(() => {
    if (autoFocusAdd) addRef.current?.focus();
  }, [autoFocusAdd]);

  const current = currentStep(steps);
  const doneCount = steps.filter((s) => s.done).length;

  const submit = () => {
    const label = draft.trim();
    if (!label) return;
    createStep.mutate({ taskId, label });
    setDraft("");
    addRef.current?.focus();
  };

  return (
    <div className="w-72">
      <div className="mb-1 px-1 text-[0.65rem] font-bold text-muted-foreground uppercase">
        Steps · {doneCount}/{steps.length}
      </div>
      <input
        value={titleDraft}
        title="Task name"
        onChange={(e) => setTitleDraft(e.target.value)}
        onBlur={() => {
          const next = titleDraft.trim();
          if (next && next !== taskTitle) onRenameTask(next);
          else setTitleDraft(taskTitle);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setTitleDraft(taskTitle);
        }}
        className="mb-1.5 w-full rounded-lg border border-transparent px-1 py-0.5 text-xs font-semibold hover:border-border focus:border-primary/50 focus:bg-white"
      />

      {steps.length === 0 && (
        <p className="px-1 pb-1 text-[0.7rem] text-muted-foreground">
          No steps yet — the task stays a plain checkbox until you add one.
        </p>
      )}

      <div className="max-h-52 overflow-y-auto scroll-thin">
        {steps.map((step, index) => (
          <StepRow
            key={step.id}
            step={step}
            index={index}
            isCurrent={current?.id === step.id}
            onToggle={() =>
              updateStep.mutate({ id: step.id, done: !step.done })
            }
            onRename={(label) => updateStep.mutate({ id: step.id, label })}
            onDelete={() => deleteStep.mutate({ id: step.id })}
            onGrab={reorder.start(index)}
            dragging={reorder.drag?.from === index}
            dragDisabled={steps.length < 2}
            style={reorder.rowStyle(index)}
          />
        ))}
      </div>

      <div className="mt-1.5 flex items-center gap-1.5 border-t border-border pt-1.5">
        <Plus className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          ref={addRef}
          value={draft}
          placeholder="Add step…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
          className="w-full rounded-lg border border-border bg-white px-2 py-1 text-xs focus:border-primary/50"
        />
      </div>
    </div>
  );
}

function StepRow({
  step,
  index,
  isCurrent,
  onToggle,
  onRename,
  onDelete,
  onGrab,
  dragging,
  dragDisabled,
  style,
}: {
  step: StepRecord;
  index: number;
  isCurrent: boolean;
  onToggle: () => void;
  onRename: (label: string) => void;
  onDelete: () => void;
  onGrab: (event: React.PointerEvent) => void;
  dragging: boolean;
  dragDisabled: boolean;
  style: React.CSSProperties;
}) {
  const [label, setLabel] = useState(step.label);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) setLabel(step.label);
  }, [step.label, editing]);

  const commit = () => {
    setEditing(false);
    const next = label.trim();
    if (next && next !== step.label) onRename(next);
    else setLabel(step.label);
  };

  return (
    <div
      data-reorder-row
      style={style}
      className={cn(
        "group/step flex items-center gap-1 rounded-lg px-1 py-0.5",
        dragging
          ? "bg-white shadow-md"
          : "transition-transform duration-150 hover:bg-muted",
      )}
    >
      <GripHandle
        onPointerDown={onGrab}
        active={dragging}
        disabled={dragDisabled}
      />

      <span className="w-3.5 text-[0.65rem] font-bold text-muted-foreground">
        {index + 1}.
      </span>

      <button
        type="button"
        onClick={onToggle}
        aria-label={
          step.done ? `Untick step ${step.label}` : `Tick step ${step.label}`
        }
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-[0.3rem] border transition-all",
          step.done
            ? "border-primary bg-primary text-white"
            : isCurrent
              ? "border-primary bg-primary-soft"
              : "border-foreground/20 bg-white hover:border-primary",
        )}
      >
        {step.done && <Check className="size-2.5 stroke-[3]" />}
      </button>

      {editing ? (
        <input
          value={label}
          autoFocus
          onChange={(e) => setLabel(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setLabel(step.label);
              setEditing(false);
            }
          }}
          className="min-w-0 flex-1 rounded-lg bg-white px-1.5 py-0.5 text-xs ring-1 ring-primary/40"
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(
            "min-w-0 flex-1 truncate px-0.5 py-0.5 text-left text-xs font-medium",
            step.done &&
              "text-muted-foreground line-through decoration-primary/50",
            isCurrent && "font-bold text-accent-foreground",
          )}
          title={step.label}
        >
          {step.label}
        </button>
      )}

      {isCurrent && (
        <span className="shrink-0 rounded-full bg-primary-soft px-1.5 py-px text-[0.6rem] font-bold text-accent-foreground">
          now
        </span>
      )}

      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete step ${step.label}`}
        title="Delete step"
        className="grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground transition-opacity hover:bg-destructive/10 hover:text-destructive md:opacity-0 md:group-hover/step:opacity-100"
      >
        <X className="size-3" />
      </button>
    </div>
  );
}
