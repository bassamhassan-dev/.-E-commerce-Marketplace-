import { expect, test } from '@playwright/test';

/**
 * The checkout summary, in a real browser, with a cart from two sellers.
 *
 * The summary is grouped by store, and a group is only useful if it says whose
 * lines it holds: with the store's name missing, every section showed the same
 * fallback and a buyer could not tell which shop was which. The API is answered
 * here rather than by a server, because what is under test is what the panel
 * says, not the pricing.
 */
const ADDRESS = {
  id: 'addr-1',
  isDefault: true,
  recipientName: 'بسام حسن',
  phone: '01012345678',
  governorate: 'alexandria',
  city: 'سيدي جابر',
  street: 'شارع الجيش ١٢',
};

const CATALOGUE = [
  {
    store: { id: 'store-1', name: 'متجر النور', slug: 'noor' },
    product: 'لمبة مكتب',
    price: 100_000,
  },
  {
    store: { id: 'store-2', name: 'دار الجمال', slug: 'beauty' },
    product: 'كريم مرطب',
    price: 50_000,
  },
];

const money = (amount) => ({ amount, currency: 'EGP' });

function cart() {
  return {
    items: CATALOGUE.map((row, index) => ({
      id: 'line-' + (index + 1),
      productId: 'product-' + (index + 1),
      variantId: 'variant-' + (index + 1),
      quantity: 1,
    })),
    summary: {
      itemCount: CATALOGUE.length,
      lineCount: CATALOGUE.length,
      storeCount: CATALOGUE.length,
      subtotal: money(150_000),
      hasProblems: false,
    },
  };
}

/** `named: false` answers the way the API did before the fix: a name of nulls. */
function quote({ named }) {
  return {
    governorate: 'alexandria',
    itemCount: CATALOGUE.length,
    subtotal: money(150_000),
    shippingTotal: money(10_000),
    taxMinor: money(0),
    discount: money(0),
    coupon: null,
    couponError: null,
    grandTotal: money(160_000),
    unavailable: [],
    stores: CATALOGUE.map((row, index) => ({
      store: {
        id: row.store.id,
        name: named ? row.store.name : { ar: null, en: null },
        slug: row.store.slug,
      },
      subtotal: money(row.price),
      shippingFee: money(5_000),
      deliveryDays: 3,
      items: [
        {
          productId: 'product-' + (index + 1),
          variantId: 'variant-' + (index + 1),
          name: { ar: row.product, en: row.product },
          quantity: 1,
          unitPrice: money(row.price),
          lineTotal: money(row.price),
        },
      ],
    })),
  };
}

async function stub(page) {
  const state = { named: true };

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const answer = (body, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (path.endsWith('/auth/refresh') || path.endsWith('/auth/me')) {
      return answer({
        data: {
          accessToken: 'test-token',
          expiresIn: 3600,
          user: {
            id: '64b000000000000000000002',
            name: 'بسام',
            email: 'buyer@example.com',
            role: 'customer',
          },
        },
      });
    }

    if (path.endsWith('/addresses')) return answer({ data: { addresses: [ADDRESS] } });
    if (path.endsWith('/governorates')) {
      return answer({
        data: {
          governorates: [{ code: 'alexandria', name: { ar: 'الإسكندرية', en: 'Alexandria' } }],
        },
      });
    }
    if (path.endsWith('/cart') && method === 'GET') return answer({ data: { cart: cart() } });

    if (path.endsWith('/orders/quote') && method === 'POST') {
      return answer({ data: { quote: quote(state) } });
    }

    return answer({ data: [], meta: { page: 1, pages: 0, total: 0 } });
  });

  return state;
}

test('every group in the summary carries the name of its store', async ({ page }) => {
  await stub(page);
  await page.goto('/checkout');

  const summary = page.locator('aside');
  await expect(summary.getByText('متجر النور')).toBeVisible();
  await expect(summary.getByText('دار الجمال')).toBeVisible();
  /* The fallback is the bare word "متجر", which is what every group said when
     the name was missing. */
  await expect(summary.getByText('متجر', { exact: true })).toHaveCount(0);

  /* Each name sits inside the group that holds that store's lines, not next to
     the other store's. */
  const first = summary.locator('div').filter({ hasText: 'متجر النور' }).last();
  await expect(first.getByText('لمبة مكتب')).toBeVisible();
  await expect(first.getByText('كريم مرطب')).toHaveCount(0);
});

/* Frames for the report: the panel as the API answered it before the fix, and
   after. Only written when SHOTS is set. */
for (const size of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]) {
  test(`frames at ${size.width}`, async ({ page }) => {
    test.skip(!process.env.SHOTS, 'screenshots are opt-in');

    await page.setViewportSize(size);
    const state = await stub(page);

    state.named = false;
    await page.goto('/checkout');
    const summary = page.locator('aside');
    await expect(summary.getByText('متجر', { exact: true }).first()).toBeVisible();
    await summary.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `/downloads/stores-${size.width}-1-before.png` });

    state.named = true;
    await page.reload();
    await expect(summary.getByText('متجر النور')).toBeVisible();
    await summary.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `/downloads/stores-${size.width}-2-after.png` });
  });
}
