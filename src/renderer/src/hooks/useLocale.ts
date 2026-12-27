// src/renderer/src/hooks/useLocale.ts — Localization hook
import { useState, useEffect, useCallback, useMemo } from 'react';
import en from '@shared/locales/en.json';
import fa from '@shared/locales/fa.json';

type LocaleData = typeof en;
type LocaleKey = 'fa' | 'en';

const locales: Record<LocaleKey, LocaleData> = { en, fa };

// Template replacement: {{key}} or {key} -> value
function interpolate(str: string, vars?: Record<string, string | number>): string {
  if (!vars) return str;
  return str.replace(/\{{1,2}(\w+)\}{1,2}/g, (_, key) => String(vars[key] ?? `{${key}}`));
}

// Deep access: 'menu.file' -> locales.en.menu.file
function deepGet(obj: Record<string, unknown>, path: string): string {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return path; // fallback to key
    }
  }
  return typeof current === 'string' ? current : path;
}

let globalLocale: LocaleKey = 'fa';
const listeners = new Set<(locale: LocaleKey) => void>();

export function setGlobalLocale(locale: LocaleKey): void {
  globalLocale = locale;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'fa' ? 'rtl' : 'ltr';
  listeners.forEach((l) => l(locale));
  // Persist
  try {
    window.api?.setLocale(locale);
  } catch {
    // ignore
  }
}

export function getGlobalLocale(): LocaleKey {
  return globalLocale;
}

export function useLocale() {
  const [locale, setLocale] = useState<LocaleKey>(globalLocale);

  useEffect(() => {
    const handler = (l: LocaleKey) => setLocale(l);
    listeners.add(handler);
    return () => { listeners.delete(handler); };
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>): string => {
      const raw = deepGet(locales[locale] as unknown as Record<string, unknown>, key);
      return interpolate(raw, vars);
    },
    [locale]
  );

  const dir = useMemo(() => (locale === 'fa' ? 'rtl' : 'ltr'), [locale]);
  const isRTL = locale === 'fa';

  return { t, locale, setLocale: setGlobalLocale, dir, isRTL };
}

export type { LocaleKey };
