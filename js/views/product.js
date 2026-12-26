import { formatPhp } from '../store.js';
import {
  DEFAULT_COLOR_ID,
  getColorImages,
  getColorOption,
  getProductColorOptions,
} from '../data.js';
import { bindImageFallbacks, escapeHtml, initReveal } from '../dom.js';
import { icon } from '../icons.js';
import { productCardHtml } from '../components/product-card.js';

export function mountProduct(container, ctx, productId, initialColorId = DEFAULT_COLOR_ID) {
  let selectedSize = 'M';
  let quantity = 1;
  let activeImageIdx = 0;
  let selectedColorId = initialColorId || DEFAULT_COLOR_ID;

  container.innerHTML = '<div class="view product-view"></div>';
  const root = container.firstElementChild;

  function currentProduct() {
    return ctx.getProduct(productId);
  }

  function render() {
    const product = currentProduct();
    if (!product) {
      root.innerHTML = `
        <div class="container section">
          <div class="empty-card">
            <p class="empty-title">Design not found</p>
            <p class="empty-copy">This shirt design is no longer available in the catalog.</p>
            <button type="button" class="btn btn-primary btn-md" data-product-action="back">Back to Shop</button>
          </div>
        </div>`;
      return;
    }

    if (!product.sizes.includes(selectedSize)) selectedSize = product.sizes[0] ?? 'M';
    const colors = getProductColorOptions(product);
    const selectedColor = getColorOption(product, selectedColorId);
    selectedColorId = selectedColor.id;
    const images = getColorImages(product, selectedColorId);
    const activeImage = images[activeImageIdx] ?? images[0] ?? product.images[0];
    const related = ctx.state.products.filter((p) => p.id !== product.id).slice(0, 3);
    const soldOut = Boolean(product.soldOut);
    const colorOptions =
      colors.length > 1
        ? `<div class="color-options" role="group" aria-label="Select t-shirt color">
            ${colors
              .map(
                (color) => `
                  <button
                    type="button"
                    class="color-option${color.id === selectedColor.id ? ' is-active' : ''}"
                    style="--swatch:${escapeHtml(color.hex)}"
                    data-product-action="color"
                    data-color-id="${escapeHtml(color.id)}"
                    aria-label="${escapeHtml(color.name)}"
                    aria-pressed="${color.id === selectedColor.id}"
                    title="${escapeHtml(color.name)}"
                  ></button>`
              )
              .join('')}
          </div>`
        : `<span class="color-swatch" style="background-color:${escapeHtml(selectedColor.hex)}" title="${escapeHtml(selectedColor.name)}"></span>`;

    root.innerHTML = `
      <div class="container section">
        <div class="breadcrumb-row">
          <button type="button" class="link-btn" data-product-action="back">
            ${icon('arrow-left', 'i-16')}
            <span>Back to Shop</span>
          </button>
          <span class="breadcrumb-meta">2027 Collection · ${escapeHtml(product.collectionTheme)}</span>
        </div>

        <div class="pdp-grid">
          <div class="pdp-gallery">
            <div class="pdp-stage has-fallback">
              <div class="pdp-stage-glow" aria-hidden="true"></div>
              <div class="media-fallback" aria-hidden="true">
                ${icon('shirt', 'i-64')}
                <span>${escapeHtml(product.name)}</span>
              </div>
              <img class="pdp-image" src="${escapeHtml(activeImage.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(selectedColor.name)} — ${escapeHtml(activeImage.label)}" data-fallback />
            </div>

            ${
              images.length > 1
                ? `<div class="pdp-thumbs">
                    ${images
                      .map(
                        (img, idx) => `
                          <button type="button" class="pdp-thumb ${activeImageIdx === idx ? 'is-active' : ''}" data-product-action="image" data-index="${idx}">
                            <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.label)}" />
                            <span>${escapeHtml(img.label)}</span>
                          </button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>

          <div class="pdp-purchase">
            <div class="pdp-head">
              <p class="eyebrow">${escapeHtml(product.collectionTheme)}</p>
              <h1 class="pdp-title">${escapeHtml(product.name)}</h1>
              <p class="pdp-subtitle">${escapeHtml(product.subtitle)}</p>

              <div class="pdp-price-row">
                <span class="pdp-price">${formatPhp(product.price)}</span>
                <span class="pdp-stock">In Stock · Ready to Ship</span>
              </div>
            </div>

            <p class="pdp-description">${escapeHtml(product.description)}</p>

            <div class="pdp-color-row">
              <span class="pdp-color-label">Color: <span class="pdp-color-name">${escapeHtml(selectedColor.name)}</span></span>
              ${colorOptions}
            </div>

            <div>
              <div class="option-head">
                <span class="option-label">Select Size: <span class="text-accent">${escapeHtml(selectedSize)}</span></span>
                <button type="button" class="link-btn link-underline" data-product-action="size-guide">
                  ${icon('ruler', 'i-14')}
                  <span>Size Guide</span>
                </button>
              </div>
              <div class="size-grid size-grid-6">
                ${product.sizes
                  .map(
                    (size) => `
                      <button type="button" class="size-btn size-btn-lg ${selectedSize === size ? 'is-active' : ''}" data-product-action="size" data-size="${escapeHtml(size)}">${escapeHtml(size)}</button>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="pdp-actions">
              <div class="pdp-buy-row">
                <div class="stepper stepper-xl">
                  <button type="button" class="stepper-btn" data-product-action="qty-dec" aria-label="Decrease quantity">${icon('minus', 'i-16')}</button>
                  <span class="stepper-value stepper-wide">${quantity}</span>
                  <button type="button" class="stepper-btn" data-product-action="qty-inc" aria-label="Increase quantity">${icon('plus', 'i-16')}</button>
                </div>

                <button type="button" class="btn btn-primary btn-lg pdp-add" data-product-action="add" ${soldOut ? 'disabled' : ''}>
                  ${soldOut ? 'Sold Out' : `Add to Cart — ${formatPhp(product.price * quantity)}`}
                </button>
              </div>

              <button type="button" class="btn btn-outline btn-lg btn-block" data-product-action="buy" ${soldOut ? 'disabled' : ''}>
                ${soldOut ? 'Sold Out' : 'Buy Now'}
              </button>
            </div>

            <div class="pdp-section">
              <h2 class="pdp-section-title">Design Highlights</h2>
              <ul class="check-list check-list-sm">
                ${product.designHighlights.map((point) => `<li>${icon('check', 'i-14')}<span>${escapeHtml(point)}</span></li>`).join('')}
              </ul>
            </div>

            <div class="pdp-section">
              <h2 class="pdp-section-title">Garment &amp; Print Specifications</h2>
              <dl class="spec-list">
                <div><dt>Material</dt><dd>${escapeHtml(product.fabricSpecs.material)}</dd></div>
                <div><dt>Fabric Weight</dt><dd>${escapeHtml(product.fabricSpecs.weight)}</dd></div>
                <div><dt>Fit</dt><dd>${escapeHtml(product.fabricSpecs.fit)}</dd></div>
                <div><dt>Print Process</dt><dd>${escapeHtml(product.fabricSpecs.printMethod)}</dd></div>
                <div><dt>Care</dt><dd class="spec-care">${escapeHtml(product.fabricSpecs.care)}</dd></div>
              </dl>
            </div>

            <div class="pdp-section pdp-info-grid">
              <div class="info-tile">
                ${icon('truck', 'i-16')}
                <div>
                  <p class="info-tile-title">Nationwide Shipping</p>
                  <p class="info-tile-copy">2–4 days Metro Manila · 4–7 days Provincial. Free at ₱1,500+.</p>
                </div>
              </div>
              <div class="info-tile">
                ${icon('shield-check', 'i-16')}
                <div>
                  <p class="info-tile-title">PH Payments</p>
                  <p class="info-tile-copy">GCash, Maya, Cash on Delivery, or Bank Transfer.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <section class="related-section">
          <div class="related-head">
            <h2 class="section-title">More from the 2027 Drop</h2>
            <button type="button" class="link-btn link-accent" data-product-action="back">View All</button>
          </div>
          <div class="product-grid">${related.map((p, i) => productCardHtml(p, i)).join('')}</div>
        </section>
      </div>
    `;

    bindImageFallbacks(root);
    initReveal(root);
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-product-action]');
    if (!button) return;
    const product = currentProduct();
    const action = button.dataset.productAction;

    if (action === 'back') {
      ctx.navigate('shop');
      return;
    }
    if (action === 'size-guide') {
      ctx.openSizeGuide();
      return;
    }
    if (!product) return;

    if (action === 'image') {
      activeImageIdx = Number(button.dataset.index);
      render();
    } else if (action === 'color') {
      selectedColorId = button.dataset.colorId || DEFAULT_COLOR_ID;
      activeImageIdx = 0;
      render();
    } else if (action === 'size') {
      selectedSize = button.dataset.size;
      render();
    } else if (action === 'qty-dec') {
      quantity = Math.max(1, quantity - 1);
      render();
    } else if (action === 'qty-inc') {
      quantity = Math.min(20, quantity + 1);
      render();
    } else if (action === 'add') {
      if (!product.soldOut) ctx.addToCart(product, selectedSize, quantity, selectedColorId);
    } else if (action === 'buy') {
      if (!product.soldOut) ctx.buyNow(product, selectedSize, quantity, selectedColorId);
    }
  });

  render();

  return {
    refresh() {
      render();
    },
    destroy() {},
  };
}
