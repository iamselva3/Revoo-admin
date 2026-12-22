import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  History,
  Loader2,
  Power,
  RefreshCw,
  Scale,
  Search,
  Undo2,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { HistoryPhone, PhonePriceHistoryModal } from '../../components/pricing/PhonePriceHistoryModal';

interface Actor {
  adminId?: string;
  name?: string;
}

interface Change {
  modelId: string;
  variantId: string;
  brandName: string;
  modelName: string;
  variant: string;
  ourPrice: number;
  turncashPrice: number;
  turncashModel: string;
  turncashVariant: string;
  url?: string;
  turncashSitePrice?: number;
  dofyPrice?: number;
  cashifyPrice?: number;
  lowestSource?: 'TURNCASH' | 'DOFY' | 'CASHIFY';
  highestSource?: 'TURNCASH' | 'DOFY' | 'CASHIFY';
}

interface Summary {
  compared: number;
  same: number;
  different: number;
  turncashHigher: number;
  turncashLower: number;
  turncashOnlyModels: number;
  turncashOnlyVariants: number;
  ourModelsNotOnTurncash: number;
  ourVariantsNotOnTurncash: number;
}

type Status = 'SCANNED' | 'APPLYING' | 'APPLIED' | 'UNDOING' | 'UNDONE';

interface SyncListItem {
  _id: string;
  source?: string;
  status: Status;
  scannedAt: string;
  scannedBy?: Actor;
  turncash?: { revision: number | null; catalogue?: string };
  summary: Summary;
  applied?: { at: string; by?: Actor; count: number };
  undone?: { at: string; by?: Actor; restored: number };
}

interface Sync extends SyncListItem {
  turncash: { revision: number | null; brandPages: number; modelsOnPages: number; phones: number; variants: number; hidden: string[]; noPrice: string[] };
  changes: Change[];
  turncashOnlyModels: Array<{ brandName: string; model: string; url?: string; variants: Array<{ variant: string; price: number }> }>;
  turncashOnlyVariants: Array<{ brandName: string; modelName: string; variant: string; price: number; url?: string }>;
  autoAddedModels?: Array<{
    modelId: string;
    brandName: string;
    modelName: string;
    basePrice: number;
    imageUrl?: string;
    source?: string;
    variants: Array<{ variant: string; price: number }>;
  }>;
  autoAddedVariants?: Array<{
    modelId: string;
    variantId: string;
    brandName: string;
    modelName: string;
    variant: string;
    price: number;
    source?: string;
  }>;
  ourModelsNotOnTurncash: Array<{ brandName: string; modelName: string }>;
  ourVariantsNotOnTurncash: Array<{ brandName: string; modelName: string; variant: string }>;
  nameDifferences: Array<{ ours: string; turncash: string }>;
  applied?: {
    at: string;
    by?: Actor;
    count: number;
    skipped: Array<{ variantId: string; modelName: string; variant: string; reason: string }>;
    models: Array<{ modelId: string; variants: Array<{ variantId: string; priceBefore: number; priceAfter: number }> }>;
  };
  undone?: { at: string; by?: Actor; restored: number; skipped: Array<{ modelName: string; reason: string }> };
}

interface AutoSyncState {
  enabled: boolean;
  mode: 'MANUAL_ONLY' | 'LIVE_1M' | 'SCHEDULED_11_18_IST';
  schedule: string[];
  extraAmount?: number;
  lastSlotKey: string;
  lastProbeKey: string;
  lastRunAt: string | null;
  lastCheckedAt: string | null;
  lastStatus: 'UPDATED' | 'NO_CHANGES' | 'FAILED' | null;
  lastSummary: string;
  lastSyncId: string | null;
}

