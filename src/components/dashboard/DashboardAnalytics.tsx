import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, BarChart3, ChevronDown, CircleAlert, Layers3 } from 'lucide-react';
import { AnalyticsBucket, dashboardAnalyticsOptions } from '../../api/dashboard';

const SALES = '#69a799';
const PAYOUTS = '#d1a864';
const REQUESTS = '#879bc7';
const money = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const count = (value: number) => value.toLocaleString('en-IN');
const compact = (value: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
const periodLabel = (bucket: AnalyticsBucket, weekly: boolean) => `${weekly ? 'Week of ' : ''}${bucket.label}${bucket.isCurrent ? ' · so far' : ''}`;

function usePlotWidth() {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(640);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setWidth(Math.max(240, node.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function MoneyChart({ buckets, weekly }: { buckets: AnalyticsBucket[]; weekly: boolean }) {
  const id = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const active = Math.min(hovered ?? buckets.length - 1, buckets.length - 1);
  const selected = buckets[active];
  const { ref, width } = usePlotWidth();
  const height = 226, left = 48, right = 20, top = 18, bottom = 34;
  const chartHeight = height - top - bottom;
  const max = Math.max(0, ...buckets.flatMap((bucket) => [bucket.storeSales, bucket.buybackPayouts]));
  const scale = max > 0 ? max * 1.18 : 1;
  const x = (index: number) => left + (index / Math.max(1, buckets.length - 1)) * (width - left - right);
  const y = (amount: number) => top + chartHeight - (amount / scale) * chartHeight;
  const line = (field: 'storeSales' | 'buybackPayouts') => buckets.map((bucket, index) => `${index === 0 ? 'M' : 'L'}${x(index)},${y(bucket[field])}`).join(' ');
  const area = (field: 'storeSales' | 'buybackPayouts') => `${line(field)} L${x(buckets.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;

  return <section className="analytics-chart-card" aria-labelledby={`${id}-heading`}>
    <div className="analytics-chart-heading"><div><h3 id={`${id}-heading`}>Money movement</h3><p>Store sales and completed buyback payouts</p></div><ArrowUpRight className="h-4 w-4 text-slate-400" /></div>
    <div className="analytics-legend"><span><i style={{ background: SALES }} />Store sales · invoiced</span><span><i style={{ background: PAYOUTS }} />Buyback payouts</span></div>
    <svg ref={ref} viewBox={`0 0 ${width} ${height}`} className="analytics-svg" role="img" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
      <title id={`${id}-title`}>{weekly ? 'Weekly' : 'Monthly'} money movement in rupees</title>
      <desc id={`${id}-description`}>Green shows store invoice value, excluding cancelled, refunded and failed orders. Gold shows completed payments to buyback customers. Exact values are available in the reporting table below.</desc>
      <defs>{[['sales', SALES], ['payouts', PAYOUTS]].map(([key, color]) => <linearGradient key={key} id={`${id}-${key}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".15" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient>)}</defs>
      {[0, 1, 2, 3].map((tick) => <g key={tick}><line x1={left} x2={width - right} y1={y(scale * tick / 3)} y2={y(scale * tick / 3)} className="analytics-gridline" /><text x={left - 10} y={y(scale * tick / 3) + 3} textAnchor="end" className="analytics-axis">{max > 0 ? `₹${compact(scale * tick / 3)}` : tick === 0 ? '₹0' : ''}</text></g>)}
      {max > 0 && <>
        <path d={area('storeSales')} fill={`url(#${id}-sales)`} /><path d={area('buybackPayouts')} fill={`url(#${id}-payouts)`} />
        <path d={line('storeSales')} fill="none" stroke={SALES} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d={line('buybackPayouts')} fill="none" stroke={PAYOUTS} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {selected && <g><line x1={x(active)} x2={x(active)} y1={top} y2={y(0)} className="analytics-guide" /><circle cx={x(active)} cy={y(selected.storeSales)} r="4" fill={SALES} className="analytics-point" /><circle cx={x(active)} cy={y(selected.buybackPayouts)} r="4" fill={PAYOUTS} className="analytics-point" /></g>}
      </>}
      {buckets.map((bucket, index) => <g key={bucket.key}>
        <text x={x(index)} y={height - 10} textAnchor="middle" className={`analytics-axis ${bucket.isCurrent ? 'is-current' : ''}`}>{bucket.label}</text>
        <rect x={Math.max(left, x(index) - (width - left - right) / buckets.length / 2)} y={top} width={(width - left - right) / buckets.length} height={chartHeight} fill="transparent" tabIndex={0} role="button" aria-label={`${periodLabel(bucket, weekly)}: store sales ${money(bucket.storeSales)}, buyback payouts ${money(bucket.buybackPayouts)}`} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} onClick={() => setHovered(index)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setHovered(index); } }} />
      </g>)}
      {max === 0 && <text x={(width + left) / 2} y={top + chartHeight / 2} textAnchor="middle" className="analytics-empty-label">No amounts recorded in this period</text>}
    </svg>
    <div className="analytics-chart-readout" aria-live="polite"><span>{selected ? periodLabel(selected, weekly) : 'No data'}</span><span><b style={{ color: SALES }}>{money(selected?.storeSales || 0)}</b><span className="mx-2 text-slate-300">/</span><b style={{ color: PAYOUTS }}>{money(selected?.buybackPayouts || 0)}</b></span></div>
  </section>;
}

