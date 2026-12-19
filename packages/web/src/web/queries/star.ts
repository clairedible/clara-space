import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { DayStar } from "../../api/database/schema";

export type DayStarRecord = DayStar;
export type StarKind = "task" | "routine";

const getOptions = () => orpc.star.get.queryOptions();

/** The one starred item of My Day, or null when nothing is starred. */
export function useDayStar() {
  return useQuery(getOptions());
}

function useCache() {
  const queryClient = useQueryClient();
  const key = getOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as DayStarRecord | null | undefined;
    },
    patch(next: DayStarRecord | null) {
      queryClient.setQueryData(key, next);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: orpc.flow.key() });
    },
  };
}

/** Starring something new drops the previous star automatically. */
export function useSetStar() {
  const cache = useCache();
  return useMutation(
    orpc.star.set.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch({
          id: 1,
          kind: input.kind,
          refId: input.refId,
          updatedAt: new Date(),
        });
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.patch(ctx?.prev ?? null),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useClearStar() {
  const cache = useCache();
  return useMutation(
    orpc.star.clear.mutationOptions({
      onSettled: () => cache.invalidate(),
    }),
  );
}
