const articleHeader = document.querySelector('.article-header');
if (articleHeader) {
  const syncArticleHeaderHeight = () => document.body.style.setProperty('--article-header-height', `${articleHeader.offsetHeight}px`);
  syncArticleHeaderHeight();
  new ResizeObserver(syncArticleHeaderHeight).observe(articleHeader);
}
const articleLinks = [...document.querySelectorAll('.article-toc a')];
const articleSections = articleLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
const updateArticlePosition = () => {
  const passed = articleSections.filter(section => section.getBoundingClientRect().top <= 150);
  const current = passed.at(-1) || articleSections[0];
  articleLinks.forEach(link => {
    if (current && link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
};
let articleUpdatePending = false;
addEventListener('scroll', () => {
  if (articleUpdatePending) return;
  articleUpdatePending = true;
  requestAnimationFrame(() => { updateArticlePosition(); articleUpdatePending = false; });
}, { passive: true });
updateArticlePosition();
