import { useEffect, useRef, useState } from "react";
import {
  Check,
  GripVertical,
  Loader2,
  Palette,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PASTELS, pastel } from "../lib/palette";
import {
  useCreateCategory,
  useDeleteCategory,
  useReorderCategories,
  useUpdateCategory,
} from "../queries/categories";
import type { Category } from "../../api/database/schema";

interface ManageCategoriesProps {
  categories: Category[];
  counts: Map<number, number>;
  open: boolean;
  onClose: () => void;
}

export function ManageCategories({
  categories,
  counts,
  open,
  onClose,
}: ManageCategoriesProps) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const remove = useDeleteCategory();
  const reorder = useReorderCategories();

  const [name, setName] = useState("");
  const [color, setColor] = useState(PASTELS[0].key);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const dragIdRef = useRef<number | null>(null);

  const dropOn = (targetId: number) => {
    const from = dragIdRef.current;
    setDragId(null);
    setOverId(null);
    dragIdRef.current = null;
    if (from == null || from === targetId) return;
    const ids = categories.map((c) => c.id);
    const fromIndex = ids.indexOf(from);
    const toIndex = ids.indexOf(targetId);
    if (fromIndex === -1 || toIndex === -1) return;
    ids.splice(fromIndex, 1);
    ids.splice(toIndex, 0, from);
    reorder.mutate({ ids });
  };

  useEffect(() => {
    if (!open) {
      setName("");
      setConfirmId(null);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const usedColors = new Set(categories.map((c) => c.color));
  const submit = () => {
    const clean = name.trim();
    if (!clean) return;
    create.mutate({ name: clean, color });
    setName("");
    const free = PASTELS.find((p) => !usedColors.has(p.key) && p.key !== color);
    if (free) setColor(free.key);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/25 p-3 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92svh] w-full max-w-xl animate-pop-in flex-col overflow-hidden rounded-3xl border border-border bg-card card-soft sm:max-h-[86svh]">
        <div className="flex shrink-0 items-center gap-2 border-b border-border/70 px-5 py-3.5">
          <Palette className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">Themes</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
            {categories.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        <div className="flex flex-col gap-2">
          {categories.map((c) => (
            <CategoryRow
              key={c.id}
              category={c}
              count={counts.get(c.id) ?? 0}
              dragging={dragId === c.id}
              dropTarget={overId === c.id && dragId !== c.id}
              onDragStart={() => {
                dragIdRef.current = c.id;
                setDragId(c.id);
              }}
              onDragEnd={() => {
                dragIdRef.current = null;
                setDragId(null);
                setOverId(null);
              }}
              onDragOver={() => setOverId(c.id)}
              onDrop={() => dropOn(c.id)}
              confirming={confirmId === c.id}
              onConfirm={() => setConfirmId(c.id)}
              onCancelConfirm={() => setConfirmId(null)}
              onRename={(value) => update.mutate({ id: c.id, name: value })}
              onRecolor={(value) => update.mutate({ id: c.id, color: value })}
              onDelete={() => {
                remove.mutate({ id: c.id });
                setConfirmId(null);
              }}
            />
          ))}
          {categories.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No themes yet. Add one below.
            </p>
          )}
        </div>
        </div>

        <div className="shrink-0 border-t border-border/70 bg-card px-5 pt-3 pb-4">
        <div className="rounded-2xl border border-dashed border-border p-3">
          <div className="mb-2 text-xs font-bold text-muted-foreground uppercase">
            New theme
          </div>
          <div className="flex gap-2">
            <input
              value={name}
              placeholder="e.g. Lomba"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 text-sm focus:border-primary/60"
            />
            <button
              type="button"
              onClick={submit}
              disabled={create.isPending || !name.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {create.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Add
            </button>
          </div>
          <div className="mt-2.5">
            <ColorRow value={color} onChange={setColor} />
          </div>
        </div>

        <p className="mt-2.5 text-xs text-muted-foreground">
          Drag the dotted handle to reorder themes — the Board follows this order.
          Deleting a theme keeps its tasks — they move to “No theme”.
        </p>
        </div>
      </div>
    </div>
  );
}

function ColorRow({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {PASTELS.map((p) => (
        <button
          key={p.key}
          type="button"
          title={p.label}
          onClick={() => onChange(p.key)}
          className={cn(
            "grid size-6 place-items-center rounded-full border transition-transform hover:scale-110",
            value === p.key ? "ring-2 ring-foreground/40 ring-offset-1" : "",
          )}
          style={{ backgroundColor: p.bg, borderColor: p.border }}
        >
          {value === p.key && <Check className="size-3" style={{ color: p.ink }} />}
        </button>
      ))}
    </div>
  );
}

function CategoryRow({
  category,
  count,
  dragging,
  dropTarget,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  confirming,
  onConfirm,
  onCancelConfirm,
  onRename,
  onRecolor,
  onDelete,
}: {
  category: Category;
  count: number;
  dragging: boolean;
  dropTarget: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  confirming: boolean;
  onConfirm: () => void;
  onCancelConfirm: () => void;
  onRename: (value: string) => void;
  onRecolor: (value: string) => void;
  onDelete: () => void;
}) {
  const tone = pastel(category.color);
  const [name, setName] = useState(category.name);
  const [showColors, setShowColors] = useState(false);
  const [grabbed, setGrabbed] = useState(false);

  useEffect(() => setName(category.name), [category.name]);

  const commit = () => {
    const clean = name.trim();
    if (clean && clean !== category.name) onRename(clean);
    else setName(category.name);
  };

  return (
    <div
      draggable={grabbed}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(category.id));
        onDragStart();
      }}
      onDragEnd={() => {
        setGrabbed(false);
        onDragEnd();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragOver();
      }}
      onDrop={(e) => {
        e.preventDefault();
        setGrabbed(false);
        onDrop();
      }}
      className={cn(
        "rounded-2xl border p-2.5 transition-all",
        dragging && "opacity-50",
        dropTarget && "ring-2 ring-primary/70 ring-offset-1",
      )}
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <div className="flex items-center gap-2">
        <span
          onMouseDown={() => setGrabbed(true)}
          onTouchStart={() => setGrabbed(true)}
          onMouseUp={() => setGrabbed(false)}
          title="Drag to reorder"
          aria-label="Drag to reorder theme"
          className="grid size-6 shrink-0 cursor-grab place-items-center rounded-md hover:bg-white/70 active:cursor-grabbing"
          style={{ color: tone.ink }}
        >
          <GripVertical className="size-4" />
        </span>
        <button
          type="button"
          onClick={() => setShowColors((v) => !v)}
          title="Change color"
          className="size-5 shrink-0 rounded-full border border-black/10 transition-transform hover:scale-110"
          style={{ backgroundColor: tone.solid }}
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="min-w-0 flex-1 rounded-lg bg-white/60 px-2 py-1 text-sm font-semibold focus:bg-white"
          style={{ color: tone.ink }}
        />
        <span className="text-xs font-semibold" style={{ color: tone.ink }}>
          {count} task{count === 1 ? "" : "s"}
        </span>
        {confirming ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg bg-destructive px-2 py-1 text-xs font-bold text-white"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={onCancelConfirm}
              className="rounded-lg bg-white/70 px-2 py-1 text-xs font-semibold"
              style={{ color: tone.ink }}
            >
              No
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onConfirm}
            title="Delete theme"
            className="grid size-7 place-items-center rounded-lg text-destructive hover:bg-white/70"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
      </div>
      {showColors && (
        <div className="mt-2 border-t border-black/5 pt-2">
          <ColorRow
            value={category.color}
            onChange={(v) => {
              onRecolor(v);
              setShowColors(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
