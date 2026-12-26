import { ALL_SIZES } from '../data.js';
import { formatPhp } from '../store.js';
import { escapeHtml } from '../dom.js';
import { icon } from '../icons.js';
import {
  adminLogin,
  adminLogout,
  adminVerify,
  createDesign,
  fetchOrders,
  persistOrderStatus,
  persistProduct,
} from '../api.js';
import { addDesign, updateProduct } from '../catalog.js';

const ADMIN_EMAIL = 'sengcosimeon1106@gmail.com';
const TOKEN_KEY = 'checklitz_admin_token_v1';

const STATUS_LABELS = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const METHOD_LABELS = {
  gcash: 'GCash',
  maya: 'Maya',
  'bank-transfer': 'Land Bank Transfer',
  cod: 'Cash on Delivery',
};

const DESIGN_IMAGE_FIELDS = [
  { key: 'front', label: 'Front Design', hint: 'Front chest print' },
  { key: 'back', label: 'Back Design', hint: 'Back print' },
  { key: 'right', label: 'Right Side Design', hint: 'Right sleeve / side print' },
  { key: 'left', label: 'Left Side Design', hint: 'Left sleeve / side print' },
];

const PAYMENT_METHOD_ICONS = {
  gcash: 'smartphone',
  maya: 'credit-card',
  'bank-transfer': 'landmark',
  cod: 'banknote',
};

function orderSubtotal(order) {
  return order.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
}

function orderItemColor(item) {
  return item.colorName || item.product?.colorName || '';
}

function orderItemsSummary(order) {
  return order.items
    .map((item) => {
      const color = orderItemColor(item);
      return `${item.product.name}${color ? ` (${color})` : ''} (${item.size}×${item.quantity})`;
    })
    .join(', ');
}

