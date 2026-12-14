"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { type TranslationValues, translate } from "./messages";

export type Locale = "vi" | "en";

interface LocaleContextValue {
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);
const STORAGE_KEY = "ani-vfx-locale";
const listeners = new Set<() => void>();
let currentLocale: Locale = "vi";
let localeInitialized = false;

function readLocale(): Locale {
  if (typeof window === "undefined") return "vi";
  if (localeInitialized) return currentLocale;
  localeInitialized = true;

  try {
    const savedLocale = window.localStorage.getItem(STORAGE_KEY);
    if (savedLocale === "en" || savedLocale === "vi") {
      currentLocale = savedLocale;
    }
  } catch {
    // Keep the in-memory locale when browser storage is unavailable.
  }

  return currentLocale;
}

function getServerLocale(): Locale {
  return "vi";
}

function emitLocaleChange() {
  for (const listener of listeners) listener();
}

function handleStorageChange(event: StorageEvent) {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  currentLocale = event.newValue === "en" ? "en" : "vi";
  emitLocaleChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("storage", handleStorageChange);
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorageChange);
    }
  };
}

function setStoredLocale(nextLocale: Locale) {
  currentLocale = nextLocale;
  localeInitialized = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, nextLocale);
  } catch {
    // The in-memory value still lets the current tab change languages.
  }
  emitLocaleChange();
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const value = useMemo(() => ({ setLocale: setStoredLocale }), []);

  return (
    <LocaleContext.Provider value={value}>
      {children}
      <LocaleDocumentLanguage />
    </LocaleContext.Provider>
  );
}

function LocaleDocumentLanguage() {
  const locale = useSyncExternalStore(subscribe, readLocale, getServerLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}

export function useI18n() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useI18n must be used inside LocaleProvider");

  const locale = useSyncExternalStore(subscribe, readLocale, getServerLocale);
  const t = useCallback(
    (text: string, values?: TranslationValues) =>
      translate(locale, text, values),
    [locale],
  );

  return useMemo(
    () => ({ locale, setLocale: context.setLocale, t }),
    [locale, context.setLocale, t],
  );
}
