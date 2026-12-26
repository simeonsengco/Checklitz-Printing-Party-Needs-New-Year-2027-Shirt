import { formatPhp } from '../store.js';
import { escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

export function productCardHtml(product, index = 0) {
  const hasBack = product.images.length > 1;
  const front = product.images[0];
  const back = hasBack ? product.images[1] : null;
  const delay = Math.min(index * 50, 250);
  const soldOut = Boolean(product.soldOut);

  return `
    <article class="product-card reveal" style="--reveal-delay:${delay}ms">
      <div class="product-media has-fallback${hasBack ? ' has-back' : ''}">
        <div class="product-glow" aria-hidden="true"></div>
        <button type="button" class="product-open" data-action="select-product" data-id="${escapeHtml(product.id)}" aria-label="View details for ${escapeHtml(product.name)}">
          <img class="product-img product-img-front" src="${escapeHtml(front.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(front.label)}" data-fallback />
          ${back ? `<img class="product-img product-img-back" src="${escapeHtml(back.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(back.label)}" data-fallback />` : ''}
        </button>

        <div class="media-fallback" aria-hidden="true">
          ${icon('shirt', 'i-48')}
          <span>${escapeHtml(product.name)}</span>
        </div>

        <button type="button" class="quick-view-trigger" data-action="quick-view" data-id="${escapeHtml(product.id)}" aria-label="Quick view ${escapeHtml(product.name)}">
          ${icon('eye', 'i-14')}
          <span class="hide-sm">Quick View</span>
        </button>

        ${hasBack ? '<span class="back-badge"><span class="back-badge-front">Front + Back</span><span class="back-badge-hover">Back Print</span></span>' : ''}

        ${soldOut ? '<div class="sold-out-overlay" aria-hidden="true"><span>Sold Out</span></div>' : ''}
      </div>

      <div class="product-info">
        <div>
          <div class="product-meta">
            <span>${escapeHtml(product.collectionTheme)}</span>
            ${product.tag ? `<span aria-hidden="true">·</span><span class="product-tag">${escapeHtml(product.tag)}</span>` : ''}
          </div>

          <h3 class="product-name">
            <button type="button" data-action="select-product" data-id="${escapeHtml(product.id)}">${escapeHtml(product.name)}</button>
          </h3>

          <p class="product-sub">${escapeHtml(product.colorName)} · XS–2XL</p>
        </div>

        <div class="product-buy">
          ${product.compareAtPrice && product.compareAtPrice > product.price ? `<span class="compare-at">${formatPhp(product.compareAtPrice)}</span>` : ''}
          <span class="product-price">${formatPhp(product.price)}</span>
          <button type="button" class="product-add" data-action="quick-add" data-id="${escapeHtml(product.id)}" ${soldOut ? 'disabled' : ''}>
            ${icon('shopping-bag', 'i-14')}
            <span class="add-label">${soldOut ? 'Sold Out' : 'Add to Cart'}</span>
          </button>
        </div>
      </div>
    </article>
  `;
}
