import { useMemo, useState } from "react";
import { Link } from "wouter";
import { AlertTriangle, CalendarRange, Loader2, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { CategoryGroup } from "../components/category-group";
import { CreateBoardTask } from "../components/create-board-task";
import { useCategories } from "../queries/categories";
import {
  useCreateTask,
  useDeleteTask,
  useTasks,
  useUpdateTask,
  useReparentTask,
  type TaskRecord,
} from "../queries/tasks";
import { buildBoard, type BoardFilter } from "../lib/group";
import { daysUntil, isInWeek, todayKey } from "../lib/date";
import { useBoardNesting } from "../hooks/use-board-nesting";
import { pastel } from "../lib/palette";

const STATUS_FILTERS: { value: BoardFilter["status"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "not_yet", label: "Not yet" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
];

function Index() {
  const categoriesQuery = useCategories();
  const tasksQuery = useTasks();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const reparentTask = useReparentTask();
  const [dragError, setDragError] = useState<string | null>(null);

  const [filter, setFilter] = useState<BoardFilter>({
    search: "",
    status: "all",
    categoryId: "all",
  });
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  const categories = categoriesQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const nesting = useBoardNesting(tasks, (id, parentId, categoryId) => {
    setDragError(null);
    reparentTask.mutate({ id, parentId, categoryId }, { onError: (err) => setDragError(err.message) });
  }, reparentTask.isPending);

  const board = useMemo(
    () => buildBoard(tasks, categories, filter),
    [tasks, categories, filter],
  );

  const stats = useMemo(() => {
    const today = new Date();
    return {
      total: tasks.length,
      inProgress: tasks.filter((t) => t.status === "in_progress").length,
      done: tasks.filter((t) => t.done).length,
      thisWeek: tasks.filter((t) => t.deadline && isInWeek(t.deadline, today))
        .length,
      overdue: tasks.filter(
        (t) => t.deadline && !t.done && daysUntil(t.deadline) < 0,
      ).length,
    };
  }, [tasks]);

  const loading = categoriesQuery.isLoading || tasksQuery.isLoading;

  const handleUpdate = (patch: Partial<TaskRecord> & { id: number }) =>
    updateTask.mutate(patch as Parameters<typeof updateTask.mutate>[0]);

  return (
    <div className="pt-6">
      <div className="mb-5">
        <p className="mb-1 text-xs font-bold tracking-[0.18em] text-primary uppercase">
          {new Date().toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <h1 className="max-w-xl text-3xl leading-[1.05] font-extrabold sm:text-[2.6rem]">
          Everything you owe yourself today.
        </h1>
      </div>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <Stat label="Tasks" value={stats.total} />
          <Stat label="In progress" value={stats.inProgress} tone="#E9A93D" />
          <Stat label="Done" value={stats.done} tone="#43B37A" />
          <Link to="/week" className="no-underline">
            <Stat
              label="Due this week"
              value={stats.thisWeek}
              tone="#E8779A"
              icon={<CalendarRange className="size-3.5" />}
            />
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setCreateTaskOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" /> Add Task
        </button>
      </div>

      {stats.overdue > 0 && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/8 px-4 py-2.5 text-sm font-semibold text-destructive">
          <AlertTriangle className="size-4" />
          {stats.overdue} task{stats.overdue === 1 ? "" : "s"} past the deadline
          — as of {todayKey()}.
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-border bg-white px-3 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={filter.search}
            placeholder="Search tasks or notes…"
            onChange={(e) =>
              setFilter((f) => ({ ...f, search: e.target.value }))
            }
            className="w-40 bg-transparent text-sm sm:w-56"
          />
        </div>

        <div className="flex items-center gap-1 rounded-full border border-border bg-white p-1">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setFilter((f) => ({ ...f, status: s.value }))}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                filter.status === s.value
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter((f) => ({ ...f, categoryId: "all" }))}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              filter.categoryId === "all"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-white text-muted-foreground hover:border-primary/40",
            )}
          >
            All themes
          </button>
          {categories.map((c) => {
            const tone = pastel(c.color);
            const active = filter.categoryId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setFilter((f) => ({
                    ...f,
                    categoryId: active ? "all" : c.id,
                  }))
                }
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

      {dragError && <p role="alert" className="mb-3 text-sm text-destructive">{dragError}</p>}
      {loading ? (
        <div className="flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" /> Loading your
          board…
        </div>
      ) : (
        <div className="grid gap-4">
          {board.groups.map((group) => (
            <CategoryGroup
              key={group.category?.id ?? "none"}
              category={group.category}
              parents={group.parents}
              childrenByParent={board.childrenByParent}
              categories={categories}
              nesting={nesting}
              onCreate={(input) => createTask.mutate(input)}
              onUpdate={handleUpdate}
              onDelete={(id) => deleteTask.mutate({ id })}
            />
          ))}

          {board.groups.length === 0 &&
            (filter.search.trim() ? (
              <div className="rounded-3xl border border-dashed border-border bg-white/60 px-5 py-10 text-center text-sm text-muted-foreground">
                No task matches{" "}
                <span className="font-semibold text-foreground">
                  &ldquo;{filter.search.trim()}&rdquo;
                </span>
                .
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-border bg-white/60 px-5 py-10 text-center text-sm text-muted-foreground">
                No themes yet — open{" "}
                <span className="font-semibold">Themes</span> in the header to
                create your first one.
              </div>
            ))}
        </div>
      )}
      {createTaskOpen && (
        <CreateBoardTask
          categories={categories}
          onClose={() => setCreateTaskOpen(false)}
        />
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: number;
  tone?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="min-w-[5.5rem] rounded-2xl border border-border bg-white px-3.5 py-2 card-soft">
      <div className="flex items-center gap-1.5 text-[0.65rem] font-bold tracking-wide text-muted-foreground uppercase">
        {icon}
        {label}
      </div>
      <div
        className="font-display text-2xl leading-tight font-extrabold"
        style={{ color: tone }}
      >
        {value}
      </div>
    </div>
  );
}

export default Index;
