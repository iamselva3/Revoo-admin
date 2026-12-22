import { test, expect, Page, BrowserContext } from '@playwright/test';

const admin = { id: 'admin-1', fullName: 'Alex Morgan', email: 'admin@genie.com', role: 'SUPER_ADMIN' };
const brand = { _id: 'brand-1', name: 'Apple', slug: 'apple', isActive: true, displayOrder: 1 };
const model = { _id: 'model-1', name: 'iPhone 15', slug: 'iphone-15', brandId: brand, category: 'phone', basePrice: 42000, releaseYear: 2023, isPublished: true, isArchived: false, variants: [{ _id: 'variant-1', capacity: '128GB', priceModifier: 0 }] };
const booking = {
  _id: 'request-1', requestNumber: 'REV-2026-001', status: 'SUBMITTED', createdAt: '2026-12-20T10:00:00Z',
  customerDetails: { fullName: 'Jamie Lee', phone: '9000000000', email: 'jamie@example.test' },
  deviceDetails: { brandName: 'Apple', modelName: 'iPhone 15', storageCapacity: '128GB' },
  indicativeEstimate: { estimatedAmount: 42000, breakdown: [] }, declaredCondition: {},
  pickupAddress: { street: '1 Test Street', city: 'Chennai', state: 'Tamil Nadu', pincode: '600001' }, statusHistory: [],
};
const metrics = { totalRequests: 120, newRequests: 12, collectionPending: 8, devicesCollected: 10, inspectionsPending: 6, awaitingCustomerDecision: 4, acceptedOffers: 30, rejectedOffers: 3, paymentsPending: 7, completedTransactions: 35, returnsPending: 2, openEnquiries: 3 };
const analytics = {
  timezone: 'Asia/Kolkata', currency: 'INR', generatedAt: '2026-12-22T09:00:00Z',
  monthly: [32000, 46000, 0, 21000, 72000, 48000].map((sales, index) => ({
    key: `2026-${String(index + 7).padStart(2, '0')}-01`, label: ['Jul 26', 'Aug 26', 'Sep 26', 'Oct 26', 'Nov 26', 'Dec 26'][index],
    startDate: `2026-${String(index + 7).padStart(2, '0')}-01T00:00:00+05:30`, endDate: '2026-12-22T09:00:00Z', isCurrent: index === 5,
    storeSales: sales, buybackPayouts: [18000, 24000, 0, 16000, 52000, 33000][index], buybackRequests: [6, 9, 0, 5, 12, 8][index], storeOrders: [2, 3, 0, 2, 5, 4][index],
  })),
  weekly: [0, 12000, 6000, 8000, 0, 14000, 10000, 16000].map((sales, index) => ({
    key: `week-${index}`, label: ['2 Nov', '9 Nov', '16 Nov', '23 Nov', '30 Nov', '7 Dec', '14 Dec', '21 Dec'][index], startDate: '2026-11-02T00:00:00+05:30', endDate: '2026-12-22T09:00:00Z', isCurrent: index === 7,
    storeSales: sales, buybackPayouts: [0, 4000, 3000, 5000, 0, 7000, 6000, 9000][index], buybackRequests: [0, 3, 1, 2, 0, 4, 2, 5][index], storeOrders: [0, 1, 1, 2, 0, 3, 2, 3][index],
  })),
};

