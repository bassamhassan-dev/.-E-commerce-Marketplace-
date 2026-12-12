import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What a card's button actually sends, and what it says back.
 *
 * The add call is a pair of ids: the product and the variant. A card that sends
 * the product object instead arrives at the API with neither, and the API
 * answers a validation error the shopper never asked for.
 *
 * The button is also one control in two states. A shopper who cannot tell
 * whether the first tap registered taps again, so the card has to say "in the
 * cart" once the cart holds the line, and the second tap has to be the undo.
 */
const cart = vi.hoisted(() => ({ add: vi.fn(), remove: vi.fn(), items: [] }));

vi.mock('../../context/CartContext', async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    useCart: () => ({ add: cart.add, remove: cart.remove, items: cart.items }),
  };
});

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

const line = { id: 'line-1', productId: 'product-1', variantId: 'variant-1', quantity: 1 };

describe('the product card', () => {
  beforeEach(() => {
    cart.add.mockReset();
    cart.remove.mockReset();
    cart.items = [];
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

  it('reads as in the cart when the cart already holds that line', () => {
    cart.items = [line];

    render(<ProductCard product={product} />);

    const button = screen.getByRole('button', { name: 'إزالة لمبة مكتب من العربة' });
    expect(button.textContent).toContain('في العربة');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('takes the line back out when the button is tapped in the cart', async () => {
    cart.items = [line];
    cart.remove.mockResolvedValue(true);
    const user = userEvent.setup();

    render(<ProductCard product={product} />);
    await user.click(screen.getByRole('button', { name: 'إزالة لمبة مكتب من العربة' }));

    expect(cart.remove).toHaveBeenCalledWith('line-1');
    expect(cart.add).not.toHaveBeenCalled();
    expect(useToast.getState().message).toBe('اتشالت من العربة: لمبة مكتب');
  });

  it('does not send a second add while the first one is still in flight', async () => {
    cart.add.mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();

    render(<ProductCard product={product} />);
    const button = screen.getByRole('button', { name: 'أضف إلى العربة' });

    await user.click(button);
    await user.click(button);

    expect(cart.add).toHaveBeenCalledTimes(1);
  });
});
