import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  Pin,
  Plus,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TaskEditor } from "../components/task-editor";
import { EventChip } from "../components/event-chip";
import { EventEditor, type EventDraft } from "../components/event-editor";
import { useCategories } from "../queries/categories";
import { useEvents, type EventRecord } from "../queries/events";
import { MarkChip } from "../components/mark-chip";
import { MarkEditor, type MarkDraft } from "../components/mark-editor";
import { useMarks, type MarkRecord } from "../queries/marks";
import { useSubjects } from "../queries/subjects";
import { useCollegeMarks } from "../queries/schedule";
import {
  CollegeMarkEditor,
  MARK_KINDS,
  type CollegeMarkDraft,
  type MarkKind,
} from "../components/college-mark-editor";
import { useTasks, useUpdateTask, type TaskRecord } from "../queries/tasks";
import { pastel } from "../lib/palette";
import { DAY_NAMES, monthGrid, monthLabel, toKey, todayKey } from "../lib/date";
import type { Category, CollegeMark } from "../../api/database/schema";

const kindColor = (kind: string) =>
  MARK_KINDS.find((k) => k.value === kind)?.color ?? "#8B8B99";
const kindLabel = (kind: string) =>
  MARK_KINDS.find((k) => k.value === kind)?.label ?? kind;
/** Exams first, then quizzes — the dates that matter most sit on top. */
const KIND_RANK: Record<string, number> = {
  exam: 0,
  quiz: 1,
  assignment: 2,
  note: 3,
};

/**
 * Month grid: events, marks, and College assignment deadlines. Board tasks
 * stay on the Board — only college work needs the long-range view.
 */
