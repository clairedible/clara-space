import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  CalendarPlus,
  ChevronRight,
  Loader2,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "../components/ui/popover";
import { EventChip } from "../components/event-chip";
import { EventEditor, type EventDraft } from "../components/event-editor";
import { useEvents, type EventRecord } from "../queries/events";
import { DatePicker } from "../components/date-picker";
import { STATUS_META } from "../components/status-pill";
import { useCategories } from "../queries/categories";
import {
  useCreateTask,
  useTasks,
  useUpdateTask,
  type TaskRecord,
  type TaskStatus,
} from "../queries/tasks";
import { pastel } from "../lib/palette";
import {
  DAY_NAMES,
  addDays,
  daysUntil,
  formatShort,
  startOfWeek,
  toKey,
  todayKey,
  weekDays,
  weekRangeLabel,
} from "../lib/date";
import type { Category } from "../../api/database/schema";

function WeekPage() {
  const categoriesQuery = useCategories();
  const tasksQuery = useTasks();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();

  const eventsQuery = useEvents();

  const [anchor, setAnchor] = useState(() => startOfWeek(new Date()));
  const [draft, setDraft] = useState<EventDraft | null>(null);

  const categories = categoriesQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const today = todayKey();
  const thisWeekStart = toKey(startOfWeek(new Date()));

  const categoryById = useMemo(() => {
    const map = new Map<number, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const parentTitleById = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of tasks) map.set(t.id, t.title);
    return map;
  }, [tasks]);

  const byDay = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const day of days) map.set(toKey(day), []);
    for (const task of tasks) {
      if (!task.deadline) continue;
      const list = map.get(task.deadline);
      if (list) list.push(task);
    }
    for (const list of map.values()) {
      list.sort((a, b) => Number(a.done) - Number(b.done) || a.title.localeCompare(b.title));
    }
    return map;
  }, [tasks, days]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, EventRecord[]>();
    for (const day of days) map.set(toKey(day), []);
    for (const event of events) {
      const list = map.get(event.date);
      if (list) list.push(event);
    }
    for (const list of map.values()) {
      // All-day events first, then by start time.
      list.sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
    }
    return map;
  }, [events, days]);

  const overdue = useMemo(
    () =>
      tasks
        .filter((t) => t.deadline && !t.done && daysUntil(t.deadline) < 0)
        .sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? "")),
    [tasks],
  );

  const noDeadline = useMemo(() => tasks.filter((t) => !t.deadline && !t.done), [tasks]);

  const weekCount = days.reduce(
    (sum, day) => sum + (byDay.get(toKey(day))?.length ?? 0),
    0,
  );

  const shiftWeek = (delta: number) => setAnchor((a) => addDays(a, delta * 7));

  const weekEventCount = days.reduce(
    (sum, day) => sum + (eventsByDay.get(toKey(day))?.length ?? 0),
    0,
  );

  if (categoriesQuery.isLoading || tasksQuery.isLoading || eventsQuery.isLoading) {
    return (
      <div className="mt-6 flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Loading your week…
      </div>
    );
  }

  return (
    <div className="pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-bold tracking-[0.18em] text-primary uppercase">
            Weekly calendar
          </p>
          <h1 className="text-3xl leading-[1.05] font-extrabold sm:text-[2.4rem]">
            {weekRangeLabel(anchor)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {weekCount} deadline{weekCount === 1 ? "" : "s"} · {weekEventCount} event
            {weekEventCount === 1 ? "" : "s"} this week
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftWeek(-1)}
            className="grid size-9 place-items-center rounded-xl border border-border bg-white text-foreground/70 hover:border-primary/50 hover:text-foreground"
            aria-label="Previous week"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchor(startOfWeek(new Date()))}
            disabled={toKey(anchor) === thisWeekStart}
            className="rounded-xl border border-border bg-white px-3.5 py-2 text-sm font-semibold text-foreground/80 hover:border-primary/50 disabled:opacity-45"
          >
            This week
          </button>
          <button
            type="button"
            onClick={() => shiftWeek(1)}
            className="grid size-9 place-items-center rounded-xl border border-border bg-white text-foreground/70 hover:border-primary/50 hover:text-foreground"
            aria-label="Next week"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {overdue.length > 0 && (
        <div className="mb-4 rounded-3xl border border-destructive/20 bg-destructive/8 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-destructive">
            <AlertTriangle className="size-4" /> Overdue ({overdue.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {overdue.map((task) => (
              <span
                key={task.id}
                className="flex items-center gap-1.5 rounded-full border border-destructive/25 bg-white px-2.5 py-1 text-xs font-semibold"
              >
                <button
                  type="button"
                  onClick={() => updateTask.mutate({ id: task.id, done: true })}
                  title="Mark as done"
                  className="group/od grid size-4 place-items-center rounded-[0.3rem] border border-destructive/40 hover:bg-destructive hover:text-white"
                >
                  <Check className="size-2.5 stroke-[3] text-transparent group-hover/od:text-white" />
                </button>
                {task.title}
                <span className="text-destructive">
                  {formatShort(task.deadline as string)}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="-mx-4 overflow-x-auto px-4 pb-2 scroll-thin sm:mx-0 sm:px-0">
        <div className="grid min-w-[62rem] grid-cols-7 gap-2.5">
          {days.map((day, index) => {
            const key = toKey(day);
            const list = byDay.get(key) ?? [];
            const dayEvents = eventsByDay.get(key) ?? [];
            const isToday = key === today;
            const isWeekend = index >= 5;
            return (
              <div
                key={key}
                className={cn(
                  "flex min-h-[19rem] flex-col rounded-3xl border card-soft",
                  isToday
                    ? "border-primary/45 bg-primary-soft/60"
                    : isWeekend
                      ? "border-border bg-white/55"
                      : "border-border bg-white/85",
                )}
              >
                <div className="flex items-center justify-between px-3 pt-3 pb-2">
                  <div>
                    <div
                      className={cn(
                        "text-[0.65rem] font-bold tracking-widest uppercase",
                        isToday ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {DAY_NAMES[index]}
                    </div>
                    <div className="font-display text-xl font-extrabold">
                      {day.getDate()}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setDraft({ event: null, date: key })}
                      title={`Add an event on ${formatShort(key)}`}
                      className="grid size-6 place-items-center rounded-lg text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground"
                    >
                      <CalendarPlus className="size-3.5" />
                    </button>
                    <AddOnDay
                      dayKey={key}
                      categories={categories}
                      onCreate={(title, categoryId) =>
                        createTask.mutate({ title, categoryId, deadline: key })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-1.5 px-2 pb-3">
                  {dayEvents.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <div className="px-1 text-[0.58rem] font-bold tracking-widest text-muted-foreground uppercase">
                        Events
                      </div>
                      {dayEvents.map((event) => (
                        <EventChip
                          key={event.id}
                          event={event}
                          category={
                            event.categoryId
                              ? categoryById.get(event.categoryId)
                              : null
                          }
                          onClick={() => setDraft({ event })}
                        />
                      ))}
                    </div>
                  )}
                  {dayEvents.length > 0 && list.length > 0 && (
                    <div className="px-1 pt-0.5 text-[0.58rem] font-bold tracking-widest text-muted-foreground uppercase">
                      Deadlines
                    </div>
                  )}
                  {list.length === 0 && dayEvents.length === 0 && (
                    <div className="px-1 text-xs text-muted-foreground/70">—</div>
                  )}
                  {list.map((task) => {
                    const tone = pastel(
                      task.categoryId ? categoryById.get(task.categoryId)?.color : null,
                    );
                    const meta = STATUS_META[task.status as TaskStatus];
                    return (
                      <div
                        key={task.id}
                        className="rounded-xl border px-2 py-1.5"
                        style={{ backgroundColor: tone.bg, borderColor: tone.border }}
                      >
                        <div className="flex items-start gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateTask.mutate({ id: task.id, done: !task.done })
                            }
                            aria-label="Toggle done"
                            className={cn(
                              "mt-px grid size-4 shrink-0 place-items-center rounded-[0.3rem] border transition-colors",
                              task.done
                                ? "border-transparent bg-white/90"
                                : "border-black/20 bg-white/60 hover:bg-white",
                            )}
                            style={task.done ? { color: tone.ink } : undefined}
                          >
                            {task.done && <Check className="size-2.5 stroke-[3]" />}
                          </button>
                          <div className="min-w-0">
                            <p
                              className={cn(
                                "text-xs leading-snug font-semibold break-words",
                                task.done && "line-through opacity-60",
                              )}
                              style={{ color: tone.ink }}
                            >
                              {task.title}
                            </p>
                            {task.parentId && (
                              <p className="truncate text-[0.6rem] font-medium opacity-65" style={{ color: tone.ink }}>
                                ↳ {parentTitleById.get(task.parentId) ?? "subtask"}
                              </p>
                            )}
                            <span
                              className="mt-0.5 inline-flex items-center gap-1 text-[0.6rem] font-bold uppercase"
                              style={{ color: tone.ink }}
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: meta.dot }}
                              />
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {noDeadline.length > 0 && (
        <section className="mt-5 rounded-3xl border border-dashed border-border bg-white/65 p-4">
          <h2 className="mb-2 text-sm font-bold text-foreground/80">
            No deadline yet ({noDeadline.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {noDeadline.map((task) => {
              const tone = pastel(
                task.categoryId ? categoryById.get(task.categoryId)?.color : null,
              );
              return (
                <div
                  key={task.id}
                  className="flex items-center gap-2 rounded-full border px-2.5 py-1"
                  style={{ backgroundColor: tone.bg, borderColor: tone.border }}
                >
                  <span className="text-xs font-semibold" style={{ color: tone.ink }}>
                    {task.title}
                  </span>
                  <DatePicker
                    value={null}
                    compact
                    onChange={(v) => updateTask.mutate({ id: task.id, deadline: v })}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <EventEditor
        draft={draft}
        categories={categories}
        onClose={() => setDraft(null)}
      />
    </div>
  );
}

function AddOnDay({
  dayKey,
  categories,
  onCreate,
}: {
  dayKey: string;
  categories: Category[];
  onCreate: (title: string, categoryId: number | null) => void;
}) {
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(
    categories[0]?.id ?? null,
  );

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          title={`Add a task due ${formatShort(dayKey)}`}
          className="grid size-6 place-items-center rounded-lg text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground"
        >
          <Plus className="size-3.5" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="w-56">
          <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
            Due {formatShort(dayKey)}
          </div>
          <input
            value={title}
            autoFocus
            placeholder="Task name…"
            onChange={(e) => setTitle(e.target.value)}
            className="mb-2 w-full rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/50"
          />
          <select
            value={categoryId ?? ""}
            onChange={(e) =>
              setCategoryId(e.target.value === "" ? null : Number(e.target.value))
            }
            className="mb-2 w-full rounded-xl border border-border bg-white px-2 py-1.5 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="">No theme</option>
          </select>
          <button
            type="button"
            onClick={() => {
              const clean = title.trim();
              if (!clean) return;
              onCreate(clean, categoryId);
              setTitle("");
              close();
            }}
            className="w-full rounded-xl bg-primary py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Add task
          </button>
        </div>
      )}
    </Popover>
  );
}

export default WeekPage;