async function mockApi(context: BrowserContext, authenticated = true) {
  const calls: Array<{ path: string; method: string; search: string; body: any }> = [];
  const unknown: string[] = [];
  let status = 'SUBMITTED';
  if (authenticated) await context.addInitScript(() => localStorage.setItem('revoo_admin_token', 'test-session'));
  await context.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/v1', '');
    const method = route.request().method();
    calls.push({ path, method, search: url.search, body: route.request().postDataJSON() });
    const meta = { page: Number(url.searchParams.get('page') || 1), limit: 20, total: 21, totalPages: 2 };
    let body: any;
    if (path === '/auth/admin/profile') body = { data: admin };
    else if (path === '/auth/admin/login') body = { data: { admin, tokens: { accessToken: 'test-session', refreshToken: 'test-refresh' } } };
    else if (path === '/dashboard/stats') body = { data: { metrics, recentRequests: [{ ...booking, status }] } };
    else if (path === '/dashboard/analytics') body = { data: analytics };
    else if (path === '/requests/admin') body = { data: [{ ...booking, status, requestNumber: meta.page === 2 ? 'REV-2026-002' : booking.requestNumber }], meta };
    else if (path === '/requests/admin/request-1') body = { data: { ...booking, status } };
    else if (path === '/requests/admin/request-1/collection-status') { status = route.request().postDataJSON().status; body = { data: { ...booking, status } }; }
    else if (path === '/partner/admin/requests/request-1/checks' || path === '/employees/recommend') body = { data: [] };
    else if (path === '/employees') body = { data: [], stats: { total: 0, active: 0, districtsCovered: 0 } };
    else if (path === '/catalogue/admin/brands') body = { data: [brand] };
    else if (path === '/catalogue/admin/models') body = { data: [model] };
    else if (path === '/pricing/model/model-1') body = { data: { _id: 'rule-1', version: 1, basePrice: 42000, deductions: {} } };
    else if (path === '/pricing/history/model-1') body = { data: [] };
    else if (path === '/catalogue/admin/popup') body = { data: null };
    else if (path === '/catalogue/admin/banners') body = { data: [], settings: { autoSwipeSeconds: 5 } };
    else if (path === '/dashboard/customers') body = { data: [], meta, summary: { totalUsers: 0, currentlySignedIn: 0, activeSessionsTotal: 0, loggedInLast24h: 0, guestBookingsCount: 0, byMethod: { GOOGLE: 0, EMAIL_OTP: 0, WHATSAPP_OTP: 0, PASSWORD: 0 } } };
    else if (path === '/dashboard/guest-bookings') body = { data: [], meta, summary: { totalGuestBookings: 0, uniqueGuestContacts: 0, last24hGuestBookings: 0 } };
    else if (path === '/partner/admin/checks') body = { data: [], meta: { ...meta, reducedCount: 0, reducedAmount: 0 } };
    else if (path === '/pricing/turncash/syncs') body = { data: [], meta: { scanValidMinutes: 60 } };
    else if (path === '/pricing/turncash/auto-sync') body = { data: { enabled: false } };
    else if (['/catalogue/admin/categories', '/catalogue/admin/refurbished', '/catalogue/admin/invoices', '/enquiries/admin', '/dashboard/audits', '/vendors/admin'].includes(path)) body = { data: [] };
    else { unknown.push(`${method} ${path}`); body = { data: [] }; }
    await route.fulfill({ json: body });
  });
  return { calls, unknown, count: (path: string) => calls.filter((call) => call.path === path).length };
}

async function navigate(page: Page, label: string) {
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: label, exact: true }).click();
}

test('login keeps the authentication contract and validates required credentials', async ({ page, context }) => {
  const api = await mockApi(context, false);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page.getByText('Password must be at least 6 characters')).toBeVisible();
  expect(api.count('/auth/admin/login')).toBe(0);
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  expect(api.calls.find((call) => call.path === '/auth/admin/login')?.body).toEqual({ email: 'admin@genie.com', password: 'test-password' });
});

test('overview loads only its own resources and navigation never shifts on hover', async ({ page, context }) => {
  const api = await mockApi(context);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  expect(api.count('/auth/admin/profile')).toBe(1);
  await expect.poll(() => api.count('/dashboard/analytics')).toBe(1);
  expect([...new Set(api.calls.map((call) => call.path))].sort()).toEqual(['/auth/admin/profile', '/dashboard/analytics', '/dashboard/stats']);
  const before = await page.locator('.admin-main').boundingBox();
  await page.locator('.admin-sidebar').hover();
  expect((await page.locator('.admin-main').boundingBox())?.x).toBe(before?.x);
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
});

test('inbox debounces search, preserves filters and uses server pagination', async ({ page, context }) => {
  const api = await mockApi(context);
  await page.goto('/requests?status=SUBMITTED');
  await expect(page.getByRole('cell', { name: 'GENIE-2026-001', exact: true })).toBeVisible();
  const initial = api.count('/requests/admin');
  await page.getByRole('textbox', { name: 'Search buyback requests' }).pressSequentially('iphone', { delay: 35 });
  await expect.poll(() => api.count('/requests/admin')).toBe(initial + 1);
  const call = api.calls.filter((call) => call.path === '/requests/admin').at(-1)!;
  expect(new URLSearchParams(call.search).get('search')).toBe('iphone');
  expect(new URLSearchParams(call.search).get('status')).toBe('SUBMITTED');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'GENIE-2026-002', exact: true })).toBeVisible();
  expect(new URLSearchParams(api.calls.filter((call) => call.path === '/requests/admin').at(-1)!.search).get('page')).toBe('2');
});

