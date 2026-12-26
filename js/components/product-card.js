import { formatPhp } from '../store.js';
import { DEFAULT_COLOR_ID, getColorImages, getProductColorOptions } from '../data.js';
import { escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

export function productCardHtml(product, index = 0) {
  const colors = getProductColorOptions(product);
  const defaultColor = colors.find((color) => color.id === DEFAULT_COLOR_ID) ?? colors[0];
  const defaultImages = getColorImages(product, defaultColor.id);
  const hasBack = defaultImages.length > 1;
  const front = defaultImages[0] ?? product.images[0];
  const back = hasBack ? defaultImages[1] : null;
  const delay = Math.min(index * 50, 250);
  const soldOut = Boolean(product.soldOut);
  const colorDots =
    colors.length > 1
      ? `
        <div class="product-colors" role="group" aria-label="Preview colors for ${escapeHtml(product.name)}">
          ${colors
            .map(
              (color) => `
                <button
                  type="button"
                  class="product-color-dot${color.id === defaultColor.id ? ' is-active' : ''}"
                  style="--swatch:${escapeHtml(color.hex)}"
                  data-card-color="${escapeHtml(color.id)}"
                  data-id="${escapeHtml(product.id)}"
                  aria-label="Show ${escapeHtml(color.name)}"
                  aria-pressed="${color.id === defaultColor.id}"
                  title="${escapeHtml(color.name)}"
                ></button>
              `
            )
            .join('')}
        </div>`
      : '';

  return `
    <article class="product-card reveal" style="--reveal-delay:${delay}ms" data-selected-color="${escapeHtml(defaultColor.id)}">
      <div class="product-media has-fallback${hasBack ? ' has-back' : ''}">
        <div class="product-glow" aria-hidden="true"></div>
        <button type="button" class="product-open" data-action="select-product" data-id="${escapeHtml(product.id)}" aria-label="View details for ${escapeHtml(product.name)}">
          <img class="product-img product-img-front" src="${escapeHtml(front.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(defaultColor.name)} — ${escapeHtml(front.label)}" data-fallback />
          ${back ? `<img class="product-img product-img-back" src="${escapeHtml(back.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(defaultColor.name)} — ${escapeHtml(back.label)}" data-fallback />` : ''}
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

          <p class="product-sub">${escapeHtml(colors.length > 1 ? `${colors.length} Colors` : defaultColor.name)} · XS–2XL</p>
          ${colorDots}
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
