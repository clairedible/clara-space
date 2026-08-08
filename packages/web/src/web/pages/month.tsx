import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { EventChip } from "../components/event-chip";
import { EventEditor, type EventDraft } from "../components/event-editor";
import { useCategories } from "../queries/categories";
import { useEvents, type EventRecord } from "../queries/events";
import { pastel } from "../lib/palette";
import { DAY_NAMES, monthGrid, monthLabel, toKey, todayKey } from "../lib/date";
import type { Category } from "../../api/database/schema";

/** Month grid that shows events only — tasks stay on the Board. */
function MonthPage() {
  const categoriesQuery = useCategories();
  const eventsQuery = useEvents();

  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [draft, setDraft] = useState<EventDraft | null>(null);

  const categories = categoriesQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const today = todayKey();

  const categoryById = useMemo(() => {
    const map = new Map<number, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const cells = useMemo(
    () => monthGrid(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );

  const byDate = useMemo(() => {
    const map = new Map<string, EventRecord[]>();
    for (const e of events) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
    }
    return map;
  }, [events]);

  const monthCount = useMemo(
    () =>
      events.filter((e) => {
        const [y, m] = e.date.split("-").map(Number);
        return y === cursor.getFullYear() && m - 1 === cursor.getMonth();
      }).length,
    [events, cursor],
  );

  const shift = (delta: number) =>
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));

  if (categoriesQuery.isLoading || eventsQuery.isLoading) {
    return (
      <div className="mt-6 flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Loading your month…
      </div>
    );
  }

  const isCurrentMonth =
    cursor.getFullYear() === new Date().getFullYear() &&
    cursor.getMonth() === new Date().getMonth();

  return (
    <div className="pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-bold tracking-[0.18em] text-primary uppercase">
            Monthly events
          </p>
          <h1 className="text-3xl leading-[1.05] font-extrabold sm:text-[2.4rem]">
            {monthLabel(cursor.getFullYear(), cursor.getMonth())}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {monthCount} event{monthCount === 1 ? "" : "s"} this month · events only, no
            tasks
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shift(-1)}
            className="grid size-9 place-items-center rounded-xl border border-border bg-white text-foreground/70 hover:border-primary/50"
            aria-label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
            disabled={isCurrentMonth}
            className="rounded-xl border border-border bg-white px-3.5 py-2 text-sm font-semibold text-foreground/80 hover:border-primary/50 disabled:opacity-45"
          >
            This month
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            className="grid size-9 place-items-center rounded-xl border border-border bg-white text-foreground/70 hover:border-primary/50"
            aria-label="Next month"
          >
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setDraft({ event: null, date: today })}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" /> Event
          </button>
        </div>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-2 scroll-thin sm:mx-0 sm:px-0">
        <div className="min-w-[58rem]">
          <div className="mb-1.5 grid grid-cols-7 gap-2">
            {DAY_NAMES.map((d) => (
              <div
                key={d}
                className="px-1 text-[0.65rem] font-bold tracking-widest text-muted-foreground uppercase"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {cells.map((day) => {
              const key = toKey(day);
              const list = byDate.get(key) ?? [];
              const outside = day.getMonth() !== cursor.getMonth();
              const isToday = key === today;
              return (
                <div
                  key={key}
                  className={cn(
                    "group/day flex min-h-[7.5rem] flex-col rounded-2xl border p-1.5",
                    isToday
                      ? "border-primary/45 bg-primary-soft/55"
                      : outside
                        ? "border-border/60 bg-white/35"
                        : "border-border bg-white/85",
                  )}
                >
                  <div className="mb-1 flex items-center justify-between px-0.5">
                    <span
                      className={cn(
                        "font-display text-sm font-extrabold",
                        isToday
                          ? "text-primary"
                          : outside
                            ? "text-muted-foreground/50"
                            : "text-foreground",
                      )}
                    >
                      {day.getDate()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraft({ event: null, date: key })}
                      title="Add an event on this day"
                      className="grid size-5 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover/day:opacity-100 hover:bg-primary-soft hover:text-accent-foreground focus:opacity-100"
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-1">
                    {list.map((event) => (
                      <EventChip
                        key={event.id}
                        event={event}
                        category={
                          event.categoryId ? categoryById.get(event.categoryId) : null
                        }
                        onClick={() => setDraft({ event })}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-white/70 px-3.5 py-2.5">
        <span className="text-xs font-bold text-muted-foreground uppercase">
          Themes
        </span>
        {categories.map((c) => {
          const tone = pastel(c.color);
          return (
            <span
              key={c.id}
              className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold"
              style={{
                backgroundColor: tone.bg,
                borderColor: tone.border,
                color: tone.ink,
              }}
            >
              {c.name}
            </span>
          );
        })}
      </div>

      <EventEditor
        draft={draft}
        categories={categories}
        onClose={() => setDraft(null)}
      />
    </div>
  );
}

export default MonthPage;
