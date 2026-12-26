async function request(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

function jsonHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function submitOrder(payload) {
  return request('/api/orders', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(payload),
  });
}

export function adminLogin(email, password) {
  return request('/api/admin/auth', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ action: 'login', email, password }),
  }).then((data) => data.token);
}

export function adminVerify(token) {
  return request('/api/admin/auth', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify({ action: 'status' }),
  }).then((data) => data.email);
}

export async function adminLogout(token) {
  try {
    await fetch('/api/admin/auth', {
      method: 'POST',
      headers: jsonHeaders(token),
      body: JSON.stringify({ action: 'logout' }),
    });
  } catch {
    // Logging out is best-effort; the client clears its token regardless.
  }
}

export function fetchOrders(token) {
  return request('/api/admin/orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function persistOrderStatus(token, orderNumber, status) {
  return request('/api/admin/orders', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify({ orderNumber, status }),
  });
}

export function persistProduct(token, id, patch) {
  return request('/api/admin/products', {
    method: 'PUT',
    headers: jsonHeaders(token),
    body: JSON.stringify({ id, patch }),
  });
}

export function createDesign(token, design) {
  return request('/api/admin/products', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify(design),
  });
}
