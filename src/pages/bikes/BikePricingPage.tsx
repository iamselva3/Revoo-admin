import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bike, Check, History, Loader2, RefreshCw, Save, Search, Sliders, X } from 'lucide-react';
import { apiClient } from '../../api/client';

interface BikeModelRow {
  _id: string;
  name: string;
  slug: string;
  brandId?: { _id: string; name: string; slug: string } | string;
  basePrice?: number;
  drivexPrice?: number;
  drivexModelName?: string;
  lastDrivexSyncAt?: string;
  customPricingRules?: Partial<BikePricingConfig>;
  priceHistory?: Array<{
    date: string;
    source: string;
    previousPrice: number;
    newPrice: number;
    note?: string;
  }>;
}

interface BikePricingConfig {
  ageDepreciation: {
    under1YearPct: number;
    years1To2Pct: number;
    years2To3Pct: number;
    years3To5Pct: number;
    years5To7Pct: number;
    years7To10Pct: number;
    above10YearsPct: number;
  };
  kmDepreciation: {
    under5kPct: number;
    km5kTo15kPct: number;
    km15kTo30kPct: number;
    km30kTo50kPct: number;
    above50kPct: number;
  };
  ownerDepreciation: {
    owner1Pct: number;
    owner2Pct: number;
    owner3Pct: number;
    owner4PlusPct: number;
  };
  conditionDeductions: {
    notRunningPct: number;
    engineOpenedPct: number;
    noWarrantyPct: number;
    tyresAveragePct: number;
    tyresWornPct: number;
    bodyMinorScratchesPct: number;
    bodyDentsMajorPct: number;
    bodyAccidentPct: number;
    lightsPartialPct: number;
    lightsDamagedPct: number;
    faults: Record<string, number>;
  };
  minFloorPct: number;
  drivexAutoSyncEnabled: boolean;
  drivexPriceMultiplierPct: number;
  lastDrivexScanAt?: string;
  lastDrivexScanSummary?: {
    matchedModels: number;
    updatedModels: number;
    newModelsFound: number;
    scannedInventoryCount: number;
  };
}

const FAULT_LABELS: Record<string, string> = {
  engineProblem: 'Engine problem (smoke/knocking/oil leak)',
  batterySelfStart: 'Battery weak / Self-start issue',
  brakesWorn: 'Brakes / Disc pad worn',
  chainSprocket: 'Chain & sprocket worn',
  suspensionLeak: 'Front fork / Suspension oil leak',
  clutchGearbox: 'Clutch slip / Hard gear shifting',
  speedometerIssue: 'Speedometer / Digital cluster issue',
  hornSwitches: 'Horn / Handlebar switches issue',
  spareKeyMissing: 'Spare key missing',
};

const formatINR = (n?: number) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;

