import {
  createContext,
  useContext,
  useEffect,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';

export type ThemeMode = 'dark' | 'light';

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: (event?: MouseEvent<HTMLElement>) => void;
}

const THEME_STORAGE_KEY = 'hacksphere_theme';

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme] = useState<ThemeMode>('dark');

  useEffect(() => {
    document.documentElement.dataset.theme = 'dark';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = (_event?: MouseEvent<HTMLElement>) => {
    document.documentElement.dataset.theme = 'dark';
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
