import { queryOptions } from '@tanstack/react-query';
import { apiClient } from './client';
import { SmartphoneModel } from '../types';

// The catalogue and pricing screens consume the same response and cache entry.
export const modelsQueryOptions = (brandId = '') => queryOptions({
  queryKey: ['admin-models', brandId],
  queryFn: async ({ signal }): Promise<SmartphoneModel[]> => {
    const res = await apiClient.get('/catalogue/admin/models', {
      params: brandId ? { brandId } : undefined,
      signal,
    });
    return res.data.data;
  },
});
