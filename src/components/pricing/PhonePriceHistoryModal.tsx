import React, { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, History, Loader2, X, ArrowRight } from 'lucide-react';
import { apiClient } from '../../api/client';

export interface HistoryPhone { modelId: string; modelName: string; brandName?: string }
interface PhonePriceEvent {
  date: string;
  syncId: string;
  action: 'APPLIED' | 'UNDONE' | 'AUTO_ADDED_MODEL' | 'AUTO_ADDED_VARIANT';
  variant: string;
  priceBefore: number | null;
  priceAfter: number;
  source: string;
  winningSource?: string;
  updatedBy: string;
  scannedAt: string;
  turncashSitePrice?: number | null;
  dofyPrice?: number | null;
  cashifyPrice?: number | null;
}
const amounts = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const dateTime = (date: string) => new Date(date).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata' });
const ACTIONS = { APPLIED: 'Price updated', UNDONE: 'Update reversed', AUTO_ADDED_MODEL: 'Phone added', AUTO_ADDED_VARIANT: 'Variant added' };
const sourceLabel = (source: string) => ({ HIGHEST_ALL: 'Highest of all 3', LOWEST_ALL: 'Lowest of all 3', EXTRA_ALL: 'Flat price adjustment' }[source] || source);

export const PhonePriceHistoryModal: React.FC<{ phone: HistoryPhone; onClose: () => void }> = ({ phone, onClose }) => {
  const [page, setPage] = useState(1);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const query = useQuery<{ data: PhonePriceEvent[]; meta: { total: number; page: number; totalPages: number; limit: number } }>({
    queryKey: ['phone-price-timeline', phone.modelId, page],
    queryFn: async () => (await apiClient.get(`/pricing/turncash/phones/${encodeURIComponent(phone.modelId)}/history`, { params: { page, limit: 25 } })).data,
    staleTime: 30_000,
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => { dialog?.close(); previousFocus?.focus(); };
  }, []);

  return <dialog ref={dialogRef} aria-labelledby={titleId} className="phone-history-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target !== event.currentTarget) return; const box = event.currentTarget.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose(); }}>
    <div className="phone-history-header"><div className="min-w-0"><p className="eyebrow mb-2 flex items-center gap-2"><History className="h-3.5 w-3.5" />All-time price history</p><h2 id={titleId}>{phone.modelName}</h2><p>{phone.brandName ? `${phone.brandName} · ` : ''}All variants · newest changes first · times in IST</p></div><button type="button" onClick={onClose} className="toolbar-icon shrink-0" aria-label="Close phone price history"><X className="h-5 w-5" /></button></div>
    <div className="phone-history-body" aria-busy={query.isFetching}>
      <div className="phone-history-note">Every retained competitor update, flat price adjustment, addition, and reversal for this phone. Older records are available using the page controls.</div>
      {query.isPending ? <div role="status" className="phone-history-empty"><Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin" />Loading this phone's price history...</div> : query.isError ? <div role="alert" className="phone-history-empty">Unable to load this phone's history. <button type="button" className="ml-2 font-semibold underline" onClick={() => query.refetch()}>Try again</button></div> : !query.data.data.length ? <div className="phone-history-empty">No recorded price changes for this phone yet.</div> : <div className="overflow-x-auto"><table className="phone-history-table"><thead><tr><th>Date & time · IST</th><th>Variant / action</th><th>Previous price</th><th>New price</th><th>Changed by / source</th></tr></thead><tbody>{query.data.data.map((row, index) => {
        const difference = row.priceBefore == null ? null : row.priceAfter - row.priceBefore;
        const hasSnapshot = [row.turncashSitePrice, row.dofyPrice, row.cashifyPrice].some((value) => value != null);
        return <tr key={`${row.syncId}-${row.action}-${row.variant}-${index}`}>
          <td><time dateTime={row.date}>{dateTime(row.date)}</time></td>
          <td><strong>{row.variant || 'Base'}</strong><span className={`phone-history-action ${row.action === 'UNDONE' ? 'is-reversal' : ''}`}>{ACTIONS[row.action]}</span></td>
          <td className="font-mono">{row.priceBefore == null ? <span className="text-slate-400">New listing</span> : amounts(row.priceBefore)}</td>
          <td><strong className="font-mono">{amounts(row.priceAfter)}</strong>{difference != null && <span className={`phone-history-difference ${difference < 0 ? 'is-lower' : 'is-higher'}`}>{difference > 0 ? '+' : difference < 0 ? '−' : ''}{amounts(Math.abs(difference))}</span>}</td>
          <td><strong>{row.updatedBy || 'Admin'}</strong><span className="phone-history-source">{sourceLabel(row.source)}{row.winningSource && row.winningSource !== row.source ? ` · ${sourceLabel(row.winningSource)}` : ''}</span>{hasSnapshot && <details className="phone-history-snapshot"><summary>Competitor snapshot <ArrowRight className="inline h-3 w-3" /></summary><p>Scanned {dateTime(row.scannedAt)}</p>{[['Turncash', row.turncashSitePrice], ['Dofy', row.dofyPrice], ['Cashify', row.cashifyPrice]].map(([name, amount]) => <p key={name as string}>{name}: {typeof amount === 'number' ? amounts(amount) : 'Not recorded'}</p>)}</details>}</td>
        </tr>;
      })}</tbody></table></div>}
    </div>
    <footer className="phone-history-footer"><span>{query.data ? `${query.data.meta.total.toLocaleString('en-IN')} recorded ${query.data.meta.total === 1 ? 'event' : 'events'} · Page ${page} of ${Math.max(1, query.data.meta.totalPages)}` : 'All recorded history'}</span><div className="flex items-center gap-2"><button type="button" disabled={page <= 1 || query.isFetching} onClick={() => setPage((current) => current - 1)}><ChevronLeft className="h-3.5 w-3.5" />Previous</button><button type="button" disabled={!query.data || page >= query.data.meta.totalPages || query.isFetching} onClick={() => setPage((current) => current + 1)}>Next<ChevronRight className="h-3.5 w-3.5" /></button></div></footer>
  </dialog>;
};