const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`;
const when = (d?: string) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
const errorText = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;
const PAGE_SIZE = 50;
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
/** Turncash's name is worth showing only when it's really spelled differently ("Xiaomi Mi 14" vs "Xiaomi 14"). */
const spelledDifferently = (ours: string, theirs: string, brand: string) => {
  const key = (s: string) => {
    const lower = s.toLowerCase();
    const b = brand.toLowerCase();
    return (lower.startsWith(`${b} `) ? lower.slice(b.length + 1) : lower).replace(/[^a-z0-9]/g, '');
  };
  return key(ours) !== key(theirs);
};

type PriceSource = 'TURNCASH' | 'DOFY' | 'CASHIFY' | 'HIGHEST_ALL';

const SOURCE_META: Record<PriceSource, { label: string; domain: string }> = {
  TURNCASH: { label: 'Turncash', domain: 'turncash.in' },
  DOFY: { label: 'Dofy', domain: 'dofy.in' },
  CASHIFY: { label: 'Cashify', domain: 'cashify.in' },
  HIGHEST_ALL: { label: 'Highest (All 3)', domain: 'turncash + dofy + cashify' },
};

const COMPETITOR_BRANDS = [
  { slug: '', label: 'All brands (2,000+ variants)' },
  { slug: 'apple', label: 'Apple (fast)' },
  { slug: 'samsung', label: 'Samsung' },
  { slug: 'oneplus', label: 'OnePlus' },
  { slug: 'google', label: 'Google' },
  { slug: 'oppo', label: 'Oppo' },
  { slug: 'vivo', label: 'Vivo' },
  { slug: 'xiaomi', label: 'Xiaomi' },
  { slug: 'motorola', label: 'Motorola' },
  { slug: 'realme', label: 'Realme' },
  { slug: 'poco', label: 'POCO' },
  { slug: 'iqoo', label: 'iQOO' },
  { slug: 'nothing', label: 'Nothing' },
  { slug: 'infinix', label: 'Infinix' },
  { slug: 'tecno', label: 'Tecno' },
  { slug: 'nokia', label: 'Nokia' },
];

type Tab = 'all' | 'higher' | 'lower';

/**
 * Competitor Price Check: reads turncash.in, dofy.in, or cashify.in live, compares phone variant
 * top prices with ours and lets the admin set chosen ones. Every update can be undone.
 */
export const TurncashPriceCheckPage: React.FC = () => {
  const queryClient = useQueryClient();
  const source: PriceSource = 'HIGHEST_ALL';
  const [scanBrand, setScanBrand] = useState<string>('');
  const [bgScanning, setBgScanning] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('all');
  const [pageTab, setPageTab] = useState<'scanner' | 'phone_history'>('scanner');
  const [phoneHistorySearch, setPhoneHistorySearch] = useState('');
  const [historyPhone, setHistoryPhone] = useState<HistoryPhone | null>(null);
  const debouncedHistorySearch = useDebouncedValue(phoneHistorySearch.trim());
  const [viewSlide, setViewSlide] = useState<'prices' | 'new_items'>('prices');
  const [brand, setBrand] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [extraAmountInput, setExtraAmountInput] = useState('0');
  const [confirm, setConfirm] = useState<'apply' | 'undo' | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const sourceMeta = SOURCE_META[source];

  const history = useQuery<{ data: SyncListItem[]; meta: { scanValidMinutes: number } }>({
    queryKey: ['turncash-syncs', source],
    queryFn: async () => (await apiClient.get('/pricing/turncash/syncs', { params: { source } })).data,
  });
  const autoSync = useQuery<{ data: AutoSyncState }>({
    queryKey: ['turncash-auto-sync'],
    queryFn: async () => (await apiClient.get('/pricing/turncash/auto-sync')).data,
  });
  const phoneHistory = useQuery<{
    data: Array<{
      modelId: string;
      variantId?: string;
      date: string;
      syncId: string;
      action: 'APPLIED' | 'UNDONE' | 'AUTO_ADDED_MODEL' | 'AUTO_ADDED_VARIANT';
      brandName: string;
      modelName: string;
      variant: string;
      priceBefore: number | null;
      priceAfter: number;
      turncashSitePrice?: number;
      dofyPrice?: number;
      cashifyPrice?: number;
      winningSource: string;
      updatedBy: string;
    }>;
  }>({
    queryKey: ['phone-price-history', debouncedHistorySearch],
    queryFn: async ({ signal }) =>
      (await apiClient.get('/pricing/turncash/phone-history', { params: { search: debouncedHistorySearch || undefined, limit: 200 }, signal })).data,
    enabled: pageTab === 'phone_history',
  });
  const toggleAutoSync = useMutation({
    mutationFn: async (enabled: boolean) => (await apiClient.put('/pricing/turncash/auto-sync', { enabled })).data.data as AutoSyncState,
    onSuccess: (data) => {
      queryClient.setQueryData(['turncash-auto-sync'], { data });
    },
  });
  const currentId = selectedId ?? history.data?.data[0]?._id ?? null;
  const validMinutes = history.data?.meta.scanValidMinutes ?? 60;

  const detail = useQuery<{ data: Sync }>({
    queryKey: ['turncash-sync', currentId],
    queryFn: async () => (await apiClient.get(`/pricing/turncash/syncs/${currentId}`)).data,
    enabled: pageTab === 'scanner' && Boolean(currentId),
  });
  const sync = detail.data?.data;

  // A new scan starts with every difference ticked; the admin unticks what to keep
  useEffect(() => {
    setPicked(new Set(sync?.status === 'SCANNED' ? sync.changes.map((c) => c.variantId) : []));
    setPage(1);
  }, [sync?._id, sync?.status]);

  const scanStatusQuery = useQuery<{
    data: { running: boolean; source: PriceSource | null; lastError: string | null; lastSyncId: string | null };
  }>({
    queryKey: ['turncash-scan-status'],
    queryFn: async () => (await apiClient.get('/pricing/turncash/scan-status')).data,
    refetchInterval: bgScanning ? 3000 : false,
    enabled: bgScanning,
  });

  useEffect(() => {
    const st = scanStatusQuery.data?.data;
    if (!st) return;
    if (bgScanning && !st.running) {
      setBgScanning(false);
      queryClient.invalidateQueries({ queryKey: ['turncash-syncs', source] });
      queryClient.invalidateQueries({ queryKey: ['phone-price-history'] });
      queryClient.invalidateQueries({ queryKey: ['phone-price-timeline'] });
      if (st.lastSyncId) {
        setSelectedId(st.lastSyncId);
      }
    }
  }, [bgScanning, scanStatusQuery.data, queryClient, source]);

  const showSync = (data: Sync) => {
    queryClient.setQueryData(['turncash-sync', data._id], { data });
    queryClient.invalidateQueries({ queryKey: ['turncash-syncs', source] });
    queryClient.invalidateQueries({ queryKey: ['phone-price-history'] });
    queryClient.invalidateQueries({ queryKey: ['phone-price-timeline'] });
    setSelectedId(data._id);
  };

  const scan = useMutation({
    mutationFn: async () => {
      const useAsync = !scanBrand;
      const res = (
        await apiClient.post('/pricing/turncash/scan', {
          source,
          ...(scanBrand ? { brandSlug: scanBrand } : {}),
          ...(useAsync ? { async: true } : {}),
        })
      ).data;
      if (res?.async) return null;
      return res.data as Sync;
    },
    onSuccess: (data) => {
      if (!data) {
        setBgScanning(true);
        return;
      }
      setTab('all');
      setBrand('');
      setSearch('');
      showSync(data);
    },
  });
  const extraAmount = Math.max(-100000, Math.min(100000, Math.round(Number(extraAmountInput) || 0)));

  const apply = useMutation({
    mutationFn: async () =>
      (await apiClient.post(`/pricing/turncash/syncs/${sync!._id}/apply`, { variantIds: [...picked], extraAmount })).data.data as Sync,
    onSuccess: (data) => {
      setConfirm(null);
      showSync(data);
      queryClient.invalidateQueries({ queryKey: ['admin-models'] });
    },
  });
  const applyExtraAll = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/pricing/turncash/apply-extra', { extraAmount })).data as {
        success: boolean;
        message: string;
        data: { updatedModels: number; extraAmount: number; sync?: Sync };
      },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['turncash-syncs', source] });
      queryClient.invalidateQueries({ queryKey: ['turncash-auto-sync'] });
      queryClient.invalidateQueries({ queryKey: ['admin-models'] });
      if (res.data?.sync) {
        showSync(res.data.sync);
      }
    },
  });
  const undoById = useMutation({
    mutationFn: async (syncId: string) => (await apiClient.post(`/pricing/turncash/syncs/${syncId}/undo`)).data.data as Sync,
    onSuccess: (data) => {
      showSync(data);
      queryClient.invalidateQueries({ queryKey: ['turncash-syncs', source] });
      queryClient.invalidateQueries({ queryKey: ['turncash-auto-sync'] });
      queryClient.invalidateQueries({ queryKey: ['admin-models'] });
    },
  });
  const activeExtraSync = useMemo(
    () => (history.data?.data || []).find((h) => h.source === 'EXTRA_ALL' && h.status === 'APPLIED'),
    [history.data]
  );
  const undo = useMutation({
    mutationFn: async () => (await apiClient.post(`/pricing/turncash/syncs/${sync!._id}/undo`)).data.data as Sync,
    onSuccess: (data) => {
      setConfirm(null);
      showSync(data);
      queryClient.invalidateQueries({ queryKey: ['admin-models'] });
    },
  });

  const ageMinutes = sync ? Math.floor((now - new Date(sync.scannedAt).getTime()) / 60_000) : 0;
  const editable = sync?.status === 'SCANNED';
  const stale = editable && ageMinutes >= validMinutes;

  const brands = useMemo(() => [...new Set((sync?.changes || []).map((c) => c.brandName))].sort(), [sync]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (sync?.changes || []).filter(
      (c) =>
        (tab === 'all' || (tab === 'higher' ? c.turncashPrice > c.ourPrice : c.turncashPrice < c.ourPrice)) &&
        (!brand || c.brandName === brand) &&
        (!q || `${c.brandName} ${c.modelName} ${c.variant} ${c.turncashModel}`.toLowerCase().includes(q))
    );
  }, [sync, tab, brand, search]);
  useEffect(() => setPage(1), [tab, brand, search]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((Math.min(page, pageCount) - 1) * PAGE_SIZE, Math.min(page, pageCount) * PAGE_SIZE);

  const pickedChanges = (sync?.changes || []).filter((c) => picked.has(c.variantId));
  const goingUp = pickedChanges.filter((c) => Math.max(0, c.turncashPrice + (editable ? extraAmount : 0)) > c.ourPrice).length;
  const allShownPicked = rows.length > 0 && rows.every((c) => picked.has(c.variantId));

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleShown = () =>
    setPicked((prev) => {
      const next = new Set(prev);
      for (const c of rows) {
        if (allShownPicked) next.delete(c.variantId);
        else next.add(c.variantId);
      }
      return next;
    });

  const selectOnlyLower = () => {
    setPicked(new Set((sync?.changes || []).filter((c) => c.turncashPrice < c.ourPrice).map((c) => c.variantId)));
    setTab('lower');
  };
  const selectOnlyHigher = () => {
    setPicked(new Set((sync?.changes || []).filter((c) => c.turncashPrice > c.ourPrice).map((c) => c.variantId)));
    setTab('higher');
  };
  const selectAllChanges = () => {
    setPicked(new Set((sync?.changes || []).map((c) => c.variantId)));
    setTab('all');
  };
  const clearPicked = () => setPicked(new Set());

  const appliedIds = useMemo(() => {
    const set = new Map<string, number>();
    for (const m of sync?.applied?.models || []) for (const v of m.variants) if (v.priceBefore !== v.priceAfter) set.set(v.variantId, v.priceAfter);
    return set;
  }, [sync]);
  const skippedById = useMemo(() => new Map((sync?.applied?.skipped || []).map((s) => [s.variantId, s.reason])), [sync]);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Scale className="w-6 h-6 text-emerald-600" /> {sourceMeta.label} Price Check
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Each scan reads {sourceMeta.domain} at that moment and compares the top-condition price of every phone variant with ours. Nothing changes on
            the website until you choose prices and click Update, and every update can be undone.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={scanBrand}
            onChange={(e) => setScanBrand(e.target.value)}
            aria-label="Brand to scan"
            className="px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {COMPETITOR_BRANDS.map((b) => (
              <option key={b.slug || 'all'} value={b.slug}>
                {b.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => scan.mutate()}
            disabled={scan.isPending || bgScanning}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-sm hover:bg-emerald-700 disabled:opacity-70 whitespace-nowrap"
          >
            {scan.isPending || bgScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {scan.isPending || bgScanning ? `Reading ${sourceMeta.domain}…` : `Scan ${sourceMeta.label} now`}
          </button>
        </div>
      </div>

      {/* Page Mode Tabs: Scanner vs Phone Price History */}
      <div className="inline-flex flex-wrap rounded-2xl border border-slate-200 bg-slate-100 p-1 gap-1">
        <button
          type="button"
          onClick={() => setPageTab('scanner')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            pageTab === 'scanner' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Highest (All 3) Scanner
        </button>
        <button
          type="button"
          onClick={() => setPageTab('phone_history')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            pageTab === 'phone_history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Phone Price History
        </button>
      </div>

      {historyPhone && <PhonePriceHistoryModal key={historyPhone.modelId} phone={historyPhone} onClose={() => setHistoryPhone(null)} />}

      {pageTab === 'phone_history' ? (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Phone Price History</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                See when each phone&apos;s price was updated, what Turncash, Dofy, and Cashify showed on that date, and which app gave the highest price.
              </p>
            </div>
            <div className="relative sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={phoneHistorySearch}
                onChange={(e) => setPhoneHistorySearch(e.target.value)}
                placeholder="Search phone e.g. Vivo Y11 5G, iPhone 15"
                aria-label="Search phone price history"
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {phoneHistory.isLoading ? (
              <div className="px-6 py-12 text-center text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Loading phone price history…
              </div>
            ) : !phoneHistory.data?.data?.length ? (
              <div className="px-6 py-12 text-center text-xs text-slate-400">
                No price updates found{phoneHistorySearch ? ` for "${phoneHistorySearch}"` : ''}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Phone &amp; Variant</th>
                      <th className="px-4 py-3 text-right">Old → New Price</th>
                      <th className="px-4 py-3 text-right">Turncash</th>
                      <th className="px-4 py-3 text-right">Dofy</th>
                      <th className="px-4 py-3 text-right">Cashify</th>
                      <th className="px-4 py-3">Highest App</th>
                      <th className="px-4 py-3">Updated By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {phoneHistory.data.data.map((row, idx) => (
                      <tr key={`${row.syncId}-${row.modelName}-${row.variant}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{when(row.date)}</td>
                        <td className="px-4 py-2.5">
                          <button type="button" disabled={!row.modelId} onClick={() => setHistoryPhone({ modelId: row.modelId, modelName: row.modelName, brandName: row.brandName })} className="phone-history-link" aria-label={`View all-time price history for ${row.modelName}`}><span>{row.modelName}</span><History className="h-3 w-3 shrink-0" /></button>
                          <div className="text-[11px] text-slate-500">
                            {row.brandName ? `${row.brandName} · ` : ''}
                            <span className="font-mono">{row.variant}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono whitespace-nowrap">
                          {row.priceBefore != null ? (
                            <span>
                              <span className="text-slate-400">{inr(row.priceBefore)}</span>
                              <span className="mx-1 text-slate-400">→</span>
                              <span className="font-bold text-slate-900">{inr(row.priceAfter)}</span>
                            </span>
                          ) : (
                            <span className="font-bold text-emerald-700">New: {inr(row.priceAfter)}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600">{row.turncashSitePrice ? inr(row.turncashSitePrice) : '—'}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600">{row.dofyPrice ? inr(row.dofyPrice) : '—'}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600">{row.cashifyPrice ? inr(row.cashifyPrice) : '—'}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                            {row.winningSource}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                          <div>{row.updatedBy}</div>
                          <div className="text-[10px] text-slate-400">{row.action.replace(/_/g, ' ')}</div>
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
        <>
      {/* Auto-Sync Highest (All 3) Toggle */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              autoSync.data?.data.enabled === false ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            <Power className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900">Auto-Sync · Highest (All 3)</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  autoSync.isLoading
                    ? 'bg-slate-100 text-slate-500'
                    : autoSync.data?.data.enabled
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {autoSync.isLoading
                  ? 'Loading…'
                  : autoSync.data?.data.enabled
                    ? 'ON · Auto-Scan & Apply Highest'
                    : 'OFF · Manual Only'}
              </span>
            </div>
            <p className="text-slate-500 mt-0.5">
              {autoSync.data?.data.enabled
                ? 'Auto-sync is ON: checks Turncash revision every minute and scans Turncash, Dofy & Cashify hourly, automatically applying the highest prices, adding new models/variants, and emailing admins.'
                : 'Auto-sync is OFF: prices only update when you manually scan, compare, and click Update.'}
            </p>
            {(autoSync.data?.data.lastCheckedAt || autoSync.data?.data.lastRunAt) && (
              <p className="text-[11px] text-slate-500 mt-1">
                {autoSync.data?.data.lastCheckedAt ? (
                  <>Last checked: <b>{when(autoSync.data.data.lastCheckedAt)}</b></>
                ) : (
                  <>Last updated run: <b>{when(autoSync.data.data.lastRunAt!)}</b></>
                )}
                {autoSync.data?.data.lastSummary ? ` · ${autoSync.data.data.lastSummary}` : ''}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {autoSync.data?.data && (
            <button
              type="button"
              disabled={toggleAutoSync.isPending}
              onClick={() => toggleAutoSync.mutate(!autoSync.data!.data.enabled)}
              role="switch"
              aria-checked={autoSync.data.data.enabled}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap disabled:opacity-60 ${
                autoSync.data.data.enabled
                  ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
              }`}
            >
              {toggleAutoSync.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
              {autoSync.data.data.enabled ? 'Turn Auto-Sync OFF' : 'Turn Auto-Sync ON'}
            </button>
          )}
        </div>
      </div>

      {/* Always-visible: Update All Mobiles Price (+₹ Extra on top of current/highest prices) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900">Update All Mobiles Price (+₹ Extra)</span>
            {(autoSync.data?.data.extraAmount || 0) !== 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                Active markup: {(autoSync.data?.data.extraAmount || 0) > 0 ? `+₹${autoSync.data?.data.extraAmount}` : `-₹${Math.abs(autoSync.data?.data.extraAmount || 0)}`} (kept on future auto-syncs)
              </span>
            )}
          </div>
          <p className="text-slate-500 mt-0.5">
            Add (or subtract) a flat amount across every active phone in your catalogue, even when all variants already match the highest competitor price.
          </p>
          {applyExtraAll.isSuccess && (
            <p className="text-emerald-700 font-semibold mt-1">{applyExtraAll.data.message}</p>
          )}
          {applyExtraAll.isError && (
            <p className="text-rose-600 font-semibold mt-1">{errorText(applyExtraAll.error, 'Could not update all mobile prices.')}</p>
          )}
          {activeExtraSync && (
            <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
              <span>
                <b>Active bulk update:</b> {activeExtraSync.turncash?.catalogue || 'Extra applied'} ·{' '}
                {when(activeExtraSync.applied?.at || activeExtraSync.scannedAt)}
                {activeExtraSync.applied?.by?.name ? ` by ${activeExtraSync.applied.by.name}` : ''}
              </span>
              <button
                type="button"
                disabled={undoById.isPending}
                onClick={() => undoById.mutate(activeExtraSync._id)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-0.5 font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              >
                <Undo2 className="w-3 h-3" /> {undoById.isPending ? 'Undoing…' : 'Undo this'}
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="global-extra-amount" className="text-xs font-bold text-slate-700 whitespace-nowrap">
            Extra (+₹):
          </label>
          <input
            id="global-extra-amount"
            type="number"
            step={50}
            value={extraAmountInput}
            onChange={(e) => setExtraAmountInput(e.target.value)}
            className="w-24 px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            placeholder="200"
          />
          <button
            type="button"
            disabled={applyExtraAll.isPending || extraAmount === 0}
            onClick={() => applyExtraAll.mutate()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
          >
            {applyExtraAll.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            {extraAmount === 0
              ? 'Update All Mobiles Price'
              : `Update All Mobiles (${extraAmount > 0 ? `+₹${extraAmount}` : `-₹${Math.abs(extraAmount)}`})`}
          </button>
        </div>
      </div>

      {(scan.isPending || bgScanning) && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 flex items-center gap-2" role="status">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          {bgScanning
            ? `Scanning all 2,000+ phone variants on ${sourceMeta.domain} in the background… Results will appear automatically when ready.`
            : `Reading ${sourceMeta.domain}’s current prices and checking them against our catalogue.`}
        </div>
      )}
      {scan.isError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 flex items-start gap-2 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300" role="alert">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {errorText(scan.error, 'The scan failed. Nothing was changed. Please try again.')}
        </div>
      )}

      {!currentId && !history.isLoading && !scan.isPending && !bgScanning && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          <Scale className="w-8 h-8 mx-auto text-slate-300 mb-2" />
          No {sourceMeta.label} scans yet. Click <b>Scan {sourceMeta.label} now</b> to compare phone prices.
        </div>
      )}

      {currentId && detail.isLoading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Loading scan…
        </div>
      )}

      {sync && (
        <>
          {/* What this scan is */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center gap-3 text-xs text-slate-600">
            <div className="flex-1">
              <p className="text-sm font-bold text-slate-900">
                Scan of {when(sync.scannedAt)}
                {sync.scannedBy?.name ? <span className="font-medium text-slate-500"> · by {sync.scannedBy.name}</span> : null}
              </p>
              <p className="mt-0.5">
                Read {sync.turncash.phones.toLocaleString('en-IN')} phones ({sync.turncash.variants.toLocaleString('en-IN')} variants) from {sourceMeta.domain}
                {sync.turncash.revision != null ? `, price list revision ${sync.turncash.revision}` : ''}.
              </p>
            </div>
            <StatusPill sync={sync} />
          </div>

          {stale && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 flex items-start gap-2 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300" role="alert">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              This scan is {ageMinutes} minutes old and Turncash may have changed their prices since. Scan again before updating.
            </div>
          )}

          {sync.status === 'APPLIED' && sync.applied && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 flex flex-col sm:flex-row sm:items-center gap-3 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300" role="status">
              <div className="flex-1 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <b>
                    {sync.applied.count} price{sync.applied.count === 1 ? '' : 's'} updated to Turncash’s
                  </b>{' '}
                  on {when(sync.applied.at)}
                  {sync.applied.by?.name ? ` by ${sync.applied.by.name}` : ''}. The website and app show them now.
                  {sync.applied.skipped.length > 0 && (
                    <span className="block mt-1 text-amber-800">
                      {sync.applied.skipped.length} left as they were because they were edited after the scan (marked below).
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirm('undo')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-300 bg-white text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo this update
              </button>
            </div>
          )}

          {sync.status === 'UNDONE' && sync.undone && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 flex items-start gap-2" role="status">
              <Undo2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                Undone on {when(sync.undone.at)}
                {sync.undone.by?.name ? ` by ${sync.undone.by.name}` : ''}: {sync.undone.restored} price{sync.undone.restored === 1 ? '' : 's'} put back.
                {sync.undone.skipped.length > 0 && (
                  <span className="block mt-1">
                    Left as they are (re-priced after the update): {sync.undone.skipped.map((s) => s.modelName).join(', ')}.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Totals */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Variants compared" value={sync.summary.compared} />
            <Stat label={`Same as ${sourceMeta.label}`} value={sync.summary.same} tone="emerald" />
            <Stat label={`${sourceMeta.label} pays more (ours lower)`} value={sync.summary.turncashHigher} tone="sky" icon={<ArrowUpRight className="w-3.5 h-3.5" />} />
            <Stat label={`${sourceMeta.label} pays less (ours higher)`} value={sync.summary.turncashLower} tone="rose" icon={<ArrowDownRight className="w-3.5 h-3.5" />} />
          </div>

          {/* Slide Switcher: Price Differences vs New Models & Variants Added */}
          <div className="inline-flex flex-wrap rounded-2xl border border-slate-200 bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setViewSlide('prices')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                viewSlide === 'prices' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Price Differences ({sync.changes.length})
            </button>
            <button
              type="button"
              onClick={() => setViewSlide('new_items')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                viewSlide === 'new_items' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Models &amp; Variants Added ({(sync.autoAddedModels?.length || 0) + (sync.autoAddedVariants?.length || 0)})
            </button>
          </div>

          {viewSlide === 'new_items' ? (
            <div className="space-y-4">
              {/* Auto-Added Models */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    Auto-Added New Models ({sync.autoAddedModels?.length || 0})
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Added with default animated phone image — you can upload a custom photo anytime in Catalogue.
                  </span>
                </div>
                {!sync.autoAddedModels || sync.autoAddedModels.length === 0 ? (
                  <div className="px-6 py-10 text-center text-xs text-slate-400">
                    No new models were added in this scan.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">Model</th>
                          <th className="px-4 py-3">Brand</th>
                          <th className="px-4 py-3">Variants &amp; Highest Prices</th>
                          <th className="px-4 py-3 text-right">Base Price</th>
                          <th className="px-4 py-3">Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sync.autoAddedModels.map((m) => (
                          <tr key={m.modelId} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-3">
                                <img
                                  src={m.imageUrl || '/default-phone.svg'}
                                  alt={m.modelName}
                                  className="w-9 h-11 rounded-lg object-contain border border-slate-200 bg-slate-50 shrink-0"
                                />
                                <button type="button" onClick={() => setHistoryPhone({ modelId: m.modelId, modelName: m.modelName, brandName: m.brandName })} className="phone-history-link" aria-label={`View all-time price history for ${m.modelName}`}><span>{m.modelName}</span><History className="h-3 w-3 shrink-0" /></button>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">{m.brandName}</td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-wrap gap-1.5">
                                {m.variants.map((v) => (
                                  <span
                                    key={v.variant}
                                    className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]"
                                  >
                                    {v.variant}: {inr(v.price)}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">{inr(m.basePrice)}</td>
                            <td className="px-4 py-2.5">
                              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                {m.source || 'HIGHEST'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Auto-Added Variants */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold text-slate-900">
                  Auto-Added New Variants ({sync.autoAddedVariants?.length || 0})
                </div>
                {!sync.autoAddedVariants || sync.autoAddedVariants.length === 0 ? (
                  <div className="px-6 py-10 text-center text-xs text-slate-400">
                    No new variants were added for existing models in this scan.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">Model</th>
                          <th className="px-4 py-3">Brand</th>
                          <th className="px-4 py-3">New Variant</th>
                          <th className="px-4 py-3 text-right">Highest Price</th>
                          <th className="px-4 py-3">Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sync.autoAddedVariants.map((v) => (
                          <tr key={v.variantId} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5"><button type="button" onClick={() => setHistoryPhone({ modelId: v.modelId, modelName: v.modelName, brandName: v.brandName })} className="phone-history-link" aria-label={`View all-time price history for ${v.modelName}`}><span>{v.modelName}</span><History className="h-3 w-3 shrink-0" /></button></td>
                            <td className="px-4 py-2.5 text-slate-600">{v.brandName}</td>
                            <td className="px-4 py-2.5 font-mono text-slate-700">{v.variant}</td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">{inr(v.price)}</td>
                            <td className="px-4 py-2.5">
                              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                {v.source || 'HIGHEST'}
                              </span>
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
            <>
          {editable && sync.changes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
              <span className="font-bold text-slate-600 mr-1">Quick select to apply:</span>
              <button
                type="button"
                onClick={selectOnlyLower}
                className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 font-bold text-rose-700 hover:bg-rose-100"
              >
                Only Lower Prices ({sync.summary.turncashLower})
              </button>
              <button
                type="button"
                onClick={selectOnlyHigher}
                className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 font-bold text-blue-700 hover:bg-blue-100"
              >
                Only Higher Prices ({sync.summary.turncashHigher})
              </button>
              <button
                type="button"
                onClick={selectAllChanges}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-700 hover:bg-slate-100"
              >
                Select All ({sync.changes.length})
              </button>
              <button
                type="button"
                onClick={clearPicked}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-500 hover:bg-slate-50"
              >
                Clear
              </button>
              <div className="sm:ml-auto flex items-center gap-2 pt-1 sm:pt-0">
                <label htmlFor="extra-amount-input" className="font-bold text-slate-700 whitespace-nowrap">
                  Extra on all (+₹):
                </label>
                <input
                  id="extra-amount-input"
                  type="number"
                  step={50}
                  value={extraAmountInput}
                  onChange={(e) => setExtraAmountInput(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50/50 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  placeholder="0"
                />
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  ['all', `All differences (${sync.summary.different})`],
                  ['higher', `${sourceMeta.label} pays more (${sync.summary.turncashHigher})`],
                  ['lower', `${sourceMeta.label} pays less (${sync.summary.turncashLower})`],
                ] as Array<[Tab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-pressed={tab === id}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    tab === id ? 'bg-[#0f172a] text-white dark:bg-amber-400 dark:text-black' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-1 flex-col sm:flex-row gap-2 lg:justify-end">
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                aria-label="Brand"
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                <option value="">All brands</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <div className="relative sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search brand, phone or variant"
                  aria-label="Search phone or variant"
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>
          </div>

          {/* Differences */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    {editable && (
                      <th className="px-4 py-3 w-10">
                        <input type="checkbox" checked={allShownPicked} onChange={toggleShown} aria-label="Choose all shown" className="h-4 w-4 accent-emerald-600" />
                      </th>
                    )}
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Variant</th>
                    <th className="px-4 py-3 text-right">Our price</th>
                    {source === 'HIGHEST_ALL' ? (
                      <>
                        <th className="px-4 py-3 text-right">Turncash</th>
                        <th className="px-4 py-3 text-right">Dofy</th>
                        <th className="px-4 py-3 text-right">Cashify</th>
                        <th className="px-4 py-3 text-right">Highest Price</th>
                      </>
                    ) : (
                      <th className="px-4 py-3 text-right">{sourceMeta.label} price</th>
                    )}
                    <th className="px-4 py-3 text-right">Difference</th>
                    <th className="px-4 py-3">{editable ? sourceMeta.label : 'Result'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.length === 0 ? (
                    <tr>
                      <td colSpan={source === 'HIGHEST_ALL' ? 10 : 7} className="px-6 py-12 text-center text-slate-400">
                        {sync.changes.length === 0 ? `Every price matches ${sourceMeta.label}.` : 'No differences match your filters.'}
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((c) => {
                      const effectiveTarget = editable ? Math.max(0, c.turncashPrice + extraAmount) : c.turncashPrice;
                      const diff = effectiveTarget - c.ourPrice;
                      const isPicked = picked.has(c.variantId);
                      return (
                        <tr
                          key={c.variantId}
                          onClick={editable ? () => toggle(c.variantId) : undefined}
                          className={`${editable ? 'cursor-pointer' : ''} ${isPicked ? 'bg-emerald-50/40 dark:bg-emerald-950/40' : ''} hover:bg-slate-50`}
                        >
                          {editable && (
                            <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isPicked}
                                onChange={() => toggle(c.variantId)}
                                aria-label={`Update ${c.modelName} ${c.variant}`}
                                className="h-4 w-4 accent-emerald-600"
                              />
                            </td>
                          )}
                          <td className="px-4 py-2.5">
                            <button type="button" onClick={(event) => { event.stopPropagation(); setHistoryPhone({ modelId: c.modelId, modelName: c.modelName, brandName: c.brandName }); }} className="phone-history-link" aria-label={`View all-time price history for ${c.modelName}`}><span>{c.modelName}</span><History className="h-3 w-3 shrink-0" /></button>
                            <div className="text-[11px] text-slate-500">
                              {c.brandName}
                              {spelledDifferently(c.modelName, c.turncashModel, c.brandName) ? ` · Turncash calls it ${c.turncashModel}` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">{c.variant}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-700">{inr(c.ourPrice)}</td>
                          {source === 'HIGHEST_ALL' ? (
                            <>
                              <td className="px-4 py-2.5 text-right font-mono text-slate-600">{c.turncashSitePrice ? inr(c.turncashSitePrice) : '—'}</td>
                              <td className="px-4 py-2.5 text-right font-mono text-slate-600">{c.dofyPrice ? inr(c.dofyPrice) : '—'}</td>
                              <td className="px-4 py-2.5 text-right font-mono text-slate-600">{c.cashifyPrice ? inr(c.cashifyPrice) : '—'}</td>
                              <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                {inr(effectiveTarget)}
                                {editable && extraAmount !== 0 && (
                                  <span className="ml-1 text-[10px] font-bold text-emerald-700">
                                    ({extraAmount > 0 ? `+₹${extraAmount}` : `-₹${Math.abs(extraAmount)}`})
                                  </span>
                                )}
                                {(c.highestSource || c.lowestSource) && (
                                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                    {c.highestSource || c.lowestSource}
                                  </span>
                                )}
                              </td>
                            </>
                          ) : (
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">{inr(effectiveTarget)}</td>
                          )}
                          <td className={`px-4 py-2.5 text-right font-mono font-bold whitespace-nowrap ${diff > 0 ? 'text-sky-700' : 'text-rose-700'}`}>
                            {diff > 0 ? '+' : '−'}
                            {inr(Math.abs(diff))}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            {editable ? (
                              c.url ? (
                                <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900">
                                  <ExternalLink className="w-3.5 h-3.5" /> Open
                                </a>
                              ) : null
                            ) : appliedIds.has(c.variantId) ? (
                              <span className={`font-semibold ${sync.status === 'UNDONE' ? 'text-slate-500' : 'text-emerald-700'}`}>
                                {sync.status === 'UNDONE' ? 'Updated, then undone' : 'Updated'}
                              </span>
                            ) : skippedById.has(c.variantId) ? (
                              <span className="font-semibold text-amber-700">Left: {skippedById.get(c.variantId)!.toLowerCase()}</span>
                            ) : (
                              <span className="text-slate-400">Not chosen</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {pageCount > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs">
                <span className="text-slate-500">
                  {(Math.min(page, pageCount) - 1) * PAGE_SIZE + 1}–{Math.min(Math.min(page, pageCount) * PAGE_SIZE, rows.length)} of {rows.length}
                </span>
                <div className="flex gap-2">
                  <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold disabled:opacity-40">
                    Previous
                  </button>
                  <button type="button" disabled={page >= pageCount} onClick={() => setPage(page + 1)} className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold disabled:opacity-40">
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
            </>
          )}

          {/* What wasn't compared */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs">
            <button type="button" onClick={() => setShowMore(!showMore)} className="w-full flex items-center gap-2 px-4 py-3 text-left text-xs font-bold text-slate-800">
              {showMore ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              Not compared: {plural(sync.summary.turncashOnlyModels, 'Turncash phone', 'Turncash phones')} we don’t list,{' '}
              {plural(sync.summary.turncashOnlyVariants, 'variant', 'variants')} we don’t list, {plural(sync.summary.ourModelsNotOnTurncash, 'of our phones', 'of our phones')} and{' '}
              {plural(sync.summary.ourVariantsNotOnTurncash, 'of our variants', 'of our variants')} Turncash doesn’t price
            </button>
            {showMore && (
              <div className="border-t border-slate-100 p-4 grid gap-4 md:grid-cols-2 text-xs text-slate-700">
                <InfoList
                  title="On Turncash, not in our catalogue"
                  items={sync.turncashOnlyModels.map((m) => `${m.model}: ${m.variants.map((v) => `${v.variant} ${inr(v.price)}`).join(', ')}`)}
                />
                <InfoList title="Variants Turncash has, we don’t" items={sync.turncashOnlyVariants.map((v) => `${v.modelName} ${v.variant}: ${inr(v.price)}`)} />
                <InfoList title="Our phones Turncash doesn’t price" items={sync.ourModelsNotOnTurncash.map((m) => `${m.brandName}: ${m.modelName}`)} />
                <InfoList title="Our variants Turncash doesn’t price" items={sync.ourVariantsNotOnTurncash.map((v) => `${v.modelName} ${v.variant}`)} />
                <InfoList title="Hidden on Turncash (not for sale there)" items={sync.turncash.hidden} />
                <InfoList title="Same phone, spelled differently (paired)" items={sync.nameDifferences.map((d) => `${d.ours} = ${d.turncash}`)} />
              </div>
            )}
          </div>
        </>
      )}

      {/* Earlier scans */}
      {(history.data?.data.length ?? 0) > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold text-slate-800 flex items-center gap-2">
            <History className="w-4 h-4 text-slate-400" /> Scans and updates
          </div>
          <ul className="divide-y divide-slate-100 text-xs">
            {history.data!.data.map((s) => (
              <li key={s._id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(s._id)}
                  className={`w-full flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-left hover:bg-slate-50 ${s._id === currentId ? 'bg-slate-50' : ''}`}
                >
                  <span className="font-semibold text-slate-900 w-36">{when(s.scannedAt)}</span>
                  <span className="text-slate-500 flex-1 min-w-[10rem]">
                    {s.summary.different.toLocaleString('en-IN')} different of {s.summary.compared.toLocaleString('en-IN')}
                    {s.scannedBy?.name ? ` · ${s.scannedBy.name}` : ''}
                  </span>
                  <StatusPill sync={s} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Update bar */}
      {sync && editable && (
        <div className="sticky bottom-4 z-20 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
            <p className="text-xs text-slate-600">
              <b className="text-slate-900">{picked.size}</b> of {sync.changes.length} chosen
              {picked.size > 0 ? ` · ${goingUp} go up, ${picked.size - goingUp} go down` : ''}
              {extraAmount !== 0 ? ` · ${extraAmount > 0 ? `+₹${extraAmount}` : `-₹${Math.abs(extraAmount)}`} extra on each` : ''}
            </p>
            <button
              type="button"
              onClick={() => setConfirm('apply')}
              disabled={picked.size === 0 || stale}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" /> Update {picked.size} price{picked.size === 1 ? '' : 's'} to {sourceMeta.label}’s{extraAmount !== 0 ? ` (${extraAmount > 0 ? `+₹${extraAmount}` : `-₹${Math.abs(extraAmount)}`})` : ''}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirm === 'apply'}
        title={`Update ${picked.size} price${picked.size === 1 ? '' : 's'} to ${sourceMeta.label}’s${extraAmount !== 0 ? ` (${extraAmount > 0 ? `+₹${extraAmount}` : `-₹${Math.abs(extraAmount)}`})` : ''}?`}
        message={
          <>
            {goingUp} will go up and {picked.size - goingUp} will go down.
            {extraAmount !== 0 ? ` Every updated phone will also include ${extraAmount > 0 ? `+₹${extraAmount}` : `-₹${Math.abs(extraAmount)}`} extra.` : ''}{' '}
            The website and app use the new prices straight away; quotes customers already
            booked keep their price. A price edited since this scan is left as it is. You can undo this update.
          </>
        }
        confirmLabel="Update prices"
        busy={apply.isPending}
        error={apply.isError ? errorText(apply.error, 'Couldn’t update the prices. Nothing was changed.') : null}
        onConfirm={() => apply.mutate()}
        onCancel={() => {
          setConfirm(null);
          apply.reset();
        }}
      />
      <ConfirmDialog
        open={confirm === 'undo'}
        title="Undo this update?"
        message="Puts back the prices this update changed. A phone re-priced after the update is left as it is."
        confirmLabel="Undo update"
        danger
        busy={undo.isPending}
        error={undo.isError ? errorText(undo.error, 'Couldn’t undo the update. Please try again.') : null}
        onConfirm={() => undo.mutate()}
        onCancel={() => {
          setConfirm(null);
          undo.reset();
        }}
      />
        </>
      )}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: number; tone?: 'emerald' | 'sky' | 'rose'; icon?: React.ReactNode }> = ({ label, value, tone, icon }) => {
  const color = tone === 'emerald' ? 'text-emerald-700' : tone === 'sky' ? 'text-sky-700' : tone === 'rose' ? 'text-rose-700' : 'text-slate-900';
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <p className={`text-xs flex items-center gap-1 ${tone ? color : 'text-slate-500'}`}>
        {icon} {label}
      </p>
      <p className={`text-2xl font-extrabold mt-1 ${color}`}>{(value ?? 0).toLocaleString('en-IN')}</p>
    </div>
  );
};

const StatusPill: React.FC<{ sync: SyncListItem }> = ({ sync }) => {
  const map: Record<Status, [string, string]> = {
    SCANNED: ['Scanned · not applied', 'bg-slate-100 text-slate-700'],
    APPLYING: ['Updating…', 'bg-amber-100 text-amber-800'],
    APPLIED: [`${sync.applied?.count ?? 0} prices updated`, 'bg-emerald-100 text-emerald-800'],
    UNDOING: ['Undoing…', 'bg-amber-100 text-amber-800'],
    UNDONE: ['Update undone', 'bg-slate-200 text-slate-700'],
  };
  const [label, cls] = map[sync.status] || map.SCANNED;
  return <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${cls}`}>{label}</span>;
};

const InfoList: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div>
    <p className="font-bold text-slate-900 mb-1">
      {title} ({items.length})
    </p>
    {items.length === 0 ? (
      <p className="text-slate-400">None</p>
    ) : (
      <ul className="max-h-48 overflow-y-auto space-y-0.5 text-slate-600 pr-2">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    )}
  </div>
);
