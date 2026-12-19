import { useRef, useState, type ComponentProps } from "react";
import type { TagRecord } from "../queries/tags";

const ORDER_KEY = "claras-space.my-day.tag-order";

function readOrder(): number[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(ORDER_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter(Number.isSafeInteger) : [];
  } catch {
    return [];
  }
}

function tagAt(x: number, y: number) {
  const id = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-week-tag]")?.dataset.weekTag;
  return id === undefined ? null : Number(id);
}

type NameEvents = Pick<ComponentProps<"button">,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" |
  "onLostPointerCapture" | "onClick" | "onKeyDown" | "aria-keyshortcuts"
>;

export function useTagOrder(tags: TagRecord[]) {
  const [order, setOrder] = useState(readOrder);
  const [drag, setDrag] = useState<{ id: number; target: number | null } | null>(null);
  const gesture = useRef<{ id: number; pointer: number; x: number; y: number; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const rank = new Map(order.map((id, index) => [id, index]));
  const sorted = [...tags].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) || 0);

  const move = (id: number, target: number | null) => {
    if (id === target || target === null) return;
    const next = sorted.map((tag) => tag.id);
    const from = next.indexOf(id);
    const to = next.indexOf(target);
    if (from < 0 || to < 0) return;
    next.splice(from, 1);
    next.splice(to, 0, id);
    setOrder(next);
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(next));
    } catch {
      // Reordering still works for the current visit when storage is unavailable.
    }
  };

  const cancel = () => {
    if (!gesture.current) return;
    gesture.current = null;
    setDrag(null);
  };

  const nameEvents = (id: number, onEdit: () => void): NameEvents => ({
    "aria-keyshortcuts": "Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown",
    onPointerDown: (event) => {
      if (!event.isPrimary || event.button !== 0 || tags.length < 2) return;
      suppressClick.current = false;
      gesture.current = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, active: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      const start = gesture.current;
      if (!start || start.pointer !== event.pointerId) return;
      if (!start.active && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 7) return;
      start.active = true;
      suppressClick.current = true;
      const target = tagAt(event.clientX, event.clientY);
      setDrag((current) => current?.id === id && current.target === target ? current : { id, target });
    },
    onPointerUp: (event) => {
      const start = gesture.current;
      if (!start || start.pointer !== event.pointerId) return;
      if (start.active) move(start.id, tagAt(event.clientX, event.clientY));
      cancel();
    },
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
    onClick: (event) => {
      if (event.detail > 0 && suppressClick.current) {
        suppressClick.current = false;
        return;
      }
      onEdit();
    },
    onKeyDown: (event) => {
      if (event.key === "Escape" && gesture.current) {
        cancel();
        return;
      }
      if (!event.altKey) return;
      const offset = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1
        : event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : 0;
      if (!offset) return;
      event.preventDefault();
      move(id, sorted[sorted.findIndex((tag) => tag.id === id) + offset]?.id ?? null);
    },
  });

  return { sorted, drag, nameEvents };
}
