import { api } from '../lib/api.ts';
import { createStore, useStore } from '../lib/store.ts';

export type AuthState =
  | { readonly status: 'loading' }
  | { readonly status: 'anonymous' }
  | { readonly status: 'signedIn'; readonly name: string };

export const authStore = createStore<AuthState>({ status: 'loading' });
export const useAuth = (): AuthState => useStore(authStore);

export async function refreshAuth(): Promise<void> {
  try {
    const me = await api.me();
    authStore.set({ status: 'signedIn', name: me.name });
  } catch {
    authStore.set({ status: 'anonymous' });
  }
}

export async function signOut(): Promise<void> {
  await api.logout().catch(() => undefined);
  authStore.set({ status: 'anonymous' });
}