function mergeOrders(server, local) {
  const map = new Map();
  for (const order of [...server, ...local]) {
    if (!map.has(order.orderNumber)) map.set(order.orderNumber, order);
  }
  return Array.from(map.values());
}

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function mountAdmin(container, ctx) {
  let token = readToken();
  let authEmail = null;
  let authError = '';
  let signingIn = false;
  let email = ADMIN_EMAIL;
  let password = '';

  let adminOrders = [...ctx.state.orders];
  let loading = false;
  let tab = 'revenue';
  let search = '';
  let statusFilter = 'all';
  let methodFilter = 'all';
  let selectedOrderNumber = null;
  let proofOpen = false;
  let toast = null;
  let toastTimer = null;

  let designFields = { title: '', description: '', price: '350' };
  let designImages = {};
  let creatingDesign = false;
  let productDrafts = new Map();


  container.innerHTML = '<div class="view admin-view"></div>';
  const root = container.firstElementChild;

  function showToast(message) {
    toast = message;
    window.clearTimeout(toastTimer);
    const el = root.querySelector('[data-admin-toast]');
    if (el) {
      el.hidden = false;
      el.innerHTML = `${icon('check-circle-2', 'i-16')}<span>${escapeHtml(message)}</span>`;
    }
    toastTimer = window.setTimeout(() => {
      toast = null;
      const current = root.querySelector('[data-admin-toast]');
      if (current) current.hidden = true;
    }, 2600);
  }

  function selectedOrder() {
    return adminOrders.find((order) => order.orderNumber === selectedOrderNumber) ?? null;
  }

  function computeMetrics() {
    const gross = adminOrders.reduce((sum, order) => sum + orderSubtotal(order), 0);
    const paid = adminOrders.filter((o) => o.status === 'paid' || o.status === 'completed');
    const verifiedPaid = paid.reduce((sum, order) => sum + orderSubtotal(order), 0);
    const awaiting = adminOrders.filter((o) => (o.status ?? 'pending') === 'pending');
    const awaitingAmount = awaiting.reduce((sum, order) => sum + orderSubtotal(order), 0);
    const codOrders = adminOrders.filter(
      (o) =>
        o.customer.paymentMethod === 'cod' &&
        o.status !== 'cancelled' &&
        o.status !== 'completed'
    );
    const codAmount = codOrders.reduce((sum, order) => sum + orderSubtotal(order), 0);

    const byMethod = {
      gcash: { amount: 0, count: 0 },
      maya: { amount: 0, count: 0 },
      'bank-transfer': { amount: 0, count: 0 },
      cod: { amount: 0, count: 0 },
    };
    for (const order of adminOrders) {
      const method = order.customer.paymentMethod;
      if (byMethod[method]) {
        byMethod[method].amount += orderSubtotal(order);
        byMethod[method].count += 1;
      }
    }

    return {
      gross,
      totalOrders: adminOrders.length,
      verifiedPaid,
      paidCount: paid.length,
      awaitingAmount,
      awaitingCount: awaiting.length,
      codAmount,
      codCount: codOrders.length,
      byMethod,
    };
  }

  function getFilteredOrders() {
    const q = search.trim().toLowerCase();
    return adminOrders.filter((order) => {
      const status = order.status ?? 'pending';
      if (statusFilter === 'awaiting' && status !== 'pending') return false;
      if (statusFilter === 'verified' && !(status === 'paid' || status === 'completed')) return false;
      if (statusFilter === 'cod' && !(order.customer.paymentMethod === 'cod' && status === 'pending')) return false;
      if (statusFilter === 'cancelled' && status !== 'cancelled') return false;
      if (methodFilter !== 'all' && order.customer.paymentMethod !== methodFilter) return false;
      if (q) {
        const hay = [
          order.orderNumber,
          order.customer.fullName,
          order.customer.contactNumber,
          order.customer.referenceNumber,
          order.customer.email,
          order.customer.ewalletAccountName,
          order.customer.bankAccountName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function updateRefreshButton() {
    const button = root.querySelector('[data-admin-action="refresh"]');
    if (!button) return;
    button.disabled = loading;
    const iconEl = button.querySelector('svg');
    if (iconEl) iconEl.classList.toggle('animate-spin', loading);
  }

  function tabsHtml() {
    const tabs = [
      { key: 'revenue', label: 'Revenue & Overview' },
      { key: 'orders', label: `Orders & Receipts (${adminOrders.length})` },
      { key: 'catalog', label: `Catalog & Pricing (${ctx.state.products.length})` },
    ];
    return tabs
      .map(
        (t) => `
          <button type="button" class="admin-tab ${tab === t.key ? 'is-active' : ''}" data-admin-tab="${t.key}">${escapeHtml(t.label)}</button>`
      )
      .join('');
  }

  function renderSignIn() {
    root.innerHTML = `
      <div class="admin-gate">
        <div class="admin-gate-topbar">
          <button type="button" class="link-btn admin-gate-back" data-admin-action="back">
            ${icon('arrow-left', 'i-14')}
            <span>Storefront</span>
          </button>
          <span class="admin-gate-label">Admin Console</span>
        </div>

        <div class="admin-gate-body">
          <div class="admin-signin-card">
            <div class="admin-signin-head">
              <span class="admin-secure-badge">${icon('shield-check', 'i-14')}<span>Secure Admin Access</span></span>
              <h2 class="admin-signin-title">Sign in to Admin Console</h2>
              <p class="admin-signin-sub">Credentials are verified server-side.</p>
            </div>

            <form class="admin-signin-form" data-admin-login-form>
              <div class="field">
                <label for="admin-email" class="field-label">Email Address</label>
                <input id="admin-email" type="email" class="input input-admin" value="${escapeHtml(email)}" autocomplete="username" required />
              </div>
              <div class="field">
                <label for="admin-password" class="field-label">Password</label>
                <input id="admin-password" type="password" class="input input-admin" placeholder="••••••••" value="${escapeHtml(password)}" autocomplete="current-password" required />
              </div>
              <p class="admin-auth-error" data-admin-auth-error ${authError ? '' : 'hidden'}>
                ${icon('lock', 'i-14')}
                <span>${escapeHtml(authError)}</span>
              </p>
              <button type="submit" class="btn admin-primary-btn btn-block btn-lg" data-admin-login-submit ${signingIn ? 'disabled' : ''}>
                ${signingIn ? 'Verifying…' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  function renderGateLoading() {
    root.innerHTML = `
      <div class="admin-gate-loading">
        <div class="admin-gate-loading-inner">
          ${icon('refresh-cw', 'i-16 animate-spin')}
          <span>Verifying secure session…</span>
        </div>
      </div>
    `;
  }

  function revenueTabHtml() {
    const metrics = computeMetrics();
    const recentOrders = adminOrders.slice(0, 5);
    const methodOrder = ['gcash', 'maya', 'bank-transfer', 'cod'];

    const kpiCards = [
      {
        label: 'Gross Revenue',
        value: formatPhp(metrics.gross),
        sub: `${metrics.totalOrders} total orders`,
        cls: '',
        icon: 'receipt',
        iconCls: 'text-blue',
      },
      {
        label: 'Verified Paid',
        value: formatPhp(metrics.verifiedPaid),
        sub: `${metrics.paidCount} paid orders`,
        cls: 'text-success-bright',
        icon: 'check-circle-2',
        iconCls: 'text-emerald',
      },
      {
        label: 'Awaiting Verification',
        value: formatPhp(metrics.awaitingAmount),
        sub: `${metrics.awaitingCount} receipts to verify`,
        cls: 'text-amber-bright',
        icon: 'clock',
        iconCls: 'text-amber',
      },
      {
        label: 'Expected COD',
        value: formatPhp(metrics.codAmount),
        sub: `${metrics.codCount} active COD orders`,
        cls: '',
        icon: 'wallet',
        iconCls: 'text-blue',
      },
    ];

    return `
      <div class="admin-tab-panel">
        <div class="kpi-grid">
          ${kpiCards
            .map(
              (card) => `
                <div class="kpi-card">
                  <div class="kpi-head">
                    <span class="kpi-label">${escapeHtml(card.label)}</span>
                    <span class="kpi-icon">${icon(card.icon, `i-16 ${card.iconCls}`)}</span>
                  </div>
                  <p class="kpi-value ${card.cls}">${escapeHtml(card.value)}</p>
                  <p class="kpi-sub">${escapeHtml(card.sub)}</p>
                </div>`
            )
            .join('')}
        </div>

        <div class="admin-card">
          <h2 class="admin-card-title">Revenue by Payment Method</h2>
          <div class="method-grid">
            ${methodOrder
              .map((method) => {
                const data = metrics.byMethod[method];
                const iconColor =
                  method === 'gcash'
                    ? 'text-blue'
                    : method === 'maya'
                    ? 'text-emerald'
                    : method === 'bank-transfer'
                    ? 'text-purple'
                    : 'text-amber';
                return `
                  <div class="method-card">
                    <div class="method-card-head">
                      ${icon(PAYMENT_METHOD_ICONS[method], `i-16 ${iconColor}`)}
                      <span class="method-card-label">${escapeHtml(METHOD_LABELS[method])}</span>
                    </div>
                    <p class="method-amount">${formatPhp(data.amount)}</p>
                    <p class="method-count">${data.count} orders</p>
                  </div>`;
              })
              .join('')}
          </div>
        </div>

        <div class="admin-card">
          <div class="admin-card-head">
            <h2 class="admin-card-title">Recent Orders</h2>
            <button type="button" class="link-btn admin-link-blue" data-admin-tab="orders">Manage All Orders</button>
          </div>
          ${
            recentOrders.length === 0
              ? `
            <div class="admin-empty">
              ${icon('receipt', 'i-32')}
              <p>No customer orders recorded yet. Orders submitted at checkout will appear here immediately.</p>
            </div>`
              : `
            <div class="admin-recent-list">
              ${recentOrders
                .map((order) => {
                  const status = order.status ?? 'pending';
                  return `
                    <button type="button" class="admin-recent-row" data-admin-open-order="${escapeHtml(order.orderNumber)}">
                      <span class="admin-recent-main">
                        <span class="admin-recent-name">${escapeHtml(order.orderNumber)} · ${escapeHtml(order.customer.fullName)}</span>
                        <span class="admin-recent-meta">${escapeHtml(METHOD_LABELS[order.customer.paymentMethod])} · ${escapeHtml(order.createdAt)}</span>
                      </span>
                      <span class="admin-recent-right">
                        <span class="status-badge status-${status}">${escapeHtml(STATUS_LABELS[status])}</span>
                        <span class="admin-recent-total">${formatPhp(orderSubtotal(order))}</span>
                      </span>
                    </button>`;
                })
                .join('')}
            </div>`
          }
        </div>
      </div>
    `;
  }

  function ordersTabHtml() {
    return `
      <div class="admin-tab-panel">
        <div class="admin-toolbar-card">
          <div class="admin-search-field">
            ${icon('search', 'i-14')}
            <input type="text" class="input input-admin" data-admin-search placeholder="Search order #, customer, reference #, sender..." value="${escapeHtml(search)}" />
          </div>
          <select class="select-control select-control-admin" data-admin-status-filter aria-label="Filter by payment status">
            <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Payment Statuses</option>
            <option value="awaiting" ${statusFilter === 'awaiting' ? 'selected' : ''}>Awaiting Verification</option>
            <option value="verified" ${statusFilter === 'verified' ? 'selected' : ''}>Verified Paid</option>
            <option value="cod" ${statusFilter === 'cod' ? 'selected' : ''}>COD Pending</option>
            <option value="cancelled" ${statusFilter === 'cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
          <select class="select-control select-control-admin" data-admin-method-filter aria-label="Filter by payment method">
            <option value="all" ${methodFilter === 'all' ? 'selected' : ''}>All Payment Methods</option>
            <option value="gcash" ${methodFilter === 'gcash' ? 'selected' : ''}>GCash</option>
            <option value="maya" ${methodFilter === 'maya' ? 'selected' : ''}>Maya</option>
            <option value="bank-transfer" ${methodFilter === 'bank-transfer' ? 'selected' : ''}>Land Bank Transfer</option>
            <option value="cod" ${methodFilter === 'cod' ? 'selected' : ''}>Cash on Delivery</option>
          </select>
        </div>
        <div data-admin-orders-list></div>
      </div>
    `;
  }

  function renderOrdersList() {
    const listEl = root.querySelector('[data-admin-orders-list]');
    if (!listEl) return;
    const orders = getFilteredOrders();

    if (orders.length === 0) {
      listEl.innerHTML = `
        <div class="admin-empty admin-empty-card">
          ${icon('receipt', 'i-32')}
          <p>No orders match your current filters.</p>
        </div>`;
      return;
    }

    listEl.innerHTML = `
      <div class="admin-orders-list">
        ${orders
          .map((order) => {
            const status = order.status ?? 'pending';
            const customer = order.customer;
            const canMarkPaid = status !== 'paid' && status !== 'completed' && status !== 'cancelled';
            const reference = customer.referenceNumber ? ` · Ref: ${escapeHtml(customer.referenceNumber)}` : '';
            const ewalletSender = customer.ewalletAccountName
              ? ` · Sender: ${escapeHtml(customer.ewalletAccountName)}`
              : '';
            const bankSender = customer.bankAccountName
              ? ` · Sender: ${escapeHtml(customer.bankAccountName)}`
              : '';

            return `
              <div class="admin-order-card">
                <div class="admin-order-row">
                  <div class="admin-order-main">
                    <div class="admin-order-topline">
                      <span class="admin-order-number">${escapeHtml(order.orderNumber)}</span>
                      <span class="status-badge status-${status}">${escapeHtml(STATUS_LABELS[status])}</span>
                      <span class="admin-order-date">${escapeHtml(order.createdAt)}</span>
                    </div>
                    <p class="admin-order-customer">${escapeHtml(customer.fullName)} · ${escapeHtml(customer.contactNumber)}</p>
                    <p class="admin-order-ref">${escapeHtml(customer.address)}, ${escapeHtml(customer.city)} ${escapeHtml(customer.province)} ${escapeHtml(customer.postalCode)}</p>
                    <p class="admin-order-items">${escapeHtml(orderItemsSummary(order))}</p>
                    <p class="admin-order-ref">${escapeHtml(METHOD_LABELS[customer.paymentMethod])}${reference}${ewalletSender}${bankSender}</p>
                  </div>

                  <div class="admin-order-actions">
                    <span class="admin-order-total">${formatPhp(order.summary.total)}</span>
                    <div class="admin-order-buttons">
                      ${canMarkPaid ? `<button type="button" class="btn-badge btn-badge-success" data-admin-mark-paid="${escapeHtml(order.orderNumber)}">Mark as Paid</button>` : ''}
                      <button type="button" class="btn-badge btn-badge-blue" data-admin-open-order="${escapeHtml(order.orderNumber)}">
                        ${icon('eye', 'i-14')}
                        <span>Receipt &amp; Details</span>
                      </button>
                      <select class="select-control select-control-mini" data-admin-status-select data-order="${escapeHtml(order.orderNumber)}" aria-label="Update fulfillment for ${escapeHtml(order.orderNumber)}">
                        ${Object.entries(STATUS_LABELS)
                          .map(([value, label]) => `<option value="${value}" ${status === value ? 'selected' : ''}>${value === 'completed' ? 'Completed / Delivered' : escapeHtml(label)}</option>`)
                          .join('')}
                      </select>
                    </div>
                  </div>
                </div>
              </div>`;
          })
          .join('')}
      </div>
    `;
  }

  function catalogTabHtml() {
    return `
      <div class="admin-tab-panel">
        <div class="admin-info-banner">
          ${icon('info', 'i-16')}
          <p>Adjust selling prices, optional compare-at strikethrough prices, promo badges, or Sold Out availability. Saved updates reflect across the live storefront immediately.</p>
        </div>

        <div class="admin-card">
          <h2 class="admin-card-title">Add New T-Shirt Design</h2>
          <form class="admin-design-form" data-admin-design-form novalidate>
            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="design-title">Design Title</label>
                <input id="design-title" type="text" class="input input-admin" data-design-field="title" placeholder="e.g. Hello 2027 — Celebration Tee" value="${escapeHtml(designFields.title)}" />
              </div>
              <div class="field">
                <label class="field-label" for="design-price">Price (₱)</label>
                <input id="design-price" type="number" min="1" class="input input-admin mono" data-design-field="price" value="${escapeHtml(designFields.price)}" />
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="design-description">Design Description</label>
              <textarea id="design-description" rows="3" class="input input-admin textarea" data-design-field="description" placeholder="Describe the graphic, placement, and vibe of this design.">${escapeHtml(designFields.description)}</textarea>
            </div>

            <div class="field">
              <span class="field-label">Design Images (Front, Back, Right, Left)</span>
              <div class="design-images-grid">
                ${DESIGN_IMAGE_FIELDS.map(
                  (field) => `
                    <div class="design-image-field">
                      <label class="design-image-label" for="design-image-${field.key}">${escapeHtml(field.label)}</label>
                      <input id="design-image-${field.key}" type="file" accept="image/*" class="design-file-input" data-design-image="${field.key}" />
                      <p class="design-image-hint">${escapeHtml(field.hint)}</p>
                      <p class="design-image-attached" data-design-attached="${field.key}" ${designImages[field.key] ? '' : 'hidden'}>
                        ${designImages[field.key] ? `Attached: ${escapeHtml(designImages[field.key].name)}` : ''}
                      </p>
                    </div>`
                ).join('')}
              </div>
            </div>

            <button type="submit" class="btn admin-primary-btn btn-sm" data-admin-design-submit ${creatingDesign ? 'disabled' : ''}>
              ${creatingDesign ? 'Adding…' : 'Add Design'}
            </button>
          </form>
        </div>

        <div class="admin-products-list" data-admin-products-list></div>
      </div>
    `;
  }

  function draftFor(product) {
    let draft = productDrafts.get(product.id);
    if (!draft) {
      draft = {
        price: String(product.price),
        compareAt: product.compareAtPrice ? String(product.compareAtPrice) : '',
        tag: product.tag ?? '',
        soldOut: Boolean(product.soldOut),
      };
      productDrafts.set(product.id, draft);
    }
    return draft;
  }

  function renderCatalogProducts() {
    const listEl = root.querySelector('[data-admin-products-list]');
    if (!listEl) return;
    const products = ctx.state.products;
    productDrafts = new Map();

    listEl.innerHTML = products
      .map((product) => {
        const draft = draftFor(product);
        return `
          <div class="admin-product-row" data-product-row="${escapeHtml(product.id)}">
            <div class="admin-product-identity">
              <img src="${escapeHtml(product.images[0]?.src ?? '')}" alt="${escapeHtml(product.name)}" class="admin-product-thumb" />
              <div class="min-w-0">
                <span class="admin-product-theme">${escapeHtml(product.collectionTheme)}</span>
                <h3 class="admin-product-name">${escapeHtml(product.name)}</h3>
                <p class="admin-product-id">ID: ${escapeHtml(product.id)}</p>
              </div>
            </div>

            <div class="admin-product-controls">
              <div class="field">
                <label class="field-label" for="price-${escapeHtml(product.id)}">Price (₱)</label>
                <input id="price-${escapeHtml(product.id)}" type="number" min="1" class="input input-admin mono" data-admin-product-field="price" data-id="${escapeHtml(product.id)}" value="${escapeHtml(draft.price)}" />
              </div>
              <div class="field">
                <label class="field-label" for="compare-${escapeHtml(product.id)}">Compare-At (₱)</label>
                <input id="compare-${escapeHtml(product.id)}" type="number" min="0" class="input input-admin mono" data-admin-product-field="compareAt" data-id="${escapeHtml(product.id)}" placeholder="Optional" value="${escapeHtml(draft.compareAt)}" />
              </div>
              <div class="field">
                <label class="field-label" for="tag-${escapeHtml(product.id)}">Badge / Tag</label>
                <input id="tag-${escapeHtml(product.id)}" type="text" class="input input-admin" data-admin-product-field="tag" data-id="${escapeHtml(product.id)}" placeholder="Best Seller" value="${escapeHtml(draft.tag)}" />
              </div>
              <div class="field">
                <span class="field-label">&nbsp;</span>
                <button type="button" class="product-stock-toggle ${draft.soldOut ? 'is-soldout' : 'is-instock'}" data-admin-soldout-toggle data-id="${escapeHtml(product.id)}" title="Toggle stock status">
                  ${draft.soldOut ? 'Sold Out' : 'In Stock'}
                </button>
              </div>
              <div class="field">
                <span class="field-label">&nbsp;</span>
                <button type="button" class="btn admin-primary-btn btn-block btn-sm" data-admin-save-product="${escapeHtml(product.id)}">
                  ${icon('save', 'i-14')}
                  <span>Save</span>
                </button>
              </div>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderTabContent() {
    const contentEl = root.querySelector('[data-admin-content]');
    if (!contentEl) return;
    if (tab === 'revenue') contentEl.innerHTML = revenueTabHtml();
    else if (tab === 'orders') {
      contentEl.innerHTML = ordersTabHtml();
      renderOrdersList();
    } else {
      contentEl.innerHTML = catalogTabHtml();
      renderCatalogProducts();
    }
  }

  function modalHtml() {
    const order = selectedOrder();
    if (!order) return '';
    const proof = order.customer.paymentProofBase64;
    const customer = order.customer;

    return `
      <div class="admin-modal-overlay" data-admin-modal-overlay>
        <div class="admin-modal-card" role="dialog" aria-modal="true" aria-label="Order details">
          <div class="admin-modal-head">
            <div>
              <h3 class="admin-modal-title">Order ${escapeHtml(order.orderNumber)}</h3>
              <p class="admin-modal-date">Placed ${escapeHtml(order.createdAt)}</p>
            </div>
            <button type="button" class="icon-btn" data-admin-modal-close aria-label="Close">${icon('x', 'i-16')}</button>
          </div>

          <div class="admin-modal-body">
            <div>
              <p class="detail-label">Customer</p>
              <p class="strong">${escapeHtml(customer.fullName)} · ${escapeHtml(customer.email)}</p>
              <p class="muted-sm">${escapeHtml(customer.address)}, ${escapeHtml(customer.city)} ${escapeHtml(customer.province)} ${escapeHtml(customer.postalCode)}</p>
              <p class="muted-sm">Contact: ${escapeHtml(customer.contactNumber)}</p>
            </div>

            <div>
              <p class="detail-label">Payment</p>
              <p class="strong">${escapeHtml(METHOD_LABELS[customer.paymentMethod])}</p>
              ${customer.referenceNumber ? `<p class="muted-sm mono">Ref: ${escapeHtml(customer.referenceNumber)}</p>` : ''}
              ${customer.ewalletAccountName ? `<p class="muted-sm">Sender: ${escapeHtml(customer.ewalletAccountName)} (${escapeHtml(customer.ewalletNumber ?? '')})</p>` : ''}
              ${customer.bankAccountName ? `<p class="muted-sm">Sender: ${escapeHtml(customer.bankAccountName)} · ${escapeHtml(customer.bankName ?? '')} (${escapeHtml(customer.bankAccountNumber ?? '')})</p>` : ''}
            </div>

            <div>
              <p class="detail-label">Receipt</p>
              ${
                proof
                  ? `
                <button type="button" class="admin-proof-btn" data-admin-proof-open>
                  <img src="${escapeHtml(proof)}" alt="Payment proof" />
                  <span class="admin-proof-overlay">${icon('eye', 'i-24')}</span>
                </button>`
                  : '<p class="muted-sm">No payment proof attached.</p>'
              }
            </div>

            <div>
              <p class="detail-label">Items</p>
              ${order.items
                .map((item) => {
                  const color = orderItemColor(item);
                  return `
                    <div class="admin-modal-item">
                      <span>${escapeHtml(item.product.name)}${color ? ` · ${escapeHtml(color)}` : ''} · ${escapeHtml(item.size)} × ${item.quantity}</span>
                      <span class="mono">${formatPhp(item.lineTotal)}</span>
                    </div>`;
                })
                .join('')}
              <div class="admin-modal-item admin-modal-total">
                <span>Total</span>
                <span class="mono">${formatPhp(order.summary.total)}</span>
              </div>
            </div>
          </div>
        </div>

        ${
          proofOpen && proof
            ? `
          <div class="admin-proof-zoom" data-admin-proof-close>
            <img src="${escapeHtml(proof)}" alt="Payment proof full" />
            <button type="button" class="icon-btn admin-proof-close-btn" data-admin-proof-close aria-label="Close receipt">${icon('x', 'i-20')}</button>
          </div>`
            : ''
        }
      </div>
    `;
  }

  function renderModal() {
    const modalEl = root.querySelector('[data-admin-modal]');
    if (modalEl) modalEl.innerHTML = modalHtml();
  }

  function renderDashboard() {
    root.innerHTML = `
      <div class="admin-shell">
        <div class="admin-topbar">
          <div class="container">
            <div class="admin-topbar-row">
              <div class="admin-breadcrumb">
                <button type="button" class="link-btn admin-gate-back" data-admin-action="back">
                  ${icon('arrow-left', 'i-14')}
                  <span>Storefront</span>
                </button>
                <span class="admin-breadcrumb-sep">/</span>
                <span class="admin-breadcrumb-current">Admin Console <span class="admin-breadcrumb-email">(${escapeHtml(authEmail ?? '')})</span></span>
              </div>
              <div class="admin-topbar-actions">
                <button type="button" class="btn-badge admin-topbar-btn" data-admin-action="refresh">
                  ${icon('refresh-cw', 'i-14')}
                  <span>Refresh</span>
                </button>
                <button type="button" class="btn-badge admin-topbar-btn admin-signout-btn" data-admin-action="signout">
                  ${icon('log-out', 'i-14')}
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            <h1 class="admin-title">Orders, Payments &amp; Store Pricing</h1>

            <div class="admin-tabs" data-admin-tabs>
              ${tabsHtml()}
            </div>
          </div>
        </div>

        <div class="container admin-content" data-admin-content></div>
        <div data-admin-modal></div>
        <div class="admin-toast" data-admin-toast ${toast ? '' : 'hidden'}>
          ${toast ? `${icon('check-circle-2', 'i-16')}<span>${escapeHtml(toast)}</span>` : ''}
        </div>
      </div>
    `;

    updateRefreshButton();
    renderTabContent();
  }

  async function loadOrders() {
    if (!token) return;
    loading = true;
    updateRefreshButton();
    try {
      const serverOrders = await fetchOrders(token);
      adminOrders = mergeOrders(serverOrders, ctx.state.orders);
      loading = false;
      if (authEmail) {
        renderDashboard();
        if (tab !== 'catalog') renderTabContent();
      }
    } catch {
      adminOrders = adminOrders.length ? adminOrders : [...ctx.state.orders];
      loading = false;
      if (authEmail) renderDashboard();
      showToast('Could not refresh from server. Showing cached orders.');
    }
  }

  async function handleSignIn() {
    if (signingIn) return;
    signingIn = true;
    authError = '';
    const errorEl = root.querySelector('[data-admin-auth-error]');
    if (errorEl) errorEl.hidden = true;
    const submitButton = root.querySelector('[data-admin-login-submit]');
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Verifying…';
    }

    try {
      const newToken = await adminLogin(email, password);
      try {
        localStorage.setItem(TOKEN_KEY, newToken);
      } catch {
        // Storage may be blocked.
      }
      token = newToken;
      const verifiedEmail = await adminVerify(newToken);
      authEmail = verifiedEmail;
      password = '';
      signingIn = false;
      renderDashboard();
      await loadOrders();
    } catch (error) {
      signingIn = false;
      authError = error?.message || 'Sign in failed.';
      const currentError = root.querySelector('[data-admin-auth-error]');
      if (currentError) {
        currentError.hidden = false;
        const span = currentError.querySelector('span');
        if (span) span.textContent = authError;
      }
      const currentButton = root.querySelector('[data-admin-login-submit]');
      if (currentButton) {
        currentButton.disabled = false;
        currentButton.textContent = 'Sign In';
      }
    }
  }

  async function handleSignOut() {
    if (token) await adminLogout(token);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
    token = null;
    authEmail = null;
    adminOrders = [];
    password = '';
    selectedOrderNumber = null;
    ctx.navigate('home');
  }

  async function handleRefresh() {
    showToast('Refreshed live data.');
    await loadOrders();
  }

  async function setOrderStatus(orderNumber, status) {
    adminOrders = adminOrders.map((order) =>
      order.orderNumber === orderNumber ? { ...order, status } : order
    );
    ctx.updateLocalOrderStatus(orderNumber, status);
    if (token) {
      try {
        await persistOrderStatus(token, orderNumber, status);
        showToast(`Order ${orderNumber} marked ${STATUS_LABELS[status]}.`);
      } catch {
        showToast('Saved locally — server sync failed.');
      }
    }
    if (tab === 'orders') renderOrdersList();
  }

  async function handleSaveProduct(id) {
    const draft = productDrafts.get(id);
    if (!draft) return;
    const priceNum = Number(draft.price);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showToast('Enter a valid price greater than 0.');
      return;
    }
    const compareTrim = draft.compareAt.trim();
    const compareNum = compareTrim === '' ? undefined : Number(compareTrim);
    if (compareNum !== undefined && (!Number.isFinite(compareNum) || compareNum <= 0)) {
      showToast('Compare-at price must be a positive number or blank.');
      return;
    }

    const button = root.querySelector(`[data-admin-save-product="${CSS.escape(id)}"]`);
    const originalHtml = button?.innerHTML;
    if (button) {
      button.disabled = true;
      button.innerHTML = `${icon('save', 'i-14')}<span>Saving…</span>`;
    }

    const patch = {
      price: priceNum,
      compareAtPrice: compareNum,
      tag: draft.tag.trim() || undefined,
      soldOut: draft.soldOut,
    };

    try {
      if (token) await persistProduct(token, id, patch);
      updateProduct(id, patch);
      const product = ctx.getProduct(id);
      showToast(`Saved “${product?.name ?? 'product'}”. Storefront updated.`);
    } catch {
      showToast('Save failed. Please retry.');
      if (button) {
        button.disabled = false;
        button.innerHTML = originalHtml;
      }
    }
  }

  async function handleCreateDesign() {
    if (creatingDesign) return;
    const title = designFields.title.trim();
    const description = designFields.description.trim();
    const priceNum = Number(designFields.price);
    if (!title) {
      showToast('Design title is required.');
      return;
    }
    if (!description) {
      showToast('Design description is required.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showToast('Enter a valid price greater than 0.');
      return;
    }
    if (!designImages.front || !designImages.back || !designImages.right || !designImages.left) {
      showToast('Upload all four design images (Front, Back, Right, Left).');
      return;
    }

    creatingDesign = true;
    const button = root.querySelector('[data-admin-design-submit]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Adding…';
    }

    try {
      const entries = await Promise.all(
        DESIGN_IMAGE_FIELDS.map(async (field) => ({
          key: field.key,
          src: await readFileDataUrl(designImages[field.key]),
        }))
      );
      const imageList = entries.map((entry) => ({
        src: entry.src,
        label:
          entry.key === 'front'
            ? 'Front Design'
            : entry.key === 'back'
            ? 'Back Design'
            : entry.key === 'right'
            ? 'Right Side Design'
            : 'Left Side Design',
      }));

      const now = Date.now();
      const design = {
        id: `chk-design-${now}`,
        slug: `custom-design-${now}`,
        name: title,
        subtitle: title,
        price: priceNum,
        categories: ['New Arrivals'],
        collectionTheme: 'Hello 2027 & Party',
        tag: 'New Design',
        featured: false,
        colorName: 'Royal Cobalt Blue',
        colorHex: '#0D3BFF',
        sizes: [...ALL_SIZES],
        images: imageList,
        description,
        designHighlights: [],
        soldOut: false,
        fabricSpecs: {
          material: 'Combed Cotton-Polyester Performance Blend',
          weight: '210 GSM Midweight',
          fit: 'Regular Unisex Asian/PH Fit',
          printMethod: 'High-Definition Full-Color DTF Press',
          care: 'Machine wash cold inside-out; do not iron directly on print',
        },
      };

      if (!token) throw new Error('Missing admin token.');
      await createDesign(token, design);
      addDesign(design);
      designFields = { title: '', description: '', price: '350' };
      designImages = {};
      creatingDesign = false;
      renderDashboard();
      showToast(`Added design “${title}”.`);
    } catch {
      creatingDesign = false;
      const currentButton = root.querySelector('[data-admin-design-submit]');
      if (currentButton) {
        currentButton.disabled = false;
        currentButton.textContent = 'Add Design';
      }
      showToast('Failed to add design. Please retry.');
    }
  }

  function readFileDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
    });
  }

  function switchTab(nextTab) {
    tab = nextTab;
    const tabsEl = root.querySelector('[data-admin-tabs]');
    if (tabsEl) tabsEl.innerHTML = tabsHtml();
    renderTabContent();
  }

  // ---- Event wiring ----
  root.addEventListener('click', (event) => {
    const target = event.target;

    if (target.closest('[data-admin-action="back"]')) {
      ctx.navigate('home');
      return;
    }
    if (target.closest('[data-admin-action="refresh"]')) {
      handleRefresh();
      return;
    }
    if (target.closest('[data-admin-action="signout"]')) {
      handleSignOut();
      return;
    }

    const tabButton = target.closest('[data-admin-tab]');
    if (tabButton) {
      switchTab(tabButton.dataset.adminTab);
      return;
    }

    const openOrderButton = target.closest('[data-admin-open-order]');
    if (openOrderButton) {
      selectedOrderNumber = openOrderButton.dataset.adminOpenOrder;
      proofOpen = false;
      renderModal();
      return;
    }

    const markPaid = target.closest('[data-admin-mark-paid]');
    if (markPaid) {
      setOrderStatus(markPaid.dataset.adminMarkPaid, 'paid');
      return;
    }

    if (target.closest('[data-admin-modal-close]')) {
      selectedOrderNumber = null;
      proofOpen = false;
      renderModal();
      return;
    }

    if (target.closest('[data-admin-proof-close]')) {
      proofOpen = false;
      renderModal();
      return;
    }

    if (target.closest('[data-admin-proof-open]')) {
      proofOpen = true;
      renderModal();
      return;
    }

    if (target.closest('[data-admin-modal-overlay]') && target.matches('[data-admin-modal-overlay]')) {
      selectedOrderNumber = null;
      proofOpen = false;
      renderModal();
      return;
    }

    const soldOutToggle = target.closest('[data-admin-soldout-toggle]');
    if (soldOutToggle) {
      const id = soldOutToggle.dataset.id;
      const draft = productDrafts.get(id);
      if (!draft) return;
      draft.soldOut = !draft.soldOut;
      soldOutToggle.classList.toggle('is-soldout', draft.soldOut);
      soldOutToggle.classList.toggle('is-instock', !draft.soldOut);
      soldOutToggle.textContent = draft.soldOut ? 'Sold Out' : 'In Stock';
      return;
    }

    const saveProductButton = target.closest('[data-admin-save-product]');
    if (saveProductButton) {
      handleSaveProduct(saveProductButton.dataset.adminSaveProduct);
    }
  });

  root.addEventListener('input', (event) => {
    const target = event.target;

    if (target.id === 'admin-email') {
      email = target.value;
      return;
    }
    if (target.id === 'admin-password') {
      password = target.value;
      return;
    }

    const designField = target.closest('[data-design-field]');
    if (designField) {
      designFields = { ...designFields, [designField.dataset.designField]: designField.value };
      return;
    }

    const productField = target.closest('[data-admin-product-field]');
    if (productField) {
      const draft = productDrafts.get(productField.dataset.id);
      if (draft) draft[productField.dataset.adminProductField] = productField.value;
      return;
    }

    if (target.matches('[data-admin-search]')) {
      search = target.value;
      renderOrdersList();
    }
  });

  root.addEventListener('change', (event) => {
    const target = event.target;

    const statusFilterSelect = target.closest('[data-admin-status-filter]');
    if (statusFilterSelect) {
      statusFilter = statusFilterSelect.value;
      renderOrdersList();
      return;
    }

    const methodFilterSelect = target.closest('[data-admin-method-filter]');
    if (methodFilterSelect) {
      methodFilter = methodFilterSelect.value;
      renderOrdersList();
      return;
    }

    const statusSelect = target.closest('[data-admin-status-select]');
    if (statusSelect) {
      setOrderStatus(statusSelect.dataset.order, statusSelect.value);
      return;
    }

    const designImage = target.closest('[data-design-image]');
    if (designImage) {
      const key = designImage.dataset.designImage;
      const file = designImage.files?.[0] ?? null;
      if (file) designImages = { ...designImages, [key]: file };
      else {
        const next = { ...designImages };
        delete next[key];
        designImages = next;
      }
      const label = root.querySelector(`[data-design-attached="${key}"]`);
      if (label) {
        label.hidden = !file;
        label.textContent = file ? `Attached: ${file.name}` : '';
      }
    }
  });

  root.addEventListener('submit', (event) => {
    if (event.target.closest('[data-admin-login-form]')) {
      event.preventDefault();
      handleSignIn();
      return;
    }
    if (event.target.closest('[data-admin-design-form]')) {
      event.preventDefault();
      handleCreateDesign();
    }
  });

  function handleKeyDown(event) {
    if (event.key !== 'Escape') return;
    if (!selectedOrderNumber) return;
    if (proofOpen) proofOpen = false;
    else selectedOrderNumber = null;
    renderModal();
  }
  document.addEventListener('keydown', handleKeyDown);

  async function boot() {
    if (!token) {
      renderSignIn();
      return;
    }
    renderGateLoading();
    try {
      const verifiedEmail = await adminVerify(token);
      authEmail = verifiedEmail;
      renderDashboard();
      await loadOrders();
    } catch {
      token = null;
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {
        // ignore
      }
      renderSignIn();
    }
  }

  boot();

  return {
    refresh() {
      if (!authEmail) return;
      const tabsEl = root.querySelector('[data-admin-tabs]');
      if (tabsEl) tabsEl.innerHTML = tabsHtml();
      if (tab === 'catalog') {
        const productsList = root.querySelector('[data-admin-products-list]');
        if (productsList) renderCatalogProducts();
      }
    },
    destroy() {
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(toastTimer);
    },
  };
}
