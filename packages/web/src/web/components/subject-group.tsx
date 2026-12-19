import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TaskRow } from "./task-row";
import { Popover } from "./ui/popover";
import { PASTELS, pastel } from "../lib/palette";
import type { BoardNesting } from "../hooks/use-board-nesting";
import type { TaskRecord } from "../queries/tasks";
import type { Category, Subject } from "../../api/database/schema";

interface SubjectGroupProps {
  subject: Subject | null;
  parents: TaskRecord[];
  childrenByParent: Map<number, TaskRecord[]>;
  categories: Category[];
  subjects: Subject[];
  nesting: BoardNesting;
  onCreate: (input: {
    title: string;
    parentId: number | null;
    subjectId: number | null;
  }) => void;
  onUpdate: (patch: Partial<TaskRecord> & { id: number }) => void;
  onDelete: (id: number) => void;
  onRenameSubject?: (patch: {
    name?: string;
    lecturer?: string | null;
    color?: string;
  }) => void;
  onMoveSubject?: (direction: "up" | "down") => void;
  onDeleteSubject?: () => void;
  onDeleteSubjectWithTasks?: () => void;
}

/**
 * A subject card on the College tab — same look as a Board theme card, but
 * coloured by the subject's own pastel, which is independent from the main
 * Board themes.
 */
