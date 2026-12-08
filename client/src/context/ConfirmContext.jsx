import { useConfirmStore } from '../stores/confirm';
import { ConfirmAction } from '../components/ui/confirm-action';

/**
 * The confirmation surface, drawn once for the whole app.
 *
 * The question itself lives in `stores/confirm` now; this provider is only the
 * renderer, so the promise behind a confirm does not belong to a component that
 * might unmount. `useConfirm` keeps its name and its return value.
 */
export function ConfirmProvider({ children }) {
  const request = useConfirmStore((state) => state.request);
  const close = useConfirmStore((state) => state.close);

  return (
    <>
      {children}
      <ConfirmAction
        open={Boolean(request)}
        title={request ? request.title : ''}
        body={request ? request.body : ''}
        confirmLabel={request ? request.confirmLabel : 'تمام'}
        cancelLabel={request ? request.cancelLabel : undefined}
        object={request ? request.object : undefined}
        objectLabel={request ? request.objectLabel : undefined}
        consequences={request ? request.consequences : undefined}
        requireText={request ? request.requireText : undefined}
        countdown={request ? request.countdown : 0}
        tone={request ? request.tone : 'gold'}
        onConfirm={() => close(true)}
        onCancel={() => close(false)}
      />
    </>
  );
}

export { useConfirm } from '../stores/confirm';
