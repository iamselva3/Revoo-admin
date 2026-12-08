import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiClient } from '../../api/client';

type AuthMethod = 'ALL' | 'GOOGLE' | 'EMAIL_OTP' | 'WHATSAPP_OTP' | 'PASSWORD';

interface CustomerLoginItem {
  _id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  authMethod: Exclude<AuthMethod, 'ALL'>;
  authProvider: string;
  hasGoogleLinked: boolean;
  lastLoginAt: string | null;
  loginCount: number;
  activeSessionsCount: number;
  devices: string[];
  bookingsCount: number;
  status: string;
  isVerified: boolean;
  referralCode: string | null;
  createdAt: string;
}

interface CustomerLoginsResponse {
  data: CustomerLoginItem[];
  summary: {
    totalUsers: number;
    currentlySignedIn: number;
    activeSessionsTotal: number;
    loggedInLast24h: number;
    byMethod: {
      GOOGLE: number;
      EMAIL_OTP: number;
      WHATSAPP_OTP: number;
      PASSWORD: number;
    };
  };
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const METHOD_META: Record<
  Exclude<AuthMethod, 'ALL'>,
  { label: string; badgeClass: string; Icon: React.FC<{ className?: string }> }
> = {
  GOOGLE: {
    label: 'Google OAuth',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    Icon: ({ className }) => <ShieldCheck className={className} />,
  },
  EMAIL_OTP: {
    label: 'Email OTP',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: ({ className }) => <Mail className={className} />,
  },
  WHATSAPP_OTP: {
    label: 'WhatsApp OTP',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: ({ className }) => <MessageSquare className={className} />,
  },
  PASSWORD: {
    label: 'Password',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: ({ className }) => <KeyRound className={className} />,
  },
};

const formatDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const CustomerLoginsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState<AuthMethod>('ALL');
  const [activeOnly, setActiveOnly] = useState(false);
  const [page, setPage] = useState(1);

  const query = useQuery<CustomerLoginsResponse>({
    queryKey: ['admin-customer-logins', search, method, activeOnly, page],
    queryFn: async () => {
      const params: Record<string, string | number | boolean> = { page, limit: 50 };
      if (search.trim()) params.search = search.trim();
      if (method !== 'ALL') params.method = method;
      if (activeOnly) params.activeOnly = true;
      return (await apiClient.get('/dashboard/customers', { params })).data;
    },
  });

  const summary = query.data?.summary;
  const users = query.data?.data || [];
  const meta = query.data?.meta;

  const methodTabs: Array<{ id: AuthMethod; label: string; count?: number }> = [
    { id: 'ALL', label: 'All Logins', count: summary?.totalUsers },
    { id: 'GOOGLE', label: 'Google OAuth', count: summary?.byMethod.GOOGLE },
    { id: 'EMAIL_OTP', label: 'Email OTP', count: summary?.byMethod.EMAIL_OTP },
    { id: 'WHATSAPP_OTP', label: 'WhatsApp OTP', count: summary?.byMethod.WHATSAPP_OTP },
    { id: 'PASSWORD', label: 'Password', count: summary?.byMethod.PASSWORD },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-amber-500" /> Customer Logins
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Live breakdown of all signed-in and registered customers across Google OAuth, Email OTP, WhatsApp OTP, and Password login.
          </p>
        </div>
        <button
          type="button"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${query.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
            <span>Total Users</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{summary?.totalUsers ?? '—'}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{summary?.loggedInLast24h ?? 0} active in last 24h</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-emerald-700">
            <span>Signed In Now</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-900 mt-2">{summary?.currentlySignedIn ?? '—'}</p>
          <p className="text-[11px] text-emerald-700 mt-0.5">{summary?.activeSessionsTotal ?? 0} active device sessions</p>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-blue-700">
            <span>Google OAuth</span>
            <ShieldCheck className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-black text-blue-950 mt-2">{summary?.byMethod.GOOGLE ?? '—'}</p>
          <p className="text-[11px] text-blue-700 mt-0.5">Verified Google accounts</p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-amber-800">
            <span>Email OTP</span>
            <Mail className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-950 mt-2">{summary?.byMethod.EMAIL_OTP ?? '—'}</p>
          <p className="text-[11px] text-amber-800 mt-0.5">Email verification sign-ins</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
            <span>Other Methods</span>
            <Smartphone className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {summary ? summary.byMethod.WHATSAPP_OTP + summary.byMethod.PASSWORD : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {summary ? `${summary.byMethod.WHATSAPP_OTP} WhatsApp · ${summary.byMethod.PASSWORD} Password` : '—'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {methodTabs.map((t) => {
            const active = method === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setMethod(t.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {t.label}
                {typeof t.count === 'number' ? ` (${t.count})` : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => {
                setActiveOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Signed in now only
          </label>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, phone…"
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 w-64"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
            <tr>
              <th className="px-5 py-3.5">Customer</th>
              <th className="px-5 py-3.5">Login Method</th>
              <th className="px-5 py-3.5">Session / Devices</th>
              <th className="px-5 py-3.5">Activity</th>
              <th className="px-5 py-3.5">Last Login</th>
              <th className="px-5 py-3.5">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {query.isLoading ? (
              [...Array(6)].map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td colSpan={6} className="px-5 py-4 bg-slate-50/40" />
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                  No customers matched your filters.
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const m = METHOD_META[u.authMethod] || METHOD_META.EMAIL_OTP;
                const Icon = m.Icon;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">{u.fullName}</p>
                      <p className="text-[11px] text-slate-500">
                        {[u.email, u.phone].filter(Boolean).join(' · ') || 'No contact recorded'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold ${m.badgeClass}`}>
                          <Icon className="w-3 h-3" />
                          {m.label}
                        </span>
                        {u.hasGoogleLinked && u.authMethod !== 'GOOGLE' && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
                            + Google
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      {u.activeSessionsCount > 0 ? (
                        <div>
                          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Signed in ({u.activeSessionsCount} {u.activeSessionsCount === 1 ? 'session' : 'sessions'})
                          </span>
                          {u.devices.length > 0 && (
                            <p className="text-[11px] text-slate-500 mt-0.5">{u.devices.join(', ')}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 font-medium">No active session</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-semibold text-slate-800">{u.loginCount} {u.loginCount === 1 ? 'login' : 'logins'}</span>
                      <span className="text-[11px] text-slate-500 block">
                        {u.bookingsCount} {u.bookingsCount === 1 ? 'booking' : 'bookings'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {formatDateTime(u.lastLoginAt)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                      {formatDateTime(u.createdAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing page <b>{meta.page}</b> of <b>{meta.totalPages}</b> ({meta.total} customers)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
