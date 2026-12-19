import { useState, type CSSProperties, type PointerEvent } from "react";
import { GripHandle, useReorderRows } from "./reorder-rows";
import {
  Check,
  ChevronDown,
  Copy,
  Code2,
  ExternalLink,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { copyText } from "./bubble-editor";
import { openHtmlPreview } from "../lib/html-preview";
import type { HtmlCodeRecord } from "../queries/html-codes";
import type { Subject } from "../../api/database/schema";

const GRID = "grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,2fr)_6.5rem] gap-2";

export function HtmlCodeGroup({
  subject,
  items,
  onOpen,
  onNew,
  onRename,
  onDelete,
  onReorder,
}: {
  subject: Subject | null;
  items: HtmlCodeRecord[];
  onOpen: (code: HtmlCodeRecord) => void;
  onNew: () => void;
  onRename: (patch: { id: number; name: string }) => void;
  onDelete: (id: number) => void;
  onReorder: (ids: number[]) => void;
}) {
  const reorder = useReorderRows(items.map((item) => item.id), onReorder);
  const tone = pastel(subject?.color ?? "gray");
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section
      id={subject ? `subject-${subject.id}` : undefined}
      className="animate-rise-in scroll-mt-24 rounded-3xl border card-soft"
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <header className="flex items-center gap-3 px-4 pt-3.5 pb-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="grid size-6 place-items-center rounded-lg transition-transform hover:bg-white/60"
          style={{ color: tone.ink }}
          aria-label={collapsed ? "Expand" : "Collapse"}
        >
          <ChevronDown
            className={cn(
              "size-4 transition-transform",
              collapsed && "-rotate-90",
            )}
          />
        </button>

        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: tone.solid }}
        />

        <h2
          className="font-display text-lg font-extrabold"
          style={{ color: tone.ink }}
        >
          {subject?.name ?? "No subject"}
        </h2>

        <span
          className="flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[0.7rem] font-bold"
          style={{ color: tone.ink }}
        >
          <Code2 className="size-3" />
          {items.length}
        </span>

        <button
          type="button"
          onClick={onNew}
          className="ml-auto flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-1 text-[0.7rem] font-bold hover:bg-white"
          style={{ color: tone.ink }}
        >
          <Plus className="size-3.5" /> New HTML code
        </button>
      </header>

      {!collapsed && items.length === 0 && (
        <p className="px-4 pb-3 text-xs text-muted-foreground">
          No HTML codes here yet.
        </p>
      )}

      {!collapsed && items.length > 0 && (
        <div className="px-3 pb-3">
          <div className="overflow-hidden rounded-2xl bg-white/55">
            <div
              className={cn(
                GRID,
                "items-center border-b border-black/[0.06] px-3 py-2 text-[0.65rem] font-bold tracking-wide uppercase",
              )}
              style={{ color: tone.ink }}
            >
              <span />
              <span>Name</span>
              <span>HTML</span>
              <span />
            </div>

            {items.map((item, index) => (
              <HtmlCodeRow
                key={item.id}
                item={item}
                onGrab={reorder.start(index)}
                dragging={reorder.drag?.from === index}
                style={reorder.rowStyle(index)}
                dragDisabled={items.length < 2}
                ink={tone.ink}
                onOpen={() => onOpen(item)}
                onRename={onRename}
                onDelete={() => onDelete(item.id)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function HtmlCodeRow({
  item,
  ink,
  onOpen,
  onRename,
  onDelete,
  onGrab,
  dragging,
  style,
  dragDisabled,
}: {
  item: HtmlCodeRecord;
  ink: string;
  onOpen: () => void;
  onRename: (patch: { id: number; name: string }) => void;
  onDelete: () => void;
  onGrab: (event: PointerEvent) => void;
  dragging: boolean;
  style: CSSProperties;
  dragDisabled: boolean;
}) {
  const [name, setName] = useState(item.name);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);

  const commitName = () => {
    const clean = name.trim();
    if (clean && clean !== item.name) onRename({ id: item.id, name: clean });
    else setName(item.name);
  };

  const rows = item.html.split("\n");
  const lines = rows.length;
  /** First line with actual content — keeps the row a single tidy line. */
  const preview = rows.find((r) => r.trim() !== "")?.trim() ?? "";

  return (
    <div
      data-reorder-row
      style={style}
      className={cn(
        GRID,
        "items-center border-b border-black/[0.045] bg-transparent px-3 py-1.5 last:border-0",
        dragging ? "rounded-xl border-0 bg-white shadow-lg" : "transition-transform duration-150",
      )}
    >
      <GripHandle onPointerDown={onGrab} active={dragging} disabled={dragDisabled} />
      <input
        aria-label="Code name"
        maxLength={200}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="min-w-0 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold hover:bg-white/70 focus:border-primary/40 focus:bg-white"
        style={{ color: ink }}
      />

      <button
        type="button"
        onClick={onOpen}
        title="Open full HTML code"
        className="flex min-w-0 items-center gap-2 rounded-lg border border-transparent bg-white/70 px-2.5 py-1 text-left hover:border-primary/40 hover:bg-white"
      >
        <span className="min-w-0 flex-1 truncate font-mono text-[0.8rem] text-foreground/80">
          {preview}
        </span>
        {lines > 1 && (
          <span className="shrink-0 rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[0.6rem] font-bold text-muted-foreground">
            +{lines - 1}
          </span>
        )}
      </button>

      <div className="flex items-center justify-end gap-1">
        {confirm ? (
          <>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-md bg-destructive px-1.5 py-0.5 text-[0.65rem] font-bold text-white"
            >
              Del
            </button>
            <button
              type="button"
              onClick={() => setConfirm(false)}
              className="rounded-md bg-white/80 px-1.5 py-0.5 text-[0.65rem] font-semibold"
              style={{ color: ink }}
            >
              No
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => openHtmlPreview({ id: item.id })}
              title="Preview in new tab" aria-label="Preview in new tab"
              className="grid size-7 place-items-center rounded-lg text-primary hover:bg-white/70">
              <ExternalLink className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyText(item.html);
                setCopied(ok);
                window.setTimeout(() => setCopied(false), 1400);
              }}
              title="Copy HTML code"
              aria-label="Copy HTML code"
              className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-white/70 hover:text-foreground"
            >
              {copied ? (
                <Check className="size-3.5 text-primary" />
              ) : (
                <Copy className="size-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setConfirm(true)}
              title="Delete HTML code"
              aria-label="Delete HTML code"
              className="grid size-7 place-items-center rounded-lg text-destructive/70 hover:bg-white/70 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
