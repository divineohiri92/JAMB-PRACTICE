export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'jamb-350-theme'

export function resolveThemePreference(saved: string | null, prefersDark: boolean): Theme {
  if (saved === 'light' || saved === 'dark') return saved
  return prefersDark ? 'dark' : 'light'
}
