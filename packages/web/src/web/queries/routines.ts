import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Routine } from "../../api/database/schema";

export type RoutineRecord = Routine;
export type RoutineUnit = "day" | "week" | "month";

const listOptions = () => orpc.routines.list.queryOptions();

export function useRoutines() {
  return useQuery(listOptions());
}

function useRoutineCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  // Completing or deleting a routine can clear the day star server-side.
  const starKey = orpc.star.get.queryOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as RoutineRecord[] | undefined;
    },
    patch(updater: (routines: RoutineRecord[]) => RoutineRecord[]) {
      queryClient.setQueryData(key, (old: RoutineRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: RoutineRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: starKey });
      // Completing or skipping a routine can also advance the Flow queue.
      queryClient.invalidateQueries({ queryKey: orpc.flow.key() });
    },
  };
}

export function useCreateRoutine() {
  const cache = useRoutineCache();
  return useMutation(
    orpc.routines.create.mutationOptions({
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useUpdateRoutine() {
  const cache = useRoutineCache();
  return useMutation(
    orpc.routines.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((routines) =>
          routines.map((r) =>
            r.id === input.id
              ? { ...r, ...(input as Partial<RoutineRecord>) }
              : r,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

/** Tick off a due routine — the server schedules the next occurrence. */
export function useCompleteRoutine() {
  const cache = useRoutineCache();
  return useMutation(
    orpc.routines.complete.mutationOptions({
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useSkipRoutine() {
  const cache = useRoutineCache();
  return useMutation(
    orpc.routines.skip.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useDeleteRoutine() {
  const cache = useRoutineCache();
  return useMutation(
    orpc.routines.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((routines) => routines.filter((r) => r.id !== input.id));
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}
