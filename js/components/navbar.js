import { BRAND_LOGO_URL } from '../data.js';
import { $, escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

const NAV_ITEMS = [
  { route: 'home', label: 'Home' },
  { route: 'shop', label: 'Shop' },
  { route: 'collection-2027', label: '2027 Collection' },
  { route: 'about', label: 'About Us' },
  { route: 'contact', label: 'Contact' },
];

function navItemHtml(item, mobile = false) {
  return `<button type="button" class="nav-link${mobile ? ' mobile-nav-link' : ''}" data-nav="${item.route}">${escapeHtml(item.label)}</button>`;
}

export function mountNavbar(container, ctx) {
  let searchOpen = false;
  let mobileOpen = false;
  let localSearch = ctx.state.searchQuery;
  let lastCount = -1;

  container.innerHTML = `
    <header class="site-header">
      <div class="container header-inner">
        <button type="button" class="brand" data-nav="home" aria-label="Checklitz Printing & Party Needs Home">
          <img class="brand-logo" src="${BRAND_LOGO_URL}" alt="Checklitz Printing & Party Needs" />
          <span class="brand-fallback" hidden>Checklitz Printing</span>
        </button>

        <nav class="main-nav" aria-label="Main navigation">
          ${NAV_ITEMS.map((item) => navItemHtml(item)).join('')}
        </nav>

        <div class="header-actions">
          <button type="button" class="icon-btn" data-action="toggle-theme" data-testid="theme-toggle-button"></button>
          <button type="button" class="icon-btn" data-action="toggle-search" aria-label="Toggle product search" aria-expanded="false"></button>
          <button type="button" class="cart-button" data-action="open-cart" data-testid="nav-cart-button">
            ${icon('shopping-bag', 'i-16')}
            <span class="cart-button-label">Bag</span>
            <span class="cart-badge" data-testid="cart-badge-count">0</span>
          </button>
          <button type="button" class="icon-btn mobile-toggle" data-action="toggle-mobile" aria-expanded="false"></button>
        </div>
      </div>

      <div class="search-panel" hidden>
        <form class="container search-form">
          ${icon('search', 'i-16')}
          <input type="search" class="search-input" placeholder="Search 2027 tees, Fire Goat, Hello 2027, Chrome Club..." aria-label="Search shirts" autocomplete="off" />
          <button type="submit" class="btn btn-primary btn-xs">Search Shop</button>
        </form>
      </div>

      <nav class="mobile-nav" aria-label="Mobile navigation" hidden>
        ${NAV_ITEMS.map((item) => navItemHtml(item, true)).join('')}
      </nav>
    </header>
  `;

  const header = $('.site-header', container);
  const brandImage = $('.brand-logo', container);
  const brandFallback = $('.brand-fallback', container);
  const themeButton = $('[data-action="toggle-theme"]', container);
  const searchButton = $('[data-action="toggle-search"]', container);
  const searchPanel = $('.search-panel', container);
  const searchInput = $('.search-input', container);
  const searchForm = $('.search-form', container);
  const mobileButton = $('[data-action="toggle-mobile"]', container);
  const mobileNav = $('.mobile-nav', container);
  const cartButton = $('[data-action="open-cart"]', container);
  const cartBadge = $('.cart-badge', container);

  function showLogoFallback() {
    brandImage.hidden = true;
    brandFallback.hidden = false;
  }

  brandImage.addEventListener('error', showLogoFallback);
  if (brandImage.complete && brandImage.naturalWidth === 0) showLogoFallback();

  function update() {
    const route = ctx.state.route;

    container.querySelectorAll('[data-nav]').forEach((button) => {
      const target = button.dataset.nav;
      const active =
        route === target || (route === 'product' && target === 'shop');
      button.classList.toggle('is-active', active);
      if (button.closest('.mobile-nav')) {
        button.setAttribute('aria-current', active ? 'page' : 'false');
      }
    });

    const isDark = ctx.state.theme === 'dark';
    themeButton.innerHTML = icon(isDark ? 'sun' : 'moon', 'i-18');
    themeButton.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');

    searchButton.innerHTML = icon(searchOpen ? 'x' : 'search', 'i-20');
    searchButton.setAttribute('aria-expanded', String(searchOpen));
    searchPanel.hidden = !searchOpen;

    mobileButton.innerHTML = icon(mobileOpen ? 'x' : 'menu', 'i-20');
    mobileButton.setAttribute('aria-label', mobileOpen ? 'Close navigation menu' : 'Open navigation menu');
    mobileButton.setAttribute('aria-expanded', String(mobileOpen));
    mobileNav.hidden = !mobileOpen;

    const count = ctx.cartCount();
    cartButton.setAttribute(
      'aria-label',
      `Open shopping cart with ${count} item${count === 1 ? '' : 's'}`
    );
    cartBadge.textContent = String(count);
    if (count !== lastCount) {
      cartBadge.classList.remove('bump');
      if (lastCount !== -1) {
        void cartBadge.offsetWidth;
        cartBadge.classList.add('bump');
      }
      lastCount = count;
    }

    if (!searchOpen) localSearch = ctx.state.searchQuery;
    if (searchInput.value !== localSearch) searchInput.value = localSearch;
  }

  header.addEventListener('click', (event) => {
    const navButton = event.target.closest('[data-nav]');
    if (navButton) {
      ctx.navigate(navButton.dataset.nav);
      mobileOpen = false;
      update();
      return;
    }

    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    const action = actionButton.dataset.action;
    if (action === 'toggle-theme') {
      ctx.toggleTheme();
      update();
    } else if (action === 'toggle-search') {
      searchOpen = !searchOpen;
      if (searchOpen) {
        localSearch = ctx.state.searchQuery;
        searchInput.value = localSearch;
      }
      update();
      if (searchOpen) searchInput.focus();
    } else if (action === 'open-cart') {
      ctx.openCart();
    } else if (action === 'toggle-mobile') {
      mobileOpen = !mobileOpen;
      update();
    }
  });

  searchInput.addEventListener('input', (event) => {
    localSearch = event.target.value;
  });

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    searchOpen = false;
    mobileOpen = false;
    update();
    ctx.searchSubmit(localSearch);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || (!searchOpen && !mobileOpen)) return;
    searchOpen = false;
    mobileOpen = false;
    update();
  });

  update();
  return { update, destroy() {} };
}
