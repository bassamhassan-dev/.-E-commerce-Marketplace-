import { expect, test } from '@playwright/test';

/**
 * The add-to-cart button, in a real browser.
 *
 * A shopper who cannot tell whether the first tap registered taps again, and
 * that second tap used to add the same thing twice. The button is now one
 * control in two states: "add", then "in the cart", and the tap after that is
 * the undo. The API is answered here rather than by a server, because what is
 * under test is the button and the cart it reads, not the catalogue.
 */
const CATEGORIES = [
  {
    id: '64b000000000000000000001',
    name: { ar: 'المنزل', en: 'Home' },
    slug: 'home',
    children: [],
  },
];

const LAMP = {
  id: '64b000000000000000000009',
  slug: 'lamp',
  name: { ar: 'لمبة مكتب', en: 'Desk lamp' },
  description: { ar: 'لمبة مكتب بضوء دافئ، وشاحن USB.', en: 'A desk lamp with warm light.' },
  categoryId: '64b000000000000000000001',
  images: [{ url: '/seed/abstract-painted_O2UV4BLNFD.jpg' }],
  inStock: true,
  variants: [
    {
      id: '64b000000000000000000010',
      sku: 'LAMP-1',
      attributes: { color: 'أسود' },
      price: 120_000,
      inStock: true,
      isActive: true,
    },
  ],
  store: { name: 'متجر النور', slug: 'noor' },
};

const WALL_LAMP = {
  id: '64b000000000000000000019',
  slug: 'wall-lamp',
  name: { ar: 'لمبة حائط', en: 'Wall lamp' },
  description: { ar: 'لمبة حائط نحاسية.', en: 'A brass wall lamp.' },
  categoryId: '64b000000000000000000001',
  images: [{ url: '/seed/alcohol-cocktail_NEKGIFYCL4.jpg' }],
  inStock: true,
  variants: [
    {
      id: '64b000000000000000000020',
      sku: 'WALL-1',
      attributes: { color: 'نحاسي' },
      price: 90_000,
      inStock: true,
      isActive: true,
    },
  ],
  store: { name: 'متجر النور', slug: 'noor' },
};

const PRODUCTS = [LAMP, WALL_LAMP];
const byId = new Map(PRODUCTS.map((product) => [product.id, product]));

function emptyCart() {
  return {
    items: [],
    summary: {
      itemCount: 0,
      lineCount: 0,
      storeCount: 0,
      subtotal: { amount: 0, currency: 'EGP' },
      hasProblems: false,
    },
  };
}

function cartWithLine(product, variantId) {
  const variant = product.variants.find((entry) => entry.id === variantId) ?? product.variants[0];
  const price = { amount: variant.price, currency: 'EGP' };

  return {
    items: [
      {
        id: '64b0000000000000000000' + product.id.slice(-2),
        productId: product.id,
        variantId: variant.id,
        store: { id: '64b000000000000000000012', name: 'متجر النور', slug: 'noor' },
        name: product.name,
        slug: product.slug,
        image: product.images[0].url,
        sku: variant.sku,
        attributes: variant.attributes,
        unitPrice: price,
        quantity: 1,
        lineTotal: price,
        stockLeft: 5,
        sellable: true,
        problem: null,
      },
    ],
    summary: {
      itemCount: 1,
      lineCount: 1,
      storeCount: 1,
      subtotal: price,
      hasProblems: false,
    },
  };
}

/** A buyer signed in, a catalogue of two, and a cart the mock actually keeps. */
async function stub(page, { postDelayMs = 0 } = {}) {
  let cart = emptyCart();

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

    if (path.endsWith('/categories')) return answer({ data: CATEGORIES });

    if (path.endsWith('/cart') && method === 'GET') return answer({ data: { cart } });

    if (path.endsWith('/cart/items') && method === 'POST') {
      /* A slow answer is what makes two taps overlap, which is the case the
         double-tap test is about. */
      if (postDelayMs) await new Promise((done) => setTimeout(done, postDelayMs));

      const body = JSON.parse(request.postData() || '{}');
      const product = byId.get(body.productId);
      cart = cartWithLine(product, body.variantId);

      return answer({ data: { cart } }, 201);
    }

    if (path.includes('/cart/items/') && method === 'DELETE') {
      cart = emptyCart();
      return answer({ data: { cart } });
    }

    const slug = path.split('/products/')[1];
    if (slug) {
      const product = PRODUCTS.find((entry) => entry.slug === slug);
      if (product) return answer({ data: { product } });
    }

    if (path.endsWith('/products')) {
      return answer({ data: PRODUCTS, meta: { page: 1, pages: 1, total: PRODUCTS.length } });
    }

    return answer({ data: [], meta: { page: 1, pages: 0, total: 0 } });
  });
}

