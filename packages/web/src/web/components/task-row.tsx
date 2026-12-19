import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CornerDownRight,
  Eye,
  EyeOff,
  ExternalLink,
  GraduationCap,
  Layers,
  Link2,
  ListChecks,
  MoreHorizontal,
  NotebookPen,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "./ui/popover";
import { DatePicker } from "./date-picker";
import { DeadlineTime } from "./deadline-time";
import { StatusPill } from "./status-pill";
import { firstStepContext, StepContext, StepEditor, useTaskSteps, visibleStep } from "./task-steps";
import {
  useAdvanceStep,
  useUpdateStep,
  type StepRecord,
} from "../queries/steps";
import { pastel } from "../lib/palette";
import type { TaskRecord, TaskStatus } from "../queries/tasks";
import type { Category, Subject } from "../../api/database/schema";
import type { BoardNesting } from "../hooks/use-board-nesting";

interface TaskRowProps {
  task: TaskRecord;
  categories: Category[];
  /** Passed on the College tab — swaps "Move to theme" for "Move to subject". */
  subjects?: Subject[];
  isSub?: boolean;
  subCount?: number;
  doneSubCount?: number;
  onUpdate: (patch: Partial<TaskRecord> & { id: number }) => void;
  onDelete: (id: number) => void;
  onAddSubtask?: () => void;
  nesting?: BoardNesting;
}

export function TaskRow({
  task,
  categories,
  subjects,
  isSub = false,
  subCount = 0,
  doneSubCount = 0,
  onUpdate,
  onDelete,
  onAddSubtask,
  nesting,
}: TaskRowProps) {
  const steps = useTaskSteps(task.id);
  const advanceStep = useAdvanceStep();
  const updateStep = useUpdateStep();

  const hasSteps = steps.length > 0;
  const doneSteps = steps.filter((s) => s.done).length;
  /** The row shows one step at a time — never the whole list. */
  const step = visibleStep(steps);
  const firstStepLabel = firstStepContext(steps, step);

  // The row label is the active step when the task has steps, so ticking it
  // simply turns the row into the next step.
  const label = hasSteps && step ? step.label : task.title;

  const [draft, setDraft] = useState(label);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(label);
  }, [label, editing]);

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (!next || next === label) {
      setDraft(label);
      return;
    }
    if (hasSteps && step) updateStep.mutate({ id: step.id, label: next });
    else onUpdate({ id: task.id, title: next });
  };

  const toggleCheckbox = () => {
    if (hasSteps && !task.done) {
      // Finish the current step; the next one takes over this row.
      advanceStep.mutate({ taskId: task.id });
      return;
    }
    onUpdate({ id: task.id, done: !task.done });
  };

  return (
    <div
      {...nesting?.(task.id)}
      className={cn(
        "group/row flex items-start gap-2 rounded-xl px-2 py-1.5 transition-colors",
        "hover:bg-white/70",
        isSub && "ml-6",
      )}
    >
      {isSub && (
        <CornerDownRight className="mt-1.5 size-3.5 shrink-0 text-foreground/25" />
      )}

      <button
        type="button"
        onClick={toggleCheckbox}
        aria-label={
          task.done
            ? "Mark as not done"
            : hasSteps
              ? `Finish step: ${label}`
              : "Mark as done"
        }
        title={hasSteps && !task.done ? `Finish step: ${label}` : undefined}
        className={cn(
          "mt-0.5 grid size-[1.15rem] shrink-0 place-items-center rounded-[0.4rem] border transition-all",
          task.done
            ? "border-primary bg-primary text-white"
            : "border-foreground/25 bg-white hover:border-primary hover:bg-primary-soft",
        )}
      >
        {task.done && <Check className="size-3 stroke-[3]" />}
      </button>

      <div className="min-w-0 flex-1 pt-px">
        <StepContext label={firstStepLabel} className="mb-0 px-1" />
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setDraft(label);
                setEditing(false);
              }
            }}
            className="w-full rounded-md bg-white px-1 py-0.5 text-sm font-medium ring-1 ring-primary/40"
          />
        ) : (
          <button
            type="button"
            data-task-title
            style={nesting ? { touchAction: "none" } : undefined}
            onClick={() => setEditing(true)}
            className={cn(
              "block w-full truncate px-1 py-0.5 text-left text-sm",
              firstStepLabel ? "font-semibold" : "font-medium",
              task.done &&
                "text-muted-foreground line-through decoration-primary/50",
            )}
            title={hasSteps ? `${task.title} — ${label}` : task.title}
          >
            {label}
          </button>
        )}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1">
          {subCount > 0 && (
            <span className="text-[0.68rem] font-semibold text-muted-foreground">
              {doneSubCount}/{subCount} subtasks
            </span>
          )}
          {hasSteps && (
            <span className="flex items-center gap-1 text-[0.68rem] font-semibold text-accent-foreground">
              <ListChecks className="size-3" />
              step {Math.min(doneSteps + (task.done ? 0 : 1), steps.length)}/
              {steps.length}
            </span>
          )}
          {task.hideUntilDue && (
            <span
              title="Hidden on the Week tab until the deadline day"
              className="flex items-center gap-1 text-[0.68rem] font-semibold text-muted-foreground"
            >
              <EyeOff className="size-3" />
              hidden in week
            </span>
          )}
          {task.pool && (
            <span
              title="In the pool — shows up in My Day every day, deadline or not"
              className="flex items-center gap-1 rounded-full bg-primary-soft px-1.5 py-px text-[0.68rem] font-bold text-accent-foreground"
            >
              <Layers className="size-3" />
              pool
            </span>
          )}
          {task.notes && (
            <span className="max-w-[22rem] truncate text-[0.68rem] text-muted-foreground italic">
              {task.notes}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <DatePicker
          value={task.deadline}
          done={task.done}
          onChange={(v) => onUpdate({ id: task.id, deadline: v })}
        />

        {task.subjectId !== null && (
          <DeadlineTime
            value={task.deadlineTime}
            disabled={!task.deadline}
            onSave={(deadlineTime) => onUpdate({ id: task.id, deadlineTime })}
          />
        )}

        <StatusPill
          value={task.status as TaskStatus}
          onChange={(v) => onUpdate({ id: task.id, status: v })}
        />

        <NotesButton
          value={task.notes}
          onSave={(v) => onUpdate({ id: task.id, notes: v })}
        />

        <FileButton
          url={task.fileUrl}
          onSave={(url, label) =>
            onUpdate({ id: task.id, fileUrl: url, fileLabel: label })
          }
        />

        <RowMenu
          task={task}
          categories={categories}
          subjects={subjects}
          isSub={isSub}
          steps={steps}
          onAddSubtask={onAddSubtask}
          onRenameTask={(title) => onUpdate({ id: task.id, title })}
          onMove={(categoryId) => onUpdate({ id: task.id, categoryId })}
          onMoveSubject={(subjectId) => onUpdate({ id: task.id, subjectId })}
          onToggleHide={() =>
            onUpdate({ id: task.id, hideUntilDue: !task.hideUntilDue })
          }
          onTogglePool={() => onUpdate({ id: task.id, pool: !task.pool })}
          onDelete={() => onDelete(task.id)}
        />
      </div>
    </div>
  );
}

