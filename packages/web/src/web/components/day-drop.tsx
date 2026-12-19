import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ChevronDown,
  GripVertical,
  Pause,
  Play,
  Repeat,
  Star,
  Trash2,
  Waves,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { StarKind } from "../queries/star";
import { pastel } from "../lib/palette";
import type { TagRecord } from "../queries/tags";

export type DragItem = { kind: StarKind; id: number; label: string; fromFlow?: boolean };

/**
 * Drop zone keys: "star" for the star slot, "flow" for the Flow queue,
 * `tag:<id>` for a tag box.
 */
export type ZoneKey = string;

type DragState = { item: DragItem; x: number; y: number; over: ZoneKey | null };

/**
 * Drag-and-drop for My Day: grab a task or routine by its handle and drop it
 * on the star slot or on any tag box. Pointer events (not HTML5 drag) so it
 * works the same on a phone as on a laptop.
 */
export function useDayDrop(onDrop: (zone: ZoneKey, item: DragItem) => void) {
  const zones = useRef(new Map<ZoneKey, HTMLElement>());
  const [drag, setDrag] = useState<DragState | null>(null);

  /** ref callback for a drop zone element. */
  const register = (key: ZoneKey) => (el: HTMLDivElement | null) => {
    if (el) zones.current.set(key, el);
    else zones.current.delete(key);
  };

  const zoneAt = (x: number, y: number): ZoneKey | null => {
    for (const [key, el] of zones.current) {
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
        return key;
    }
    return null;
  };

  const start = (item: DragItem, event: ReactPointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setDrag({ item, x: event.clientX, y: event.clientY, over: null });

    const move = (e: PointerEvent) => {
      setDrag({
        item,
        x: e.clientX,
        y: e.clientY,
        over: zoneAt(e.clientX, e.clientY),
      });
    };
    const finish = (e: PointerEvent, dropped: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      const zone = dropped ? zoneAt(e.clientX, e.clientY) : null;
      if (zone) onDrop(zone, item);
      setDrag(null);
    };
    const up = (e: PointerEvent) => finish(e, true);
    const cancel = (e: PointerEvent) => finish(e, false);

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  };

  return { register, drag, start, dragging: drag !== null };
}

/** The handle you grab to drag a card onto the star or a tag. */
export function DragGrip({
  onPointerDown,
  tint,
}: {
  onPointerDown: (event: ReactPointerEvent) => void;
  tint?: string;
}) {
  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onClick={(e) => e.preventDefault()}
      title="Drag me onto the star or a tag"
      aria-label="Drag to star or tag"
      className="grid size-5 shrink-0 cursor-grab touch-none place-items-center rounded-md opacity-50 hover:bg-white/70 hover:opacity-100"
      style={{ color: tint }}
    >
      <GripVertical className="size-3" />
    </button>
  );
}

