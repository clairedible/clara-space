import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ChevronRight, Lock, Palette, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { lockApp } from "./pin-lock";
import { tabIsActive, type NavTab } from "../lib/nav";

/**
 * Hover rail on the left edge: a slim strip that stays out of the way and
 * slides the full nav out when the pointer reaches the left side of the
 * screen. Leaving the panel slides it back.
 */
export function SideRail({
  tabs,
  onManageThemes,
}: {
  tabs: NavTab[];
  onManageThemes: () => void;
}) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const [location] = useLocation();

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const show = () => {
    cancelClose();
    setOpen(true);
  };

  /** Small delay so a quick pointer wobble does not flicker the panel. */
  const hide = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 180);
  };

  useEffect(() => cancelClose, []);

  // Close on route change so the panel never covers a fresh page.
  useEffect(() => {
    cancelClose();
    setOpen(false);
  }, [location]);

  return (
    <>
      {/* Hover zone hugging the left edge. */}
      <div
        onMouseEnter={show}
        onMouseLeave={hide}
        className="fixed top-0 left-0 z-[45] hidden h-screen w-4 lg:block"
        aria-hidden="true"
      />

      {/* Peek strip — the visible hint that a rail lives here. */}
      <div
        onMouseEnter={show}
        onMouseLeave={hide}
        className={cn(
          "fixed top-1/2 left-0 z-[45] hidden -translate-y-1/2 lg:block",
          "transition-opacity duration-200",
          open ? "pointer-events-none opacity-0" : "opacity-100",
        )}
      >
        <div className="flex h-24 w-2.5 items-center justify-center rounded-r-xl border border-l-0 border-border bg-white/80 text-muted-foreground shadow-sm">
          <ChevronRight className="size-3" />
        </div>
      </div>

      <aside
        onMouseEnter={show}
        onMouseLeave={hide}
        aria-label="Quick navigation"
        aria-hidden={!open}
        className={cn(
          "fixed top-0 left-0 z-[46] hidden h-screen w-56 flex-col gap-1 border-r border-border bg-card/95 p-3 backdrop-blur-md transition-transform duration-200 ease-out lg:flex",
          open ? "translate-x-0 shadow-xl" : "-translate-x-full",
        )}
      >
        <div className="mb-2 flex items-center gap-2 px-1 py-1">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </span>
          <span className="font-display text-base leading-tight font-extrabold">
            Clara&rsquo;s Space
          </span>
        </div>

        <p className="mb-1 px-2 text-[0.65rem] font-bold tracking-[0.16em] text-muted-foreground uppercase">
          Go to
        </p>

        {tabs.map((tab) => {
          const active = tabIsActive(location, tab.to);
          return (
            <div key={tab.to} className="grid gap-0.5">
              <Link
                to={tab.to}
                tabIndex={open ? 0 : -1}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold no-underline transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground/75 hover:bg-primary-soft hover:text-accent-foreground",
                )}
              >
                <tab.icon className="size-4 shrink-0" />
                {tab.label}
              </Link>

              {/* Sections of this tab, one click away. */}
              {tab.subtabs && (
                <div className="ml-[1.55rem] grid gap-0.5 border-l border-border pl-2">
                  {tab.subtabs.map((sub) => {
                    const subActive = location === sub.to;
                    return (
                      <Link
                        key={sub.to}
                        to={sub.to}
                        tabIndex={open ? 0 : -1}
                        className={cn(
                          "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[0.8rem] font-semibold no-underline transition-colors",
                          subActive
                            ? "bg-foreground text-background"
                            : "text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground",
                        )}
                      >
                        <sub.icon className="size-3.5 shrink-0" />
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <div className="mt-auto grid gap-1 border-t border-border pt-2">
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={onManageThemes}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-foreground/75 transition-colors hover:bg-muted hover:text-foreground"
          >
            <Palette className="size-4 shrink-0 text-primary" />
            Themes
          </button>
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={lockApp}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-foreground/75 transition-colors hover:bg-muted hover:text-foreground"
          >
            <Lock className="size-4 shrink-0" />
            Lock this space
          </button>
        </div>
      </aside>
    </>
  );
}
