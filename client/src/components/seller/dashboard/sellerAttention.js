import { ClipboardCheck, PackageX, RotateCcw, TriangleAlert, Truck } from 'lucide-react';

import { arabicCount, formatCount, formatMoney } from '../../../lib/format';

/**
 * What is waiting on the shop owner, in the order it costs them money.
 *
 * The strip is the first thing on the screen because a seller opens the panel
 * with a question, not with curiosity: what has to happen today for the shop to
 * keep moving. Approvals come first because a customer is waiting, then orders
 * that are ready to leave, then stock that is selling nothing.
 */
export function sellerAttention(dashboard) {
  const { overview, catalog } = dashboard;
  const { money } = overview;
  const { needsAction } = overview.orders;
  const items = [];

  if (needsAction.toConfirm > 0) {
    items.push({
      key: 'confirm',
      Icon: ClipboardCheck,
      tone: 'gold',
      count: formatCount(needsAction.toConfirm),
      title: arabicCount(needsAction.toConfirm, {
        one: 'طلب مستني تأكيدك',
        two: 'طلبين مستنيين تأكيدك',
        few: 'طلبات مستنيين تأكيدك',
        many: 'طلب مستني تأكيدك',
      }),
      detail: 'اقبله أو ارفضه، والعميل مستني',
    });
  }

  if (needsAction.toShip > 0) {
    items.push({
      key: 'ship',
      Icon: Truck,
      tone: 'link',
      count: formatCount(needsAction.toShip),
      title: arabicCount(needsAction.toShip, {
        one: 'طلب جاهز للشحن',
        two: 'طلبين جاهزين للشحن',
        few: 'طلبات جاهزة للشحن',
        many: 'طلب جاهز للشحن',
      }),
      detail: 'اختار شركة الشحن وسجّل رقم التتبع',
    });
  }

  if (overview.returns.awaitingDecision > 0) {
    items.push({
      key: 'returns',
      Icon: RotateCcw,
      tone: 'danger',
      count: formatCount(overview.returns.awaitingDecision),
      title: arabicCount(overview.returns.awaitingDecision, {
        one: 'استرجاع مستني قرارك',
        two: 'استرجاعين مستنيين قرارك',
        few: 'استرجاعات مستنية قرارك',
        many: 'استرجاع مستني قرارك',
      }),
      detail: 'العميل طلبه ومستني رد',
    });
  }

  if (money.disputed.total.amount > 0) {
    items.push({
      key: 'disputed',
      Icon: TriangleAlert,
      tone: 'danger',
      count: formatMoney(money.disputed.total, { compact: true }),
      title: 'مبلغ متنازع عليه',
      detail: 'مع الإدارة، محتاج مراجعة',
    });
  }

  if (catalog.outOfStock > 0) {
    items.push({
      key: 'stock',
      Icon: PackageX,
      tone: 'gold',
      count: formatCount(catalog.outOfStock),
      title: arabicCount(catalog.outOfStock, {
        one: 'منتج منشور وخلص مخزونه',
        two: 'منتجين منشورين وخلص مخزونهم',
        few: 'منتجات منشورة وخلص مخزونها',
        many: 'منتج منشور وخلص مخزونه',
      }),
      detail: 'بيظهر للعميل ومش بيتشترى',
    });
  }

  return items;
}
