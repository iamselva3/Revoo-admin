import React, { useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  KeyRound,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { apiClient } from '../../api/client';

type AuthMethod = 'ALL' | 'GOOGLE' | 'EMAIL_OTP' | 'WHATSAPP_OTP' | 'PASSWORD';
type DirectoryTab = 'LOGGED_IN' | 'WITHOUT_LOGIN';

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

interface BookingSummaryItem {
  _id: string;
  requestNumber: string;
  status: string;
  isGuest: boolean;
  customerDetails: {
    fullName: string | null;
    phone: string | null;
    alternatePhone: string | null;
    email: string | null;
  };
  deviceDetails: {
    brandName: string | null;
    modelName: string | null;
    storageCapacity: string | null;
    imeiOrSerial: string | null;
  };
  estimatedAmount: number;
  pickupAddress: {
    street: string;
    area: string;
    city: string;
    state: string;
    pincode: string;
    landmark: string;
    preferredSlot: string;
  } | null;
  scheduledPickupDate: string | null;
  preferredTimeWindow: string | null;
  payoutMethod: string | null;
  assignedCollector: {
    staffId: string | null;
    staffName: string;
    scheduledDate: string | null;
    timeSlot: string | null;
  } | null;
  doorstepCheck: {
    checkId: string;
    partnerName: string;
    quotedAmount: number;
    finalAmount: number;
    difference: number;
    outcome: 'AGREED' | 'DECLINED' | 'NOT_BUYABLE';
    checkedAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface CustomerSessionDetail {
  device: string;
  userAgent: string | null;
  createdAt: string | null;
  lastUsedAt: string | null;
}

interface CustomerDetailResponse {
  data: {
    customer: CustomerLoginItem & { sessions: CustomerSessionDetail[] };
    bookings: BookingSummaryItem[];
  };
}

interface CustomerLoginsResponse {
  data: CustomerLoginItem[];
  summary: {
    totalUsers: number;
    currentlySignedIn: number;
    activeSessionsTotal: number;
    loggedInLast24h: number;
    guestBookingsCount: number;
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

interface GuestBookingsResponse {
  data: BookingSummaryItem[];
  summary: {
    totalGuestBookings: number;
    uniqueGuestContacts: number;
    last24hGuestBookings: number;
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

const formatCurrency = (val?: number | null) =>
  typeof val === 'number' ? `₹${val.toLocaleString('en-IN')}` : '—';

const formatAddress = (addr?: BookingSummaryItem['pickupAddress'] | null) => {
  if (!addr) return '—';
  return [addr.street, addr.area, addr.city, addr.state, addr.pincode]
    .filter((s) => Boolean(s && s.trim()))
    .join(', ');
};

const statusBadgeClass = (status: string) => {
  if (status === 'PAYMENT_COMPLETED' || status === 'OFFER_ACCEPTED') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'OFFER_REJECTED' || status === 'CANCELLED' || status === 'RETURN_INITIATED' || status === 'RETURNED') {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (status === 'RECEIVED_BY_PARTNER' || status === 'ASSIGNED_FOR_COLLECTION' || status === 'COLLECTION_SCHEDULED') {
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }
  return 'bg-amber-50 text-amber-800 border-amber-200';
};

const BookingCard: React.FC<{ booking: BookingSummaryItem }> = ({ booking }) => {
  const addrText = formatAddress(booking.pickupAddress);
  const slotText =
    [booking.scheduledPickupDate, booking.preferredTimeWindow || booking.pickupAddress?.preferredSlot]
      .filter(Boolean)
      .join(' · ') || '—';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-slate-900">{booking.requestNumber}</span>
            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusBadgeClass(booking.status)}`}>
              {booking.status.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="text-sm font-bold text-slate-900 mt-1">
            {[booking.deviceDetails.brandName, booking.deviceDetails.modelName].filter(Boolean).join(' ')}{' '}
            {booking.deviceDetails.storageCapacity && (
              <span className="text-xs font-semibold text-slate-500">({booking.deviceDetails.storageCapacity})</span>
            )}
          </p>
        </div>

        <div className="text-right">
          <p className="text-sm font-black text-slate-900">{formatCurrency(booking.estimatedAmount)}</p>
          <p className="text-[11px] text-slate-500">{formatDateTime(booking.createdAt)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
        <div className="flex items-start gap-1.5">
          <Phone className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold text-slate-800">{booking.customerDetails.phone || '—'}</span>
            {booking.customerDetails.alternatePhone && (
              <span className="block text-[11px] text-slate-500">Alt: {booking.customerDetails.alternatePhone}</span>
            )}
            {booking.customerDetails.email && (
              <span className="block text-[11px] text-slate-500">{booking.customerDetails.email}</span>
            )}
          </div>
        </div>

        <div className="flex items-start gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <div>
            <span className="font-medium text-slate-800">{slotText}</span>
            {booking.payoutMethod && (
              <span className="block text-[11px] text-slate-500">Payout: {booking.payoutMethod}</span>
            )}
          </div>
        </div>
      </div>

      {addrText !== '—' && (
        <div className="flex items-start gap-1.5 text-xs text-slate-600">
          <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <span>
            {addrText}
            {booking.pickupAddress?.landmark ? ` (Landmark: ${booking.pickupAddress.landmark})` : ''}
          </span>
        </div>
      )}

      {(booking.assignedCollector || booking.doorstepCheck) && (
        <div className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
          {booking.assignedCollector && (
            <span>
              Partner: <b className="text-slate-900">{booking.assignedCollector.staffName}</b>
            </span>
          )}
          {booking.doorstepCheck && (
            <span>
              Doorstep check: <b className="text-slate-900">{booking.doorstepCheck.outcome}</b> ({formatCurrency(booking.doorstepCheck.finalAmount)})
            </span>
          )}
        </div>
      )}

      <div className="flex justify-end pt-1">
        <Link
          to={`/requests/${booking._id}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800"
        >
          Open booking details <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};

export const CustomerLoginsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<DirectoryTab>('LOGGED_IN');
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState<AuthMethod>('ALL');
  const [activeOnly, setActiveOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [guestSearch, setGuestSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const debouncedGuestSearch = useDebouncedValue(guestSearch.trim());
  const [guestPage, setGuestPage] = useState(1);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedGuestBooking, setSelectedGuestBooking] = useState<BookingSummaryItem | null>(null);

  const query = useQuery<CustomerLoginsResponse>({
    queryKey: ['admin-customer-logins', debouncedSearch, method, activeOnly, page],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number | boolean> = { page, limit: 50 };
      if (debouncedSearch) params.search = debouncedSearch;
      if (method !== 'ALL') params.method = method;
      if (activeOnly) params.activeOnly = true;
      return (await apiClient.get('/dashboard/customers', { params, signal })).data;
    },
    enabled: activeTab === 'LOGGED_IN' && search.trim() === debouncedSearch,
  });

  const guestQuery = useQuery<GuestBookingsResponse>({
    queryKey: ['admin-guest-bookings', debouncedGuestSearch, guestPage],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number> = { page: guestPage, limit: 50 };
      if (debouncedGuestSearch) params.search = debouncedGuestSearch;
      return (await apiClient.get('/dashboard/guest-bookings', { params, signal })).data;
    },
    enabled: activeTab === 'WITHOUT_LOGIN' && guestSearch.trim() === debouncedGuestSearch,
  });

  const detailQuery = useQuery<CustomerDetailResponse>({
    queryKey: ['admin-customer-detail', selectedCustomerId],
    queryFn: async () => (await apiClient.get(`/dashboard/customers/${selectedCustomerId}`)).data,
    enabled: Boolean(selectedCustomerId),
  });

  const summary = query.data?.summary;
  const users = query.data?.data || [];
  const meta = query.data?.meta;

  const guestSummary = guestQuery.data?.summary;
  const guestBookings = guestQuery.data?.data || [];
  const guestMeta = guestQuery.data?.meta;

  const methodTabs: Array<{ id: AuthMethod; label: string; count?: number }> = [
    { id: 'ALL', label: 'All Logins', count: summary?.totalUsers },
    { id: 'GOOGLE', label: 'Google OAuth', count: summary?.byMethod.GOOGLE },
    { id: 'EMAIL_OTP', label: 'Email OTP', count: summary?.byMethod.EMAIL_OTP },
    { id: 'WHATSAPP_OTP', label: 'WhatsApp OTP', count: summary?.byMethod.WHATSAPP_OTP },
    { id: 'PASSWORD', label: 'Password', count: summary?.byMethod.PASSWORD },
  ];

  const isRefreshing = activeTab === 'LOGGED_IN' ? query.isFetching : guestQuery.isFetching;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-amber-500" /> Customer Logins &amp; Guest Bookings
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Click any customer or guest booking row to inspect full contact details, pickup addresses, active sessions, and bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (activeTab === 'LOGGED_IN' ? query.refetch() : guestQuery.refetch())}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('LOGGED_IN')}
          className={`text-left rounded-2xl border p-4 shadow-xs transition ${
            activeTab === 'LOGGED_IN' ? 'border-slate-900 bg-white ring-1 ring-slate-900/10' : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
            <span>Total Users</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{summary?.totalUsers ?? '—'}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{summary?.loggedInLast24h ?? 0} active in last 24h</p>
        </button>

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

        <button
          type="button"
          onClick={() => setActiveTab('WITHOUT_LOGIN')}
          className={`text-left rounded-2xl border p-4 shadow-xs transition ${
            activeTab === 'WITHOUT_LOGIN'
              ? 'border-purple-600 bg-purple-50/70 ring-1 ring-purple-500/20'
              : 'border-purple-200 bg-purple-50/40 hover:border-purple-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-purple-800">
            <span>Without Login</span>
            <UserX className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-black text-purple-950 mt-2">{summary?.guestBookingsCount ?? '—'}</p>
          <p className="text-[11px] text-purple-700 mt-0.5">Guest doorstep bookings</p>
        </button>
      </div>

      {/* Primary Section Switcher */}
      <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('LOGGED_IN')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'LOGGED_IN' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Logged-in Customers {typeof summary?.totalUsers === 'number' ? `(${summary.totalUsers})` : ''}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('WITHOUT_LOGIN')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'WITHOUT_LOGIN' ? 'bg-white text-purple-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UserX className="w-3.5 h-3.5" />
          Bookings Without Login {typeof summary?.guestBookingsCount === 'number' ? `(${summary.guestBookingsCount})` : ''}
        </button>
      </div>

      {activeTab === 'LOGGED_IN' ? (
        <>
          {/* Logged-in Filters */}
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

          {/* Logged-in Customers Table */}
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
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.isPending ? (
                  [...Array(6)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={7} className="px-5 py-4 bg-slate-50/40" />
                    </tr>
                  ))
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                      No customers matched your filters.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const m = METHOD_META[u.authMethod] || METHOD_META.EMAIL_OTP;
                    const Icon = m.Icon;
                    return (
                      <tr
                        key={u._id}
                        onClick={() => setSelectedCustomerId(u._id)}
                        className="hover:bg-amber-50/40 transition-colors cursor-pointer"
                      >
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
                        <td className="px-5 py-3.5 text-right text-amber-700 font-bold">
                          <span className="inline-flex items-center gap-1">
                            View <ChevronRight className="w-3.5 h-3.5" />
                          </span>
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
        </>
      ) : (
        <>
          {/* Without Login Bookings Header & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 border border-purple-200 px-3 py-1 font-bold text-purple-800">
                Total Guest Bookings: {guestSummary?.totalGuestBookings ?? summary?.guestBookingsCount ?? 0}
              </span>
              {typeof guestSummary?.uniqueGuestContacts === 'number' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 font-semibold text-slate-700">
                  Unique Contacts: {guestSummary.uniqueGuestContacts}
                </span>
              )}
              {typeof guestSummary?.last24hGuestBookings === 'number' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 font-semibold text-emerald-700">
                  Last 24h: {guestSummary.last24hGuestBookings}
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={guestSearch}
                onChange={(e) => {
                  setGuestSearch(e.target.value);
                  setGuestPage(1);
                }}
                placeholder="Search booking code, name, phone, email…"
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-400 w-72"
              />
            </div>
          </div>

          {/* Without Login Bookings Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Booking Code</th>
                  <th className="px-5 py-3.5">Customer &amp; Contact</th>
                  <th className="px-5 py-3.5">Device &amp; Quote</th>
                  <th className="px-5 py-3.5">Pickup Address</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Booked At</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {guestQuery.isPending ? (
                  [...Array(6)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={7} className="px-5 py-4 bg-slate-50/40" />
                    </tr>
                  ))
                ) : guestBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                      No guest (without login) bookings found.
                    </td>
                  </tr>
                ) : (
                  guestBookings.map((b) => (
                    <tr
                      key={b._id}
                      onClick={() => setSelectedGuestBooking(b)}
                      className="hover:bg-purple-50/40 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-900">{b.requestNumber}</span>
                        <span className="block text-[10px] font-bold text-purple-700 mt-0.5">Guest (No login)</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900">{b.customerDetails.fullName || 'Guest Customer'}</p>
                        <p className="text-[11px] text-slate-600">{b.customerDetails.email || '—'}</p>
                        <p className="text-[11px] text-slate-500">
                          {b.customerDetails.phone || '—'}
                          {b.customerDetails.alternatePhone ? ` · Alt: ${b.customerDetails.alternatePhone}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {[b.deviceDetails.brandName, b.deviceDetails.modelName].filter(Boolean).join(' ')}{' '}
                          {b.deviceDetails.storageCapacity ? `(${b.deviceDetails.storageCapacity})` : ''}
                        </p>
                        <p className="text-[11px] font-bold text-emerald-700 mt-0.5">{formatCurrency(b.estimatedAmount)}</p>
                      </td>
                      <td className="px-5 py-3.5 max-w-xs">
                        <p className="text-slate-700 line-clamp-2">{formatAddress(b.pickupAddress)}</p>
                        {(b.scheduledPickupDate || b.preferredTimeWindow) && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {[b.scheduledPickupDate, b.preferredTimeWindow].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-full border text-[10px] font-bold ${statusBadgeClass(b.status)}`}>
                          {b.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                        {formatDateTime(b.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-purple-700 font-bold">
                        <span className="inline-flex items-center gap-1">
                          View <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {guestMeta && guestMeta.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing page <b>{guestMeta.page}</b> of <b>{guestMeta.totalPages}</b> ({guestMeta.total} bookings)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={guestPage <= 1}
                  onClick={() => setGuestPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={guestPage >= guestMeta.totalPages}
                  onClick={() => setGuestPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Logged-in Customer Detail Drawer */}
      {selectedCustomerId && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSelectedCustomerId(null)}
        >
          <div
            className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-base font-bold text-slate-900">Customer Details &amp; Bookings</h2>
                <p className="text-[11px] text-slate-500">Account profile, active sessions, and sell bookings</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                aria-label="Close customer details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailQuery.isLoading ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-24 rounded-2xl bg-slate-100" />
                  <div className="h-32 rounded-2xl bg-slate-100" />
                </div>
              ) : detailQuery.isError || !detailQuery.data?.data ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
                  Failed to load customer details. Please try again.
                </div>
              ) : (
                (() => {
                  const { customer, bookings } = detailQuery.data.data;
                  const m = METHOD_META[customer.authMethod] || METHOD_META.EMAIL_OTP;
                  const MethodIcon = m.Icon;

                  return (
                    <>
                      {/* Customer Profile Card */}
                      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-bold text-slate-900">{customer.fullName}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Joined {formatDateTime(customer.createdAt)} · Last login {formatDateTime(customer.lastLoginAt)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold ${m.badgeClass}`}>
                              <MethodIcon className="w-3 h-3" />
                              {m.label}
                            </span>
                            {customer.isVerified && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                Verified
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
                          <div>
                            <span className="text-[11px] font-semibold uppercase text-slate-400 block">Email</span>
                            <span className="font-semibold text-slate-900">{customer.email || '—'}</span>
                          </div>
                          <div>
                            <span className="text-[11px] font-semibold uppercase text-slate-400 block">Phone</span>
                            <span className="font-semibold text-slate-900">{customer.phone || '—'}</span>
                          </div>
                          <div>
                            <span className="text-[11px] font-semibold uppercase text-slate-400 block">Login Activity</span>
                            <span className="font-semibold text-slate-900">
                              {customer.loginCount} {customer.loginCount === 1 ? 'login' : 'logins'} · {customer.activeSessionsCount} active {customer.activeSessionsCount === 1 ? 'session' : 'sessions'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] font-semibold uppercase text-slate-400 block">Referral Code / Status</span>
                            <span className="font-semibold text-slate-900">
                              {customer.referralCode || '—'} · {customer.status || 'ACTIVE'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Active Sessions */}
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Active Sessions ({customer.sessions.length})
                        </h4>
                        {customer.sessions.length === 0 ? (
                          <p className="text-xs text-slate-400 rounded-xl border border-slate-200 px-4 py-3">
                            No currently signed-in device sessions.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {customer.sessions.map((s, idx) => (
                              <div
                                key={`${s.device}-${idx}`}
                                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-xs"
                              >
                                <div>
                                  <span className="font-bold text-slate-900">{s.device}</span>
                                  {s.userAgent && (
                                    <p className="text-[10px] text-slate-400 truncate max-w-md">{s.userAgent}</p>
                                  )}
                                </div>
                                <div className="text-right text-[11px] text-slate-500 whitespace-nowrap ml-3">
                                  <div>Last active: {formatDateTime(s.lastUsedAt || s.createdAt)}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Customer Bookings */}
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5" />
                          Bookings ({bookings.length})
                        </h4>
                        {bookings.length === 0 ? (
                          <p className="text-xs text-slate-400 rounded-xl border border-slate-200 px-4 py-4">
                            This customer has not placed any bookings yet.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {bookings.map((b) => (
                              <BookingCard key={b._id} booking={b} />
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* Guest Booking Detail Drawer */}
      {selectedGuestBooking && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSelectedGuestBooking(null)}
        >
          <div
            className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-purple-50/70">
              <div>
                <h2 className="text-base font-bold text-slate-900">Guest Booking Details (Without Login)</h2>
                <p className="text-[11px] text-purple-800 font-mono font-semibold">
                  {selectedGuestBooking.requestNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGuestBooking(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-purple-100 hover:text-slate-900"
                aria-label="Close guest booking details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="rounded-2xl border border-purple-200 bg-purple-50/40 p-4 space-y-2 text-xs">
                <span className="text-[11px] font-bold uppercase text-purple-800 block">Customer Contact Information</span>
                <p className="text-base font-bold text-slate-900">
                  {selectedGuestBooking.customerDetails.fullName || 'Guest Customer'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-slate-700">
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Email</span>
                    <span className="font-semibold">{selectedGuestBooking.customerDetails.email || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Primary Phone</span>
                    <span className="font-semibold">{selectedGuestBooking.customerDetails.phone || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Alternative Phone</span>
                    <span className="font-semibold">{selectedGuestBooking.customerDetails.alternatePhone || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Booked On</span>
                    <span className="font-semibold">{formatDateTime(selectedGuestBooking.createdAt)}</span>
                  </div>
                </div>
              </div>

              <BookingCard booking={selectedGuestBooking} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
