import { useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "./ui/popover";
import { PASTELS, pastel } from "../lib/palette";
import {
  useCreateTag,
  useDeleteTag,
  useUpdateTag,
  type TagRecord,
} from "../queries/tags";

/** Colour picker row shared by the editor and the "new tag" popover. */
function Swatches({
  value,
  onPick,
}: {
  value: string;
  onPick: (color: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {PASTELS.map((p) => (
        <button
          key={p.key}
          type="button"
          onClick={() => onPick(p.key)}
          title={p.label}
          className={cn(
            "grid size-6 place-items-center rounded-full border transition-transform hover:scale-110",
            value === p.key && "ring-2 ring-foreground/40",
          )}
          style={{ backgroundColor: p.solid, borderColor: p.border }}
        >
          {value === p.key && (
            <Check className="size-3 stroke-[3] text-white" />
          )}
        </button>
      ))}
    </div>
  );
}

/** Rename, recolour or delete one tag. Deleting only frees its items. */
export function TagSettings({
  tag,
  onClose,
}: {
  tag: TagRecord | null;
  onClose: () => void;
}) {
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();
  const [name, setName] = useState(tag?.name ?? "");
  const [confirm, setConfirm] = useState(false);

  if (!tag) return null;
  const tone = pastel(tag.color);

  const save = () => {
    const next = name.trim();
    if (next && next !== tag.name) updateTag.mutate({ id: tag.id, name: next });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-black/25 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-border bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-2">
          <span
            className="size-3 rounded-full"
            style={{ backgroundColor: tone.solid }}
          />
          <h3 className="font-display flex-1 text-base font-extrabold">
            Tag settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>

        <label className="mb-1 block text-[0.65rem] font-bold tracking-wide text-muted-foreground uppercase">
          Name
        </label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          aria-label="Tag name"
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold focus:border-primary/50"
        />

        <label className="mb-1.5 block text-[0.65rem] font-bold tracking-wide text-muted-foreground uppercase">
          Colour
        </label>
        <div className="mb-4">
          <Swatches
            value={tag.color}
            onPick={(color) => updateTag.mutate({ id: tag.id, color })}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          {confirm ? (
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  deleteTag.mutate({ id: tag.id });
                  onClose();
                }}
                className="rounded-xl bg-destructive px-2.5 py-1.5 text-xs font-bold text-white"
              >
                Delete tag
              </button>
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="rounded-xl px-2 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                Keep it
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirm(true)}
              title="Delete this tag — the tasks inside stay"
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-destructive/80 hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-3.5" /> Delete
            </button>
          )}
          <button
            type="button"
            onClick={save}
            className="rounded-xl bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small "+ Tag" button that creates a new, empty tag box. */
export function NewTagButton() {
  const createTag = useCreateTag();
  const [name, setName] = useState("");
  const [color, setColor] = useState(PASTELS[5].key);

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          title="Add a tag box"
          className="flex items-center gap-1 rounded-full border border-dashed border-border bg-white px-2.5 py-1 text-[0.65rem] font-bold text-muted-foreground hover:border-primary/40 hover:text-foreground"
        >
          <Plus className="size-3" /> Tag
        </button>
      )}
    >
      {({ close }) => (
        <div className="w-56">
          <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
            New tag
          </div>
          <input
            value={name}
            autoFocus
            placeholder="Tag name…"
            aria-label="New tag name"
            onChange={(e) => setName(e.target.value)}
            className="mb-2 w-full rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/50"
          />
          <div className="mb-2">
            <Swatches value={color} onPick={setColor} />
          </div>
          <button
            type="button"
            onClick={() => {
              const clean = name.trim();
              if (!clean) return;
              createTag.mutate({ name: clean, color });
              setName("");
              close();
            }}
            className="w-full rounded-xl bg-primary py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Add tag
          </button>
        </div>
      )}
    </Popover>
  );
}
