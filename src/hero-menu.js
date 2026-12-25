const menu = document.querySelector('[data-contact-menu]');

if (menu) {
  const button = menu.querySelector('button');
  const setOpen = open => {
    menu.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  };

  menu.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') setOpen(true);
  });
  menu.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !menu.contains(document.activeElement)) setOpen(false);
  });
  menu.addEventListener('focusin', () => setOpen(true));
  menu.addEventListener('focusout', event => {
    if (!menu.contains(event.relatedTarget)) setOpen(false);
  });
  button.addEventListener('click', () => {
    if (matchMedia('(hover: hover)').matches) setOpen(true);
    else setOpen(!menu.classList.contains('is-open'));
  });
  document.querySelectorAll('.case-more[href="#top"]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      document.querySelector('#top').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      setOpen(true);
      button.focus({ preventScroll: true });
    });
  });
  document.addEventListener('pointerdown', event => {
    if (!menu.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      setOpen(false);
      button.focus();
    }
  });
}
