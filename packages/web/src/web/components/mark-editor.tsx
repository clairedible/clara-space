import { useEffect, useState } from "react";
import { Loader2, Pin, Trash2, X } from "lucide-react";
import { formatLong, todayKey } from "../lib/date";
import { DatePicker } from "./date-picker";
import { useCreateMark, useDeleteMark, useUpdateMark } from "../queries/marks";
import type { Mark } from "../../api/database/schema";

export interface MarkDraft {
  /** Existing mark to edit, or null when creating a new one. */
  mark: Mark | null;
  /** Prefilled date for a new mark. */
  date?: string;
}

interface MarkEditorProps {
  draft: MarkDraft | null;
  onClose: () => void;
}

export function MarkEditor({ draft, onClose }: MarkEditorProps) {
  const create = useCreateMark();
  const update = useUpdateMark();
  const remove = useDeleteMark();

  const mark = draft?.mark ?? null;

  const [label, setLabel] = useState("");
  const [date, setDate] = useState(todayKey());
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setError(null);
    setConfirmDelete(false);
    setLabel(draft.mark?.label ?? "");
    setDate(draft.mark?.date ?? draft.date ?? todayKey());
  }, [draft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (draft) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [draft, onClose]);

  if (!draft) return null;

  const saving = create.isPending || update.isPending;

  const submit = () => {
    const clean = label.trim();
    if (!clean) {
      setError("Write down what you want to mark first.");
      return;
    }
    if (mark) update.mutate({ id: mark.id, label: clean, date }, { onSuccess: onClose });
    else create.mutate({ label: clean, date }, { onSuccess: onClose });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <div className="w-full max-w-md animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft">
        <div className="mb-4 flex items-center gap-2">
          <Pin className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">
            {mark ? "Edit day mark" : "New day mark"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <label className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          What are you marking?
        </label>
        <input
          value={label}
          autoFocus
          placeholder="Something you did on this day"
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
        />

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground uppercase">Date</span>
          <DatePicker value={date} onChange={(v) => setDate(v ?? todayKey())} />
          <span className="text-xs text-muted-foreground">{formatLong(date)}</span>
        </div>

        <p className="mb-3 rounded-2xl border border-dashed border-border bg-white/60 px-3 py-2 text-xs text-muted-foreground">
          A day mark has no time and no duration — it just records that this
          happened on that date.
        </p>

        {error && (
          <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2">
          {mark &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => remove.mutate({ id: mark.id }, { onSuccess: onClose })}
                  className="rounded-xl bg-destructive px-3 py-2 text-sm font-bold text-white"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl px-2.5 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Delete day mark"
                className="grid size-9 place-items-center rounded-xl text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-4" />
              </button>
            ))}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            {mark ? "Save changes" : "Add mark"}
          </button>
        </div>
      </div>
    </div>
  );
}
