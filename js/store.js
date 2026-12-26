import {
  DEFAULT_COLOR_ID,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
} from './data.js';

export function formatPhp(amount) {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function filterAndSortProducts(products, options = {}) {
  const {
    category = 'All',
    theme = 'All',
    priceFilter = 'all',
    search = '',
    sort = 'featured',
  } = options;

  const normalizedQuery = search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (category !== 'All' && !product.categories.includes(category)) {
      return false;
    }

    if (theme !== 'All' && product.collectionTheme !== theme) {
      return false;
    }

    if (priceFilter === 'under-600' && product.price >= 600) {
      return false;
    }
    if (priceFilter === '600-700' && (product.price < 600 || product.price > 700)) {
      return false;
    }
    if (priceFilter === 'over-700' && product.price <= 700) {
      return false;
    }

    if (normalizedQuery.length > 0) {
      const searchable = [
        product.name,
        product.subtitle,
        product.description,
        product.collectionTheme,
        ...product.categories,
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'name-asc':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
      break;
  }

  return sorted;
}

function sameCartLine(item, productId, size, colorId) {
  return (
    item.productId === productId &&
    item.size === size &&
    (item.colorId || DEFAULT_COLOR_ID) === (colorId || DEFAULT_COLOR_ID)
  );
}

export function upsertCartItem(
  cart,
  productId,
  size,
  quantityToAdd = 1,
  colorId = DEFAULT_COLOR_ID
) {
  const safeAdd = Math.max(1, Math.floor(quantityToAdd));
  const safeColor = colorId || DEFAULT_COLOR_ID;
  const existingIndex = cart.findIndex((item) =>
    sameCartLine(item, productId, size, safeColor)
  );

  if (existingIndex === -1) {
    return [
      ...cart,
      { productId, size, colorId: safeColor, quantity: Math.min(99, safeAdd) },
    ];
  }

  return cart.map((item, idx) =>
    idx === existingIndex
      ? {
          ...item,
          colorId: item.colorId || safeColor,
          quantity: Math.min(99, item.quantity + safeAdd),
        }
      : item
  );
}

export function updateCartItemQuantity(
  cart,
  productId,
  size,
  nextQuantity,
  colorId = DEFAULT_COLOR_ID
) {
  if (nextQuantity <= 0) {
    return removeCartItem(cart, productId, size, colorId);
  }
  const clamped = Math.min(99, Math.floor(nextQuantity));
  const safeColor = colorId || DEFAULT_COLOR_ID;
  return cart.map((item) =>
    sameCartLine(item, productId, size, safeColor)
      ? { ...item, colorId: item.colorId || safeColor, quantity: clamped }
      : item
  );
}

export function removeCartItem(cart, productId, size, colorId = DEFAULT_COLOR_ID) {
  return cart.filter(
    (item) => !sameCartLine(item, productId, size, colorId)
  );
}

export function calculateCartTotals(cart, products) {
  const productMap = new Map(products.map((p) => [p.id, p]));
  let itemsCount = 0;
  let subtotal = 0;

  for (const item of cart) {
    const product = productMap.get(item.productId);
    if (!product) continue;
    itemsCount += item.quantity;
    subtotal += product.price * item.quantity;
  }

  if (itemsCount === 0) {
    return {
      itemsCount: 0,
      subtotal: 0,
      shippingFee: 0,
      total: 0,
      freeShippingRemaining: FREE_SHIPPING_THRESHOLD,
      qualifiesForFreeShipping: false,
    };
  }

  const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const shippingFee = qualifiesForFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const freeShippingRemaining = qualifiesForFreeShipping
    ? 0
    : FREE_SHIPPING_THRESHOLD - subtotal;

  return {
    itemsCount,
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    freeShippingRemaining,
    qualifiesForFreeShipping,
  };
}

export function validateCheckoutForm(form) {
  const errors = {};

  if (!form.fullName.trim() || form.fullName.trim().length < 2) {
    errors.fullName = 'Please enter the recipient’s full name.';
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(form.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  const digitsOnly = form.contactNumber.replace(/[\s\-()]/g, '');
  const phMobileRegex = /^(\+?63|0)?9\d{9}$/;
  if (!phMobileRegex.test(digitsOnly)) {
    errors.contactNumber = 'Enter a valid PH mobile number (e.g. 09171234567).';
  }

  if (!form.address.trim() || form.address.trim().length < 5) {
    errors.address = 'Please enter your street address and barangay.';
  }

  if (!form.city.trim()) {
    errors.city = 'Please enter your city or municipality.';
  }

  if (!form.province.trim()) {
    errors.province = 'Please select or enter your province.';
  }

  if (!/^\d{4}$/.test(form.postalCode.trim())) {
    errors.postalCode = 'Enter a 4-digit Philippine postal code.';
  }

  const validMethods = ['gcash', 'maya', 'cod', 'bank-transfer'];
  if (!validMethods.includes(form.paymentMethod)) {
    errors.paymentMethod = 'Please select a valid payment method.';
  }

  if (['gcash', 'maya', 'bank-transfer'].includes(form.paymentMethod)) {
    if (!form.paymentProof || form.paymentProof.size === 0) {
      errors.paymentProof = 'Please upload a proof of payment (screenshot/receipt).';
    }
    if (!form.referenceNumber?.trim()) {
      errors.referenceNumber = 'Please enter the payment reference/transaction number.';
    }
    if (form.paymentMethod === 'gcash' || form.paymentMethod === 'maya') {
      if (!form.ewalletNumber?.trim()) {
        errors.ewalletNumber = 'Please enter your GCash/Maya number.';
      }
      if (!form.ewalletAccountName?.trim()) {
        errors.ewalletAccountName = 'Please enter your GCash/Maya account name.';
      }
    }
    if (form.paymentMethod === 'bank-transfer') {
      if (!form.bankAccountNumber?.trim()) {
        errors.bankAccountNumber = 'Please enter the bank account number.';
      }
      if (!form.bankAccountName?.trim()) {
        errors.bankAccountName = 'Please enter the bank account name.';
      }
      if (!form.bankName?.trim()) {
        errors.bankName = 'Please enter the bank name.';
      }
    }
  }

  return errors;
}

export function getPaymentMethodSummary(form) {
  switch (form.paymentMethod) {
    case 'gcash':
      return {
        title: 'GCash',
        detail: 'GCash Number: 09934039625 · Order logged',
      };
    case 'maya':
      return {
        title: 'Maya',
        detail: 'Maya Number: 09934039625 · Order logged',
      };
    case 'cod':
      return {
        title: 'Cash on Delivery (COD)',
        detail:
          form.codChangeFor && form.codChangeFor !== 'Exact Amount'
            ? `Pay courier on delivery · Change requested for ${form.codChangeFor}`
            : 'Pay courier on delivery · Exact amount preferred',
      };
    case 'bank-transfer':
      return {
        title: 'Bank Transfer — Land Bank of the Philippines',
        detail: 'Savings Account: 0486223324 · Account Name: Simeon Sengco III',
      };
    default:
      return { title: '', detail: '' };
  }
}

export function validateContactForm(form) {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = 'Please enter your name.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!form.message.trim() || form.message.trim().length < 10) {
    errors.message = 'Please include at least a short note (10+ characters).';
  }

  return errors;
}

export function generateOrderNumber(seed) {
  const randomPart =
    seed !== undefined
      ? String((Math.abs(Math.floor(seed)) % 9000) + 1000)
      : String(Math.floor(1000 + Math.random() * 9000));
  return `CHK-2027-${randomPart}`;
}
