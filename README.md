# REVOO Admin Portal

## UI and request performance

The operations console has a responsive, collapsible sidebar, shared light/dark
surfaces, a refined overview, and a responsive sign-in screen. Existing API
mutation payloads, pricing calculations, and order workflows are preserved.

### Dashboard reporting and phone history

The overview includes money trends, incoming-order bars, and an order-mix doughnut.
The reporting switch shows 8 calendar weeks or 6 calendar months, including the
current partial period, in Asia/Kolkata time. Both views come from one cached
`GET /dashboard/analytics` response; it refreshes once per minute while visible.
No extra request is sent when switching views. Zero-activity periods remain visible.

Store sales show invoice value excluding cancelled/refunded/failed orders, not
confirmed money received. Buyback payouts use completed payments and their payment
dates. Incoming counts include all submitted buyback requests and store orders.

On `/turncash-prices`, clicking a phone name opens its retained price history across
all variants: timestamp/year, old/new price, actor, source and recorded competitor
snapshot. `GET /pricing/turncash/phones/:modelId/history?page=1&limit=25` queries by
stable model ID and paginates after sorting events, with no latest-80-scans cutoff.
Updates and actual reversals appear separately; skipped reversals are excluded.
Records of automatically added phones/variants are retained during scan cleanup.
This timeline covers recorded competitor syncs and flat adjustments; it cannot
reconstruct events that were never recorded or were deleted before this change.

Deploy the updated backend with the admin build for these additional read endpoints.

Request behavior is managed in `src/api/queryClient.ts`:

- Operational lists remain fresh for 30 seconds; brands/categories for 5 minutes;
  catalogue models for 60 seconds. Explicit refresh is available in the header.
- Dashboard metrics retain their 15-second refresh while visible. Background tabs
  do not poll. Other screens fetch their own data when mounted.
- Catalogue and pricing share the model query/cache. Mutations invalidate related
  lists so local edits appear immediately when returning to a screen.
- Server searches wait 350 ms after typing, with cancellation for superseded
  requests. Staff recommendations, pricing history, and guest bookings load when
  their relevant modal, section, or tab opens.
- Route bundles load on demand; server-side inbox pagination remains 20 per page.

### Verification

Run `npm run build` for TypeScript and production compilation. Browser regression
tests intercept API requests with local fixtures and never write to the live API:

```powershell
npx playwright install chromium
npm test

# Or use an existing Microsoft Edge installation on Windows:
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm test
```

Tests cover authentication payloads, search request counts, pagination, shared
caching, on-demand reads, status updates and cache invalidation, mobile layouts,
navigation, dropdown keyboard controls, and route rendering. Screenshots are
written under the ignored `test-results` directory. Live response time and database
query execution are not benchmarked by these fixture-based tests.

Enterprise back-office operations and fleet management console for the **REVOO Smartphone Buyback & Resale Platform**.

---

## 🚀 Overview

The **REVOO Admin Portal** empowers operations, catalog managers, and inspection teams to manage the end-to-end phone lifecycle, pricing engines, and customer buyback transactions.

### Key Features
- **📊 Real-time Operations Dashboard**: Track GMV, pending inspections, processed buybacks, and conversion KPIs.
- **📱 Dynamic Device Catalog**: Manage smartphone brands, series, models, variants, storage tiers, and high-res asset media.
- **🏷️ Automated Pricing Matrix**: Configure base valuations, age deprecation rules, body/screen defect penalties, and instant algorithmic cash quotes.
- **📋 Buyback & Inspection Management**: Complete doorstep inspection logs, photo verifications, counter-offers, and status workflows.
- **📢 Marketing & Banners**: Schedule promotional carousels, instant sell banners, and announcement badges for the mobile app.
- **🔒 Enterprise Security**: Role-based access control (RBAC), JWT token authentication with auto-refresh, and comprehensive audit logs.

---

## 🛠️ Tech Stack

- **Framework**: React 18 with Vite
- **Language**: TypeScript 5.8
- **Styling**: Tailwind CSS & PostCSS
- **State & Server Cache**: TanStack React Query v5
- **Routing**: React Router DOM v7
- **Forms & Validation**: React Hook Form + Zod resolvers
- **Icons**: Lucide React
- **HTTP Client**: Axios with automatic JWT refresh interceptor

---

## 📦 Getting Started

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/iamselva3/Revoo-admin.git
cd Revoo-admin

# Install dependencies
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root of the project:
```env
# Live Production Backend (Render)
VITE_API_BASE_URL=https://revoo-backend-ivqq.onrender.com/api/v1

# Or Local Development Backend
# VITE_API_BASE_URL=http://localhost:5000/api/v1
```

### 4. Running the Development Server
```bash
npm run dev
```
The application will launch at `http://localhost:5173`.

### 5. Production Build
```bash
# Typecheck and compile optimized production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 🌐 Connected Services

- **Backend API**: `https://revoo-backend-ivqq.onrender.com/api/v1`
- **Mobile App**: REVOO Flutter Client (Android / iOS)
- **Database**: MongoDB Atlas Cluster

