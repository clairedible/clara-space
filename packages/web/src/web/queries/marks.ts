import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Mark } from "../../api/database/schema";

export type MarkRecord = Mark;

const listOptions = () => orpc.marks.list.queryOptions();

export function useMarks() {
  return useQuery(listOptions());
}

function useMarkCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as MarkRecord[] | undefined;
    },
    patch(updater: (marks: MarkRecord[]) => MarkRecord[]) {
      queryClient.setQueryData(key, (old: MarkRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: MarkRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
    },
  };
}

export function useCreateMark() {
  const cache = useMarkCache();
  return useMutation(
    orpc.marks.create.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useUpdateMark() {
  const cache = useMarkCache();
  return useMutation(
    orpc.marks.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((marks) =>
          marks.map((m) =>
            m.id === input.id ? { ...m, ...(input as Partial<MarkRecord>) } : m,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useDeleteMark() {
  const cache = useMarkCache();
  return useMutation(
    orpc.marks.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((marks) => marks.filter((m) => m.id !== input.id));
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}
