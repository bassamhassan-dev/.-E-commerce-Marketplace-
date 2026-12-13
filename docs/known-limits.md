# Known limits

What this build deliberately does not do yet, and what a deployment still has to solve.

## Payments

Cash on delivery is the only payment method. There is no card gateway, no automatic payout to
sellers, and no refund back through a payment provider; a return is recorded in the ledger and
settled with the seller outside the system.

## Operations

The rate limiter counts in process memory, so a second server instance would need a shared counter.
The demo host is a free instance that sleeps after 15 minutes idle, with a single instance and no
scheduled backups or uptime alerts.

## Seller applications

A rejected application is final. A request for more information can be resubmitted, but there is no
appeal path after a rejection.

## Search

Search normalises Arabic text and matches with escaped regular expressions. There is no text index
and no external search service, which is fine at catalogue sizes in the hundreds and not beyond.

## Configuration

Image uploads need the three Cloudinary values; without them sellers and admins cannot upload a
photo, and the seed's product photos are external URLs, so the catalogue still looks complete.
The API document is closed in production unless `DOCS_ENABLED=true`.

## Accounts

A buyer can place an order without confirming their email. Sellers must confirm before they can
apply to sell.
