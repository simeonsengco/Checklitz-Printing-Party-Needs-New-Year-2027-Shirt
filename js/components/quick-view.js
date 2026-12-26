import { formatPhp } from '../store.js';
import { bindImageFallbacks, escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

export function mountQuickView(container, ctx) {
  let productId = null;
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
    const activeImage = product.images[imageIndex] ?? product.images[0];

    root.innerHTML = `
      <div class="modal-card qv-card" role="dialog" aria-modal="true" aria-labelledby="quick-view-title">
        <button type="button" class="modal-close" data-qv="close" aria-label="Close quick view">${icon('x', 'i-16')}</button>

        <div class="qv-stage has-fallback">
          <div class="qv-image-wrap">
            <div class="media-fallback" aria-hidden="true">
              ${icon('shirt', 'i-48')}
              <span>${escapeHtml(product.name)}</span>
            </div>
            <img class="qv-image" src="${escapeHtml(activeImage.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(activeImage.label)}" data-fallback />
          </div>

          ${
            product.images.length > 1
              ? `<div class="pill-tabs">
                  ${product.images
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
            <p class="eyebrow-sm">${escapeHtml(product.collectionTheme)} · ${escapeHtml(product.colorName)}</p>
            <h2 id="quick-view-title" class="qv-title">${escapeHtml(product.name)}</h2>
            <p class="qv-price">${formatPhp(product.price)}</p>
            <p class="qv-description">${escapeHtml(product.description)}</p>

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

  function open(id) {
    productId = id;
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
      close();
      ctx.addToCart(product, chosenSize, chosenQty);
    } else if (action === 'full') {
      close();
      ctx.openProduct(product.id);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && productId) close();
  });

  return { open, close, update() {} };
}
