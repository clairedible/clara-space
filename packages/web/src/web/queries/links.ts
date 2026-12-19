import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { LinkItem } from "../../api/database/schema";

export type LinkRecord = LinkItem;

const listOptions = () => orpc.links.list.queryOptions();

export function useLinks() {
  return useQuery(listOptions());
}

function useLinkCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as LinkRecord[] | undefined;
    },
    patch(updater: (links: LinkRecord[]) => LinkRecord[]) {
      queryClient.setQueryData(key, (old: LinkRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: LinkRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
    },
  };
}

export function useCreateLink() {
  const cache = useLinkCache();
  return useMutation(
    orpc.links.create.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useUpdateLink() {
  const cache = useLinkCache();
  return useMutation(
    orpc.links.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((links) =>
          links.map((l) =>
            l.id === input.id ? { ...l, ...(input as Partial<LinkRecord>) } : l,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

/** Manual ordering: `ids` is one group's link ids in their new order. */
export function useReorderLinks() {
  const cache = useLinkCache();
  return useMutation(
    orpc.links.reorder.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((links) => {
          const group = input.ids
            .map((id) => links.find((l) => l.id === id))
            .filter((l): l is LinkRecord => Boolean(l));
          const slots = group.map((l) => l.sortOrder).sort((a, b) => a - b);
          const next = new Map(group.map((l, i) => [l.id, slots[i] ?? l.sortOrder]));
          return links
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

export function useDeleteLink() {
  const cache = useLinkCache();
  return useMutation(
    orpc.links.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((links) => links.filter((l) => l.id !== input.id));
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}
