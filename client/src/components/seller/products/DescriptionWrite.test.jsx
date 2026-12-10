import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/seller', () => ({
  loadCategories: vi.fn(),
  loadSellerProduct: vi.fn(),
  createSellerProduct: vi.fn(),
  writeProductDescription: vi.fn(),
}));
vi.mock('../../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('../../../stores/confirm', () => ({ useConfirm: () => vi.fn().mockResolvedValue(true) }));
vi.mock('../SellerLayout', () => ({ SellerLayout: ({ children }) => <div>{children}</div> }));

const api = await import('../../../api/seller');
const { copyFor } = await import('../../../lib/copy');
const { ProductEditorScreen } = await import('./ProductEditorScreen');

const ar = (key) => copyFor('ar', key);
const CATEGORIES = [
  {
    id: 'c1',
    name: { ar: 'إلكترونيات', en: 'Electronics' },
    children: [{ id: 'c2', name: { ar: 'كابلات وشواحن', en: 'Cables and chargers' } }],
  },
];

const writeButton = () => screen.getByRole('button', { name: ar('bo.ed.suggestWithAi') });

/** A new product form with a name typed in, the way a seller starts one. */
async function newProduct({ category = true } = {}) {
  const user = userEvent.setup();
  render(<ProductEditorScreen />);

  await user.type(await screen.findByLabelText(ar('bo.ed.nameAr')), 'شاحن جداري سريع');
  if (category) {
    await user.selectOptions(screen.getByLabelText(ar('bo.ed.category')), 'c2');
  }

  return user;
}

beforeEach(() => {
  vi.resetAllMocks();
  api.loadCategories.mockResolvedValue(CATEGORIES);
});

describe('the AI description button', () => {
  it('waits for a category, because the writing needs one', async () => {
    await newProduct({ category: false });

    expect(writeButton().disabled).toBe(true);
  });

  it('opens once the name and the category are both there', async () => {
    await newProduct();

    expect(writeButton().disabled).toBe(false);
  });

  it('names the field when the server refuses a validation, not the service', async () => {
    api.writeProductDescription.mockRejectedValue({ code: 'VALIDATION_ERROR', status: 422 });
    const user = await newProduct();

    await user.click(writeButton());

    expect(await screen.findByText(ar('bo.err.checkFields'))).toBeTruthy();
    expect(screen.queryByText(ar('bo.ed.aiUnavailable'))).toBeNull();
  });

  it('still says the service is unavailable when the provider is down', async () => {
    api.writeProductDescription.mockRejectedValue({ code: 'AI_UNAVAILABLE', status: 503 });
    const user = await newProduct();

    await user.click(writeButton());

    expect(await screen.findByText(ar('bo.ed.aiUnavailable'))).toBeTruthy();
    expect(screen.queryByText(ar('bo.err.checkFields'))).toBeNull();
  });
});
