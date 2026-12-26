import {
  BUSINESS_INFO,
  DEFAULT_COLOR_ID,
  PH_PROVINCES,
  getColorImages,
  getColorName,
} from '../data.js';
import {
  formatPhp,
  getPaymentMethodSummary,
  validateCheckoutForm,
} from '../store.js';
import { escapeHtml, readFileAsDataURL } from '../dom.js';
import { icon } from '../icons.js';
import { submitOrder } from '../api.js';

const EWALLET_NUMBER = '09934039625';

const LANDBANK_DETAILS = {
  name: 'Land Bank of the Philippines (LandBank)',
  accountType: 'Savings Account',
  accountName: 'Simeon Sengco III',
  accountNo: '0486223324',
};

const PAYMENT_OPTIONS = [
  { id: 'gcash', label: 'GCash', description: 'Send via GCash to 09934039625', icon: 'smartphone' },
  { id: 'maya', label: 'Maya', description: 'Send via Maya to 09934039625', icon: 'credit-card' },
  { id: 'cod', label: 'Cash on Delivery (COD)', description: 'Pay the courier in cash when your parcel arrives', icon: 'truck' },
  {
    id: 'bank-transfer',
    label: 'Bank Transfer (Land Bank)',
    description: 'InstaPay or PESONet transfer to Land Bank Savings Account',
    icon: 'landmark',
  },
];

const PAYMENT_METHOD_LABELS = {
  gcash: 'GCash',
  maya: 'Maya',
  cod: 'Cash on Delivery (COD)',
  'bank-transfer': 'Bank Transfer (Land Bank)',
};

