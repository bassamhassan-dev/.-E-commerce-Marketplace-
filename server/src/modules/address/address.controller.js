import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';

function serializeAddress(address) {
  return {
    id: String(address._id),
    label: address.label ?? null,
    recipientName: address.recipientName,
    phone: address.phone,
    governorate: address.governorate,
    city: address.city,
    street: address.street,
    building: address.building ?? null,
    floor: address.floor ?? null,
    apartment: address.apartment ?? null,
    notes: address.notes ?? null,
    isDefault: address.isDefault,
  };
}

export function createAddressController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const addresses = await service.list({ user: req.user });

      return sendSuccess(res, { addresses: addresses.map(serializeAddress) });
    }),

    create: asyncHandler(async (req, res) => {
      const address = await service.create({ user: req.user, data: req.body });

      return sendSuccess(res, { address: serializeAddress(address) }, { status: 201 });
    }),

    update: asyncHandler(async (req, res) => {
      const address = await service.update({
        user: req.user,
        addressId: req.params.id,
        data: req.body,
      });

      return sendSuccess(res, { address: serializeAddress(address) });
    }),

    remove: asyncHandler(async (req, res) => {
      const removed = await service.remove({ user: req.user, addressId: req.params.id });

      return sendSuccess(res, { address: removed });
    }),

    setDefault: asyncHandler(async (req, res) => {
      const address = await service.setDefault({ user: req.user, addressId: req.params.id });

      return sendSuccess(res, { address: serializeAddress(address) });
    }),
  };
}
