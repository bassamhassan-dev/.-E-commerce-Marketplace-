/**
 * The chart of accounts. Five accounts, because the platform never holds the
 * buyer's money (OPEN-01): the courier collects, the courier pays the seller,
 * and the platform only ever owns a receivable on the seller.
 *
 *   cod_in_transit         asset     cash the courier collected, not yet with the seller
 *   seller_payable         liability what the courier chain owes the seller
 *   commission_receivable  asset     what the seller owes the platform
 *   commission_revenue     revenue   the platform's income
 *   platform_cash          asset     money the platform actually received
 *
 * Adding an account means adding it here first: an entry naming an account
 * that is not in this list is refused.
 */
export const LEDGER_ACCOUNT = Object.freeze({
  COD_IN_TRANSIT: 'cod_in_transit',
  SELLER_PAYABLE: 'seller_payable',
  COMMISSION_RECEIVABLE: 'commission_receivable',
  COMMISSION_REVENUE: 'commission_revenue',
  PLATFORM_CASH: 'platform_cash',
});

export const LEDGER_ACCOUNT_VALUES = Object.freeze(Object.values(LEDGER_ACCOUNT));

export const LEDGER_ACCOUNTS = Object.freeze({
  [LEDGER_ACCOUNT.COD_IN_TRANSIT]: {
    type: 'asset',
    normalSide: 'debit',
    name: { ar: 'نقد التحصيل في الطريق', en: 'COD in transit' },
  },
  [LEDGER_ACCOUNT.SELLER_PAYABLE]: {
    type: 'liability',
    normalSide: 'credit',
    name: { ar: 'مستحق للبائع', en: 'Payable to seller' },
  },
  [LEDGER_ACCOUNT.COMMISSION_RECEIVABLE]: {
    type: 'asset',
    normalSide: 'debit',
    name: { ar: 'عمولة مستحقة على البائع', en: 'Commission receivable' },
  },
  [LEDGER_ACCOUNT.COMMISSION_REVENUE]: {
    type: 'revenue',
    normalSide: 'credit',
    name: { ar: 'إيراد العمولة', en: 'Commission revenue' },
  },
  [LEDGER_ACCOUNT.PLATFORM_CASH]: {
    type: 'asset',
    normalSide: 'debit',
    name: { ar: 'نقد المنصة', en: 'Platform cash' },
  },
});

export const LEDGER_ENTRY_TYPE = Object.freeze({
  COD_COLLECTION: 'cod_collection',
  COD_REMITTANCE: 'cod_remittance',
  COMMISSION: 'commission',
  COMMISSION_PAYMENT: 'commission_payment',
  REVERSAL: 'reversal',
});

export const LEDGER_ENTRY_TYPE_VALUES = Object.freeze(Object.values(LEDGER_ENTRY_TYPE));
