import { BRAND_LOGO_URL, BUSINESS_INFO, SERVICES_BANNER_URL, SERVICE_CATEGORIES } from '../data.js';
import { escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

const PHILOSOPHY_CARDS = [
  {
    icon: 'palette',
    title: 'Our Design Philosophy',
    body: 'Every graphic—from the auspicious Year of the Fire Goat to chrome 2027 Club emblems—is illustrated to pop against rich Royal Cobalt cotton without compromising wearable balance.',
  },
  {
    icon: 'layers',
    title: 'Print Precision & Ink Depth',
    body: 'We calibrate high-definition DTF transfers with crisp white underbases and flexible cure bonding so vibrant gradients stay sharp through repeated washes.',
  },
  {
    icon: 'shield-check',
    title: 'Custom & Party Printing',
    body: 'Need matching family New Year shirts, corporate team tees, tarpaulins, mugs, or birthday party giveaways? Our studio handles both single-piece drops and bulk runs.',
  },
];

export function mountAbout(container, ctx) {
  container.innerHTML = `
    <div class="view about-view">
      <div class="container section about-sections">
        <section class="about-hero reveal">
          <div class="about-hero-copy">
            <p class="eyebrow">About Checklitz Printing &amp; Party Needs</p>
            <h1 class="about-title">Built for Celebrations, Crafted to Wear Every Day.</h1>
            <p class="about-lead">Located at ${escapeHtml(BUSINESS_INFO.address)} (${escapeHtml(BUSINESS_INFO.landmark)}), ${escapeHtml(BUSINESS_INFO.name)} serves both walk-in customers and nationwide apparel orders—turning milestone gatherings, barkada outings, and New Year countdowns into keepsakes built to last.</p>
            <p class="about-lead">Beyond our signature 2027 graphic t-shirt drops, our full-service print studio handles DTF apparel printing, vinyl stickers, tarpaulins, custom mugs, party needs, invitations, souvenirs, rush IDs, and everyday document printing.</p>

            <div class="location-callout">
              ${icon('map-pin', 'i-16')}
              <div>
                <p class="location-title">${escapeHtml(BUSINESS_INFO.landmark)}</p>
                <p class="location-copy">${escapeHtml(BUSINESS_INFO.address)} · ${escapeHtml(BUSINESS_INFO.phone)}</p>
              </div>
            </div>

            <div class="about-actions">
              <button type="button" class="btn btn-primary btn-md" data-about-nav="collection-2027">
                <span>See the 2027 Collection</span>
                ${icon('arrow-right', 'i-16')}
              </button>
              <button type="button" class="btn btn-outline btn-md" data-about-nav="contact">Inquire for Custom Services</button>
            </div>
          </div>

            <div class="about-media">
              <img class="about-logo" loading="lazy" width="600" height="200" src="${BRAND_LOGO_URL}" alt="${escapeHtml(BUSINESS_INFO.name)}" />
              <div class="about-media-grid">
                <img loading="lazy" width="1200" height="1680" src="/assets/images/shirt-003.webp" alt="Year of the Fire Goat Tee" />
                <img loading="lazy" width="1200" height="1680" src="/assets/images/shirt-007.webp" alt="Fire Goat Social Club Tee" />
              </div>
            </div>
        </section>

        <section class="about-services">
          <div class="section-head">
            <div>
              <p class="eyebrow">Full-Service Print &amp; Party Hub</p>
              <h2 class="section-title">Complete Checklitz Services</h2>
            </div>
            <button type="button" class="link-btn link-accent" data-about-nav="contact">Message us for rates &amp; bulk quotes →</button>
          </div>

          <div class="about-service-grid">
            ${SERVICE_CATEGORIES.map(
              (group, idx) => `
                <div class="service-card reveal" style="--reveal-delay:${idx * 80}ms">
                  <h3 class="service-title">${escapeHtml(group.title)}</h3>
                  <ul class="check-list">
                    ${group.items
                      .map(
                        (service) => `<li>${icon('check-circle-2', 'i-16')}<span>${escapeHtml(service)}</span></li>`
                      )
                      .join('')}
                  </ul>
                </div>`
            ).join('')}
          </div>

          <div class="banner-card reveal">
            <div class="banner-card-head">
              <p class="banner-card-label">Official Storefront Banner &amp; Directory</p>
              <p class="banner-card-address">${escapeHtml(BUSINESS_INFO.address)}</p>
            </div>
            <div class="banner-media">
              <img loading="lazy" width="1600" height="900" src="${SERVICES_BANNER_URL}" alt="Checklitz Printing and Party Needs complete services and Navotas City address banner" />
            </div>
          </div>
        </section>

        <section class="about-philosophy-grid">
          ${PHILOSOPHY_CARDS.map(
            (card, idx) => `
              <article class="philosophy-card reveal" style="--reveal-delay:${idx * 80}ms">
                ${icon(card.icon, 'i-24 text-accent')}
                <h2 class="philosophy-title">${escapeHtml(card.title)}</h2>
                <p class="philosophy-body">${escapeHtml(card.body)}</p>
              </article>`
          ).join('')}
        </section>
      </div>
    </div>
  `;

  const root = container.firstElementChild;
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-about-nav]');
    if (button) ctx.navigate(button.dataset.aboutNav);
  });

  return { refresh() {}, destroy() {} };
}
