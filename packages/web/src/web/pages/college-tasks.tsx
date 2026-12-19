import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { SubjectGroup } from "../components/subject-group";
import { CreateCollegeTask } from "../components/create-college-task";
import { useCategories } from "../queries/categories";
import {
  useCreateSubject,
  useDeleteSubject,
  useDeleteSubjectWithTasks,
  useMoveSubject,
  useSubjects,
  useUpdateSubject,
} from "../queries/subjects";
import {
  useCreateTask,
  useDeleteTask,
  useTasks,
  useUpdateTask,
  useReparentTask,
  type TaskRecord,
} from "../queries/tasks";
import { useBoardNesting } from "../hooks/use-board-nesting";
import { buildCollege, type BoardFilter } from "../lib/group";
import { onFocusGroup } from "../lib/scroll";
import { pastel } from "../lib/palette";
import { daysUntil, isInWeek, todayKey } from "../lib/date";

const STATUS_FILTERS: { value: BoardFilter["status"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "not_yet", label: "Not yet" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
];

/** The "Task" subtab: college assignments grouped per subject (mata kuliah). */
export function CollegeTasks() {
  const categoriesQuery = useCategories();
  const subjectsQuery = useSubjects();
  const tasksQuery = useTasks();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const reparentTask = useReparentTask();
  const [dragError, setDragError] = useState<string | null>(null);
  const createSubject = useCreateSubject();
  const updateSubject = useUpdateSubject();
  const moveSubject = useMoveSubject();
  const deleteSubject = useDeleteSubject();
  const deleteSubjectWithTasks = useDeleteSubjectWithTasks();

  const [filter, setFilter] = useState<BoardFilter>({
    search: "",
    status: "all",
    categoryId: "all",
  });
  const [subjectDraft, setSubjectDraft] = useState("");
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  // Picking a mata kuliah in the nav must land on its card, so drop any
  // filter that would have hidden it.
  useEffect(
    () =>
      onFocusGroup(() =>
        setFilter({ search: "", status: "all", categoryId: "all" }),
      ),
    [],
  );

  const categories = categoriesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const nesting = useBoardNesting(tasks, (id, parentId, subjectId) => {
    setDragError(null);
    reparentTask.mutate({ id, parentId, ...(subjectId !== undefined ? { subjectId: subjectId ?? 0 } : {}) }, { onError: (err) => setDragError(err.message) });
  }, reparentTask.isPending, "college");

  const collegeTasks = useMemo(
    () => tasks.filter((t) => t.subjectId !== null),
    [tasks],
  );

  const board = useMemo(
    () => buildCollege(tasks, subjects, filter),
    [tasks, subjects, filter],
  );

  const stats = useMemo(() => {
    const today = new Date();
    return {
      total: collegeTasks.length,
      inProgress: collegeTasks.filter((t) => t.status === "in_progress").length,
      done: collegeTasks.filter((t) => t.done).length,
      thisWeek: collegeTasks.filter(
        (t) => t.deadline && isInWeek(t.deadline, today),
      ).length,
      overdue: collegeTasks.filter(
        (t) => t.deadline && !t.done && daysUntil(t.deadline) < 0,
      ).length,
    };
  }, [collegeTasks]);

  const loading = subjectsQuery.isLoading || tasksQuery.isLoading;

  const handleUpdate = (patch: Partial<TaskRecord> & { id: number }) =>
    updateTask.mutate(patch as Parameters<typeof updateTask.mutate>[0]);

  const submitSubject = () => {
    const name = subjectDraft.trim();
    if (!name) return;
    createSubject.mutate({ name });
    setSubjectDraft("");
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <Stat label="Assignments" value={stats.total} />
          <Stat label="In progress" value={stats.inProgress} tone="#E9A93D" />
          <Stat label="Done" value={stats.done} tone="#43B37A" />
          <Stat label="Due this week" value={stats.thisWeek} tone="#E8779A" />
        </div>
        <button
          type="button"
          onClick={() => setCreateTaskOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" /> Add College Task
        </button>
      </div>

      {stats.overdue > 0 && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/8 px-4 py-2.5 text-sm font-semibold text-destructive">
          <AlertTriangle className="size-4" />
          {stats.overdue} assignment{stats.overdue === 1 ? "" : "s"} past the
          deadline — as of {todayKey()}.
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-border bg-white px-3 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={filter.search}
            placeholder="Search assignments or notes…"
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
            All subjects
          </button>
          {subjects.map((s) => {
            const active = filter.categoryId === s.id;
            const tone = pastel(s.color);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  setFilter((f) => ({
                    ...f,
                    categoryId: active ? "all" : s.id,
                  }))
                }
                className="rounded-full border px-3 py-1.5 text-xs font-bold transition-transform hover:scale-[1.04]"
                style={{
                  backgroundColor: active ? tone.solid : tone.bg,
                  borderColor: active ? tone.ink : tone.border,
                  color: tone.ink,
                }}
              >
                {s.name}
              </button>
            );
          })}
        </div>
      </div>

      {dragError && <p role="alert" className="mb-3 text-sm text-destructive">{dragError}</p>}
      {loading ? (
        <div className="flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" /> Loading your
          subjects…
        </div>
      ) : (
        <div className="grid gap-4">
          {board.groups.map((group) => (
            <SubjectGroup
              key={group.subject?.id ?? "none"}
              subject={group.subject}
              parents={group.parents}
              childrenByParent={board.childrenByParent}
              categories={categories}
              subjects={subjects}
              nesting={nesting}
              onCreate={(input) => createTask.mutate(input)}
              onUpdate={handleUpdate}
              onDelete={(id) => deleteTask.mutate({ id })}
              onRenameSubject={(patch) =>
                group.subject &&
                updateSubject.mutate({ id: group.subject.id, ...patch })
              }
              onMoveSubject={(direction) =>
                group.subject &&
                moveSubject.mutate({ id: group.subject.id, direction })
              }
              onDeleteSubject={() =>
                group.subject && deleteSubject.mutate({ id: group.subject.id })
              }
              onDeleteSubjectWithTasks={() =>
                group.subject &&
                deleteSubjectWithTasks.mutate({ id: group.subject.id })
              }
            />
          ))}

          {board.groups.length === 0 && (
            <div className="rounded-3xl border border-dashed border-border bg-white/60 px-5 py-10 text-center text-sm text-muted-foreground">
              {filter.search.trim() ? (
                <>
                  No assignment matches{" "}
                  <span className="font-semibold text-foreground">
                    &ldquo;{filter.search.trim()}&rdquo;
                  </span>
                  .
                </>
              ) : (
                <>No subjects yet — add your first mata kuliah below.</>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 rounded-3xl border border-dashed border-border bg-white/60 px-4 py-3">
            <Plus className="size-4 text-primary" />
            <input
              value={subjectDraft}
              placeholder="Add subject (mata kuliah)…"
              onChange={(e) => setSubjectDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitSubject();
              }}
              onBlur={submitSubject}
              className="w-full bg-transparent py-1 text-sm font-semibold placeholder:text-black/35"
            />
          </div>
        </div>
      )}
      {createTaskOpen && (
        <CreateCollegeTask
          subjects={subjects}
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
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="min-w-[5.5rem] rounded-2xl border border-border bg-white px-3.5 py-2 card-soft">
      <div className="text-[0.65rem] font-bold tracking-wide text-muted-foreground uppercase">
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
