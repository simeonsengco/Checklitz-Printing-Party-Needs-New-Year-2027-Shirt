import { BUSINESS_INFO, SERVICE_CATEGORIES } from '../data.js';
import { validateContactForm } from '../store.js';
import { escapeHtml } from '../dom.js';
import { icon } from '../icons.js';

const TOPICS = ['Custom Printing', 'Bulk Party Order', 'Order Support', 'General Inquiry'];

export function mountContact(container) {
  let form = {
    name: '',
    email: '',
    phone: '',
    topic: 'Custom Printing',
    message: '',
  };
  let errors = {};
  let submitted = false;

  container.innerHTML = '<div class="view contact-view"></div>';
  const root = container.firstElementChild;

  function render() {
    root.innerHTML = `
      <div class="container section">
        <div class="contact-head">
          <p class="eyebrow">Get in Touch</p>
          <h1 class="page-title">Custom Orders &amp; Customer Care</h1>
          <p class="contact-lead">Visit our shop in Tangos North, Navotas City or message us for custom t-shirts, DTF printing, tarpaulins, invitations, souvenirs, rush IDs, and party needs.</p>
        </div>

        <div class="contact-grid">
          <aside class="contact-info-card">
            <h2 class="contact-card-title">${escapeHtml(BUSINESS_INFO.name)}</h2>

            <div class="contact-details">
              <div class="contact-detail">
                ${icon('map-pin', 'i-16')}
                <div>
                  <p class="contact-detail-label">Store &amp; Print Studio</p>
                  <p class="contact-detail-strong">${escapeHtml(BUSINESS_INFO.landmark)}</p>
                  <p class="contact-detail-copy">${escapeHtml(BUSINESS_INFO.address)}</p>
                </div>
              </div>

              <div class="contact-detail">
                ${icon('mail', 'i-16')}
                <div>
                  <p class="contact-detail-label">Email</p>
                  <a class="contact-link break-all" href="mailto:${escapeHtml(BUSINESS_INFO.email)}">${escapeHtml(BUSINESS_INFO.email)}</a>
                </div>
              </div>

              <div class="contact-detail">
                ${icon('phone', 'i-16')}
                <div>
                  <p class="contact-detail-label">Viber / Mobile</p>
                  <a class="contact-link mono" href="tel:+639942827053">${escapeHtml(BUSINESS_INFO.phone)}</a>
                </div>
              </div>

              <div class="contact-detail">
                ${icon('message-square', 'i-16')}
                <div>
                  <p class="contact-detail-label">Facebook Page</p>
                  <p class="contact-detail-copy">${escapeHtml(BUSINESS_INFO.facebook)}</p>
                </div>
              </div>

              <div class="contact-detail">
                ${icon('clock', 'i-16')}
                <div>
                  <p class="contact-detail-label">Studio Hours</p>
                  <p class="contact-detail-copy">${escapeHtml(BUSINESS_INFO.hours)}</p>
                </div>
              </div>
            </div>

            <div class="contact-also">
              <p class="contact-detail-label caps">Also Available In-Store</p>
              <p class="contact-also-list">${escapeHtml(SERVICE_CATEGORIES.flatMap((cat) => cat.items).join(' · '))}</p>
            </div>
          </aside>

          <div class="contact-form-card">
            ${
              submitted
                ? `
              <div class="contact-success">
                ${icon('check-circle-2', 'i-48')}
                <h2 class="contact-success-title">Inquiry Received</h2>
                <p class="contact-success-copy">Thanks, ${escapeHtml(form.name)}. Our Checklitz team has logged your <span class="strong">${escapeHtml(form.topic)}</span> message and will reply to <span class="strong">${escapeHtml(form.email)}</span> within one business day.</p>
                <button type="button" class="btn btn-outline btn-md" data-contact-action="reset">Send Another Message</button>
              </div>`
                : `
              <form class="contact-form" novalidate data-contact-form>
                <h2 class="contact-card-title mb-2">Send an Inquiry</h2>

                <div class="form-grid-2">
                  <div class="field">
                    <label for="contact-name" class="field-label">Your Name *</label>
                    <input id="contact-name" name="name" type="text" class="input" placeholder="Maria Santos" value="${escapeHtml(form.name)}" />
                    ${errors.name ? `<p class="field-error">${escapeHtml(errors.name)}</p>` : ''}
                  </div>

                  <div class="field">
                    <label for="contact-email" class="field-label">Email Address *</label>
                    <input id="contact-email" name="email" type="email" class="input" placeholder="maria@example.ph" value="${escapeHtml(form.email)}" />
                    ${errors.email ? `<p class="field-error">${escapeHtml(errors.email)}</p>` : ''}
                  </div>
                </div>

                <div class="form-grid-2">
                  <div class="field">
                    <label for="contact-phone" class="field-label">Mobile Number (Optional)</label>
                    <input id="contact-phone" name="phone" type="tel" class="input" placeholder="0917 123 4567" value="${escapeHtml(form.phone)}" />
                  </div>

                  <div class="field">
                    <label for="contact-topic" class="field-label">Inquiry Topic</label>
                    <div class="select-wrap">
                      <select id="contact-topic" name="topic" class="select-control select-control-input">
                        ${TOPICS.map(
                          (topic) => `<option value="${escapeHtml(topic)}" ${form.topic === topic ? 'selected' : ''}>${escapeHtml(topic)}</option>`
                        ).join('')}
                      </select>
                      ${icon('chevron-down', 'i-16 select-icon')}
                    </div>
                  </div>
                </div>

                <div class="field">
                  <label for="contact-message" class="field-label">Message *</label>
                  <textarea id="contact-message" name="message" rows="4" class="input textarea" placeholder="Tell us about your shirt order, sizes, or custom print idea...">${escapeHtml(form.message)}</textarea>
                  ${errors.message ? `<p class="field-error">${escapeHtml(errors.message)}</p>` : ''}
                </div>

                <button type="submit" class="btn btn-primary btn-lg">Send Message</button>
              </form>`
            }
          </div>
        </div>
      </div>
    `;
  }

  root.addEventListener('input', (event) => {
    const field = event.target.closest('[name]');
    if (!field) return;
    form = { ...form, [field.name]: field.value };
    if (errors[field.name]) {
      delete errors[field.name];
      const fieldWrap = field.closest('.field');
      fieldWrap?.querySelector('.field-error')?.remove();
    }
  });

  root.addEventListener('change', (event) => {
    const field = event.target.closest('select[name="topic"]');
    if (field) form = { ...form, topic: field.value };
  });

  root.addEventListener('submit', (event) => {
    const formEl = event.target.closest('[data-contact-form]');
    if (!formEl) return;
    event.preventDefault();
    const validationErrors = validateContactForm(form);
    errors = validationErrors;
    if (Object.keys(validationErrors).length > 0) {
      render();
      return;
    }
    errors = {};
    submitted = true;
    render();
  });

  root.addEventListener('click', (event) => {
    if (!event.target.closest('[data-contact-action="reset"]')) return;
    submitted = false;
    form = { name: '', email: '', phone: '', topic: 'Custom Printing', message: '' };
    errors = {};
    render();
  });

  render();
  return { refresh() {}, destroy() {} };
}
