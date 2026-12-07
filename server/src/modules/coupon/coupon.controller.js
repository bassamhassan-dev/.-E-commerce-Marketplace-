import { sendSuccess } from '../../shared/utils/response.js';
import { serializeCoupon } from './coupon.serializer.js';

export function createCouponController({ service }) {
  return {
    async create(req, res) {
      const coupon = await service.create(req.body, req.user);

      return sendSuccess(res, { coupon: serializeCoupon(coupon) }, { status: 201 });
    },

    async update(req, res) {
      const coupon = await service.update(req.params.id, req.body);

      return sendSuccess(res, { coupon: serializeCoupon(coupon) });
    },

    async setActive(req, res) {
      const coupon = await service.setActive(req.params.id, req.body.active);

      return sendSuccess(res, { coupon: serializeCoupon(coupon) });
    },

    async list(req, res) {
      const { rows, total, page, limit } = await service.list(req.query);

      return sendSuccess(res, {
        coupons: rows.map(serializeCoupon),
        total,
        page,
        limit,
      });
    },
  };
}
