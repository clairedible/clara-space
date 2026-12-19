import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GripHandle, useReorderRows } from "./reorder-rows";
import {
  useCreateRoutineStep,
  useDeleteRoutineStep,
  useReorderRoutineSteps,
  useRoutineStepsList,
  useUpdateRoutineStep,
  type RoutineStepRecord,
} from "../queries/routine-steps";

/** Steps of one routine, in order. Empty when the routine has none. */
export function useRoutineSteps(routineId: number) {
  const query = useRoutineStepsList();
  return useMemo(() => {
    const all = query.data ?? [];
    return all
      .filter((s) => s.routineId === routineId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  }, [query.data, routineId]);
}

/** The first unticked step — the one the routine is on right now. */
export function currentRoutineStep(steps: RoutineStepRecord[]) {
  return steps.find((s) => !s.done) ?? null;
}

/**
 * Chip label helper: a routine with steps shows only the step it is on, plus a
 * "step 2/3" counter. Without steps it is just the routine's name.
 */
export function useRoutineStepView() {
  const query = useRoutineStepsList();
  return useMemo(() => {
    const grouped = new Map<number, RoutineStepRecord[]>();
    for (const step of query.data ?? []) {
      const list = grouped.get(step.routineId);
      if (list) list.push(step);
      else grouped.set(step.routineId, [step]);
    }
    for (const list of grouped.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    }
    return (routine: { id: number; title: string }) => {
      const list = grouped.get(routine.id) ?? [];
      if (list.length === 0) {
        return {
          label: routine.title,
          hasSteps: false,
          index: 0,
          total: 0,
          /** Ticking a step-less routine completes it straight away. */
          isLast: true,
          currentId: null as number | null,
        };
      }
      const doneCount = list.filter((s) => s.done).length;
      const current = currentRoutineStep(list);
      return {
        label: current?.label ?? list[list.length - 1].label,
        hasSteps: true,
        index: Math.min(doneCount + 1, list.length),
        total: list.length,
        isLast: current === null || doneCount === list.length - 1,
        currentId: current?.id ?? null,
      };
    };
  }, [query.data]);
}

/**
 * Step editor for a routine — same behaviour as the task step editor: the
 * routine's own name is step 1, and ticking the routine walks the list one
 * step per tick before it reschedules.
 */
export function RoutineStepEditor({
  routineId,
  routineTitle,
  compact = false,
}: {
  routineId: number;
  routineTitle: string;
  /** Narrow layout for the routine row inside the Routines modal. */
  compact?: boolean;
}) {
  const steps = useRoutineSteps(routineId);
  const createStep = useCreateRoutineStep();
  const updateStep = useUpdateRoutineStep();
  const deleteStep = useDeleteRoutineStep();
  const reorderSteps = useReorderRoutineSteps();

  const reorder = useReorderRows(
    steps.map((s) => s.id),
    (ids) => reorderSteps.mutate({ routineId, ids }),
  );

  const [draft, setDraft] = useState("");
  const addRef = useRef<HTMLInputElement>(null);

  const current = currentRoutineStep(steps);
  const doneCount = steps.filter((s) => s.done).length;

  const submit = () => {
    const label = draft.trim();
    if (!label) return;
    createStep.mutate({ routineId, label });
    setDraft("");
    addRef.current?.focus();
  };

  return (
    <div className={cn(compact ? "w-full" : "w-72")}>
      <div className="mb-1 px-1 text-[0.65rem] font-bold text-muted-foreground uppercase">
        Steps · {doneCount}/{steps.length}
      </div>

      {steps.length === 0 && (
        <p className="px-1 pb-1 text-[0.7rem] text-muted-foreground">
          No steps yet — "{routineTitle}" stays a single tick until you add one.
        </p>
      )}

      <div className="max-h-52 overflow-y-auto scroll-thin">
        {steps.map((step, index) => (
          <RoutineStepRow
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

function RoutineStepRow({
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
  step: RoutineStepRecord;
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
