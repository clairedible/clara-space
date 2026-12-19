import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { Popover } from "./ui/popover";

/** Compact date-style chip with independent 24-hour and minute choices. */
export function DeadlineTime({ value, disabled, onSave }: {
  value: string | null;
  disabled: boolean;
  onSave: (value: string | null) => void;
}) {
  const [hour, setHour] = useState(value?.split(":")[0] ?? "");
  const [minute, setMinute] = useState(value?.split(":")[1] ?? "");
  useEffect(() => {
    setHour(value?.split(":")[0] ?? "");
    setMinute(value?.split(":")[1] ?? "");
  }, [value, disabled]);
  const pad = (n: number) => String(n).padStart(2, "0");
  const valid = (text: string, max: number) => /^\d{1,2}$/.test(text) && Number(text) <= max;
  const commit = (h: string, m: string) => {
    if (!h && !m) {
      if (value !== null) onSave(null);
      return;
    }
    if (!valid(h, 23) || !valid(m, 59)) return;
    const time = `${pad(Number(h))}:${pad(Number(m))}`;
    setHour(pad(Number(h)));
    setMinute(pad(Number(m)));
    if (time !== value) onSave(time);
  };
  const choose = (part: "hour" | "minute", next: string) => {
    if (!next) {
      setHour("");
      setMinute("");
      if (value !== null) onSave(null);
      return;
    }
    const h = part === "hour" ? next : hour;
    const m = part === "minute" ? next : minute;
    setHour(h);
    setMinute(m);
    // Never persist an incomplete hour/minute selection.
    commit(h, m);
  };
  return (
    <div
      className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors focus-within:border-primary/50 ${value ? "border-border bg-white text-foreground/80 hover:border-primary/40" : "border-dashed border-border/90 bg-transparent text-muted-foreground hover:border-primary/40"}`}
      title={disabled ? "Choose a deadline date first" : "Type or choose hours and minutes (24-hour)"}
    >
      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
      <div className="flex items-center gap-0 tabular-nums">
        <TimePart label="Deadline hour" max={23} value={hour} disabled={disabled} onType={setHour} onBlur={() => commit(hour, minute)} onChoose={(next) => choose("hour", next)} invalid={!!hour && !valid(hour, 23)} />
        <span aria-hidden="true">:</span>
        <TimePart label="Deadline minute" max={59} value={minute} disabled={disabled} onType={setMinute} onBlur={() => commit(hour, minute)} onChoose={(next) => choose("minute", next)} invalid={!!minute && !valid(minute, 59)} />
      </div>
    </div>
  );
}

function TimePart({ label, max, value, disabled, onType, onBlur, onChoose, invalid }: {
  label: string;
  max: number;
  value: string;
  disabled: boolean;
  onType: (value: string) => void;
  onBlur: () => void;
  onChoose: (value: string) => void;
  invalid: boolean;
}) {
  return <Popover className="!min-w-0 w-36" trigger={({ open, toggle }) => (
    <input aria-label={label} aria-invalid={invalid} aria-expanded={open} aria-haspopup="dialog" title={`Type or click to choose 00–${max}`} type="text" inputMode="numeric" autoComplete="off" maxLength={2} placeholder="--" disabled={disabled} value={value} onClick={() => { if (!open) toggle(); }} onChange={(event) => onType(event.target.value.replace(/\D/g, ""))} onBlur={onBlur} onKeyDown={(event) => {
      if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); if (open) toggle(); }
      if (event.key === "ArrowDown" && !open) { event.preventDefault(); toggle(); }
    }} className={`w-[2.2ch] min-w-0 rounded bg-transparent p-0 text-center text-xs font-semibold hover:bg-primary-soft focus:outline-none disabled:opacity-40 ${invalid ? "text-destructive" : ""}`} />
  )}>
      {({ close }) => <div className="max-h-48 overflow-y-auto" role="group" aria-label={`${label} choices`}>
        <button type="button" onClick={() => { onChoose(""); close(); }} className="mb-1 w-full rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted">Clear time</button>
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: max + 1 }, (_, n) => { const text = String(n).padStart(2, "0"); return <button key={n} type="button" aria-label={`${label} ${text}`} aria-pressed={text === value} onClick={() => { onChoose(text); close(); }} className={`rounded-lg py-1.5 text-xs tabular-nums ${text === value ? "bg-primary text-white" : "hover:bg-primary-soft"}`}>{text}</button>; })}
        </div>
      </div>}
  </Popover>;
}