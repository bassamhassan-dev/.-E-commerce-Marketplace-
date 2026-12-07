import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { quoteCouponSchema } from './coupon.validation.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeAppliedCoupon } from './coupon.serializer.js';

/**
 * What a signed-in buyer asks before paying: does this code work on my cart,
 * and what does it take off. It never spends a use.
 */
export function createCouponRouter({ service, cart }) {
  const router = Router();

  router.post('/quote', requireAuth, validate(quoteCouponSchema), async (req, res) => {
    const current = await cart.getCart({ user: req.user });
    const subtotalMinor = current.summary.subtotal;
    const { coupon, discountMinor } = await service.quote({
      code: req.body.code,
      userId: req.user.id,
      subtotalMinor,
    });

    return sendSuccess(res, {
      coupon: serializeAppliedCoupon({
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        discountMinor,
      }),
    });
  });

  return router;
}