const ADD = 'أضف إلى العربة';

test('the button turns into the cart, and the tap after that takes it back out', async ({
  page,
}) => {
  await stub(page);
  await page.goto('/product/lamp');

  const add = page.getByRole('button', { name: ADD }).first();
  await expect(add).toBeVisible();
  await expect(add).toHaveAttribute('aria-pressed', 'false');

  await add.click();

  const inCart = page.getByRole('button', { name: 'إزالة لمبة مكتب من العربة' }).first();
  await expect(inCart).toBeVisible();
  await expect(inCart).toHaveAttribute('aria-pressed', 'true');
  await expect(inCart).toContainText('في العربة');
  await expect(page.getByText('أُضيف إلى العربة: لمبة مكتب').first()).toBeVisible();

  await inCart.click();

  await expect(page.getByRole('button', { name: ADD }).first()).toBeVisible();
  await expect(page.getByText('اتشالت من العربة: لمبة مكتب').first()).toBeVisible();
});

test('a card on the grid carries the same two states', async ({ page }) => {
  await stub(page);
  await page.goto('/product/lamp');

  const card = page.locator('article').filter({ hasText: 'لمبة حائط' }).first();
  await expect(card).toBeVisible();

  const add = card.getByRole('button', { name: ADD });
  await expect(add).toHaveAttribute('aria-pressed', 'false');

  await add.click();

  const inCart = card.getByRole('button', { name: 'إزالة لمبة حائط من العربة' });
  await expect(inCart).toBeVisible();
  await expect(inCart).toContainText('في العربة');

  await inCart.click();

  await expect(card.getByRole('button', { name: ADD })).toBeVisible();
});

test('two taps in the same tick send one add, not two', async ({ page }) => {
  await stub(page, { postDelayMs: 400 });

  let posts = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/cart/items')) posts += 1;
  });

  await page.goto('/product/lamp');

  /* Both taps in one tick, before React has re-rendered: this is the pair that
     used to arrive at the API together. */
  await page
    .getByRole('button', { name: ADD })
    .first()
    .evaluate((node) => {
      node.click();
      node.click();
    });

  await expect(
    page.getByRole('button', { name: 'إزالة لمبة مكتب من العربة' }).first(),
  ).toBeVisible();
  expect(posts).toBe(1);
});

/* Frames for the report: the product button and a card, before the add, after
   it, and after the undo. Only written when SHOTS is set, so an ordinary run
   leaves nothing behind. */
for (const size of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]) {
  test(`frames at ${size.width}`, async ({ page }) => {
    test.skip(!process.env.SHOTS, 'screenshots are opt-in');

    await page.setViewportSize(size);
    await stub(page);
    await page.goto('/product/lamp');

    const add = page.getByRole('button', { name: ADD }).first();
    await add.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `/downloads/cart-${size.width}-1-before.png` });

    await add.click();
    const inCart = page.getByRole('button', { name: 'إزالة لمبة مكتب من العربة' }).first();
    await expect(inCart).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: `/downloads/cart-${size.width}-2-in-cart.png` });

    await inCart.click();
    await expect(page.getByRole('button', { name: ADD }).first()).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: `/downloads/cart-${size.width}-3-removed.png` });

    const card = page.locator('article').filter({ hasText: 'لمبة حائط' }).first();
    await card.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `/downloads/cart-${size.width}-4-card-before.png` });

    await card.getByRole('button', { name: ADD }).click();
    await expect(card.getByRole('button', { name: 'إزالة لمبة حائط من العربة' })).toBeVisible();
    /* The toast covers the card it just confirmed: let it go before the frame. */
    await page.waitForTimeout(2600);
    await card.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: `/downloads/cart-${size.width}-5-card-in-cart.png` });
  });
}
