import { useRef, useState } from "react";
import { ExternalLink, Link as LinkIcon } from "lucide-react";
import { Popover } from "./ui/popover";
import { useUpdateTask, type TaskRecord } from "../queries/tasks";

function webLink(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  // Never turn script/data/mail schemes into clickable application links.
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return ["http:", "https:"].includes(url.protocol) && url.hostname ? url.href : null;
  } catch { return null; }
}

export function TaskLinkAction({ task }: { task: TaskRecord }) {
  const href = task.fileUrl ? webLink(task.fileUrl) : null;
  const style = "grid size-6 shrink-0 place-items-center rounded-lg border transition-colors";
  if (href) return <a
    data-task-link={task.id}
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={`Open link for ${task.title}`}
    title="Open task link"
    onPointerDown={(event) => event.stopPropagation()}
    onClick={(event) => event.stopPropagation()}
    className={`${style} border-primary/30 bg-primary-soft text-accent-foreground hover:bg-primary-soft/70`}
  ><ExternalLink aria-hidden="true" className="size-3.5" /></a>;
  return <span data-task-link={task.id} className="shrink-0" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
    <Popover align="right" trigger={({ toggle, open }) => <button
      type="button" aria-label={`Add link for ${task.title}`} title={task.fileUrl ? "Fix task link" : "Add task link"} aria-expanded={open}
      onClick={toggle} className={`${style} border-border bg-white/70 text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground`}
    ><LinkIcon aria-hidden="true" className="size-3.5" /></button>}>
      {({ close }) => <TaskLinkForm task={task} onClose={close} />}
    </Popover>
  </span>;
}

function TaskLinkForm({ task, onClose }: { task: TaskRecord; onClose: () => void }) {
  const update = useUpdateTask();
  const [url, setUrl] = useState(task.fileUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  return <form aria-label="Add task link" autoComplete="off" className="w-60 max-w-[calc(100vw-40px)]" onSubmit={(event) => {
    event.preventDefault();
    if (saving.current) return;
    const href = webLink(url);
    if (!href) { setError("Enter a valid http:// or https:// link."); return; }
    saving.current = true;
    setError(null);
    update.mutate({ id: task.id, fileUrl: href, fileLabel: null }, {
      onSuccess: onClose,
      onError: (err) => setError(err.message),
      onSettled: () => { saving.current = false; },
    });
  }}>
    <h3 className="mb-1 text-xs font-bold">Add task link</h3>
    <p className="mb-2 text-xs text-muted-foreground break-words">{task.title}</p>
    <label className="block text-xs font-semibold">URL
      <input autoFocus aria-label="Task link URL" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://…" maxLength={2000} disabled={update.isPending} className="mt-1 mb-2 w-full rounded-lg border border-border bg-white px-2 py-1.5 text-xs" />
    </label>
    {error && <p role="alert" className="mb-2 text-xs text-destructive">{error}</p>}
    <div className="flex justify-end gap-2">
      <button type="button" disabled={update.isPending} onClick={onClose} className="rounded-lg px-2 py-1 text-xs font-bold hover:bg-muted">Cancel</button>
      <button type="submit" disabled={update.isPending || !url.trim()} className="rounded-lg bg-primary px-2 py-1 text-xs font-bold text-primary-foreground disabled:opacity-50">{update.isPending ? "Saving…" : "Save link"}</button>
    </div>
  </form>;
}