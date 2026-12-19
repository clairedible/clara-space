import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ChevronRight, Lock, Palette, Settings, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { lockApp } from "./pin-lock";
import { SideRail } from "./side-rail";
import { TABS, tabIsActive, type NavSubTab, type NavTab } from "../lib/nav";
import { pastel } from "../lib/palette";
import { useCategories } from "../queries/categories";
import { useSubjects } from "../queries/subjects";
import { focusGroup, scrollToAnchor } from "../lib/scroll";
import { useEnabledTabs } from "./tabs-context";

interface LayoutProps {
  children: ReactNode;
  onManageThemes: () => void;
  onOpenSettings: () => void;
}

/** A row inside a nav row's flyout: the mata kuliah / theme names. */
function GroupRow({ group, onPick }: { group: NavSubTab; onPick: () => void }) {
  return (
    <Link
      to={group.to}
      onClick={() => {
        onPick();
        if (group.anchor) focusGroup(group.anchor);
      }}
      className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold text-foreground/75 no-underline transition-colors hover:bg-primary-soft hover:text-accent-foreground"
    >
      <span
        className="size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: group.dot ?? "currentColor" }}
      />
      <span className="truncate">{group.label}</span>
    </Link>
  );
}

/**
 * One row of a header dropdown. A subtab that carries groups flies a second
 * menu out to its side on hover, so a mata kuliah or a theme is reachable
 * from the header without opening the page first.
 */
