import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Link2,
  ListChecks,
  NotebookPen,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { formatLong } from "../lib/date";
import { DatePicker } from "./date-picker";
import { TaskSubtasks } from "./task-subtasks";
import { DeadlineTime } from "./deadline-time";
import { STATUS_META } from "./status-pill";
import { StepEditor, useTaskSteps } from "./task-steps";
import {
  useDeleteTask,
  useUpdateTask,
  type TaskRecord,
  type TaskStatus,
} from "../queries/tasks";
import type { Category, Subject } from "../../api/database/schema";

const STATUSES: TaskStatus[] = ["not_yet", "in_progress", "done"];

/**
 * Full task editor in a modal — the same power the Board row menu offers
 * (title, status, deadline, theme/subject, notes, steps, hide-until-due,
 * delete), so a task can be edited straight from the Week tab without hunting
 * for it on the Board.
 */
export function TaskEditor({
  task,
  categories,
  subjects,
  onClose,
  onOpenTask,
}: {
  /** Task being edited, or null when the modal is closed. */
  task: TaskRecord | null;
  categories: Category[];
  subjects: Subject[];
  onClose: () => void;
  onOpenTask?: (id: number) => void;
}) {
  const update = useUpdateTask();
  const remove = useDeleteTask();

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const steps = useTaskSteps(task?.id ?? 0);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setNotes(task.notes ?? "");
    setLinkUrl(task.fileUrl ?? "");
    setConfirmDelete(false);
    setError(null);
  }, [task]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (task) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [task, onClose]);

  if (!task) return null;

  const isCollege = task.subjectId !== null;
  const tone = pastel(
    isCollege
      ? subjects.find((s) => s.id === task.subjectId)?.color
      : categories.find((c) => c.id === task.categoryId)?.color,
  );

  /** Every control writes through immediately — no separate save step. */
  const patch = (values: Omit<Parameters<typeof update.mutate>[0], "id">) =>
    update.mutate({ id: task.id, ...values }, { onError: (err) => setError(err.message) });

  const commitTitle = () => {
    const clean = title.trim();
    if (!clean) {
      setError("A task needs a name.");
      setTitle(task.title);
      return;
    }
    setError(null);
    if (clean !== task.title) patch({ title: clean });
  };

  /**
   * Saves the attached link. A bare "drive.google.com/..." gets https:// in
   * front so the Open button actually leaves the app; an empty box clears both
   * the URL. Legacy labels are cleared only when editing the link.
   */
  const commitLink = () => {
    const rawUrl = linkUrl.trim();
    const url = !rawUrl
      ? null
      : /^[a-z][a-z0-9+.-]*:\/\//i.test(rawUrl)
        ? rawUrl
        : `https://${rawUrl}`;
    if (url !== linkUrl.trim()) setLinkUrl(url ?? "");
    if (url === (task.fileUrl ?? null) && task.fileLabel === null)
      return;
    patch({ fileUrl: url, fileLabel: null });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-2 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Edit task" className="my-auto w-full max-w-lg animate-pop-in rounded-3xl border border-border bg-card p-3.5 card-soft sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-xl"
            style={{ backgroundColor: tone.bg, color: tone.ink }}
          >
            <Pencil className="size-4" />
          </span>
          <div className="min-w-0">
            {task.parentId !== null && onOpenTask && <button type="button" onClick={() => onOpenTask(task.parentId!)} className="mb-1 flex items-center gap-1 text-xs font-semibold text-primary"><ArrowLeft className="size-3" /> Back to parent task</button>}
            <h2 className="font-display text-xl leading-tight font-extrabold">
              Edit task
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {isCollege ? (
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="size-3" />
                  {subjects.find((s) => s.id === task.subjectId)?.name ??
                    "College"}
                </span>
              ) : (
                (categories.find((c) => c.id === task.categoryId)?.name ??
                "No theme")
              )}
              {task.deadline && ` · due ${formatLong(task.deadline)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <label className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Task name
        </label>
        <input
          value={title}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") setTitle(task.title);
          }}
          className="mb-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold focus:border-primary/60"
        />
        {error && (
          <p className="mb-2 text-xs font-semibold text-destructive">{error}</p>
        )}

        <div className="mt-3 mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground uppercase">
            Status
          </span>
          {STATUSES.map((s) => {
            const meta = STATUS_META[s];
            const active = task.status === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() =>
                  patch(
                    s === "done"
                      ? { status: s, done: true }
                      : { status: s, done: false },
                  )
                }
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-transform hover:scale-[1.03]",
                  active
                    ? meta.className
                    : "border-border bg-white text-muted-foreground",
                )}
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: meta.dot }}
                />
                {meta.label}
                {active && <Check className="size-3" />}
              </button>
            );
          })}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground uppercase">
            Deadline
          </span>
          <DatePicker
            value={task.deadline}
            done={task.done}
            onChange={(v) => patch({ deadline: v })}
          />
          {isCollege && (
            <DeadlineTime
              value={task.deadlineTime}
              disabled={!task.deadline}
              onSave={(deadlineTime) => patch({ deadlineTime })}
            />
          )}
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <input
              type="checkbox"
              checked={task.hideUntilDue}
              onChange={(e) => patch({ hideUntilDue: e.target.checked })}
              className="size-3.5 accent-[var(--primary)]"
            />
            {task.hideUntilDue ? (
              <EyeOff className="size-3.5" />
            ) : (
              <Eye className="size-3.5" />
            )}
            Hide until D-day
          </label>
        </div>

        <TaskSubtasks key={task.id} taskId={task.id} onOpen={onOpenTask} />

        <label className="mb-3 flex cursor-pointer items-start gap-2 rounded-2xl border border-border bg-primary-soft/35 px-3 py-2.5">
          <input
            type="checkbox"
            checked={task.pool}
            onChange={(e) => patch({ pool: e.target.checked })}
            className="mt-0.5 size-3.5 accent-[var(--primary)]"
          />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase">
              <Layers className="size-3.5 text-accent-foreground" /> Pool
            </span>
            <span className="mt-0.5 block text-[0.7rem] leading-snug text-muted-foreground">
              Work you chip away at a bit at a time — it shows up in My Day
              every day, without waiting for the deadline.
            </span>
          </span>
        </label>

        <div className="mb-3">
          <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
            {isCollege ? "Subject" : "Theme"}
          </div>
          {isCollege ? (
            <select
              value={task.subjectId ?? ""}
              onChange={(e) => patch({ subjectId: Number(e.target.value) })}
              className="w-full rounded-xl border border-border bg-white px-2.5 py-2 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={task.categoryId ?? ""}
              onChange={(e) =>
                patch({
                  categoryId:
                    e.target.value === "" ? null : Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-border bg-white px-2.5 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value="">No theme</option>
            </select>
          )}
          {task.parentId !== null && (
            <p className="mt-1 text-[0.7rem] text-muted-foreground">
              This is a subtask — it follows its parent's{" "}
              {isCollege ? "subject" : "theme"}.
            </p>
          )}
        </div>

        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase">
            <NotebookPen className="size-3.5" /> Notes
          </div>
          <textarea
            value={notes}
            rows={3}
            placeholder="Anything worth remembering…"
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => {
              const clean = notes.trim() || null;
              if (clean !== (task.notes ?? null)) patch({ notes: clean });
            }}
            className="w-full resize-none rounded-xl border border-border bg-white p-2.5 text-sm focus:border-primary/60"
          />
        </div>

        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase">
            <Link2 className="size-3.5" /> Link
            {task.fileUrl && (
              <a
                href={task.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="ml-auto flex items-center gap-1 rounded-lg px-2 py-0.5 text-[0.7rem] font-bold text-primary normal-case hover:bg-primary-soft"
              >
                <ExternalLink className="size-3" /> Open
              </a>
            )}
          </div>
          <input
            value={linkUrl}
            placeholder="https://drive.google.com/…"
            onChange={(e) => setLinkUrl(e.target.value)}
            onBlur={commitLink}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            className="mb-1.5 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
          />
          <div className="flex items-center gap-1.5">
            {task.fileUrl && (
              <button
                type="button"
                onClick={() => {
                  setLinkUrl("");
                  patch({ fileUrl: null, fileLabel: null });
                }}
                className="shrink-0 rounded-xl border border-border px-2.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="mb-4 rounded-2xl border border-border bg-white/70 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase">
            <ListChecks className="size-3.5" /> Steps
          </div>
          <StepEditor
            taskId={task.id}
            taskTitle={task.title}
            steps={steps}
            onRenameTask={(next) => patch({ title: next })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmDelete ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  remove.mutate({ id: task.id });
                  onClose();
                }}
                className="rounded-xl bg-destructive px-3 py-2 text-sm font-bold text-white"
              >
                Delete for good
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-1.5 rounded-xl border border-destructive/30 px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" /> Delete
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
