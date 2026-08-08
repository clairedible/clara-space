import { useEffect, useRef, useState } from "react";
import {
  Check,
  CornerDownRight,
  ExternalLink,
  Link2,
  MoreHorizontal,
  NotebookPen,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "./ui/popover";
import { DatePicker } from "./date-picker";
import { StatusPill } from "./status-pill";
import { pastel } from "../lib/palette";
import type { TaskRecord, TaskStatus } from "../queries/tasks";
import type { Category } from "../../api/database/schema";

interface TaskRowProps {
  task: TaskRecord;
  categories: Category[];
  isSub?: boolean;
  subCount?: number;
  doneSubCount?: number;
  onUpdate: (patch: Partial<TaskRecord> & { id: number }) => void;
  onDelete: (id: number) => void;
  onAddSubtask?: () => void;
}

export function TaskRow({
  task,
  categories,
  isSub = false,
  subCount = 0,
  doneSubCount = 0,
  onUpdate,
  onDelete,
  onAddSubtask,
}: TaskRowProps) {
  const [title, setTitle] = useState(task.title);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setTitle(task.title);
  }, [task.title, editing]);

  const commitTitle = () => {
    setEditing(false);
    const next = title.trim();
    if (next && next !== task.title) onUpdate({ id: task.id, title: next });
    else setTitle(task.title);
  };

  return (
    <div
      className={cn(
        "group/row flex items-start gap-2 rounded-xl px-2 py-1.5 transition-colors",
        "hover:bg-white/70",
        isSub && "ml-6",
      )}
    >
      {isSub && (
        <CornerDownRight className="mt-1.5 size-3.5 shrink-0 text-foreground/25" />
      )}

      <button
        type="button"
        onClick={() => onUpdate({ id: task.id, done: !task.done })}
        aria-label={task.done ? "Mark as not done" : "Mark as done"}
        className={cn(
          "mt-0.5 grid size-[1.15rem] shrink-0 place-items-center rounded-[0.4rem] border transition-all",
          task.done
            ? "border-primary bg-primary text-white"
            : "border-foreground/25 bg-white hover:border-primary hover:bg-primary-soft",
        )}
      >
        {task.done && <Check className="size-3 stroke-[3]" />}
      </button>

      <div className="min-w-0 flex-1 pt-px">
        {editing ? (
          <input
            ref={inputRef}
            value={title}
            autoFocus
            onChange={(e) => setTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitTitle();
              if (e.key === "Escape") {
                setTitle(task.title);
                setEditing(false);
              }
            }}
            className="w-full rounded-md bg-white px-1 py-0.5 text-sm font-medium ring-1 ring-primary/40"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={cn(
              "block w-full truncate px-1 py-0.5 text-left text-sm font-medium",
              task.done && "text-muted-foreground line-through decoration-primary/50",
            )}
            title={task.title}
          >
            {task.title}
          </button>
        )}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1">
          {subCount > 0 && (
            <span className="text-[0.68rem] font-semibold text-muted-foreground">
              {doneSubCount}/{subCount} subtasks
            </span>
          )}
          {task.notes && (
            <span className="max-w-[22rem] truncate text-[0.68rem] text-muted-foreground italic">
              {task.notes}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <DatePicker
          value={task.deadline}
          done={task.done}
          onChange={(v) => onUpdate({ id: task.id, deadline: v })}
        />

        <StatusPill
          value={task.status as TaskStatus}
          onChange={(v) => onUpdate({ id: task.id, status: v })}
        />

        <NotesButton
          value={task.notes}
          onSave={(v) => onUpdate({ id: task.id, notes: v })}
        />

        <FileButton
          url={task.fileUrl}
          label={task.fileLabel}
          onSave={(url, label) => onUpdate({ id: task.id, fileUrl: url, fileLabel: label })}
        />

        <RowMenu
          task={task}
          categories={categories}
          isSub={isSub}
          onAddSubtask={onAddSubtask}
          onMove={(categoryId) => onUpdate({ id: task.id, categoryId })}
          onDelete={() => onDelete(task.id)}
        />
      </div>
    </div>
  );
}

const iconBtn =
  "grid size-7 place-items-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:bg-primary-soft hover:text-accent-foreground";

