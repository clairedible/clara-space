import { Pin } from "lucide-react";
import type { Mark } from "../../api/database/schema";

/**
 * A day mark — a plain "this happened" stamp on a date.
 * Deliberately time-free and theme-free so it reads differently from an event.
 */
export function MarkChip({ mark, onClick }: { mark: Mark; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={mark.label}
      className="flex w-full items-start gap-1 rounded-xl border border-dashed border-foreground/25 bg-white/70 px-2 py-1 text-left transition-transform hover:scale-[1.02] hover:border-foreground/45"
    >
      <Pin className="mt-[0.15rem] size-3 shrink-0 text-foreground/50" />
      <span className="text-xs leading-snug font-semibold break-words text-foreground/80">
        {mark.label}
      </span>
    </button>
  );
}
