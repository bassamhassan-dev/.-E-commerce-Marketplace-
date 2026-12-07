import { QueryClient } from '@tanstack/react-query';

/**
 * The one cache for everything the server owns.
 *
 * Three decisions, and they are the whole policy:
 *  - a read stays fresh for a minute, so moving between two screens does not
 *    refetch what was just read;
 *  - a failed read is retried once, not three times: the screens already say
 *    what went wrong and offer a retry of their own, and a silent three-second
 *    wait before that message is worse than the message;
 *  - window focus does not refetch. The storefront is not a dashboard, and a
 *    request every time the buyer returns to the tab is traffic nobody asked
 *    for. Anything that must be live is invalidated by the write that changed it.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: 0 },
  },
});
