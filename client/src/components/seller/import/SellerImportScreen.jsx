import { CheckCircle2, FileSpreadsheet, ImageOff, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { commitRows, loadCategoryChoices, previewSheet } from '../../../api/sellerImport';
import { useCopy } from '../../../lib/copy';
import { toDigits } from '../../../lib/format';
import { navigate } from '../../../lib/router';
import { Panel } from '../../backoffice/Panel';
import { Button } from '../../ui/button';
import { SellerLayout } from '../SellerLayout';
import { sellerMessage } from '../../../lib/sellerError';

/**
 * رفع منتجات بملف: a seller's catalog, uploaded and then reviewed.
 *
 * The screen exists for the review, not the upload. Every row is a card the
 * seller can fix: the name, the price, the stock and the category, with the
 * description the writing service put into the fixed template underneath. A row
 * without a photo is marked and can still be created, because a photo is added
 * afterwards on the product itself, and refusing the whole sheet over it would
 * lose the work.
 *
 * Nothing here publishes: the commit creates drafts, and the seller publishes
 * from the products screen when they are ready.
 */
export function SellerImportScreen() {
  const t = useCopy();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('idle');
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [failure, setFailure] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    loadCategoryChoices()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  async function read(picked) {
    setFile(picked);
    setStatus('reading');
    setFailure('');
    setResult(null);

    try {
      const answer = await previewSheet(picked);
      setRows(
        (answer.rows || []).map((row) => ({
          rowNumber: row.rowNumber,
          include: true,
          nameAr: row.filled.nameAr || row.input.name,
          nameEn: row.filled.nameEn || '',
          descriptionAr: row.filled.descriptionAr || '',
          descriptionEn: row.filled.descriptionEn || '',
          aiDescriptionAr: row.filled.aiDescriptionAr || '',
          attributes: (row.filled.attributes || [])
            .map((attribute) => ({
              name: attribute.nameAr || attribute.nameEn || '',
              value: attribute.valueAr || attribute.valueEn || '',
            }))
            .filter((attribute) => attribute.name && attribute.value),
          aiStatus: row.aiStatus || 'off',
          categoryId: row.category ? row.category.id : '',
          price: row.input.price ? String(row.input.price / 100) : '',
          stock: row.input.stock === null ? '' : String(row.input.stock ?? ''),
          image: row.input.image,
          issues: row.issues || [],
        })),
      );
      setSummary(answer.summary || null);
      setStatus('review');
    } catch (problem) {
      setFailure(
        problem?.code === 'FILE_TOO_LARGE' ? t('import.tooLarge') : t('import.failedBody'),
      );
      setStatus('failed');
    }
  }

  function choose(event) {
    const picked = event.target.files && event.target.files[0];
    event.target.value = '';
    if (picked) read(picked);
  }

  function patch(rowNumber, change) {
    setRows((current) =>
      current.map((row) => (row.rowNumber === rowNumber ? { ...row, ...change } : row)),
    );
  }

  const chosen = rows.filter((row) => row.include);
  const ready = chosen.filter(
    (row) => row.nameAr.trim().length >= 2 && Number(row.price) > 0 && row.categoryId,
  );

  /** What still stops a row from being created, in the seller's words. */
  function missingFor(row) {
    const missing = [];

    if (row.nameAr.trim().length < 2) missing.push(t('import.missingName'));
    if (!(Number(row.price) > 0)) missing.push(t('import.missingPrice'));
    if (!row.categoryId) missing.push(t('import.missingCategory'));

    return missing;
  }

  const unwritten = rows.filter(
    (row) => row.aiStatus === 'AI_TIMEOUT' || row.aiStatus === 'AI_UNAVAILABLE',
  );
  const aiOff = rows.length > 0 && rows.every((row) => row.aiStatus === 'off');
  const listOf = (numbers) => numbers.join(t('import.listSeparator'));

  async function submit() {
    setStatus('committing');
    setFailure('');

    try {
      const answer = await commitRows(
        ready.map((row) => ({
          rowNumber: row.rowNumber,
          nameAr: row.nameAr.trim(),
          nameEn: row.nameEn.trim(),
          descriptionAr: row.descriptionAr.trim() || row.nameAr.trim(),
          descriptionEn: row.descriptionEn.trim(),
          attributes: Object.fromEntries(
            row.attributes
              .map((attribute) => [attribute.name.trim(), attribute.value.trim()])
              .filter(([name, value]) => name && value),
          ),
          categoryId: row.categoryId,
          price: Math.round(Number(row.price) * 100),
          stock: Number(row.stock) > 0 ? Math.floor(Number(row.stock)) : 0,
        })),
      );

      setResult(answer);
      setStatus('done');
    } catch (problem) {
      setFailure(sellerMessage(problem, t, 'import.failedBody'));
      setStatus('review');
    }
  }

  function reset() {
    setFile(null);
    setRows([]);
    setSummary(null);
    setResult(null);
    setFailure('');
    setStatus('idle');
  }

  return (
    <SellerLayout current="import">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.xlsx,.xlsm,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={choose}
        className="sr-only"
        aria-label={t('import.choose')}
      />

      <Panel title={t('import.title')} subtitle={t('import.subtitle')}>
        {status === 'idle' || status === 'reading' ? (
          <div className="py-6 text-center">
            <button
              type="button"
              onClick={() => inputRef.current && inputRef.current.click()}
              className="inline-flex items-center gap-2 rounded-sm border border-dashed border-line-strong bg-surface2 px-5 py-3 text-[13.5px] font-bold text-body transition-colors hover:border-gold hover:bg-gold/15"
            >
              {status === 'reading' ? (
                <Loader2
                  className="h-[18px] w-[18px] animate-spin text-gold-deep"
                  aria-hidden="true"
                />
              ) : (
                <FileSpreadsheet className="h-[18px] w-[18px] text-gold-deep" aria-hidden="true" />
              )}
              {status === 'reading' ? t('import.reading') : t('import.choose')}
            </button>
            <p className="mt-2 text-[12px] text-muted">{t('import.formats')}</p>
          </div>
        ) : null}

        {status === 'failed' ? (
          <div className="py-4 text-center">
            <p className="text-[14px] font-bold text-body">{t('import.failedTitle')}</p>
            <p className="mx-auto mt-1 max-w-[46ch] text-[13px] leading-relaxed text-muted">
              {failure}
            </p>
            <Button className="mt-4" onClick={() => inputRef.current && inputRef.current.click()}>
              {t('import.choose')}
            </Button>
          </div>
        ) : null}

        {status === 'review' || status === 'committing' ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <p className="text-[13px] font-bold text-body">
                {summary
                  ? t('import.summary', {
                      rows: toDigits(summary.rows),
                      images: toDigits(summary.needImage),
                      prices: toDigits(summary.needPrice),
                      categories: toDigits(summary.needCategory),
                    })
                  : ''}
              </p>
              <p className="text-[12px] text-muted">{file ? file.name : ''}</p>
            </div>

            {aiOff ? (
              <p className="mt-3 rounded-sm bg-gold/15 px-3 py-2 text-[12.5px] leading-relaxed text-body">
                {t('import.noAi')}
              </p>
            ) : null}

            {unwritten.length ? (
              <div className="mt-3 rounded-sm bg-gold/15 px-3 py-2 text-[12.5px] leading-relaxed text-body">
                <p className="font-bold">
                  {t('import.aiRowsFailed', {
                    rows: listOf(unwritten.map((row) => toDigits(row.rowNumber))),
                  })}
                </p>
                <p className="mt-0.5">
                  {t(
                    unwritten.some((row) => row.aiStatus === 'AI_TIMEOUT')
                      ? 'import.aiTimeoutReason'
                      : 'import.aiUnavailableReason',
                  )}
                </p>
              </div>
            ) : null}

            {failure ? (
              <p className="mt-3 rounded-sm bg-danger-bg/15 px-3 py-2 text-[12.5px] font-bold text-danger">
                {failure}
              </p>
            ) : null}

            <ul className="mt-3 space-y-3">
              {rows.map((row) => (
                <li
                  key={row.rowNumber}
                  className={
                    'rounded-md border p-3 ' +
                    (row.include ? 'border-line bg-surface' : 'border-line bg-surface2 opacity-70')
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 text-[12.5px] font-bold text-body">
                      <input
                        type="checkbox"
                        checked={row.include}
                        onChange={(event) =>
                          patch(row.rowNumber, { include: event.target.checked })
                        }
                        className="h-4 w-4 accent-[var(--color-gold)]"
                      />
                      {t('import.include')}
                    </label>
                    <span className="text-[12px] text-muted">
                      {t('import.row', { number: toDigits(row.rowNumber) })}
                    </span>
                    {row.issues.some((issue) => issue.code === 'NO_IMAGE') ? (
                      <span className="inline-flex items-center gap-1 rounded-pill bg-surface2 px-2 py-0.5 text-[11px] font-bold text-muted">
                        <ImageOff className="h-[13px] w-[13px]" aria-hidden="true" />
                        {t('import.needsPhoto')}
                      </span>
                    ) : null}
                    {row.issues.some((issue) => issue.code === 'NO_PRICE') ? (
                      <span className="rounded-pill bg-danger-bg/15 px-2 py-0.5 text-[11px] font-bold text-danger">
                        {t('import.noPrice')}
                      </span>
                    ) : null}
                    {!row.categoryId ? (
                      <span className="rounded-pill bg-danger-bg/15 px-2 py-0.5 text-[11px] font-bold text-danger">
                        {t('import.noCategory')}
                      </span>
                    ) : null}
                    {row.aiStatus === 'AI_TIMEOUT' || row.aiStatus === 'AI_UNAVAILABLE' ? (
                      <span className="rounded-pill bg-gold/20 px-2 py-0.5 text-[11px] font-bold text-body">
                        {t('import.aiNoWrite')}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-2 grid gap-2 min-[720px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
                    <label className="block">
                      <span className="mb-1 block text-[11.5px] font-bold text-muted">
                        {t('import.name')}
                      </span>
                      <input
                        value={row.nameAr}
                        onChange={(event) => patch(row.rowNumber, { nameAr: event.target.value })}
                        className="w-full rounded-xs border border-line bg-surface px-2.5 py-2 text-[13px] text-body"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11.5px] font-bold text-muted">
                        {t('import.price')}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={row.price}
                        onChange={(event) => patch(row.rowNumber, { price: event.target.value })}
                        className="w-full rounded-xs border border-line bg-surface px-2.5 py-2 text-[13px] text-body"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11.5px] font-bold text-muted">
                        {t('import.stock')}
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={row.stock}
                        onChange={(event) => patch(row.rowNumber, { stock: event.target.value })}
                        className="w-full rounded-xs border border-line bg-surface px-2.5 py-2 text-[13px] text-body"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11.5px] font-bold text-muted">
                        {t('import.category')}
                      </span>
                      <select
                        value={row.categoryId}
                        onChange={(event) =>
                          patch(row.rowNumber, { categoryId: event.target.value })
                        }
                        className="w-full rounded-xs border border-line bg-surface px-2.5 py-2 text-[13px] text-body"
                      >
                        <option value="">{t('import.pickCategory')}</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="mt-2 block">
                    <span className="mb-1 block text-[11.5px] font-bold text-muted">
                      {t('import.description')}
                    </span>
                    <textarea
                      value={row.descriptionAr}
                      onChange={(event) =>
                        patch(row.rowNumber, { descriptionAr: event.target.value })
                      }
                      rows={4}
                      className="w-full rounded-xs border border-line bg-surface px-2.5 py-2 text-[12.5px] leading-relaxed text-body"
                    />
                  </label>

                  {row.aiDescriptionAr ? (
                    <div className="mt-2 rounded-sm border border-line bg-surface2 p-2.5">
                      <span className="block text-[11.5px] font-bold text-muted">
                        {t('import.aiSuggestion')}
                      </span>
                      <p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-body">
                        {row.aiDescriptionAr}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          patch(row.rowNumber, {
                            descriptionAr: row.aiDescriptionAr,
                            aiDescriptionAr: '',
                          })
                        }
                        className="mt-1.5 text-[12px] font-bold text-gold-deep underline-offset-2 hover:underline"
                      >
                        {t('import.useSuggestion')}
                      </button>
                    </div>
                  ) : null}

                  {row.attributes.length ? (
                    <div className="mt-2">
                      <span className="mb-1 block text-[11.5px] font-bold text-muted">
                        {t('import.attributes')}
                      </span>
                      <ul className="space-y-1">
                        {row.attributes.map((attribute, index) => (
                          <li key={index} className="flex items-center gap-1.5">
                            <input
                              value={attribute.name}
                              aria-label={t('import.attributeName')}
                              onChange={(event) =>
                                patch(row.rowNumber, {
                                  attributes: row.attributes.map((entry, at) =>
                                    at === index ? { ...entry, name: event.target.value } : entry,
                                  ),
                                })
                              }
                              className="w-[38%] rounded-xs border border-line bg-surface px-2 py-1 text-[12px] text-body"
                            />
                            <input
                              value={attribute.value}
                              aria-label={t('import.attributeValue')}
                              onChange={(event) =>
                                patch(row.rowNumber, {
                                  attributes: row.attributes.map((entry, at) =>
                                    at === index ? { ...entry, value: event.target.value } : entry,
                                  ),
                                })
                              }
                              className="min-w-0 flex-1 rounded-xs border border-line bg-surface px-2 py-1 text-[12px] text-body"
                            />
                            <button
                              type="button"
                              aria-label={t('import.removeAttribute')}
                              onClick={() =>
                                patch(row.rowNumber, {
                                  attributes: row.attributes.filter((_, at) => at !== index),
                                })
                              }
                              className="rounded-xs border border-line px-2 py-1 text-[12px] font-bold text-muted hover:text-danger"
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {missingFor(row).length ? (
                    <p className="mt-2 text-[12px] font-bold text-danger">
                      {t('import.notCreated', {
                        fields: listOf(missingFor(row)),
                      })}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <p className="text-[12px] text-muted">
                {t('import.summary', {
                  rows: toDigits(rows.length),
                  images: toDigits(rows.filter((row) => !row.image).length),
                  prices: toDigits(rows.filter((row) => !(Number(row.price) > 0)).length),
                  categories: toDigits(rows.filter((row) => !row.categoryId).length),
                })}
              </p>
              <Button onClick={submit} disabled={ready.length === 0 || status === 'committing'}>
                {status === 'committing'
                  ? t('import.committing')
                  : t('import.commit', { count: toDigits(ready.length) })}
              </Button>
            </div>
          </div>
        ) : null}

        {status === 'done' ? (
          <div className="py-4">
            <p className="flex items-center gap-2 text-[14px] font-bold text-body">
              <CheckCircle2 className="h-[18px] w-[18px] text-success" aria-hidden="true" />
              {t('import.created', { count: toDigits(result ? result.created.length : 0) })}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">{t('import.drafts')}</p>
            {result && result.failed.length ? (
              <p className="mt-2 text-[13px] font-bold text-danger">
                {t('import.failed', { count: toDigits(result.failed.length) })}
              </p>
            ) : null}
            <div className="mt-4 flex gap-2">
              <Button variant="outline" onClick={reset}>
                {t('import.again')}
              </Button>
              <Button onClick={() => navigate('/seller/products')}>
                {t('import.goToProducts')}
              </Button>
            </div>
          </div>
        ) : null}
      </Panel>
    </SellerLayout>
  );
}
