import { createLightbox } from './lightbox.js';

/**
 * Gallery grid: opens the shared lightbox on click or Enter/Space, using each
 * thumbnail's data-full-image as the full-size source.
 */
export function initGallery() {
  const thumbs = document.querySelectorAll('#gallery-grid figure img');
  if (!thumbs.length) return;

  const lightbox = createLightbox({
    root: document.getElementById('gallery-modal'),
    image: document.getElementById('modal-image'),
    closeBtn: document.getElementById('modal-close'),
    prevBtn: document.getElementById('modal-prev'),
    nextBtn: document.getElementById('modal-next'),
    counter: document.getElementById('modal-counter'),
  });
  if (!lightbox) return;

  // The lightbox pages through the tiles on screen. A layout that hides some
  // tiles at a width (a mosaic that shows fewer cells on a phone) would
  // otherwise let the arrows step onto images nobody can see, so the list is
  // built when the lightbox opens, from whatever is visible then.
  const isVisible = (img) => {
    const tile = img.closest('figure') || img;
    return tile.getClientRects().length > 0;
  };
  const openAt = (img) => {
    const visible = Array.from(thumbs).filter(isVisible);
    const index = visible.indexOf(img);
    if (index === -1) return;
    lightbox.open(
      index,
      visible.map((thumb) => ({ src: thumb.dataset.fullImage || thumb.src, alt: thumb.alt }))
    );
  };

  thumbs.forEach((img) => {
    img.addEventListener('click', () => openAt(img));
    // Thumbnails carry role="button" + tabindex="0" — finish the contract.
    img.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openAt(img);
      }
    });
  });
}
