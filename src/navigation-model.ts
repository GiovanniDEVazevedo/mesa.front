import type { StaffRole } from './access-model';

export type View = 'queue' | 'salon' | 'accounts' | 'menu' | 'admin' | 'reports' | 'stock' | 'service' | 'access' | 'more' | 'assistant';
const operationalViews: View[] = ['salon', 'service', 'queue', 'accounts', 'menu', 'stock', 'admin', 'reports', 'access', 'assistant'];
const waiterViews: View[] = ['salon', 'service', 'accounts', 'menu'];

export function viewsFor(role: StaffRole): View[] {
  if (role === 'admin') return [...operationalViews];
  if (role === 'waiter') return [...waiterViews];
  if (role === 'kitchen') return ['queue'];
  return [];
}

export function mobileViewsFor(role: StaffRole): View[] {
  return role === 'admin' ? ['salon', 'service', 'accounts', 'more'] : viewsFor(role);
}

export function canNavigate(role: StaffRole, view: View) {
  return (view === 'more' && role === 'admin') || viewsFor(role).includes(view);
}
