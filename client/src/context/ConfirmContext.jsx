import { createContext, useContext, useMemo } from 'react';

import { ConfirmAction, useConfirmState } from '../components/ui/confirm-action';

const ConfirmContext = createContext(null);

/**
 * One confirmation surface for the whole app, so a destructive action looks and
 * behaves the same wherever it lives: same overlay, same countdown, same words
 * in the same order.
 */
export function ConfirmProvider({ children }) {
  const { request, ask, close } = useConfirmState();
  const value = useMemo(() => ({ ask }), [ask]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmAction
        open={Boolean(request)}
        title={request ? request.title : ''}
        body={request ? request.body : ''}
        confirmLabel={request ? request.confirmLabel : 'تمام'}
        cancelLabel={request ? request.cancelLabel : undefined}
        countdown={request ? request.countdown : 0}
        tone={request ? request.tone : 'gold'}
        onConfirm={() => close(true)}
        onCancel={() => close(false)}
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return context.ask;
}
