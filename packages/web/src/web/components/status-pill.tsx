import { Check, ChevronDown, Circle, Loader } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "./ui/popover";
import type { TaskStatus } from "../queries/tasks";

export const STATUS_META: Record<
  TaskStatus,
  { label: string; className: string; dot: string }
> = {
  not_yet: {
    label: "Not yet",
    className: "border-[#E6DDE0] bg-[#F5F0F1] text-[#6B5A5F]",
    dot: "#B9A8AD",
  },
  in_progress: {
    label: "In progress",
    className: "border-[#F6D9A8] bg-[#FDF1DC] text-[#8A5A14]",
    dot: "#E9A93D",
  },
  done: {
    label: "Done",
    className: "border-[#B7E3C7] bg-[#E2F5E9] text-[#1F6B41]",
    dot: "#43B37A",
  },
};

const ORDER: TaskStatus[] = ["not_yet", "in_progress", "done"];

interface StatusPillProps {
  value: TaskStatus;
  onChange: (value: TaskStatus) => void;
}

export function StatusPill({ value, onChange }: StatusPillProps) {
  const meta = STATUS_META[value];
  return (
    <Popover
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-transform hover:scale-[1.03]",
            meta.className,
          )}
        >
          <span
            className="size-1.5 rounded-full"
            style={{ backgroundColor: meta.dot }}
          />
          {meta.label}
          <ChevronDown className="size-3 opacity-50" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="flex w-40 flex-col gap-0.5">
          {ORDER.map((s) => {
            const m = STATUS_META[s];
            const Icon = s === "done" ? Check : s === "in_progress" ? Loader : Circle;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  onChange(s);
                  close();
                }}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
                  s === value && "bg-primary-soft text-accent-foreground",
                )}
              >
                <Icon className="size-3.5" style={{ color: m.dot }} />
                {m.label}
              </button>
            );
          })}
        </div>
      )}
    </Popover>
  );
}