function OrdersChart({ buckets, weekly }: { buckets: AnalyticsBucket[]; weekly: boolean }) {
  const id = useId();
  const max = Math.max(1, ...buckets.map((bucket) => bucket.buybackRequests + bucket.storeOrders));
  const ceiling = Math.max(3, Math.ceil(max / 3) * 3);
  const { ref, width } = usePlotWidth();
  const height = 194, left = 30, right = 8, top = 12, bottom = 34;
  const plotHeight = height - top - bottom;
  const slot = (width - left - right) / Math.max(1, buckets.length);
  const barWidth = Math.min(30, slot * .42);
  const y = (amount: number) => top + plotHeight - amount / ceiling * plotHeight;
  return <section className="analytics-chart-card" aria-labelledby={`${id}-heading`}>
    <div className="analytics-chart-heading"><div><h3 id={`${id}-heading`}>Incoming orders</h3><p>{weekly ? 'Week by week' : 'Month by month'} · buyback requests and store orders</p></div><BarChart3 className="h-4 w-4 text-slate-400" /></div>
    <div className="analytics-legend"><span><i style={{ background: REQUESTS }} />Buyback requests</span><span><i style={{ background: SALES }} />Store orders</span></div>
    <svg ref={ref} viewBox={`0 0 ${width} ${height}`} className="analytics-svg" role="img" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
      <title id={`${id}-title`}>{weekly ? 'Weekly' : 'Monthly'} incoming orders</title><desc id={`${id}-description`}>Stacked bars show the number of buyback requests and store orders received. Current periods are incomplete. See the reporting table for exact counts.</desc>
      {[0, 1, 2, 3].map((tick) => <g key={tick}><line x1={left} x2={width - right} y1={y(ceiling * tick / 3)} y2={y(ceiling * tick / 3)} className="analytics-gridline" /><text x={left - 10} y={y(ceiling * tick / 3) + 3} textAnchor="end" className="analytics-axis">{count(ceiling * tick / 3)}</text></g>)}
      {buckets.map((bucket, index) => {
        const x = left + slot * (index + .5);
        const total = bucket.buybackRequests + bucket.storeOrders;
        return <g key={bucket.key} tabIndex={0} role="img" aria-label={`${periodLabel(bucket, weekly)}: ${count(bucket.buybackRequests)} buyback requests, ${count(bucket.storeOrders)} store orders`} className="analytics-bar-group">
          <title>{periodLabel(bucket, weekly)}: {count(bucket.buybackRequests)} buyback requests, {count(bucket.storeOrders)} store orders</title>
          <rect x={x - barWidth / 2} y={y(ceiling)} width={barWidth} height={plotHeight} rx="4" className="analytics-bar-track" />
          <rect x={x - barWidth / 2} y={y(bucket.buybackRequests)} width={barWidth} height={bucket.buybackRequests / ceiling * plotHeight} rx={bucket.storeOrders ? 0 : 3} fill={REQUESTS} />
          <rect x={x - barWidth / 2} y={y(total)} width={barWidth} height={bucket.storeOrders / ceiling * plotHeight} rx="3" fill={SALES} />
          {total > 0 && <text x={x} y={y(total) - 6} textAnchor="middle" className="analytics-axis analytics-bar-value">{count(total)}</text>}
          <text x={x} y={height - 10} textAnchor="middle" className={`analytics-axis ${bucket.isCurrent ? 'is-current' : ''}`}>{bucket.label}</text>
        </g>;
      })}
    </svg>
  </section>;
}