function MonthPage() {
  const categoriesQuery = useCategories();
  const eventsQuery = useEvents();
  const marksQuery = useMarks();
  const collegeMarksQuery = useCollegeMarks();
  const subjectsQuery = useSubjects();
  const tasksQuery = useTasks();
  const updateTask = useUpdateTask();

  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [markDraft, setMarkDraft] = useState<MarkDraft | null>(null);
  const [collegeDraft, setCollegeDraft] = useState<CollegeMarkDraft | null>(
    null,
  );
  /** Which College mark kinds the grid draws — all of them to start with. */
  const [kinds, setKinds] = useState<Set<MarkKind>>(
    () => new Set(MARK_KINDS.map((k) => k.value)),
  );
  const [editTaskId, setEditTaskId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [themeFilter, setThemeFilter] = useState<number | "all">("all");

  const categories = categoriesQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const marks = marksQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const today = todayKey();

  /** College assignments with a deadline, keyed by day. */
  const collegeByDate = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    // A theme chip filter is about Board themes, so it hides college work.
    if (themeFilter !== "all") return map;
    const q = search.trim().toLowerCase();
    const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
    for (const task of tasksQuery.data ?? []) {
      if (task.subjectId === null || !task.deadline) continue;
      const label = subjectName.get(task.subjectId) ?? "College";
      if (
        q &&
        !`${task.title} ${task.notes ?? ""} ${label}`.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = map.get(task.deadline) ?? [];
      list.push(task);
      map.set(task.deadline, list);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          Number(a.done) - Number(b.done) || a.title.localeCompare(b.title),
      );
    }
    return map;
  }, [tasksQuery.data, subjects, search, themeFilter]);

  const subjectNameById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects],
  );

  /**
   * College marks — quizzes, exams, assignments, notes — from the Schedule
   * subtab, so exam dates are visible a month ahead. Like other College work,
   * a Board theme chip hides them; the kind chips narrow them down.
   */
  const collegeMarksByDate = useMemo(() => {
    const map = new Map<string, CollegeMark[]>();
    if (themeFilter !== "all") return map;
    const q = search.trim().toLowerCase();
    for (const m of collegeMarksQuery.data ?? []) {
      if (!kinds.has(m.kind as MarkKind)) continue;
      const subject = m.subjectId
        ? (subjectNameById.get(m.subjectId) ?? "")
        : "";
      if (
        q &&
        !`${m.label} ${subject} ${kindLabel(m.kind)} ${m.material ?? ""}`
          .toLowerCase()
          .includes(q)
      ) {
        continue;
      }
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          (KIND_RANK[a.kind] ?? 9) - (KIND_RANK[b.kind] ?? 9) ||
          a.label.localeCompare(b.label),
      );
    }
    return map;
  }, [collegeMarksQuery.data, kinds, search, themeFilter, subjectNameById]);

  /** Per-kind totals for the month on screen, for the chip counters. */
  const kindCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of collegeMarksQuery.data ?? []) {
      const [y, mo] = m.date.split("-").map(Number);
      if (y !== cursor.getFullYear() || mo - 1 !== cursor.getMonth()) continue;
      counts.set(m.kind, (counts.get(m.kind) ?? 0) + 1);
    }
    return counts;
  }, [collegeMarksQuery.data, cursor]);

  const toggleKind = (kind: MarkKind) =>
    setKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });

  const categoryById = useMemo(() => {
    const map = new Map<number, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const cells = useMemo(
    () => monthGrid(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );

  /** Search text + theme chip narrow down which events the grid draws. */
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (themeFilter !== "all" && e.categoryId !== themeFilter) return false;
      if (!q) return true;
      const hay =
        `${e.title} ${e.location ?? ""} ${e.notes ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [events, search, themeFilter]);

  /** Marks carry no theme, so a theme chip filter hides them entirely. */
  const visibleMarks = useMemo(() => {
    if (themeFilter !== "all") return [] as MarkRecord[];
    const q = search.trim().toLowerCase();
    if (!q) return marks;
    return marks.filter((m) => m.label.toLowerCase().includes(q));
  }, [marks, search, themeFilter]);

  const marksByDate = useMemo(() => {
    const map = new Map<string, MarkRecord[]>();
    for (const m of visibleMarks) {
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [visibleMarks]);

  const filtering = search.trim().length > 0 || themeFilter !== "all";

  const byDate = useMemo(() => {
    const map = new Map<string, EventRecord[]>();
    for (const e of visible) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
    }
    return map;
  }, [visible]);

  const monthCount = useMemo(
    () =>
      visible.filter((e) => {
        const [y, m] = e.date.split("-").map(Number);
        return y === cursor.getFullYear() && m - 1 === cursor.getMonth();
      }).length,
    [visible, cursor],
  );

  const markCount = useMemo(
    () =>
      visibleMarks.filter((m) => {
        const [y, mo] = m.date.split("-").map(Number);
        return y === cursor.getFullYear() && mo - 1 === cursor.getMonth();
      }).length,
    [visibleMarks, cursor],
  );

  const shift = (delta: number) =>
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));

  if (
    categoriesQuery.isLoading ||
    eventsQuery.isLoading ||
    marksQuery.isLoading
  ) {
    return (
      <div className="mt-6 flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Loading your
        month…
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
            {monthCount} event{monthCount === 1 ? "" : "s"} · {markCount} day
            mark
            {markCount === 1 ? "" : "s"} · {kindCounts.get("exam") ?? 0} exam
            {(kindCounts.get("exam") ?? 0) === 1 ? "" : "s"} ·{" "}
            {kindCounts.get("quiz") ?? 0} quiz
            {(kindCounts.get("quiz") ?? 0) === 1 ? "" : "zes"} this month
            {filtering ? " match your filters" : ""}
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
          <button
            type="button"
            onClick={() => setMarkDraft({ mark: null, date: today })}
            title="Mark something that happened on a day — no time, no duration"
            className="flex items-center gap-1.5 rounded-xl border border-foreground/25 border-dashed bg-white px-3.5 py-2 text-sm font-bold text-foreground/75 hover:border-foreground/50"
          >
            <Pin className="size-4" /> Mark
          </button>
          <button
            type="button"
            onClick={() => setCollegeDraft({ mark: null, date: today })}
            title="Add a quiz, exam, assignment or note for College"
            className="flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-sm font-bold text-foreground/75 hover:border-primary/50"
          >
            <GraduationCap className="size-4" /> Quiz / Exam
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-border bg-white px-3 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={search}
            placeholder="Search events, marks, exams, notes…"
            onChange={(e) => setSearch(e.target.value)}
            className="w-44 bg-transparent text-sm sm:w-64"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setThemeFilter("all")}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              themeFilter === "all"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-white text-muted-foreground hover:border-primary/40",
            )}
          >
            All themes
          </button>
          {categories.map((c) => {
            const tone = pastel(c.color);
            const active = themeFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setThemeFilter(active ? "all" : c.id)}
                className="rounded-full border px-3 py-1.5 text-xs font-bold transition-transform hover:scale-[1.04]"
                style={{
                  backgroundColor: active ? tone.solid : tone.bg,
                  borderColor: active ? tone.ink : tone.border,
                  color: tone.ink,
                }}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 flex items-center gap-1 text-[0.65rem] font-bold tracking-widest text-muted-foreground uppercase">
          <GraduationCap className="size-3.5" /> College marks
        </span>
        {MARK_KINDS.map((k) => {
          const on = kinds.has(k.value);
          const count = kindCounts.get(k.value) ?? 0;
          return (
            <button
              key={k.value}
              type="button"
              onClick={() => toggleKind(k.value)}
              aria-pressed={on}
              title={
                on
                  ? `Hide ${k.label.toLowerCase()} marks`
                  : `Show ${k.label.toLowerCase()} marks`
              }
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-opacity",
                on ? "bg-white" : "border-dashed bg-transparent opacity-50",
              )}
              style={{ borderColor: k.color, color: on ? k.color : undefined }}
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: k.color }}
              />
              {k.label}
              <span className="rounded-full bg-muted px-1.5 text-[0.6rem] text-muted-foreground">
                {count}
              </span>
            </button>
          );
        })}
        {themeFilter !== "all" && (
          <span className="text-[0.65rem] font-semibold text-muted-foreground">
            Hidden while a theme is picked
          </span>
        )}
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
                    <span className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setMarkDraft({ mark: null, date: key })}
                        title="Mark something on this day"
                        className="grid size-5 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover/day:opacity-100 hover:bg-muted hover:text-foreground focus:opacity-100"
                      >
                        <Pin className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraft({ event: null, date: key })}
                        title="Add an event on this day"
                        className="grid size-5 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover/day:opacity-100 hover:bg-primary-soft hover:text-accent-foreground focus:opacity-100"
                      >
                        <Plus className="size-3" />
                      </button>
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-1">
                    {(collegeMarksByDate.get(key) ?? []).map((mark) => {
                      const color = kindColor(mark.kind);
                      const subject = mark.subjectId
                        ? subjectNameById.get(mark.subjectId)
                        : null;
                      return (
                        <button
                          key={`cmark-${mark.id}`}
                          type="button"
                          onClick={() => setCollegeDraft({ mark })}
                          title={`${kindLabel(mark.kind)} · ${mark.label}${mark.material ? `\n\n${mark.material}` : ""}`}
                          className={cn(
                            "flex items-start gap-1 rounded-lg border px-1.5 py-1 text-left",
                            mark.kind === "exam" || mark.kind === "quiz"
                              ? "border-solid bg-white"
                              : "border-dashed bg-white/70",
                          )}
                          style={{ borderColor: color }}
                        >
                          <span
                            className="mt-1 size-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="min-w-0">
                            <span
                              className="block text-[0.52rem] font-extrabold tracking-wide uppercase"
                              style={{ color }}
                            >
                              {kindLabel(mark.kind)}
                            </span>
                            <span className="block text-[0.62rem] leading-snug font-semibold break-words">
                              {mark.label}
                            </span>
                            {subject && (
                              <span className="block truncate text-[0.55rem] font-bold text-muted-foreground">
                                {subject}
                              </span>
                            )}
                            {mark.material && (
                              <span className="mt-0.5 flex items-start gap-0.5 text-[0.55rem] leading-snug text-foreground/70">
                                <BookOpen className="mt-px size-2.5 shrink-0" />
                                <span className="line-clamp-3 whitespace-pre-line break-words">
                                  {mark.material}
                                </span>
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                    {list.map((event) => (
                      <EventChip
                        key={event.id}
                        event={event}
                        category={
                          event.categoryId
                            ? categoryById.get(event.categoryId)
                            : null
                        }
                        showNotes
                        onClick={() => setDraft({ event })}
                      />
                    ))}
                    {(collegeByDate.get(key) ?? []).map((task) => (
                      <div
                        key={`college-${task.id}`}
                        className="flex items-start gap-1 rounded-lg border border-border bg-muted/50 px-1.5 py-1 text-left"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateTask.mutate({ id: task.id, done: !task.done })
                          }
                          aria-label="Toggle done"
                          className={cn(
                            "mt-px grid size-3.5 shrink-0 place-items-center rounded-[0.25rem] border transition-colors",
                            task.done
                              ? "border-transparent bg-white text-foreground/70"
                              : "border-black/20 bg-white hover:bg-primary-soft",
                          )}
                        >
                          {task.done && <Check className="size-2 stroke-[3]" />}
                        </button>
                        <button type="button" onClick={() => setEditTaskId(task.id)} aria-label={`Edit task ${task.title}`} title="Edit this task" className="min-w-0 flex-1 text-left hover:underline">
                          <p
                            className={cn(
                              "text-[0.62rem] leading-snug font-semibold break-words",
                              task.done && "line-through opacity-60",
                            )}
                          >
                            {task.title}
                          </p>
                          {task.deadlineTime && (
                            <p className="text-[0.55rem] font-bold text-primary">
                              Due {task.deadlineTime}
                            </p>
                          )}
                          <p className="flex items-center gap-0.5 truncate text-[0.55rem] font-bold text-muted-foreground uppercase">
                            <GraduationCap className="size-2.5" />
                            {subjectNameById.get(task.subjectId ?? -1) ??
                              "College"}
                          </p>
                        </button>
                      </div>
                    ))}
                    {(marksByDate.get(key) ?? []).map((mark) => (
                      <MarkChip
                        key={`mark-${mark.id}`}
                        mark={mark}
                        onClick={() => setMarkDraft({ mark })}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <TaskEditor task={(tasksQuery.data ?? []).find((t) => t.id === editTaskId) ?? null} categories={categories} subjects={subjects} onClose={() => setEditTaskId(null)} onOpenTask={setEditTaskId} />

      <EventEditor
        draft={draft}
        categories={categories}
        onClose={() => setDraft(null)}
      />

      <MarkEditor draft={markDraft} onClose={() => setMarkDraft(null)} />

      <CollegeMarkEditor
        draft={collegeDraft}
        subjects={subjects}
        onClose={() => setCollegeDraft(null)}
      />
    </div>
  );
}

export default MonthPage;
