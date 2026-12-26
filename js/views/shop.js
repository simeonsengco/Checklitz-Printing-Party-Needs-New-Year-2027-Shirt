import { filterAndSortProducts } from '../store.js';
import { bindImageFallbacks, escapeHtml, initReveal } from '../dom.js';
import { icon } from '../icons.js';
import { productCardHtml } from '../components/product-card.js';

const CATEGORIES = [
  'All',
  '2027 New Year',
  'Fire Goat Series',
  'Club Edition',
  'Best Sellers',
  'New Arrivals',
];

export function mountShop(container, ctx) {
  let selectedCategory = 'All';
  let priceFilter = 'all';
  let sortOption = 'featured';

  container.innerHTML = `
    <div class="view shop-view">
      <div class="container section">
        <div class="page-head">
          <div>
            <p class="eyebrow">Full Catalog</p>
            <h1 class="page-title">Shop Graphic Apparel</h1>
            <p class="page-sub">Every design is printed to crisp detail by Checklitz Printing &amp; Party Needs.</p>
          </div>
          <p class="page-count" data-shop-count></p>
        </div>

        <div class="toolbar">
          <div class="toolbar-row">
            <div class="select-wrap toolbar-category">
              <select class="select-control" data-shop-filter="category" aria-label="Filter by category">
                ${CATEGORIES.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('')}
              </select>
              ${icon('chevron-down', 'i-16 select-icon')}
            </div>

            <div class="toolbar-controls">
              <div class="search-field search-field-sm">
                ${icon('search', 'i-16 search-field-icon')}
                <input type="search" class="input search-input-field" data-shop-search placeholder="Search designs..." aria-label="Filter catalog by keyword" autocomplete="off" />
              </div>

              <div class="toolbar-selects">
                ${icon('sliders-horizontal', 'i-16 toolbar-sliders-icon')}
                <div class="select-wrap toolbar-select">
                  <select class="select-control select-control-sm" data-shop-filter="price" aria-label="Filter by price range">
                    <option value="all">All Prices</option>
                    <option value="under-600">Under ₱600</option>
                    <option value="600-700">₱600 – ₱700</option>
                    <option value="over-700">Over ₱700</option>
                  </select>
                  ${icon('chevron-down', 'i-16 select-icon')}
                </div>

                <div class="select-wrap toolbar-select">
                  <select class="select-control select-control-sm" data-shop-filter="sort" aria-label="Sort products">
                    <option value="featured">Sort: Featured</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="name-asc">Name: A to Z</option>
                  </select>
                  ${icon('chevron-down', 'i-16 select-icon')}
                </div>
              </div>
            </div>
          </div>

          <div data-shop-active></div>
        </div>

        <div data-shop-grid></div>
      </div>
    </div>
  `;

  const root = container.firstElementChild;
  const countEl = root.querySelector('[data-shop-count]');
  const activeEl = root.querySelector('[data-shop-active]');
  const gridEl = root.querySelector('[data-shop-grid]');
  const searchInput = root.querySelector('[data-shop-search]');
  const categorySelect = root.querySelector('[data-shop-filter="category"]');
  const priceSelect = root.querySelector('[data-shop-filter="price"]');
  const sortSelect = root.querySelector('[data-shop-filter="sort"]');

  function getFiltered() {
    return filterAndSortProducts(ctx.state.products, {
      category: selectedCategory,
      priceFilter,
      search: ctx.state.searchQuery,
      sort: sortOption,
    });
  }

  function resetFilters() {
    selectedCategory = 'All';
    priceFilter = 'all';
    sortOption = 'featured';
    categorySelect.value = 'All';
    priceSelect.value = 'all';
    sortSelect.value = 'featured';
    searchInput.value = '';
    ctx.setSearchQuery('');
    renderList();
  }

  function renderList() {
    const products = ctx.state.products;
    const query = ctx.state.searchQuery;
    const filtered = getFiltered();

    countEl.textContent = `Showing ${filtered.length} of ${products.length} designs`;

    const hasActiveFilters =
      selectedCategory !== 'All' ||
      priceFilter !== 'all' ||
      query.trim().length > 0 ||
      sortOption !== 'featured';

    activeEl.innerHTML = hasActiveFilters
      ? `
        <div class="active-filters">
          <span>Active filters applied${query.trim() ? ` for "${escapeHtml(query.trim())}"` : ''}</span>
          <button type="button" class="link-btn link-strong" data-shop-reset>
            ${icon('x', 'i-14')}
            <span>Clear Filters</span>
          </button>
        </div>`
      : '';

    if (filtered.length === 0) {
      gridEl.innerHTML = `
        <div class="empty-card">
          <p class="empty-title">No matching shirts found</p>
          <p class="empty-copy">Try clearing your search keyword or switching category filters.</p>
          <button type="button" class="btn btn-primary btn-md" data-shop-reset>Show All Designs</button>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = `<div class="product-grid">${filtered.map((p, i) => productCardHtml(p, i)).join('')}</div>`;
    bindImageFallbacks(gridEl);
    initReveal(gridEl);
  }

  root.addEventListener('change', (event) => {
    const select = event.target.closest('[data-shop-filter]');
    if (!select) return;
    const filter = select.dataset.shopFilter;
    if (filter === 'category') selectedCategory = select.value;
    else if (filter === 'price') priceFilter = select.value;
    else if (filter === 'sort') sortOption = select.value;
    renderList();
  });

  searchInput.addEventListener('input', (event) => {
    ctx.setSearchQuery(event.target.value);
    renderList();
  });

  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-shop-reset]')) resetFilters();
  });

  function syncControls() {
    categorySelect.value = selectedCategory;
    priceSelect.value = priceFilter;
    sortSelect.value = sortOption;
    if (searchInput.value !== ctx.state.searchQuery) searchInput.value = ctx.state.searchQuery;
  }

  syncControls();
  renderList();

  return {
    refresh() {
      syncControls();
      renderList();
    },
    destroy() {},
  };
}
