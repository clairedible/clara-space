import { useEffect, useState } from "react";
import { GraduationCap, Loader2, Plus, X } from "lucide-react";
import { useCreateTask } from "../queries/tasks";
import { DatePicker } from "./date-picker";
import { todayKey } from "../lib/date";
import type { Subject } from "../../api/database/schema";

/** Adds a College assignment to the shared task list, under one subject. */
export function CreateCollegeTask({
  subjects,
  onClose,
}: {
  subjects: Subject[];
  onClose: () => void;
}) {
  const create = useCreateTask();
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState<number | null>(subjects[0]?.id ?? null);
  const [deadline, setDeadline] = useState<string | null>(todayKey());
  const [notes, setNotes] = useState("");
  const [pool, setPool] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !create.isPending) onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose, create.isPending]);

  // Subjects can finish loading after the dialog has opened.
  useEffect(() => {
    if (subjectId === null && subjects.length > 0) setSubjectId(subjects[0].id);
  }, [subjectId, subjects]);

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <form
        autoComplete="off"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-college-task-heading"
        className="w-full max-w-md animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft"
        onSubmit={(event) => {
          event.preventDefault();
          if (create.isPending) return;
          if (!title.trim()) {
            setError("A task needs a name.");
            return;
          }
          if (subjectId === null || !subjects.some((s) => s.id === subjectId)) {
            setError("Choose a College subject first.");
            return;
          }
          setError(null);
          create.mutate(
            {
              title: title.trim(),
              subjectId,
              deadline,
              pool,
              notes: notes.trim() || null,
            },
            {
              onSuccess: onClose,
              onError: () => setError("Could not add the task. Please try again."),
            },
          );
        }}
      >
        <div className="mb-1 flex items-center gap-2">
          <GraduationCap className="size-5 text-primary" />
          <h2 id="create-college-task-heading" className="font-display text-xl font-extrabold">
            Add College Task
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={create.isPending}
            aria-label="Close"
            className="ml-auto grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
          Saved to College → Task. Changes and completion stay in sync with Week.
        </p>
        <label htmlFor="new-college-title" className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Task name
        </label>
        <input
          id="new-college-title"
          autoComplete="off"
          autoFocus
          maxLength={300}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What do you need to do?"
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
        />
        <label htmlFor="new-college-subject" className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          College subject
        </label>
        <select
          id="new-college-subject"
          value={subjectId ?? ""}
          onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : null)}
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
        >
          {subjects.length === 0 && <option value="">Create a subject in College first</option>}
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>{subject.name}</option>
          ))}
        </select>
        <div className="mb-3 flex items-center gap-3">
          <span className="text-xs font-bold text-muted-foreground uppercase">Deadline</span>
          <DatePicker value={deadline} onChange={setDeadline} />
        </div>
        <label className="mb-3 flex cursor-pointer items-start gap-2 rounded-xl border border-border bg-white px-3 py-2">
          <input
            type="checkbox"
            checked={pool}
            onChange={(e) => setPool(e.target.checked)}
            className="mt-0.5 accent-primary"
          />
          <span className="text-xs font-semibold">
            Keep in My Day (Pool)
            <span className="mt-0.5 block font-normal text-muted-foreground">
              Work on it any day, even without a deadline.
            </span>
          </span>
        </label>
        {!deadline && !pool && (
          <p className="mb-3 text-xs text-muted-foreground">
            Without a deadline or Pool, this task stays in College and appears in Week's No Deadline box.
          </p>
        )}
        <label htmlFor="new-college-notes" className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Notes (optional)
        </label>
        <textarea
          id="new-college-notes"
          autoComplete="off"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="mb-3 w-full resize-y rounded-xl border border-border bg-white px-3 py-2 text-sm"
        />
        {error && <p role="alert" className="mb-3 text-xs font-semibold text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={create.isPending}
            className="rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={create.isPending || subjects.length === 0}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {create.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}{" "}
            Add Task
          </button>
        </div>
      </form>
    </div>
  );
}