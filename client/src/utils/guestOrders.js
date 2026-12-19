const KEY = 'pal-guest-orders';

export function getGuestOrders() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export function saveGuestOrder(order) {
  const old = getGuestOrders().filter((o) => o.orderCode !== order.orderCode);
  const next = [order, ...old].slice(0, 20);
  localStorage.setItem(KEY, JSON.stringify(next));
}