import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';

// Route queries own their data. Only mounted, visible workflows poll; mutations
// invalidate related resources so a cached screen still reflects local edits.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      refetchIntervalInBackground: false,
      retry: (failureCount, error) => {
        if (axios.isCancel(error)) return false;
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        return failureCount < 1 && (!status || status >= 500);
      },
    },
  },
});

for (const key of ['admin-brands', 'admin-categories']) {
  queryClient.setQueryDefaults([key], { staleTime: 5 * 60_000 });
}
queryClient.setQueryDefaults(['admin-models'], { staleTime: 60_000 });
queryClient.setQueryDefaults(['dashboard-stats'], { staleTime: 15_000 });
queryClient.setQueryDefaults(['admin-request-detail'], { staleTime: 15_000 });
