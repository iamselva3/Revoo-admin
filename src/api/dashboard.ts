import { queryOptions } from '@tanstack/react-query';
import { apiClient } from './client';

export interface AnalyticsBucket {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  buybackRequests: number;
  storeOrders: number;
  storeSales: number;
  buybackPayouts: number;
}

export interface DashboardAnalyticsData {
  timezone: string;
  currency: 'INR';
  generatedAt: string;
  weekly: AnalyticsBucket[];
  monthly: AnalyticsBucket[];
}

export const dashboardAnalyticsOptions = queryOptions({
  queryKey: ['dashboard-analytics'],
  queryFn: async (): Promise<DashboardAnalyticsData> => (await apiClient.get('/dashboard/analytics')).data.data,
  staleTime: 60_000,
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
});
