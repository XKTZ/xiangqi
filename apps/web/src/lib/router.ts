import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
};

export function navigate(to: string, replace = false): void {
  if (replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export const usePathname = (): string => useSyncExternalStore(subscribe, () => location.pathname);
export const useHash = (): string => useSyncExternalStore(subscribe, () => location.hash.slice(1));

export type Route =
  | { readonly name: 'lobby' }
  | { readonly name: 'login' }
  | { readonly name: 'room'; readonly code: string }
  | { readonly name: 'review' }
  | { readonly name: 'local' }
  | { readonly name: 'ai' }
  | { readonly name: 'notFound' };

export function matchRoute(pathname: string): Route {
  if (pathname === '/' || pathname === '') return { name: 'lobby' };
  if (pathname === '/login') return { name: 'login' };
  if (pathname === '/review') return { name: 'review' };
  if (pathname === '/local') return { name: 'local' };
  if (pathname === '/ai') return { name: 'ai' };
  const room = /^\/room\/(\d{4})$/.exec(pathname);
  if (room?.[1]) return { name: 'room', code: room[1] };
  return { name: 'notFound' };
}
