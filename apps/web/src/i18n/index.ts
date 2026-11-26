import { prefsStore, usePrefs } from '../stores/prefs.ts';
import { en } from './en.ts';
import { type MessageKey, zh } from './zh.ts';

export type { MessageKey } from './zh.ts';
export type Translate = (key: MessageKey, vars?: Readonly<Record<string, string | number>>) => string;

const dictionaries: Readonly<Record<'zh' | 'en', Readonly<Record<MessageKey, string>>>> = { zh, en };

const format = (template: string, vars?: Readonly<Record<string, string | number>>): string =>
  vars ? template.replace(/\{(\w+)\}/g, (match, name: string) => String(vars[name] ?? match)) : template;

export const translate =
  (lang: 'zh' | 'en'): Translate =>
  (key, vars) =>
    format(dictionaries[lang][key], vars);

/** 组件内用：语言切换时自动重渲染。 */
export function useT(): Translate {
  return translate(usePrefs().lang);
}

/** 组件外用（例如事件回调里的 toast）。 */
export const t: Translate = (key, vars) => translate(prefsStore.get().lang)(key, vars);
