import { useState } from "react";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

type DragState = { from: number; to: number; dy: number; height: number };

/**
 * Pointer-based row reordering (works with mouse and touch).
 * `ids` is the current order of the group; `onReorder` gets the new order.
 */
export function useReorderRows(ids: number[], onReorder: (ids: number[]) => void) {
  const [drag, setDrag] = useState<DragState | null>(null);

  const start = (index: number) => (event: React.PointerEvent) => {
    if (ids.length < 2) return;
    event.preventDefault();
    const row = (event.currentTarget as HTMLElement).closest(
      "[data-reorder-row]",
    ) as HTMLElement | null;
    const height = row?.offsetHeight || 36;
    const startY = event.clientY;

    const targetOf = (clientY: number) =>
      Math.min(
        ids.length - 1,
        Math.max(0, index + Math.round((clientY - startY) / height)),
      );

    setDrag({ from: index, to: index, dy: 0, height });

    const move = (e: PointerEvent) => {
      setDrag({ from: index, to: targetOf(e.clientY), dy: e.clientY - startY, height });
    };
    const up = (e: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const to = targetOf(e.clientY);
      setDrag(null);
      if (to === index) return;
      const next = [...ids];
      const [moved] = next.splice(index, 1);
      next.splice(to, 0, moved);
      onReorder(next);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /** Live preview transform for the row at `index` while dragging. */
  const rowStyle = (index: number): React.CSSProperties => {
    if (!drag) return {};
    if (index === drag.from)
      return {
        transform: `translateY(${drag.dy}px)`,
        position: "relative",
        zIndex: 20,
        opacity: 0.95,
      };
    const { from, to, height } = drag;
    if (to > from && index > from && index <= to)
      return { transform: `translateY(${-height}px)` };
    if (to < from && index >= to && index < from)
      return { transform: `translateY(${height}px)` };
    return {};
  };

  return { drag, start, rowStyle };
}

/** Six-dot handle: press and drag to move a row. */
export function GripHandle({
  onPointerDown,
  active,
  disabled,
}: {
  onPointerDown: (event: React.PointerEvent) => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onPointerDown={disabled ? undefined : onPointerDown}
      title={disabled ? "Add another row to reorder" : "Drag to reorder"}
      aria-label="Drag to reorder"
      className={cn(
        "grid h-6 w-5 touch-none place-items-center rounded transition-colors",
        disabled
          ? "cursor-default text-muted-foreground/25"
          : "cursor-grab text-muted-foreground/60 hover:bg-white/70 hover:text-foreground active:cursor-grabbing",
        active && "bg-white/80 text-foreground",
      )}
    >
      <GripVertical className="size-4" />
    </button>
  );
}
