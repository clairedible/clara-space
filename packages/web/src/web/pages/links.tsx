import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import {
  ChevronDown,
  ExternalLink,
  Link2,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { GripHandle, useReorderRows } from "../components/reorder-rows";
import { useCategories } from "../queries/categories";
import { SubTabPill } from "../components/subtab-pill";
import { onFocusGroup, scrollToAnchor } from "../lib/scroll";
import {
  useCreateLink,
  useDeleteLink,
  useLinks,
  useReorderLinks,
  useUpdateLink,
  type LinkRecord,
} from "../queries/links";
import {
  useBubbles,
  useDeleteBubble,
  useReorderBubbles,
  useUpdateBubble,
  type BubbleRecord,
} from "../queries/bubbles";
import { BubbleGroup } from "../components/bubble-group";
import { BubbleEditor, type BubbleDraft } from "../components/bubble-editor";
import type { Category } from "../../api/database/schema";

type Mode = "links" | "bubbles";

/** URL segment for each section of this tab. */
export type LinksSubTab = "saved" | "bubbles";

export const LINKS_SUBTABS: {
  key: LinksSubTab;
  to: string;
  label: string;
  icon: typeof Link2;
}[] = [
  { key: "saved", to: "/links/saved", label: "Links", icon: Link2 },
  {
    key: "bubbles",
    to: "/links/bubbles",
    label: "Bubble Chat",
    icon: MessageSquareText,
  },
];

const STORAGE_KEY = "claras-space.links-subtab";

function isSubTab(value: string | undefined): value is LinksSubTab {
  return value === "saved" || value === "bubbles";
}

/** The section to fall back to when the URL is just `/links`. */
function savedSubTab(): LinksSubTab {
  const saved = localStorage.getItem(STORAGE_KEY);
  return isSubTab(saved ?? undefined) ? (saved as LinksSubTab) : "saved";
}

function prettyUrl(url: string) {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function LinksPage() {
  const categoriesQuery = useCategories();
  const linksQuery = useLinks();
  const createLink = useCreateLink();
  const updateLink = useUpdateLink();
  const deleteLink = useDeleteLink();
  const reorderLinks = useReorderLinks();

  const bubblesQuery = useBubbles();
  const updateBubble = useUpdateBubble();
  const deleteBubble = useDeleteBubble();
  const reorderBubbles = useReorderBubbles();

  const [, navigate] = useLocation();
  const [, params] = useRoute("/links/:sub");
  const urlSub = params?.sub;
  const sub: LinksSubTab = isSubTab(urlSub) ? urlSub : savedSubTab();
  const mode: Mode = sub === "bubbles" ? "bubbles" : "links";

  // A bare or unknown `/links` URL settles on the last section that was open.
  useEffect(() => {
    if (!isSubTab(urlSub)) navigate(`/links/${sub}`, { replace: true });
  }, [urlSub, sub, navigate]);

  // Remember the choice so the tab reopens where it was left.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, sub);
  }, [sub]);
  const [search, setSearch] = useState("");
  const [themeFilter, setThemeFilter] = useState<number | "all">("all");

  // A theme picked in the nav has to be visible when we land on it.
  useEffect(
    () =>
      onFocusGroup(() => {
        setSearch("");
        setThemeFilter("all");
      }),
    [],
  );
  const [bubbleDraft, setBubbleDraft] = useState<BubbleDraft | null>(null);

  const categories = categoriesQuery.data ?? [];
  /** College links (subjectId set) live in their own College > Links subtab. */
  const links = (linksQuery.data ?? []).filter((l) => l.subjectId === null);
  const bubbles = bubblesQuery.data ?? [];
  const loading =
    categoriesQuery.isLoading || linksQuery.isLoading || bubblesQuery.isLoading;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return links.filter((l) => {
      if (q && !`${l.name} ${l.url}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [links, search]);

  const filtering = search.trim() !== "" || themeFilter !== "all";

  const groups = useMemo(() => {
    const shown =
      themeFilter === "all"
        ? categories
        : categories.filter((c) => c.id === themeFilter);
    const rows: { category: Category | null; items: LinkRecord[] }[] =
      shown.map((c) => ({
        category: c,
        items: visible.filter((l) => l.categoryId === c.id),
      }));
    const ids = new Set(categories.map((c) => c.id));
    const orphans = visible.filter(
      (l) => l.categoryId === null || !ids.has(l.categoryId),
    );
    if (
      themeFilter === "all" &&
      (orphans.length > 0 || links.some((l) => l.categoryId === null))
    )
      rows.push({ category: null, items: orphans });
    return rows;
  }, [categories, visible, links, themeFilter]);

  const shownCount = groups.reduce((sum, g) => sum + g.items.length, 0);

  const visibleBubbles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bubbles;
    return bubbles.filter((b) =>
      `${b.name}\n${b.body}`.toLowerCase().includes(q),
    );
  }, [bubbles, search]);

  const bubbleGroups = useMemo(() => {
    const shown =
      themeFilter === "all"
        ? categories
        : categories.filter((c) => c.id === themeFilter);
    const rows: { category: Category | null; items: BubbleRecord[] }[] =
      shown.map((c) => ({
        category: c,
        items: visibleBubbles.filter((b) => b.categoryId === c.id),
      }));
    const ids = new Set(categories.map((c) => c.id));
    const orphans = visibleBubbles.filter(
      (b) => b.categoryId === null || !ids.has(b.categoryId),
    );
    if (
      themeFilter === "all" &&
      (orphans.length > 0 || bubbles.some((b) => b.categoryId === null))
    )
      rows.push({ category: null, items: orphans });
    return rows;
  }, [categories, visibleBubbles, bubbles, themeFilter]);

  const shownBubbles = bubbleGroups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="pt-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold tracking-[0.18em] text-primary uppercase">
            {mode === "links" ? "Saved links" : "Bubble Chat"}
          </p>
          <h1 className="max-w-xl text-3xl leading-[1.05] font-extrabold sm:text-[2.6rem]">
            {mode === "links"
              ? "Every link you need, sorted by theme."
              : "Ready-to-send chat templates, per theme."}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "links"
              ? filtering
                ? `${shownCount} link${shownCount === 1 ? "" : "s"} match your filters`
                : `${links.length} link${links.length === 1 ? "" : "s"} saved`
              : filtering
                ? `${shownBubbles} template${shownBubbles === 1 ? "" : "s"} match your filters`
                : `${bubbles.length} template${bubbles.length === 1 ? "" : "s"} saved`}
          </p>
        </div>

        {/*
          Both subtabs drop the theme list down on hover, so a theme can be
          reached from either without opening it first.
        */}
        <div className="flex items-center gap-1 rounded-full border border-border bg-white p-1">
          {LINKS_SUBTABS.map((s) => (
            <SubTabPill
              key={s.key}
              active={sub === s.key}
              label={s.label}
              icon={s.icon}
              groups={categories}
              anchorPrefix="theme-"
              size="sm"
              onOpen={(anchor) => {
                if (sub !== s.key) navigate(s.to);
                if (anchor) {
                  setThemeFilter("all");
                  scrollToAnchor(anchor);
                }
              }}
            />
          ))}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-border bg-white px-3 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={search}
            placeholder={
              mode === "links"
                ? "Search name or link…"
                : "Search name or message…"
            }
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
            onClick={() => setThemeFilter("all")}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              themeFilter === "all"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-white text-muted-foreground hover:border-primary/40",
            )}
          >
            All themes
          </button>
          {categories.map((c) => {
            const tone = pastel(c.color);
            const active = themeFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setThemeFilter(active ? "all" : c.id)}
                className="rounded-full border px-3 py-1.5 text-xs font-bold transition-transform hover:scale-[1.04]"
                style={{
                  backgroundColor: active ? tone.solid : tone.bg,
                  borderColor: active ? tone.ink : tone.border,
                  color: tone.ink,
                }}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      </div>

      {mode === "bubbles" && reorderBubbles.error && (
        <div role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{reorderBubbles.error.message}</div>
      )}
      {loading ? (
        <div className="flex items-center gap-2 rounded-3xl border border-border bg-white/70 px-5 py-10 text-sm font-medium text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" /> Loading your
          links…
        </div>
      ) : mode === "bubbles" ? (
        <div className="grid gap-4">
          {bubbleGroups.map((group) => (
            <BubbleGroup
              key={group.category?.id ?? "none"}
              category={group.category}
              items={group.items}
              onOpen={(bubble) =>
                setBubbleDraft({ bubble, categoryId: bubble.categoryId })
              }
              onNew={() =>
                setBubbleDraft({
                  bubble: null,
                  categoryId: group.category?.id ?? null,
                })
              }
              onReorder={(ids) => reorderBubbles.mutate({ ids })}
              onRename={(patch) => updateBubble.mutate(patch)}
              onDelete={(id) => deleteBubble.mutate({ id })}
            />
          ))}

          {categories.length === 0 && (
            <div className="rounded-3xl border border-dashed border-border bg-white/60 px-5 py-10 text-center text-sm text-muted-foreground">
              No themes yet — open <span className="font-semibold">Themes</span>{" "}
              in the header to create your first one.
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {groups.map((group) => (
            <LinkGroup
              key={group.category?.id ?? "none"}
              category={group.category}
              items={group.items}
              onCreate={(name, url) =>
                createLink.mutate({
                  name,
                  url,
                  categoryId: group.category?.id ?? null,
                })
              }
              onUpdate={(patch) => updateLink.mutate(patch)}
              onDelete={(id) => deleteLink.mutate({ id })}
              onReorder={(ids) => reorderLinks.mutate({ ids })}
            />
          ))}

          {categories.length === 0 && (
            <div className="rounded-3xl border border-dashed border-border bg-white/60 px-5 py-10 text-center text-sm text-muted-foreground">
              No themes yet — open <span className="font-semibold">Themes</span>{" "}
              in the header to create your first one.
            </div>
          )}
        </div>
      )}

      <BubbleEditor
        draft={bubbleDraft}
        categories={categories}
        onClose={() => setBubbleDraft(null)}
      />
    </div>
  );
}

function LinkGroup({
  category,
  items,
  onCreate,
  onUpdate,
  onDelete,
  onReorder,
}: {
  category: Category | null;
  items: LinkRecord[];
  onCreate: (name: string, url: string) => void;
  onUpdate: (patch: { id: number; name?: string; url?: string }) => void;
  onDelete: (id: number) => void;
  onReorder: (ids: number[]) => void;
}) {
  const tone = pastel(category?.color ?? "gray");
  const [collapsed, setCollapsed] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  /** Swap a row with its neighbour and send the group's new order. */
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
      id={category ? `theme-${category.id}` : undefined}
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
          {category?.name ?? "No theme"}
        </h2>

        <span
          className="flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[0.7rem] font-bold"
          style={{ color: tone.ink }}
        >
          <Link2 className="size-3" />
          {items.length}
        </span>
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

export default LinksPage;
