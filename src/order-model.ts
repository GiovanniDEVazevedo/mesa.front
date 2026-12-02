import type { Account, Order, Product, State } from './model';

export function normalizedSearch(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}

export function catalogProducts(products: Product[], category: string, query: string) {
  const needle = normalizedSearch(query);
  return products.filter(product => (category === 'Todos' || product.category === category)
    && (!needle || normalizedSearch(product.name + ' ' + product.description).includes(needle)));
}

export function needsDraftTransfer(current: string, next: string, itemCount: number, notes: string) {
  return next !== current && Boolean(next) && (itemCount > 0 || notes.trim().length > 0);
}

export function canSubmitOrder(accounts: Account[], accountId: string, itemCount: number, transferPending: boolean) {
  return itemCount > 0 && !transferPending && accounts.some(account => account.id === accountId && account.status === 'open');
}

export function writeIsUnconfirmed(status?: number) {
  return status === undefined || status < 400 || status >= 500;
}

export function isRestaurantState(value: unknown): value is State {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return ['tables', 'products', 'accounts', 'orders', 'calls', 'audit'].every(key => Array.isArray(data[key]))
    && typeof data.serverTime === 'number' && Number.isFinite(data.serverTime);
}

export function pickupCount(orders: Order[]) {
  return orders.filter(order => ['pending', 'preparing', 'ready'].includes(order.status)).length;
}
