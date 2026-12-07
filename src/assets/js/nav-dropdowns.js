/**
 * Nav dropdowns: the header bar's panels (desktop) and the mobile menu's
 * accordions, for a `client.nav` item that carries `children`.
 *
 * Markup hooks (components/header.njk and components/mobile-menu.njk write them;
 * a page without them is untouched, so this is a no-op on an older header):
 *   - `[data-dropdown="desktop"]` or `[data-dropdown="mobile"]`: the group. `.is-open`
 *     on it shows the panel (styles.scss, "Header dropdowns").
 *   - `[data-dropdown-toggle]`: the caret button. On the bar the label beside it is a
 *     real link, so only the caret toggles; in the mobile menu the whole label is
 *     the toggle.
 *   - `[data-dropdown-panel]`: the panel, with the links inside it.
 *
 * A mouse opens a bar panel by hovering; a tap or the keyboard uses the caret.
 * ArrowDown on the caret opens it and moves into the first link; Escape closes
 * and puts focus back on the caret; tabbing out or clicking elsewhere closes it.
 * The names are new on purpose (not `data-nav-*`): nine fleet sites carry their
 * own nav-menus.js on those hooks, and the two must never both bind.
 */
export function initNavDropdowns() {
  const groups = Array.from(document.querySelectorAll('[data-dropdown]'));
  if (!groups.length) return;

  const HOVER_CLOSE_MS = 160;
  const isDesktop = (group) => group.dataset.dropdown === 'desktop';
  const toggleOf = (group) => group.querySelector('[data-dropdown-toggle]');

  function setOpen(group, open) {
    group.classList.toggle('is-open', open);
    const toggle = toggleOf(group);
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function closeAll(except) {
    groups.forEach((group) => {
      if (group !== except) setOpen(group, false);
    });
  }

  groups.forEach((group) => {
    const toggle = toggleOf(group);
    if (!toggle) return;
    let hoverTimer = null;

    // A mouse already opened the bar panel by hovering, so its click must not
    // shut it again: it keeps the panel open. A tap or a key press toggles.
    let pointer = '';
    toggle.addEventListener('pointerdown', (e) => {
      pointer = e.pointerType;
    });
    toggle.addEventListener('click', () => {
      const viaMouse = pointer === 'mouse';
      pointer = '';
      if (isDesktop(group)) closeAll(group);
      setOpen(group, isDesktop(group) && viaMouse ? true : !group.classList.contains('is-open'));
    });

    // Bar panels only: a mouse hovering the group opens it. pointerType keeps a
    // tap (which also fires pointerenter) from racing the caret's own click.
    if (isDesktop(group)) {
      group.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(hoverTimer);
        closeAll(group);
        setOpen(group, true);
      });
      group.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => setOpen(group, false), HOVER_CLOSE_MS);
      });
      // Tabbing out of the group closes it.
      group.addEventListener('focusout', (e) => {
        if (e.relatedTarget && !group.contains(e.relatedTarget)) setOpen(group, false);
      });
    }

    group.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && group.classList.contains('is-open')) {
        setOpen(group, false);
        if (group.contains(document.activeElement)) toggle.focus();
        e.stopPropagation();
      } else if (e.key === 'ArrowDown' && e.target === toggle) {
        e.preventDefault();
        closeAll(group);
        setOpen(group, true);
        const first = group.querySelector('[data-dropdown-panel] a');
        if (first) first.focus();
      }
    });

    // Following a link would leave the panel open on a same-page anchor otherwise.
    group.querySelectorAll('[data-dropdown-panel] a').forEach((link) => {
      link.addEventListener('click', () => {
        if (isDesktop(group)) setOpen(group, false);
      });
    });
  });

  document.addEventListener('click', (e) => {
    groups.forEach((group) => {
      if (isDesktop(group) && !group.contains(e.target)) setOpen(group, false);
    });
  });

  // The mobile menu opens with every accordion shut.
  const dialog = document.getElementById('mobile-menu');
  if (dialog) {
    dialog.addEventListener('close', () => {
      groups.forEach((group) => {
        if (!isDesktop(group)) setOpen(group, false);
      });
    });
  }
}
