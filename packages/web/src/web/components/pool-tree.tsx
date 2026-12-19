import { Fragment } from "react";
import { CalendarDays, Check, CornerDownRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { DragGrip, type DragItem } from "./day-drop";
import type { PoolNode } from "../lib/task-pool";
import type { TaskRecord } from "../queries/tasks";
import { StepContext, type useStepView } from "./task-steps";
import { daysUntil, formatLong, formatShort } from "../lib/date";
import { TaskGroupBadge } from "./task-group-badge";
import { TaskLinkAction } from "./task-link-action";

export function PoolTree({ roots, draggedId, grab, onTick, onOpen, stepView, contextOf }: {
  roots: PoolNode[];
  draggedId: number | null;
  grab: (item: DragItem) => (event: React.PointerEvent) => void;
  onTick: (task: TaskRecord) => void;
  onOpen: (id: number) => void;
  stepView: ReturnType<typeof useStepView>;
  contextOf: (task: TaskRecord) => string;
}) {
  const render = (node: PoolNode, depth: number): React.ReactNode => {
    const { task, actionable } = node;
    const view = stepView(task);
    const late = !!task.deadline && !task.done && daysUntil(task.deadline) < 0;
    const today = !!task.deadline && !task.done && daysUntil(task.deadline) === 0;
    return <Fragment key={task.id}>
      <div data-pool-task={task.id} data-pool-context={!actionable ? "true" : undefined} style={{ marginLeft: Math.min(depth, 4) * 12 }} className={cn("group/pool flex items-start gap-1.5 rounded-xl px-2 py-2", draggedId === task.id && "bg-primary-soft ring-1 ring-accent", !actionable && "bg-muted/45 text-muted-foreground")}>
        {depth > 0 && <CornerDownRight className="mt-1 size-3 shrink-0 text-muted-foreground/50" />}
        {actionable && <>
          <span className="mt-px"><DragGrip onPointerDown={grab({ kind: "task", id: task.id, label: task.title })} /></span>
          <button type="button" onClick={() => onTick(task)} title="Mark as done" aria-label="Complete Pool task" className="mt-px grid size-4 shrink-0 place-items-center rounded-[0.3rem] border border-black/20 bg-white/60 hover:bg-primary-soft"><Check className="size-2.5 stroke-[3] text-transparent group-hover/pool:text-accent-foreground" /></button>
        </>}
        <div className="min-w-0 flex-1">
          <StepContext label={view.context} />
          <button type="button" onClick={() => onOpen(task.id)} title="Edit this task" className="w-full text-left text-xs leading-snug font-semibold break-words hover:underline">{view.label}</button>
          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.6rem] font-bold uppercase">
            <TaskGroupBadge task={task} />
            {!actionable ? <span className="text-muted-foreground">{contextOf(task)}</span> : <>
              {view.hasSteps && <span className="text-muted-foreground">step {view.index}/{view.total}</span>}
            </>}
            {task.deadline ? <span
              data-pool-deadline={late ? "overdue" : today ? "today" : "upcoming"}
              title={`Deadline: ${formatLong(task.deadline)}${task.deadlineTime ? ` · ${task.deadlineTime}` : ""}`}
              className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[0.65rem] font-extrabold normal-case tabular-nums", late ? "border-red-300 bg-red-100 text-red-800" : today ? "border-amber-300 bg-amber-100 text-amber-900" : "border-pink-200 bg-primary-soft text-pink-900")}
            >
              <CalendarDays aria-hidden="true" className="size-3 shrink-0" />
              {late ? "Overdue · " : today ? "Today · " : "Due "}{formatShort(task.deadline)}{task.deadlineTime ? ` · ${task.deadlineTime}` : ""}
            </span> : actionable && <span className="text-muted-foreground">no deadline</span>}
          </span>
        </div>
        <TaskLinkAction task={task} />
      </div>
      {node.children.map((child) => render(child, depth + 1))}
    </Fragment>;
  };
  return <div className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-3">
    {roots.map((node) => <div key={node.task.id} data-pool-tree={node.task.id} className="overflow-hidden rounded-2xl border border-border bg-white p-1">{render(node, 0)}</div>)}
  </div>;
}