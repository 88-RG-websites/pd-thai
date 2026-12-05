/**
 * Site dialogs that hold an 88 form (components/form-dialog.njk). An opener is any
 * element with `data-form-dialog-open="<dialog id>"`; the dialog is a native <dialog>
 * (`[data-form-dialog]`) shown with showModal(), so Escape, the inert page and focus
 * return to the opener are the browser's own. This adds the backdrop click, the close
 * button and the background scroll lock (showModal() does not lock it, the lightbox
 * does the same).
 *
 * The opener is a real link as well (the catering CTA keeps its old mailto), so a
 * visitor without script, or a browser without <dialog>, still gets the old action.
 * A page without either hook is untouched.
 */
export function initFormDialog() {
  const openers = document.querySelectorAll('[data-form-dialog-open]');
  if (!openers.length || typeof HTMLDialogElement === 'undefined') return;

  const unlock = () => {
    document.body.style.overflow = '';
  };

  document.querySelectorAll('dialog[data-form-dialog]').forEach((dialog) => {
    if (typeof dialog.showModal !== 'function') return;
    // A click on the backdrop lands on the dialog element itself, outside its panel.
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.querySelectorAll('[data-form-dialog-close]').forEach((button) => button.addEventListener('click', () => dialog.close()));
    // Escape, the close button and the backdrop all end in the `close` event.
    dialog.addEventListener('close', unlock);
  });

  openers.forEach((opener) => {
    const dialog = document.getElementById(opener.getAttribute('data-form-dialog-open'));
    if (!dialog || typeof dialog.showModal !== 'function') return;
    opener.addEventListener('click', (event) => {
      event.preventDefault();
      if (dialog.open) return;
      dialog.showModal();
      document.body.style.overflow = 'hidden';
    });
  });
}
