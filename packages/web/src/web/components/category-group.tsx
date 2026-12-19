import { useEffect, useRef, useState } from "react";
import { ChevronDown, Eye, EyeOff, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { TaskRow } from "./task-row";
import { pastel } from "../lib/palette";
import type { TaskRecord } from "../queries/tasks";
import type { BoardNesting } from "../hooks/use-board-nesting";
import type { Category } from "../../api/database/schema";

interface CategoryGroupProps {
  category: Category | null;
  parents: TaskRecord[];
  childrenByParent: Map<number, TaskRecord[]>;
  categories: Category[];
  onCreate: (input: {
    title: string;
    parentId: number | null;
    categoryId: number | null;
  }) => void;
  onUpdate: (patch: Partial<TaskRecord> & { id: number }) => void;
  onDelete: (id: number) => void;
  nesting: BoardNesting;
}

export function CategoryGroup({
  category,
  parents,
  childrenByParent,
  categories,
  onCreate,
  onUpdate,
  onDelete,
  nesting,
}: CategoryGroupProps) {
  const tone = pastel(category?.color ?? null);
  const storageKey = `claras-space.hide-done.${category?.id ?? "none"}`;
  const [collapsed, setCollapsed] = useState(false);
  const [hideDone, setHideDone] = useState(
    () => localStorage.getItem(storageKey) === "1",
  );

  useEffect(() => {
    localStorage.setItem(storageKey, hideDone ? "1" : "0");
  }, [storageKey, hideDone]);
  const [draft, setDraftState] = useState("");
  const draftRef = useRef("");
  const setDraft = (value: string) => { draftRef.current = value; setDraftState(value); };
  const [subFor, setSubFor] = useState<number | null>(null);
  const [subDraft, setSubDraftState] = useState("");
  const subDraftRef = useRef("");
  const setSubDraft = (value: string) => { subDraftRef.current = value; setSubDraftState(value); };

  useEffect(() => {
    if (subFor !== null && !parents.some((task) => task.id === subFor && task.parentId === null)) {
      subDraftRef.current = "";
      setSubDraftState("");
      setSubFor(null);
    }
  }, [parents, subFor]);

  const descendants = (task: TaskRecord): TaskRecord[] => [task, ...(childrenByParent.get(task.id) ?? []).flatMap(descendants)];
  const all = parents.flatMap(descendants);
  const doneCount = all.filter((t) => t.done).length;
  const progress = all.length ? Math.round((doneCount / all.length) * 100) : 0;
  const visibleParents = hideDone ? parents.filter((p) => !p.done) : parents;

  const submitTask = () => {
    const title = draftRef.current.trim();
    if (!title) return;
    setDraft("");
    onCreate({ title, parentId: null, categoryId: category?.id ?? null });
  };

  const submitSub = (parentId: number) => {
    if (!parents.some((task) => task.id === parentId && task.parentId === null)) return;
    const title = subDraftRef.current.trim();
    if (!title) return;
    setSubDraft("");
    onCreate({ title, parentId, categoryId: category?.id ?? null });
  };

  const renderTask = (task: TaskRecord, depth = 0): React.ReactNode => {
              const allSubs = childrenByParent.get(task.id) ?? [];
              const subs = hideDone ? allSubs.filter((s) => !s.done) : allSubs;
              return (
                <div
                  key={task.id}
                  style={depth > 1 ? { marginLeft: 24 } : undefined}
                  className="group/parent border-b border-black/[0.045] last:border-0"
                >
                  <TaskRow
                    task={task}
                    nesting={nesting}
                    isSub={depth > 0}
                    categories={categories}
                    subCount={allSubs.length}
                    doneSubCount={allSubs.filter((s) => s.done).length}
                    onUpdate={onUpdate}
                    onDelete={onDelete}
                    onAddSubtask={task.parentId === null ? () => {
                      setSubFor(task.id);
                      setSubDraft("");
                    } : undefined}
                  />

                  {subs.map((sub) => renderTask(sub, depth + 1))}

                  {task.parentId === null && (subFor === task.id ? (
                    <div className="mb-1.5 ml-12 flex items-center gap-2">
                      <input
                        value={subDraft}
                        autoFocus
                        placeholder="Subtask name…"
                        onChange={(e) => setSubDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); submitSub(task.id); }
                          if (e.key === "Escape") { setSubDraft(""); setSubFor(null); }
                        }}
                        onBlur={() => {
                          submitSub(task.id);
                          setSubFor(null);
                        }}
                        className="w-full max-w-sm rounded-xl border border-primary/40 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSubFor(task.id);
                        setSubDraft("");
                      }}
                      className="mb-1 ml-12 flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-semibold text-muted-foreground transition-opacity hover:bg-white hover:text-primary md:opacity-0 md:group-hover/parent:opacity-100 md:focus-visible:opacity-100"
                    >
                      <Plus className="size-3" /> Subtask
                    </button>
                  ))}
                </div>
              );
  };

  return (
    <section
      id={`theme-${category?.id ?? "none"}`}
      data-board-root={category?.id ?? "none"}
      className="animate-rise-in card-soft scroll-mt-24 rounded-3xl border"
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <header className="flex items-center gap-3 px-4 pt-3.5 pb-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="grid size-6 place-items-center rounded-lg transition-transform hover:bg-white/60"
          style={{ color: tone.ink }}
          aria-label={collapsed ? "Expand" : "Collapse"}
        >
          <ChevronDown
            className={cn(
              "size-4 transition-transform",
              collapsed && "-rotate-90",
            )}
          />
        </button>

        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: tone.solid }}
        />

        <h2
          className="font-display text-lg font-extrabold"
          style={{ color: tone.ink }}
        >
          {category?.name ?? "No theme"}
        </h2>

        <span
          className="rounded-full bg-white/70 px-2 py-0.5 text-[0.7rem] font-bold"
          style={{ color: tone.ink }}
        >
          {doneCount}/{all.length}
        </span>

        {doneCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setHideDone((v) => !v);
              setCollapsed(false);
            }}
            title={
              hideDone ? "Show completed tasks again" : "Hide completed tasks"
            }
            aria-label={
              hideDone
                ? `Show ${doneCount} hidden completed tasks`
                : `Hide ${doneCount} completed tasks`
            }
            className="flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[0.65rem] font-bold transition-colors hover:bg-white"
            style={{ color: tone.ink }}
          >
            {hideDone ? (
              <EyeOff className="size-3" />
            ) : (
              <Eye className="size-3" />
            )}
            {doneCount} {hideDone ? "hidden" : "unhidden"}
          </button>
        )}

        <div className="ml-auto flex w-28 items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/70">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progress}%`, backgroundColor: tone.solid }}
            />
          </div>
          <span className="text-[0.7rem] font-bold" style={{ color: tone.ink }}>
            {progress}%
          </span>
        </div>
      </header>

      {!collapsed && (
        <div className="px-3 pb-3">
          <div className="rounded-2xl bg-white/55 p-1.5">
            {visibleParents.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted-foreground">
                {parents.length > 0 && hideDone
                  ? "Everything here is done — completed tasks are hidden."
                  : "Nothing here yet — add your first task below."}
              </p>
            )}

            {visibleParents.map((task) => renderTask(task))}
          </div>

          <div className="mt-2 flex items-center gap-2 px-1.5">
            <Plus className="size-4" style={{ color: tone.ink }} />
            <input
              value={draft}
              placeholder="Add task…"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitTask();
              }}
              onBlur={submitTask}
              className="w-full bg-transparent py-1 text-sm font-medium placeholder:text-black/35"
              style={{ color: tone.ink }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
