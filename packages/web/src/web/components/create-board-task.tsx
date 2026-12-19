import { useEffect, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { useCreateTask } from "../queries/tasks";
import { DatePicker } from "./date-picker";
import { todayKey } from "../lib/date";
import type { Category } from "../../api/database/schema";

/** Creates a normal Board task from Week; no separate task store. */
export function CreateBoardTask({
  categories,
  onClose,
}: {
  categories: Category[];
  onClose: () => void;
}) {
  const create = useCreateTask();
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? null);
  const [deadline, setDeadline] = useState<string | null>(todayKey());
  const [notes, setNotes] = useState("");
  const [pool, setPool] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !create.isPending) onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose, create.isPending]);

  // Themes may finish loading after the dialog opens from Board.
  useEffect(() => {
    if (categoryId === null && categories.length > 0) setCategoryId(categories[0].id);
  }, [categoryId, categories]);

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <form
        autoComplete="off"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-board-task-heading"
        className="w-full max-w-md animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft"
        onSubmit={(event) => {
          event.preventDefault();
          if (create.isPending) return;
          if (!title.trim()) {
            setError("A task needs a name.");
            return;
          }
          if (categoryId === null) {
            setError("Choose a Board theme first.");
            return;
          }
          setError(null);
          create.mutate(
            {
              title: title.trim(),
              categoryId,
              deadline,
              pool,
              notes: notes.trim() || null,
            },
            {
              onSuccess: onClose,
              onError: () =>
                setError("Could not add the task. Please try again."),
            },
          );
        }}
      >
        <div className="mb-1 flex items-center gap-2">
          <Plus className="size-5 text-primary" />
          <h2
            id="create-board-task-heading"
            className="font-display text-xl font-extrabold"
          >
            Add Task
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
          Saved to your Board. Changes and completion stay in sync with Week.
        </p>
        <label
          htmlFor="new-board-title"
          className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase"
        >
          Task name
        </label>
        <input
          id="new-board-title"
          autoComplete="off"
          autoFocus
          maxLength={300}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What do you need to do?"
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
        />
        <label
          htmlFor="new-board-theme"
          className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase"
        >
          Board theme
        </label>
        <select
          id="new-board-theme"
          value={categoryId ?? ""}
          onChange={(e) =>
            setCategoryId(e.target.value ? Number(e.target.value) : null)
          }
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
        >
          {categories.length === 0 && (
            <option value="">Create a theme on Board first</option>
          )}
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <div className="mb-3 flex items-center gap-3">
          <span className="text-xs font-bold text-muted-foreground uppercase">
            Deadline
          </span>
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
            Without a deadline or Pool, this task stays on Board and appears in
            Week's No Deadline box, ready to drag into My Day.
          </p>
        )}
        <label
          htmlFor="new-board-notes"
          className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase"
        >
          Notes (optional)
        </label>
        <textarea
          id="new-board-notes"
          autoComplete="off"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="mb-3 w-full resize-y rounded-xl border border-border bg-white px-3 py-2 text-sm"
        />
        {error && (
          <p
            role="alert"
            className="mb-3 text-xs font-semibold text-destructive"
          >
            {error}
          </p>
        )}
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
            disabled={create.isPending || categories.length === 0}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {create.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}{" "}
            Add Task
          </button>
        </div>
      </form>
    </div>
  );
}