function OrderMix({ requests, orders }: { requests: number; orders: number }) {
  const id = useId();
  const total = requests + orders;
  const circumference = 2 * Math.PI * 72;
  const requestArc = total ? requests / total * circumference : 0;
  return <section className="analytics-chart-card analytics-mix" aria-labelledby={`${id}-heading`}>
    <div className="analytics-chart-heading"><div><h3 id={`${id}-heading`}>Order mix</h3><p>Where your incoming orders come from</p></div><Layers3 className="h-4 w-4 text-slate-400" /></div>
    <svg viewBox="0 0 220 210" className="analytics-donut" role="img" aria-labelledby={`${id}-title`}>
      <title id={`${id}-title`}>{count(total)} total: {count(requests)} buyback requests and {count(orders)} store orders</title>
      <circle cx="110" cy="104" r="72" fill="none" strokeWidth="19" className="analytics-donut-track" />
      {total > 0 && <g transform="rotate(-90 110 104)"><circle cx="110" cy="104" r="72" fill="none" strokeWidth="19" stroke={SALES} /><circle cx="110" cy="104" r="72" fill="none" strokeWidth="19" stroke={REQUESTS} strokeDasharray={`${requestArc} ${circumference - requestArc}`} /></g>}
      <text x="110" y="103" textAnchor="middle" className="analytics-donut-value">{compact(total)}</text><text x="110" y="124" textAnchor="middle" className="analytics-axis">{total ? 'orders & requests' : 'No orders yet'}</text>
    </svg>
    <div className="analytics-mix-legend">{[{ label: 'Buyback requests', value: requests, color: REQUESTS }, { label: 'Store orders', value: orders, color: SALES }].map((item) => <div key={item.label}><span><i style={{ background: item.color }} />{item.label}</span><strong>{count(item.value)}</strong><span className="analytics-mix-percent">{total ? Math.round(item.value / total * 100) : 0}%</span></div>)}</div>
    <div className="analytics-definition"><p><strong>About these amounts</strong></p><p>Store sales are invoice values, excluding cancelled, refunded and failed orders. They do not confirm money received.</p><p>Buyback payouts include completed payments to customers, recorded by payment date.</p></div>
  </section>;
}

