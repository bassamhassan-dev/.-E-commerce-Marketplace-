import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/sellerImport', () => ({
  commitRows: vi.fn(),
  loadCategoryChoices: vi.fn(),
  previewSheet: vi.fn(),
}));
vi.mock('../../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('../SellerLayout', () => ({ SellerLayout: ({ children }) => <div>{children}</div> }));

const api = await import('../../../api/sellerImport');
const { navigate } = await import('../../../lib/router');
const { copyFor } = await import('../../../lib/copy');
const { toDigits } = await import('../../../lib/format');
const { SellerImportScreen } = await import('./SellerImportScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const SHEET_ROW = (over = {}) => ({
  rowNumber: 2,
  filled: { nameAr: 'حذاء', nameEn: 'Shoe', descriptionAr: '', descriptionEn: '' },
  input: { name: 'حذاء', price: 125050, stock: 4, image: 'a.png' },
  category: { id: 'cat-1' },
  issues: [],
  ...over,
});

const pick = async () => {
  const file = new File(['a,b'], 'catalog.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText(ar('import.choose')), { target: { files: [file] } });
  return file;
};

beforeEach(() => {
  vi.resetAllMocks();
  api.loadCategoryChoices.mockResolvedValue([{ id: 'cat-1', label: 'أحذية' }]);
});

describe('the sheet import', () => {
  it('turns the sheet into rows a seller can fix, with prices in pounds', async () => {
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW()], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 0 }, aiUsed: true });
    render(<SellerImportScreen />);
    await pick();

    expect(await screen.findByDisplayValue('حذاء')).toBeTruthy();
    expect(screen.getByDisplayValue('1250.5')).toBeTruthy();
    expect(screen.getByDisplayValue('4')).toBeTruthy();
    expect(screen.getByDisplayValue('أحذية')).toBeTruthy();
  });

  it('marks a row with no photo, no price or no category, and still lets it be created', async () => {
    api.previewSheet.mockResolvedValue({
      rows: [
        SHEET_ROW({ rowNumber: 2, input: { name: 'حذاء', price: null, stock: null, image: null }, category: null, issues: [{ code: 'NO_IMAGE' }, { code: 'NO_PRICE' }] }),
      ],
      summary: { rows: 1, needImage: 1, needPrice: 1, needCategory: 1 },
      aiUsed: true,
    });
    render(<SellerImportScreen />);
    await pick();

    expect(await screen.findByText(ar('import.needsPhoto'))).toBeTruthy();
    expect(screen.getByText(ar('import.noPrice'))).toBeTruthy();
    expect(screen.getByText(ar('import.noCategory'))).toBeTruthy();
    expect(screen.getByRole('button', { name: ar('import.commit', { count: toDigits('0') }) }).disabled).toBe(true);
  });

  it('counts only the rows that could really be created', async () => {
    api.previewSheet.mockResolvedValue({
      rows: [
        SHEET_ROW(),
        SHEET_ROW({ rowNumber: 3, filled: { nameAr: 'ك', nameEn: '', descriptionAr: '', descriptionEn: '' } }),
      ],
      summary: { rows: 2, needImage: 0, needPrice: 0, needCategory: 0 },
      aiUsed: true,
    });
    render(<SellerImportScreen />);
    await pick();

    expect(await screen.findByRole('button', { name: ar('import.commit', { count: toDigits('1') }) })).toBeTruthy();
  });

  it('sends the rows in piasters, with the name as the description when the sheet had none', async () => {
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW({ input: { name: 'حذاء', price: 125050, stock: 2.7, image: 'a.png' } })], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 0 }, aiUsed: true });
    api.commitRows.mockResolvedValue({ created: [{ id: 'p1' }], failed: [] });
    render(<SellerImportScreen />);
    await pick();

    await userEvent.setup().click(await screen.findByRole('button', { name: ar('import.commit', { count: toDigits('1') }) }));

    expect(api.commitRows).toHaveBeenCalledWith([
      {
        rowNumber: 2,
        nameAr: 'حذاء',
        nameEn: 'Shoe',
        descriptionAr: 'حذاء',
        descriptionEn: '',
        categoryId: 'cat-1',
        price: 125050,
        stock: 2,
      },
    ]);
    expect(await screen.findByText(ar('import.created', { count: toDigits('1') }))).toBeTruthy();
  });

  it('leaves an excluded row out of the commit, and out of the count', async () => {
    const user = userEvent.setup();
    api.previewSheet.mockResolvedValue({
      rows: [SHEET_ROW(), SHEET_ROW({ rowNumber: 3, filled: { nameAr: 'كوتشي', nameEn: '', descriptionAr: '', descriptionEn: '' } })],
      summary: { rows: 2, needImage: 0, needPrice: 0, needCategory: 0 },
      aiUsed: true,
    });
    api.commitRows.mockResolvedValue({ created: [{ id: 'p1' }], failed: [] });
    render(<SellerImportScreen />);
    await pick();
    await screen.findByDisplayValue('كوتشي');

    await user.click(screen.getAllByRole('checkbox')[1]);
    expect(screen.getByRole('button', { name: ar('import.commit', { count: toDigits('1') }) })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: ar('import.commit', { count: toDigits('1') }) }));

    expect(api.commitRows.mock.calls[0][0]).toHaveLength(1);
    expect(api.commitRows.mock.calls[0][0][0].rowNumber).toBe(2);
  });

  it('sends a row the seller fixed on the card', async () => {
    const user = userEvent.setup();
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW({ category: null, issues: [] })], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 1 }, aiUsed: true });
    api.commitRows.mockResolvedValue({ created: [], failed: [] });
    render(<SellerImportScreen />);
    await pick();
    await screen.findByDisplayValue('1250.5');

    await user.selectOptions(screen.getAllByRole('combobox')[0], 'cat-1');
    await user.click(screen.getByRole('button', { name: ar('import.commit', { count: toDigits('1') }) }));

    expect(api.commitRows.mock.calls[0][0][0]).toMatchObject({ categoryId: 'cat-1', price: 125050 });
  });

  it('says a sheet could not be read, and says why when it was too large', async () => {
    const { ApiError } = await import('../../../lib/api');
    api.previewSheet.mockRejectedValue(new ApiError('x', { status: 413, code: 'FILE_TOO_LARGE' }));
    render(<SellerImportScreen />);
    await pick();

    expect(await screen.findByText(ar('import.tooLarge'))).toBeTruthy();
    expect(screen.getByText(ar('import.failedTitle'))).toBeTruthy();
  });

  it('keeps the review open, with the reason, when the commit is refused', async () => {
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW()], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 0 }, aiUsed: true });
    api.commitRows.mockRejectedValue(new Error('socket closed'));
    render(<SellerImportScreen />);
    await pick();

    await userEvent.setup().click(await screen.findByRole('button', { name: ar('import.commit', { count: toDigits('1') }) }));

    expect(await screen.findByText(ar('import.failedBody'))).toBeTruthy();
    expect(screen.getByDisplayValue('حذاء')).toBeTruthy();
    expect(screen.queryByText('socket closed')).toBeNull();
  });

  it('says how many were created and how many were not, then goes to the products', async () => {
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW()], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 0 }, aiUsed: true });
    api.commitRows.mockResolvedValue({ created: [{ id: 'p1' }], failed: [{ rowNumber: 2, code: 'X' }] });
    render(<SellerImportScreen />);
    await pick();

    await userEvent.setup().click(await screen.findByRole('button', { name: ar('import.commit', { count: toDigits('1') }) }));

    expect(await screen.findByText(ar('import.failed', { count: toDigits('1') }))).toBeTruthy();
    expect(screen.getByText(ar('import.drafts'))).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: ar('import.goToProducts') }));
    expect(navigate).toHaveBeenCalledWith('/seller/products');
  });

  it('notes when the writing service was not used', async () => {
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW()], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 0 }, aiUsed: false });
    render(<SellerImportScreen />);
    await pick();

    expect(await screen.findByText(ar('import.noAi'))).toBeTruthy();
  });

  it('starts again from a fresh sheet', async () => {
    const user = userEvent.setup();
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW()], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 0 }, aiUsed: true });
    api.commitRows.mockResolvedValue({ created: [{ id: 'p1' }], failed: [] });
    render(<SellerImportScreen />);
    await pick();
    await user.click(await screen.findByRole('button', { name: ar('import.commit', { count: toDigits('1') }) }));
    await screen.findByText(ar('import.created', { count: toDigits('1') }));

    await user.click(screen.getByRole('button', { name: ar('import.again') }));

    expect(screen.queryByDisplayValue('حذاء')).toBeNull();
    expect(screen.getByText(ar('import.formats'))).toBeTruthy();
  });

  it('works without the category list', async () => {
    api.loadCategoryChoices.mockRejectedValue(new Error('down'));
    api.previewSheet.mockResolvedValue({ rows: [SHEET_ROW({ category: null })], summary: { rows: 1, needImage: 0, needPrice: 0, needCategory: 1 }, aiUsed: true });
    render(<SellerImportScreen />);
    await pick();
    await waitFor(() => expect(screen.getAllByRole('combobox')[0].options).toHaveLength(1));
    expect(within(screen.getAllByRole('listitem')[0]).getByText(ar('import.noCategory'))).toBeTruthy();
  });
});
