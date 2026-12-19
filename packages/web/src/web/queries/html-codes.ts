import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { HtmlCode } from "../../api/database/schema";

export type HtmlCodeRecord = HtmlCode;

const listOptions = () => orpc.htmlCodes.list.queryOptions();

export function useHtmlCodes() {
  return useQuery(listOptions());
}

function useHtmlCodeCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as HtmlCodeRecord[] | undefined;
    },
    patch(updater: (htmlCodes: HtmlCodeRecord[]) => HtmlCodeRecord[]) {
      queryClient.setQueryData(key, (old: HtmlCodeRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: HtmlCodeRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
    },
  };
}

export function useCreateHtmlCode() {
  const cache = useHtmlCodeCache();
  return useMutation(
    orpc.htmlCodes.create.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useUpdateHtmlCode() {
  const cache = useHtmlCodeCache();
  return useMutation(
    orpc.htmlCodes.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((htmlCodes) =>
          htmlCodes.map((b) =>
            b.id === input.id ? { ...b, ...(input as Partial<HtmlCodeRecord>) } : b,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useDeleteHtmlCode() {
  const cache = useHtmlCodeCache();
  return useMutation(
    orpc.htmlCodes.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((htmlCodes) => htmlCodes.filter((b) => b.id !== input.id));
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

/** Manual ordering: `ids` is one group's row ids in their new order. */
export function useReorderHtmlCodes() {
  const cache = useHtmlCodeCache();
  return useMutation(
    orpc.htmlCodes.reorder.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((htmlCodes) => {
          const group = input.ids
            .map((id) => htmlCodes.find((l) => l.id === id))
            .filter((l): l is HtmlCodeRecord => Boolean(l));
          const slots = group.map((l) => l.sortOrder).sort((a, b) => a - b);
          const next = new Map(group.map((l, i) => [l.id, slots[i] ?? l.sortOrder]));
          return htmlCodes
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

