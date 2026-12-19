import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { pastel } from "../lib/palette";
import { scrollToAnchor } from "../lib/scroll";

/** One group inside a subtab — a subject on College, a theme on Links. */
export interface SubTabGroup {
  id: number;
  name: string;
  color: string | null;
}

/**
 * A subtab pill that drops its own groups down on hover: the subjects of a
 * College subtab, the themes of a Links subtab. Picking a name opens the
 * subtab and scrolls straight to that group, the same way the Board themes
 * work in the header nav.
 */
export function SubTabPill({
  active,
  label,
  icon: Icon,
  groups,
  anchorPrefix,
  size = "md",
  onOpen,
}: {
  active: boolean;
  label: string;
  icon: LucideIcon;
  /** Empty means this pill is a plain button with no dropdown. */
  groups: SubTabGroup[];
  /** `id` of the group card is `${anchorPrefix}${group.id}`. */
  anchorPrefix: string;
  size?: "sm" | "md";
  onOpen: (anchor?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);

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

  const hasMenu = groups.length > 0;

  return (
    <div
      className="relative"
      onMouseEnter={hasMenu ? show : undefined}
      onMouseLeave={hasMenu ? hide : undefined}
      onFocus={hasMenu ? show : undefined}
      onBlur={hasMenu ? hide : undefined}
    >
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          onOpen();
        }}
        className={cn(
          "flex items-center gap-1.5 rounded-full font-bold transition-colors",
          size === "md" ? "px-4 py-1.5 text-sm" : "px-3 py-1.5 text-xs",
          active
            ? "bg-foreground text-background"
            : "text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground",
        )}
      >
        <Icon className={size === "md" ? "size-4" : "size-3.5"} />
        {label}
      </button>

      {open && hasMenu && (
        <div className="absolute top-full right-0 z-50 pt-2">
          <div className="grid max-h-[60vh] max-w-[min(20rem,calc(100vw-3rem))] min-w-48 gap-0.5 overflow-y-auto rounded-2xl border border-border bg-white p-1.5 shadow-xl">
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpen(`${anchorPrefix}${group.id}`);
                  scrollToAnchor(`${anchorPrefix}${group.id}`);
                }}
                className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-left text-sm font-semibold text-foreground/75 transition-colors hover:bg-primary-soft hover:text-accent-foreground"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: pastel(group.color).solid }}
                />
                <span className="truncate">{group.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
