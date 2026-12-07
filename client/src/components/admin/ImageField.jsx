import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';

import { promoImageSignature } from '../../api/admin';
import { adminMessage } from '../../lib/adminError';
import { useConfirm } from '../../context/ConfirmContext';
import { Button } from '../ui/button';

/**
 * A real upload, the same way a product photo goes in: the server signs, the
 * browser posts the file straight to Cloudinary, and the form keeps the URL and
 * the public id it gets back.
 *
 * When the server has no Cloudinary credentials it answers 503 with a message
 * that names the three settings, and that message is what appears here. A URL box
 * would have hidden the problem instead of showing it.
 */
export function ImageField({ value, onChange, alt, onAltChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const input = useRef(null);
  const confirm = useConfirm();

  async function upload(file) {
    setBusy(true);
    setError(null);

    try {
      const signed = await promoImageSignature();
      const form = new FormData();
      for (const [name, entry] of Object.entries(signed.fields)) form.append(name, entry);
      form.append('file', file);

      const response = await fetch(signed.uploadUrl, { method: 'POST', body: form });
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload || !payload.secure_url) {
        throw new Error((payload && payload.error && payload.error.message) || 'الرفع على Cloudinary اترفض');
      }

      onChange({
        url: payload.secure_url,
        publicId: payload.public_id,
        width: payload.width,
        height: payload.height,
      });
    } catch (problem) {
      setError(adminMessage(problem));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="sm:col-span-2">
      <span className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">الصورة</span>

      <div className="flex flex-wrap items-start gap-4">
        <div className="grid h-[96px] w-[150px] shrink-0 place-items-center overflow-hidden rounded-sm border border-line bg-surface2">
          {value && value.url ? (
            <img src={value.url} alt={alt || ''} className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6 text-placeholder" strokeWidth={1.6} aria-hidden="true" />
          )}
        </div>

        <div className="min-w-[220px] flex-1">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => input.current && input.current.click()}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : null}
              {value && value.url ? 'تغيير الصورة' : 'اختار صورة'}
            </Button>
            {value && value.url ? (
              <Button
                type="button"
                variant="quiet"
                size="sm"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'تشيل الصورة؟',
                    body: 'الصورة هتتشال من المنتج، ومش هينفع ترجعها.',
                    confirmLabel: 'شيل الصورة',
                    countdown: 3,
                    tone: 'danger',
                  });
                  if (ok) onChange(null);
                }}
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                شيلها
              </Button>
            ) : null}
          </div>

          <input
            ref={input}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files && event.target.files[0];
              if (file) upload(file);
            }}
          />

          <div className="mt-2">
            <label
              htmlFor="promo-image-alt"
              className="mb-1 block font-head text-[11.5px] font-extrabold text-muted"
            >
              وصف الصورة (alt)
            </label>
            <input
              id="promo-image-alt"
              value={alt || ''}
              onChange={(event) => onAltChange(event.target.value)}
              placeholder="مثال: مطبخ حديث بإضاءة دافئة"
              className="h-[38px] w-full rounded-sm border border-line bg-surface2 px-3 text-[13px] text-body outline-none placeholder:text-placeholder focus:border-gold focus:ring-2 focus:ring-gold/25"
            />
          </div>

          {error ? <p className="mt-2 text-[11.5px] font-bold text-danger">{error}</p> : null}
          {!error ? (
            <p className="mt-2 text-[11.5px] text-muted">
              الصورة بتترفع على Cloudinary والسيرفر بيحفظ رابطها بس. الأفضل 1200×675 بكسل.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
