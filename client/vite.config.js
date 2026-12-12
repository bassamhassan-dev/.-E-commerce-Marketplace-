import { createHash } from 'node:crypto';

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The page's own Content-Security-Policy, written to the built HTML.
 *
 * It names exactly what the app loads: its own bundle and styles, the inline
 * scripts in index.html (each by hash, so editing one means this file recomputes
 * it), Google's sign-in script and frame, Cloudinary photos, and the API.
 * `style-src` has to allow inline styles because the components set style
 * attributes at runtime.
 */
function contentSecurityPolicy() {
  return {
    name: 'dokkan-csp',
    transformIndexHtml(html) {
      // Every inline script, not the first one: index.html holds three (theme,
      // language, and the first-screen reads), and a policy that names one hash
      // blocks the other two silently.
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        (match) => `'sha256-${createHash('sha256').update(match[1]).digest('base64')}'`,
      );
      const api = new URL(process.env.VITE_API_URL || 'http://localhost:4000').origin;
      // The chat socket is a different scheme on the same host and port, and a
      // policy that allows https does not allow wss.
      const socket = api.replace(/^http/, 'ws');

      const policy = [
        "default-src 'self'",
        `script-src 'self' ${hashes.join(' ')} https://accounts.google.com`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: https://res.cloudinary.com",
        "font-src 'self' data:",
        // A photo goes from the browser straight to Cloudinary, which is a
        // connection of its own and is not covered by the API's origin.
        `connect-src 'self' ${api} ${socket} https://api.cloudinary.com https://accounts.google.com`,
        'frame-src https://accounts.google.com',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ');

      return html.replace(
        '</head>',
        `  <meta http-equiv="Content-Security-Policy" content="${policy}" />\n  </head>`,
      );
    },
  };
}

/** The client is a separate app from `server/`, so it runs on its own port. */
export default defineConfig({
  // The client's own tests: jsdom, the real components, and the same aliases the
  // app uses. Playwright is for the browser; this is for what a component
  // decides, which is where the copy and the money formatting live.
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    include: ['src/**/*.test.{js,jsx}'],
    css: false,
  },
  plugins: [react(), tailwindcss(), contentSecurityPolicy()],
  server: { port: 5173, strictPort: false },
  preview: { port: 4173 },
});
