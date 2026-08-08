import { useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  Loader2,
  MapPin,
  Plus,
  Sun,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EventEditor, type EventDraft } from "../components/event-editor";
import { useCategories } from "../queries/categories";
import { useEvents, type EventRecord } from "../queries/events";
import { pastel } from "../lib/palette";
import {
  DAY_NAMES,
  formatLong,
  formatTimeRange,
  fromKey,
  relativeLabel,
  todayKey,
} from "../lib/date";
import type { Category } from "../../api/database/schema";

type Scope = "upcoming" | "past" | "all";

const SCOPES: { key: Scope; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "all", label: "All" },
];

function EventsPage() {
  const categoriesQuery = useCategories();
  const eventsQuery = useEvents();

  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [scope, setScope] = useState<Scope>("upcoming");
  const [themeFilter, setThemeFilter] = useState<number | "all">("all");
  const [search, setSearch] = useState("");

  const categories = categoriesQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const today = todayKey();

  const categoryById = useMemo(() => {
    const map = new Map<number, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter((e) => {
        if (scope === "upcoming" && e.date < today) return false;
        if (scope === "past" && e.date >= today) return false;
        if (themeFilter !== "all" && e.categoryId !== themeFilter) return false;
        if (q) {
          const hay = `${e.title} ${e.location ?? ""} ${e.notes ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = scope === "past" ? -1 : 1;
        if (a.date !== b.date) return a.date < b.date ? -dir : dir;
        return (a.startTime ?? "").localeCompare(b.startTime ?? "");
      });
  }, [events, scope, themeFilter, search, today]);

  const byDate = useMemo(() => {
    const map = new Map<string, EventRecord[]>();
    for (const e of visible) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return [...map.entries()];
  }, [visible]);

  const stats = useMemo(() => {
    const upcoming = events.filter((e) => e.date >= today);
    return {
      total: events.length,
      upcoming: upcoming.length,
      todayCount: events.filter((e) => e.date === today).length,
      timed: upcoming.filter((e) => e.startTime).length,
    };
  }, [events, today]);

  if (categoriesQuery.isLoading || eventsQuery.isLoading) {
    return (
      <div className="mt-6 flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Loading your
        schedule…
      </div>
    );
  }

  return (
    <div className="pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-bold tracking-[0.18em] text-primary uppercase">
            Schedule
          </p>
          <h1 className="text-3xl leading-[1.05] font-extrabold sm:text-[2.4rem]">
            Events
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Rapat, kelas, deadline lomba — anything with a date. Leave the time empty
            for a full-day event.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDraft({ event: null, date: today })}
          className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" /> New event
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Events" value={stats.total} />
        <Stat label="Upcoming" value={stats.upcoming} />
        <Stat label="Today" value={stats.todayCount} />
        <Stat label="With a time" value={stats.timed} />
      </div>

      <div className="mb-4 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            placeholder="Search events…"
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-0 flex-1 rounded-full border border-border bg-white px-4 py-2 text-sm focus:border-primary/60"
          />
          <div className="flex items-center gap-1 rounded-full border border-border bg-white p-1">
            {SCOPES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setScope(s.key)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                  scope === s.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <ThemeFilterChip
            label="All themes"
            colorKey={null}
            active={themeFilter === "all"}
            onClick={() => setThemeFilter("all")}
          />
          {categories.map((c) => (
            <ThemeFilterChip
              key={c.id}
              label={c.name}
              colorKey={c.color}
              active={themeFilter === c.id}
              onClick={() => setThemeFilter(c.id)}
            />
          ))}
        </div>
      </div>

      {byDate.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-white/65 px-5 py-12 text-center">
          <CalendarClock className="mx-auto mb-2 size-7 text-primary/70" />
          <p className="font-display text-lg font-extrabold">No events here yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add one and it shows up in the Week and Monthly views right away.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {byDate.map(([date, list]) => {
            const d = fromKey(date);
            const isToday = date === today;
            return (
              <section
                key={date}
                className={cn(
                  "rounded-3xl border p-4 card-soft",
                  isToday
                    ? "border-primary/45 bg-primary-soft/50"
                    : "border-border bg-white/85",
                )}
              >
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <span className="grid size-10 place-items-center rounded-2xl bg-white text-center">
                    <span className="font-display text-lg leading-none font-extrabold">
                      {d.getDate()}
                    </span>
                  </span>
                  <div>
                    <div className="text-sm font-extrabold">
                      {DAY_NAMES[(d.getDay() + 6) % 7]}, {formatLong(date)}
                    </div>
                    <div
                      className={cn(
                        "text-xs font-semibold",
                        isToday ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {relativeLabel(date)} · {list.length} event
                      {list.length === 1 ? "" : "s"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraft({ event: null, date })}
                    title="Add another event on this day"
                    className="ml-auto flex items-center gap-1 rounded-full border border-border bg-white px-2.5 py-1.5 text-xs font-bold text-foreground/75 hover:border-primary/50"
                  >
                    <Plus className="size-3.5" /> Add
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  {list.map((event) => (
                    <EventRow
                      key={event.id}
                      event={event}
                      category={
                        event.categoryId ? categoryById.get(event.categoryId) : null
                      }
                      onEdit={() => setDraft({ event })}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <EventEditor
        draft={draft}
        categories={categories}
        onClose={() => setDraft(null)}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-white/85 px-3.5 py-2.5">
      <div className="text-[0.65rem] font-bold tracking-widest text-muted-foreground uppercase">
        {label}
      </div>
      <div className="font-display text-xl font-extrabold">{value}</div>
    </div>
  );
}

function ThemeFilterChip({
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
        "rounded-full border px-3 py-1 text-xs font-bold",
        active && "ring-2 ring-foreground/25 ring-offset-1",
      )}
      style={{ backgroundColor: tone.bg, borderColor: tone.border, color: tone.ink }}
    >
      {label}
    </button>
  );
}

function EventRow({
  event,
  category,
  onEdit,
}: {
  event: EventRecord;
  category: Category | null | undefined;
  onEdit: () => void;
}) {
  const tone = pastel(category?.color ?? null);
  const allDay = !event.startTime;

  return (
    <button
      type="button"
      onClick={onEdit}
      className="flex w-full items-start gap-3 rounded-2xl border px-3 py-2.5 text-left transition-transform hover:scale-[1.005]"
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <span
        className="mt-0.5 flex w-24 shrink-0 items-center gap-1.5 text-xs font-extrabold"
        style={{ color: tone.ink }}
      >
        {allDay ? <Sun className="size-3.5" /> : <CalendarDays className="size-3.5" />}
        {allDay ? "All day" : formatTimeRange(event.startTime, event.endTime)}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className="block text-sm leading-snug font-bold break-words"
          style={{ color: tone.ink }}
        >
          {event.title}
        </span>
        {event.location && (
          <span
            className="flex items-center gap-1 text-xs font-medium opacity-80"
            style={{ color: tone.ink }}
          >
            <MapPin className="size-3 shrink-0" />
            {event.location}
          </span>
        )}
        {event.notes && (
          <span
            className="block text-xs leading-snug italic opacity-75"
            style={{ color: tone.ink }}
          >
            {event.notes}
          </span>
        )}
      </span>
      <span
        className="shrink-0 rounded-full bg-white/70 px-2 py-0.5 text-[0.6rem] font-extrabold uppercase"
        style={{ color: tone.ink }}
      >
        {category?.name ?? "No theme"}
      </span>
    </button>
  );
}

export default EventsPage;
