/** Includes each root and all descendants, without looping on malformed trees. */
export function taskTreeIds(tasks: { id: number; parentId: number | null }[], roots: number[]) {
  const ids = new Set(roots);
  let changed = true;
  while (changed) {
    changed = false;
    for (const task of tasks) {
      if (task.parentId !== null && ids.has(task.parentId) && !ids.has(task.id)) {
        ids.add(task.id);
        changed = true;
      }
    }
  }
  return [...ids];
}