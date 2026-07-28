export interface AppFont {
  id: string;
  label: string;
  /** CSS font-family stack. First entry is the preferred face, rest are fallbacks. */
  stack: string;
  category: 'bundled' | 'sans' | 'serif' | 'mono';
}

/**
 * Fonts the app can use. Apart from the bundled Poppins, every entry below ships
 * with Windows 10/11, so no download/embedding is required on a POS terminal.
 */
export const APP_FONTS: AppFont[] = [
  { id: 'poppins', label: 'Poppins (bundled)', stack: "'Poppins', ui-sans-serif, system-ui, sans-serif", category: 'bundled' },

  { id: 'segoe-ui', label: 'Segoe UI', stack: "'Segoe UI', Tahoma, sans-serif", category: 'sans' },
  { id: 'calibri', label: 'Calibri', stack: "Calibri, 'Segoe UI', sans-serif", category: 'sans' },
  { id: 'candara', label: 'Candara', stack: "Candara, 'Segoe UI', sans-serif", category: 'sans' },
  { id: 'corbel', label: 'Corbel', stack: "Corbel, 'Segoe UI', sans-serif", category: 'sans' },
  { id: 'tahoma', label: 'Tahoma', stack: "Tahoma, Geneva, sans-serif", category: 'sans' },
  { id: 'verdana', label: 'Verdana', stack: "Verdana, Geneva, sans-serif", category: 'sans' },
  { id: 'arial', label: 'Arial', stack: "Arial, Helvetica, sans-serif", category: 'sans' },
  { id: 'trebuchet', label: 'Trebuchet MS', stack: "'Trebuchet MS', sans-serif", category: 'sans' },

  { id: 'cambria', label: 'Cambria', stack: "Cambria, Georgia, serif", category: 'serif' },
  { id: 'constantia', label: 'Constantia', stack: "Constantia, Georgia, serif", category: 'serif' },
  { id: 'georgia', label: 'Georgia', stack: "Georgia, 'Times New Roman', serif", category: 'serif' },
  { id: 'times', label: 'Times New Roman', stack: "'Times New Roman', Times, serif", category: 'serif' },

  { id: 'consolas', label: 'Consolas', stack: "Consolas, 'Courier New', monospace", category: 'mono' },
  { id: 'courier', label: 'Courier New', stack: "'Courier New', Courier, monospace", category: 'mono' },
];

export const DEFAULT_FONT_ID = 'poppins';

export function getFontById(id: string | null | undefined): AppFont {
  return APP_FONTS.find(f => f.id === id) ?? APP_FONTS[0];
}
