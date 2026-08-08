import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  LayoutList,
  Palette,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: ReactNode;
  onManageThemes: () => void;
}

const TABS = [
  { to: "/", label: "Board", icon: LayoutList },
  { to: "/week", label: "Week", icon: CalendarRange },
  { to: "/events", label: "Events", icon: CalendarClock },
  { to: "/month", label: "Monthly", icon: CalendarDays },
];

export function Layout({ children, onManageThemes }: LayoutProps) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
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
            {TABS.map((tab) => {
              const active = location === tab.to;
              return (
                <Link
                  key={tab.to}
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
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onManageThemes}
            className="flex items-center gap-1.5 rounded-full border border-border bg-white px-3.5 py-2 text-sm font-semibold text-foreground/80 transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <Palette className="size-4 text-primary" />
            <span className="hidden sm:inline">Themes</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">{children}</main>
    </div>
  );
}