function NotesButton({
  value,
  onSave,
}: {
  value: string | null;
  onSave: (value: string | null) => void;
}) {
  const [draft, setDraft] = useState(value ?? "");
  useEffect(() => setDraft(value ?? ""), [value]);

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          title={value ? "Edit notes" : "Add notes"}
          className={cn(iconBtn, value && "bg-primary-soft text-accent-foreground")}
        >
          <NotebookPen className="size-3.5" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="w-64">
          <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
            Notes
          </div>
          <textarea
            value={draft}
            autoFocus
            rows={4}
            placeholder="Anything worth remembering…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                onSave(draft.trim() || null);
                close();
              }
            }}
            className="w-full resize-none rounded-xl border border-border bg-white p-2 text-sm focus:border-primary/50"
          />
          <div className="mt-2 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={close}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft.trim() || null);
                close();
              }}
              className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}

function FileButton({
  url,
  label,
  onSave,
}: {
  url: string | null;
  label: string | null;
  onSave: (url: string | null, label: string | null) => void;
}) {
  const [draftUrl, setDraftUrl] = useState(url ?? "");
  const [draftLabel, setDraftLabel] = useState(label ?? "");
  useEffect(() => {
    setDraftUrl(url ?? "");
    setDraftLabel(label ?? "");
  }, [url, label]);

  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          title={url ? label || url : "Attach a file link"}
          className={cn(iconBtn, url && "bg-primary-soft text-accent-foreground")}
        >
          <Link2 className="size-3.5" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="w-72">
          <div className="mb-1.5 text-xs font-bold text-muted-foreground uppercase">
            File / link
          </div>
          <input
            value={draftUrl}
            autoFocus
            placeholder="https://drive.google.com/…"
            onChange={(e) => setDraftUrl(e.target.value)}
            className="mb-1.5 w-full rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/50"
          />
          <input
            value={draftLabel}
            placeholder="Label (optional)"
            onChange={(e) => setDraftLabel(e.target.value)}
            className="w-full rounded-xl border border-border bg-white px-2.5 py-1.5 text-sm focus:border-primary/50"
          />
          <div className="mt-2 flex items-center justify-between">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft"
              >
                <ExternalLink className="size-3" /> Open
              </a>
            ) : (
              <span />
            )}
            <div className="flex gap-1.5">
              {url && (
                <button
                  type="button"
                  onClick={() => {
                    onSave(null, null);
                    close();
                  }}
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const clean = draftUrl.trim();
                  onSave(clean || null, clean ? draftLabel.trim() || null : null);
                  close();
                }}
                className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </Popover>
  );
}

function RowMenu({
  task,
  categories,
  isSub,
  onAddSubtask,
  onMove,
  onDelete,
}: {
  task: TaskRecord;
  categories: Category[];
  isSub: boolean;
  onAddSubtask?: () => void;
  onMove: (categoryId: number | null) => void;
  onDelete: () => void;
}) {
  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button type="button" onClick={toggle} title="More" className={iconBtn}>
          <MoreHorizontal className="size-4" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="flex w-52 flex-col gap-0.5">
          {!isSub && onAddSubtask && (
            <button
              type="button"
              onClick={() => {
                onAddSubtask();
                close();
              }}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted"
            >
              <Plus className="size-3.5" /> Add subtask
            </button>
          )}
          {!isSub && (
            <>
              <div className="mt-1 px-2 pt-1 text-[0.65rem] font-bold text-muted-foreground uppercase">
                Move to theme
              </div>
              <div className="max-h-44 overflow-y-auto scroll-thin">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onMove(c.id);
                      close();
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                      task.categoryId === c.id && "bg-primary-soft",
                    )}
                  >
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: pastel(c.color).solid }}
                    />
                    {c.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onMove(null);
                    close();
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                    task.categoryId === null && "bg-primary-soft",
                  )}
                >
                  <span className="size-2.5 rounded-full bg-foreground/20" />
                  No theme
                </button>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onDelete();
              close();
            }}
            className="mt-1 flex items-center gap-2 rounded-lg border-t border-border px-2 py-1.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-3.5" /> Delete
            {!isSub && " task"}
          </button>
        </div>
      )}
    </Popover>
  );
}
