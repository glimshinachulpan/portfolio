const revealItems = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('js-reveal');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  revealItems.forEach(item => observer.observe(item));

  document.documentElement.classList.add('js-cases');
  const caseObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-active');
      caseObserver.unobserve(entry.target);
    }
  }, { threshold: 0.25 });

  document.querySelectorAll('.case').forEach(item => caseObserver.observe(item));
}