const iconBtn =
  "grid size-7 place-items-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:bg-primary-soft hover:text-accent-foreground";

function NotesButton({
  value,
  onSave,
}: {
  value: string | null;
  onSave: (value: string | null) => void;
}) {
  const [draft, setDraft] = useState(value ?? "");
  useEffect(() => setDraft(value ?? ""), [value]);

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          title={value ? "Edit notes" : "Add notes"}
          className={cn(
            iconBtn,
            value && "bg-primary-soft text-accent-foreground",
          )}
        >
          <NotebookPen className="size-3.5" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="w-64">
          <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
            Notes
          </div>
          <textarea
            value={draft}
            autoFocus
            rows={4}
            placeholder="Anything worth remembering…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                onSave(draft.trim() || null);
                close();
              }
            }}
            className="w-full resize-none rounded-xl border border-border bg-white p-2 text-sm focus:border-primary/50"
          />
          <div className="mt-2 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={close}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft.trim() || null);
                close();
              }}
              className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}

function FileButton({
  url,
  onSave,
}: {
  url: string | null;
  onSave: (url: string | null, label: string | null) => void;
}) {
  const [draftUrl, setDraftUrl] = useState(url ?? "");
  useEffect(() => {
    setDraftUrl(url ?? "");
  }, [url]);

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          title={url || "Attach a file link"}
          className={cn(
            iconBtn,
            url && "bg-primary-soft text-accent-foreground",
          )}
        >
          <Link2 className="size-3.5" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="w-72">
          <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
            File / link
          </div>
          <input
            value={draftUrl}
            autoFocus
            placeholder="https://drive.google.com/…"
            onChange={(e) => setDraftUrl(e.target.value)}
            className="mb-1.5 w-full rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/50"
          />
          <div className="mt-2 flex items-center justify-between">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft"
              >
                <ExternalLink className="size-3" /> Open
              </a>
            ) : (
              <span />
            )}
            <div className="flex gap-1.5">
              {url && (
                <button
                  type="button"
                  onClick={() => {
                    onSave(null, null);
                    close();
                  }}
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const clean = draftUrl.trim();
                  onSave(
                    clean || null,
                    null,
                  );
                  close();
                }}
                className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </Popover>
  );
}

