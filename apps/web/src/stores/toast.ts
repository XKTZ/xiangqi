import { createStore, useStore } from '../lib/store.ts';

interface Toast {
  readonly id: number;
  readonly text: string;
}

const toastStore = createStore<Toast | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;

export function toast(text: string): void {
  clearTimeout(timer);
  toastStore.set({ id: ++seq, text });
  timer = setTimeout(() => toastStore.set(null), 2800);
}

export const useToast = (): Toast | null => useStore(toastStore);