export const DashboardAnalytics: React.FC = () => {
  const [view, setView] = useState<'weekly' | 'monthly'>('monthly');
  const { data, isPending, isError, refetch } = useQuery(dashboardAnalyticsOptions);
  const id = useId();
  const buckets = data?.[view] || [];
  const total = buckets.reduce((sum, bucket) => ({ sales: sum.sales + bucket.storeSales, payouts: sum.payouts + bucket.buybackPayouts, requests: sum.requests + bucket.buybackRequests, orders: sum.orders + bucket.storeOrders }), { sales: 0, payouts: 0, requests: 0, orders: 0 });
  return <section className="analytics-section" aria-labelledby={`${id}-heading`}>
    <div className="analytics-section-heading"><div><p className="eyebrow mb-2">The bigger picture</p><h2 id={`${id}-heading`}>Business performance</h2><p>Follow your money movement and incoming orders over time.</p></div><div className="analytics-view-switch" role="group" aria-label="Reporting period"><button type="button" onClick={() => setView('weekly')} aria-pressed={view === 'weekly'}>Weekly</button><button type="button" onClick={() => setView('monthly')} aria-pressed={view === 'monthly'}>Monthly</button></div></div>
    {isPending ? <div role="status" aria-label="Loading business performance" className="grid animate-pulse gap-4 md:grid-cols-3"><div className="h-72 rounded-xl bg-slate-100 md:col-span-2" /><div className="h-72 rounded-xl bg-slate-100" /></div> : !data ? <div role="alert" className="analytics-error"><CircleAlert className="h-5 w-5 shrink-0" /><span>Performance data is unavailable right now.</span><button type="button" onClick={() => refetch()}>Try again</button></div> : <>
      {isError && <div role="status" className="analytics-error"><span>The latest refresh failed. Showing the last available performance data.</span><button type="button" onClick={() => refetch()}>Retry</button></div>}
      <div className="analytics-summary-grid">
        <div className="analytics-summary"><span className="analytics-summary-label"><ArrowDownLeft className="h-3.5 w-3.5" />Store sales · invoiced</span><strong data-testid="analytics-sales">{money(total.sales)}</strong><small>{view === 'weekly' ? 'Last 8 weeks' : 'Last 6 months'} · includes current period</small></div>
        <div className="analytics-summary"><span className="analytics-summary-label"><ArrowUpRight className="h-3.5 w-3.5" />Buyback payouts</span><strong data-testid="analytics-payouts">{money(total.payouts)}</strong><small>Completed customer payments</small></div>
        <div className="analytics-summary"><span className="analytics-summary-label"><BarChart3 className="h-3.5 w-3.5" />Incoming orders & requests</span><strong data-testid="analytics-orders">{count(total.requests + total.orders)}</strong><small>{count(total.requests)} buyback requests · {count(total.orders)} store orders</small></div>
      </div>
      <div className="analytics-chart-grid"><div className="analytics-trends"><MoneyChart key={`money-${view}`} buckets={buckets} weekly={view === 'weekly'} /><OrdersChart buckets={buckets} weekly={view === 'weekly'} /></div><OrderMix requests={total.requests} orders={total.orders} /></div>
      <div className="analytics-report-footer"><span>{view === 'weekly' ? 'Last 8 weeks · weeks start Monday' : 'Last 6 calendar months'} · Asia/Kolkata · current period is in progress</span><span>Updated {new Date(data.generatedAt).toLocaleTimeString('en-IN', { timeZone: data.timezone, hour: '2-digit', minute: '2-digit' })} IST</span></div>
      <details className="analytics-data-table"><summary>View reporting table <ChevronDown className="h-3.5 w-3.5" /></summary><div className="overflow-x-auto"><table className="w-full text-left text-xs"><caption className="sr-only">{view === 'weekly' ? 'Weekly' : 'Monthly'} amounts and orders, in Indian rupees</caption><thead><tr><th>Period</th><th>Store sales · invoiced</th><th>Buyback payouts</th><th>Buyback requests</th><th>Store orders</th></tr></thead><tbody>{buckets.map((bucket) => <tr key={bucket.key}><th scope="row">{periodLabel(bucket, view === 'weekly')}</th><td>{money(bucket.storeSales)}</td><td>{money(bucket.buybackPayouts)}</td><td>{count(bucket.buybackRequests)}</td><td>{count(bucket.storeOrders)}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
};
