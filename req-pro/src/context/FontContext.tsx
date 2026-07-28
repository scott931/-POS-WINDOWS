import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { APP_FONTS, AppFont, DEFAULT_FONT_ID, getFontById } from '../theme/fonts';
import { useAuth } from './AuthContext';

interface FontContextType {
  fonts: AppFont[];
  fontId: string;
  font: AppFont;
  setFont: (id: string) => void;
}

const FontContext = createContext<FontContextType | null>(null);

const STORAGE_PREFIX = 'reqpro_font';

function storageKey(username?: string | null) {
  return username ? `${STORAGE_PREFIX}:${username}` : STORAGE_PREFIX;
}

function applyFont(id: string) {
  const font = getFontById(id);
  document.documentElement.style.setProperty('--app-font', font.stack);
}

export function FontProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const username = user?.username ?? null;

  const [fontId, setFontId] = useState<string>(() => {
    return localStorage.getItem(storageKey(null)) ?? DEFAULT_FONT_ID;
  });

  // Load the preference for the currently signed-in user (falls back to the
  // machine-wide default), then apply it to the document.
  useEffect(() => {
    const stored =
      localStorage.getItem(storageKey(username)) ??
      localStorage.getItem(storageKey(null)) ??
      DEFAULT_FONT_ID;
    setFontId(stored);
    applyFont(stored);
  }, [username]);

  const setFont = useCallback(
    (id: string) => {
      setFontId(id);
      applyFont(id);
      localStorage.setItem(storageKey(username), id);
      // Keep a machine-wide default so the login screen and new users inherit it.
      localStorage.setItem(storageKey(null), id);
    },
    [username]
  );

  const value = useMemo<FontContextType>(
    () => ({ fonts: APP_FONTS, fontId, font: getFontById(fontId), setFont }),
    [fontId, setFont]
  );

  return <FontContext.Provider value={value}>{children}</FontContext.Provider>;
}

export function useFont() {
  const ctx = useContext(FontContext);
  if (!ctx) throw new Error('useFont must be used within FontProvider');
  return ctx;
}
