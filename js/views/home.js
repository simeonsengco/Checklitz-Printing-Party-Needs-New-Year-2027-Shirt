import { formatPhp } from '../store.js';
import { getColorImages, getProductColorOptions } from '../data.js';
import { bindImageFallbacks, escapeHtml, initReveal } from '../dom.js';
import { icon } from '../icons.js';
import { productCardHtml } from '../components/product-card.js';

const PRODUCT_CYCLE_MS = 4500;
const COLOR_CYCLE_MS = 45000;

const HERO_SPOTLIGHT_IDS = [
  'chk-2027-007',
  'chk-2027-003',
  'chk-2027-005',
  'chk-2027-001',
];

const MARQUEE_ITEMS = [
  '2027 — NEW YEAR COLLECTION',
  'YEAR OF THE FIRE GOAT',
  '2027 CLUB STREET EDITION',
  'HIGH-DEFINITION DTF PRINTING',
  'CUSTOM PARTY & BARKADA TEES',
  'NATIONWIDE PHILIPPINE SHIPPING',
];

export function mountHome(container, ctx) {
  let activeIdx = 0;
  let activeColorIdx = 0;
  let autoCycle = true;
  let timer = null;
  let colorTimer = null;

  container.innerHTML = `
    <div class="view home-view">
      <section class="hero-section">
        <div class="hero-spotlight animate-spotlight" aria-hidden="true"></div>
        <div class="hero-spotlight-secondary" aria-hidden="true"></div>

        <div class="container hero-inner">
          <div class="hero-grid">
            <div class="hero-copy">
              <div class="hero-copy-main">
                <p class="eyebrow hero-eyebrow">Checklitz Printing &amp; Party Needs · 2027 Capsule</p>
                <h1 class="hero-title">Bold Graphic Tees Built for New Beginnings.</h1>
                <p class="hero-lead">Original custom-printed streetwear and festive celebration apparel—spotlighting our 2027 Year of the Fire Goat and New Year graphic capsule.</p>
                <div class="hero-actions">
                  <button type="button" class="btn btn-primary btn-lg" data-home-nav="shop">
                    <span>Shop Now</span>
                    ${icon('arrow-right', 'i-16')}
                  </button>
                  <button type="button" class="btn btn-outline btn-lg" data-home-nav="collection-2027">2027 — New Year Collection</button>
                </div>
              </div>

              <div class="hero-facts">
                <div>
                  <p class="hero-fact-title">High-Def DTF</p>
                  <p class="hero-fact-sub">Crisp multi-layer ink</p>
                </div>
                <div>
                  <p class="hero-fact-title">Sizes XS to 2XL</p>
                  <p class="hero-fact-sub">Unisex PH fit</p>
                </div>
                <div>
                  <p class="hero-fact-title">Nationwide PH</p>
                  <p class="hero-fact-sub">COD, GCash &amp; Maya</p>
                </div>
              </div>
            </div>

            <div class="hero-stage" data-hero-stage></div>
          </div>
        </div>
      </section>

      <div class="marquee-strip" aria-hidden="true">
        <div class="marquee-track animate-marquee">
          ${[...MARQUEE_ITEMS, ...MARQUEE_ITEMS]
            .map(
              (text) => `
                <div class="marquee-item">
                  <span>${escapeHtml(text)}</span>
                  <span class="marquee-dot">·</span>
                </div>`
            )
            .join('')}
        </div>
      </div>

      <section class="container section">
        <div class="section-head">
          <div>
            <p class="eyebrow">Featured Collection</p>
            <h2 class="section-title">2027 Graphic Shirt Releases</h2>
          </div>
          <button type="button" class="link-btn link-arrow" data-home-nav="shop">
            <span data-featured-count></span>
            ${icon('arrow-right', 'i-16')}
          </button>
        </div>
        <div class="product-grid" data-featured-grid></div>
      </section>

      <section class="container section-tight-bottom">
        <div class="spotlight-panel reveal">
          <div class="spotlight-copy">
            <div class="spotlight-copy-main">
              <p class="eyebrow eyebrow-blue">2027 — New Year Collection</p>
              <h2 class="spotlight-title">Year of the Fire Goat &amp; 2027 Club Editions</h2>
              <p class="spotlight-lead">From auspicious Fire Goat zodiac crests and festive countdown graphics to dual-sided Y2K chrome Club tees—every print is produced in-house at Checklitz Printing &amp; Party Needs for vivid durability.</p>

              <ul class="check-list check-list-light">
                <li>${icon('check', 'i-16')}<span>Front &amp; back neck crest prints on 2027 Club tees</span></li>
                <li>${icon('check', 'i-16')}<span>Available for solo wear, barkada sets, and family reunions</span></li>
                <li>${icon('sparkles', 'i-16')}<span>Custom party &amp; event printing available via inquiry</span></li>
              </ul>
            </div>

            <div class="spotlight-actions">
              <button type="button" class="btn btn-light btn-md" data-home-nav="collection-2027">
                <span>Explore 2027 Collection</span>
                ${icon('arrow-right', 'i-16')}
              </button>
              <button type="button" class="btn btn-ghost-light btn-md" data-home-nav="about">Our Print Story</button>
            </div>
          </div>

          <div class="spotlight-gallery">
            <button type="button" class="spotlight-card" data-home-spotlight="chk-2027-005">
              <img loading="lazy" src="/assets/images/shirt-005-front.webp" alt="2027 Club New Year New Era Front Print" />
              <span>Front Chest Print</span>
            </button>
            <button type="button" class="spotlight-card" data-home-spotlight="chk-2027-005">
              <img loading="lazy" src="/assets/images/shirt-005-back.webp" alt="2027 Club Fire Goat Back Neck Crest" />
              <span>2027 Club Back Crest</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `;

  const root = container.firstElementChild;
  const stage = root.querySelector('[data-hero-stage]');
  const featuredGrid = root.querySelector('[data-featured-grid]');
  const featuredCount = root.querySelector('[data-featured-count]');

  function getHeroProducts() {
    const { products } = ctx.state;
    const list = HERO_SPOTLIGHT_IDS.map((id) => products.find((p) => p.id === id)).filter(Boolean);
    return list.length ? list : products.slice(0, 4);
  }

  function activeProduct() {
    const list = getHeroProducts();
    return list[activeIdx] ?? list[0] ?? ctx.state.products[0];
  }

  function renderStage() {
    const heroProducts = getHeroProducts();
    const product = activeProduct();
    if (!product) return;
    const colors = getProductColorOptions(product);
    const color = colors[activeColorIdx % colors.length] ?? colors[0];
    const image = getColorImages(product, color.id)[0] ?? product.images[0];

    stage.innerHTML = `
      <div class="hero-halo" aria-hidden="true"></div>

      <div class="hero-stage-head">
        <div class="min-w-0">
          <p class="hero-stage-eyebrow">Featured Drop · ${escapeHtml(product.collectionTheme)}</p>
          <button type="button" class="hero-stage-name" data-home-action="select-active">${escapeHtml(product.name)}</button>
        </div>
        <div class="hero-stage-meta">
          <span class="hero-stage-price">${formatPhp(product.price)}</span>
          <span class="hero-color-label" data-hero-color="${escapeHtml(color.id)}">
            <span class="hero-color-dot" style="--swatch:${escapeHtml(color.hex)}"></span>
            ${escapeHtml(color.name)}
          </span>
        </div>
      </div>

      <div class="hero-image-area">
        <button type="button" class="hero-tilt has-fallback" data-home-action="select-active" aria-label="Inspect ${escapeHtml(product.name)} in ${escapeHtml(color.name)}">
          <div class="media-fallback" aria-hidden="true">${icon('shirt', 'i-64')}<span>${escapeHtml(product.name)}</span></div>
          <img class="hero-image animate-float-slow" src="${escapeHtml(image.src)}" alt="${escapeHtml(product.name)} — ${escapeHtml(color.name)}" data-fallback />
        </button>
      </div>

      <div class="hero-controls">
        <div class="hero-thumbs">
          ${heroProducts
            .map((item, idx) => {
              const itemColors = getProductColorOptions(item);
              const itemColor = itemColors[activeColorIdx % itemColors.length] ?? itemColors[0];
              const itemImage = getColorImages(item, itemColor.id)[0] ?? item.images[0];
              return `
                <button type="button" class="hero-thumb ${idx === activeIdx ? 'is-active' : ''}" data-home-action="thumb" data-index="${idx}" aria-label="Preview ${escapeHtml(item.name)} in ${escapeHtml(itemColor.name)}" title="${escapeHtml(item.name)} — ${escapeHtml(itemColor.name)}">
                  <img src="${escapeHtml(itemImage.src)}" loading="lazy" alt="${escapeHtml(item.name)} — ${escapeHtml(itemColor.name)}" />
                  ${idx === activeIdx && autoCycle ? '<span class="hero-progress" aria-hidden="true"></span>' : ''}
                </button>`;
            })
            .join('')}
        </div>

        <div class="hero-control-group">
          <button type="button" class="icon-btn icon-btn-bordered" data-home-action="toggle-cycle" aria-label="${autoCycle ? 'Pause hero reel' : 'Play hero reel'}">
            ${icon(autoCycle ? 'pause' : 'play', 'i-14')}
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-home-action="select-active">View Shirt</button>
        </div>
      </div>
    `;

    bindImageFallbacks(stage);
  }

  function renderFeatured() {
    const { products } = ctx.state;
    const featured = products.filter((p) => p.featured).slice(0, 6);
    if (featuredCount) featuredCount.textContent = `Browse All ${products.length} Designs`;
    if (featuredGrid) featuredGrid.innerHTML = featured.map((p, i) => productCardHtml(p, i)).join('');
    bindImageFallbacks(featuredGrid);
    initReveal(featuredGrid);
  }

  function scheduleTimer() {
    window.clearInterval(timer);
    window.clearInterval(colorTimer);
    timer = null;
    colorTimer = null;
    if (!autoCycle) return;

    timer = window.setInterval(() => {
      const len = getHeroProducts().length;
      if (len <= 0) return;
      activeIdx = (activeIdx + 1) % len;
      renderStage();
    }, PRODUCT_CYCLE_MS);

    colorTimer = window.setInterval(() => {
      const product = activeProduct();
      if (!product) return;
      const colorCount = getProductColorOptions(product).length;
      if (colorCount <= 1) return;
      activeColorIdx = (activeColorIdx + 1) % colorCount;
      renderStage();
    }, COLOR_CYCLE_MS);
  }

  root.addEventListener('click', (event) => {
    const navButton = event.target.closest('[data-home-nav]');
    if (navButton) {
      ctx.navigate(navButton.dataset.homeNav);
      return;
    }

    const spotlight = event.target.closest('[data-home-spotlight]');
    if (spotlight) {
      ctx.openProduct(spotlight.dataset.homeSpotlight);
      return;
    }

    const button = event.target.closest('[data-home-action]');
    if (!button) return;
    const action = button.dataset.homeAction;
    if (action === 'select-active') {
      const product = activeProduct();
      if (product) ctx.openProduct(product.id);
    } else if (action === 'thumb') {
      activeIdx = Number(button.dataset.index);
      autoCycle = false;
      scheduleTimer();
      renderStage();
    } else if (action === 'toggle-cycle') {
      autoCycle = !autoCycle;
      scheduleTimer();
      renderStage();
    }
  });

  stage.addEventListener('mousemove', (event) => {
    const tilt = stage.querySelector('.hero-tilt');
    if (!tilt) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    const rx = Number((-ny * 7).toFixed(2));
    const ry = Number((nx * 9).toFixed(2));
    tilt.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  });

  stage.addEventListener('mouseleave', () => {
    const tilt = stage.querySelector('.hero-tilt');
    if (tilt) tilt.style.transform = '';
  });

  renderStage();
  renderFeatured();
  scheduleTimer();

  return {
    refresh() {
      const len = getHeroProducts().length;
      if (activeIdx >= len) activeIdx = 0;
      renderStage();
      renderFeatured();
    },
    destroy() {
      window.clearInterval(timer);
      window.clearInterval(colorTimer);
    },
  };
}
