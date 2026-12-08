import { createHash } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';

/**
 * Images live on Cloudinary, but the API never touches the bytes: it signs a
 * direct upload for the browser and stores the returned public id and URL.
 *
 * Cloudinary is optional at boot so the rest of the API can run without
 * credentials (tests, a fresh clone). When it is not configured, the signing
 * endpoint answers 503 instead of pretending, and nothing half-works.
 */
const MISSING_CLOUDINARY_SETTINGS = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

export function createImageStorage({ config, logger }) {
  const settings = config.cloudinary;
  const enabled = Boolean(settings?.cloudName && settings?.apiKey && settings?.apiSecret);

  function sign(params) {
    const toSign = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');

    return createHash('sha1').update(`${toSign}${settings.apiSecret}`).digest('hex');
  }

  function signUpload({ folder }) {
    if (!enabled) {
      throw new AppError(
        'IMAGE_UPLOAD_UNAVAILABLE',
        'Image uploads are not configured on this server: set CLOUDINARY_CLOUD_NAME, ' +
          'CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in server/.env, then restart the API',
        {
          // Nothing secret here: it is the name of a setting that is missing,
          // and the person looking at the screen is the one who can add it.
          expose: true,
          details: MISSING_CLOUDINARY_SETTINGS.map((name) => ({
            field: name,
            message: 'not set',
          })),
        },
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const params = { folder, timestamp };

    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${settings.cloudName}/image/upload`,
      fields: {
        api_key: settings.apiKey,
        timestamp,
        folder,
        signature: sign(params),
      },
      expiresInSeconds: 600,
    };
  }

  /** Best effort: a product is saved even if Cloudinary cannot drop the file. */
  async function destroy(publicId) {
    if (!enabled || !publicId) return { deleted: false, reason: 'not_configured' };

    const timestamp = Math.floor(Date.now() / 1000);

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${settings.cloudName}/image/destroy`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            public_id: publicId,
            api_key: settings.apiKey,
            timestamp: String(timestamp),
            signature: sign({ public_id: publicId, timestamp }),
          }),
        },
      );

      const body = await response.json().catch(() => ({}));

      // Cloudinary says "not found" for an asset that is already gone, which is
      // the outcome the caller wanted, not a failure.
      if (body.result === 'not found') return { deleted: true, alreadyGone: true };

      if (!response.ok || body.result !== 'ok') {
        logger.warn({ publicId, status: response.status }, 'cloudinary refused to delete an image');
        return { deleted: false, reason: 'refused' };
      }

      return { deleted: true };
    } catch (error) {
      logger.warn({ err: error, publicId }, 'cloudinary image delete failed');
      return { deleted: false, reason: 'unreachable' };
    }
  }

  return { enabled, signUpload, destroy };
}
