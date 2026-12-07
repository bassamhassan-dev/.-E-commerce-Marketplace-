import { Router } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';

/**
 * The API document, served by the API itself.
 *
 * Two routes: the JSON at `/docs/openapi.json`, and Swagger UI at `/docs`. Both
 * are mounted only when `config.docs.enabled` is true, so a deployment that has
 * not asked for them answers 404 like any other unknown path.
 */
export function createDocsRouter({ config, getDocument }) {
  const router = Router();

  // Swagger UI is the one page in this app that needs its own scripts and
  // styles, so it gets its own policy instead of loosening the API's.
  router.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          'default-src': ["'self'"],
          'base-uri': ["'none'"],
          'script-src': ["'self'", "'unsafe-inline'"],
          'style-src': ["'self'", "'unsafe-inline'"],
          'img-src': ["'self'", 'data:'],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
          'form-action': ["'none'"],
          'frame-ancestors': ["'none'"],
        },
      },
    }),
  );

  router.get('/openapi.json', (_req, res) => {
    res.json(getDocument());
  });

  router.use(
    '/',
    swaggerUi.serve,
    swaggerUi.setup(undefined, {
      customSiteTitle: 'Marketplace API',
      swaggerOptions: { url: `${config.apiPrefix}/docs/openapi.json` },
    }),
  );

  return router;
}