export function SubjectGroup({
  subject,
  parents,
  childrenByParent,
  categories,
  subjects,
  nesting,
  onCreate,
  onUpdate,
  onDelete,
  onRenameSubject,
  onMoveSubject,
  onDeleteSubject,
  onDeleteSubjectWithTasks,
}: SubjectGroupProps) {
  const tone = pastel(subject?.color ?? null);
  const storageKey = `claras-space.hide-done-subject.${subject?.id ?? "none"}`;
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
    onCreate({ title, parentId: null, subjectId: subject?.id ?? 0 });
  };

  const submitSub = (parentId: number) => {
    if (!parents.some((task) => task.id === parentId && task.parentId === null)) return;
    const title = subDraftRef.current.trim();
    if (!title) return;
    setSubDraft("");
    onCreate({ title, parentId, subjectId: subject?.id ?? 0 });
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
                    subjects={subjects}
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
                        placeholder="Sub-assignment name…"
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
                      <Plus className="size-3" /> Sub-assignment
                    </button>
                  ))}
                </div>
              );
  };

  return (
    <section
      id={subject ? `subject-${subject.id}` : undefined}
      data-board-root={subject?.id ?? 0}
      data-nesting-scope="college"
      className="animate-rise-in scroll-mt-24 rounded-3xl border card-soft"
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <header className="flex flex-wrap items-center gap-3 px-4 pt-3.5 pb-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="grid size-6 place-items-center rounded-lg hover:bg-white/60"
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
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: tone.solid }}
        />

        <div className="min-w-0">
          <h2
            className="font-display truncate text-lg font-extrabold"
            style={{ color: tone.ink }}
          >
            {subject?.name ?? "No subject"}
          </h2>
          {subject?.lecturer && (
            <p
              className="truncate text-[0.7rem] font-semibold opacity-70"
              style={{ color: tone.ink }}
            >
              {subject.lecturer}
            </p>
          )}
        </div>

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
              hideDone
                ? "Show finished assignments"
                : "Hide finished assignments"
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

        <div className="ml-auto flex items-center gap-2">
          <div className="flex w-24 items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/70">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progress}%`, backgroundColor: tone.solid }}
              />
            </div>
            <span
              className="text-[0.7rem] font-bold"
              style={{ color: tone.ink }}
            >
              {progress}%
            </span>
          </div>

          {subject && (
            <SubjectMenu
              subject={subject}
              ink={tone.ink}
              onRename={onRenameSubject}
              onMove={onMoveSubject}
              onDelete={onDeleteSubject}
              onDeleteWithTasks={onDeleteSubjectWithTasks}
            />
          )}
        </div>
      </header>

      {!collapsed && (
        <div className="px-3 pb-3">
          <div className="rounded-2xl bg-white/55 p-1.5">
            {visibleParents.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted-foreground">
                {parents.length > 0 && hideDone
                  ? "All assignments here are finished — they are hidden."
                  : "No assignments yet — add one below."}
              </p>
            )}

            {visibleParents.map((task) => renderTask(task))}
          </div>

          <div className="mt-2 flex items-center gap-2 px-1.5">
            <Plus className="size-4" style={{ color: tone.ink }} />
            <input
              value={draft}
              placeholder="Add assignment…"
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

function SubjectMenu({
  subject,
  ink,
  onRename,
  onMove,
  onDelete,
  onDeleteWithTasks,
}: {
  subject: Subject;
  ink: string;
  onRename?: (patch: {
    name?: string;
    lecturer?: string | null;
    color?: string;
  }) => void;
  onMove?: (direction: "up" | "down") => void;
  onDelete?: () => void;
  onDeleteWithTasks?: () => void;
}) {
  const [view, setView] = useState<"menu" | "edit">("menu");
  const [name, setName] = useState(subject.name);
  const [lecturer, setLecturer] = useState(subject.lecturer ?? "");
  const [color, setColor] = useState(subject.color);

  useEffect(() => {
    setName(subject.name);
    setLecturer(subject.lecturer ?? "");
    setColor(subject.color);
  }, [subject.name, subject.lecturer, subject.color]);

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={() => {
            setView("menu");
            toggle();
          }}
          title="Subject options"
          className="grid size-7 place-items-center rounded-lg hover:bg-white/70"
          style={{ color: ink }}
        >
          <MoreHorizontal className="size-4" />
        </button>
      )}
    >
      {({ close }) =>
        view === "edit" ? (
          <div className="w-60">
            <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
              Edit subject
            </div>
            <input
              value={name}
              autoFocus
              placeholder="Subject name"
              onChange={(e) => setName(e.target.value)}
              className="mb-1.5 w-full rounded-xl border border-border bg-white px-3 py-1.5 text-sm"
            />
            <input
              value={lecturer}
              placeholder="Lecturer / class (optional)"
              onChange={(e) => setLecturer(e.target.value)}
              className="mb-2 w-full rounded-xl border border-border bg-white px-3 py-1.5 text-sm"
            />
            <div className="mb-1 text-[0.65rem] font-bold text-muted-foreground uppercase">
              Colour
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {PASTELS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  title={p.label}
                  onClick={() => setColor(p.key)}
                  className={cn(
                    "size-6 rounded-full border-2 transition-transform hover:scale-110",
                    color === p.key
                      ? "border-foreground"
                      : "border-transparent",
                  )}
                  style={{ backgroundColor: p.solid }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setView("menu")}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (name.trim()) {
                    onRename?.({
                      name: name.trim(),
                      lecturer: lecturer.trim() || null,
                      color,
                    });
                  }
                  close();
                }}
                className="rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="flex w-52 flex-col gap-0.5">
            <button
              type="button"
              onClick={() => setView("edit")}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted"
            >
              <Pencil className="size-3.5" /> Rename / lecturer / colour
            </button>
            <button
              type="button"
              onClick={() => onMove?.("up")}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted"
            >
              <ChevronUp className="size-3.5" /> Move up
            </button>
            <button
              type="button"
              onClick={() => onMove?.("down")}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted"
            >
              <ChevronDown className="size-3.5" /> Move down
            </button>
            <button
              type="button"
              onClick={() => {
                onDelete?.();
                close();
              }}
              className="mt-1 flex items-start gap-2 rounded-lg border-t border-border px-2 py-1.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="mt-0.5 size-3.5 shrink-0" />
              <span className="leading-tight">
                Delete subject
                <span className="block text-[0.65rem] font-normal text-muted-foreground">
                  Assignments move to &ldquo;No subject&rdquo;
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteWithTasks?.();
                close();
              }}
              className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="mt-0.5 size-3.5 shrink-0" />
              <span className="leading-tight">
                Delete with assignments
                <span className="block text-[0.65rem] font-normal text-muted-foreground">
                  Removes everything inside
                </span>
              </span>
            </button>
          </div>
        )
      }
    </Popover>
  );
}