/** The star slot — one item at a time, always first in My Day. */
export function StarZone({
  register,
  armed,
  over,
  filled,
  onClear,
  children,
}: {
  register: (el: HTMLDivElement | null) => void;
  /** Something is being dragged right now. */
  armed: boolean;
  over: boolean;
  filled: boolean;
  onClear: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div
      ref={register}
      className={cn(
        "mb-2 flex items-center gap-2 rounded-2xl border-2 border-dashed px-2.5 py-2 transition-colors",
        filled
          ? "border-solid border-amber-300 bg-amber-50/80"
          : "border-border bg-white/60",
        armed && "border-amber-400 bg-amber-50/60",
        over && "border-amber-500 bg-amber-100 ring-2 ring-amber-300",
      )}
    >
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-xl",
          filled || over
            ? "bg-amber-400 text-white"
            : "bg-muted text-muted-foreground",
        )}
      >
        <Star className={cn("size-4", (filled || over) && "fill-current")} />
      </span>

      {filled ? (
        <div className="min-w-0 flex-1">{children}</div>
      ) : (
        <p className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground">
          {armed
            ? "Drop it here to star it"
            : "Drag a task or routine here — the starred one always sits first."}
        </p>
      )}

      {filled && (
        <button
          type="button"
          onClick={onClear}
          title="Remove the star"
          aria-label="Remove the star"
          className="grid size-6 shrink-0 place-items-center rounded-lg text-amber-700/70 hover:bg-white hover:text-amber-800"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/**
 * The Flow box — a queue of tasks lined up to be done one at a time. Drop tasks
 * in, press Run, and the first one takes the star; finishing it passes the star
 * to the next in line, all by itself, until the queue is empty.
 */
export function FlowZone({
  register,
  armed,
  over,
  running,
  count,
  onRun,
  onStop,
  onClear,
  children,
}: {
  register: (el: HTMLDivElement | null) => void;
  armed: boolean;
  over: boolean;
  running: boolean;
  count: number;
  onRun: () => void;
  onStop: () => void;
  onClear: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div
      ref={register}
      data-flow-zone
      className={cn(
        "mb-3 rounded-2xl border-2 border-dashed p-2.5 transition-colors",
        count > 0
          ? "border-solid border-sky-300 bg-sky-50/70"
          : "border-border bg-white/60",
        armed && "border-sky-400 bg-sky-50/60",
        over && "border-sky-500 bg-sky-100 ring-2 ring-sky-300",
      )}
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-xl",
            count > 0 || over
              ? "bg-sky-400 text-white"
              : "bg-muted text-muted-foreground",
          )}
        >
          <Waves className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-tight font-extrabold text-sky-900">
            Flow
          </p>
          <p className="text-[0.65rem] leading-tight font-semibold text-muted-foreground">
            {count === 0
              ? armed
                ? "Drop it here to queue it"
                : "Drag tasks or routines in, then Run — they take the star one by one."
              : running
                ? `Running · ${count} in the queue`
                : `${count} queued · press Run to start`}
          </p>
        </div>

        {running ? (
          <button
            type="button"
            onClick={onStop}
            title="Stop handing the star down"
            className="flex items-center gap-1 rounded-full border border-sky-300 bg-white px-2.5 py-1 text-[0.65rem] font-bold text-sky-800 hover:bg-sky-50"
          >
            <Pause className="size-3" /> Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={onRun}
            disabled={count === 0}
            title="Star the first task in the queue"
            className="flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-1 text-[0.65rem] font-bold text-white hover:bg-sky-600 disabled:opacity-40"
          >
            <Play className="size-3 fill-current" /> Run
          </button>
        )}
        {count > 0 && (
          <button
            type="button"
            onClick={onClear}
            title="Empty the queue"
            aria-label="Empty the Flow queue"
            className="grid size-6 shrink-0 place-items-center rounded-lg text-sky-700/70 hover:bg-white hover:text-sky-900"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
      </div>

      {count > 0 && <div className="flex flex-col gap-1">{children}</div>}
    </div>
  );
}

/** One task or routine waiting in the Flow queue, numbered by its place. */
export function FlowRow({
  position,
  title,
  context,
  note,
  action,
  routine = false,
  current,
  onMove,
  onGrab,
  onRemove,
  onOpen,
}: {
  position: number;
  title: string;
  context?: ReactNode;
  /** Small trailing context — subject, category, or a routine's cadence. */
  note?: ReactNode;
  /** Independent quick action, never nested inside the title button. */
  action?: ReactNode;
  /** A routine rather than a task — gets a repeat icon. */
  routine?: boolean;
  /** This one holds the star right now. */
  current: boolean;
  onMove: (targetIndex: number) => void;
  /** The same handle can also drag a task out of Flow to a My Day tag. */
  onGrab?: (event: ReactPointerEvent) => void;
  onRemove: () => void;
  /** Opens the task editor; routines have none here. */
  onOpen?: () => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);
  const targetIndex = useRef(position - 1);
  const [offset, setOffset] = useState<number | null>(null);
  const insideFlow = (x: number, y: number) => {
    const rect = rowRef.current?.closest("[data-flow-zone]")?.getBoundingClientRect();
    return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  };
  const clearTargets = () => {
    rowRef.current?.parentElement?.querySelectorAll("[data-flow-row]").forEach((row) => row.removeAttribute("data-drop-target"));
  };
  const finishDrag = (save: boolean) => {
    if (startY.current === null) return;
    startY.current = null;
    setOffset(null);
    clearTargets();
    if (save && targetIndex.current !== position - 1) onMove(targetIndex.current);
  };
  return (
    <div
      ref={rowRef}
      data-flow-row
      style={offset !== null ? { transform: `translateY(${offset}px)`, position: "relative", zIndex: 10, opacity: 0.85 } : undefined}
      className={cn(
        "flex items-center gap-1.5 rounded-xl border bg-white/80 px-1.5 py-1 data-[drop-target]:ring-2 data-[drop-target]:ring-sky-400",
        current ? "border-amber-300 bg-amber-50/80" : "border-sky-200/70",
        offset !== null && "!bg-white shadow-md",
      )}
    >
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-lg text-[0.6rem] font-bold",
          current ? "bg-amber-400 text-white" : "bg-sky-100 text-sky-800",
        )}
      >
        {current ? <Star className="size-3 fill-current" /> : position}
      </span>
      <button
        type="button"
        onClick={onOpen}
        disabled={!onOpen}
        className="min-w-0 flex-1 text-left text-xs font-bold break-words enabled:hover:underline"
      >
        {context}
        {routine && (
          <Repeat className="mr-1 inline size-3 align-[-2px] text-sky-700/70" />
        )}
        {title}
        {note && (
          <span className="mt-0.5 block text-[0.6rem] font-semibold text-muted-foreground">
            {note}
          </span>
        )}
      </button>
      {action}
      <button
        type="button"
        title={onGrab ? "Drag to reorder or move to a tag" : "Drag to reorder"}
        aria-label={`Reorder ${title}`}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          startY.current = event.clientY;
          targetIndex.current = position - 1;
          setOffset(0);
          onGrab?.(event);
        }}
        onPointerMove={(event) => {
          if (startY.current === null) return;
          setOffset(event.clientY - startY.current);
          if (!insideFlow(event.clientX, event.clientY)) {
            clearTargets();
            return;
          }
          const rows = Array.from(rowRef.current?.parentElement?.querySelectorAll<HTMLElement>("[data-flow-row]") ?? []);
          let nearest = position - 1;
          let distance = Infinity;
          rows.forEach((row, index) => {
            const rect = row.getBoundingClientRect();
            const center = rect.top + rect.height / 2 - (row === rowRef.current ? event.clientY - startY.current! : 0);
            if (Math.abs(event.clientY - center) < distance) { distance = Math.abs(event.clientY - center); nearest = index; }
          });
          clearTargets();
          targetIndex.current = nearest;
          if (nearest !== position - 1) rows[nearest]?.setAttribute("data-drop-target", "true");
        }}
        onPointerUp={(event) => finishDrag(insideFlow(event.clientX, event.clientY))}
        onPointerCancel={() => finishDrag(false)}
        onLostPointerCapture={() => finishDrag(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            onMove(position - 1 + (event.key === "ArrowUp" ? -1 : 1));
          }
        }}
        className="grid size-5 shrink-0 touch-none cursor-grab place-items-center rounded-md text-sky-700/70 hover:bg-sky-100 active:cursor-grabbing"
      >
        <GripVertical className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        title="Take it out of the queue"
        aria-label="Remove from the Flow queue"
        className="grid size-5 shrink-0 place-items-center rounded-md text-sky-700/70 hover:bg-white hover:text-sky-900"
      >
        <X className="size-3" />
      </button>
    </div>
  );
}

