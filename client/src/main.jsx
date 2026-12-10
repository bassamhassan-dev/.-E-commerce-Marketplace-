import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';

import './index.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { queryClient } from './lib/query';
import { useLanguage } from './stores/language';

/**
 * The language change remounts the page tree.
 *
 * `nameOf` and the other helpers that read a {ar, en} value are plain functions,
 * so they cannot subscribe to the store themselves. A remount is the smallest
 * honest answer: every read after a switch happens in the new language, and the
 * rows the page needs are already in the query cache, so nothing is asked for
 * twice.
 */
function Root() {
  const lang = useLanguage((state) => state.lang);

  return <App key={lang} />;
}

/**
 * The Latin faces arrive after the first paint.
 *
 * Cairo's Latin subset and Archivo together are 133KB, fetched for the few
 * Latin characters a page shows above the fold, and they were competing with
 * the bundle and the first shelf for a phone's bandwidth. The Arabic faces the
 * first screen actually draws are in the entry stylesheet; these load once the
 * page has painted and swap in.
 */
function loadLatinFaces() {
  import('./styles/fonts-latin.css');
}

if (document.readyState === 'complete') loadLatinFaces();
else window.addEventListener('load', loadLatinFaces, { once: true });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfirmProvider>
        <AuthProvider>
          <CartProvider>
            <Root />
          </CartProvider>
        </AuthProvider>
      </ConfirmProvider>
    </QueryClientProvider>
  </StrictMode>,
);
