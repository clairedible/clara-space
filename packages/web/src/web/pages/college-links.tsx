import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { onFocusGroup } from "../lib/scroll";
import { GripHandle, useReorderRows } from "../components/reorder-rows";
import { useSubjects } from "../queries/subjects";
import {
  useCreateLink,
  useDeleteLink,
  useLinks,
  useReorderLinks,
  useUpdateLink,
  type LinkRecord,
} from "../queries/links";
import type { Subject } from "../../api/database/schema";

function prettyUrl(url: string) {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

/**
 * College > Links — same idea as the main Links tab, but the groups are
 * subjects (mata kuliah) instead of Board themes. A link belongs here when
 * its subjectId is set; the main Links tab only shows subjectId === null.
 */
export function CollegeLinks() {
  const subjectsQuery = useSubjects();
  const linksQuery = useLinks();
  const createLink = useCreateLink();
  const updateLink = useUpdateLink();
  const deleteLink = useDeleteLink();
  const reorderLinks = useReorderLinks();

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<number | "all">("all");

  // A mata kuliah picked in the nav has to be visible when we land on it.
  useEffect(
    () =>
      onFocusGroup(() => {
        setSearch("");
        setSubjectFilter("all");
      }),
    [],
  );

  const subjects = subjectsQuery.data ?? [];
  const collegeLinks = useMemo(
    () => (linksQuery.data ?? []).filter((l) => l.subjectId !== null),
    [linksQuery.data],
  );
  const loading = subjectsQuery.isLoading || linksQuery.isLoading;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return collegeLinks;
    return collegeLinks.filter((l) =>
      `${l.name} ${l.url}`.toLowerCase().includes(q),
    );
  }, [collegeLinks, search]);

  const groups = useMemo(() => {
    const shown =
      subjectFilter === "all"
        ? subjects
        : subjects.filter((s) => s.id === subjectFilter);
    return shown.map((s) => ({
      subject: s,
      items: visible.filter((l) => l.subjectId === s.id),
    }));
  }, [subjects, visible, subjectFilter]);

  const filtering = search.trim() !== "" || subjectFilter !== "all";
  const shownCount = groups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-border bg-white px-3 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={search}
            placeholder="Search name or link…"
            onChange={(e) => setSearch(e.target.value)}
            className="w-40 bg-transparent text-sm sm:w-56"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              title="Clear search"
              aria-label="Clear search"
              className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubjectFilter("all")}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              subjectFilter === "all"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-white text-muted-foreground hover:border-primary/40",
            )}
          >
            All subjects
          </button>
          {subjects.map((s) => {
            const tone = pastel(s.color);
            const active = subjectFilter === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubjectFilter(active ? "all" : s.id)}
                className="rounded-full border px-3 py-1.5 text-xs font-bold transition-transform hover:scale-[1.04]"
                style={{
                  backgroundColor: active ? tone.solid : tone.bg,
                  borderColor: active ? tone.ink : tone.border,
                  color: tone.ink,
                }}
              >
                {s.name}
              </button>
            );
          })}
        </div>

        <span className="ml-auto text-sm text-muted-foreground">
          {filtering
            ? `${shownCount} link${shownCount === 1 ? "" : "s"} match your filters`
            : `${collegeLinks.length} link${collegeLinks.length === 1 ? "" : "s"} saved`}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" /> Loading your
          links…
        </div>
      ) : subjects.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-white/60 px-5 py-10 text-center text-sm text-muted-foreground">
          No subjects yet — add a mata kuliah in the{" "}
          <span className="font-semibold">Task</span> subtab first.
        </div>
      ) : (
        <div className="grid gap-4">
          {groups.map((group) => (
            <SubjectLinkGroup
              key={group.subject.id}
              subject={group.subject}
              items={group.items}
              onCreate={(name, url) =>
                createLink.mutate({ name, url, subjectId: group.subject.id })
              }
              onUpdate={(patch) => updateLink.mutate(patch)}
              onDelete={(id) => deleteLink.mutate({ id })}
              onReorder={(ids) => reorderLinks.mutate({ ids })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SubjectLinkGroup({
  subject,
  items,
  onCreate,
  onUpdate,
  onDelete,
  onReorder,
}: {
  subject: Subject;
  items: LinkRecord[];
  onCreate: (name: string, url: string) => void;
  onUpdate: (patch: { id: number; name?: string; url?: string }) => void;
  onDelete: (id: number) => void;
  onReorder: (ids: number[]) => void;
}) {
  const tone = pastel(subject.color);
  const [collapsed, setCollapsed] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  /** Swap a row with its neighbour and send this subject's new order. */
  const reorder = useReorderRows(
    items.map((l) => l.id),
    onReorder,
  );

  const submit = () => {
    const cleanName = name.trim();
    const cleanUrl = url.trim();
    if (!cleanName || !cleanUrl) return;
    onCreate(cleanName, cleanUrl);
    setName("");
    setUrl("");
  };

  return (
    <section
      id={`subject-${subject.id}`}
      className="animate-rise-in scroll-mt-24 rounded-3xl border card-soft"
      style={{ backgroundColor: tone.bg, borderColor: tone.border }}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-3.5 pb-2">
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
          {subject.name}
        </h2>

        <span
          className="flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[0.7rem] font-bold"
          style={{ color: tone.ink }}
        >
          <Link2 className="size-3" />
          {items.length}
        </span>

        {subject.lecturer && (
          <span className="text-xs font-medium text-muted-foreground">
            {subject.lecturer}
          </span>
        )}
      </header>

      {!collapsed && (
        <div className="px-3 pb-3">
          <div className="overflow-hidden rounded-2xl bg-white/55">
            <div
              className="grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.4fr)_3.75rem] items-center gap-2 border-b border-black/[0.06] px-3 py-2 text-[0.65rem] font-bold tracking-wide uppercase"
              style={{ color: tone.ink }}
            >
              <span />
              <span>Name</span>
              <span>Link</span>
              <span />
            </div>

            {items.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted-foreground">
                No links here yet — add one below.
              </p>
            )}

            {items.map((item, index) => (
              <LinkRow
                key={item.id}
                item={item}
                ink={tone.ink}
                onUpdate={onUpdate}
                onDelete={() => onDelete(item.id)}
                onGrab={reorder.start(index)}
                dragging={reorder.drag?.from === index}
                dragDisabled={items.length < 2}
                style={reorder.rowStyle(index)}
              />
            ))}

            <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.4fr)_3.75rem] items-center gap-2 border-t border-black/[0.06] px-3 py-2">
              <span />
              <input
                value={name}
                placeholder="Name"
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                }}
                className="min-w-0 rounded-lg border border-transparent bg-white/80 px-2 py-1.5 text-sm font-semibold focus:border-primary/50 focus:bg-white"
              />
              <input
                value={url}
                placeholder="Paste link"
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                }}
                className="min-w-0 rounded-lg border border-transparent bg-white/80 px-2 py-1.5 text-sm focus:border-primary/50 focus:bg-white"
              />
              <button
                type="button"
                onClick={submit}
                disabled={!name.trim() || !url.trim()}
                title="Add link"
                aria-label="Add link"
                className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function LinkRow({
  item,
  ink,
  onUpdate,
  onDelete,
  onGrab,
  dragging,
  dragDisabled,
  style,
}: {
  item: LinkRecord;
  ink: string;
  onUpdate: (patch: { id: number; name?: string; url?: string }) => void;
  onDelete: () => void;
  onGrab: (event: React.PointerEvent) => void;
  dragging: boolean;
  dragDisabled: boolean;
  style: React.CSSProperties;
}) {
  const [name, setName] = useState(item.name);
  const [editingUrl, setEditingUrl] = useState(false);
  const [url, setUrl] = useState(item.url);
  const [confirm, setConfirm] = useState(false);

  const commitName = () => {
    const clean = name.trim();
    if (clean && clean !== item.name) onUpdate({ id: item.id, name: clean });
    else setName(item.name);
  };

  const commitUrl = () => {
    const clean = url.trim();
    setEditingUrl(false);
    if (clean && clean !== item.url) onUpdate({ id: item.id, url: clean });
    else setUrl(item.url);
  };

  return (
    <div
      data-reorder-row
      style={style}
      className={cn(
        "grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.4fr)_3.75rem] items-center gap-2 border-b border-black/[0.045] bg-transparent px-3 py-1.5 last:border-0",
        dragging
          ? "rounded-xl border-0 bg-white shadow-lg"
          : "transition-transform duration-150",
      )}
    >
      <GripHandle
        onPointerDown={onGrab}
        active={dragging}
        disabled={dragDisabled}
      />

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="min-w-0 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold hover:bg-white/70 focus:border-primary/40 focus:bg-white"
        style={{ color: ink }}
      />

      {editingUrl ? (
        <input
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onBlur={commitUrl}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") {
              setUrl(item.url);
              setEditingUrl(false);
            }
          }}
          className="min-w-0 rounded-lg border border-primary/50 bg-white px-2 py-1 text-sm"
        />
      ) : (
        <div className="flex min-w-0 items-center gap-1">
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer noopener"
            title={item.url}
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:bg-white/70 hover:decoration-primary"
          >
            <ExternalLink className="size-3.5 shrink-0" />
            <span className="truncate">{prettyUrl(item.url)}</span>
          </a>
          <button
            type="button"
            onClick={() => setEditingUrl(true)}
            title="Edit link"
            aria-label="Edit link"
            className="shrink-0 rounded-md px-1.5 py-0.5 text-[0.65rem] font-bold text-muted-foreground hover:bg-white/70 hover:text-foreground"
          >
            Edit
          </button>
        </div>
      )}

      {confirm ? (
        <div className="flex items-center gap-1">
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
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          title="Delete link"
          aria-label="Delete link"
          className="grid size-7 place-items-center rounded-lg text-destructive/70 hover:bg-white/70 hover:text-destructive"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </div>
  );
}
