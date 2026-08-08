import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Event } from "../../api/database/schema";

export type EventRecord = Event;

const listOptions = () => orpc.events.list.queryOptions();

export function useEvents() {
  return useQuery(listOptions());
}

function useEventCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  return {
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as EventRecord[] | undefined;
    },
    patch(updater: (events: EventRecord[]) => EventRecord[]) {
      queryClient.setQueryData(key, (old: EventRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: EventRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
    },
  };
}

export function useCreateEvent() {
  const cache = useEventCache();
  return useMutation(
    orpc.events.create.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}

export function useUpdateEvent() {
  const cache = useEventCache();
  return useMutation(
    orpc.events.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((events) =>
          events.map((e) =>
            e.id === input.id ? { ...e, ...(input as Partial<EventRecord>) } : e,
          ),
        );
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useDeleteEvent() {
  const cache = useEventCache();
  return useMutation(
    orpc.events.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((events) => events.filter((e) => e.id !== input.id));
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}
