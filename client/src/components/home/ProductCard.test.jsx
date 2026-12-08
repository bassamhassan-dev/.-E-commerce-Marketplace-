import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What a card's button actually sends.
 *
 * The add call is a pair of ids: the product and the variant. A card that sends
 * the product object instead arrives at the API with neither, and the API
 * answers a validation error the shopper never asked for.
 */
const cart = vi.hoisted(() => ({ add: vi.fn() }));

vi.mock('../../context/CartContext', () => ({
  useCart: () => ({ add: cart.add }),
}));

const { ProductCard } = await import('./ProductCard');
const { useToast } = await import('../../stores/toast');

const product = {
  id: 'product-1',
  variantId: 'variant-1',
  slug: 'lamp',
  name: { ar: 'لمبة مكتب' },
  title: 'لمبة مكتب',
  price: 120,
  old: null,
  img: '/img/lamp.jpg',
  cat: 'home',
  catLabel: 'المنزل',
};

describe('the product card', () => {
  beforeEach(() => {
    cart.add.mockReset();
    useToast.setState({ message: '' });
  });

  it('sends the product and the variant its price belongs to', async () => {
    cart.add.mockResolvedValue(true);
    const user = userEvent.setup();

    render(<ProductCard product={product} />);
    await user.click(screen.getByRole('button', { name: 'أضف إلى العربة' }));

    expect(cart.add).toHaveBeenCalledWith({
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 1,
    });
    expect(useToast.getState().message).toBe('أُضيف إلى العربة: لمبة مكتب');
  });

  it('says nothing was added when the server refused the line', async () => {
    cart.add.mockResolvedValue(false);
    const user = userEvent.setup();

    render(<ProductCard product={product} />);
    await user.click(screen.getByRole('button', { name: 'أضف إلى العربة' }));

    expect(useToast.getState().message).toBe('');
  });

  it('does not call the API for a card that has no variant to buy', async () => {
    const user = userEvent.setup();

    render(<ProductCard product={{ ...product, variantId: null }} />);
    await user.click(screen.getByRole('button', { name: 'أضف إلى العربة' }));

    expect(cart.add).not.toHaveBeenCalled();
    expect(useToast.getState().message).toBe('الحاجة دي مش متاحة للشراء دلوقتي.');
  });
});
