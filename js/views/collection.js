import { filterAndSortProducts } from '../store.js';
import { bindImageFallbacks, escapeHtml, initReveal } from '../dom.js';
import { productCardHtml } from '../components/product-card.js';

const THEMES = [
  {
    id: 'All',
    label: 'All 2027 Drops',
    caption: 'Complete capsule of 7 original Checklitz 2027 shirt designs.',
  },
  {
    id: 'Fire Goat Zodiac',
    label: 'Fire Goat Zodiac',
    caption: 'Year of the Fire Goat crests, lucky lanterns, and varsity mascot prints.',
  },
  {
    id: 'Hello 2027 & Party',
    label: 'Hello 2027 & Party',
    caption: 'Fireworks, rainbow 2027 typography, disco balls, and geometric color-blocks.',
  },
  {
    id: '2027 Club Street',
    label: '2027 Club Street',
    caption: 'Dual-sided front & back neck crest tees with Y2K chrome 2027 artwork.',
  },
];

export function mountCollection(container, ctx) {
  let activeTheme = 'All';

  container.innerHTML = `
    <div class="view collection-view">
      <div class="container section">
        <section class="collection-hero reveal">
          <div class="collection-orb" aria-hidden="true"></div>

          <div class="collection-hero-copy">
            <p class="eyebrow">Seasonal Capsule Release</p>
            <h1 class="collection-title">2027 — NEW YEAR COLLECTION</h1>
            <p class="collection-lead">Designed to bring festive celebration artwork into clean, wearable silhouettes. Explore vibrant Hello 2027 typography, auspicious Year of the Fire Goat zodiac emblems, and limited dual-print 2027 Club editions on signature Royal Cobalt tees.</p>
          </div>

          <div class="collection-previews" data-collection-previews></div>
        </section>

        <div class="collection-filter-bar">
          <div class="pill-group" role="group" aria-label="Filter 2027 collection by theme">
            ${THEMES.map(
              (theme) => `
                <button type="button" class="pill-btn ${theme.id === 'All' ? 'is-active' : ''}" data-collection-theme="${escapeHtml(theme.id)}">${escapeHtml(theme.label)}</button>`
            ).join('')}
          </div>
          <p class="collection-caption" data-collection-caption></p>
        </div>

        <div data-collection-grid></div>
      </div>
    </div>
  `;

  const root = container.firstElementChild;
  const previewsEl = root.querySelector('[data-collection-previews]');
  const captionEl = root.querySelector('[data-collection-caption]');
  const gridEl = root.querySelector('[data-collection-grid]');

  function renderPreviews() {
    const products = ctx.state.products;
    const picks = [products[0], products[2], products[4]]
      .map((item) => item ?? products[0])
      .filter(Boolean);
    previewsEl.innerHTML = picks
      .map(
        (item, idx) => `
          <button type="button" class="collection-preview ${idx === 1 ? 'is-raised' : ''}" data-action="select-product" data-id="${escapeHtml(item.id)}" aria-label="View ${escapeHtml(item.name)}">
            <img src="${escapeHtml(item.images[0].src)}" alt="${escapeHtml(item.name)}" />
          </button>`
      )
      .join('');
    bindImageFallbacks(previewsEl);
  }

  function renderList() {
    const items = filterAndSortProducts(ctx.state.products, {
      theme: activeTheme,
      sort: 'featured',
    });
    const currentTheme = THEMES.find((t) => t.id === activeTheme) ?? THEMES[0];
    captionEl.textContent = currentTheme.caption;

    root.querySelectorAll('[data-collection-theme]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.collectionTheme === activeTheme);
    });

    gridEl.innerHTML = items.length
      ? `<div class="product-grid">${items.map((p, i) => productCardHtml(p, i)).join('')}</div>`
      : '<div class="empty-card"><p class="empty-title">No designs in this drop yet</p><p class="empty-copy">Try another collection theme.</p></div>';
    bindImageFallbacks(gridEl);
    initReveal(gridEl);
  }

  root.addEventListener('click', (event) => {
    const themeButton = event.target.closest('[data-collection-theme]');
    if (!themeButton) return;
    activeTheme = themeButton.dataset.collectionTheme;
    renderList();
  });

  renderPreviews();
  renderList();

  return {
    refresh() {
      renderPreviews();
      renderList();
    },
    destroy() {},
  };
}