export function mountCheckout(container, ctx) {
  let form = {
    fullName: '',
    email: '',
    contactNumber: '',
    address: '',
    city: '',
    province: 'Metro Manila (NCR)',
    postalCode: '',
    paymentMethod: 'gcash',
    bankProvider: 'LandBank',
    codChangeFor: 'Exact Amount',
    notes: '',
    referenceNumber: '',
    ewalletNumber: '',
    ewalletAccountName: '',
    bankAccountNumber: '',
    bankAccountName: '',
    bankName: '',
  };
  let errors = {};
  let paymentProof = null;
  let paymentProofPreview = null;
  let copiedKey = null;
  let submitting = false;
  let copyTimer = null;

  container.innerHTML = '<div class="view checkout-view"></div>';
  const root = container.firstElementChild;

  function setSubmitting(next) {
    submitting = next;
    const button = root.querySelector('[data-checkout-submit]');
    if (!button) return;
    button.disabled = next;
    if (next) {
      button.innerHTML =
        '<span class="spinner" aria-hidden="true"></span><span>Processing...</span>';
    } else {
      const summary = ctx.cartSummary();
      button.innerHTML = `${icon('shield-check', 'i-16')}<span>Place Order — ${formatPhp(summary.total)}</span>`;
    }
  }

  function renderSummary() {
    const summaryEl = root.querySelector('[data-checkout-summary]');
    if (!summaryEl) return;
    const { cart, products } = ctx.state;
    const summary = ctx.cartSummary();
    const productMap = new Map(products.map((p) => [p.id, p]));

    summaryEl.innerHTML = `
      <h2 class="checkout-summary-title">Order Summary (${summary.itemsCount} item${summary.itemsCount === 1 ? '' : 's'})</h2>

      <div class="checkout-summary-items">
        ${cart
          .map((item) => {
            const product = productMap.get(item.productId);
            if (!product) return '';
            const lineColorId = item.colorId || DEFAULT_COLOR_ID;
            const colorName = getColorName(product, lineColorId);
            const thumb = getColorImages(product, lineColorId)[0] ?? product.images[0];
            return `
              <div class="checkout-item">
                <div class="checkout-thumb has-fallback">
                  <div class="media-fallback" aria-hidden="true">${icon('shirt', 'i-20')}</div>
                  <img src="${escapeHtml(thumb.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(colorName)}" data-fallback />
                </div>
                <div class="checkout-item-info">
                  <p class="checkout-item-name">${escapeHtml(product.name)}</p>
                  <p class="checkout-item-meta">Size ${escapeHtml(item.size)} · ${escapeHtml(colorName)} × ${item.quantity}</p>
                </div>
                <span class="checkout-item-total">${formatPhp(product.price * item.quantity)}</span>
              </div>`;
          })
          .join('')}
      </div>

      <div class="checkout-totals">
        <div class="summary-row"><span>Subtotal</span><span class="summary-value">${formatPhp(summary.subtotal)}</span></div>
        <div class="summary-row"><span>Nationwide Shipping</span><span class="summary-value">${summary.shippingFee === 0 ? 'Free' : formatPhp(summary.shippingFee)}</span></div>
        <div class="summary-row summary-total"><span>Total Amount</span><span>${formatPhp(summary.total)}</span></div>
      </div>
    `;

    const totalLabel = root.querySelector('[data-checkout-total-label]');
    if (totalLabel && !submitting) totalLabel.textContent = `Place Order — ${formatPhp(summary.total)}`;
  }

  function errorHtml(key) {
    return errors[key] ? `<p class="field-error">${escapeHtml(errors[key])}</p>` : '';
  }

  function proofUploaderHtml(label) {
    if (paymentProofPreview) {
      return `
        <div class="proof-preview">
          <img src="${paymentProofPreview}" alt="Payment proof preview" />
          <button type="button" class="proof-remove" data-checkout-action="remove-proof" aria-label="Remove proof">${icon('x', 'i-14')}</button>
        </div>
        ${errorHtml('paymentProof')}`;
    }
    return `
      <label class="upload-box">
        ${icon('upload', 'i-32')}
        <span class="upload-title">${escapeHtml(label)}</span>
        <span class="upload-hint">JPG/PNG, max 5MB</span>
        <input type="file" accept="image/*" class="sr-only" data-proof-input aria-label="Upload payment proof" />
      </label>
      ${errorHtml('paymentProof')}`;
  }

  function renderPanel() {
    const panel = root.querySelector('[data-checkout-panel]');
    if (!panel) return;
    const method = form.paymentMethod;
    const summary = ctx.cartSummary();

    let html = '';

    if (method === 'gcash' || method === 'maya') {
      const label = method === 'gcash' ? 'GCash' : 'Maya';
      html = `
        <div class="panel-head">
          <p class="panel-title">${label} Payment Details</p>
          <span class="panel-badge">${label} Wallet Transfer</span>
        </div>
        <div class="payment-detail-box">
          <p>Recipient: <span class="strong">${escapeHtml(BUSINESS_INFO.name)}</span></p>
          <div class="copy-row">
            <p class="copy-number">${label} Number: ${EWALLET_NUMBER}</p>
            <button type="button" class="copy-btn" data-checkout-copy="ewallet">
              ${copiedKey === 'ewallet' ? `${icon('check', 'i-12 text-emerald')}<span>Copied</span>` : `${icon('copy', 'i-12')}<span>Copy No.</span>`}
            </button>
          </div>
        </div>
        <p class="panel-note">Send ${formatPhp(summary.total)} to ${label} number ${EWALLET_NUMBER} and attach your Order Number.</p>

        <div class="proof-section">
          <p class="proof-label">Proof of Payment</p>
          ${proofUploaderHtml(`Upload ${label} Screenshot`)}
          <div class="field">
            <label class="field-label" for="reference-number">Reference Number *</label>
            <input id="reference-number" name="referenceNumber" type="text" class="input" placeholder="Enter transaction/reference number" value="${escapeHtml(form.referenceNumber)}" />
            ${errorHtml('referenceNumber')}
          </div>
          <div class="field">
            <label class="field-label" for="ewallet-number">Your ${label} Number *</label>
            <input id="ewallet-number" name="ewalletNumber" type="tel" inputmode="tel" class="input" placeholder="0917 123 4567" value="${escapeHtml(form.ewalletNumber)}" />
            ${errorHtml('ewalletNumber')}
          </div>
          <div class="field">
            <label class="field-label" for="ewallet-account-name">Your ${label} Account Name *</label>
            <input id="ewallet-account-name" name="ewalletAccountName" type="text" class="input" placeholder="Juan Dela Cruz" value="${escapeHtml(form.ewalletAccountName)}" />
            ${errorHtml('ewalletAccountName')}
          </div>
        </div>
      `;
    } else if (method === 'cod') {
      html = `
        <p class="panel-title">Cash on Delivery Verification — Amount Due: <span class="mono">${formatPhp(summary.total)}</span></p>
        <p class="panel-copy">Available nationwide. Let our courier know if you need change:</p>
        <div class="chip-row">
          ${['Exact Amount', '₱1,000 Bill', '₱2,000 Bill']
            .map(
              (opt) => `
                <button type="button" class="chip ${form.codChangeFor === opt ? 'is-active' : ''}" data-checkout-cod="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`
            )
            .join('')}
        </div>
      `;
    } else if (method === 'bank-transfer') {
      html = `
        <div class="panel-head">
          <p class="panel-title">Bank Transfer — InstaPay / PESONet</p>
          <span class="panel-badge">${LANDBANK_DETAILS.accountType}</span>
        </div>
        <div class="payment-detail-box">
          <p>Bank: <span class="strong">${escapeHtml(LANDBANK_DETAILS.name)}</span></p>
          <p>Account Name: <span class="strong">${escapeHtml(LANDBANK_DETAILS.accountName)}</span></p>
          <div class="copy-row">
            <p class="copy-number">Savings Account: ${LANDBANK_DETAILS.accountNo}</p>
            <button type="button" class="copy-btn" data-checkout-copy="landbank">
              ${copiedKey === 'landbank' ? `${icon('check', 'i-12 text-emerald')}<span>Copied</span>` : `${icon('copy', 'i-12')}<span>Copy No.</span>`}
            </button>
          </div>
        </div>

        <div class="proof-section">
          <p class="proof-label">Proof of Payment</p>
          ${proofUploaderHtml('Upload Bank Transfer Receipt')}
          <div class="field">
            <label class="field-label" for="reference-number-bank">Reference Number *</label>
            <input id="reference-number-bank" name="referenceNumber" type="text" class="input" placeholder="Enter transaction/reference number" value="${escapeHtml(form.referenceNumber)}" />
            ${errorHtml('referenceNumber')}
          </div>
          <div class="field">
            <label class="field-label" for="bank-account-number">Bank Account Number *</label>
            <input id="bank-account-number" name="bankAccountNumber" type="text" class="input" placeholder="1234567890" value="${escapeHtml(form.bankAccountNumber)}" />
            ${errorHtml('bankAccountNumber')}
          </div>
          <div class="field">
            <label class="field-label" for="bank-account-name">Bank Account Name *</label>
            <input id="bank-account-name" name="bankAccountName" type="text" class="input" placeholder="Juan Dela Cruz" value="${escapeHtml(form.bankAccountName)}" />
            ${errorHtml('bankAccountName')}
          </div>
          <div class="field">
            <label class="field-label" for="bank-name">Bank Name *</label>
            <input id="bank-name" name="bankName" type="text" class="input" placeholder="Land Bank, BDO, BPI, etc." value="${escapeHtml(form.bankName)}" />
            ${errorHtml('bankName')}
          </div>
        </div>
      `;
    }

    panel.innerHTML = html;
  }

  function renderConfirmation() {
    const lastOrder = ctx.state.lastOrder;
    const paymentInfo = getPaymentMethodSummary(lastOrder.customer);
    root.innerHTML = `
      <div class="container confirmation-section">
        <div class="confirmation-card">
          <div class="confirmation-head">
            ${icon('check-circle-2', 'i-32 text-emerald')}
            <div>
              <p class="confirmation-eyebrow">Order Confirmed</p>
              <h1 class="confirmation-title">Order #${escapeHtml(lastOrder.orderNumber)} — Preparing Shipment</h1>
              <p class="confirmation-sub">Thank you, ${escapeHtml(lastOrder.customer.fullName)}. A copy of this summary is ready for ${escapeHtml(lastOrder.customer.email)}. No live payment was charged.</p>
            </div>
          </div>

          <div class="confirmation-grid">
            <div>
              <h2 class="detail-label">Shipping Destination</h2>
              <p class="strong">${escapeHtml(lastOrder.customer.fullName)}</p>
              <p class="muted">${escapeHtml(lastOrder.customer.contactNumber)}</p>
              <p class="muted mt-1">${escapeHtml(lastOrder.customer.address)}, ${escapeHtml(lastOrder.customer.city)}, ${escapeHtml(lastOrder.customer.province)} ${escapeHtml(lastOrder.customer.postalCode)}</p>
            </div>
            <div>
              <h2 class="detail-label">Payment &amp; Dispatch</h2>
              <p class="strong">${escapeHtml(paymentInfo.title)}</p>
              <p class="detail-note">${escapeHtml(paymentInfo.detail)}</p>
              <p class="muted mt-1">Placed: ${escapeHtml(lastOrder.createdAt)}</p>
              <p class="muted">Dispatched from: ${escapeHtml(BUSINESS_INFO.address)}</p>
              <p class="confirmation-help">Need help? ${escapeHtml(BUSINESS_INFO.phone)} · ${escapeHtml(BUSINESS_INFO.email)}</p>
            </div>
          </div>

          <div class="confirmation-items">
            <h2 class="detail-label">Items Ordered</h2>
            <div class="confirmation-item-list">
              ${lastOrder.items
                .map((item) => {
                  const colorId = item.colorId || DEFAULT_COLOR_ID;
                  const colorName =
                    item.colorName || getColorName(item.product, colorId);
                  const thumb =
                    getColorImages(item.product, colorId)[0] ??
                    item.product.images?.[0] ??
                    {};
                  return `
                    <div class="confirmation-item">
                      <div class="confirmation-item-left">
                        <img src="${escapeHtml(thumb.src ?? '')}" alt="${escapeHtml(item.product.name)} — ${escapeHtml(colorName)}" />
                        <div>
                          <p class="strong">${escapeHtml(item.product.name)}</p>
                          <p class="muted-sm">Size ${escapeHtml(item.size)} · ${escapeHtml(colorName)} × ${item.quantity}</p>
                        </div>
                      </div>
                      <span class="confirmation-item-total">${formatPhp(item.lineTotal)}</span>
                    </div>`;
                })
                .join('')}
            </div>

            <div class="confirmation-totals">
              <div class="summary-row"><span>Subtotal</span><span>${formatPhp(lastOrder.summary.subtotal)}</span></div>
              <div class="summary-row"><span>Shipping</span><span>${lastOrder.summary.shippingFee === 0 ? 'Free' : formatPhp(lastOrder.summary.shippingFee)}</span></div>
              <div class="summary-row summary-total"><span>Total Amount</span><span>${formatPhp(lastOrder.summary.total)}</span></div>
            </div>
          </div>

          <div class="confirmation-actions">
            <button type="button" class="btn btn-primary btn-md" data-checkout-continue>Continue Shopping</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderEmpty() {
    root.innerHTML = `
      <div class="container empty-section">
        <div class="empty-card">
          <h1 class="empty-title empty-title-lg">Your cart is empty</h1>
          <p class="empty-copy">Add at least one shirt design from our shop before checking out.</p>
          <button type="button" class="btn btn-primary btn-md" data-checkout-back>Browse Shirts</button>
        </div>
      </div>
    `;
  }

  function renderForm() {
    root.innerHTML = `
      <div class="container section">
        <div class="checkout-head">
          <button type="button" class="link-btn" data-checkout-back>
            ${icon('arrow-left', 'i-16')}
            <span>Return to Shop</span>
          </button>
          <h1 class="page-title">Checkout</h1>
        </div>

        <div class="checkout-grid">
          <form class="checkout-form-card" novalidate data-checkout-form>
            <section class="checkout-section">
              <h2 class="checkout-section-title">1. Contact Information</h2>
              <div class="form-grid-2">
                <div class="field span-2">
                  <label for="checkout-fullname" class="field-label">Full Name *</label>
                  <input id="checkout-fullname" name="fullName" type="text" class="input" placeholder="Juan Dela Cruz" value="${escapeHtml(form.fullName)}" autocomplete="name" />
                  ${errorHtml('fullName')}
                </div>
                <div class="field">
                  <label for="checkout-email" class="field-label">Email Address *</label>
                  <input id="checkout-email" name="email" type="email" class="input" placeholder="juan@example.ph" value="${escapeHtml(form.email)}" autocomplete="email" />
                  ${errorHtml('email')}
                </div>
                <div class="field">
                  <label for="checkout-phone" class="field-label">Mobile Number (PH) *</label>
                  <input id="checkout-phone" name="contactNumber" type="tel" class="input" placeholder="0917 123 4567" value="${escapeHtml(form.contactNumber)}" autocomplete="tel" />
                  ${errorHtml('contactNumber')}
                </div>
              </div>
            </section>

            <section class="checkout-section">
              <h2 class="checkout-section-title">2. Philippine Shipping Address</h2>
              <div class="form-grid-2">
                <div class="field span-2">
                  <label for="checkout-address" class="field-label">House / Unit No., Street &amp; Barangay *</label>
                  <input id="checkout-address" name="address" type="text" class="input" placeholder="48 Mabini St., Brgy. Kapitolyo" value="${escapeHtml(form.address)}" autocomplete="street-address" />
                  ${errorHtml('address')}
                </div>
                <div class="field">
                  <label for="checkout-city" class="field-label">City / Municipality *</label>
                  <input id="checkout-city" name="city" type="text" class="input" placeholder="Pasig City" value="${escapeHtml(form.city)}" autocomplete="address-level2" />
                  ${errorHtml('city')}
                </div>
                <div class="field">
                  <label for="checkout-province" class="field-label">Province / Region *</label>
                  <div class="select-wrap">
                    <select id="checkout-province" name="province" class="select-control select-control-input">
                      ${PH_PROVINCES.map(
                        (prov) => `<option value="${escapeHtml(prov)}" ${form.province === prov ? 'selected' : ''}>${escapeHtml(prov)}</option>`
                      ).join('')}
                    </select>
                    ${icon('chevron-down', 'i-14 select-icon')}
                  </div>
                  ${errorHtml('province')}
                </div>
                <div class="field">
                  <label for="checkout-postal" class="field-label">Postal Code *</label>
                  <input id="checkout-postal" name="postalCode" type="text" inputmode="numeric" maxlength="4" class="input mono" placeholder="1603" value="${escapeHtml(form.postalCode)}" autocomplete="postal-code" />
                  ${errorHtml('postalCode')}
                </div>
                <div class="field">
                  <label for="checkout-notes" class="field-label">Landmark / Delivery Note (Optional)</label>
                  <input id="checkout-notes" name="notes" type="text" class="input" placeholder="Near barangay hall" value="${escapeHtml(form.notes)}" />
                </div>
              </div>
            </section>

            <section class="checkout-section">
              <h2 class="checkout-section-title">3. Payment Method</h2>

              <div class="payment-grid">
                ${PAYMENT_OPTIONS.map(
                  (option) => `
                    <button type="button" class="payment-option ${form.paymentMethod === option.id ? 'is-active' : ''}" data-checkout-payment="${option.id}" aria-pressed="${form.paymentMethod === option.id}">
                      <span class="payment-option-icon">${icon(option.icon, 'i-16')}</span>
                      <span>
                        <span class="payment-option-label">${escapeHtml(option.label)}</span>
                        <span class="payment-option-desc">${escapeHtml(option.description)}</span>
                      </span>
                    </button>`
                ).join('')}
              </div>

              <div class="payment-panel" data-checkout-panel></div>
            </section>

            <button type="submit" class="btn btn-primary btn-block btn-xl" data-checkout-submit data-testid="place-order-button">
              ${icon('shield-check', 'i-16')}
              <span data-checkout-total-label>Place Order — ${formatPhp(ctx.cartSummary().total)}</span>
            </button>
          </form>

          <aside class="checkout-summary" data-checkout-summary></aside>
        </div>
      </div>
    `;

    renderPanel();
    renderSummary();
  }

  function render() {
    if (ctx.state.lastOrder) {
      renderConfirmation();
      return;
    }
    if (ctx.state.cart.length === 0) {
      renderEmpty();
      return;
    }
    renderForm();
  }

  function clearError(fieldWrap, key) {
    if (!errors[key]) return;
    delete errors[key];
    fieldWrap?.querySelector('.field-error')?.remove();
  }

  function handleProofFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      errors.paymentProof = 'Please upload an image file (JPG, PNG).';
      renderPanel();
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      errors.paymentProof = 'File size must be less than 5MB.';
      renderPanel();
      return;
    }
    if (paymentProofPreview) URL.revokeObjectURL(paymentProofPreview);
    paymentProof = file;
    paymentProofPreview = URL.createObjectURL(file);
    delete errors.paymentProof;
    renderPanel();
  }

  function removeProof() {
    paymentProof = null;
    if (paymentProofPreview) URL.revokeObjectURL(paymentProofPreview);
    paymentProofPreview = null;
    renderPanel();
  }

  async function copyValue(value, key) {
    try {
      await navigator.clipboard.writeText(value);
      copiedKey = key;
      renderPanel();
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copiedKey = null;
        if (root.isConnected) renderPanel();
      }, 1800);
    } catch {
      // Clipboard access may be blocked; ignore.
    }
  }

  async function handleSubmit() {
    if (submitting) return;
    const validationErrors = validateCheckoutForm({ ...form, paymentProof });
    if (Object.keys(validationErrors).length > 0) {
      errors = validationErrors;
      renderForm();
      const firstInvalid = root.querySelector('.field-error');
      firstInvalid?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    errors = {};
    setSubmitting(true);
    try {
      const proofBase64 = paymentProof ? await readFileAsDataURL(paymentProof) : null;
      const payload = {
        cart: ctx.state.cart.map((c) => ({
          productId: c.productId,
          size: c.size,
          colorId: c.colorId || DEFAULT_COLOR_ID,
          quantity: c.quantity,
        })),
        form: {
          fullName: form.fullName,
          email: form.email,
          contactNumber: form.contactNumber,
          address: form.address,
          city: form.city,
          province: form.province,
          postalCode: form.postalCode,
          paymentMethod: form.paymentMethod,
          bankProvider: form.bankProvider,
          codChangeFor: form.codChangeFor,
          notes: form.notes,
          referenceNumber: form.referenceNumber,
          ewalletNumber: form.ewalletNumber,
          ewalletAccountName: form.ewalletAccountName,
          bankAccountNumber: form.bankAccountNumber,
          bankAccountName: form.bankAccountName,
          bankName: form.bankName,
          paymentProofBase64: proofBase64,
        },
        products: ctx.state.products,
      };
      const data = await submitOrder(payload);
      setSubmitting(false);
      ctx.onOrderComplete(data.order);
    } catch (error) {
      setSubmitting(false);
      errors = {
        fullName:
          error instanceof TypeError
            ? 'We could not reach the server. Please try again.'
            : error?.message || 'We could not reach the server. Please try again.',
      };
      if (ctx.state.cart.length === 0 || ctx.state.lastOrder) render();
      else {
        renderForm();
        root.querySelector('.field-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }
  }

  root.addEventListener('input', (event) => {
    const field = event.target.closest('[name]');
    if (!field) return;
    const { name, value } = field;
    form = { ...form, [name]: value };
    clearError(field.closest('.field'), name);
  });

  root.addEventListener('change', (event) => {
    if (event.target.matches('[data-proof-input]')) {
      handleProofFile(event.target.files?.[0] ?? null);
      return;
    }
    const field = event.target.closest('[name]');
    if (!field) return;
    form = { ...form, [field.name]: field.value };
    clearError(field.closest('.field'), field.name);
  });

  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-checkout-back]')) {
      ctx.navigate('shop');
      return;
    }
    if (event.target.closest('[data-checkout-continue]')) {
      ctx.navigate('shop');
      return;
    }
    const paymentButton = event.target.closest('[data-checkout-payment]');
    if (paymentButton) {
      form = { ...form, paymentMethod: paymentButton.dataset.checkoutPayment };
      root.querySelectorAll('[data-checkout-payment]').forEach((btn) => {
        const active = btn.dataset.checkoutPayment === form.paymentMethod;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      renderPanel();
      return;
    }

    const codButton = event.target.closest('[data-checkout-cod]');
    if (codButton) {
      form = { ...form, codChangeFor: codButton.dataset.checkoutCod };
      renderPanel();
      return;
    }

    const copyButton = event.target.closest('[data-checkout-copy]');
    if (copyButton) {
      const key = copyButton.dataset.checkoutCopy;
      copyValue(key === 'ewallet' ? EWALLET_NUMBER : LANDBANK_DETAILS.accountNo, key);
      return;
    }

    if (event.target.closest('[data-checkout-action="remove-proof"]')) removeProof();
  });

  root.addEventListener('submit', (event) => {
    if (!event.target.closest('[data-checkout-form]')) return;
    event.preventDefault();
    handleSubmit();
  });

  render();

  return {
    refresh() {
      if (ctx.state.lastOrder) {
        renderConfirmation();
        return;
      }
      if (ctx.state.cart.length === 0) {
        if (!root.querySelector('.empty-card')) renderEmpty();
        return;
      }
      if (!root.querySelector('[data-checkout-form]')) {
        renderForm();
        return;
      }
      renderSummary();
      renderPanel();
    },
    destroy() {
      window.clearTimeout(copyTimer);
      if (paymentProofPreview) URL.revokeObjectURL(paymentProofPreview);
    },
  };
}
