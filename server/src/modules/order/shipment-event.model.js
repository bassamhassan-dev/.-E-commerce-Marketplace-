import mongoose from 'mongoose';

import { TRACKING_STATUS_VALUES } from './tracking.states.js';

export const TRACKING_SOURCE_VALUES = Object.freeze(['seller', 'admin', 'courier']);

/**
 * The parcel's history, one row per thing the courier did, append-only for the
 * same reason the ledger is: what happened to a parcel is a fact, and a wrong
 * row is corrected by recording the next one, not by editing the past.
 */
const shipmentEventSchema = new mongoose.Schema(
  {
    shipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
      required: true,
      index: true,
    },
    sellerOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerOrder',
      required: true,
      index: true,
    },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', index: true },
    status: { type: String, enum: TRACKING_STATUS_VALUES, required: true },
    note: { type: String, trim: true, maxlength: 300 },
    location: { type: String, trim: true, maxlength: 120 },
    // Who told us: a person reading the courier's page, or the courier itself
    // once an adapter writes these rows. Never inferred.
    source: { type: String, enum: TRACKING_SOURCE_VALUES, required: true, default: 'seller' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorRole: { type: String },
    // When the courier says it happened, which is not when we were told.
    occurredAt: { type: Date, required: true, default: () => new Date() },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

shipmentEventSchema.index({ shipment: 1, occurredAt: -1 });

function refuseChange() {
  throw new Error('shipmentEvents are append-only: record the next event instead');
}

for (const operation of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
  'replaceOne',
]) {
  shipmentEventSchema.pre(operation, refuseChange);
}

export const ShipmentEvent =
  mongoose.models.ShipmentEvent ?? mongoose.model('ShipmentEvent', shipmentEventSchema);