function RowMenu({
  task,
  categories,
  subjects,
  isSub,
  steps,
  onAddSubtask,
  onRenameTask,
  onMove,
  onMoveSubject,
  onToggleHide,
  onTogglePool,
  onDelete,
}: {
  task: TaskRecord;
  categories: Category[];
  subjects?: Subject[];
  isSub: boolean;
  steps: StepRecord[];
  onAddSubtask?: () => void;
  onRenameTask: (title: string) => void;
  onMove: (categoryId: number | null) => void;
  onMoveSubject: (subjectId: number | null) => void;
  onToggleHide: () => void;
  onTogglePool: () => void;
  onDelete: () => void;
}) {
  const [view, setView] = useState<"menu" | "steps">("menu");
  const [focusAdd, setFocusAdd] = useState(false);

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={() => {
            setView("menu");
            toggle();
          }}
          title="More"
          className={cn(iconBtn, steps.length > 0 && "text-accent-foreground")}
        >
          <MoreHorizontal className="size-4" />
        </button>
      )}
    >
      {({ close }) =>
        view === "steps" ? (
          <div>
            <button
              type="button"
              onClick={() => setView("menu")}
              className="mb-1 flex items-center gap-1.5 rounded-lg px-1 py-1 text-[0.7rem] font-semibold text-muted-foreground hover:bg-muted"
            >
              <ArrowLeft className="size-3" /> Back
            </button>
            <StepEditor
              taskId={task.id}
              taskTitle={task.title}
              steps={steps}
              autoFocusAdd={focusAdd}
              onRenameTask={onRenameTask}
            />
          </div>
        ) : (
          <div className="flex w-52 flex-col gap-0.5">
            {!isSub && onAddSubtask && (
              <button
                type="button"
                onClick={() => {
                  onAddSubtask();
                  close();
                }}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted"
              >
                <Plus className="size-3.5" /> Add subtask
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFocusAdd(steps.length === 0);
                setView("steps");
              }}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted"
            >
              <ListChecks className="size-3.5" />
              {steps.length > 0 ? `Steps (${steps.length})` : "Add step"}
            </button>
            <button
              type="button"
              disabled={!task.deadline}
              onClick={() => {
                onToggleHide();
                close();
              }}
              title={
                task.deadline
                  ? "Only show this on the Week tab once the deadline day arrives"
                  : "Set a deadline first"
              }
              className={cn(
                "flex items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                !task.deadline &&
                  "cursor-not-allowed opacity-40 hover:bg-transparent",
                task.hideUntilDue && "text-accent-foreground",
              )}
            >
              {task.hideUntilDue ? (
                <EyeOff className="mt-0.5 size-3.5 shrink-0" />
              ) : (
                <Eye className="mt-0.5 size-3.5 shrink-0" />
              )}
              <span className="leading-tight">
                {task.hideUntilDue
                  ? "Hidden in Week until D-day"
                  : "Hide in Week until D-day"}
                <span className="block text-[0.65rem] font-normal text-muted-foreground">
                  {task.deadline
                    ? task.hideUntilDue
                      ? "Still visible on Board"
                      : "Appears on Week only on the deadline day"
                    : "Needs a deadline"}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onTogglePool();
                close();
              }}
              title="Pool work shows up in My Day every day, without waiting for the deadline"
              className={cn(
                "flex items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                task.pool && "text-accent-foreground",
              )}
            >
              <Layers className="mt-0.5 size-3.5 shrink-0" />
              <span className="leading-tight">
                {task.pool ? "In the pool" : "Add to pool"}
                <span className="block text-[0.65rem] font-normal text-muted-foreground">
                  {task.pool
                    ? "Shows in My Day every day"
                    : "Chip away at it any day"}
                </span>
              </span>
            </button>
            {!isSub && subjects && (
              <>
                <div className="mt-1 px-2 pt-1 text-[0.65rem] font-bold text-muted-foreground uppercase">
                  Move to subject
                </div>
                <div className="max-h-44 overflow-y-auto scroll-thin">
                  {subjects.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onMoveSubject(s.id);
                        close();
                      }}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                        task.subjectId === s.id && "bg-primary-soft",
                      )}
                    >
                      <GraduationCap className="size-3.5 shrink-0 text-muted-foreground" />
                      {s.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            {!isSub && !subjects && (
              <>
                <div className="mt-1 px-2 pt-1 text-[0.65rem] font-bold text-muted-foreground uppercase">
                  Move to theme
                </div>
                <div className="max-h-44 overflow-y-auto scroll-thin">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onMove(c.id);
                        close();
                      }}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                        task.categoryId === c.id && "bg-primary-soft",
                      )}
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: pastel(c.color).solid }}
                      />
                      {c.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      onMove(null);
                      close();
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                      task.categoryId === null && "bg-primary-soft",
                    )}
                  >
                    <span className="size-2.5 rounded-full bg-foreground/20" />
                    No theme
                  </button>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                onDelete();
                close();
              }}
              className="mt-1 flex items-center gap-2 rounded-lg border-t border-border px-2 py-1.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" /> Delete
              {!isSub && " task"}
            </button>
          </div>
        )
      }
    </Popover>
  );
}