function SubTabRow({
  sub,
  location,
  onPick,
}: {
  sub: NavSubTab;
  location: string;
  onPick: () => void;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const active = !sub.anchor && location === sub.to;
  const groups = sub.groups ?? [];

  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const show = () => {
    cancel();
    setOpen(true);
  };
  const hide = () => {
    cancel();
    timer.current = window.setTimeout(() => setOpen(false), 140);
  };
  useEffect(() => cancel, []);

  return (
    <div
      className="relative"
      onMouseEnter={groups.length > 0 ? show : undefined}
      onMouseLeave={groups.length > 0 ? hide : undefined}
      onFocus={groups.length > 0 ? show : undefined}
      onBlur={groups.length > 0 ? hide : undefined}
    >
      <Link
        to={sub.to}
        onClick={() => {
          setOpen(false);
          onPick();
          if (sub.anchor) scrollToAnchor(sub.anchor);
        }}
        className={cn(
          "flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold no-underline transition-colors",
          active
            ? "bg-foreground text-background"
            : "text-foreground/75 hover:bg-primary-soft hover:text-accent-foreground",
        )}
      >
        {sub.icon ? (
          <sub.icon className="size-3.5 shrink-0" />
        ) : (
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: sub.dot ?? "currentColor" }}
          />
        )}
        <span className="truncate">{sub.label}</span>
        {groups.length > 0 && (
          <ChevronRight
            className={cn(
              "ml-auto size-3.5 shrink-0 transition-transform",
              open && "translate-x-0.5",
            )}
          />
        )}
      </Link>

      {open && groups.length > 0 && (
        <div className="absolute top-0 left-full z-50 pl-1.5">
          <div className="grid max-h-[70vh] w-max max-w-[min(20rem,70vw)] min-w-48 gap-0.5 overflow-y-auto rounded-2xl border border-border bg-white p-1.5 shadow-xl">
            {groups.map((group) => (
              <GroupRow
                key={group.anchor ?? group.label}
                group={group}
                onPick={() => {
                  setOpen(false);
                  onPick();
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * A header tab. Tabs that own subtabs drop them down on hover, so any section
 * is one click away from anywhere in the app.
 */
function HeaderTab({ tab, location }: { tab: NavTab; location: string }) {
  const [open, setOpen] = useState(false);
  /** Pixels the menu is nudged left so its flyout still fits on screen. */
  const [shift, setShift] = useState(0);
  const menu = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const active = tabIsActive(location, tab.to);
  /** True when a subtab carries its own groups, i.e. the menu has two levels. */
  const nested = tab.subtabs?.some((s) => (s.groups?.length ?? 0) > 0) ?? false;

  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const show = () => {
    cancel();
    setOpen(true);
  };
  /** Small delay so crossing the gap to the menu does not close it. */
  const hide = () => {
    cancel();
    timer.current = window.setTimeout(() => setOpen(false), 140);
  };

  useEffect(() => cancel, []);
  useEffect(() => {
    cancel();
    setOpen(false);
  }, [location]);

  /**
   * The second level always opens to the right, so a menu near the right edge
   * gets nudged left by however much the flyout would have overflowed.
   */
  useEffect(() => {
    if (!open || !nested || !menu.current) {
      setShift(0);
      return;
    }
    const FLYOUT = 320;
    const over =
      menu.current.getBoundingClientRect().right +
      6 +
      FLYOUT -
      (window.innerWidth - 12);
    setShift(over > 0 ? over : 0);
  }, [open, nested]);

  return (
    <div
      className="relative"
      onMouseEnter={tab.subtabs ? show : undefined}
      onMouseLeave={tab.subtabs ? hide : undefined}
      onFocus={tab.subtabs ? show : undefined}
      onBlur={tab.subtabs ? hide : undefined}
    >
      <Link
        to={tab.to}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold no-underline transition-colors",
          active
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground",
        )}
      >
        <tab.icon className="size-4" />
        {tab.label}
      </Link>

      {tab.subtabs && open && (
        <div
          className="absolute top-full left-1/2 z-50 pt-2"
          style={{ transform: `translateX(calc(-50% - ${shift}px))` }}
        >
          <div
            ref={menu}
            className={cn(
              "grid min-w-44 gap-0.5 rounded-2xl border border-border bg-white p-1.5 shadow-xl",
              // A scroll container would clip the second level, so only the
              // flat menus (the Board themes) scroll.
              !nested && "max-h-[70vh] overflow-y-auto",
            )}
          >
            {tab.subtabs.map((sub) => (
              <SubTabRow
                key={sub.anchor ?? sub.to}
                sub={sub}
                location={location}
                onPick={() => setOpen(false)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Layout({ children, onManageThemes, onOpenSettings }: LayoutProps) {
  const [location] = useLocation();
  const categories = useCategories().data ?? [];
  const subjects = useSubjects().data ?? [];
  const { isEnabled } = useEnabledTabs();

  /**
   * Everything the header can reach is built here, so a mata kuliah or a
   * theme is a hover away from any page: Board lists its themes directly,
   * while each College / Links subtab flies its own groups out to the side.
   * The side rail keeps the plain `TABS` — no group names there.
   */
  const headerTabs: NavTab[] = TABS.filter((tab) => isEnabled(tab.to)).map((tab) => {
    if (tab.dynamic === "themes") {
      if (categories.length === 0) return tab;
      return {
        ...tab,
        subtabs: categories.map((c) => ({
          to: tab.to,
          label: c.name,
          dot: pastel(c.color).solid,
          anchor: `theme-${c.id}`,
        })),
      };
    }

    const groups: NavSubTab[] | null =
      tab.dynamic === "subjects" && subjects.length > 0
        ? subjects.map((sj) => ({
            to: "",
            label: sj.name,
            dot: pastel(sj.color).solid,
            anchor: `subject-${sj.id}`,
          }))
        : tab.dynamic === "subtab-themes" && categories.length > 0
          ? categories.map((c) => ({
              to: "",
              label: c.name,
              dot: pastel(c.color).solid,
              anchor: `theme-${c.id}`,
            }))
          : null;
    if (!groups || !tab.subtabs) return tab;

    return {
      ...tab,
      // Each group points at its own subtab, so picking a name opens that
      // subtab and lands on the card in one click. A `groupless` subtab —
      // Schedule — has no group cards, so it keeps a plain row.
      subtabs: tab.subtabs.map((sub) =>
        sub.groupless
          ? sub
          : { ...sub, groups: groups.map((g) => ({ ...g, to: sub.to })) },
      ),
    };
  });

  return (
    <div className="min-h-screen">
      <SideRail tabs={TABS.filter((tab) => isEnabled(tab.to))} onManageThemes={onManageThemes} />

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/college"
            className="flex items-center gap-2 text-foreground no-underline"
          >
            <span className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles className="size-4" />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight">
              Clara&rsquo;s Space
            </span>
          </Link>

          <nav className="ml-auto flex items-center gap-1 rounded-full border border-border bg-white p-1">
            {headerTabs.map((tab) => (
              <HeaderTab key={tab.to} tab={tab} location={location} />
            ))}
          </nav>

          <button
            type="button"
            onClick={onManageThemes}
            className="flex items-center gap-1.5 rounded-full border border-border bg-white px-3.5 py-2 text-sm font-semibold text-foreground/80 transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <Palette className="size-4 text-primary" />
            <span className="hidden sm:inline">Themes</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Open settings"
            className="grid size-9 place-items-center rounded-full border border-border bg-white text-foreground/60 transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <Settings className="size-4" />
          </button>

          <button
            type="button"
            onClick={lockApp}
            title="Lock this space"
            aria-label="Lock this space"
            className="grid size-9 place-items-center rounded-full border border-border bg-white text-foreground/60 transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <Lock className="size-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">{children}</main>
    </div>
  );
}
