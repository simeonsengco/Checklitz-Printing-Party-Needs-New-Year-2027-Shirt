import { BRAND_LOGO_URL, BUSINESS_INFO } from '../data.js';
import { escapeHtml } from '../dom.js';

const STOREFRONT_LINKS = [
  { route: 'home', label: 'Home' },
  { route: 'shop', label: 'Shop All Tees' },
  { route: 'collection-2027', label: '2027 — New Year Collection' },
  { route: 'about', label: 'About & Services' },
  { route: 'contact', label: 'Contact & Inquiries' },
];

export function mountFooter(container, ctx) {
  container.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            <div class="footer-logo-wrap">
              <img class="footer-logo" src="${BRAND_LOGO_URL}" alt="${escapeHtml(BUSINESS_INFO.name)}" />
            </div>
            <p class="footer-description">
              Original graphic tees, DTF &amp; vinyl printing, rush ID &amp; document services, tarpaulins, souvenirs, and party needs in Navotas City.
            </p>
            <p class="footer-payments">
              Accepted Payments: GCash · Maya · Cash on Delivery · Bank Transfer
            </p>
          </div>

          <div class="footer-col">
            <h3 class="footer-heading">Storefront</h3>
            <ul class="footer-list">
              ${STOREFRONT_LINKS.map(
                (link) => `
                  <li>
                    <button type="button" class="footer-link" data-footer-nav="${link.route}">
                      ${escapeHtml(link.label)}
                    </button>
                  </li>`
              ).join('')}
            </ul>
          </div>

          <div class="footer-col">
            <h3 class="footer-heading">Visit &amp; Contact</h3>
            <ul class="footer-list footer-contact">
              <li class="footer-landmark">${escapeHtml(BUSINESS_INFO.landmark)}</li>
              <li>${escapeHtml(BUSINESS_INFO.address)}</li>
              <li class="footer-phone">${escapeHtml(BUSINESS_INFO.phone)}</li>
              <li class="footer-email">${escapeHtml(BUSINESS_INFO.email)}</li>
              <li>Facebook: ${escapeHtml(BUSINESS_INFO.facebook)}</li>
              <li class="footer-shipping">Free nationwide shipping on shirt orders ₱1,500+.</li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <button type="button" class="footer-copyright" data-footer-nav="admin">
            © ${new Date().getFullYear()} Checklitz Printing &amp; Party Needs. All rights reserved.
          </button>
          <p>Graphic Apparel · Custom Printing · Seasonal Releases</p>
        </div>
      </div>
    </footer>
  `;

  container.addEventListener('click', (event) => {
    const button = event.target.closest('[data-footer-nav]');
    if (!button) return;
    ctx.navigate(button.dataset.footerNav);
  });

  return { destroy() {} };
}
