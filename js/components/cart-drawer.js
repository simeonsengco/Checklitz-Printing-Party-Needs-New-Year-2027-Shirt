import { FREE_SHIPPING_THRESHOLD } from '../data.js';
import { formatPhp } from '../store.js';
import { bindImageFallbacks, escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

export function mountCartDrawer(container, ctx) {
  let isOpen = false;

  const overlay = document.createElement('div');
  overlay.className = 'overlay cart-overlay';
  overlay.hidden = true;
  container.appendChild(overlay);

  function render() {
    const { cart, products } = ctx.state;
    const summary = ctx.cartSummary();
    const productMap = new Map(products.map((p) => [p.id, p]));
    const progressPercent = Math.min(
      100,
      Math.round((summary.subtotal / FREE_SHIPPING_THRESHOLD) * 100)
    );

    const itemsHtml =
      cart.length === 0
        ? `
          <div class="cart-empty">
            <div class="cart-empty-icon">${icon('shopping-bag', 'i-24')}</div>
            <p class="cart-empty-title">Your shopping bag is empty</p>
            <p class="cart-empty-copy">Explore the 2027 New Year Collection and add your favorite shirt designs.</p>
            <button type="button" class="btn btn-primary" data-cart-action="continue">Shop 2027 Tees</button>
          </div>`
        : cart
            .map((item) => {
              const product = productMap.get(item.productId);
              if (!product) return '';
              return `
                <div class="cart-item">
                  <div class="cart-thumb has-fallback">
                    <div class="media-fallback" aria-hidden="true">${icon('shirt', 'i-20')}</div>
                    <img src="${escapeHtml(product.images[0].src)}" alt="${escapeHtml(product.name)}" data-fallback />
                  </div>
                  <div class="cart-item-body">
                    <div class="cart-item-top">
                      <div>
                        <h3 class="cart-item-name">${escapeHtml(product.name)}</h3>
                        <p class="cart-item-meta">Size ${escapeHtml(item.size)} · ${escapeHtml(product.colorName)}</p>
                      </div>
                      <button type="button" class="cart-remove" data-cart-action="remove" data-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" aria-label="Remove ${escapeHtml(product.name)} size ${escapeHtml(item.size)}">
                        ${icon('trash-2', 'i-16')}
                      </button>
                    </div>
                    <div class="cart-item-bottom">
                      <div class="stepper">
                        <button type="button" class="stepper-btn" data-cart-action="dec" data-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" aria-label="Decrease quantity for ${escapeHtml(product.name)}">${icon('minus', 'i-14')}</button>
                        <span class="stepper-value">${item.quantity}</span>
                        <button type="button" class="stepper-btn" data-cart-action="inc" data-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" aria-label="Increase quantity for ${escapeHtml(product.name)}">${icon('plus', 'i-14')}</button>
                      </div>
                      <span class="cart-line-total">${formatPhp(product.price * item.quantity)}</span>
                    </div>
                  </div>
                </div>`;
            })
            .join('');

    overlay.innerHTML = `
      <aside class="cart-panel" role="dialog" aria-modal="true" aria-label="Shopping cart">
        <div class="cart-header">
          <div class="cart-title-wrap">
            ${icon('shopping-bag', 'i-20')}
            <h2 class="cart-title">Your Bag (${summary.itemsCount})</h2>
          </div>
          <button type="button" class="icon-btn" data-cart-action="close" aria-label="Close shopping cart">${icon('x', 'i-20')}</button>
        </div>

        ${
          summary.itemsCount > 0
            ? `
          <div class="shipping-progress">
            <p class="shipping-progress-text">
              ${
                summary.qualifiesForFreeShipping
                  ? '<span class="text-success-strong">You unlocked Free Nationwide Shipping!</span>'
                  : `Add <span class="mono-strong">${formatPhp(summary.freeShippingRemaining)}</span> more for Free Nationwide Shipping`
              }
            </p>
            <div class="progress-track">
              <div class="progress-fill ${summary.qualifiesForFreeShipping ? 'is-success' : ''}" style="width:${progressPercent}%"></div>
            </div>
          </div>`
            : ''
        }

        <div class="cart-items">${itemsHtml}</div>

        ${
          cart.length > 0
            ? `
          <div class="cart-summary">
            <div class="cart-summary-rows">
              <div class="summary-row"><span>Subtotal</span><span class="summary-value">${formatPhp(summary.subtotal)}</span></div>
              <div class="summary-row"><span>Shipping (Nationwide PH)</span><span class="summary-value">${summary.shippingFee === 0 ? 'Free' : formatPhp(summary.shippingFee)}</span></div>
              <div class="summary-row summary-total"><span>Estimated Total</span><span>${formatPhp(summary.total)}</span></div>
            </div>
            <button type="button" class="btn btn-primary btn-block btn-lg" data-cart-action="checkout" data-testid="proceed-to-checkout-button">
              <span>Proceed to Checkout</span>
              ${icon('arrow-right', 'i-16')}
            </button>
          </div>`
            : ''
        }
      </aside>
    `;

    bindImageFallbacks(overlay);
  }

  function close() {
    isOpen = false;
    overlay.hidden = true;
    overlay.classList.remove('is-open');
  }

  function open() {
    isOpen = true;
    overlay.hidden = false;
    render();
    requestAnimationFrame(() => {
      if (isOpen) overlay.classList.add('is-open');
    });
  }

  function update() {
    if (!isOpen) return;
    render();
  }

  overlay.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cart-action]');
    if (!button) {
      if (!event.target.closest('.cart-panel')) close();
      return;
    }
    const action = button.dataset.cartAction;
    const { productId, size } = button.dataset;

    if (action === 'close') close();
    else if (action === 'continue') {
      close();
      ctx.navigate('shop');
    } else if (action === 'checkout') {
      close();
      ctx.onCheckoutFromCart();
    } else if (action === 'remove') {
      ctx.removeItem(productId, size);
    } else if (action === 'dec' || action === 'inc') {
      const item = ctx.state.cart.find(
        (entry) => entry.productId === productId && entry.size === size
      );
      if (!item) return;
      ctx.updateQuantity(
        productId,
        size,
        action === 'inc' ? item.quantity + 1 : item.quantity - 1
      );
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) close();
  });

  return { open, close, update };
}
