import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CornerDownRight,
  DoorOpen,
  Loader2,
  Pin,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ClassEditor, type ClassDraft } from "../components/class-editor";
import {
  CollegeMarkEditor,
  MARK_KINDS,
  type CollegeMarkDraft,
} from "../components/college-mark-editor";
import { useSubjects } from "../queries/subjects";
import {
  useClassSlots,
  useCollegeMarks,
} from "../queries/schedule";
import { useTasks, useUpdateTask, type TaskRecord } from "../queries/tasks";
import { pastel } from "../lib/palette";
import {
  DAY_NAMES,
  addDays,
  startOfWeek,
  toKey,
  todayKey,
  weekDays,
  weekRangeLabel,
} from "../lib/date";

const kindColor = (kind: string) =>
  MARK_KINDS.find((k) => k.value === kind)?.color ?? "#8B8B99";

/**
 * The "Schedule" subtab: a weekly timetable of classes that repeats every
 * week, College-only day markers, and assignment deadlines from the Task subtab.
 */
export function CollegeSchedule() {
  const subjectsQuery = useSubjects();
  const slotsQuery = useClassSlots();
  const marksQuery = useCollegeMarks();
  const tasksQuery = useTasks();
  const updateTask = useUpdateTask();

  const [anchor, setAnchor] = useState(() => startOfWeek(new Date()));
  const [classDraft, setClassDraft] = useState<ClassDraft | null>(null);
  const [markDraft, setMarkDraft] = useState<CollegeMarkDraft | null>(null);

  const subjects = subjectsQuery.data ?? [];
  const slots = slotsQuery.data ?? [];
  const marks = marksQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];

  // Campus week is Monday–Friday only — the weekend is not shown.
  const days = useMemo(() => weekDays(anchor).slice(0, 5), [anchor]);
  const weekStart = toKey(days[0]);
  const today = todayKey();

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const slotsByDay = useMemo(() => {
    const map = new Map<number, typeof slots>();
    for (const slot of slots) {
      const list = map.get(slot.dayOfWeek) ?? [];
      list.push(slot);
      map.set(slot.dayOfWeek, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [slots]);

  const marksByDate = useMemo(() => {
    const map = new Map<string, typeof marks>();
    for (const mark of marks) {
      const list = map.get(mark.date) ?? [];
      list.push(mark);
      map.set(mark.date, list);
    }
    return map;
  }, [marks]);

  /** Every College assignment and sub-assignment deadline, keyed by day. */
  const deadlinesByDate = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const task of tasks) {
      if (task.subjectId === null || !task.deadline) continue;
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
  }, [tasks]);

  const classCount = slots.length;
  const weekMarks = days.reduce(
    (sum, d) => sum + (marksByDate.get(toKey(d))?.length ?? 0),
    0,
  );
  const weekDeadlines = days.reduce(
    (sum, d) => sum + (deadlinesByDate.get(toKey(d))?.length ?? 0),
    0,
  );

  const isThisWeek = weekStart === toKey(startOfWeek(new Date()));

  if (subjectsQuery.isLoading || slotsQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Loading your
        schedule…
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl leading-tight font-extrabold sm:text-[1.9rem]">
            {weekRangeLabel(days[0])}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {classCount} weekly class{classCount === 1 ? "" : "es"} ·{" "}
            {weekDeadlines} deadline{weekDeadlines === 1 ? "" : "s"} ·{" "}
            {weekMarks} marker
            {weekMarks === 1 ? "" : "s"} this week
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAnchor(addDays(anchor, -7))}
            className="grid size-9 place-items-center rounded-xl border border-border bg-white text-foreground/70 hover:border-primary/50"
            aria-label="Previous week"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchor(startOfWeek(new Date()))}
            disabled={isThisWeek}
            className="rounded-xl border border-border bg-white px-3.5 py-2 text-sm font-semibold text-foreground/80 hover:border-primary/50 disabled:opacity-45"
          >
            This week
          </button>
          <button
            type="button"
            onClick={() => setAnchor(addDays(anchor, 7))}
            className="grid size-9 place-items-center rounded-xl border border-border bg-white text-foreground/70 hover:border-primary/50"
            aria-label="Next week"
          >
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setClassDraft({ slot: null, dayOfWeek: 0 })}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" /> Class
          </button>
          <button
            type="button"
            onClick={() => setMarkDraft({ mark: null, date: today })}
            title="Mark something on a day — quiz, exam, reminder"
            className="flex items-center gap-1.5 rounded-xl border border-foreground/25 border-dashed bg-white px-3.5 py-2 text-sm font-bold text-foreground/75 hover:border-foreground/50"
          >
            <Pin className="size-4" /> Marker
          </button>
        </div>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-2 scroll-thin sm:mx-0 sm:px-0">
        <div className="grid min-w-[48rem] grid-cols-5 gap-2">
          {days.map((day, index) => {
            const key = toKey(day);
            const isToday = key === today;
            const daySlots = slotsByDay.get(index) ?? [];
            const dayMarks = marksByDate.get(key) ?? [];
            const dayDeadlines = deadlinesByDate.get(key) ?? [];
            return (
              <div
                key={key}
                className={cn(
                  "group/day flex min-h-[13rem] flex-col rounded-2xl border p-2",
                  isToday
                    ? "border-primary/45 bg-primary-soft/55"
                    : "border-border bg-white/85",
                )}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <div>
                    <p className="text-[0.62rem] font-bold tracking-widest text-muted-foreground uppercase">
                      {DAY_NAMES[index]}
                    </p>
                    <p
                      className={cn(
                        "font-display text-lg leading-none font-extrabold",
                        isToday ? "text-primary" : "text-foreground",
                      )}
                    >
                      {day.getDate()}
                    </p>
                  </div>
                  <span className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setMarkDraft({ mark: null, date: key })}
                      title="Add a marker on this day"
                      className="grid size-5 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover/day:opacity-100 hover:bg-muted hover:text-foreground focus:opacity-100"
                    >
                      <Pin className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setClassDraft({ slot: null, dayOfWeek: index })
                      }
                      title="Add a weekly class on this day"
                      className="grid size-5 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover/day:opacity-100 hover:bg-primary-soft hover:text-accent-foreground focus:opacity-100"
                    >
                      <Plus className="size-3" />
                    </button>
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-1">
                  {daySlots.map((slot) => {
                    const subject = subjectById.get(slot.subjectId);
                    const tone = pastel(subject?.color ?? null);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setClassDraft({ slot })}
                        className="rounded-xl border px-2 py-1.5 text-left transition-transform hover:scale-[1.02]"
                        style={{
                          backgroundColor: tone.bg,
                          borderColor: tone.border,
                          color: tone.ink,
                        }}
                      >
                        <p className="flex items-center gap-1 text-[0.62rem] font-bold">
                          <Clock className="size-2.5" />
                          {slot.startTime}
                          {slot.endTime ? `–${slot.endTime}` : ""}
                        </p>
                        <p className="text-[0.72rem] leading-snug font-extrabold break-words">
                          {subject?.name ?? "Subject deleted"}
                        </p>
                        {slot.room && (
                          <p className="flex items-center gap-1 text-[0.6rem] font-semibold opacity-80">
                            <DoorOpen className="size-2.5" />
                            {slot.room}
                          </p>
                        )}
                        {slot.notes && (
                          <p className="text-[0.58rem] leading-snug opacity-75">
                            {slot.notes}
                          </p>
                        )}
                      </button>
                    );
                  })}

                  {dayMarks.map((mark) => {
                    const subject = mark.subjectId
                      ? subjectById.get(mark.subjectId)
                      : null;
                    return (
                      <button
                        key={`mark-${mark.id}`}
                        type="button"
                        onClick={() => setMarkDraft({ mark })}
                        className="flex items-start gap-1 rounded-xl border border-dashed px-2 py-1 text-left"
                        style={{ borderColor: kindColor(mark.kind) }}
                      >
                        <span
                          className="mt-1 size-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: kindColor(mark.kind) }}
                        />
                        <span className="min-w-0">
                          <span
                            className="block text-[0.55rem] font-bold uppercase"
                            style={{ color: kindColor(mark.kind) }}
                          >
                            {mark.kind}
                          </span>
                          <span className="block text-[0.68rem] leading-snug font-semibold break-words">
                            {mark.label}
                          </span>
                          {subject && (
                            <span className="block text-[0.58rem] font-bold text-muted-foreground">
                              {subject.name}
                            </span>
                          )}
                          {mark.material && (
                            <span
                              className="mt-0.5 flex items-start gap-0.5 text-[0.58rem] leading-snug text-foreground/70"
                              title={mark.material}
                            >
                              <BookOpen className="mt-px size-2.5 shrink-0" />
                              <span className="line-clamp-4 whitespace-pre-line break-words">
                                {mark.material}
                              </span>
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}

                  {dayDeadlines.map((task) => {
                    const subject = task.subjectId
                      ? subjectById.get(task.subjectId)
                      : null;
                    const tone = pastel(subject?.color ?? null);
                    return (
                      <div
                        key={`deadline-${task.id}`}
                        className="flex items-start gap-1 rounded-xl border border-black/10 bg-white px-2 py-1"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateTask.mutate({ id: task.id, done: !task.done })
                          }
                          aria-label="Toggle done"
                          className={cn(
                            "mt-0.5 grid size-3.5 shrink-0 place-items-center rounded-[0.25rem] border transition-colors",
                            task.done
                              ? "border-transparent bg-muted text-foreground/70"
                              : "border-black/20 bg-white hover:bg-primary-soft",
                          )}
                        >
                          {task.done && <Check className="size-2 stroke-[3]" />}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={cn(
                              "flex items-start gap-0.5 text-[0.66rem] leading-snug font-semibold break-words",
                              task.done && "line-through opacity-60",
                            )}
                          >
                            {task.parentId && (
                              <CornerDownRight className="mt-px size-2.5 shrink-0 text-muted-foreground" />
                            )}
                            {task.title}
                          </p>
                          <p
                            className="text-[0.55rem] font-bold uppercase"
                            style={{ color: tone.ink }}
                          >
                            deadline
                            {task.deadlineTime && ` · ${task.deadlineTime}`} ·{" "}
                            {subject?.name ?? "College"}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {daySlots.length === 0 &&
                    dayMarks.length === 0 &&
                    dayDeadlines.length === 0 && (
                      <p className="px-0.5 py-1 text-[0.65rem] text-muted-foreground">
                        Free day
                      </p>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ClassEditor
        draft={classDraft}
        subjects={subjects}
        onClose={() => setClassDraft(null)}
      />
      <CollegeMarkEditor
        draft={markDraft}
        subjects={subjects}
        onClose={() => setMarkDraft(null)}
      />
    </div>
  );
}
