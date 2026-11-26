import { z } from 'zod';
import { createStore, useStore } from '../lib/store.ts';
import { THEME_IDS } from '../themes/themes.ts';

const browserLang = (): 'zh' | 'en' => (navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en');

/** 显示偏好：纯本地，从不上传。每个字段 .catch 回落默认值，旧数据或被改坏的数据都不会让页面崩。 */
const Prefs = z.object({
  theme: z.enum(THEME_IDS).catch('classic'),
  notation: z.enum(['auto', 'cn', 'wxf', 'iccs']).catch('auto'),
  lang: z.enum(['zh', 'en']).catch(browserLang),
  /** 辅助：显示双方控制范围（相当于提示，默认关）。 */
  showControl: z.boolean().catch(false),
});
export type Prefs = z.infer<typeof Prefs>;

const KEY = 'xq.prefs';

function load(): Prefs {
  try {
    return Prefs.parse(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return Prefs.parse({});
  }
}

export const prefsStore = createStore<Prefs>(load());
prefsStore.subscribe(() => {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefsStore.get()));
  } catch {
    // 无痕模式等情况下存不了，忽略
  }
});

export const usePrefs = (): Prefs => useStore(prefsStore);
export const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]): void => prefsStore.update((p) => ({ ...p, [key]: value }));
