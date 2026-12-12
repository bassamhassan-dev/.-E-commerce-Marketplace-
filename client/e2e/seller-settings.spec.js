import { expect, test } from '@playwright/test';

/**
 * The seller's settings screen, in a real browser.
 *
 * Two things went wrong here. The panel is a surface of its own, and the only
 * toast host in the app lived in the storefront, so every "saved" and "did not
 * save" on this screen was raised into a store nothing in the panel was reading:
 * the seller saved a card and the screen said nothing at all. And the payout
 * card said an empty field keeps the account while the screen refused an empty
 * field, so a seller switching between a wallet and a bank had to retype a
 * number the screen was showing them the last four digits of.
 *
 * The API is answered here rather than by a server, because what is under test
 * is what the panel says and what it sends, not the ledger behind it.
 */
const SELLER = {
  id: '64b0000000000000000000aa',
  name: 'نور عبد الله',
  email: 'seller@example.com',
  role: 'seller',
};

const MASKED = '••••5432';

const STORE = {
  id: '64b0000000000000000000b1',
  name: 'متجر النور',
  description: 'كتب وقرطاسية',
  phone: '01012345678',
  shippingRates: { alexandria: 5000, cairo: 6500 },
  shippingDuration: { minDays: 1, maxDays: 3 },
  defaultShippingCompany: 'Aramex',
  shippingCompanies: [{ name: 'Aramex', trackingUrlPattern: 'https://aramex.com/{n}' }],
};

const APPLICATION = {
  id: '64b0000000000000000000c1',
  status: 'approved',
  payoutMethod: {
    type: 'wallet',
    accountName: 'نور عبد الله',
    accountNumber: null,
    accountNumberMasked: MASKED,
  },
};

const GOVERNORATES = [
  { slug: 'alexandria', name: { ar: 'الإسكندرية', en: 'Alexandria' } },
  { slug: 'cairo', name: { ar: 'القاهرة', en: 'Cairo' } },
];

const ok = (data) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ data }),
});

/** Signs the browser in as the seller before the app boots, then answers the API. */
async function stub(page, { payoutPatch } = {}) {
  await page.addInitScript(
    ({ seller }) => {
      window.localStorage.setItem(
        'dokkan-session-v1',
        JSON.stringify({ accessToken: 'test-token', expiresIn: 3600, user: seller }),
      );
    },
    { seller: SELLER },
  );

  const sent = [];

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (path === '/api/v1/auth/me') return route.fulfill(ok({ user: SELLER }));
    if (path === '/api/v1/governorates') return route.fulfill(ok({ governorates: GOVERNORATES }));
    if (path === '/api/v1/seller/application' && method === 'GET') {
      return route.fulfill(ok({ store: STORE, application: APPLICATION }));
    }
    if (path === '/api/v1/seller/application' && method === 'PATCH') {
      const body = request.postDataJSON();
      sent.push(body);
      if (payoutPatch) return route.fulfill(payoutPatch(body));
      return route.fulfill(ok({ store: STORE, application: APPLICATION }));
    }
    if (path === '/api/v1/seller/store' && method === 'PATCH') {
      return route.fulfill(ok({ store: { ...STORE, ...request.postDataJSON() } }));
    }
    if (path.startsWith('/api/v1/')) return route.fulfill(ok({}));

    return route.continue();
  });

  return sent;
}

const TOAST = (page) => page.getByRole('status');

/* The screen has a second select (the courier a parcel ships with by default),
   so the payout card is the scope, not the page. */
const payoutCard = (page) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: 'حساب التحصيل' }) });

test('saving the shop details says so, on the panel itself', async ({ page }) => {
  await stub(page);
  await page.goto('/seller/settings');

  await expect(page.getByRole('heading', { name: 'بيانات المتجر' })).toBeVisible();
  await expect(TOAST(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'احفظ البيانات' }).click();

  await expect(TOAST(page)).toContainText('بيانات المتجر اتحدثت.');
});

