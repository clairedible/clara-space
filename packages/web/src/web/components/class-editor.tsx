import { useEffect, useState } from "react";
import { CalendarClock, Clock, DoorOpen, Loader2, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { DAY_NAMES_LONG } from "../lib/date";
import {
  useCreateClassSlot,
  useDeleteClassSlot,
  useUpdateClassSlot,
} from "../queries/schedule";
import type { ClassSlot, Subject } from "../../api/database/schema";

export interface ClassDraft {
  /** Existing class to edit, or null when creating a new one. */
  slot: ClassSlot | null;
  /** Prefilled weekday (0 = Monday) for a new class. */
  dayOfWeek?: number;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Add or edit one weekly class meeting: subject, day, time, room. */
export function ClassEditor({
  draft,
  subjects,
  onClose,
}: {
  draft: ClassDraft | null;
  subjects: Subject[];
  onClose: () => void;
}) {
  const create = useCreateClassSlot();
  const update = useUpdateClassSlot();
  const remove = useDeleteClassSlot();

  const slot = draft?.slot ?? null;

  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [day, setDay] = useState(0);
  const [start, setStart] = useState("07:00");
  const [end, setEnd] = useState("");
  const [room, setRoom] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setError(null);
    setConfirmDelete(false);
    if (draft.slot) {
      setSubjectId(draft.slot.subjectId);
      setDay(draft.slot.dayOfWeek);
      setStart(draft.slot.startTime);
      setEnd(draft.slot.endTime ?? "");
      setRoom(draft.slot.room ?? "");
      setNotes(draft.slot.notes ?? "");
    } else {
      setSubjectId(subjects[0]?.id ?? null);
      setDay(draft.dayOfWeek ?? 0);
      setStart("07:00");
      setEnd("");
      setRoom("");
      setNotes("");
    }
  }, [draft, subjects]);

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
    if (!subjectId) {
      setError("Pick a subject first — add one on the Task subtab.");
      return;
    }
    if (!TIME_PATTERN.test(start)) {
      setError("Start time must look like 09:30 (24h).");
      return;
    }
    if (end && !TIME_PATTERN.test(end)) {
      setError("End time must look like 11:00 (24h).");
      return;
    }
    if (end && end <= start) {
      setError("End time has to be after the start time.");
      return;
    }

    const payload = {
      subjectId,
      dayOfWeek: day,
      startTime: start,
      endTime: end || null,
      room: room.trim() || null,
      notes: notes.trim() || null,
    };

    if (slot) update.mutate({ id: slot.id, ...payload }, { onSuccess: onClose });
    else create.mutate(payload, { onSuccess: onClose });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <div className="w-full max-w-lg animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft">
        <div className="mb-4 flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">
            {slot ? "Edit class" : "New class"}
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

        <span className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Subject
        </span>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {subjects.map((s) => {
            const tone = pastel(s.color);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubjectId(s.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-bold transition-transform hover:scale-[1.03]",
                  subjectId === s.id && "ring-2 ring-foreground/30 ring-offset-1",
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
          {subjects.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No subjects yet — add a mata kuliah on the Task subtab first.
            </p>
          )}
        </div>

        <span className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Day
        </span>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {DAY_NAMES_LONG.slice(0, 5).map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => setDay(index)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                day === index
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-white text-muted-foreground hover:border-primary/40",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mb-3 rounded-2xl border border-border bg-white/70 p-3">
          <div className="mb-2 flex items-center gap-2">
            <Clock className="size-4 text-primary" />
            <span className="text-xs font-bold text-muted-foreground uppercase">
              Time
            </span>
            <span className="ml-auto text-[0.7rem] text-muted-foreground">
              Repeats every week
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/60"
            />
            <span className="text-sm text-muted-foreground">to</span>
            <input
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/60"
            />
          </div>
        </div>

        <div className="mb-3 flex items-center gap-2">
          <DoorOpen className="size-4 shrink-0 text-primary" />
          <input
            value={room}
            placeholder="Room (e.g. GKB 3.05)"
            onChange={(e) => setRoom(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
          />
        </div>

        <textarea
          value={notes}
          rows={2}
          placeholder="Notes (optional) — lecturer, class code, …"
          onChange={(e) => setNotes(e.target.value)}
          className="mb-3 w-full resize-none rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
        />

        {error && (
          <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2">
          {slot &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => remove.mutate({ id: slot.id }, { onSuccess: onClose })}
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
                title="Delete class"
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
            {slot ? "Save changes" : "Add class"}
          </button>
        </div>
      </div>
    </div>
  );
}
