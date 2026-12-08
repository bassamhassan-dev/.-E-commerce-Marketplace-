import { expect, test } from '@playwright/test';

/**
 * البحث بالصورة, in a real browser.
 *
 * The API is answered here rather than by a server: the question this test asks
 * is what the page does with an answer, including the answer that matters most
 * today, which is that the writing service is not configured.
 */
const CATEGORIES = [
  { id: '64b000000000000000000001', name: { ar: 'إلكترونيات', en: 'Electronics' }, slug: 'electronics', children: [] },
];

async function stub(page, photoAnswer) {
  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();

    if (url.includes('/search/by-image')) {
      return route.fulfill({
        status: photoAnswer.status,
        contentType: 'application/json',
        body: JSON.stringify(photoAnswer.body),
      });
    }
    if (url.includes('/categories')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: CATEGORIES }) });
    }

    // Everything else the homepage asks for: an empty, valid answer, so the page
    // renders without a catalogue and the header is what is under test.
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { page: 1, pages: 0, total: 0 } }),
    });
  });
}

test('the photo search says it is down and hands the shopper the text search', async ({ page }) => {
  await stub(page, {
    status: 503,
    body: { error: { code: 'AI_UNAVAILABLE', message: 'no key' } },
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'ابحث بالصورة' }).click();

  await expect(page.getByRole('dialog')).toBeVisible();
  await page.setInputFiles('input[type="file"]', 'e2e/fixtures/photo.jpg');

  await expect(page.getByText('البحث بالصورة مش متاح دلوقتي')).toBeVisible();
  await expect(page.getByRole('button', { name: /ابحث بالكلمة/ })).toBeVisible();
});

test('a result carries the similarity the server computed', async ({ page }) => {
  await stub(page, {
    status: 200,
    body: {
      data: {
        described: { type: 'كاميرا', colors: ['فضي'], material: 'معدن', style: 'كلاسيك', keywords: [] },
        results: [
          {
            similarity: 91,
            product: {
              id: '64b000000000000000000009',
              slug: 'rangefinder-camera',
              name: { ar: 'كاميرا رينج فايندر', en: 'Rangefinder camera' },
              description: { ar: 'كاميرا', en: 'Camera' },
              categoryId: '64b000000000000000000001',
              images: [],
              inStock: true,
              variants: [{ price: 780000 }],
            },
          },
        ],
      },
    },
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'ابحث بالصورة' }).click();
  await page.setInputFiles('input[type="file"]', 'e2e/fixtures/photo.jpg');

  await expect(page.getByText('٩١٪ تشابه')).toBeVisible();
  await expect(page.getByRole('link', { name: /كاميرا رينج فايندر/ }).first()).toBeVisible();
});