test('catalogue and pricing share cached data; history loads on demand', async ({ page, context }) => {
  const api = await mockApi(context);
  await page.goto('/catalogue');
  await expect(page.getByText('iPhone 15', { exact: true })).toBeVisible();
  const initial = api.count('/catalogue/admin/models');
  await navigate(page, 'Pricing engine');
  await expect(page.getByRole('heading', { name: 'Pricing Engine', exact: true })).toBeVisible();
  expect(api.count('/catalogue/admin/models')).toBe(initial);
  await page.getByRole('button', { name: /Edit pricing/i }).first().click();
  await expect.poll(() => api.count('/pricing/model/model-1')).toBe(1);
  expect(api.count('/pricing/history/model-1')).toBe(0);
  await page.getByRole('button', { name: 'Change history' }).click();
  await expect(page.getByText('No pricing changes yet.')).toBeVisible();
  expect(api.count('/pricing/history/model-1')).toBe(1);
});

test('staff recommendations load only when assigning a collection', async ({ page, context }) => {
  const api = await mockApi(context);
  await page.goto('/requests/request-1');
  await expect(page.getByRole('button', { name: 'Assign Collection Staff' })).toBeVisible();
  expect(api.count('/employees/recommend')).toBe(0);
  expect(api.count('/employees')).toBe(0);
  await page.getByRole('button', { name: 'Assign Collection Staff' }).click();
  await expect(page.getByRole('heading', { name: 'Assign Collection Personnel' })).toBeVisible();
  await expect.poll(() => api.count('/employees/recommend')).toBe(1);
  expect(api.count('/employees')).toBe(1);
});

