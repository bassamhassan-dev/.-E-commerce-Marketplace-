import { useEffect, useState } from 'react';

import { updateSellerProduct, writeProductDescription } from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { nameOf } from '../../../lib/format';
import { Button } from '../../ui/button';
import { Panel } from '../../backoffice/Panel';
import { Area, Field, Picker } from './fields';
import { Problem } from './problem';

/** The category tree, flattened into what a select can show. */
export function categoryOptions(nodes, depth = 0) {
  return nodes.flatMap((node) => [
    { id: node.id, label: `${'— '.repeat(depth)}${nameOf(node.name)}`, isActive: node.isActive },
    ...categoryOptions(node.children ?? [], depth + 1),
  ]);
}

export function BasicsPanel({ product, categories, onSaved }) {
  const t = useCopy();
  const [name, setName] = useState(product.name.ar ?? '');
  const [nameEn, setNameEn] = useState(product.name.en ?? '');
  const [description, setDescription] = useState(product.description.ar ?? '');
  const [descriptionEn, setDescriptionEn] = useState(product.description.en ?? '');
  const [categoryId, setCategoryId] = useState(product.categoryId ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [saved, setSaved] = useState(false);
  const [writing, setWriting] = useState(false);
  const [writeProblem, setWriteProblem] = useState(false);

  useEffect(() => setSaved(false), [name, nameEn, description, descriptionEn, categoryId]);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);

    try {
      const next = await updateSellerProduct(product.id, {
        name: { ar: name.trim(), ...(nameEn.trim() ? { en: nameEn.trim() } : {}) },
        description: {
          ar: description.trim(),
          ...(descriptionEn.trim() ? { en: descriptionEn.trim() } : {}),
        },
        categoryId,
      });

      onSaved(next);
      setSaved(true);
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  };

  const options = categoryOptions(categories);

  /**
   * Writes both descriptions from what the seller already typed. The attributes
   * come from the first variant, which is where the seller describes the thing
   * it actually is (colour, size), so nothing new has to be asked for.
   */
  const write = async () => {
    setWriting(true);
    setWriteProblem(false);

    try {
      const written = await writeProductDescription({
        name: { ar: name.trim(), ...(nameEn.trim() ? { en: nameEn.trim() } : {}) },
        categoryName: (options.find((option) => option.id === categoryId)?.label ?? '')
          .replace(/^(— )+/, '')
          .trim(),
        attributes: Object.entries(product.variants?.[0]?.attributes ?? {}).map(([key, value]) => ({
          name: key,
          value: String(value),
        })),
      });

      setDescription(written.ar);
      if (written.en) setDescriptionEn(written.en);
    } catch {
      setWriteProblem(true);
    } finally {
      setWriting(false);
    }
  };

  const canWrite = Boolean(name.trim() && categoryId) && !writing;

  return (
    <Panel
      title={t('bo.ed.details')}
      hint={t('bo.ed.detailsHint')}
    >
      <form onSubmit={save} className="flex flex-col gap-3">
        <div className="grid gap-3 min-[720px]:grid-cols-2">
          <Field
            id="name-ar"
            label={t('bo.ed.nameAr')}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('bo.ed.namePlaceholder')}
            required
            minLength={2}
            maxLength={120}
          />
          <Field
            id="name-en"
            label={t('bo.ed.nameEn')}
            value={nameEn}
            onChange={(event) => setNameEn(event.target.value)}
            placeholder="Bluetooth headphones"
            maxLength={120}
          />
        </div>

        <div className="rounded-sm border border-line bg-surface2 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={!canWrite} onClick={write}>
              {writing ? t('bo.ed.writing') : t('bo.ed.writeWithAi')}
            </Button>
            <p className="text-[11.5px] text-muted">
              {t('bo.ed.writeHint')}
            </p>
          </div>
          {writeProblem ? (
            <p className="mt-2 text-[11.5px] font-bold text-danger">
              {t('bo.ed.writeFailed')}
            </p>
          ) : null}
        </div>

        <Area
          id="description-ar"
          label={t('bo.ed.descAr')}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={t('bo.ed.descPlaceholder')}
          required
          minLength={2}
          maxLength={5000}
        />

        <Area
          id="description-en"
          label={t('bo.ed.descEn')}
          value={descriptionEn}
          onChange={(event) => setDescriptionEn(event.target.value)}
          rows={3}
          maxLength={5000}
        />

        <Picker
          id="category"
          label={t('bo.ed.category')}
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          hint={t('bo.ed.categoryHint')}
        >
          <option value="">{t('bo.ed.pickCategory')}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Picker>

        <Problem error={problem} />

        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? t('bo.set.saving') : t('bo.ed.saveDetails')}
          </Button>
          {saved ? (
            <p className="text-[11.5px] font-bold text-link-deep">{t('bo.ed.saved')}</p>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}
