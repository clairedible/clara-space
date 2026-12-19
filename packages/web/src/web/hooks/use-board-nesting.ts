import { useEffect, useRef, type HTMLAttributes } from "react";
import type { TaskRecord } from "../queries/tasks";
import { taskTreeIds } from "../../api/routes/task-tree";

export type BoardNesting = (id: number) => HTMLAttributes<HTMLDivElement> & { "data-board-task": number };

/** Plain title/row dragging: no grip, no extra icon, no changes to click editing. */
export function useBoardNesting(tasks: TaskRecord[], onDrop: (id: number, parentId: number | null, groupId?: number | null) => void, disabled: boolean, mode: "board" | "college" = "board"): BoardNesting {
  const cleanup = useRef<(() => void) | null>(null);
  const suppressUntil = useRef(0);
  useEffect(() => () => cleanup.current?.(), []);

  return (id) => ({
    "data-board-task": id,
    onClickCapture: (event) => {
      if (performance.now() < suppressUntil.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    onPointerDown: (event) => {
      if (disabled || event.button !== 0) return;
      const element = event.target as HTMLElement;
      if (element.closest("input, textarea, select, a, [role=dialog]")) return;
      if (element.closest("button") && !element.closest("[data-task-title]")) return;
      cleanup.current?.();
      const row = event.currentTarget;
      const forbidden = new Set(taskTreeIds(tasks, [id]));
      const startX = event.clientX, startY = event.clientY;
      let active = false;
      type Target = { element: HTMLElement; parentId: number | null; categoryId?: number | null };
      let target: Target | null = null;
      const previousCursor = document.body.style.cursor;
      const previousSelect = document.body.style.userSelect;
      const targetAt = (x: number, y: number): Target | null => {
        const hit = document.elementFromPoint(x, y);
        const found = hit?.closest<HTMLElement>("[data-board-task]") ?? null;
        if (found) {
          const to = Number(found.dataset.boardTask);
          const task = tasks.find((t) => t.id === to);
          return task && (task.subjectId !== null) === (mode === "college") && !forbidden.has(to) ? { element: found, parentId: to } : null;
        }
        const group = hit?.closest<HTMLElement>("[data-board-root]");
        if (!group) return null;
        if ((group.dataset.nestingScope === "college") !== (mode === "college")) return null;
        const categoryId = group.dataset.boardRoot === "none" ? null : Number(group.dataset.boardRoot);
        const source = tasks.find((t) => t.id === id);
        if (source?.parentId === null && (mode === "college" ? source.subjectId : source.categoryId) === categoryId) return null;
        return { element: group, parentId: null, categoryId };
      };
      const clean = () => {
        target?.element.removeAttribute("data-nesting-target");
        row.removeAttribute("data-nesting-dragging");
        document.body.style.cursor = previousCursor;
        document.body.style.userSelect = previousSelect;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        window.removeEventListener("keydown", key);
        if (row.hasPointerCapture(event.pointerId)) row.releasePointerCapture(event.pointerId);
        cleanup.current = null;
      };
      const move = (e: PointerEvent) => {
        if (!active && Math.hypot(e.clientX - startX, e.clientY - startY) < 8) return;
        active = true;
        e.preventDefault();
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
        row.setAttribute("data-nesting-dragging", "true");
        if (!row.hasPointerCapture(event.pointerId)) row.setPointerCapture(event.pointerId);
        const next = targetAt(e.clientX, e.clientY);
        if (target?.element !== next?.element) {
          target?.element.removeAttribute("data-nesting-target");
          target = next;
          target?.element.setAttribute("data-nesting-target", "true");
        }
      };
      const up = (e: PointerEvent) => {
        const to = active ? targetAt(e.clientX, e.clientY) : null;
        if (active) suppressUntil.current = performance.now() + 350;
        clean();
        if (to) onDrop(id, to.parentId, to.categoryId);
      };
      const cancel = () => { if (active) suppressUntil.current = performance.now() + 350; clean(); };
      const key = (e: KeyboardEvent) => { if (e.key === "Escape") cancel(); };
      window.addEventListener("pointermove", move, { passive: false });
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("keydown", key);
      cleanup.current = clean;
    },
  });
}