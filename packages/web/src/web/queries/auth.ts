import { useMutation } from "@tanstack/react-query";
import { orpc } from "../lib/api";

export function useUnlock() {
  return useMutation(orpc.auth.unlock.mutationOptions());
}

export function useVerifyToken() {
  return useMutation(orpc.auth.verify.mutationOptions());
}
