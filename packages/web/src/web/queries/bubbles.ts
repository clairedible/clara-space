import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Bubble } from "../../api/database/schema";

export type BubbleRecord = Bubble;

const listOptions = () => orpc.bubbles.list.queryOptions();

export function useBubbles() {
  return useQuery(listOptions());
}

function useBubbleCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as BubbleRecord[] | undefined;
    },
    patch(updater: (bubbles: BubbleRecord[]) => BubbleRecord[]) {
      queryClient.setQueryData(key, (old: BubbleRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: BubbleRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
    },
  };
}

export function useCreateBubble() {
  const cache = useBubbleCache();
  return useMutation(
    orpc.bubbles.create.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useUpdateBubble() {
  const cache = useBubbleCache();
  return useMutation(
    orpc.bubbles.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((bubbles) =>
          bubbles.map((b) =>
            b.id === input.id ? { ...b, ...(input as Partial<BubbleRecord>) } : b,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useDeleteBubble() {
  const cache = useBubbleCache();
  return useMutation(
    orpc.bubbles.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((bubbles) => bubbles.filter((b) => b.id !== input.id));
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

/** Manual ordering: `ids` is one group's row ids in their new order. */
export function useReorderBubbles() {
  const cache = useBubbleCache();
  return useMutation(
    orpc.bubbles.reorder.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((bubbles) => {
          const group = input.ids
            .map((id) => bubbles.find((l) => l.id === id))
            .filter((l): l is BubbleRecord => Boolean(l));
          const slots = group.map((l) => l.sortOrder).sort((a, b) => a - b);
          const next = new Map(group.map((l, i) => [l.id, slots[i] ?? l.sortOrder]));
          return bubbles
            .map((l) =>
              next.has(l.id) ? { ...l, sortOrder: next.get(l.id) as number } : l,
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

