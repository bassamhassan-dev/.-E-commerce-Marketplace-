/**
 * Google Identity Services, loaded on demand.
 *
 * One copy for the whole app: the sign-in page asks Google who the visitor is,
 * and the account screens ask the same question to bind that Google identity to
 * the account that is already signed in. Without a client id the caller gets an
 * empty string and explains itself instead of failing.
 */
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

/**
 * Google Identity Services, loaded on demand. Only reached when a client id is
 * configured; without one the button explains itself instead of failing.
 */
export function promptGoogle(clientId) {
  return new Promise((resolve, reject) => {
    const start = () => {
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => resolve(response.credential || null),
        });
        window.google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed && notification.isNotDisplayed()) resolve(null);
          if (notification.isSkippedMoment && notification.isSkippedMoment()) resolve(null);
        });
      } catch (error) {
        reject(error);
      }
    };

    if (window.google && window.google.accounts) {
      start();
      return;
    }

    const existing = document.querySelector('script[data-google-identity]');
    if (existing) {
      existing.addEventListener('load', start, { once: true });
      existing.addEventListener('error', () => reject(new Error('google script failed')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleIdentity = 'true';
    script.addEventListener('load', start, { once: true });
    script.addEventListener('error', () => reject(new Error('google script failed')), {
      once: true,
    });
    document.head.appendChild(script);
  });
}
