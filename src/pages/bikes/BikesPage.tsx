import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bike, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { apiClient } from '../../api/client';

type BikeStatus = 'NEW' | 'CONTACTED' | 'QUOTED' | 'BOUGHT' | 'CLOSED';

interface BikeInquiry {
  _id: string;
  enquiryNumber: string;
  brandName: string;
  modelName: string;
  purchasedDate: string;
  ownersCount: string;
  vehicleNumber: string;
  rcNumber?: string;
  insuranceDetails?: string;
  kilometersDriven?: string;
  notes?: string;
  customerName: string;
  phone: string;
  email?: string;
  city: string;
  status: BikeStatus;
  quotedPrice?: number;
  adminNotes?: string;
  createdAt: string;
}

const STATUS_STYLE: Record<BikeStatus, string> = {
  NEW: 'bg-sky-100 text-sky-800',
  CONTACTED: 'bg-amber-100 text-amber-800',
  QUOTED: 'bg-purple-100 text-purple-800',
  BOUGHT: 'bg-emerald-100 text-emerald-800',
  CLOSED: 'bg-slate-200 text-slate-700',
};

export const BikesPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'inquiries' | 'models'>('inquiries');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BikeStatus>('ALL');

  // Add model / brand form state
  const [newBrandName, setNewBrandName] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [newModelName, setNewModelName] = useState('');

  const inquiriesQuery = useQuery<{ data: BikeInquiry[] }>({
    queryKey: ['admin-bike-inquiries', search, statusFilter],
    queryFn: async () =>
      (await apiClient.get('/bikes/admin/inquiries', { params: { search: search || undefined, status: statusFilter } })).data,
    enabled: tab === 'inquiries',
  });

  const catalogQuery = useQuery<{ data: { brands: any[]; models: any[] } }>({
    queryKey: ['admin-bike-models'],
    queryFn: async () => (await apiClient.get('/bikes/admin/models')).data,
    enabled: tab === 'models',
  });

  const updateInquiry = useMutation({
    mutationFn: async ({ id, status, quotedPrice }: { id: string; status?: BikeStatus; quotedPrice?: number }) =>
      (await apiClient.patch(`/bikes/admin/inquiries/${id}`, { status, quotedPrice })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-bike-inquiries'] }),
  });

  const createBrand = useMutation({
    mutationFn: async () => (await apiClient.post('/bikes/admin/brands', { name: newBrandName.trim() })).data,
    onSuccess: () => {
      setNewBrandName('');
      qc.invalidateQueries({ queryKey: ['admin-bike-models'] });
    },
  });

  const createModel = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/bikes/admin/models', { brandId: selectedBrandId, name: newModelName.trim() })).data,
    onSuccess: () => {
      setNewModelName('');
      qc.invalidateQueries({ queryKey: ['admin-bike-models'] });
    },
  });

  const deleteModel = useMutation({
    mutationFn: async (id: string) => (await apiClient.delete(`/bikes/admin/models/${id}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-bike-models'] }),
  });

  const brands = catalogQuery.data?.data?.brands || [];
  const models = catalogQuery.data?.data?.models || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Bike className="w-6 h-6 text-amber-500" /> Bikes &amp; Two-Wheelers
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage customer bike sell inquiries separately from mobile pickups, and manage bike brands &amp; models.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1 gap-1">
          <button
            type="button"
            onClick={() => setTab('inquiries')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'inquiries' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bike Inquiries
          </button>
          <button
            type="button"
            onClick={() => setTab('models')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'models' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bike Brands &amp; Models
          </button>
        </div>
      </div>

      {tab === 'inquiries' ? (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'NEW', 'CONTACTED', 'QUOTED', 'BOUGHT', 'CLOSED'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    statusFilter === s ? 'bg-[#0f172a] text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="relative sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search inquiry, vehicle no, bike, phone…"
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {inquiriesQuery.isLoading ? (
              <div className="p-10 text-center text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Loading bike inquiries…
              </div>
            ) : !inquiriesQuery.data?.data?.length ? (
              <div className="p-10 text-center text-xs text-slate-400">No bike inquiries yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Inquiry</th>
                      <th className="px-4 py-3">Bike &amp; Vehicle No.</th>
                      <th className="px-4 py-3">Purchased / Owners</th>
                      <th className="px-4 py-3">RC / Insurance</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inquiriesQuery.data.data.map((item) => (
                      <tr key={item._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900">{item.enquiryNumber}</div>
                          <div className="text-[11px] text-slate-500">
                            {new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {item.brandName} {item.modelName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-600">{item.vehicleNumber}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{item.purchasedDate}</div>
                          <div className="text-[11px] text-slate-500">{item.ownersCount}</div>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-600">
                          <div>RC: {item.rcNumber || '—'}</div>
                          <div>Ins: {item.insuranceDetails || '—'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{item.customerName}</div>
                          <div className="text-[11px] text-slate-500">
                            +91 {item.phone} · {item.city}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={item.status}
                            onChange={(e) => updateInquiry.mutate({ id: item._id, status: e.target.value as BikeStatus })}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border border-slate-200 ${STATUS_STYLE[item.status]}`}
                          >
                            {(['NEW', 'CONTACTED', 'QUOTED', 'BOUGHT', 'CLOSED'] as BikeStatus[]).map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="text-xs font-bold text-slate-900">Add Bike Brand</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="Brand name (e.g. Aprilia)"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  disabled={!newBrandName.trim() || createBrand.isPending}
                  onClick={() => createBrand.mutate()}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="text-xs font-bold text-slate-900">Add Bike Model</div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={selectedBrandId}
                  onChange={(e) => setSelectedBrandId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                >
                  <option value="">Select Brand</option>
                  {brands.map((b: any) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  placeholder="Model name (e.g. Classic 350)"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  disabled={!selectedBrandId || !newModelName.trim() || createModel.isPending}
                  onClick={() => createModel.mutate()}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold text-slate-900">
              All Bike Models ({models.length})
            </div>
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Brand</th>
                    <th className="px-4 py-3">Model</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {models.map((m: any) => (
                    <tr key={m._id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">{m.brandId?.name || '—'}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{m.name}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteModel.mutate(m._id)}
                          className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-semibold"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