export const BikePricingPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'sync' | 'rules'>('sync');
  const [search, setSearch] = useState('');
  const [importNew, setImportNew] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingPrice, setEditingPrice] = useState('');
  const [historyModel, setHistoryModel] = useState<BikeModelRow | null>(null);
  const [rulesModel, setRulesModel] = useState<BikeModelRow | null>(null);
  const [modelRulesDraft, setModelRulesDraft] = useState<BikePricingConfig | null>(null);
  const [bulkMode, setBulkMode] = useState<'fixed' | 'percent'>('fixed');
  const [bulkValue, setBulkValue] = useState('');
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [draftConfig, setDraftConfig] = useState<BikePricingConfig | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const modelsQuery = useQuery<{ data: { brands: any[]; models: BikeModelRow[] } }>({
    queryKey: ['admin-bike-models'],
    queryFn: async () => (await apiClient.get('/bikes/admin/models')).data,
  });

  const configQuery = useQuery<{ data: BikePricingConfig }>({
    queryKey: ['admin-bike-pricing-config'],
    queryFn: async () => (await apiClient.get('/bikes/admin/pricing-config')).data,
  });

  useEffect(() => {
    if (configQuery.data?.data) {
      setDraftConfig(JSON.parse(JSON.stringify(configQuery.data.data)));
    }
  }, [configQuery.data]);

  const scanMutation = useMutation({
    mutationFn: async (apply: boolean) =>
      (await apiClient.post('/bikes/admin/drivex-scan', { apply, importNew })).data,
    onSuccess: (res) => {
      setScanResult(res.data);
      qc.invalidateQueries({ queryKey: ['admin-bike-models'] });
      qc.invalidateQueries({ queryKey: ['admin-bike-pricing-config'] });
    },
  });

  const updateModelPrice = useMutation({
    mutationFn: async ({ id, basePrice }: { id: string; basePrice: number }) =>
      (await apiClient.patch(`/bikes/admin/models/${id}/price`, { basePrice })).data,
    onSuccess: () => {
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ['admin-bike-models'] });
    },
  });

  const saveConfigMutation = useMutation({
    mutationFn: async (payload: BikePricingConfig) =>
      (await apiClient.put('/bikes/admin/pricing-config', payload)).data,
    onSuccess: () => {
      setSavedBanner('Bike depreciation & DriveX settings saved.');
      setTimeout(() => setSavedBanner(null), 3000);
      qc.invalidateQueries({ queryKey: ['admin-bike-pricing-config'] });
    },
  });

  const bulkAdjustMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/bikes/admin/bulk-adjust-price', { mode: bulkMode, value: Number(bulkValue) })).data,
    onSuccess: (res) => {
      setBulkValue('');
      setSavedBanner(`Bulk adjusted ${res?.data?.updated ?? 0} bike models.`);
      setTimeout(() => setSavedBanner(null), 3000);
      qc.invalidateQueries({ queryKey: ['admin-bike-models'] });
    },
  });

  const saveModelRulesMutation = useMutation({
    mutationFn: async ({ id, customPricingRules }: { id: string; customPricingRules: any }) =>
      (await apiClient.put(`/bikes/admin/models/${id}/pricing-rules`, { customPricingRules })).data,
    onSuccess: () => {
      setRulesModel(null);
      setSavedBanner('Model-specific validation rules updated.');
      setTimeout(() => setSavedBanner(null), 3000);
      qc.invalidateQueries({ queryKey: ['admin-bike-models'] });
    },
  });

  const models = modelsQuery.data?.data?.models || [];
  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? models.filter((m) => {
          const bName = typeof m.brandId === 'object' ? m.brandId?.name || '' : '';
          return `${bName} ${m.name}`.toLowerCase().includes(q);
        })
      : models;
  }, [models, search]);

  const renderPctInput = (label: string, val: number, onChange: (n: number) => void) => (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
      <span className="font-semibold text-slate-700">{label}</span>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={0}
          max={95}
          value={val}
          onChange={(e) => onChange(Math.max(0, Math.min(95, Number(e.target.value) || 0)))}
          className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono font-bold text-slate-900"
        />
        <span className="font-bold text-slate-500">%</span>
      </div>
    </label>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Bike className="h-6 w-6 text-amber-500" /> Bike Pricing & DriveX Sync
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Sync market bike prices from DriveX and configure motorcycle-specific age, KM, owner &amp; fault depreciation rules.
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('sync')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'sync' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" /> DriveX Sync &amp; Prices
          </button>
          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'rules' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" /> Depreciation Rules
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
          {savedBanner}
        </div>
      )}

      {tab === 'sync' && (
        <div className="space-y-5">
          {/* DriveX Control Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">DriveX Live Market Scanner (drivex.in)</h2>
                <p className="text-xs text-slate-500">
                  Last scan:{' '}
                  {draftConfig?.lastDrivexScanAt
                    ? new Date(draftConfig.lastDrivexScanAt).toLocaleString()
                    : 'Not scanned yet'}
                  {draftConfig?.lastDrivexScanSummary
                    ? ` · ${draftConfig.lastDrivexScanSummary.scannedInventoryCount} bikes scanned · ${draftConfig.lastDrivexScanSummary.matchedModels} matched`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={importNew}
                    onChange={(e) => setImportNew(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Auto-add new DriveX models
                </label>

                <button
                  type="button"
                  disabled={scanMutation.isPending}
                  onClick={() => scanMutation.mutate(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Preview Scan
                </button>

                <button
                  type="button"
                  disabled={scanMutation.isPending}
                  onClick={() => scanMutation.mutate(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {scanMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  Sync &amp; Apply DriveX Prices
                </button>
              </div>
            </div>

            {scanResult && (
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-5">
                <div>
                  <span className="text-slate-500">Inventory Scanned</span>
                  <p className="text-base font-extrabold text-slate-900">{scanResult.scannedInventoryCount}</p>
                </div>
                <div>
                  <span className="text-slate-500">Matched Models</span>
                  <p className="text-base font-extrabold text-slate-900">{scanResult.matchedModels}</p>
                </div>
                <div>
                  <span className="text-slate-500">Updated Prices</span>
                  <p className="text-base font-extrabold text-emerald-700">{scanResult.updatedModels}</p>
                </div>
                <div>
                  <span className="text-slate-500">New Models Found</span>
                  <p className="text-base font-extrabold text-amber-700">{scanResult.newModelsFound}</p>
                </div>
                <div>
                  <span className="text-slate-500">Imported</span>
                  <p className="text-base font-extrabold text-indigo-700">{scanResult.importedModels}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bulk Adjust All Models */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
            <div>
              <p className="font-extrabold text-slate-900">Bulk Adjust All Bike Model Prices</p>
              <p className="text-slate-500">Add or subtract a fixed ₹ amount or % across all priced bike models in one click.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkMode}
                onChange={(e) => setBulkMode(e.target.value as 'fixed' | 'percent')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold text-slate-800"
              >
                <option value="fixed">₹ Fixed (+/-)</option>
                <option value="percent">% Percent (+/-)</option>
              </select>
              <input
                type="number"
                value={bulkValue}
                onChange={(e) => setBulkValue(e.target.value)}
                placeholder={bulkMode === 'fixed' ? 'e.g. 2000 or -1500' : 'e.g. 5 or -5'}
                className="w-40 rounded-xl border border-slate-200 px-3 py-2 font-mono font-bold"
              />
              <button
                type="button"
                disabled={!bulkValue || Number(bulkValue) === 0 || bulkAdjustMutation.isPending}
                onClick={() => bulkAdjustMutation.mutate()}
                className="rounded-xl bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {bulkAdjustMutation.isPending ? 'Applying…' : 'Apply to All Models'}
              </button>
            </div>
          </div>

          {/* Search & Models Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 p-4">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search bike brand or model…"
                  className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <span className="text-xs font-semibold text-slate-500">{filteredModels.length} models</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Brand</th>
                    <th className="px-4 py-3">Model</th>
                    <th className="px-4 py-3">DriveX Ref Price</th>
                    <th className="px-4 py-3">Our Base Price</th>
                    <th className="px-4 py-3">Last Synced</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredModels.map((m) => {
                    const bName = typeof m.brandId === 'object' ? m.brandId?.name || '-' : '-';
                    const isEditing = editingId === m._id;
                    return (
                      <tr key={m._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-700">{bName}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {m.name}
                          {m.drivexModelName && (
                            <span className="block text-[10px] font-normal text-slate-400">DriveX: {m.drivexModelName}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-600">
                          {m.drivexPrice ? formatINR(m.drivexPrice) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                value={editingPrice}
                                onChange={(e) => setEditingPrice(e.target.value)}
                                className="w-24 rounded-lg border border-amber-400 px-2 py-1 font-mono text-xs font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => updateModelPrice.mutate({ id: m._id, basePrice: Number(editingPrice) || 0 })}
                                className="rounded-lg bg-emerald-600 p-1 text-white"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg bg-slate-200 p-1 text-slate-700"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(m._id);
                                setEditingPrice(String(m.basePrice || 0));
                              }}
                              className="font-mono font-extrabold text-slate-900 hover:text-amber-600"
                            >
                              {m.basePrice ? formatINR(m.basePrice) : 'Set price'}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {m.lastDrivexSyncAt ? new Date(m.lastDrivexSyncAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (!draftConfig) return;
                                setRulesModel(m);
                                const merged = JSON.parse(JSON.stringify(draftConfig));
                                if (m.customPricingRules) {
                                  if (m.customPricingRules.ageDepreciation) Object.assign(merged.ageDepreciation, m.customPricingRules.ageDepreciation);
                                  if (m.customPricingRules.kmDepreciation) Object.assign(merged.kmDepreciation, m.customPricingRules.kmDepreciation);
                                  if (m.customPricingRules.ownerDepreciation) Object.assign(merged.ownerDepreciation, m.customPricingRules.ownerDepreciation);
                                  if (m.customPricingRules.conditionDeductions) {
                                    Object.assign(merged.conditionDeductions, m.customPricingRules.conditionDeductions);
                                  }
                                }
                                setModelRulesDraft(merged);
                              }}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                                m.customPricingRules
                                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <Sliders className="h-3 w-3" /> {m.customPricingRules ? 'Custom Rules' : 'Rules'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryModel(m)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              <History className="h-3 w-3" /> History ({m.priceHistory?.length || 0})
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'rules' && draftConfig && (
        <div className="space-y-5">
          {/* DriveX Multiplier & Auto Sync */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-slate-900">DriveX Reference &amp; Floor Settings</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {renderPctInput('DriveX Price Multiplier', draftConfig.drivexPriceMultiplierPct, (n) =>
                setDraftConfig({ ...draftConfig, drivexPriceMultiplierPct: n })
              )}
              {renderPctInput('Minimum Quote Floor', draftConfig.minFloorPct, (n) =>
                setDraftConfig({ ...draftConfig, minFloorPct: n })
              )}
              <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700">
                <span>Auto-sync DriveX prices</span>
                <input
                  type="checkbox"
                  checked={draftConfig.drivexAutoSyncEnabled}
                  onChange={(e) => setDraftConfig({ ...draftConfig, drivexAutoSyncEnabled: e.target.checked })}
                />
              </label>
            </div>
          </div>

          {/* Age Depreciation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">1. Age / Manufacturing Year Depreciation (%)</h2>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {renderPctInput('0 – 1 Year', draftConfig.ageDepreciation.under1YearPct, (n) =>
                setDraftConfig({ ...draftConfig, ageDepreciation: { ...draftConfig.ageDepreciation, under1YearPct: n } })
              )}
              {renderPctInput('1 – 2 Years', draftConfig.ageDepreciation.years1To2Pct, (n) =>
                setDraftConfig({ ...draftConfig, ageDepreciation: { ...draftConfig.ageDepreciation, years1To2Pct: n } })
              )}
              {renderPctInput('2 – 3 Years', draftConfig.ageDepreciation.years2To3Pct, (n) =>
                setDraftConfig({ ...draftConfig, ageDepreciation: { ...draftConfig.ageDepreciation, years2To3Pct: n } })
              )}
              {renderPctInput('3 – 5 Years', draftConfig.ageDepreciation.years3To5Pct, (n) =>
                setDraftConfig({ ...draftConfig, ageDepreciation: { ...draftConfig.ageDepreciation, years3To5Pct: n } })
              )}
              {renderPctInput('5 – 7 Years', draftConfig.ageDepreciation.years5To7Pct, (n) =>
                setDraftConfig({ ...draftConfig, ageDepreciation: { ...draftConfig.ageDepreciation, years5To7Pct: n } })
              )}
              {renderPctInput('7 – 10 Years', draftConfig.ageDepreciation.years7To10Pct, (n) =>
                setDraftConfig({ ...draftConfig, ageDepreciation: { ...draftConfig.ageDepreciation, years7To10Pct: n } })
              )}
              {renderPctInput('10+ Years', draftConfig.ageDepreciation.above10YearsPct, (n) =>
                setDraftConfig({ ...draftConfig, ageDepreciation: { ...draftConfig.ageDepreciation, above10YearsPct: n } })
              )}
            </div>
          </div>

          {/* KM / Usage Depreciation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">2. Odometer / KM Usage Depreciation (%)</h2>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {renderPctInput('< 5,000 km', draftConfig.kmDepreciation.under5kPct, (n) =>
                setDraftConfig({ ...draftConfig, kmDepreciation: { ...draftConfig.kmDepreciation, under5kPct: n } })
              )}
              {renderPctInput('5k – 15k km', draftConfig.kmDepreciation.km5kTo15kPct, (n) =>
                setDraftConfig({ ...draftConfig, kmDepreciation: { ...draftConfig.kmDepreciation, km5kTo15kPct: n } })
              )}
              {renderPctInput('15k – 30k km', draftConfig.kmDepreciation.km15kTo30kPct, (n) =>
                setDraftConfig({ ...draftConfig, kmDepreciation: { ...draftConfig.kmDepreciation, km15kTo30kPct: n } })
              )}
              {renderPctInput('30k – 50k km', draftConfig.kmDepreciation.km30kTo50kPct, (n) =>
                setDraftConfig({ ...draftConfig, kmDepreciation: { ...draftConfig.kmDepreciation, km30kTo50kPct: n } })
              )}
              {renderPctInput('50,000+ km', draftConfig.kmDepreciation.above50kPct, (n) =>
                setDraftConfig({ ...draftConfig, kmDepreciation: { ...draftConfig.kmDepreciation, above50kPct: n } })
              )}
            </div>
          </div>

          {/* Ownership Depreciation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">3. Ownership Count Depreciation (%)</h2>
            <div className="grid gap-2.5 sm:grid-cols-4">
              {renderPctInput('1st Owner', draftConfig.ownerDepreciation.owner1Pct, (n) =>
                setDraftConfig({ ...draftConfig, ownerDepreciation: { ...draftConfig.ownerDepreciation, owner1Pct: n } })
              )}
              {renderPctInput('2nd Owner', draftConfig.ownerDepreciation.owner2Pct, (n) =>
                setDraftConfig({ ...draftConfig, ownerDepreciation: { ...draftConfig.ownerDepreciation, owner2Pct: n } })
              )}
              {renderPctInput('3rd Owner', draftConfig.ownerDepreciation.owner3Pct, (n) =>
                setDraftConfig({ ...draftConfig, ownerDepreciation: { ...draftConfig.ownerDepreciation, owner3Pct: n } })
              )}
              {renderPctInput('4+ Owners', draftConfig.ownerDepreciation.owner4PlusPct, (n) =>
                setDraftConfig({ ...draftConfig, ownerDepreciation: { ...draftConfig.ownerDepreciation, owner4PlusPct: n } })
              )}
            </div>
          </div>

          {/* Condition & Mechanical Faults */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-slate-900">4. Condition &amp; Mechanical Fault Deductions (%)</h2>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {renderPctInput('Bike not starting / running issue', draftConfig.conditionDeductions.notRunningPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, notRunningPct: n },
                })
              )}
              {renderPctInput('Engine opened / rebuilt before', draftConfig.conditionDeductions.engineOpenedPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, engineOpenedPct: n },
                })
              )}
              {renderPctInput('No active warranty', draftConfig.conditionDeductions.noWarrantyPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, noWarrantyPct: n },
                })
              )}
              {renderPctInput('Tyres average tread', draftConfig.conditionDeductions.tyresAveragePct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, tyresAveragePct: n },
                })
              )}
              {renderPctInput('Tyres worn out (< 40%)', draftConfig.conditionDeductions.tyresWornPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, tyresWornPct: n },
                })
              )}
              {renderPctInput('Body minor scratches', draftConfig.conditionDeductions.bodyMinorScratchesPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, bodyMinorScratchesPct: n },
                })
              )}
              {renderPctInput('Body dents / major scratches', draftConfig.conditionDeductions.bodyDentsMajorPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, bodyDentsMajorPct: n },
                })
              )}
              {renderPctInput('Broken panels / accident frame', draftConfig.conditionDeductions.bodyAccidentPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, bodyAccidentPct: n },
                })
              )}
              {renderPctInput('Lights partial issue', draftConfig.conditionDeductions.lightsPartialPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, lightsPartialPct: n },
                })
              )}
              {renderPctInput('Headlight / assembly damaged', draftConfig.conditionDeductions.lightsDamagedPct, (n) =>
                setDraftConfig({
                  ...draftConfig,
                  conditionDeductions: { ...draftConfig.conditionDeductions, lightsDamagedPct: n },
                })
              )}
              {Object.entries(FAULT_LABELS).map(([k, label]) =>
                renderPctInput(label, draftConfig.conditionDeductions.faults[k] ?? 0, (n) =>
                  setDraftConfig({
                    ...draftConfig,
                    conditionDeductions: {
                      ...draftConfig.conditionDeductions,
                      faults: { ...draftConfig.conditionDeductions.faults, [k]: n },
                    },
                  })
                )
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={saveConfigMutation.isPending}
                onClick={() => saveConfigMutation.mutate(draftConfig)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saveConfigMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Bike Pricing Rules
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Per-Model Validation Rules Modal */}
      {rulesModel && modelRulesDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">{rulesModel.name} — Custom Validation Rules (%)</h3>
                <p className="text-xs text-slate-500">Overrides global depreciation percentages for this specific bike model.</p>
              </div>
              <button type="button" onClick={() => setRulesModel(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 max-h-[65vh] space-y-4 overflow-y-auto pr-1">
              <div>
                <p className="mb-2 text-xs font-extrabold text-slate-800">Age Depreciation (%)</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {renderPctInput('0 – 1 Year', modelRulesDraft.ageDepreciation.under1YearPct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, ageDepreciation: { ...modelRulesDraft.ageDepreciation, under1YearPct: n } })
                  )}
                  {renderPctInput('1 – 2 Years', modelRulesDraft.ageDepreciation.years1To2Pct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, ageDepreciation: { ...modelRulesDraft.ageDepreciation, years1To2Pct: n } })
                  )}
                  {renderPctInput('2 – 3 Years', modelRulesDraft.ageDepreciation.years2To3Pct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, ageDepreciation: { ...modelRulesDraft.ageDepreciation, years2To3Pct: n } })
                  )}
                  {renderPctInput('3 – 5 Years', modelRulesDraft.ageDepreciation.years3To5Pct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, ageDepreciation: { ...modelRulesDraft.ageDepreciation, years3To5Pct: n } })
                  )}
                  {renderPctInput('5 – 7 Years', modelRulesDraft.ageDepreciation.years5To7Pct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, ageDepreciation: { ...modelRulesDraft.ageDepreciation, years5To7Pct: n } })
                  )}
                  {renderPctInput('7 – 10 Years', modelRulesDraft.ageDepreciation.years7To10Pct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, ageDepreciation: { ...modelRulesDraft.ageDepreciation, years7To10Pct: n } })
                  )}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-extrabold text-slate-800">KM Usage Depreciation (%)</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {renderPctInput('< 5,000 km', modelRulesDraft.kmDepreciation.under5kPct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, kmDepreciation: { ...modelRulesDraft.kmDepreciation, under5kPct: n } })
                  )}
                  {renderPctInput('5k – 15k km', modelRulesDraft.kmDepreciation.km5kTo15kPct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, kmDepreciation: { ...modelRulesDraft.kmDepreciation, km5kTo15kPct: n } })
                  )}
                  {renderPctInput('15k – 30k km', modelRulesDraft.kmDepreciation.km15kTo30kPct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, kmDepreciation: { ...modelRulesDraft.kmDepreciation, km15kTo30kPct: n } })
                  )}
                  {renderPctInput('30k – 50k km', modelRulesDraft.kmDepreciation.km30kTo50kPct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, kmDepreciation: { ...modelRulesDraft.kmDepreciation, km30kTo50kPct: n } })
                  )}
                  {renderPctInput('50,000+ km', modelRulesDraft.kmDepreciation.above50kPct, (n) =>
                    setModelRulesDraft({ ...modelRulesDraft, kmDepreciation: { ...modelRulesDraft.kmDepreciation, above50kPct: n } })
                  )}
                </div>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => saveModelRulesMutation.mutate({ id: rulesModel._id, customPricingRules: null })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Reset to Global Rules
              </button>
              <button
                type="button"
                disabled={saveModelRulesMutation.isPending}
                onClick={() =>
                  saveModelRulesMutation.mutate({
                    id: rulesModel._id,
                    customPricingRules: {
                      ageDepreciation: modelRulesDraft.ageDepreciation,
                      kmDepreciation: modelRulesDraft.kmDepreciation,
                      ownerDepreciation: modelRulesDraft.ownerDepreciation,
                      conditionDeductions: modelRulesDraft.conditionDeductions,
                    },
                  })
                }
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                {saveModelRulesMutation.isPending ? 'Saving…' : 'Save Model Rules'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Price History Modal */}
      {historyModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">{historyModel.name} — Price History</h3>
              <button type="button" onClick={() => setHistoryModel(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto text-xs">
              {(!historyModel.priceHistory || historyModel.priceHistory.length === 0) ? (
                <p className="text-slate-500">No price history recorded yet.</p>
              ) : (
                [...historyModel.priceHistory].reverse().map((h, i) => (
                  <div key={i} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                    <div>
                      <span className="font-bold text-slate-800">{h.source}</span>
                      <span className="ml-2 text-slate-400">{new Date(h.date).toLocaleString()}</span>
                      {h.note && <p className="mt-0.5 text-slate-500">{h.note}</p>}
                    </div>
                    <div className="text-right font-mono">
                      <span className="text-slate-400 line-through">{formatINR(h.previousPrice)}</span>{' '}
                      <span className="font-extrabold text-emerald-700">→ {formatINR(h.newPrice)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
