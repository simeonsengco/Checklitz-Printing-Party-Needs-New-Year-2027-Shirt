import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PRODUCTS,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  TSHIRT_COLORS,
  DEFAULT_COLOR_ID,
  getColorImages,
  getColorName,
  getColorOption,
  getProductColorOptions,
} from '../js/data.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import {
  calculateCartTotals,
  filterAndSortProducts,
  formatPhp,
  generateOrderNumber,
  getPaymentMethodSummary,
  removeCartItem,
  updateCartItemQuantity,
  upsertCartItem,
  validateCheckoutForm,
  validateContactForm,
} from '../js/store.js';

const baseCheckoutForm = {
  fullName: 'Juan Dela Cruz',
  email: 'juan@example.ph',
  contactNumber: '09171234567',
  address: '123 Rizal Ave, Brgy. San Antonio',
  city: 'Makati City',
  province: 'Metro Manila (NCR)',
  postalCode: '1203',
  paymentMethod: 'gcash',
  notes: '',
  referenceNumber: 'REF-123456',
  ewalletNumber: '09171234567',
  ewalletAccountName: 'Juan Dela Cruz',
  paymentProof: { size: 2048 },
};

describe('Checklitz storefront pure logic', () => {
  it('formats PHP currency without decimals cleanly', () => {
    assert.equal(formatPhp(350), '₱350');
    assert.equal(formatPhp(1500), '₱1,500');
  });

  it('filters by category, theme, price bracket, and search query', () => {
    const clubDrops = filterAndSortProducts(PRODUCTS, {
      theme: '2027 Club Street',
    });
    assert.equal(clubDrops.length, 2);
    assert.ok(clubDrops.every((p) => p.collectionTheme === '2027 Club Street'));

    const under600 = filterAndSortProducts(PRODUCTS, {
      priceFilter: 'under-600',
    });
    assert.ok(under600.length >= 2);
    assert.ok(under600.every((p) => p.price < 600));

    const searchGoat = filterAndSortProducts(PRODUCTS, {
      search: 'social club',
    });
    assert.equal(searchGoat.length, 1);
    assert.equal(searchGoat[0].id, 'chk-2027-007');
  });

  it('sorts products by price ascending and descending', () => {
    const asc = filterAndSortProducts(PRODUCTS, { sort: 'price-asc' });
    for (let i = 1; i < asc.length; i++) {
      assert.ok(asc[i].price >= asc[i - 1].price);
    }

    const desc = filterAndSortProducts(PRODUCTS, { sort: 'price-desc' });
    for (let i = 1; i < desc.length; i++) {
      assert.ok(desc[i].price <= desc[i - 1].price);
    }
  });

  it('manages cart items immutably across add, update, and remove', () => {
    let cart = upsertCartItem([], 'chk-2027-001', 'M', 1);
    assert.equal(cart.length, 1);
    assert.equal(cart[0].quantity, 1);

    cart = upsertCartItem(cart, 'chk-2027-001', 'M', 2);
    assert.equal(cart.length, 1);
    assert.equal(cart[0].quantity, 3);

    cart = upsertCartItem(cart, 'chk-2027-001', 'L', 1);
    assert.equal(cart.length, 2);

    cart = updateCartItemQuantity(cart, 'chk-2027-001', 'M', 0);
    assert.equal(cart.length, 1);
    assert.equal(cart[0].size, 'L');

    cart = removeCartItem(cart, 'chk-2027-001', 'L');
    assert.equal(cart.length, 0);
  });

  it('clamps cart quantities between 1 and 99', () => {
    const added = upsertCartItem([], 'chk-2027-001', 'M', 150);
    assert.equal(added[0].quantity, 99);

    const updated = updateCartItemQuantity(added, 'chk-2027-001', 'M', 500);
    assert.equal(updated[0].quantity, 99);
  });

  it('keeps Royal Cobalt Blue, White, and Aqua Splash as separate cart lines', () => {
    let cart = upsertCartItem([], 'chk-2027-001', 'M', 1);
    cart = upsertCartItem(cart, 'chk-2027-001', 'M', 2, 'white');
    cart = upsertCartItem(cart, 'chk-2027-001', 'M', 1, 'aqua-splash');
    assert.equal(cart.length, 3);
    assert.deepEqual(
      cart.map((item) => [item.colorId, item.quantity]),
      [
        [DEFAULT_COLOR_ID, 1],
        ['white', 2],
        ['aqua-splash', 1],
      ]
    );

    cart = upsertCartItem(cart, 'chk-2027-001', 'M', 1, 'white');
    assert.equal(cart.length, 3);
    assert.equal(cart.find((item) => item.colorId === 'white').quantity, 3);

    cart = updateCartItemQuantity(cart, 'chk-2027-001', 'M', 5, 'aqua-splash');
    assert.equal(cart.find((item) => item.colorId === 'aqua-splash').quantity, 5);
    assert.equal(cart.find((item) => item.colorId === 'white').quantity, 3);

    cart = updateCartItemQuantity(cart, 'chk-2027-001', 'M', 0, 'white');
    assert.deepEqual(
      cart.map((item) => item.colorId),
      [DEFAULT_COLOR_ID, 'aqua-splash']
    );

    cart = removeCartItem(cart, 'chk-2027-001', 'M', 'aqua-splash');
    assert.deepEqual(
      cart.map((item) => [item.colorId, item.quantity]),
      [[DEFAULT_COLOR_ID, 1]]
    );
  });

  it('exposes three color variants with existing image assets for every product', () => {
    assert.deepEqual(
      TSHIRT_COLORS.map((color) => color.id),
      ['royal-blue', 'white', 'aqua-splash']
    );
    assert.deepEqual(
      TSHIRT_COLORS.map((color) => color.name),
      ['Royal Cobalt Blue', 'White', 'Aqua Splash']
    );

    for (const product of PRODUCTS) {
      const colors = getProductColorOptions(product);
      assert.equal(colors.length, 3, product.id);
      assert.equal(getColorName(product, 'white'), 'White');
      assert.equal(getColorOption(product, 'aqua-splash').id, 'aqua-splash');

      for (const color of colors) {
        const images = getColorImages(product, color.id);
        assert.equal(images.length, product.images.length, `${product.id} ${color.id}`);
        for (const image of images) {
          assert.ok(
            fs.existsSync(path.join(projectRoot, image.src)),
            `Missing color image asset: ${image.src}`
          );
        }
      }

      const blueFront = getColorImages(product, 'royal-blue')[0].src;
      const whiteFront = getColorImages(product, 'white')[0].src;
      const aquaFront = getColorImages(product, 'aqua-splash')[0].src;
      assert.match(whiteFront, /-white\.webp$/);
      assert.match(aquaFront, /-aqua\.webp$/);
      assert.notEqual(whiteFront, blueFront);
      assert.notEqual(aquaFront, blueFront);
    }
  });

  it('falls back to a single color for custom admin designs', () => {
    const customDesign = {
      id: 'custom-123',
      name: 'Custom Design',
      colorName: 'Royal Cobalt Blue',
      colorHex: '#0D3BFF',
      images: [{ src: 'data:image/png;base64,abc', label: 'Front' }],
    };
    const colors = getProductColorOptions(customDesign);
    assert.equal(colors.length, 1);
    assert.equal(colors[0].id, DEFAULT_COLOR_ID);
    assert.deepEqual(getColorImages(customDesign, 'white'), customDesign.images);
  });

  it('calculates cart totals and free shipping threshold accurately', () => {
    const empty = calculateCartTotals([], PRODUCTS);
    assert.equal(empty.itemsCount, 0);
    assert.equal(empty.subtotal, 0);
    assert.equal(empty.shippingFee, 0);
    assert.equal(empty.total, 0);

    const single = calculateCartTotals(
      [{ productId: 'chk-2027-001', size: 'M', quantity: 1 }],
      PRODUCTS
    );
    assert.equal(single.subtotal, 350);
    assert.equal(single.shippingFee, STANDARD_SHIPPING_FEE);
    assert.equal(single.total, 350 + STANDARD_SHIPPING_FEE);
    assert.equal(single.qualifiesForFreeShipping, false);
    assert.equal(single.freeShippingRemaining, FREE_SHIPPING_THRESHOLD - 350);

    const bulk = calculateCartTotals(
      [{ productId: 'chk-2027-001', size: 'L', quantity: 5 }],
      PRODUCTS
    );
    assert.equal(bulk.subtotal, 1750);
    assert.equal(bulk.shippingFee, 0);
    assert.equal(bulk.total, 1750);
    assert.equal(bulk.qualifiesForFreeShipping, true);
    assert.equal(bulk.freeShippingRemaining, 0);

    const unknown = calculateCartTotals(
      [{ productId: 'does-not-exist', size: 'M', quantity: 2 }],
      PRODUCTS
    );
    assert.equal(unknown.itemsCount, 0);
    assert.equal(unknown.total, 0);
  });

  it('validates Philippine checkout fields, payment proofs, and method summaries', () => {
    assert.deepEqual(validateCheckoutForm(baseCheckoutForm), {});

    assert.equal(getPaymentMethodSummary(baseCheckoutForm).title, 'GCash');
    assert.ok(getPaymentMethodSummary(baseCheckoutForm).detail.includes('09934039625'));
    assert.equal(
      getPaymentMethodSummary({ ...baseCheckoutForm, paymentMethod: 'maya' }).title,
      'Maya'
    );

    const codResult = validateCheckoutForm({
      ...baseCheckoutForm,
      paymentMethod: 'cod',
      paymentProof: undefined,
      referenceNumber: '',
      ewalletNumber: '',
      ewalletAccountName: '',
    });
    assert.deepEqual(codResult, {});
    assert.equal(
      getPaymentMethodSummary({ ...baseCheckoutForm, paymentMethod: 'cod', codChangeFor: '₱1,000' }).detail,
      'Pay courier on delivery · Change requested for ₱1,000'
    );

    const bankResult = validateCheckoutForm({
      ...baseCheckoutForm,
      paymentMethod: 'bank-transfer',
      bankAccountNumber: '1234567890',
      bankAccountName: 'Juan Dela Cruz',
      bankName: 'BDO',
    });
    assert.deepEqual(bankResult, {});
    assert.equal(
      getPaymentMethodSummary({ ...baseCheckoutForm, paymentMethod: 'bank-transfer' }).detail,
      'Savings Account: 0486223324 · Account Name: Simeon Sengco III'
    );

    const missingProof = validateCheckoutForm({
      ...baseCheckoutForm,
      paymentProof: undefined,
    });
    assert.ok(missingProof.paymentProof);

    const missingBankFields = validateCheckoutForm({
      ...baseCheckoutForm,
      paymentMethod: 'bank-transfer',
      bankAccountNumber: '',
      bankAccountName: '',
      bankName: '',
    });
    assert.ok(missingBankFields.bankAccountNumber);
    assert.ok(missingBankFields.bankAccountName);
    assert.ok(missingBankFields.bankName);

    const invalid = validateCheckoutForm({
      ...baseCheckoutForm,
      fullName: '',
      email: 'not-an-email',
      contactNumber: '1234',
      postalCode: '99',
    });
    assert.ok(invalid.fullName);
    assert.ok(invalid.email);
    assert.ok(invalid.contactNumber);
    assert.ok(invalid.postalCode);
  });

  it('validates contact inquiries and generates order numbers', () => {
    const errors = validateContactForm({
      name: '',
      email: 'bad',
      phone: '',
      topic: 'Custom Printing',
      message: 'hi',
    });
    assert.ok(errors.name);
    assert.ok(errors.email);
    assert.ok(errors.message);

    const valid = validateContactForm({
      name: 'Maria Santos',
      email: 'maria@example.ph',
      phone: '',
      topic: 'Custom Printing',
      message: 'I would like a bulk quote for 20 shirts.',
    });
    assert.deepEqual(valid, {});

    assert.equal(generateOrderNumber(42), 'CHK-2027-1042');
    assert.match(generateOrderNumber(), /^CHK-2027-\d{4}$/);
  });
});
