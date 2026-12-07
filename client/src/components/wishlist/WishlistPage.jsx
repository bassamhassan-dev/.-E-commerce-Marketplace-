import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';

import { loadWishlist } from '../../api/catalog';
import { useCopy } from '../../lib/copy';
import { ProductCard } from '../home/ProductCard';
import { ProductGridSkeleton } from '../ui/skeleton';

/**
 * المفضلة: what this account kept for later.
 *
 * The cards are the same ones the catalogue builds, so a saved product looks
 * exactly like it did where it was saved, and a product that left the catalogue
 * stops appearing without anyone having to tidy the list.
 */
export function WishlistPage() {
  const t = useCopy();
  const [cards, setCards] = useState(null);
  const [failed, setFailed] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    let live = true;
    loadWishlist()
      .then((rows) => {
        if (live) setCards(rows);
      })
      .catch((problem) => {
        if (!live) return;
        // A visitor who is not signed in has an empty wishlist, not a broken
        // one: the page says which of the two it is.
        if (problem?.status === 401 || /UNAUTHENTICATED|sign in/i.test(problem?.message ?? '')) {
          setSignedOut(true);
        } else {
          setFailed(true);
        }
        setCards([]);
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-head text-[26px] font-extrabold text-body">
            {t('header.wishlist')}
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            اللي حافظه لبعدين. السعر بيتحدّث مع المتجر، والحاجة اللي اتشالت من المتجر بتختفي لوحدها.
          </p>
        </div>
      </header>

      {cards === null ? (
        <ProductGridSkeleton count={8} />
      ) : cards.length === 0 ? (
        <div className="rounded-md border border-line bg-surface px-6 py-12 text-center">
          <Heart className="mx-auto h-8 w-8 text-muted" strokeWidth={1.6} aria-hidden="true" />
          <p className="mt-3 font-head text-[17px] font-extrabold text-body">
            {signedOut
              ? 'سجّل دخولك عشان تشوف مفضلتك'
              : failed
                ? 'مش عارفين نجيب المفضلة دلوقتي'
                : 'المفضلة فاضية'}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            {signedOut
              ? 'المفضلة بتتحفظ على حسابك، فسجّل دخولك وارجع تاني.'
              : failed
                ? 'جرّب تحدّد الصفحة تاني.'
                : 'اضغط القلب على أي منتج وهتلاقيه هنا في المرة الجاية.'}
          </p>
          {signedOut ? (
            <a
              href="/signin"
              className="mt-4 inline-flex rounded-pill bg-gold px-4 py-2 text-[13px] font-bold text-ink"
            >
              تسجيل الدخول
            </a>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-3 min-[1024px]:grid-cols-4">
          {cards.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} />
          ))}
        </div>
      )}
    </section>
  );
}
