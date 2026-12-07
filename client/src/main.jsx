import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';

import './index.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { queryClient } from './lib/query';
import { CartProvider } from './context/CartContext';
import { ConfirmProvider } from './context/ConfirmContext';

createRoot(document.getElementById('root')).render(
  <StrictMode>
      <QueryClientProvider client={queryClient}>
      <ConfirmProvider>
        <AuthProvider>
          <CartProvider>
            <App />
          </CartProvider>
        </AuthProvider>
        </ConfirmProvider>
    </QueryClientProvider>
  </StrictMode>,
);
