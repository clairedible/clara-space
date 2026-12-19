import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { RoutineStep } from "../../api/database/schema";

export type RoutineStepRecord = RoutineStep;

const listOptions = () => orpc.routineSteps.list.queryOptions();

export function useRoutineStepsList() {
  return useQuery(listOptions());
}

function useCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  const routineKey = orpc.routines.list.queryOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as RoutineStepRecord[] | undefined;
    },
    patch(updater: (steps: RoutineStepRecord[]) => RoutineStepRecord[]) {
      queryClient.setQueryData(key, (old: RoutineStepRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: RoutineStepRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    /** Steps drive when a routine completes, so both lists refetch. */
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: routineKey });
    },
  };
}

export function useCreateRoutineStep() {
  const cache = useCache();
  return useMutation(
    orpc.routineSteps.create.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useUpdateRoutineStep() {
  const cache = useCache();
  return useMutation(
    orpc.routineSteps.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((steps) =>
          steps.map((s) =>
            s.id === input.id ? { ...s, ...(input as Partial<RoutineStepRecord>) } : s,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useDeleteRoutineStep() {
  const cache = useCache();
  return useMutation(
    orpc.routineSteps.remove.mutationOptions({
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

/** Manual ordering: `ids` are the routine's step ids in their new order. */
export function useReorderRoutineSteps() {
  const cache = useCache();
  return useMutation(
    orpc.routineSteps.reorder.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((steps) => {
          const order = new Map(input.ids.map((id, index) => [id, index]));
          return steps
            .map((s) => (order.has(s.id) ? { ...s, sortOrder: order.get(s.id)! } : s))
            .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
        });
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

/** Untick every step of a routine — start over from step 1. */
export function useResetRoutineSteps() {
  const cache = useCache();
  return useMutation(
    orpc.routineSteps.reset.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}
