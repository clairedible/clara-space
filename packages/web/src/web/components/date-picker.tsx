import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "./ui/popover";
import {
  DAY_NAMES,
  MONTH_NAMES,
  formatShort,
  fromKey,
  monthGrid,
  relativeLabel,
  toKey,
  todayKey,
  daysUntil,
} from "../lib/date";

interface CalendarProps {
  value: string | null;
  onPick: (value: string | null) => void;
}

function Calendar({ value, onPick }: CalendarProps) {
  const initial = value ? fromKey(value) : new Date();
  const [cursor, setCursor] = useState(
    new Date(initial.getFullYear(), initial.getMonth(), 1),
  );
  const cells = monthGrid(cursor.getFullYear(), cursor.getMonth());
  const today = todayKey();

  const shift = (delta: number) =>
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));

  return (
    <div className="w-[17.5rem]">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-primary-soft hover:text-foreground"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="font-display text-sm font-bold">
          {MONTH_NAMES[cursor.getMonth()]} {cursor.getFullYear()}
        </div>
        <button
          type="button"
          onClick={() => shift(1)}
          className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-primary-soft hover:text-foreground"
          aria-label="Next month"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
        {DAY_NAMES.map((d) => (
          <div key={d} className="py-1">
            {d[0]}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((d) => {
          const key = toKey(d);
          const outside = d.getMonth() !== cursor.getMonth();
          const selected = key === value;
          const isToday = key === today;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              className={cn(
                "h-8 rounded-lg text-sm transition-colors",
                outside ? "text-muted-foreground/45" : "text-foreground",
                selected
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "hover:bg-primary-soft",
                !selected && isToday && "font-bold text-primary ring-1 ring-primary/40",
              )}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
        <button
          type="button"
          onClick={() => onPick(today)}
          className="rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft"
        >
          Today
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onPick(null)}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3" /> Clear
          </button>
        )}
      </div>
    </div>
  );
}

interface DatePickerProps {
  value: string | null;
  onChange: (value: string | null) => void;
  done?: boolean;
  compact?: boolean;
}

export function DatePicker({ value, onChange, done, compact }: DatePickerProps) {
  const overdue = !!value && !done && daysUntil(value) < 0;
  const soon = !!value && !done && daysUntil(value) >= 0 && daysUntil(value) <= 2;

  return (
    <Popover
      align="right"
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          title={value ? relativeLabel(value) : "Set deadline"}
          className={cn(
            "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors",
            value
              ? overdue
                ? "border-destructive/25 bg-destructive/10 text-destructive"
                : soon
                  ? "border-primary/25 bg-primary-soft text-accent-foreground"
                  : "border-border bg-white text-foreground/80 hover:border-primary/40"
              : "border-dashed border-border/90 bg-transparent text-muted-foreground hover:border-primary/40 hover:text-foreground",
            open && "border-primary/50",
          )}
        >
          <CalendarDays className="size-3.5 shrink-0" />
          {value ? (
            <span>{formatShort(value)}</span>
          ) : (
            <span className={compact ? "sr-only" : ""}>Deadline</span>
          )}
        </button>
      )}
    >
      {({ close }) => (
        <Calendar
          value={value}
          onPick={(v) => {
            onChange(v);
            close();
          }}
        />
      )}
    </Popover>
  );
}
