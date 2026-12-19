import { useState } from "react";
import {
  ChevronDown,
  ListChecks,
  Loader2,
  Repeat,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { formatShort, todayKey } from "../lib/date";
import { DatePicker } from "./date-picker";
import { RoutineStepEditor, useRoutineSteps } from "./routine-steps";
import {
  useCreateRoutine,
  useDeleteRoutine,
  useRoutines,
  useUpdateRoutine,
  type RoutineRecord,
  type RoutineUnit,
} from "../queries/routines";
import type { Category } from "../../api/database/schema";

const UNITS: { value: RoutineUnit; one: string; many: string }[] = [
  { value: "day", one: "day", many: "days" },
  { value: "week", one: "week", many: "weeks" },
  { value: "month", one: "month", many: "months" },
];

/** "Every 2 weeks" */
export function cadenceLabel(unit: string, interval: number) {
  const meta = UNITS.find((u) => u.value === unit) ?? UNITS[1];
  return interval === 1
    ? `Every ${meta.one}`
    : `Every ${interval} ${meta.many}`;
}

export function ManageRoutines({
  open,
  categories,
  onClose,
}: {
  open: boolean;
  categories: Category[];
  onClose: () => void;
}) {
  const routinesQuery = useRoutines();
  const create = useCreateRoutine();
  const update = useUpdateRoutine();
  const remove = useDeleteRoutine();

  const [title, setTitle] = useState("");
  const [unit, setUnit] = useState<RoutineUnit>("week");
  const [interval, setInterval] = useState(1);
  const [nextDue, setNextDue] = useState(todayKey());
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  if (!open) return null;

  const routines = routinesQuery.data ?? [];
  // Search the list you scroll, not the form on top: match the routine name,
  // its theme and its cadence ("every 2 weeks") so a setting can be found
  // however it is remembered.
  const query = search.trim().toLowerCase();
  const shown = !query
    ? routines
    : routines.filter((r) => {
        const theme =
          categories.find((c) => c.id === r.categoryId)?.name ?? "no theme";
        const haystack = `${r.title} ${theme} ${cadenceLabel(
          r.unit,
          r.interval,
        )} ${r.active ? "on" : "paused"}`;
        return haystack.toLowerCase().includes(query);
      });

  const submit = () => {
    const clean = title.trim();
    if (!clean) {
      setError("Give the routine a name first.");
      return;
    }
    setError(null);
    create.mutate(
      { title: clean, unit, interval, nextDue, categoryId },
      {
        onSuccess: () => {
          setTitle("");
          setNextDue(todayKey());
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-2 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="my-auto w-full max-w-2xl animate-pop-in rounded-3xl border border-border bg-card p-3.5 card-soft sm:p-5">
        <div className="mb-1 flex items-center gap-2">
          <Repeat className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">Routines</h2>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Repeating chores stay hidden until their due date, then show up in the
          week board as something to tick off.
        </p>

        <div className="mb-4 rounded-2xl border border-border bg-white/70 p-3">
          <input
            value={title}
            placeholder="Routine name"
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
            className="mb-2 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold focus:border-primary/60"
          />

          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground uppercase">
              Repeat every
            </span>
            <input
              type="number"
              min={1}
              max={365}
              value={interval}
              onChange={(e) =>
                setInterval(Math.max(1, Number(e.target.value) || 1))
              }
              className="w-16 rounded-xl border border-border bg-white px-2 py-1.5 text-sm"
            />
            <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-white p-1">
              {UNITS.map((u) => (
                <button
                  key={u.value}
                  type="button"
                  onClick={() => setUnit(u.value)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-bold transition-colors",
                    unit === u.value
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {interval === 1 ? u.one : u.many}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground uppercase">
              First due
            </span>
            <DatePicker
              value={nextDue}
              onChange={(v) => setNextDue(v ?? todayKey())}
            />
            <span className="text-xs text-muted-foreground">
              {formatShort(nextDue)}
            </span>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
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

          {error && (
            <p className="mb-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={submit}
            disabled={create.isPending}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {create.isPending && <Loader2 className="size-4 animate-spin" />}
            Add routine
          </button>
        </div>

        {routines.length > 0 && (
          <div className="mb-2 flex items-center gap-2 rounded-2xl border border-border bg-white px-3 py-2 focus-within:border-primary/60">
            <Search className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              value={search}
              placeholder="Search routines…"
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setSearch("");
                }
              }}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <span className="shrink-0 text-[0.7rem] font-bold text-muted-foreground">
              {query ? `${shown.length}/${routines.length}` : routines.length}
            </span>
            {query && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="grid gap-1.5">
          {routines.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
              No routines yet.
            </p>
          )}
          {routines.length > 0 && shown.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
              No routine matches &ldquo;{search.trim()}&rdquo;.
            </p>
          )}
          {shown.map((routine) => (
            <RoutineRow
              key={routine.id}
              routine={routine}
              categories={categories}
              onUpdate={(patch) => update.mutate({ id: routine.id, ...patch })}
              onDelete={() => remove.mutate({ id: routine.id })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** A focused editor for a routine opened directly from My Day. */
export function RoutineEditor({ routine, categories, onClose }: {
  routine: RoutineRecord;
  categories: Category[];
  onClose: () => void;
}) {
  const update = useUpdateRoutine();
  const remove = useDeleteRoutine();
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-foreground/25 p-3 backdrop-blur-[2px]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Edit routine" className="my-auto w-full max-w-2xl rounded-3xl border border-border bg-card p-5 card-soft" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <Repeat className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">Edit routine</h2>
          <button type="button" aria-label="Close routine editor" onClick={onClose} className="ml-auto grid size-8 place-items-center rounded-xl hover:bg-muted"><X className="size-4" /></button>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">Changes save directly to this routine.</p>
        <RoutineRow routine={routine} categories={categories} onUpdate={(patch) => update.mutate({ id: routine.id, ...patch })} onDelete={() => remove.mutate({ id: routine.id }, { onSuccess: onClose })} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          <ThemeChip label="No theme" colorKey={null} active={routine.categoryId === null} onClick={() => update.mutate({ id: routine.id, categoryId: null })} />
          {categories.map((category) => <ThemeChip key={category.id} label={category.name} colorKey={category.color} active={routine.categoryId === category.id} onClick={() => update.mutate({ id: routine.id, categoryId: category.id })} />)}
        </div>
        {update.isError && <p role="alert" className="mt-2 text-xs text-destructive">Could not save changes. Please try again.</p>}
      </div>
    </div>
  );
}

function RoutineRow({
  routine,
  categories,
  onUpdate,
  onDelete,
}: {
  routine: RoutineRecord;
  categories: Category[];
  onUpdate: (patch: {
    title?: string;
    unit?: RoutineUnit;
    interval?: number;
    nextDue?: string;
    active?: boolean;
    categoryId?: number | null;
  }) => void;
  onDelete: () => void;
}) {
  const category = categories.find((c) => c.id === routine.categoryId) ?? null;
  const tone = pastel(category?.color ?? "gray");
  const [title, setTitle] = useState(routine.title);
  const [interval, setInterval] = useState(String(routine.interval));
  const [confirm, setConfirm] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const steps = useRoutineSteps(routine.id);

  return (
    <div
      className="flex flex-col gap-1.5 rounded-2xl border px-3 py-2"
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        <input
          aria-label="Routine name"
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            const clean = title.trim();
            if (clean && clean !== routine.title) onUpdate({ title: clean });
            else setTitle(routine.title);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className={cn(
            "min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-sm font-bold hover:bg-white/70 focus:border-primary/40 focus:bg-white",
            !routine.active && "line-through opacity-60",
          )}
          style={{ color: tone.ink }}
        />

        <div className="flex flex-wrap items-center gap-1.5 sm:contents">
          <span
            className="flex items-center gap-1 rounded-full bg-white/75 px-2 py-0.5 text-[0.65rem] font-bold"
            style={{ color: tone.ink }}
            title="Change how often this routine repeats"
          >
            every
            <input
              type="number"
              min={1}
              max={365}
              value={interval}
              aria-label="Repeat interval"
              onChange={(e) => setInterval(e.target.value)}
              onBlur={() => {
                const n = Math.min(365, Math.max(1, Number(interval) || 0));
                if (!Number(interval)) {
                  setInterval(String(routine.interval));
                  return;
                }
                setInterval(String(n));
                if (n !== routine.interval) onUpdate({ interval: n });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              }}
              className="w-9 rounded-md border border-transparent bg-white/80 px-1 py-0.5 text-center text-[0.65rem] font-bold hover:border-border focus:border-primary/50 focus:bg-white"
              style={{ color: tone.ink }}
            />
            <select
              value={routine.unit}
              aria-label="Repeat unit"
              onChange={(e) =>
                onUpdate({ unit: e.target.value as RoutineUnit })
              }
              className="rounded-md border border-transparent bg-white/80 px-1 py-0.5 text-[0.65rem] font-bold hover:border-border focus:border-primary/50 focus:bg-white"
              style={{ color: tone.ink }}
            >
              {UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {routine.interval === 1 ? u.one : u.many}
                </option>
              ))}
            </select>
          </span>

          <span className="flex items-center gap-1 text-[0.7rem] font-semibold text-muted-foreground">
            next
            <DatePicker
              value={routine.nextDue}
              compact
              onChange={(v) => v && onUpdate({ nextDue: v })}
            />
          </span>

          <button
            type="button"
            onClick={() => onUpdate({ active: !routine.active })}
            className="rounded-lg bg-white/75 px-2 py-1 text-[0.65rem] font-bold hover:bg-white"
            style={{ color: tone.ink }}
          >
            {routine.active ? "Pause" : "Resume"}
          </button>

          {confirm ? (
            <span className="ml-auto flex items-center gap-1 sm:ml-0">
              <button
                type="button"
                onClick={onDelete}
                className="rounded-md bg-destructive px-1.5 py-0.5 text-[0.65rem] font-bold text-white"
              >
                Del
              </button>
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="rounded-md bg-white/80 px-1.5 py-0.5 text-[0.65rem] font-semibold"
                style={{ color: tone.ink }}
              >
                No
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirm(true)}
              title="Delete routine"
              aria-label="Delete routine"
              className="ml-auto grid size-7 place-items-center rounded-lg text-destructive/70 hover:bg-white/70 hover:text-destructive sm:ml-0"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setStepsOpen((v) => !v)}
        aria-expanded={stepsOpen}
        className="flex w-fit items-center gap-1 rounded-lg bg-white/70 px-2 py-0.5 text-[0.65rem] font-bold hover:bg-white"
        style={{ color: tone.ink }}
      >
        <ListChecks className="size-3" />
        {steps.length === 0
          ? "Add steps"
          : `Steps · ${steps.filter((s) => s.done).length}/${steps.length}`}
        <ChevronDown
          className={cn(
            "size-3 transition-transform",
            stepsOpen && "rotate-180",
          )}
        />
      </button>

      {stepsOpen && (
        <div className="rounded-xl border border-white/70 bg-white/70 p-2">
          <RoutineStepEditor
            routineId={routine.id}
            routineTitle={routine.title}
            compact
          />
        </div>
      )}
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
      style={{
        backgroundColor: tone.bg,
        borderColor: tone.border,
        color: tone.ink,
      }}
    >
      {label}
    </button>
  );
}
