import type { Category, Task } from "../../api/database/schema";

export interface BoardFilter {
  search: string;
  status: "all" | "not_yet" | "in_progress" | "done";
  categoryId: number | "all";
}

export interface BoardGroup {
  category: Category | null;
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

/** Split tasks into per-category groups of parents plus a parent→children map. */
export function buildBoard(
  tasks: Task[],
  categories: Category[],
  filter: BoardFilter = EMPTY_FILTER,
): { groups: BoardGroup[]; childrenByParent: Map<number, Task[]> } {
  const childrenByParent = new Map<number, Task[]>();
  const parents: Task[] = [];

  for (const task of tasks) {
    if (task.parentId === null) parents.push(task);
    else {
      const list = childrenByParent.get(task.parentId) ?? [];
      list.push(task);
      childrenByParent.set(task.parentId, list);
    }
  }

  const visibleChildren = new Map<number, Task[]>();
  const visibleParents: Task[] = [];

  for (const parent of parents) {
    const kids = childrenByParent.get(parent.id) ?? [];
    const parentMatch = matches(parent, filter);
    const matchingKids = kids.filter((k) => matches(k, filter));
    if (!parentMatch && matchingKids.length === 0) continue;
    visibleParents.push(parent);
    visibleChildren.set(parent.id, parentMatch ? kids : matchingKids);
  }

  const wanted =
    filter.categoryId === "all"
      ? categories
      : categories.filter((c) => c.id === filter.categoryId);

  const groups: BoardGroup[] = wanted.map((category) => ({
    category,
    parents: visibleParents.filter((t) => t.categoryId === category.id),
  }));

  const orphans = visibleParents.filter(
    (t) => t.categoryId === null || !categories.some((c) => c.id === t.categoryId),
  );
  if (orphans.length > 0 && filter.categoryId === "all") {
    groups.push({ category: null, parents: orphans });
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