const TAG_OPEN_KEY = "claras-space.tag-open";

/** Remembers, per tag, whether its box is expanded. Missing = open. */
function readTagOpen(id: number): boolean {
  try {
    const raw = localStorage.getItem(`${TAG_OPEN_KEY}.${id}`);
    return raw !== "0";
  } catch {
    return true;
  }
}

function writeTagOpen(id: number, open: boolean) {
  try {
    localStorage.setItem(`${TAG_OPEN_KEY}.${id}`, open ? "1" : "0");
  } catch {
    /* private mode — the box just reopens next visit */
  }
}

/**
 * A tag box: drop tasks and routines in it and they live there until you drag
 * them somewhere else. Unlike the star, a tag holds as many items as you like.
 * The box collapses to its header so a long list can be hidden; it starts open.
 */
export function TagZone({
  tag,
  register,
  armed,
  over,
  count,
  nameEvents,
  canReorder,
  reordering,
  reorderTarget,
  children,
}: {
  tag: TagRecord;
  register: (el: HTMLDivElement | null) => void;
  armed: boolean;
  over: boolean;
  count: number;
  nameEvents: ComponentProps<"button">;
  canReorder: boolean;
  reordering: boolean;
  reorderTarget: boolean;
  children?: React.ReactNode;
}) {
  const tone = pastel(tag.color);
  const [open, setOpen] = useState(() => readTagOpen(tag.id));
  // Dragging something over a closed box opens it, so what lands there is
  // visible instead of vanishing behind a collapsed header.
  useEffect(() => {
    if (over && !open) {
      setOpen(true);
      writeTagOpen(tag.id, true);
    }
  }, [over, open, tag.id]);
  const toggle = () => {
    setOpen((v) => {
      writeTagOpen(tag.id, !v);
      return !v;
    });
  };
  return (
    <div
      ref={register}
      data-week-tag={tag.id}
      data-tag-reorder-target={reorderTarget || undefined}
      className={cn(
        "flex flex-col gap-1.5 rounded-2xl border-2 border-dashed p-2 transition-colors",
        armed && "border-solid",
        over && "ring-2",
        reordering && "opacity-60",
        reorderTarget && "ring-2 ring-inset",
      )}
      style={{
        backgroundColor: over ? tone.solid : tone.bg,
        borderColor: over || armed || reorderTarget ? tone.ink : tone.border,
        ...(reorderTarget ? { "--tw-ring-color": tone.ink } : {}),
      }}
    >
      <div className="flex items-center gap-1.5">
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: tone.solid }}
        />
        <button
          type="button"
          {...nameEvents}
          title={canReorder ? "Drag to reorder · Click for settings" : "Rename, recolour or delete this tag"}
          className={cn(
            "min-w-0 flex-1 truncate text-left text-xs font-extrabold hover:underline",
            canReorder && "cursor-grab touch-none select-none active:cursor-grabbing",
          )}
          style={{ color: tone.ink }}
        >
          {tag.name}
        </button>
        <span
          className="rounded-full bg-white/70 px-1.5 text-[0.6rem] font-bold"
          style={{ color: tone.ink }}
        >
          {count}
        </span>
        <button
          type="button"
          onClick={toggle}
          title={open ? "Hide these tasks" : "Show these tasks"}
          aria-label={open ? "Collapse tag" : "Expand tag"}
          aria-expanded={open}
          className="grid size-5 shrink-0 place-items-center rounded-md hover:bg-white/70"
          style={{ color: tone.ink }}
        >
          <ChevronDown
            className={cn(
              "size-3.5 transition-transform",
              !open && "-rotate-90",
            )}
          />
        </button>
      </div>

      {!open ? null : count === 0 ? (
        <p
          className="px-0.5 pb-1 text-[0.65rem] font-semibold opacity-60"
          style={{ color: tone.ink }}
        >
          {armed ? "Drop it here" : "Empty — drag something in."}
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">{children}</div>
      )}
    </div>
  );
}

/** Label chip that follows the pointer while dragging. */
export function DragGhost({ drag }: { drag: DragState | null }) {
  if (!drag) return null;
  return (
    <div
      className="pointer-events-none fixed z-[80] max-w-[14rem] truncate rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-800 shadow-lg"
      style={{ left: drag.x + 12, top: drag.y + 12 }}
    >
      <Star className="mr-1 inline size-3 fill-amber-400 text-amber-500" />
      {drag.item.label}
    </div>
  );
}
