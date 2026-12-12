/**
 * The one page a visitor gets while the API is still starting.
 *
 * Tiny on purpose: it is the whole answer for that request, so it must arrive
 * fast and carry nothing it would have to fetch. It says the same thing in
 * Arabic and English, and asks the browser to try again by itself, because the
 * visitor who waits is the one we can still serve.
 *
 * The marker header travels with it (and with the API's own answer) so the
 * client can tell "the shop is booting" from "this call failed".
 */
export const STARTING_MARKER = 'x-dokkan-starting';
export const STARTING_RETRY_SECONDS = 5;

const PAGE = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="refresh" content="${STARTING_RETRY_SECONDS}" />
    <title>جاري تشغيل المتجر · The store is starting</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
        background: #0f1e1b;
        color: #f7f3ea;
        font-family: system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif;
      }
      .card {
        width: 100%;
        max-width: 460px;
        padding: 28px 24px;
        border: 1px solid #1f3733;
        border-radius: 16px;
        background: #12241f;
        text-align: center;
      }
      .name {
        color: #eaa634;
        font-size: 20px;
        font-weight: 800;
      }
      h1 {
        margin: 14px 0 8px;
        font-size: 20px;
      }
      p {
        margin: 0;
        color: #c9c3b6;
        font-size: 14px;
        line-height: 1.8;
      }
      a {
        display: inline-block;
        margin-top: 18px;
        padding: 10px 22px;
        border-radius: 999px;
        background: #eaa634;
        color: #0f1e1b;
        font-size: 14px;
        font-weight: 800;
        text-decoration: none;
      }
      .en {
        margin-top: 20px;
        padding-top: 20px;
        border-top: 1px solid #1f3733;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="name">دكان</div>
      <h1>جاري تشغيل المتجر</h1>
      <p>المتجر كان واقف شوية وبيصحى دلوقتي. الصفحة دي بتحاول تاني لوحدها كل ٥ ثواني.</p>
      <a href="/">حاول تاني الآن</a>
      <div class="en" lang="en" dir="ltr">
        <h1>The store is starting</h1>
        <p>The shop was idle and is waking up. This page tries again by itself every 5 seconds.</p>
        <a href="/">Try again now</a>
      </div>
    </main>
  </body>
</html>
`;

export function startupPage() {
  return PAGE;
}

/**
 * The same news for a call that expects JSON: the page's own reads must never
 * be handed a shop-shaped error they would draw as an empty shelf.
 */
export function startingAnswer() {
  return JSON.stringify({
    error: {
      code: 'API_STARTING',
      message: 'The store is starting. Try again in a few seconds.',
    },
  });
}
