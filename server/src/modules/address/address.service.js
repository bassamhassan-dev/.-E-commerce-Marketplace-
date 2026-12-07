import { AppError } from '../../shared/errors/app-error.js';
import { MAX_ADDRESSES_PER_CUSTOMER, Address } from './address.model.js';

const EDITABLE_FIELDS = [
  'label',
  'recipientName',
  'phone',
  'governorate',
  'city',
  'street',
  'building',
  'floor',
  'apartment',
  'notes',
];

function pick(source) {
  return Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => source[field] !== undefined).map((field) => [
      field,
      source[field],
    ]),
  );
}

export function createAddressService() {
  function customerId(user) {
    return user?.id ?? user?._id;
  }

  async function list({ user }) {
    return Address.find({ customer: customerId(user) }).sort({ isDefault: -1, createdAt: -1 });
  }

  /** An address that belongs to someone else does not exist, for the same reason a store does not. */
  async function findMine({ user, addressId }) {
    const address = await Address.findOne({ _id: addressId, customer: customerId(user) });
    if (!address) throw new AppError('NOT_FOUND', 'Address not found');

    return address;
  }

  async function makeDefault({ customer, addressId }) {
    await Address.updateMany(
      { customer, _id: { $ne: addressId }, isDefault: true },
      { $set: { isDefault: false } },
    );
    await Address.updateOne({ _id: addressId }, { $set: { isDefault: true } });
  }

  async function create({ user, data }) {
    const customer = customerId(user);
    const count = await Address.countDocuments({ customer });

    if (count >= MAX_ADDRESSES_PER_CUSTOMER) {
      throw new AppError(
        'ADDRESS_LIMIT_REACHED',
        `You can save up to ${MAX_ADDRESSES_PER_CUSTOMER} addresses`,
      );
    }

    // The first address is the default, otherwise a customer with one address
    // would still have to tick a box.
    const isDefault = data.isDefault === true || count === 0;
    const address = await Address.create({ ...pick(data), customer, isDefault });

    if (isDefault) await makeDefault({ customer, addressId: address._id });

    return findMine({ user, addressId: address._id });
  }

  async function update({ user, addressId, data }) {
    const address = await findMine({ user, addressId });
    const changes = pick(data);

    if (data.isDefault === true) changes.isDefault = true;
    if (data.isDefault === false) changes.isDefault = false;

    Object.assign(address, changes);
    await address.save();

    if (changes.isDefault === true) {
      await makeDefault({ customer: address.customer, addressId: address._id });
    }

    return findMine({ user, addressId });
  }

  async function remove({ user, addressId }) {
    const address = await findMine({ user, addressId });
    const wasDefault = address.isDefault;

    await address.deleteOne();

    if (wasDefault) {
      const next = await Address.findOne({ customer: address.customer }).sort({ createdAt: 1 });
      if (next) await makeDefault({ customer: address.customer, addressId: next._id });
    }

    return { id: String(address._id) };
  }

  async function setDefault({ user, addressId }) {
    const address = await findMine({ user, addressId });
    await makeDefault({ customer: address.customer, addressId: address._id });

    return findMine({ user, addressId });
  }

  return { list, findMine, create, update, remove, setDefault };
}
