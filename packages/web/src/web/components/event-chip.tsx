import { Clock, MapPin, StickyNote, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { formatTimeRange } from "../lib/date";
import type { Category, Event } from "../../api/database/schema";

/** Compact event card used inside the week and month grids. */
export function EventChip({
  event,
  category,
  onClick,
  showDate,
  dateLabel,
  showNotes,
}: {
  event: Event;
  category: Category | null | undefined;
  onClick: () => void;
  showDate?: boolean;
  dateLabel?: string;
  /** Render the event's notes under the title (used on the Monthly grid). */
  showNotes?: boolean;
}) {
  const tone = pastel(category?.color ?? null);
  const allDay = !event.startTime;

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${event.title} — ${formatTimeRange(event.startTime, event.endTime)}`}
      className="w-full rounded-xl border px-2 py-1.5 text-left transition-transform hover:scale-[1.02]"
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <div className="flex items-center gap-1">
        {allDay ? (
          <Sun className="size-3 shrink-0" style={{ color: tone.ink }} />
        ) : (
          <Clock className="size-3 shrink-0" style={{ color: tone.ink }} />
        )}
        <span
          className="text-[0.62rem] font-extrabold tracking-wide uppercase"
          style={{ color: tone.ink }}
        >
          {allDay ? "All day" : formatTimeRange(event.startTime, event.endTime)}
        </span>
        {showDate && dateLabel && (
          <span
            className="ml-auto text-[0.6rem] font-bold opacity-70"
            style={{ color: tone.ink }}
          >
            {dateLabel}
          </span>
        )}
      </div>
      <p
        className={cn("text-xs leading-snug font-bold break-words")}
        style={{ color: tone.ink }}
      >
        {event.title}
      </p>
      {showNotes && event.notes && (
        <p
          className="mt-0.5 flex items-start gap-1 text-[0.6rem] leading-snug font-medium opacity-80"
          style={{ color: tone.ink }}
        >
          <StickyNote className="mt-[0.1rem] size-2.5 shrink-0" />
          <span className="whitespace-pre-line">{event.notes}</span>
        </p>
      )}
      {event.location && (
        <p
          className="flex items-center gap-1 text-[0.6rem] font-medium opacity-75"
          style={{ color: tone.ink }}
        >
          <MapPin className="size-2.5 shrink-0" />
          <span className="truncate">{event.location}</span>
        </p>
      )}
    </button>
  );
}
