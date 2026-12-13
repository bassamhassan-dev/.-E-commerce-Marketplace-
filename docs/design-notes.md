# Design notes

The decisions in this codebase that cost something, and what each one cost. This is a reference,
not a tutorial.

## Checkout is one transaction, and a replica set is required

A checkout writes stock movements, the parent order, one order per store and one shipment per store.
All of it commits together or none of it does, which is why the server refuses to start on a
standalone MongoDB. **Cost:** local setup needs a replica set, and there is an escape hatch
(`MONGODB_ALLOW_STANDALONE=true`) that trades that safety away.

## The idempotency key is required, not optional

A checkout without a key is a checkout that can create two orders from one cart. **Cost:** every
client has to send the header, including the test helpers.

## Money is an integer count of piasters

No floats anywhere in the money path, and no currency conversion. **Cost:** every display and every
import divides by 100 at the edge, which is where the Arabic-decimal import bug lived.

## The commission rate is frozen onto the order

A seller's rate has an effective date, and the rate in force at checkout is copied onto the order.
Changing the default rate never rewrites history. **Cost:** the rate lives in two places, the
seller record and the order.

## The ledger is double-entry and append-only

Every money movement is an entry, and a correction is a reversing entry rather than an edit.
**Cost:** more rows, and a reconciliation that has to be read instead of a balance updated in place.

## The parent order has no stored status

It is computed from its seller orders on every read, so it cannot contradict them. **Cost:** a small
aggregation on each order read.

## Payout account numbers are encrypted, and the key is mandatory

AES-256-GCM with a key the server requires at boot. There is no plaintext fallback. A seller sees
the last four digits; an admin sees the whole number. **Cost:** rotating the key makes existing
numbers unreadable.

## Admin routes ask for a permission, not a role

Each route declares what it needs (`admin.orders:read`), and the role-to-permission map is one file,
so a new role is one line. **Cost:** a permission written into the database by hand is ignored
unless it exists in the catalogue.

## Redis is a cache, never a dependency

The five storefront reads go through Upstash with a 30-second TTL and a 200ms deadline. Both values
or neither; without them every read is a query. **Cost:** anonymous readers only see catalogue
changes when the TTL runs out, so any admin save clears the prefix.

## The API document is generated from the routers

A test fails when a route has no document entry or a document entry has no route. **Cost:** an
endpoint cannot ship undocumented, and the document is closed in production by default.

## Email confirmation is required for sellers only

Every extra step before checkout costs orders, and cash on delivery does not need a verified inbox.
**Cost:** a buyer's email address is unproven.

## Cloudinary is optional at boot

Without its keys the API runs and the upload signature route answers `503
IMAGE_UPLOAD_UNAVAILABLE` instead of promising something it cannot do. **Cost:** a deployment can
look complete while no seller can upload a photo.

## A failed delivery does not restock the goods

The parcel is still with the courier. Stock comes back when it actually comes back. **Cost:** stock
reads lower than reality while a return is in transit.