test('request mutations invalidate the inbox without changing the payload', async ({ page, context }) => {
  const api = await mockApi(context);
  await page.goto('/requests');
  await page.getByRole('link', { name: 'Manage', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Assign Collection Staff' })).toBeVisible();
  await page.locator('select').last().selectOption('UNDER_REVIEW');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => api.count('/requests/admin/request-1/collection-status')).toBe(1);
  expect(api.calls.find((call) => call.path.endsWith('/collection-status'))?.body).toEqual({ status: 'UNDER_REVIEW', notes: 'Status updated to UNDER_REVIEW' });
  await page.getByRole('button', { name: 'Back to Requests' }).click();
  await expect(page.getByRole('cell', { name: 'UNDER REVIEW', exact: true })).toBeVisible();
  expect(api.count('/requests/admin')).toBe(2);
});

test('hidden directory tabs do not search or fetch until selected', async ({ page, context }) => {
  const api = await mockApi(context);
  await page.goto('/customers');
  await expect(page.getByPlaceholder('Search name, email, phone…')).toBeVisible();
  expect(api.count('/dashboard/guest-bookings')).toBe(0);
  await page.getByRole('button', { name: /Bookings Without Login/ }).click();
  await expect.poll(() => api.count('/dashboard/guest-bookings')).toBe(1);
  const customerCount = api.count('/dashboard/customers');
  await page.getByPlaceholder('Search booking code, name, phone, email…').pressSequentially('jamie', { delay: 30 });
  await expect.poll(() => api.count('/dashboard/guest-bookings')).toBe(2);
  expect(api.count('/dashboard/customers')).toBe(customerCount);
});

test('mobile navigation, themes and table overflow work without page overflow', async ({ page, context }) => {
  await mockApi(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('dialog', { name: 'Workspace navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await navigate(page, 'Buyback requests');
  await expect(page.getByRole('heading', { name: 'Buyback Request Inbox' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.locator('.admin-main').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('API failures are shown accurately and client errors are not retried', async ({ page, context }) => {
  const api = await mockApi(context);
  let denied = 0;
  await context.route('**/api/v1/requests/admin?**', async (route) => { denied++; await route.fulfill({ status: 403, json: { message: 'Access denied' } }); });
  await page.goto('/requests');
  await expect(page.getByText('Requests could not be loaded.')).toBeVisible();
  expect(denied).toBe(1);
  expect(api.count('/auth/admin/profile')).toBe(1);
});

test('all remaining routes render without runtime errors', async ({ page, context }) => {
  const api = await mockApi(context);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  for (const label of ['Doorstep checks', 'Employees', 'Vendors & franchises', 'Certified store', 'Brands & categories', 'Turncash price check', 'Invoices & orders', 'Banners & offers', 'App launch popup', 'Customer support', 'Audit trail']) {
    await navigate(page, label);
    await expect(page.locator('.admin-content')).not.toBeEmpty();
    await expect(page.getByRole('status', { name: 'Loading page' })).toHaveCount(0);
    await expect(page.locator('.admin-content').getByRole('heading').first()).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.locator('.admin-main').evaluate((node) => node.scrollWidth <= node.clientWidth), `${label} should fit mobile width`).toBe(true);
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  expect(errors).toEqual([]);
  expect(api.unknown).toEqual([]);
});

test('dropdowns escape clipped containers, support keyboard selection and fit mobile', async ({ page, context }) => {
  await mockApi(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pricing');
  const trigger = page.locator('button[aria-haspopup="listbox"]').first();
  await expect(trigger).toBeVisible();
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const options = page.getByRole('listbox');
  await expect(options).toBeVisible();
  expect(await options.evaluate((node) => node.parentElement?.parentElement === document.body)).toBe(true);
  const box = await options.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText('Apple');
  await expect(options).toHaveCount(0);
  await trigger.click();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('capture the refined layouts in light, dark and mobile views', async ({ page, context }, testInfo) => {
  await mockApi(context);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('overview-light.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.screenshot({ path: testInfo.outputPath('overview-dark.png'), fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('overview-mobile.png'), fullPage: true, animations: 'disabled' });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'A fresh start. Sign in.' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('login-mobile.png'), fullPage: true });
});

test('performance charts show accurate totals and switch periods without extra requests', async ({ page, context }, testInfo) => {
  const api = await mockApi(context);
  await page.goto('/');
  await expect(page.getByTestId('analytics-sales')).toHaveText('₹2,19,000');
  await expect(page.getByTestId('analytics-payouts')).toHaveText('₹1,43,000');
  await expect(page.getByTestId('analytics-orders')).toHaveText('56');
  await expect(page.getByRole('img', { name: 'Monthly money movement in rupees', exact: true })).toBeVisible();
  await page.getByText('View reporting table', { exact: true }).click();
  await expect(page.getByRole('row', { name: 'Sep 26 ₹0 ₹0 0 0', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Weekly', exact: true }).click();
  await expect(page.getByTestId('analytics-sales')).toHaveText('₹66,000');
  await expect(page.getByTestId('analytics-payouts')).toHaveText('₹34,000');
  await expect(page.getByTestId('analytics-orders')).toHaveText('29');
  await expect(page.getByRole('img', { name: 'Weekly incoming orders', exact: true })).toBeVisible();
  expect(api.count('/dashboard/analytics')).toBe(1);
  await page.getByRole('button', { name: 'Monthly', exact: true }).click();
  expect(api.count('/dashboard/analytics')).toBe(1);
  await page.setViewportSize({ width: 1440, height: 1500 });
  await page.locator('.analytics-section').screenshot({ path: testInfo.outputPath('performance-desktop.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Weekly', exact: true }).click();
  await page.locator('.analytics-chart-card').first().scrollIntoViewIfNeeded();
  await page.locator('.analytics-chart-card').first().screenshot({ path: testInfo.outputPath('performance-mobile.png'), animations: 'disabled' });
  expect(await page.locator('.admin-main').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  expect(await page.locator('.analytics-svg').first().getAttribute('viewBox')).not.toContain('NaN');
});

test('empty analytics show real zeroes with no invalid graph geometry', async ({ page, context }) => {
  await mockApi(context);
  const empty = (buckets: typeof analytics.monthly) => buckets.map((bucket) => ({ ...bucket, buybackRequests: 0, storeOrders: 0, storeSales: 0, buybackPayouts: 0 }));
  await context.route('**/api/v1/dashboard/analytics', (route) => route.fulfill({ json: { data: { ...analytics, monthly: empty(analytics.monthly), weekly: empty(analytics.weekly) } } }));
  await page.goto('/');
  await expect(page.getByTestId('analytics-sales')).toHaveText('₹0');
  await expect(page.getByTestId('analytics-payouts')).toHaveText('₹0');
  await expect(page.getByText('No amounts recorded in this period')).toBeVisible();
  await expect(page.getByText('No orders yet', { exact: true })).toBeVisible();
  expect(await page.locator('.analytics-section').innerHTML()).not.toMatch(/NaN|Infinity/);
});

test('unavailable analytics do not interrupt operational metrics or the inbox', async ({ page, context }) => {
  await mockApi(context);
  await context.route('**/api/v1/dashboard/analytics', (route) => route.fulfill({ status: 403, json: { message: 'Unavailable' } }));
  await page.goto('/');
  await expect(page.getByText('Performance data is unavailable right now.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Total Requests 120/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent buyback requests' })).toBeVisible();
});

test('clicking a phone opens its complete paginated history without changing price selections', async ({ page, context }, testInfo) => {
  await mockApi(context);
  const summary = { compared: 2, same: 0, different: 2, turncashHigher: 1, turncashLower: 1, turncashOnlyModels: 0, turncashOnlyVariants: 0, ourModelsNotOnTurncash: 0, ourVariantsNotOnTurncash: 0 };
  const sync = {
    _id: 'sync-1', source: 'HIGHEST_ALL', status: 'SCANNED', scannedAt: new Date().toISOString(), summary,
    turncash: { revision: 1, brandPages: 1, modelsOnPages: 1, phones: 1, variants: 2, hidden: [], noPrice: [] },
    changes: [{ modelId: 'model-1', variantId: 'variant-1', brandName: 'Apple', modelName: 'iPhone 15', variant: '128GB', ourPrice: 42000, turncashPrice: 43000, turncashModel: 'iPhone 15', turncashVariant: '128GB', highestSource: 'DOFY', dofyPrice: 43000 }],
    autoAddedModels: [], autoAddedVariants: [], turncashOnlyModels: [], turncashOnlyVariants: [], ourModelsNotOnTurncash: [], ourVariantsNotOnTurncash: [], nameDifferences: [],
  };
  await context.route('**/api/v1/pricing/turncash/syncs**', (route) => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith('/syncs') ? { data: [sync], meta: { scanValidMinutes: 60 } } : { data: sync } }));
  await context.route('**/api/v1/pricing/turncash/phone-history?**', (route) => route.fulfill({ json: { data: [{ modelId: 'model-1', variantId: 'variant-1', modelName: 'iPhone 15', brandName: 'Apple', variant: '128GB', date: '2026-12-22T06:30:00Z', syncId: 'recent-sync', action: 'APPLIED', priceBefore: 42000, priceAfter: 43000, updatedBy: 'Priya Admin', winningSource: 'DOFY' }] } }));
  let timelineCalls = 0;
  await context.route('**/api/v1/pricing/turncash/phones/model-1/history?**', (route) => {
    timelineCalls++;
    const secondPage = new URL(route.request().url()).searchParams.get('page') === '2';
    return route.fulfill({ json: { data: [{ syncId: secondPage ? 'old-sync' : 'recent-sync', date: secondPage ? '2019-01-02T06:30:00Z' : '2026-12-22T06:30:00Z', action: secondPage ? 'AUTO_ADDED_MODEL' : 'APPLIED', variant: '128GB', priceBefore: secondPage ? null : 42000, priceAfter: secondPage ? 25000 : 43000, updatedBy: 'Priya Admin', source: 'HIGHEST_ALL', winningSource: 'DOFY', dofyPrice: 43000, scannedAt: '2026-12-22T06:00:00Z' }], meta: { total: 26, page: secondPage ? 2 : 1, totalPages: 2, limit: 25 } } });
  });
  await page.goto('/turncash-prices');
  const phone = page.getByRole('button', { name: 'View all-time price history for iPhone 15' });
  await expect(phone).toBeVisible();
  expect(timelineCalls).toBe(0);
  const choice = page.getByRole('checkbox', { name: 'Update iPhone 15 128GB' });
  await expect(choice).toBeChecked();
  await phone.click();
  const dialog = page.getByRole('dialog', { name: 'iPhone 15', exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('26 recorded events · Page 1 of 2')).toBeVisible();
  await expect(dialog.getByRole('cell', { name: '22 Dec 2026, 12:00:00 pm', exact: true })).toBeVisible();
  await expect(dialog.getByText('₹43,000', { exact: true })).toBeVisible();
  expect(timelineCalls).toBe(1);
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(dialog.getByText('26 recorded events · Page 2 of 2')).toBeVisible();
  await expect(dialog.getByRole('cell', { name: '2 Jan 2019, 12:00:00 pm', exact: true })).toBeVisible();
  await expect(dialog.getByText('Phone added', { exact: true })).toBeVisible();
  await dialog.screenshot({ path: testInfo.outputPath('phone-history-desktop.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.screenshot({ path: testInfo.outputPath('phone-history-mobile.png'), animations: 'disabled' });
  expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(choice).toBeChecked();
  await expect(phone).toBeFocused();
  expect(timelineCalls).toBe(2);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Phone Price History', exact: true }).click();
  await page.getByRole('button', { name: 'View all-time price history for iPhone 15' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('26 recorded events · Page 1 of 2')).toBeVisible();
  expect(timelineCalls).toBe(2); // Reopening the same phone reuses its cached first page.
  await dialog.getByRole('button', { name: 'Close phone price history' }).click();
  await expect(dialog).toHaveCount(0);
});
