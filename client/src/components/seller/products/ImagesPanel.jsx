import { ImagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { attachSellerImage, removeSellerImage, requestImageUpload } from '../../../api/seller';
import { arabicCount, nameOf, toArabicDigits } from '../../../lib/format';
import { Panel } from '../../backoffice/Panel';
import { Problem } from './problem';
import { imageUrl } from '../../../lib/image';

const MAX = 8;
const MAX_BYTES = 8 * 1024 * 1024;

/** The upload is signed by our API and done by the browser; these are its two refusals. */
function uploadProblem(error) {
  if (error?.code === 'IMAGE_UPLOAD_UNAVAILABLE') {
    return {
      message: 'رفع الصور مش متفعّل على السيرفر دلوقتي. الإعدادات الناقصة:',
      details: (error.details ?? []).map((detail) => ({
        field: detail.field,
        message: detail.field,
      })),
    };
  }

  if (error?.code === 'IMAGE_LIMIT_REACHED') {
    return {
      message: `المنتج بيقبل ${arabicCount(MAX, {
        one: 'صورة واحدة',
        two: 'صورتين',
        few: 'صور',
        many: 'صورة',
      })} بالكتير.`,
    };
  }

  return { message: error?.message || 'معرفناش نرفع الصورة، جرّب تاني.' };
}

export function ImagesPanel({ product, onSaved }) {
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [problem, setProblem] = useState(null);

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setProblem(null);

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setProblem({ message: 'الملف لازم يكون صورة.' });
      return;
    }

    if (file.size > MAX_BYTES) {
      setProblem({ message: 'أكبر حجم للصورة ٨ ميجا.' });
      return;
    }

    setUploading(true);

    try {
      const ticket = await requestImageUpload(product.id);
      const body = new FormData();
      body.append('file', file);
      for (const [key, value] of Object.entries(ticket.fields)) body.append(key, String(value));

      const response = await fetch(ticket.uploadUrl, { method: 'POST', body });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload.public_id) {
        throw { message: 'الرفع على Cloudinary فشل، جرّب صورة تانية.' };
      }

      onSaved(
        await attachSellerImage(product.id, {
          publicId: payload.public_id,
          url: payload.secure_url,
          width: payload.width,
          height: payload.height,
          alt: nameOf(product.name) || null,
        }),
      );
    } catch (error) {
      setProblem(uploadProblem(error));
    } finally {
      setUploading(false);
    }
  };

  const remove = async (publicId) => {
    setRemoving(publicId);
    setProblem(null);

    try {
      onSaved(await removeSellerImage(product.id, publicId));
    } catch (error) {
      setProblem(uploadProblem(error));
    } finally {
      setRemoving(null);
    }
  };

  const full = product.images.length >= MAX;

  return (
    <Panel
      title="الصور"
      hint={`أول صورة هي اللي بتظهر في المتجر. ${toArabicDigits(product.images.length)} من ${toArabicDigits(MAX)}.`}
    >
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-4 gap-2">
          {product.images.map((image) => (
            <div
              key={image.publicId}
              className="group relative aspect-square overflow-hidden rounded-sm border border-line bg-surface2"
            >
              <img
                src={imageUrl(image.url, 'tile')}
                alt={image.alt ?? ''}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => remove(image.publicId)}
                disabled={removing === image.publicId}
                aria-label="شيل الصورة"
                className="absolute end-1 top-1 rounded-sm bg-ink/70 p-1 text-white transition-opacity hover:bg-danger disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          ))}

          {!full ? (
            <label
              className="grid aspect-square cursor-pointer place-items-center rounded-sm border border-dashed border-line-strong bg-surface2 text-muted transition-colors hover:border-gold hover:text-body"
              aria-disabled={uploading}
            >
              <input
                type="file"
                accept="image/*"
                onChange={upload}
                disabled={uploading}
                className="sr-only"
              />
              <span className="flex flex-col items-center gap-1">
                <ImagePlus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span className="font-head text-[10.5px] font-extrabold">
                  {uploading ? 'بنرفع…' : 'زوّد صورة'}
                </span>
              </span>
            </label>
          ) : null}
        </div>

        <p className="text-[11px] leading-relaxed text-muted">
          صورة مربعة أو رأسية، وأقل من ٨ ميجا. الصور بتترفع على Cloudinary والمنتج بيحتفظ
          برابطها بس.
        </p>

        <Problem error={problem} />
      </div>
    </Panel>
  );
}
