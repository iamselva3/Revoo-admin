import React, { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard, Smartphone, Tag, Inbox, HelpCircle, ShieldAlert,
  LogOut, UserCheck, Layers, Image, Receipt, Flame, ShoppingBag,
  Users, ClipboardCheck, Scale, Store, Menu, X, PanelLeftClose,
  PanelLeftOpen, ChevronRight, RefreshCw, ArrowUpRight, Bike,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../common/ThemeToggle';

const navigation = [
  { label: 'Workspace', items: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/requests', label: 'Buyback requests', icon: Inbox },
    { to: '/bikes', label: 'Bike inquiries & models', icon: Bike },
    { to: '/doorstep-checks', label: 'Doorstep checks', icon: ClipboardCheck },
    { to: '/customers', label: 'Customer logins', icon: UserCheck },
  ] },
  { label: 'Commerce', items: [
    { to: '/catalogue', label: 'Selling models', icon: Smartphone },
    { to: '/catalogue/brands', label: 'Brands & categories', icon: Layers },
    { to: '/buy-inventory', label: 'Certified store', icon: ShoppingBag },
    { to: '/pricing', label: 'Pricing engine', icon: Tag },
    { to: '/turncash-prices', label: 'Turncash price check', icon: Scale },
    { to: '/bike-pricing', label: 'Bike pricing & DriveX', icon: Bike },
    { to: '/invoices', label: 'Invoices & orders', icon: Receipt },
  ] },
  { label: 'Management', items: [
    { to: '/employees', label: 'Employees', icon: Users },
    { to: '/vendors', label: 'Vendors & franchises', icon: Store },
    { to: '/banners', label: 'Banners & offers', icon: Image },
    { to: '/popups', label: 'App launch popup', icon: Flame },
    { to: '/enquiries', label: 'Customer support', icon: HelpCircle },
    { to: '/audits', label: 'Audit trail', icon: ShieldAlert },
  ] },
];

export const AdminLayout: React.FC = () => {
  const { admin, logout } = useAuth();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const fetching = useIsFetching({ predicate: (query) => query.queryKey[0] !== 'admin-profile' });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('genie_admin_sidebar_collapsed') === 'true'; } catch { return false; }
  });
  const mainRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const current = navigation.flatMap((section) => section.items)
    .filter((item) => item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];

  useEffect(() => {
    setMobileOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    sidebarRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMobileOpen(false); menuRef.current?.focus(); }
      if (event.key === 'Tab') {
        const focusable = Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>('a, button') || []).filter((node) => node.getClientRects().length > 0);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    const media = window.matchMedia('(min-width: 1024px)');
    const onResize = () => { if (media.matches) setMobileOpen(false); };
    media.addEventListener('change', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      media.removeEventListener('change', onResize);
      previousFocus?.focus();
    };
  }, [mobileOpen]);

  const toggleSidebar = () => {
    setCollapsed((value) => {
      try { localStorage.setItem('genie_admin_sidebar_collapsed', String(!value)); } catch { /* Optional preference. */ }
      return !value;
    });
  };

  return (
    <div className={`admin-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <a href="#admin-main" className="skip-link">Skip to content</a>
      {mobileOpen && <button type="button" className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside id="admin-navigation" ref={sidebarRef} className={`admin-sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Workspace navigation" role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined}>
        <div className="sidebar-brand">
          <NavLink to="/" className="flex min-w-0 items-center gap-3" aria-label="Genie overview">
            <div className="brand-mark"><img src="/genie_emblem.png" alt="" className="h-7 w-7 object-contain" /></div>
            <div className="sidebar-label"><span className="block text-xl font-semibold tracking-tight text-white">Genie<span className="text-amber-400">.</span></span><span className="block text-[10px] tracking-[0.17em] text-[#858d9c] uppercase">Operations console</span></div>
          </NavLink>
          <button type="button" className="sidebar-mobile-close lg:hidden" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X className="h-5 w-5" /></button>
        </div>
        <nav className="sidebar-navigation" aria-label="Main navigation">
          {navigation.map((section) => (
            <div key={section.label} className="sidebar-section">
              <p className="sidebar-section-label">{section.label}</p>
              {section.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/' || to === '/catalogue'} title={collapsed ? label : undefined} className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}>
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} /><span className="sidebar-label truncate">{label}</span><span className="sidebar-active-dot" aria-hidden="true" />
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-profile">
            <div className="profile-avatar">{admin?.fullName?.charAt(0).toUpperCase() || 'A'}</div>
            <div className="sidebar-label min-w-0 flex-1"><p className="truncate text-xs font-semibold text-[#eef0f4]">{admin?.fullName || 'Admin'}</p><p className="mt-1 truncate text-[10px] capitalize text-[#939aa8]">{(admin?.role || 'ADMIN').toLowerCase().replace(/_/g, ' ')}</p></div>
            <button type="button" onClick={() => logout()} className="sidebar-signout" title="Sign out" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
          </div>
          <button type="button" onClick={toggleSidebar} className="sidebar-collapse" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}<span className="sidebar-label">Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="flex min-w-0 items-center gap-3">
            <button ref={menuRef} type="button" onClick={() => setMobileOpen(true)} className="toolbar-icon lg:hidden" aria-label="Open navigation" aria-expanded={mobileOpen} aria-controls="admin-navigation"><Menu className="h-5 w-5" /></button>
            <span className="hidden text-xs text-slate-400 sm:inline">Workspace</span><ChevronRight className="hidden h-3 w-3 text-slate-300 sm:block" /><span className="truncate text-xs font-semibold text-slate-800">{current?.label || 'Overview'}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <span className="hidden text-xs text-slate-500 xl:inline">{new Date().toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
            <button type="button" className="toolbar-icon" disabled={fetching > 0} title="Refresh this page's data" aria-label="Refresh this page's data" onClick={() => queryClient.refetchQueries({ type: 'active', predicate: (query) => query.queryKey[0] !== 'admin-profile' && !query.isDisabled() })}><RefreshCw className={`h-4 w-4 ${fetching > 0 ? 'animate-spin' : ''}`} /></button>
            <ThemeToggle /><div className="hidden h-6 w-px bg-slate-200 sm:block" /><div className="header-avatar" title={admin?.fullName}>{admin?.fullName?.charAt(0).toUpperCase() || 'A'}</div>
          </div>
        </header>
        <main id="admin-main" ref={mainRef} tabIndex={-1} className="admin-main">
          <div className="admin-content"><Suspense fallback={<div role="status" aria-label="Loading page" className="space-y-5 animate-pulse"><div className="h-8 w-56 rounded-lg bg-slate-200" /><div className="h-64 rounded-2xl bg-slate-100" /></div>}><Outlet /></Suspense></div>
          <footer className="workspace-footer"><span>Genie operations</span><span>Built for a better buyback experience <ArrowUpRight className="ml-1 inline h-3 w-3" /></span></footer>
        </main>
      </div>
    </div>
  );
};
