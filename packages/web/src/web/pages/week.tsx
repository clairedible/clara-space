import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  CalendarPlus,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  Repeat,
  Sun,
  Tag as TagIcon,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "../components/ui/popover";
import { EventChip } from "../components/event-chip";
import { EventEditor, type EventDraft } from "../components/event-editor";
import { useEvents, type EventRecord } from "../queries/events";
import { DatePicker } from "../components/date-picker";
import { STATUS_META } from "../components/status-pill";
import { useCategories } from "../queries/categories";
import { useSubjects } from "../queries/subjects";
import {
  useCreateTask,
  useTasks,
  useUpdateTask,
  type TaskRecord,
  type TaskStatus,
} from "../queries/tasks";
import { StepContext, useStepView } from "../components/task-steps";
import { useAdvanceStep } from "../queries/steps";
import {
  useCompleteRoutine,
  useRoutines,
  useSkipRoutine,
  useUpdateRoutine,
  type RoutineRecord,
} from "../queries/routines";
import { ManageRoutines, RoutineEditor, cadenceLabel } from "../components/manage-routines";
import { TaskEditor } from "../components/task-editor";
import { PoolTree } from "../components/pool-tree";
import { TaskGroupBadge } from "../components/task-group-badge";
import { TaskLinkAction } from "../components/task-link-action";
import { poolMembers, poolForest } from "../lib/task-pool";
import { CreateBoardTask } from "../components/create-board-task";
import { CreateCollegeTask } from "../components/create-college-task";
import {
  RoutineStepEditor,
  useRoutineStepView,
} from "../components/routine-steps";
import { useUpdateRoutineStep } from "../queries/routine-steps";
import { useTags, type TagRecord } from "../queries/tags";
import { useTagOrder } from "../hooks/use-tag-order";
import { useClearStar, useDayStar, useSetStar } from "../queries/star";
import {
  DragGhost,
  DragGrip,
  FlowRow,
  FlowZone,
  StarZone,
  TagZone,
  useDayDrop,
  type DragItem,
} from "../components/day-drop";
import {
  useAddToFlow,
  useClearFlow,
  useFlow,
  useMoveFlowTaskToTag,
  useRemoveFromFlow,
  useReorderFlow,
  useRunFlow,
  useStopFlow,
} from "../queries/flow";
import { NewTagButton, TagSettings } from "../components/tag-settings";
import { pastel } from "../lib/palette";
import {
  DAY_NAMES,
  addDays,
  daysUntil,
  formatLong,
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
  const subjectsQuery = useSubjects();
  const tasksQuery = useTasks();
  const tagsQuery = useTags();
  const stepView = useStepView();
  const advanceStep = useAdvanceStep();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();

  const eventsQuery = useEvents();
  const routinesQuery = useRoutines();
  const completeRoutine = useCompleteRoutine();
  const skipRoutine = useSkipRoutine();
  const setStar = useSetStar();
  const addToFlow = useAddToFlow();
  const moveFlowTaskToTag = useMoveFlowTaskToTag();
  const updateRoutine = useUpdateRoutine();

  // One drag context for the whole tab: the zones (star slot, tag boxes) live
  // in My Day, but the cards that can be grabbed also include the overdue
  // chips above it, so the hook has to sit above both.
  const drop = useDayDrop((zone, item) => {
    if (zone === "star") {
      setStar.mutate({ kind: item.kind, refId: item.id });
      return;
    }
    if (zone === "flow") {
      // The Flow handle still reorders within Flow; don't queue it again.
      if (item.fromFlow) return;
      // Tasks and routines both queue up in Flow.
      addToFlow.mutate({ kind: item.kind, refId: item.id });
      return;
    }
    const tagId = Number(zone.replace("tag:", ""));
    if (!Number.isFinite(tagId)) return;
    if (item.kind === "task" && (item.fromFlow || queuedTaskIds.has(item.id) || (pageStar.data?.kind === "task" && pageStar.data.refId === item.id))) {
      moveFlowTaskToTag.mutate({ refId: item.id, tagId });
    } else if (item.kind === "task") updateTask.mutate({ id: item.id, tagId });
    else updateRoutine.mutate({ id: item.id, tagId });
  });
  const grab = (item: DragItem) => (event: React.PointerEvent) =>
    drop.start(item, event);

  const [anchor, setAnchor] = useState(() => startOfWeek(new Date()));
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [routinesOpen, setRoutinesOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createCollegeTaskOpen, setCreateCollegeTaskOpen] = useState(false);
  const [noDeadlineOpen, setNoDeadlineOpen] = useState(false);
  /** Task open in the editor. Kept as an id so it re-reads fresh data after edits. */
  const [editId, setEditId] = useState<number | null>(null);

  const categories = categoriesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];

  /** Subject name for College assignments, so they are recognisable here. */
  const subjectNameOf = (task: TaskRecord) =>
    task.subjectId === null
      ? null
      : (subjects.find((s) => s.id === task.subjectId)?.name ?? "College");

  /** A task with steps advances step by step instead of completing at once. */
  const tickTask = (task: TaskRecord) => {
    if (stepView(task).hasSteps && !task.done) {
      advanceStep.mutate({ taskId: task.id });
      return;
    }
    updateTask.mutate({ id: task.id, done: !task.done });
  };
  const events = eventsQuery.data ?? [];
  const routines = routinesQuery.data ?? [];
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

  /**
   * Tasks flagged "hide until D-day" stay off the Week tab while their deadline
   * is still ahead. They remain fully visible on the Board.
   */
  const weekTasks = useMemo(
    () =>
      tasks.filter(
        (t) => !(t.hideUntilDue && t.deadline && t.deadline > today),
      ),
    [tasks, today],
  );

  const hiddenThisWeek = useMemo(() => {
    const keys = new Set(days.map((d) => toKey(d)));
    return tasks.filter(
      (t) =>
        t.hideUntilDue &&
        t.deadline &&
        t.deadline > today &&
        keys.has(t.deadline),
    ).length;
  }, [tasks, days, today]);

  const byDay = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const day of days) map.set(toKey(day), []);
    for (const task of weekTasks) {
      if (!task.deadline) continue;
      const list = map.get(task.deadline);
      if (list) list.push(task);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          Number(a.done) - Number(b.done) || a.title.localeCompare(b.title),
      );
    }
    return map;
  }, [weekTasks, days]);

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

  /**
   * Routines only surface once their due date has arrived — never earlier.
   * `dueRoutines` is everything active and due today or in the past.
   */
  const dueRoutines = useMemo(
    () =>
      routines
        .filter((r) => r.active && r.nextDue <= today)
        .sort((a, b) => a.nextDue.localeCompare(b.nextDue)),
    [routines, today],
  );

  /** Due routines placed on their own due day, when that day is on screen. */
  const routinesByDay = useMemo(() => {
    const map = new Map<string, RoutineRecord[]>();
    for (const day of days) map.set(toKey(day), []);
    for (const routine of dueRoutines) {
      const list = map.get(routine.nextDue);
      if (list) list.push(routine);
    }
    return map;
  }, [dueRoutines, days]);

  const overdue = useMemo(
    () =>
      weekTasks
        .filter((t) => t.deadline && !t.done && daysUntil(t.deadline) < 0)
        .sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? "")),
    [weekTasks],
  );

  // An overdue task filed into My Day — a tag, Flow, the star, or Pool —
  // leaves this strip instead of showing twice. The header still counts it.
  const tagIds = useMemo(
    () => new Set((tagsQuery.data ?? []).map((t) => t.id)),
    [tagsQuery.data],
  );
  const pageStar = useDayStar();
  const pageFlow = useFlow();
  const queuedTaskIds = new Set(
    (pageFlow.data?.items ?? [])
      .filter((item) => item.kind === "task")
      .map((item) => item.refId),
  );
  const movedIn = (task: TaskRecord) =>
    (task.tagId !== null && tagIds.has(task.tagId)) ||
    queuedTaskIds.has(task.id) ||
    (pageStar.data?.kind === "task" && pageStar.data.refId === task.id);
  const poolTasks = useMemo(() => poolMembers(tasks), [tasks]);
  const poolIds = new Set(poolTasks.map((task) => task.id));
  const overdueMoved = overdue.filter((t) => movedIn(t) || poolIds.has(t.id)).length;
  const overdueLoose = overdue.filter((t) => !movedIn(t) && !poolIds.has(t.id));

  const noDeadline = useMemo(
    () => tasks.filter((t) => !t.deadline && !t.done),
    [tasks],
  );
  // Pool work is already in My Day too; only unfiled undated work waits here.
  const noDeadlineLoose = noDeadline.filter((t) => !movedIn(t) && !poolIds.has(t.id));
  const noDeadlineMoved = noDeadline.length - noDeadlineLoose.length;

  const weekCount = days.reduce(
    (sum, day) => sum + (byDay.get(toKey(day))?.length ?? 0),
    0,
  );

  const shiftWeek = (delta: number) => setAnchor((a) => addDays(a, delta * 7));

  // A pool task filed into a tag box (or parked on the star) is already on
  // today's board, so it drops out of the Pool list instead of showing twice.
  const poolMoved = poolTasks.filter(movedIn).length;
  const poolLoose = poolTasks.filter((t) => !movedIn(t));

  /** Everything due today — the source for the My Day panel. */
  const todayTasks = useMemo(
    () =>
      weekTasks
        .filter((t) => t.deadline === today)
        .sort(
          (a, b) =>
            Number(a.done) - Number(b.done) || a.title.localeCompare(b.title),
        ),
    [weekTasks, today],
  );

  const weekEventCount = days.reduce(
    (sum, day) => sum + (eventsByDay.get(toKey(day))?.length ?? 0),
    0,
  );

  if (
    categoriesQuery.isLoading ||
    tasksQuery.isLoading ||
    eventsQuery.isLoading ||
    routinesQuery.isLoading
  ) {
    return (
      <div className="mt-6 flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Loading your
        week…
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
            {weekCount} deadline{weekCount === 1 ? "" : "s"} · {weekEventCount}{" "}
            event
            {weekEventCount === 1 ? "" : "s"} this week · {dueRoutines.length}{" "}
            routine
            {dueRoutines.length === 1 ? "" : "s"} due
            {hiddenThisWeek > 0 && ` · ${hiddenThisWeek} hidden until D-day`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCreateTaskOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" /> Add Task
          </button>
          <button
            type="button"
            onClick={() => setCreateCollegeTaskOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary-soft px-3.5 py-2 text-sm font-bold text-foreground hover:border-primary/60"
          >
            <Plus className="size-4 text-primary" /> Add College Task
          </button>
          <button
            type="button"
            onClick={() => setRoutinesOpen(true)}
            className="mr-1 flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold text-foreground/80 hover:border-primary/50 hover:text-foreground"
          >
            <Repeat className="size-4 text-primary" /> Routines
          </button>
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

      <MyDay
        drop={drop}
        grab={grab}
        tasks={todayTasks}
        poolTasks={poolTasks}
        poolLoose={poolLoose}
        poolMoved={poolMoved}
        allTasks={tasks}
        tags={tagsQuery.data ?? []}
        routines={dueRoutines}
        allRoutines={routines}
        categoryById={categoryById}
        subjectNameOf={subjectNameOf}
        stepView={stepView}
        onTick={tickTask}
        onOpen={setEditId}
        onCompleteRoutine={(id) => completeRoutine.mutate({ id })}
        onSkipRoutine={(id) => skipRoutine.mutate({ id })}
      />

      <section className="mb-4 rounded-3xl border border-border bg-white/70 p-4">
        <button
          type="button"
          onClick={() => setNoDeadlineOpen((open) => !open)}
          aria-expanded={noDeadlineOpen}
          aria-controls="no-deadline-tasks"
          className="flex w-full flex-wrap items-center gap-2 text-left"
        >
          <Layers className="size-4 text-primary" />
          <span className="text-sm font-bold text-foreground/80">
            No Deadline ({noDeadlineLoose.length})
          </span>
          {noDeadlineMoved > 0 && (
            <span className="text-[0.7rem] font-semibold text-muted-foreground">
              · {noDeadlineMoved} already in My Day
            </span>
          )}
          <ChevronDown
            className={cn(
              "ml-auto size-4 text-muted-foreground transition-transform",
              !noDeadlineOpen && "-rotate-90",
            )}
          />
        </button>
        {noDeadlineOpen && (
          <div id="no-deadline-tasks" className="mt-2">
            <p className="mb-2 text-xs text-muted-foreground">
              Tasks without a due date — drag one into a tag, Flow, or the star
              in My Day.
            </p>
            {noDeadlineLoose.length === 0 ? (
              <p className="text-xs font-semibold text-muted-foreground">
                {noDeadline.length === 0
                  ? "No unfinished tasks without a deadline."
                  : "All of them are up in My Day already."}
              </p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {noDeadlineLoose.map((task) => (
                  <div
                    key={task.id}
                    className="min-w-0 rounded-2xl border border-border bg-white p-1.5"
                  >
                    <MyDayTask
                      task={task}
                      categoryById={categoryById}
                      subjectNameOf={subjectNameOf}
                      stepView={stepView}
                      onTick={tickTask}
                      onOpen={setEditId}
                      onGrab={grab({
                        kind: "task",
                        id: task.id,
                        label: task.title,
                      })}
                    />
                    <div className="mt-1 flex items-center justify-between px-1">
                      <span className="text-[0.6rem] font-bold text-muted-foreground uppercase">
                        No deadline
                      </span>
                      <DatePicker
                        value={null}
                        compact
                        onChange={(deadline) =>
                          updateTask.mutate({ id: task.id, deadline })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {overdueLoose.length > 0 && (
        <div className="mb-4 rounded-3xl border border-destructive/20 bg-destructive/8 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-destructive">
            <AlertTriangle className="size-4" /> Overdue ({overdueLoose.length})
            {overdueMoved > 0 && (
              <span className="text-[0.7rem] font-semibold text-destructive/70">
                · {overdueMoved} moved into My Day
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {overdueLoose.map((task) => (
              <span
                key={task.id}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 text-xs font-semibold transition-colors",
                  drop.drag?.item.kind === "task" &&
                    drop.drag.item.id === task.id
                    ? "border-destructive bg-destructive/10"
                    : "border-destructive/25",
                )}
              >
                <DragGrip
                  onPointerDown={grab({
                    kind: "task",
                    id: task.id,
                    label: task.title,
                  })}
                />
                <button
                  type="button"
                  onClick={() => tickTask(task)}
                  title="Mark as done"
                  className="group/od grid size-4 place-items-center rounded-[0.3rem] border border-destructive/40 hover:bg-destructive hover:text-white"
                >
                  <Check className="size-2.5 stroke-[3] text-transparent group-hover/od:text-white" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditId(task.id)}
                  title="Edit this task"
                  className="min-w-0 max-w-[14rem] text-left hover:underline"
                >
                  <StepContext label={stepView(task).context} className="truncate" />
                  <span className="block truncate">{stepView(task).label}</span>
                </button>
                <span className="text-destructive">
                  {formatShort(task.deadline as string)}
                </span>
                <TaskLinkAction task={task} />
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
                  {(routinesByDay.get(key) ?? []).length > 0 && (
                    <div className="flex flex-col gap-1">
                      <div className="px-1 text-[0.58rem] font-bold tracking-widest text-muted-foreground uppercase">
                        Routines
                      </div>
                      {(routinesByDay.get(key) ?? []).map((routine) => (
                        <RoutineChip
                          key={routine.id}
                          routine={routine}
                          category={
                            routine.categoryId
                              ? categoryById.get(routine.categoryId)
                              : null
                          }
                          onComplete={() =>
                            completeRoutine.mutate({ id: routine.id })
                          }
                          onSkip={() => skipRoutine.mutate({ id: routine.id })}
                        />
                      ))}
                    </div>
                  )}
                  {dayEvents.length > 0 && list.length > 0 && (
                    <div className="px-1 pt-0.5 text-[0.58rem] font-bold tracking-widest text-muted-foreground uppercase">
                      Deadlines
                    </div>
                  )}
                  {list.length === 0 &&
                    dayEvents.length === 0 &&
                    (routinesByDay.get(key) ?? []).length === 0 && (
                      <div className="px-1 text-xs text-muted-foreground/70">
                        —
                      </div>
                    )}
                  {list.map((task) => {
                    const tone = pastel(
                      task.categoryId
                        ? categoryById.get(task.categoryId)?.color
                        : null,
                    );
                    const meta = STATUS_META[task.status as TaskStatus];
                    return (
                      <div
                        key={task.id}
                        className="group/task rounded-xl border px-2 py-1.5"
                        style={{
                          backgroundColor: tone.bg,
                          borderColor: tone.border,
                        }}
                      >
                        <div className="flex items-start gap-1.5">
                          <button
                            type="button"
                            onClick={() => tickTask(task)}
                            aria-label="Toggle done"
                            className={cn(
                              "mt-px grid size-4 shrink-0 place-items-center rounded-[0.3rem] border transition-colors",
                              task.done
                                ? "border-transparent bg-white/90"
                                : "border-black/20 bg-white/60 hover:bg-white",
                            )}
                            style={task.done ? { color: tone.ink } : undefined}
                          >
                            {task.done && (
                              <Check className="size-2.5 stroke-[3]" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <StepContext label={stepView(task).context} />
                            <button
                              type="button"
                              onClick={() => setEditId(task.id)}
                              title="Edit this task"
                              className={cn(
                                "flex w-full items-start gap-1 text-left text-xs leading-snug font-semibold break-words hover:underline",
                                task.done && "line-through opacity-60",
                              )}
                              style={{ color: tone.ink }}
                            >
                              <span className="min-w-0">
                                {stepView(task).label}
                              </span>
                              <Pencil className="mt-px size-2.5 shrink-0 opacity-0 group-hover/task:opacity-70" />
                            </button>
                            {stepView(task).hasSteps && (
                              <p
                                className="text-[0.6rem] font-bold opacity-70"
                                style={{ color: tone.ink }}
                              >
                                step {stepView(task).index}/
                                {stepView(task).total}
                              </p>
                            )}
                            {subjectNameOf(task) && (
                              <p
                                className="truncate text-[0.6rem] font-bold opacity-75"
                                style={{ color: tone.ink }}
                              >
                                {subjectNameOf(task)}
                              </p>
                            )}
                            {task.parentId && (
                              <p
                                className="truncate text-[0.6rem] font-medium opacity-65"
                                style={{ color: tone.ink }}
                              >
                                ↳{" "}
                                {parentTitleById.get(task.parentId) ??
                                  "subtask"}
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
                          <TaskLinkAction task={task} />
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

      <EventEditor
        draft={draft}
        categories={categories}
        onClose={() => setDraft(null)}
      />

      <ManageRoutines
        open={routinesOpen}
        categories={categories}
        onClose={() => setRoutinesOpen(false)}
      />

      <TaskEditor
        task={tasks.find((t) => t.id === editId) ?? null}
        categories={categories}
        subjects={subjects}
        onClose={() => setEditId(null)}
        onOpenTask={setEditId}
      />
      {createTaskOpen && (
        <CreateBoardTask
          categories={categories}
          onClose={() => setCreateTaskOpen(false)}
        />
      )}
      {createCollegeTaskOpen && (
        <CreateCollegeTask
          subjects={subjects}
          onClose={() => setCreateCollegeTaskOpen(false)}
        />
      )}
    </div>
  );
}

/**
 * My Day — everything due today, right at the top of the Week tab.
 * The star slot holds the single most important thing; tag boxes hold as many
 * items as you drop into them. Anything sitting in a tag lives there instead of
 * in the plain list, until you drag it somewhere else or pull it out.
 */
function MyDay({
  drop,
  grab,
  tasks,
  poolTasks,
  poolLoose,
  poolMoved,
  allTasks,
  tags,
  routines,
  allRoutines,
  categoryById,
  subjectNameOf,
  stepView,
  onTick,
  onOpen,
  onCompleteRoutine,
  onSkipRoutine,
}: {
  /** Shared drag context — owned by the page so overdue chips can use it too. */
  drop: ReturnType<typeof useDayDrop>;
  grab: (item: DragItem) => (event: React.PointerEvent) => void;
  /** Tasks due today. */
  tasks: TaskRecord[];
  /** Open pool tasks — they belong to every day, deadline or not. */
  poolTasks: TaskRecord[];
  /** Pool tasks not already filed into a tag, Flow, or the star slot. */
  poolLoose: TaskRecord[];
  poolMoved: number;
  /** Every task, so tag boxes can also hold work that is not due today. */
  allTasks: TaskRecord[];
  tags: TagRecord[];
  /** Routines already due (today or earlier) — chores for today. */
  routines: RoutineRecord[];
  allRoutines: RoutineRecord[];
  categoryById: Map<number, Category>;
  subjectNameOf: (task: TaskRecord) => string | null;
  stepView: ReturnType<typeof useStepView>;
  onTick: (task: TaskRecord) => void;
  /** Opens the full task editor for this task. */
  onOpen: (id: number) => void;
  onCompleteRoutine: (id: number) => void;
  onSkipRoutine: (id: number) => void;
}) {
  const today = todayKey();
  const [editTag, setEditTag] = useState<number | null>(null);
  const tagOrder = useTagOrder(tags);
  const [editRoutine, setEditRoutine] = useState<number | null>(null);
  const [poolOpen, setPoolOpen] = useState(true);
  const [hideDone, setHideDone] = useState(
    () => localStorage.getItem("claras-space.my-day.hide-done") === "1",
  );
  useEffect(() => {
    localStorage.setItem("claras-space.my-day.hide-done", hideDone ? "1" : "0");
  }, [hideDone]);

  const starQuery = useDayStar();
  const clearStar = useClearStar();
  const flowQuery = useFlow();
  const removeFromFlow = useRemoveFromFlow();
  const reorderFlow = useReorderFlow();
  const runFlow = useRunFlow();
  const stopFlow = useStopFlow();
  const clearFlow = useClearFlow();
  const updateTask = useUpdateTask();
  const updateRoutine = useUpdateRoutine();
  const star = starQuery.data ?? null;

  const starredTask =
    star?.kind === "task"
      ? (allTasks.find((t) => t.id === star.refId) ?? null)
      : null;
  // The Flow queue, in order, matched up with the task or routine each entry
  // points at. A queued item lives in the Flow box instead of the plain list,
  // the same way a tagged one lives in its tag box.
  const flowItems = flowQuery.data?.items ?? [];
  const flowRunning = flowQuery.data?.running ?? false;
  type FlowEntry = (typeof flowItems)[number] &
    (
      | { task: TaskRecord; routine: null }
      | { task: null; routine: RoutineRecord }
    );
  const flowQueue: FlowEntry[] = [];
  for (const item of flowItems) {
    if (item.kind === "routine") {
      const routine = allRoutines.find((r) => r.id === item.refId && r.active);
      if (routine) flowQueue.push({ ...item, task: null, routine });
    } else {
      const task = allTasks.find((t) => t.id === item.refId && !t.done);
      if (task) flowQueue.push({ ...item, task, routine: null });
    }
  }
  const flowTaskIds = new Set(
    flowQueue.flatMap((e) => (e.task ? [e.task.id] : [])),
  );
  const flowRoutineIds = new Set(
    flowQueue.flatMap((e) => (e.routine ? [e.routine.id] : [])),
  );
  const flowIds = flowTaskIds;
  const flowHead = flowQueue[0] ?? null;

  // A starred routine only takes the slot on the day it is actually due —
  // unless a running Flow put it there, in which case it is "now", due or not.
  const starredRoutine =
    star?.kind === "routine"
      ? (allRoutines.find(
          (r) =>
            r.id === star.refId &&
            r.active &&
            (r.nextDue <= today ||
              (flowRunning && flowHead?.routine?.id === r.id)),
        ) ?? null)
      : null;

  /** Moves a queue item directly to the dropped position. */
  const moveFlow = (index: number, to: number) => {
    const ids = flowQueue.map((entry) => entry.id);
    if (to < 0 || to >= ids.length || to === index) return;
    const [id] = ids.splice(index, 1);
    ids.splice(to, 0, id!);
    reorderFlow.mutate({ ids });
  };

  const knownTagIds = new Set(tags.map((t) => t.id));
  const inTag = (id: number | null) => id !== null && knownTagIds.has(id);

  // Pool work joins today's work: same panel, no deadline needed.
  const dueIdSet = new Set(tasks.map((t) => t.id));
  const dayTasks = [...tasks, ...poolTasks.filter((t) => !dueIdSet.has(t.id))];
  const fromPool = poolTasks.filter((t) => !dueIdSet.has(t.id)).length;
  const todayIds = new Set(dayTasks.map((t) => t.id));

  // Tagged work lives in its box — including work that is not due today, so a
  // tag keeps its contents from one day to the next. Finished tasks leave the
  // box straight away: a tag box only holds what is still open.
  const taggedTasks = allTasks.filter(
    (t) =>
      inTag(t.tagId) &&
      t.id !== starredTask?.id &&
      !t.done &&
      !flowIds.has(t.id),
  );
  // Routines are the exception: they only show on their due day (and stay put
  // while late), even inside a tag box — so `routines`, not `allRoutines`.
  const dueIds = new Set(routines.map((r) => r.id));
  const taggedRoutines = allRoutines.filter(
    (r) =>
      inTag(r.tagId) &&
      r.id !== starredRoutine?.id &&
      dueIds.has(r.id) &&
      !flowRoutineIds.has(r.id),
  );

  // A task finished today drops out of its tag box into the plain list below,
  // struck through, so today's win is still visible before it fades tomorrow.
  const doneToday = (t: TaskRecord) =>
    t.doneAt ? toKey(new Date(t.doneAt)) === today : false;
  const finishedFromTags = allTasks.filter(
    (t) =>
      inTag(t.tagId) &&
      t.done &&
      t.id !== starredTask?.id &&
      !todayIds.has(t.id) &&
      doneToday(t),
  );

  // Unfiled Pool tasks already have their own box above Tags. Don't render
  // them a second time in the ordinary My Day task list (including D-day).
  const listedTasks = [
    ...dayTasks.filter(
      (t) =>
        t.id !== starredTask?.id &&
        !flowIds.has(t.id) &&
        (!poolTasks.some((poolTask) => poolTask.id === t.id) || t.done) &&
        (!inTag(t.tagId) || t.done),
    ),
    ...finishedFromTags,
  ];
  const doneCount = listedTasks.filter((task) => task.done).length;
  const visibleTasks = hideDone ? listedTasks.filter((task) => !task.done) : listedTasks;
  const listedRoutines = routines.filter(
    (r) =>
      r.id !== starredRoutine?.id &&
      !inTag(r.tagId) &&
      !flowRoutineIds.has(r.id),
  );

  const left = dayTasks.filter((t) => !t.done).length;

  return (
    <section className="mb-4 rounded-3xl border border-primary/30 bg-white/85 p-4 card-soft">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-2xl bg-primary-soft text-accent-foreground">
            <Sun className="size-4" />
          </span>
          <div>
            <h2 className="font-display text-lg leading-tight font-extrabold">
              My Day
            </h2>
            <p className="text-xs text-muted-foreground">{formatLong(today)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {doneCount > 0 && (
            <button
              type="button"
              onClick={() => setHideDone((value) => !value)}
              title={hideDone ? "Show completed tasks again" : "Hide completed tasks"}
              aria-label={hideDone ? `Show ${doneCount} hidden completed tasks` : `Hide ${doneCount} completed tasks`}
              aria-pressed={hideDone}
              data-my-day-hide-done
              className="flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[0.65rem] font-bold text-accent-foreground transition-colors hover:bg-primary-soft/70"
            >
              {hideDone ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
              {doneCount} {hideDone ? "hidden" : "unhidden"}
            </button>
          )}
        <span className="rounded-full border border-border bg-white px-3 py-1 text-xs font-bold text-muted-foreground">
          {left} to do · {tasks.length} today
          {fromPool > 0 && ` · ${fromPool} from pool`}
          {routines.length > 0 &&
            ` · ${routines.length} routine${routines.length === 1 ? "" : "s"}`}
        </span>
        </div>
      </div>

      <StarZone
        register={drop.register("star")}
        armed={drop.dragging}
        over={drop.drag?.over === "star"}
        filled={Boolean(starredTask || starredRoutine)}
        onClear={() => clearStar.mutate({})}
      >
        {starredTask && (
          <MyDayTask
            task={starredTask}
            categoryById={categoryById}
            subjectNameOf={subjectNameOf}
            stepView={stepView}
            onTick={onTick}
            onOpen={onOpen}
            onGrab={grab({ kind: "task", id: starredTask.id, label: stepView(starredTask).label, fromFlow: flowIds.has(starredTask.id) })}
            starred
          />
        )}
        {starredRoutine && (
          <RoutineChip
            routine={starredRoutine}
            category={
              starredRoutine.categoryId
                ? categoryById.get(starredRoutine.categoryId)
                : null
            }
            late={starredRoutine.nextDue < today}
            onComplete={() => onCompleteRoutine(starredRoutine.id)}
            onSkip={() => onSkipRoutine(starredRoutine.id)}
            onOpen={() => setEditRoutine(starredRoutine.id)}
            starred
          />
        )}
      </StarZone>
      <DragGhost drag={drop.drag} />

      <FlowZone
        register={drop.register("flow")}
        armed={drop.dragging}
        over={drop.drag?.over === "flow"}
        running={flowRunning}
        count={flowQueue.length}
        onRun={() => runFlow.mutate({})}
        onStop={() => stopFlow.mutate({})}
        onClear={() => clearFlow.mutate({})}
      >
        {flowQueue.map((entry, index) => {
          const task = entry.task;
          const routine = entry.routine;
          const view = task ? stepView(task) : null;
          const note = task
            ? <TaskGroupBadge task={task} />
            : routine
              ? cadenceLabel(routine.unit, routine.interval)
              : null;
          return (
            <FlowRow
              key={entry.id}
              position={index + 1}
              title={view?.label ?? routine?.title ?? ""}
              context={view?.context ? <StepContext label={view.context} /> : undefined}
              note={note}
              action={task ? <TaskLinkAction task={task} /> : undefined}
              routine={Boolean(routine)}
              current={
                flowRunning &&
                star?.kind === entry.kind &&
                star.refId === entry.refId
              }
              onMove={(to) => moveFlow(index, to)}
              onGrab={task && view ? grab({ kind: "task", id: task.id, label: view.label, fromFlow: true }) : undefined}
              onRemove={() =>
                removeFromFlow.mutate({
                  kind: entry.kind as "task" | "routine",
                  refId: entry.refId,
                })
              }
              onOpen={task ? () => onOpen(task.id) : routine ? () => setEditRoutine(routine.id) : undefined}
            />
          );
        })}
      </FlowZone>

      <section className="mb-3 rounded-2xl border border-accent/25 bg-primary-soft/25 p-3">
        <button
          type="button"
          onClick={() => setPoolOpen((open) => !open)}
          aria-expanded={poolOpen}
          aria-controls="my-day-pool"
          className="flex w-full flex-wrap items-center gap-2 text-left"
        >
          <Layers className="size-4 text-accent-foreground" />
          <span className="text-sm font-bold text-accent-foreground">
            Pool ({poolLoose.length})
          </span>
          {poolMoved > 0 && (
            <span className="text-[0.7rem] font-semibold text-accent-foreground/70">
              · {poolMoved} moved into My Day
            </span>
          )}
          <ChevronDown
            className={cn(
              "ml-auto size-4 text-muted-foreground transition-transform",
              !poolOpen && "-rotate-90",
            )}
          />
        </button>
        {poolOpen && (
          <div id="my-day-pool" className="mt-2">
            <p className="mb-2 text-xs text-muted-foreground">
              Related tasks stay together. Drag any task or subtask individually into Flow, a tag, or the star.
            </p>
            {poolTasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nothing in the pool yet — open any task, on College or Board, and
                tick <span className="font-semibold text-foreground">Pool</span> to
                put it here.
              </p>
            ) : poolLoose.length === 0 ? (
              <p className="text-xs font-semibold text-muted-foreground">
                All of them are up in My Day already.
              </p>
            ) : (
              <PoolTree
                roots={poolForest(allTasks, poolLoose)}
                draggedId={drop.drag?.item.kind === "task" ? drop.drag.item.id : null}
                grab={grab}
                onTick={onTick}
                onOpen={onOpen}
                stepView={stepView}
                contextOf={(task) => flowIds.has(task.id) ? "In Flow · parent context" : task.id === starredTask?.id ? "Starred · parent context" : inTag(task.tagId) ? "In a tag · parent context" : task.done ? "Completed parent" : "Parent task · context"}
              />
            )}
          </div>
        )}
      </section>

      <div className="mb-3">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="flex items-center gap-1 text-[0.6rem] font-bold tracking-widest text-muted-foreground uppercase">
            <TagIcon className="size-3" /> Tags
          </span>
          <NewTagButton />
        </div>

        {tags.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No tag boxes yet — make one and drag tasks or routines into it.
          </p>
        ) : (
          <div className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {tagOrder.sorted.map((tag) => {
              const boxRoutines = taggedRoutines.filter(
                (r) => r.tagId === tag.id,
              );
              const boxTasks = taggedTasks.filter((t) => t.tagId === tag.id);
              return (
                <TagZone
                  key={tag.id}
                  tag={tag}
                  register={drop.register(`tag:${tag.id}`)}
                  armed={drop.dragging}
                  over={drop.drag?.over === `tag:${tag.id}`}
                  count={boxTasks.length + boxRoutines.length}
                  nameEvents={tagOrder.nameEvents(tag.id, () => setEditTag(tag.id))}
                  canReorder={tags.length > 1}
                  reordering={tagOrder.drag?.id === tag.id}
                  reorderTarget={tagOrder.drag?.target === tag.id && tagOrder.drag.id !== tag.id}
                >
                  {boxRoutines.map((routine) => (
                    <RoutineChip
                      key={routine.id}
                      routine={routine}
                      category={
                        routine.categoryId
                          ? categoryById.get(routine.categoryId)
                          : null
                      }
                      late={routine.nextDue < today}
                      onComplete={() => onCompleteRoutine(routine.id)}
                      onSkip={() => onSkipRoutine(routine.id)}
                      onOpen={() => setEditRoutine(routine.id)}
                      onGrab={grab({
                        kind: "routine",
                        id: routine.id,
                        label: routine.title,
                      })}
                      onUntag={() =>
                        updateRoutine.mutate({ id: routine.id, tagId: null })
                      }
                    />
                  ))}
                  {boxTasks.map((task) => (
                    <MyDayTask
                      key={task.id}
                      task={task}
                      categoryById={categoryById}
                      subjectNameOf={subjectNameOf}
                      stepView={stepView}
                      onTick={onTick}
                      onOpen={onOpen}
                      onGrab={grab({
                        kind: "task",
                        id: task.id,
                        label: task.title,
                      })}
                      onUntag={() =>
                        updateTask.mutate({ id: task.id, tagId: null })
                      }
                    />
                  ))}
                </TagZone>
              );
            })}
          </div>
        )}
      </div>

      {visibleTasks.length === 0 && listedRoutines.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {hideDone && doneCount > 0
            ? "Completed tasks are hidden. Click the eye above to show them again."
            : "Nothing else due today. Enjoy it — or pull something forward from the week below."}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {listedRoutines.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-1 text-[0.6rem] font-bold tracking-widest text-muted-foreground uppercase">
                <Repeat className="size-3" /> Routines
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {listedRoutines.map((routine) => (
                  <RoutineChip
                    key={routine.id}
                    routine={routine}
                    category={
                      routine.categoryId
                        ? categoryById.get(routine.categoryId)
                        : null
                    }
                    late={routine.nextDue < today}
                    onComplete={() => onCompleteRoutine(routine.id)}
                    onSkip={() => onSkipRoutine(routine.id)}
                    onOpen={() => setEditRoutine(routine.id)}
                    onGrab={grab({
                      kind: "routine",
                      id: routine.id,
                      label: routine.title,
                    })}
                  />
                ))}
              </div>
            </div>
          )}
          {visibleTasks.length > 0 && (
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleTasks.map((task) => (
                <MyDayTask
                  key={task.id}
                  task={task}
                  categoryById={categoryById}
                  subjectNameOf={subjectNameOf}
                  stepView={stepView}
                  onTick={onTick}
                  onOpen={onOpen}
                  onGrab={grab({
                    kind: "task",
                    id: task.id,
                    label: task.title,
                  })}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <TagSettings
        key={editTag}
        tag={tags.find((t) => t.id === editTag) ?? null}
        onClose={() => setEditTag(null)}
      />
      {allRoutines.filter((routine) => routine.id === editRoutine).map((routine) => (
        <RoutineEditor key={routine.id} routine={routine} categories={[...categoryById.values()]} onClose={() => setEditRoutine(null)} />
      ))}
    </section>
  );
}

/** One task line inside My Day, tinted by its theme colour. */
function MyDayTask({
  task,
  categoryById,
  subjectNameOf,
  stepView,
  onTick,
  onOpen,
  onGrab,
  onUntag,
  starred = false,
}: {
  task: TaskRecord;
  categoryById: Map<number, Category>;
  subjectNameOf: (task: TaskRecord) => string | null;
  stepView: ReturnType<typeof useStepView>;
  onTick: (task: TaskRecord) => void;
  onOpen: (id: number) => void;
  /** Present only inside My Day — grabs the card to drop it on a zone. */
  onGrab?: (event: React.PointerEvent) => void;
  /** Present only inside a tag box — takes the task back out of the tag. */
  onUntag?: () => void;
  starred?: boolean;
}) {
  const tone = pastel(
    task.categoryId ? categoryById.get(task.categoryId)?.color : null,
  );
  const meta = STATUS_META[task.status as TaskStatus];
  const view = stepView(task);
  const subject = subjectNameOf(task);
  // Late work keeps its flag wherever it ends up — a tag box, the star slot or
  // the plain list — so filing an overdue task away never hides that it is late.
  const overdue = Boolean(
    task.deadline && !task.done && daysUntil(task.deadline) < 0,
  );

  return (
    <div
      className={cn(
        "group/task flex items-start gap-2 rounded-2xl border px-2.5 py-2",
        starred && "border-amber-300",
        overdue && "border-destructive/45",
      )}
      style={{
        backgroundColor: tone.bg,
        borderColor: overdue ? undefined : tone.border,
      }}
    >
      {onGrab && (
        <span className="mt-px">
          <DragGrip onPointerDown={onGrab} tint={tone.ink} />
        </span>
      )}
      <button
        type="button"
        onClick={() => onTick(task)}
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
      <div className="min-w-0 flex-1">
        <StepContext label={view.context} />
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          title="Edit this task"
          className={cn(
            "flex w-full items-start gap-1 text-left text-xs leading-snug font-semibold break-words hover:underline",
            task.done && "line-through opacity-60",
          )}
          style={{ color: tone.ink }}
        >
          <span className="min-w-0">{view.label}</span>
          <Pencil className="mt-px size-2.5 shrink-0 opacity-0 group-hover/task:opacity-70" />
        </button>
        <span
          className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.6rem] font-bold uppercase"
          style={{ color: tone.ink }}
        >
          <span className="inline-flex items-center gap-1">
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: meta.dot }}
            />
            {meta.label}
          </span>
          {overdue && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-destructive/15 px-1.5 py-px text-destructive">
              <AlertTriangle className="size-2.5" />
              overdue · {formatShort(task.deadline as string)}
            </span>
          )}
          {task.pool && (
            <span
              title="Pool — chip away at it any day"
              className="inline-flex items-center gap-0.5 rounded-full bg-white/70 px-1.5 py-px"
            >
              <Layers className="size-2.5" />
              pool
            </span>
          )}
          {view.hasSteps && (
            <span>
              step {view.index}/{view.total}
            </span>
          )}
          {subject && <TaskGroupBadge task={task} />}
        </span>
      </div>
      <TaskLinkAction task={task} />
      {onUntag && (
        <button
          type="button"
          onClick={onUntag}
          title="Take this out of the tag"
          aria-label="Remove from tag"
          className="ml-auto grid size-5 shrink-0 place-items-center rounded-md opacity-50 hover:bg-white/70 hover:opacity-100"
          style={{ color: tone.ink }}
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  );
}

function RoutineChip({
  routine,
  category,
  late = false,
  onComplete,
  onSkip,
  onOpen,
  onGrab,
  onUntag,
  starred = false,
}: {
  routine: RoutineRecord;
  category?: Category | null;
  late?: boolean;
  onComplete: () => void;
  onSkip: () => void;
  onOpen?: () => void;
  /** Present only inside My Day — grabs the chip to drop it on a zone. */
  onGrab?: (event: React.PointerEvent) => void;
  /** Present only inside a tag box — takes the routine back out of the tag. */
  onUntag?: () => void;
  starred?: boolean;
}) {
  const tone = pastel(category?.color ?? null);
  const routineStepView = useRoutineStepView();
  const updateRoutineStep = useUpdateRoutineStep();
  const view = routineStepView(routine);

  /**
   * With steps, one tick finishes one step; only the last step completes the
   * routine and schedules the next occurrence (which unticks every step).
   */
  const tick = () => {
    if (view.hasSteps && !view.isLast && view.currentId !== null) {
      updateRoutineStep.mutate({ id: view.currentId, done: true });
      return;
    }
    onComplete();
  };

  return (
    <div
      className={cn(
        "flex items-start gap-1.5 rounded-xl border px-2 py-1.5",
        late && "shadow-sm",
        starred && "border-amber-300",
      )}
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      {onGrab && (
        <span className="mt-px">
          <DragGrip onPointerDown={onGrab} tint={tone.ink} />
        </span>
      )}
      <button
        type="button"
        onClick={tick}
        title={
          view.hasSteps && !view.isLast
            ? "Tick this step — the next one becomes current"
            : "Done for now — schedules the next one"
        }
        aria-label="Complete routine"
        className="group/rt mt-px grid size-4 shrink-0 place-items-center rounded-full border border-black/25 bg-white/70 hover:bg-white"
        style={{ color: tone.ink }}
      >
        <Check className="size-2.5 stroke-[3] text-transparent group-hover/rt:text-current" />
      </button>
      <div className="min-w-0">
        <button
          type="button"
          onClick={onOpen}
          disabled={!onOpen}
          aria-label={onOpen ? `Edit routine: ${routine.title}` : undefined}
          className="text-left text-xs leading-snug font-semibold break-words enabled:hover:underline disabled:cursor-default"
          style={{ color: tone.ink }}
        >
          {view.label}
        </button>
        <span
          className="inline-flex flex-wrap items-center gap-x-1 text-[0.6rem] font-bold uppercase opacity-75"
          style={{ color: tone.ink }}
        >
          <Repeat className="size-2.5" />
          {cadenceLabel(routine.unit, routine.interval)}
          {view.hasSteps && ` · step ${view.index}/${view.total}`}
          {late && ` · due ${formatShort(routine.nextDue)}`}
        </span>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        <Popover
          align="right"
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              title="Steps of this routine"
              aria-label="Routine steps"
              className="grid size-5 place-items-center rounded-md opacity-60 hover:bg-white/70 hover:opacity-100"
              style={{ color: tone.ink }}
            >
              <ListChecks className="size-3" />
            </button>
          )}
        >
          {() => (
            <RoutineStepEditor
              routineId={routine.id}
              routineTitle={routine.title}
            />
          )}
        </Popover>
        <button
          type="button"
          onClick={onSkip}
          title="Skip this one"
          className="shrink-0 rounded-md px-1 text-[0.6rem] font-bold opacity-60 hover:bg-white/70 hover:opacity-100"
          style={{ color: tone.ink }}
        >
          Skip
        </button>
        {onUntag && (
          <button
            type="button"
            onClick={onUntag}
            title="Take this out of the tag"
            aria-label="Remove from tag"
            className="grid size-5 shrink-0 place-items-center rounded-md opacity-50 hover:bg-white/70 hover:opacity-100"
            style={{ color: tone.ink }}
          >
            <X className="size-3" />
          </button>
        )}
      </div>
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
            autoComplete="off"
            autoFocus
            placeholder="Task name…"
            onChange={(e) => setTitle(e.target.value)}
            className="mb-2 w-full rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/50"
          />
          <select
            value={categoryId ?? ""}
            onChange={(e) =>
              setCategoryId(
                e.target.value === "" ? null : Number(e.target.value),
              )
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
