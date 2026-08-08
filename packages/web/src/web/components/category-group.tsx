import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { TaskRow } from "./task-row";
import { pastel } from "../lib/palette";
import type { TaskRecord } from "../queries/tasks";
import type { Category } from "../../api/database/schema";

interface CategoryGroupProps {
  category: Category | null;
  parents: TaskRecord[];
  childrenByParent: Map<number, TaskRecord[]>;
  categories: Category[];
  onCreate: (input: { title: string; parentId: number | null; categoryId: number | null }) => void;
  onUpdate: (patch: Partial<TaskRecord> & { id: number }) => void;
  onDelete: (id: number) => void;
}

export function CategoryGroup({
  category,
  parents,
  childrenByParent,
  categories,
  onCreate,
  onUpdate,
  onDelete,
}: CategoryGroupProps) {
  const tone = pastel(category?.color ?? null);
  const [collapsed, setCollapsed] = useState(false);
  const [draft, setDraft] = useState("");
  const [subFor, setSubFor] = useState<number | null>(null);
  const [subDraft, setSubDraft] = useState("");

  const all = parents.flatMap((p) => [p, ...(childrenByParent.get(p.id) ?? [])]);
  const doneCount = all.filter((t) => t.done).length;
  const progress = all.length ? Math.round((doneCount / all.length) * 100) : 0;

  const submitTask = () => {
    const title = draft.trim();
    if (!title) return;
    onCreate({ title, parentId: null, categoryId: category?.id ?? null });
    setDraft("");
  };

  const submitSub = (parentId: number) => {
    const title = subDraft.trim();
    if (!title) return;
    onCreate({ title, parentId, categoryId: category?.id ?? null });
    setSubDraft("");
  };

  return (
    <section
      className="animate-rise-in rounded-3xl border card-soft"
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
            className={cn("size-4 transition-transform", collapsed && "-rotate-90")}
          />
        </button>

        <span className="size-2.5 rounded-full" style={{ backgroundColor: tone.solid }} />

        <h2 className="font-display text-lg font-extrabold" style={{ color: tone.ink }}>
          {category?.name ?? "No theme"}
        </h2>

        <span
          className="rounded-full bg-white/70 px-2 py-0.5 text-[0.7rem] font-bold"
          style={{ color: tone.ink }}
        >
          {doneCount}/{all.length}
        </span>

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
            {parents.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted-foreground">
                Nothing here yet — add your first task below.
              </p>
            )}

            {parents.map((task) => {
              const subs = childrenByParent.get(task.id) ?? [];
              return (
                <div
                  key={task.id}
                  className="group/parent border-b border-black/[0.045] last:border-0"
                >
                  <TaskRow
                    task={task}
                    categories={categories}
                    subCount={subs.length}
                    doneSubCount={subs.filter((s) => s.done).length}
                    onUpdate={onUpdate}
                    onDelete={onDelete}
                    onAddSubtask={() => {
                      setSubFor(task.id);
                      setSubDraft("");
                    }}
                  />

                  {subs.map((sub) => (
                    <TaskRow
                      key={sub.id}
                      task={sub}
                      categories={categories}
                      isSub
                      onUpdate={onUpdate}
                      onDelete={onDelete}
                    />
                  ))}

                  {subFor === task.id ? (
                    <div className="mb-1.5 ml-12 flex items-center gap-2">
                      <input
                        value={subDraft}
                        autoFocus
                        placeholder="Subtask name…"
                        onChange={(e) => setSubDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") submitSub(task.id);
                          if (e.key === "Escape") setSubFor(null);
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
                  )}
                </div>
              );
            })}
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
