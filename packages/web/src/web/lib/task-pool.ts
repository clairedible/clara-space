import type { TaskRecord } from "../queries/tasks";

function childrenOf(tasks: TaskRecord[]) {
  const children = new Map<number, TaskRecord[]>();
  for (const task of tasks) {
    if (task.parentId === null) continue;
    const list = children.get(task.parentId) ?? [];
    list.push(task);
    children.set(task.parentId, list);
  }
  return children;
}

/** Pool membership is derived, never written onto descendant task records. */
export function poolMembers(tasks: TaskRecord[]): TaskRecord[] {
  const children = childrenOf(tasks);
  const included = new Set<number>();
  const pending = tasks.filter((task) => task.pool).map((task) => task.id);
  while (pending.length) {
    const id = pending.pop()!;
    if (included.has(id)) continue;
    included.add(id);
    for (const child of children.get(id) ?? []) pending.push(child.id);
  }
  return tasks.filter((task) => included.has(task.id) && !task.done).sort(poolOrder);
}

function deadlineKey(task: TaskRecord): string {
  return task.deadline ? `${task.deadline}T${task.deadlineTime ?? ""}` : "9999";
}

function poolOrder(a: TaskRecord, b: TaskRecord) {
  return deadlineKey(a).localeCompare(deadlineKey(b)) || a.title.localeCompare(b.title) || a.id - b.id;
}

export interface PoolNode {
  task: TaskRecord;
  /** Ancestors in Flow/tags/star or outside Pool are context, not extra work. */
  actionable: boolean;
  children: PoolNode[];
}

/** Keep the original ancestor path for every unfiled Pool member. */
export function poolForest(all: TaskRecord[], loose: TaskRecord[]): PoolNode[] {
  const byId = new Map(all.map((task) => [task.id, task]));
  const actionable = new Set(loose.map((task) => task.id));
  const needed = new Set(actionable);
  for (const task of loose) {
    const seen = new Set([task.id]);
    let id = task.parentId;
    while (id !== null && !seen.has(id)) {
      seen.add(id);
      const ancestor = byId.get(id);
      if (!ancestor) break;
      needed.add(id);
      id = ancestor.parentId;
    }
  }
  const nodes = new Map(all.filter((task) => needed.has(task.id)).map((task) => [task.id, { task, actionable: actionable.has(task.id), children: [] } as PoolNode]));
  const roots: PoolNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.task.parentId !== null ? nodes.get(node.task.parentId) : null;
    // Invalid legacy cycles must never create an infinitely rendered tree.
    const seen = new Set([node.task.id]);
    let ancestor = parent;
    while (ancestor && !seen.has(ancestor.task.id)) {
      seen.add(ancestor.task.id);
      ancestor = ancestor.task.parentId !== null ? nodes.get(ancestor.task.parentId) : undefined;
    }
    if (parent && !ancestor) parent.children.push(node);
    else roots.push(node);
  }
  // A child with an earlier deadline raises its whole branch, never detaches it.
  // Filed/completed ancestors provide context only, not deadline priority.
  const priority = new Map<number, string>();
  const sort = (list: PoolNode[]): string => {
    for (const node of list) {
      const childDeadline = sort(node.children);
      const ownDeadline = node.actionable ? deadlineKey(node.task) : "9999";
      priority.set(node.task.id, ownDeadline < childDeadline ? ownDeadline : childDeadline);
    }
    list.sort((a, b) => priority.get(a.task.id)!.localeCompare(priority.get(b.task.id)!) || a.task.title.localeCompare(b.task.title) || a.task.id - b.task.id);
    return list.length ? priority.get(list[0].task.id)! : "9999";
  };
  sort(roots);
  return roots;
}