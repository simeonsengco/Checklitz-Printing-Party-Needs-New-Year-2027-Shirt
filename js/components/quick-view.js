import { formatPhp } from '../store.js';
import {
  DEFAULT_COLOR_ID,
  getColorImages,
  getColorOption,
  getProductColorOptions,
} from '../data.js';
import { bindImageFallbacks, escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

export function mountQuickView(container, ctx) {
  let productId = null;
  let selectedColorId = DEFAULT_COLOR_ID;
  let selectedSize = 'M';
  let quantity = 1;
  let imageIndex = 0;

  const root = document.createElement('div');
  root.className = 'overlay modal-overlay qv-overlay';
  root.hidden = true;
  container.appendChild(root);

  function currentProduct() {
    return productId ? ctx.getProduct(productId) : null;
  }

  function render() {
    const product = currentProduct();
    if (!product) return;
    const colors = getProductColorOptions(product);
    const selectedColor = getColorOption(product, selectedColorId);
    selectedColorId = selectedColor.id;
    const images = getColorImages(product, selectedColorId);
    const activeImage = images[imageIndex] ?? images[0] ?? product.images[0];
    const colorOptions =
      colors.length > 1
        ? `
          <div class="qv-section">
            <div class="option-head">
              <span class="option-label">Color: <span class="text-accent">${escapeHtml(selectedColor.name)}</span></span>
            </div>
            <div class="color-options" role="group" aria-label="Select t-shirt color">
              ${colors
                .map(
                  (color) => `
                    <button
                      type="button"
                      class="color-option${color.id === selectedColor.id ? ' is-active' : ''}"
                      style="--swatch:${escapeHtml(color.hex)}"
                      data-qv="color"
                      data-color-id="${escapeHtml(color.id)}"
                      aria-label="${escapeHtml(color.name)}"
                      aria-pressed="${color.id === selectedColor.id}"
                      title="${escapeHtml(color.name)}"
                    ></button>`
                )
                .join('')}
            </div>
          </div>`
        : '';

    root.innerHTML = `
      <div class="modal-card qv-card" role="dialog" aria-modal="true" aria-labelledby="quick-view-title">
        <button type="button" class="modal-close" data-qv="close" aria-label="Close quick view">${icon('x', 'i-16')}</button>

        <div class="qv-stage has-fallback">
          <div class="qv-image-wrap">
            <div class="media-fallback" aria-hidden="true">
              ${icon('shirt', 'i-48')}
              <span>${escapeHtml(product.name)}</span>
            </div>
            <img class="qv-image" src="${escapeHtml(activeImage.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(selectedColor.name)} — ${escapeHtml(activeImage.label)}" data-fallback />
          </div>

          ${
            images.length > 1
              ? `<div class="pill-tabs">
                  ${images
                    .map(
                      (img, idx) => `
                        <button type="button" class="pill-tab ${idx === imageIndex ? 'is-active' : ''}" data-qv="image" data-index="${idx}">${escapeHtml(img.label)}</button>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div class="qv-info">
          <div>
            <p class="eyebrow-sm">${escapeHtml(product.collectionTheme)} · ${escapeHtml(selectedColor.name)}</p>
            <h2 id="quick-view-title" class="qv-title">${escapeHtml(product.name)}</h2>
            <p class="qv-price">${formatPhp(product.price)}</p>
            <p class="qv-description">${escapeHtml(product.description)}</p>

            ${colorOptions}

            <div class="qv-section">
              <div class="option-head">
                <span class="option-label">Size: <span class="text-accent">${escapeHtml(selectedSize)}</span></span>
                <button type="button" class="link-btn link-underline" data-qv="size-guide">
                  ${icon('ruler', 'i-14')}
                  <span>Size Guide</span>
                </button>
              </div>
              <div class="size-grid size-grid-6">
                ${product.sizes
                  .map(
                    (size) => `
                      <button type="button" class="size-btn ${selectedSize === size ? 'is-active' : ''}" data-qv="size" data-size="${escapeHtml(size)}">${escapeHtml(size)}</button>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="qv-qty-row">
              <span class="option-label">Quantity</span>
              <div class="stepper stepper-lg">
                <button type="button" class="stepper-btn" data-qv="qty-dec" aria-label="Decrease quantity">${icon('minus', 'i-14')}</button>
                <span class="stepper-value stepper-wide">${quantity}</span>
                <button type="button" class="stepper-btn" data-qv="qty-inc" aria-label="Increase quantity">${icon('plus', 'i-14')}</button>
              </div>
            </div>
          </div>

          <div class="qv-actions">
            <button type="button" class="btn btn-primary btn-block btn-lg" data-qv="add" ${product.soldOut ? 'disabled' : ''}>
              ${product.soldOut ? 'Sold Out' : `Add to Cart — ${formatPhp(product.price * quantity)}`}
            </button>
            <button type="button" class="btn btn-outline btn-block btn-sm" data-qv="full">
              <span>View Full Product Details</span>
              ${icon('arrow-right', 'i-14')}
            </button>
          </div>
        </div>
      </div>
    `;

    bindImageFallbacks(root);
  }

  function open(id, colorId = DEFAULT_COLOR_ID) {
    productId = id;
    selectedColorId = colorId || DEFAULT_COLOR_ID;
    selectedSize = 'M';
    quantity = 1;
    imageIndex = 0;
    root.hidden = false;
    render();
    requestAnimationFrame(() => {
      if (!root.hidden) root.classList.add('is-open');
    });
  }

  function close() {
    productId = null;
    root.hidden = true;
    root.classList.remove('is-open');
    root.innerHTML = '';
  }

  root.addEventListener('click', (event) => {
    if (event.target === root) {
      close();
      return;
    }
    const button = event.target.closest('[data-qv]');
    if (!button) return;
    const action = button.dataset.qv;
    const product = currentProduct();
    if (!product) return;

    if (action === 'close') close();
    else if (action === 'size') {
      selectedSize = button.dataset.size;
      render();
    } else if (action === 'color') {
      selectedColorId = button.dataset.colorId || DEFAULT_COLOR_ID;
      imageIndex = 0;
      render();
    } else if (action === 'qty-dec') {
      quantity = Math.max(1, quantity - 1);
      render();
    } else if (action === 'qty-inc') {
      quantity = Math.min(20, quantity + 1);
      render();
    } else if (action === 'image') {
      imageIndex = Number(button.dataset.index);
      render();
    } else if (action === 'size-guide') {
      ctx.openSizeGuide();
    } else if (action === 'add') {
      if (product.soldOut) return;
      const chosenSize = selectedSize;
      const chosenQty = quantity;
      const chosenColor = selectedColorId;
      close();
      ctx.addToCart(product, chosenSize, chosenQty, chosenColor);
    } else if (action === 'full') {
      const chosenColor = selectedColorId;
      close();
      ctx.openProduct(product.id, chosenColor);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && productId) close();
  });

  return { open, close, update() {} };
}
