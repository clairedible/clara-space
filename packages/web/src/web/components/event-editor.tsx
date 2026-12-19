import { useEffect, useState } from "react";
import { CalendarClock, Clock, Loader2, MapPin, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { formatLong, todayKey } from "../lib/date";
import { DatePicker } from "./date-picker";
import { useCreateEvent, useDeleteEvent, useUpdateEvent } from "../queries/events";
import type { Category, Event } from "../../api/database/schema";

export interface EventDraft {
  /** Existing event to edit, or null when creating a new one. */
  event: Event | null;
  /** Prefilled date for a new event. */
  date?: string;
}

interface EventEditorProps {
  draft: EventDraft | null;
  categories: Category[];
  onClose: () => void;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function EventEditor({ draft, categories, onClose }: EventEditorProps) {
  const create = useCreateEvent();
  const update = useUpdateEvent();
  const remove = useDeleteEvent();

  const event = draft?.event ?? null;

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayKey());
  const [allDay, setAllDay] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setError(null);
    setConfirmDelete(false);
    if (draft.event) {
      setTitle(draft.event.title);
      setDate(draft.event.date);
      setAllDay(!draft.event.startTime);
      setStart(draft.event.startTime ?? "");
      setEnd(draft.event.endTime ?? "");
      setCategoryId(draft.event.categoryId ?? null);
      setLocation(draft.event.location ?? "");
      setNotes(draft.event.notes ?? "");
    } else {
      setTitle("");
      setDate(draft.date ?? todayKey());
      setAllDay(false);
      setStart("");
      setEnd("");
      setCategoryId(null);
      setLocation("");
      setNotes("");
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
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Give the event a name first.");
      return;
    }
    let startTime: string | null = null;
    let endTime: string | null = null;
    if (!allDay && start.trim()) {
      if (!TIME_PATTERN.test(start)) {
        setError("Start time must look like 09:30 (24h).");
        return;
      }
      startTime = start;
      if (end.trim()) {
        if (!TIME_PATTERN.test(end)) {
          setError("End time must look like 11:00 (24h).");
          return;
        }
        if (end <= start) {
          setError("End time has to be after the start time.");
          return;
        }
        endTime = end;
      }
    }

    const payload = {
      title: cleanTitle,
      date,
      startTime,
      endTime,
      categoryId,
      location: location.trim() || null,
      notes: notes.trim() || null,
    };

    if (event) update.mutate({ id: event.id, ...payload }, { onSuccess: onClose });
    else create.mutate(payload, { onSuccess: onClose });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <div className="w-full max-w-lg animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft">
        <div className="mb-4 flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">
            {event ? "Edit event" : "New event"}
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
          Event name
        </label>
        <input
          value={title}
          autoFocus
          placeholder="e.g. Rapat BPH"
          onChange={(e) => setTitle(e.target.value)}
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

        <div className="mb-3 rounded-2xl border border-border bg-white/70 p-3">
          <div className="mb-2 flex items-center gap-2">
            <Clock className="size-4 text-primary" />
            <span className="text-xs font-bold text-muted-foreground uppercase">
              Time
            </span>
            <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
                className="size-3.5 accent-[var(--primary)]"
              />
              All-day event
            </label>
          </div>
          {allDay ? (
            <p className="text-xs text-muted-foreground">
              No time set — this shows up as a full-day event.
            </p>
          ) : (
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
              <span className="text-xs text-muted-foreground">
                Leave both empty to keep it timeless
              </span>
            </div>
          )}
        </div>

        <div className="mb-3">
          <span className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
            Theme
          </span>
          <div className="flex flex-wrap gap-1.5">
            <ThemeChip
              label="No theme"
              colorKey={null}
              active={categoryId === null}
              onClick={() => setCategoryId(null)}
            />
            {categories.map((c) => (
              <ThemeChip
                key={c.id}
                label={c.name}
                colorKey={c.color}
                active={categoryId === c.id}
                onClick={() => setCategoryId(c.id)}
              />
            ))}
          </div>
        </div>

        <div className="mb-3 flex items-center gap-2">
          <MapPin className="size-4 shrink-0 text-primary" />
          <input
            value={location}
            placeholder="Place (optional)"
            onChange={(e) => setLocation(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
          />
        </div>

        <textarea
          value={notes}
          rows={2}
          placeholder="Notes (optional)"
          onChange={(e) => setNotes(e.target.value)}
          className="mb-3 w-full resize-none rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
        />

        {error && (
          <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2">
          {event &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    remove.mutate({ id: event.id }, { onSuccess: onClose })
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
                title="Delete event"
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
            {event ? "Save changes" : "Add event"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ThemeChip({
  label,
  colorKey,
  active,
  onClick,
}: {
  label: string;
  colorKey: string | null;
  active: boolean;
  onClick: () => void;
}) {
  const tone = pastel(colorKey);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-bold transition-transform hover:scale-[1.03]",
        active && "ring-2 ring-foreground/30 ring-offset-1",
      )}
      style={{ backgroundColor: tone.bg, borderColor: tone.border, color: tone.ink }}
    >
      {label}
    </button>
  );
}
