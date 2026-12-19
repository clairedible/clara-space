import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { TaskStep } from "../../api/database/schema";

export type StepRecord = TaskStep;

const listOptions = () => orpc.steps.list.queryOptions();

export function useSteps() {
  return useQuery(listOptions());
}

/** Groups steps by their task, keeping the server's order. */
export function groupSteps(steps: StepRecord[] | undefined) {
  const map = new Map<number, StepRecord[]>();
  for (const step of steps ?? []) {
    const list = map.get(step.taskId);
    if (list) list.push(step);
    else map.set(step.taskId, [step]);
  }
  return map;
}

function useStepCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  const taskKey = orpc.tasks.list.queryOptions().queryKey;
  const starKey = orpc.star.get.queryOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as StepRecord[] | undefined;
    },
    patch(updater: (steps: StepRecord[]) => StepRecord[]) {
      queryClient.setQueryData(key, (old: StepRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: StepRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    /** Steps change task completion, so both lists have to refetch. */
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: taskKey });
      // Finishing the last step can finish the starred task, freeing the star
      // and advancing the Flow queue.
      queryClient.invalidateQueries({ queryKey: starKey });
      queryClient.invalidateQueries({ queryKey: orpc.flow.key() });
    },
  };
}

export function useCreateStep() {
  const cache = useStepCache();
  return useMutation(
    orpc.steps.create.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useUpdateStep() {
  const cache = useStepCache();
  return useMutation(
    orpc.steps.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((steps) =>
          steps.map((s) =>
            s.id === input.id ? { ...s, ...(input as Partial<StepRecord>) } : s,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useDeleteStep() {
  const cache = useStepCache();
  return useMutation(
    orpc.steps.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((steps) => steps.filter((s) => s.id !== input.id));
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

/** Manual ordering: `ids` are the task's step ids in their new order. */
export function useReorderSteps() {
  const cache = useStepCache();
  return useMutation(
    orpc.steps.reorder.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((steps) => {
          const order = new Map(input.ids.map((id, index) => [id, index]));
          return steps
            .map((s) =>
              order.has(s.id) ? { ...s, sortOrder: order.get(s.id)! } : s,
            )
            .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
        });
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

/** Tick the current step of a task; the next one becomes current. */
export function useAdvanceStep() {
  const cache = useStepCache();
  return useMutation(
    orpc.steps.advance.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((steps) => {
          const mine = steps
            .filter((s) => s.taskId === input.taskId)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
          const current = mine.find((s) => !s.done);
          if (!current) return steps;
          return steps.map((s) =>
            s.id === current.id ? { ...s, done: true } : s,
          );
        });
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}
