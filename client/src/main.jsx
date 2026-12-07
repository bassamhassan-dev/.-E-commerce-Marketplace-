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
