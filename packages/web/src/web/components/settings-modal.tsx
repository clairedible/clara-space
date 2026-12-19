import { useEffect } from "react";
import { LayoutList, Loader2, Settings, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TABS } from "../lib/nav";
import { useSetTabEnabled, useTabSettings } from "../queries/settings";

/** Least visible tabs first, so the guard against hiding every tab is only
 * needed when exactly one tab is left — see `canDisable` below. */
function canDisable(enabledCount: number) {
  return enabledCount > 1;
}

export function SettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const settings = useTabSettings();
  const setEnabled = useSetTabEnabled();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const map = settings.data;
  const enabledCount = TABS.filter(
    (tab) => map?.[tab.to] !== false,
  ).length;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/25 p-3 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92svh] w-full max-w-md animate-pop-in flex-col overflow-hidden rounded-3xl border border-border bg-card card-soft sm:max-h-[86svh]">
        <div className="flex shrink-0 items-center gap-2 border-b border-border/70 px-5 py-3.5">
          <Settings className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          <p className="mb-3 text-xs text-muted-foreground">
            Use the switches to show or hide each tab. At least one tab stays
            on — hidden tabs keep their data.
          </p>

          {settings.isLoading ? (
            <div className="flex items-center gap-2 rounded-2xl border border-border bg-white/70 px-4 py-8 text-sm font-medium text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" /> Loading
              settings…
            </div>
          ) : settings.error ? (
            <div
              role="alert"
              className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
            >
              Could not load settings — {settings.error.message}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {TABS.map((tab) => {
                const enabled = map?.[tab.to] !== false;
                const busy =
                  setEnabled.isPending && setEnabled.variables?.key === tab.to;
                return (
                  <div
                    key={tab.to}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border border-border bg-white/70 p-3 transition-opacity",
                      !enabled && "opacity-60",
                    )}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                      <tab.icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold">{tab.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {enabled ? "Shown in the header" : "Hidden"}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`${enabled ? "Disable" : "Enable"} ${tab.label} tab`}
                      disabled={busy || (!enabled && !canDisable(enabledCount))}
                      onClick={() =>
                        setEnabled.mutate({ key: tab.to, enabled: !enabled })
                      }
                      className={cn(
                        "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40",
                        enabled ? "bg-primary" : "bg-muted-foreground/30",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 left-0.5 grid size-5 place-items-center rounded-full bg-white shadow transition-transform duration-200",
                          enabled && "translate-x-5",
                        )}
                      >
                        {busy && (
                          <Loader2 className="size-3 animate-spin text-primary" />
                        )}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-border/70 bg-card px-5 py-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <LayoutList className="size-3.5 shrink-0" />
            Turning a tab off removes it from the header and the side rail; the
            page redirects if it was open.
          </div>
        </div>
      </div>
    </div>
  );
}
