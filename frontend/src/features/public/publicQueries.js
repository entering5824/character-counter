import { QueryClient } from "@tanstack/react-query";
import { request } from "../../shared/management/api.js";

export const publicClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, error) => count < 1 && (error instanceof TypeError || ("status" in error && Number(error.status) >= 500)),
      retryDelay: 750,
      refetchOnWindowFocus: false,
      gcTime: 60_000,
    },
  },
});

export const statsQuery = {
  queryKey: ["public", "stats"],
  queryFn: ({ signal }) => request("/api/public/stats", { signal }),
  staleTime: 30_000,
};

export function profileQuery(owner, game) {
  return {
    queryKey: ["public", "profile", owner, game],
    queryFn: ({ signal }) => request(`/api/public/profiles/${encodeURIComponent(owner)}/${encodeURIComponent(game)}`, { signal }),
    gcTime: 0,
  };
}