test('a save the server refuses says so too, instead of failing silently', async ({ page }) => {
  await stub(page, {
    payoutPatch: () => ({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'رقم الحساب لازم يبقى ٦ أرقام على الأقل.',
          details: [{ field: 'payoutMethod.accountNumber', message: 'Too short' }],
        },
      }),
    }),
  });
  await page.goto('/seller/settings');

  await page.getByRole('button', { name: 'احفظ الحساب' }).click();

  await expect(TOAST(page)).toContainText('رقم الحساب لازم يبقى ٦ أرقام على الأقل.');
});

test('the empty field keeps the number, and the request leaves the number out', async ({
  page,
}) => {
  const sent = await stub(page);
  await page.goto('/seller/settings');

  const number = page.getByPlaceholder(MASKED);
  await expect(number).toHaveValue('');
  await expect(page.getByText('المسجل حالياً ' + MASKED)).toBeVisible();

  await page.getByRole('button', { name: 'احفظ الحساب' }).click();

  await expect(TOAST(page)).toContainText('حساب التحصيل اتحدث.');
  expect(sent).toHaveLength(1);
  expect(sent[0].payoutMethod).toEqual({ type: 'wallet', accountName: 'نور عبد الله' });
  expect('accountNumber' in sent[0].payoutMethod).toBe(false);
});

test('a change of account type with the field empty asks for the number', async ({ page }) => {
  const sent = await stub(page);
  await page.goto('/seller/settings');

  await payoutCard(page).getByRole('combobox').selectOption('bank');
  await page.getByRole('button', { name: 'احفظ الحساب' }).click();

  await expect(TOAST(page)).toContainText('غيّرت نوع الحساب: اكتب رقم الحساب الجديد.');
  expect(sent).toHaveLength(0);
});

test('a new number is sent when one is typed', async ({ page }) => {
  const sent = await stub(page);
  await page.goto('/seller/settings');

  await payoutCard(page).getByRole('combobox').selectOption('bank');
  await page.getByPlaceholder(MASKED).fill('1234567890123');
  await page.getByRole('button', { name: 'احفظ الحساب' }).click();

  await expect(TOAST(page)).toContainText('حساب التحصيل اتحدث.');
  expect(sent[0].payoutMethod).toEqual({
    type: 'bank',
    accountName: 'نور عبد الله',
    accountNumber: '1234567890123',
  });
});

/* Frames for the report: the panel's own toast after a save, the toast after a
   refusal, and the payout card empty and filled. Only written when SHOTS is
   set, so an ordinary run leaves nothing behind. */
for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`frames at ${size.width}`, async ({ page }) => {
    test.skip(!process.env.SHOTS, 'screenshots are opt-in');

    await page.setViewportSize(size);
    await stub(page);
    await page.goto('/seller/settings');
    await expect(page.getByRole('heading', { name: 'حساب التحصيل' })).toBeVisible();
    await page.waitForTimeout(300);

    await page.screenshot({ path: `/downloads/seller-toast-${size.width}-1-screen.png` });

    await page.getByRole('button', { name: 'احفظ البيانات' }).click();
    await expect(TOAST(page)).toContainText('بيانات المتجر اتحدثت.');
    await page.waitForTimeout(250);
    await page.screenshot({ path: `/downloads/seller-toast-${size.width}-2-saved.png` });

    const payout = page.getByRole('heading', { name: 'حساب التحصيل' });
    await payout.scrollIntoViewIfNeeded();
    await page.waitForTimeout(2700);
    await page.screenshot({ path: `/downloads/seller-toast-${size.width}-3-payout-empty.png` });

    await page.getByPlaceholder(MASKED).fill('01098765432');
    await page.waitForTimeout(200);
    await page.screenshot({ path: `/downloads/seller-toast-${size.width}-4-payout-filled.png` });

    await payoutCard(page).getByRole('combobox').selectOption('bank');
    await page.getByPlaceholder(MASKED).fill('');
    await page.getByRole('button', { name: 'احفظ الحساب' }).click();
    await expect(TOAST(page)).toContainText('غيّرت نوع الحساب: اكتب رقم الحساب الجديد.');
    await page.waitForTimeout(250);
    await page.screenshot({ path: `/downloads/seller-toast-${size.width}-5-refused.png` });
  });
}
