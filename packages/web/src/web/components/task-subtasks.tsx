import { useEffect, useRef, useState } from "react";
import { Check, CornerDownRight, ListTree, Pencil, Plus, Trash2, X } from "lucide-react";
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask, type TaskRecord } from "../queries/tasks";
import { taskTreeIds } from "../../api/routes/task-tree";
import { DatePicker } from "./date-picker";
import { DeadlineTime } from "./deadline-time";
import { StatusPill } from "./status-pill";

/** Actual child tasks, distinct from the task's checklist Steps. */
export function TaskSubtasks({ taskId, onOpen }: { taskId: number; onOpen?: (id: number) => void }) {
  const tasksQuery = useTasks();
  const create = useCreateTask();
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const creating = useRef(false);
  const tasks = tasksQuery.data ?? [];
  const parent = tasks.find((task) => task.id === taskId);
  const children = new Map<number, TaskRecord[]>();
  for (const task of tasks) {
    if (task.parentId === null) continue;
    const list = children.get(task.parentId) ?? [];
    list.push(task);
    children.set(task.parentId, list);
  }
  const rows: { task: TaskRecord; depth: number }[] = [];
  const seen = new Set([taskId]);
  const collect = (parentId: number, depth: number) => {
    const kids = [...(children.get(parentId) ?? [])].sort((a, b) =>
      Number(a.done) - Number(b.done) || (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || a.sortOrder - b.sortOrder || a.id - b.id,
    );
    for (const task of kids) {
      if (seen.has(task.id)) continue;
      seen.add(task.id);
      rows.push({ task, depth });
      collect(task.id, depth + 1);
    }
  };
  collect(taskId, 0);
  const canCreate = parent?.parentId === null;
  const submit = () => {
    const title = draft.trim();
    if (!title || !canCreate || creating.current) return;
    creating.current = true;
    setError(null);
    create.mutate({ title, parentId: taskId, pool: parent?.pool ?? false }, {
      onSuccess: () => { setDraft(""); setAdding(false); },
      onError: (err) => setError(err.message),
      onSettled: () => { creating.current = false; },
    });
  };
  if (!rows.length && !canCreate) return null;

  return (
    <section aria-label="Subtasks" className="mb-3 rounded-2xl border border-border bg-white/70 p-3">
      <div className="mb-2 flex items-center gap-2">
      <h3 className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase">
        <ListTree className="size-3.5" /> Subtasks ({rows.length})
      </h3>
      {canCreate && <button type="button" onClick={() => setAdding(true)} className="ml-auto flex items-center gap-1 rounded-lg bg-primary-soft px-2 py-1 text-xs font-bold text-accent-foreground"><Plus className="size-3" /> Add subtask</button>}
      </div>
      <p className="mb-2 text-[0.7rem] text-muted-foreground">Edit subtasks here, or open their full details. Changes save automatically.</p>
      {error && <p role="alert" className="mb-2 text-xs text-destructive">{error}</p>}
      {adding && canCreate && <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="mb-2 flex flex-wrap gap-1.5">
        <input aria-label="New subtask name" placeholder="Subtask name…" autoFocus maxLength={300} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={create.isPending} className="min-w-0 flex-1 rounded-lg border border-border bg-white px-2 py-1.5 text-xs" />
        <button type="submit" disabled={!draft.trim() || create.isPending} className="rounded-lg bg-primary px-2 py-1 text-xs font-bold text-primary-foreground disabled:opacity-50">Create subtask</button>
        <button type="button" disabled={create.isPending} onClick={() => { setDraft(""); setAdding(false); }} aria-label="Cancel new subtask" className="grid size-7 place-items-center rounded-lg hover:bg-muted"><X className="size-3.5" /></button>
      </form>}
      {!rows.length && <p className="text-xs text-muted-foreground">No subtasks yet.</p>}
      <div className="grid gap-1.5">
        {rows.map(({ task, depth }) => (
          <SubtaskDetailRow key={task.id} task={task} depth={depth} descendantCount={taskTreeIds(tasks, [task.id]).length - 1} onOpen={onOpen} onError={setError} />
        ))}
      </div>
    </section>
  );
}

function SubtaskDetailRow({ task, depth, descendantCount, onOpen, onError }: { task: TaskRecord; depth: number; descendantCount: number; onOpen?: (id: number) => void; onError: (error: string | null) => void }) {
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const [name, setName] = useState(task.title);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setName(task.title), [task.title]);
  const patch = (values: Omit<Parameters<typeof update.mutate>[0], "id">) => {
    onError(null);
    update.mutate({ id: task.id, ...values }, { onError: (err) => onError(err.message) });
  };
  const commit = () => {
    const title = name.trim();
    if (!title) { setName(task.title); return; }
    if (title !== task.title) patch({ title });
  };
  return <div data-detail-subtask={task.id} style={{ marginLeft: Math.min(depth, 4) * 12 }} className="rounded-xl border border-border/60 bg-white p-2">
    <div className="flex items-start gap-1.5">
      <CornerDownRight className="mt-1 size-3.5 shrink-0 text-muted-foreground/60" />
      <button type="button" onClick={() => patch({ done: !task.done })} aria-label={task.done ? "Reopen subtask" : "Complete subtask"} className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded border ${task.done ? "border-primary bg-primary text-white" : "border-border"}`}>{task.done && <Check className="size-3" />}</button>
      <input aria-label="Subtask name" maxLength={300} value={name} onChange={(event) => setName(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); if (event.key === "Escape") setName(task.title); }} className={`min-w-0 flex-1 rounded px-1 py-0.5 text-xs font-semibold hover:bg-muted focus:bg-primary-soft ${task.done ? "text-muted-foreground line-through" : "text-foreground"}`} />
      {onOpen && <button type="button" aria-label="Edit subtask details" title="Edit subtask details" onClick={() => onOpen(task.id)} className="grid size-6 shrink-0 place-items-center rounded text-primary hover:bg-primary-soft"><Pencil className="size-3" /></button>}
      <button type="button" aria-label="Delete subtask" title="Delete subtask" onClick={() => setConfirm(true)} className="grid size-6 shrink-0 place-items-center rounded text-destructive/70 hover:bg-destructive/10"><Trash2 className="size-3" /></button>
    </div>
    <div className="mt-1.5 flex flex-wrap items-center justify-end gap-1.5">
      <StatusPill value={task.status as "not_yet" | "in_progress" | "done"} onChange={(status) => patch({ status })} />
      <DatePicker value={task.deadline} done={task.done} onChange={(deadline) => patch({ deadline })} />
      {task.subjectId !== null && <DeadlineTime value={task.deadlineTime} disabled={!task.deadline} onSave={(deadlineTime) => patch({ deadlineTime })} />}
    </div>
    {confirm && <div className="mt-2 rounded-lg bg-destructive/5 p-2">
      <p className="mb-1.5 text-xs text-destructive">Delete this subtask{descendantCount ? ` and its ${descendantCount} descendant${descendantCount === 1 ? "" : "s"}` : ""}?</p>
      <div className="flex gap-2">
        <button type="button" disabled={remove.isPending} onClick={() => { onError(null); remove.mutate({ id: task.id }, { onError: (err) => onError(err.message) }); }} className="rounded-lg bg-destructive px-2 py-1 text-xs font-bold text-white">Confirm delete subtask</button>
        <button type="button" onClick={() => setConfirm(false)} className="rounded-lg px-2 py-1 text-xs font-semibold hover:bg-white">Cancel</button>
      </div>
    </div>}
  </div>;
}