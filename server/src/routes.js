import { Router } from 'express';

/**
 * Everything under the API prefix lives here.
 * Modules are mounted one line each, so the surface stays readable.
 */
export function createRoutes({ rateLimiters, services }) {
  const router = Router();

  router.get('/', (req, res) => {
    res.json({ data: { name: 'marketplace-api', status: 'ok' } });
  });

  // S1 mounts /auth here.
  void rateLimiters;
  void services;

  return router;
}
