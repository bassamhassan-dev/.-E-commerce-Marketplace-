/**
 * The toast is a store now (`stores/toast.js`), and this file is the name the
 * screens already call it by. Keeping the import path is the point of the move:
 * every screen that shows a toast was left alone.
 */
export { useToast } from '../stores/toast';
