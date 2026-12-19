import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";

/** Tab key → enabled. Tabs missing from the map are enabled. */
export function useTabSettings() {
  return useQuery(orpc.settings.list.queryOptions());
}

export function useSetTabEnabled() {
  const queryClient = useQueryClient();
  return useMutation(
    orpc.settings.set.mutationOptions({
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: orpc.settings.key() }),
    }),
  );
}
