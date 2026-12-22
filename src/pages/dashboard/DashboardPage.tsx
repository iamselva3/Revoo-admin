import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Inbox,
  Clock,
  Truck,
  CheckCircle2,
  Search,
  Check,
  XCircle,
  CreditCard,
  RotateCcw,
  AlertCircle,
  ArrowUpRight,
  ChevronRight,
  CalendarDays,
  Activity,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardMetrics, BuybackRequest } from '../../types';
import { DashboardAnalytics } from '../../components/dashboard/DashboardAnalytics';

export const DashboardPage: React.FC = () => {
  const { admin } = useAuth();
  const { data, isLoading, error, dataUpdatedAt, refetch } = useQuery<{
    metrics: DashboardMetrics;
    recentRequests: BuybackRequest[];
  }>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await apiClient.get('/dashboard/stats');
      return res.data.data;
    },
    refetchInterval: 15000, // Preserve live operations updates while this page is visible.
    refetchIntervalInBackground: false,
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-64"></div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-xl"></div>
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center gap-3">
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
        <span>Operational analytics could not be loaded.</span><button type="button" onClick={() => refetch()} className="ml-auto font-semibold underline">Try again</button>
      </div>
    );
  }

  const { metrics, recentRequests } = data;

  const statCards = [
    {
      title: 'Total Requests',
      value: metrics.totalRequests,
      icon: Inbox,
      color: 'bg-slate-900 text-white',
      filter: '',
    },
    {
      title: 'New Submissions',
      value: metrics.newRequests,
      icon: Clock,
      color: 'bg-blue-600 text-white',
      filter: 'SUBMITTED',
    },
    {
      title: 'Pending Collection',
      value: metrics.collectionPending,
      icon: Truck,
      color: 'bg-amber-600 text-white',
      filter: 'ASSIGNED_FOR_COLLECTION',
    },
    {
      title: 'Devices Collected',
      value: metrics.devicesCollected,
      icon: CheckCircle2,
      color: 'bg-indigo-600 text-white',
      filter: 'COLLECTED',
    },
    {
      title: 'Under Inspection',
      value: metrics.inspectionsPending,
      icon: Search,
      color: 'bg-purple-600 text-white',
      filter: 'UNDER_INSPECTION',
    },
    {
      title: 'Awaiting Decision',
      value: metrics.awaitingCustomerDecision,
      icon: Clock,
      color: 'bg-yellow-600 text-white',
      filter: 'AWAITING_CUSTOMER_DECISION',
    },
    {
      title: 'Offers Accepted',
      value: metrics.acceptedOffers,
      icon: Check,
      color: 'bg-revoo-700 text-white',
      filter: 'OFFER_ACCEPTED',
    },
    {
      title: 'Offers Rejected',
      value: metrics.rejectedOffers,
      icon: XCircle,
      color: 'bg-rose-600 text-white',
      filter: 'OFFER_REJECTED',
    },
    {
      title: 'Payments Pending',
      value: metrics.paymentsPending,
      icon: CreditCard,
      color: 'bg-emerald-700 text-white',
      filter: 'PAYMENT_PROCESSING',
    },
    {
      title: 'Completed Orders',
      value: metrics.completedTransactions,
      icon: CheckCircle2,
      color: 'bg-emerald-600 text-white',
      filter: 'PAYMENT_COMPLETED',
    },
    {
      title: 'Returns Pending',
      value: metrics.returnsPending,
      icon: RotateCcw,
      color: 'bg-orange-600 text-white',
      filter: 'RETURN_INITIATED',
    },
    {
      title: 'Open Inquiries',
      value: metrics.openEnquiries,
      icon: AlertCircle,
      color: 'bg-slate-700 text-white',
      link: '/enquiries',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="dashboard-intro">
        <div>
          <p className="eyebrow mb-2">Your operations, at a glance</p>
          <h1 className="text-slate-900">Operations overview</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">Welcome back{admin?.fullName ? `, ${admin.fullName.split(' ')[0]}` : ''}. Here is where things stand today.</p>
        </div>
        <span className="dashboard-date"><CalendarDays className="h-3.5 w-3.5" />{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      </div>

      {error && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">The latest refresh failed. Showing the last available data. <button type="button" onClick={() => refetch()} className="ml-2 underline">Retry</button></div>}

      <div className="overview-banner">
        <div className="relative z-10">
          <div className="mb-3 flex items-center gap-2 text-[9px] font-medium uppercase tracking-[.16em] text-[#e8c58d]"><Activity className="h-3.5 w-3.5" /> Operations pulse</div>
          <p className="banner-title">{metrics.newRequests > 0 ? `${metrics.newRequests.toLocaleString('en-IN')} new ${metrics.newRequests === 1 ? 'request is' : 'requests are'} ready for your team.` : 'A clear view of every step in your buyback journey.'}</p>
          <p className="banner-copy">Follow each device from the first quote to the final payout. Review submissions, coordinate collections, and keep your team moving.</p>
        </div>
        <Link to="/requests" className="banner-action">Open request inbox <ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        {[statCards[0], statCards[1], statCards[8], statCards[9]].map((card) => {
          const Icon = card.icon;
          return <Link key={card.title} to={card.filter ? `/requests?status=${card.filter}` : '/requests'} className="metric-card group">
            <div className="flex items-center justify-between gap-2"><span className="metric-label">{card.title}</span><span className="metric-icon"><Icon className="h-4 w-4" strokeWidth={1.6} /></span></div>
            <span className="metric-value">{Number(card.value || 0).toLocaleString('en-IN')}</span>
            <span className="metric-foot"><span>{card.filter === 'PAYMENT_COMPLETED' ? 'Buyback completed' : card.filter === 'PAYMENT_PROCESSING' ? 'Awaiting payout' : card.filter ? 'Ready for review' : 'Across all stages'}</span><ArrowUpRight className="h-3.5 w-3.5 group-hover:text-amber-600" /></span>
          </Link>;
        })}
      </div>

      <DashboardAnalytics />

      <section className="pipeline-panel" aria-labelledby="pipeline-title">
        <div className="panel-heading"><div><h2 id="pipeline-title">Buyback pipeline</h2><p>Every stage. Every device. One place.</p></div><span className="inline-flex items-center gap-1.5 text-[9px] text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${error ? 'bg-amber-500' : 'bg-emerald-500'}`} />{error ? 'Refresh paused' : 'Updates every 15s'}</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          {[statCards[2], statCards[3], statCards[4], statCards[5], statCards[6], statCards[7], statCards[10], statCards[11]].map((card) => {
            const Icon = card.icon;
            return <Link key={card.title} to={card.link || `/requests?status=${card.filter}`} className="pipeline-item">
              <Icon className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.5} /><span className="text-[11px] text-slate-500">{card.title}</span><span className="pipeline-value">{Number(card.value || 0).toLocaleString('en-IN')}</span>
            </Link>;
          })}
        </div>
      </section>

      {/* Recent Activity Section */}
      <section className="pipeline-panel" aria-labelledby="recent-requests-title">
        <div className="panel-heading">
          <div><h2 id="recent-requests-title">Recent buyback requests</h2><p>Latest activity across your operations</p></div>
          <Link
            to="/requests"
            className="text-xs font-semibold text-revoo-700 hover:text-revoo-800 flex items-center gap-1"
          >
            View all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Request ID</th>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Device Model</th>
                <th className="px-6 py-3">Indicative Estimate</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    No buyback requests received yet.
                  </td>
                </tr>
              ) : (
                recentRequests.map((req) => (
                  <tr key={req._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-bold text-slate-900 font-mono">
                      {req.requestNumber ? req.requestNumber.replace(/^REV-/i, 'GENIE-') : ''}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-slate-800">{req.customerDetails?.fullName || 'Customer'}</div>
                      <div className="text-[11px] text-slate-500">{req.customerDetails?.phone || ''}</div>
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {req.deviceDetails?.brandName} {req.deviceDetails?.modelName}
                      <span className="ml-1 text-[11px] text-slate-500 font-normal">
                        ({req.deviceDetails?.storageCapacity || 'Standard'})
                      </span>
                    </td>
                    <td className="px-6 py-3.5 font-bold text-revoo-700 font-mono">
                      ₹{req.indicativeEstimate?.estimatedAmount?.toLocaleString('en-IN') || 0}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="inline-block px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                        {(req.status || 'SUBMITTED').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {new Date(req.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/requests/${req._id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-revoo-700 hover:bg-revoo-50 rounded-md border border-revoo-200 transition"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-5 py-3 text-[10px] text-slate-400">Last updated {new Date(dataUpdatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
      </section>
    </div>
  );
};

