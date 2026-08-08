import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

interface PopoverProps {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: (props: { close: () => void }) => ReactNode;
  align?: "left" | "right";
  className?: string;
}

interface Position {
  top: number;
  left: number;
}

/**
 * Click-outside popover rendered in a portal with fixed positioning, so it is
 * never clipped by a scrolling or overflow-hidden ancestor.
 */
export function Popover({ trigger, children, align = "left", className }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Position | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = panel?.offsetWidth ?? 260;
    const height = panel?.offsetHeight ?? 300;
    const margin = 8;
    // Keep clear of the fixed bottom-right badge / feedback widgets.
    const bottomSafe = 76;

    let top = rect.bottom + margin;
    if (top + height > window.innerHeight - bottomSafe) {
      const above = rect.top - height - margin;
      top = above >= margin ? above : Math.max(margin, window.innerHeight - bottomSafe - height);
    }

    let left = align === "right" ? rect.right - width : rect.left;
    left = Math.min(left, window.innerWidth - width - margin);
    left = Math.max(margin, left);

    setPos({ top, left });
  }, [align]);

  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (anchorRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  return (
    <div className="relative inline-flex" ref={anchorRef}>
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open &&
        createPortal(
          <div
            ref={(node) => {
              panelRef.current = node;
              if (node && !pos) place();
            }}
            style={{
              top: pos?.top ?? -9999,
              left: pos?.left ?? -9999,
              visibility: pos ? "visible" : "hidden",
            }}
            className={cn(
              "fixed z-[70] min-w-max rounded-2xl border border-border bg-popover p-3 card-soft animate-pop-in",
              className,
            )}
          >
            {children({ close: () => setOpen(false) })}
          </div>,
          document.body,
        )}
    </div>
  );
}
