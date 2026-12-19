import type { Category, Subject, Task } from "../../api/database/schema";

export interface BoardFilter {
  search: string;
  status: "all" | "not_yet" | "in_progress" | "done";
  categoryId: number | "all";
}

export interface BoardGroup {
  category: Category | null;
  parents: Task[];
}

export interface SubjectGroup {
  subject: Subject | null;
  parents: Task[];
}

export const EMPTY_FILTER: BoardFilter = {
  search: "",
  status: "all",
  categoryId: "all",
};

function matches(task: Task, filter: BoardFilter): boolean {
  if (filter.status !== "all" && task.status !== filter.status) return false;
  const q = filter.search.trim().toLowerCase();
  if (q) {
    const haystack = `${task.title} ${task.notes ?? ""}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

/**
 * Sort order inside a theme: unfinished first, then by soonest deadline.
 * Items without a deadline sit after the dated ones; finished items sink
 * to the bottom (still sorted by deadline among themselves).
 */
function orderTasks<T extends { done: boolean; id: number }>(
  list: T[],
  deadlineOf: (task: T) => string | null,
): T[] {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const da = deadlineOf(a);
    const db = deadlineOf(b);
    if (da && db && da !== db) return da < db ? -1 : 1;
    if (da && !db) return -1;
    if (!da && db) return 1;
    return a.id - b.id;
  });
}

/** A parent inherits the soonest deadline among itself and its open subtasks. */
function effectiveDeadline(task: Task, kids: Task[]): string | null {
  const dates = [
    task.deadline,
    ...kids.filter((k) => !k.done).map((k) => k.deadline),
  ]
    .filter((d): d is string => Boolean(d))
    .sort();
  return dates[0] ?? null;
}

/** Split tasks into per-category groups of parents plus a parent→children map. */
export function buildBoard(
  tasks: Task[],
  categories: Category[],
  filter: BoardFilter = EMPTY_FILTER,
): { groups: BoardGroup[]; childrenByParent: Map<number, Task[]> } {
  const childrenByParent = new Map<number, Task[]>();
  const parents: Task[] = [];

  // College assignments live in their own tab, never on the Board.
  for (const task of tasks.filter((t) => t.subjectId === null)) {
    if (task.parentId === null) parents.push(task);
    else {
      const list = childrenByParent.get(task.parentId) ?? [];
      list.push(task);
      childrenByParent.set(task.parentId, list);
    }
  }

  const visibleChildren = new Map<number, Task[]>();
  const visibleParents: Task[] = [];
  /** Deadline used to rank each parent — its own or its soonest open subtask's. */
  const parentDeadline = new Map<number, string | null>();

  const descendants = (task: Task): Task[] => (childrenByParent.get(task.id) ?? []).flatMap((child) => [child, ...descendants(child)]);
  const includeChildren = (task: Task, includeAll: boolean) => {
    const kids = childrenByParent.get(task.id) ?? [];
    const shown = includeAll ? kids : kids.filter((k) => matches(k, filter) || descendants(k).some((d) => matches(d, filter)));
    visibleChildren.set(task.id, orderTasks(shown, (t) => effectiveDeadline(t, descendants(t))));
    for (const child of shown) includeChildren(child, includeAll || matches(child, filter));
  };
  for (const parent of parents) {
    const kids = descendants(parent);
    const parentMatch = matches(parent, filter);
    if (!parentMatch && !kids.some((k) => matches(k, filter))) continue;
    visibleParents.push(parent);
    includeChildren(parent, parentMatch);
    parentDeadline.set(parent.id, effectiveDeadline(parent, kids));
  }

  const sortParents = (list: Task[]) =>
    orderTasks(list, (t) => parentDeadline.get(t.id) ?? t.deadline);

  const wanted =
    filter.categoryId === "all"
      ? categories
      : categories.filter((c) => c.id === filter.categoryId);

  // While searching, a theme with no hit is noise — leave it out entirely.
  const searching = filter.search.trim() !== "";

  const groups: BoardGroup[] = wanted
    .map((category) => ({
      category,
      parents: sortParents(
        visibleParents.filter((t) => t.categoryId === category.id),
      ),
    }))
    .filter((g) => !searching || g.parents.length > 0);

  const orphans = visibleParents.filter(
    (t) =>
      t.categoryId === null || !categories.some((c) => c.id === t.categoryId),
  );
  if (orphans.length > 0 && filter.categoryId === "all") {
    groups.push({ category: null, parents: sortParents(orphans) });
  }

  return { groups, childrenByParent: visibleChildren };
}

/** Task counts per category id (parents + subtasks). */
export function countByCategory(tasks: Task[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const task of tasks) {
    if (task.categoryId === null) continue;
    counts.set(task.categoryId, (counts.get(task.categoryId) ?? 0) + 1);
  }
  return counts;
}

/**
 * College tab: the same parent/subtask shaping as the Board, but grouped by
 * subject (mata kuliah) instead of theme. Only tasks with a `subjectId` are
 * considered, so Board tasks never leak in.
 */
export function buildCollege(
  tasks: Task[],
  subjects: Subject[],
  filter: BoardFilter = EMPTY_FILTER,
): { groups: SubjectGroup[]; childrenByParent: Map<number, Task[]> } {
  const childrenByParent = new Map<number, Task[]>();
  const parents: Task[] = [];

  for (const task of tasks.filter((t) => t.subjectId !== null)) {
    if (task.parentId === null) parents.push(task);
    else {
      const list = childrenByParent.get(task.parentId) ?? [];
      list.push(task);
      childrenByParent.set(task.parentId, list);
    }
  }

  const visibleChildren = new Map<number, Task[]>();
  const visibleParents: Task[] = [];
  const parentDeadline = new Map<number, string | null>();

  const descendants = (task: Task): Task[] => (childrenByParent.get(task.id) ?? []).flatMap((child) => [child, ...descendants(child)]);
  const includeChildren = (task: Task, includeAll: boolean) => {
    const kids = childrenByParent.get(task.id) ?? [];
    const shown = includeAll ? kids : kids.filter((k) => matches(k, filter) || descendants(k).some((d) => matches(d, filter)));
    visibleChildren.set(task.id, orderTasks(shown, (t) => effectiveDeadline(t, descendants(t))));
    for (const child of shown) includeChildren(child, includeAll || matches(child, filter));
  };
  for (const parent of parents) {
    const kids = descendants(parent);
    const parentMatch = matches(parent, filter);
    if (!parentMatch && !kids.some((k) => matches(k, filter))) continue;
    visibleParents.push(parent);
    includeChildren(parent, parentMatch);
    parentDeadline.set(parent.id, effectiveDeadline(parent, kids));
  }

  const sortParents = (list: Task[]) =>
    orderTasks(list, (t) => parentDeadline.get(t.id) ?? t.deadline);

  const wanted =
    filter.categoryId === "all"
      ? subjects
      : subjects.filter((s) => s.id === filter.categoryId);

  // While searching, a subject with no hit is noise — leave it out entirely.
  const searching = filter.search.trim() !== "";

  const groups: SubjectGroup[] = wanted
    .map((subject) => ({
      subject,
      parents: sortParents(
        visibleParents.filter((t) => t.subjectId === subject.id),
      ),
    }))
    .filter((g) => !searching || g.parents.length > 0);

  // Assignments whose subject was deleted keep a home of their own.
  const orphans = visibleParents.filter(
    (t) => !subjects.some((s) => s.id === t.subjectId),
  );
  if (orphans.length > 0 && filter.categoryId === "all") {
    groups.push({ subject: null, parents: sortParents(orphans) });
  }

  return { groups, childrenByParent: visibleChildren };
}
