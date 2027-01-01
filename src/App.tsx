import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminLayout } from './components/layout/AdminLayout';
import { useAuth } from './context/AuthContext';

const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((module) => ({ default: module.LoginPage })));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const RequestsListPage = lazy(() => import('./pages/requests/RequestsListPage').then((module) => ({ default: module.RequestsListPage })));
const RequestDetailPage = lazy(() => import('./pages/requests/RequestDetailPage').then((module) => ({ default: module.RequestDetailPage })));
const ModelsPage = lazy(() => import('./pages/catalogue/ModelsPage').then((module) => ({ default: module.ModelsPage })));
const BrandsPage = lazy(() => import('./pages/catalogue/BrandsPage').then((module) => ({ default: module.BrandsPage })));
const BuyPhonesPage = lazy(() => import('./pages/catalogue/BuyPhonesPage').then((module) => ({ default: module.BuyPhonesPage })));
const EmployeesPage = lazy(() => import('./pages/employees/EmployeesPage').then((module) => ({ default: module.EmployeesPage })));
const PricingPage = lazy(() => import('./pages/pricing/PricingPage').then((module) => ({ default: module.PricingPage })));
const TurncashPriceCheckPage = lazy(() => import('./pages/pricing/TurncashPriceCheckPage').then((module) => ({ default: module.TurncashPriceCheckPage })));
const BannersPage = lazy(() => import('./pages/marketing/BannersPage').then((module) => ({ default: module.BannersPage })));
const PopupsPage = lazy(() => import('./pages/marketing/PopupsPage').then((module) => ({ default: module.PopupsPage })));
const InvoicesPage = lazy(() => import('./pages/invoices/InvoicesPage').then((module) => ({ default: module.InvoicesPage })));
const EnquiriesPage = lazy(() => import('./pages/enquiries/EnquiriesPage').then((module) => ({ default: module.EnquiriesPage })));
const AuditLogsPage = lazy(() => import('./pages/dashboard/AuditLogsPage').then((module) => ({ default: module.AuditLogsPage })));
const CustomerLoginsPage = lazy(() => import('./pages/dashboard/CustomerLoginsPage').then((module) => ({ default: module.CustomerLoginsPage })));
const DoorstepChecksPage = lazy(() => import('./pages/doorstep/DoorstepChecksPage').then((module) => ({ default: module.DoorstepChecksPage })));
const VendorsPage = lazy(() => import('./pages/vendors/VendorsPage').then((module) => ({ default: module.VendorsPage })));
const BikesPage = lazy(() => import('./pages/bikes/BikesPage').then((module) => ({ default: module.BikesPage })));
const BikePricingPage = lazy(() => import('./pages/bikes/BikePricingPage').then((module) => ({ default: module.BikePricingPage })));
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="w-8 h-8 border-4 border-revoo-accent border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50" role="status" aria-label="Loading application"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" /></div>}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="customers" element={<CustomerLoginsPage />} />
        <Route path="requests" element={<RequestsListPage />} />
        <Route path="requests/:id" element={<RequestDetailPage />} />
        <Route path="employees" element={<EmployeesPage />} />
        <Route path="vendors" element={<VendorsPage />} />
        <Route path="bikes" element={<BikesPage />} />
        <Route path="bike-pricing" element={<BikePricingPage />} />
        <Route path="doorstep-checks" element={<DoorstepChecksPage />} />
        <Route path="catalogue" element={<ModelsPage />} />
        <Route path="catalogue/brands" element={<BrandsPage />} />
        <Route path="buy-inventory" element={<BuyPhonesPage />} />
        <Route path="catalogue/buy-phones" element={<BuyPhonesPage />} />
        <Route path="pricing" element={<PricingPage />} />
        <Route path="turncash-prices" element={<TurncashPriceCheckPage />} />
        <Route path="banners" element={<BannersPage />} />
        <Route path="popups" element={<PopupsPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="enquiries" element={<EnquiriesPage />} />
        <Route path="audits" element={<AuditLogsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
};

