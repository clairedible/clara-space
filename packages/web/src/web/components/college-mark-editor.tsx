import { useEffect, useState } from "react";
import { BookOpen, Loader2, Pin, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { formatLong, todayKey } from "../lib/date";
import { DatePicker } from "./date-picker";
import {
  useCreateCollegeMark,
  useDeleteCollegeMark,
  useUpdateCollegeMark,
} from "../queries/schedule";
import type { CollegeMark, Subject } from "../../api/database/schema";

export interface CollegeMarkDraft {
  mark: CollegeMark | null;
  date?: string;
}

export const MARK_KINDS = [
  { value: "quiz", label: "Quiz", color: "#E9A93D" },
  { value: "exam", label: "Exam", color: "#E8779A" },
  { value: "assignment", label: "Assignment", color: "#7B8FE0" },
  { value: "note", label: "Note", color: "#8B8B99" },
] as const;

export type MarkKind = (typeof MARK_KINDS)[number]["value"];

/** A College-only day marker: "kuis ASD", "praktikum diganti", … */
export function CollegeMarkEditor({
  draft,
  subjects,
  onClose,
}: {
  draft: CollegeMarkDraft | null;
  subjects: Subject[];
  onClose: () => void;
}) {
  const create = useCreateCollegeMark();
  const update = useUpdateCollegeMark();
  const remove = useDeleteCollegeMark();

  const mark = draft?.mark ?? null;

  const [label, setLabel] = useState("");
  const [date, setDate] = useState(todayKey());
  const [kind, setKind] = useState<MarkKind>("quiz");
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [material, setMaterial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setError(null);
    setConfirmDelete(false);
    if (draft.mark) {
      setLabel(draft.mark.label);
      setDate(draft.mark.date);
      setKind(draft.mark.kind as MarkKind);
      setSubjectId(draft.mark.subjectId ?? null);
      setMaterial(draft.mark.material ?? "");
    } else {
      setLabel("");
      setDate(draft.date ?? todayKey());
      setKind("quiz");
      setSubjectId(null);
      setMaterial("");
    }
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
      setError("Write what happens on this day first.");
      return;
    }
    const payload = {
      label: clean,
      date,
      kind,
      subjectId,
      material: material.trim() || null,
    };
    if (mark)
      update.mutate({ id: mark.id, ...payload }, { onSuccess: onClose });
    else create.mutate(payload, { onSuccess: onClose });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <div className="w-full max-w-md animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft">
        <div className="mb-4 flex items-center gap-2">
          <Pin className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">
            {mark ? "Edit marker" : "New marker"}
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
          What happens
        </label>
        <input
          value={label}
          autoFocus
          placeholder="Event title"
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
        />

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground uppercase">
            Date
          </span>
          <DatePicker value={date} onChange={(v) => setDate(v ?? todayKey())} />
          <span className="text-xs text-muted-foreground">
            {formatLong(date)}
          </span>
        </div>

        <span className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Type
        </span>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {MARK_KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              onClick={() => setKind(k.value)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-bold transition-colors",
                kind === k.value
                  ? "border-transparent text-white"
                  : "border-border bg-white text-muted-foreground hover:border-primary/40",
              )}
              style={
                kind === k.value ? { backgroundColor: k.color } : undefined
              }
            >
              {k.label}
            </button>
          ))}
        </div>

        <span className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Subject (optional)
        </span>
        <div className="mb-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubjectId(null)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
              subjectId === null
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-white text-muted-foreground hover:border-primary/40",
            )}
          >
            None
          </button>
          {subjects.map((s) => {
            const tone = pastel(s.color);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubjectId(s.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-bold transition-transform hover:scale-[1.03]",
                  subjectId === s.id &&
                    "ring-2 ring-foreground/30 ring-offset-1",
                )}
                style={{
                  backgroundColor: tone.bg,
                  borderColor: tone.border,
                  color: tone.ink,
                }}
              >
                {s.name}
              </button>
            );
          })}
        </div>

        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase">
          <BookOpen className="size-3.5" /> Material
          <span className="font-semibold normal-case opacity-70">
            — what it covers
          </span>
        </label>
        <textarea
          value={material}
          rows={4}
          placeholder={
            kind === "note"
              ? "Key notes"
              : "Topics or chapters"
          }
          onChange={(e) => setMaterial(e.target.value)}
          className="mb-4 w-full resize-y rounded-xl border border-border bg-white px-3 py-2 text-sm leading-relaxed focus:border-primary/60"
        />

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
                  onClick={() =>
                    remove.mutate({ id: mark.id }, { onSuccess: onClose })
                  }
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
                title="Delete marker"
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
            {mark ? "Save changes" : "Add marker"}
          </button>
        </div>
      </div>
    </div>
  );
}
