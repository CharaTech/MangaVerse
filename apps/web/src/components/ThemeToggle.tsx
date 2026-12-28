import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';

import { useTheme } from '../theme/ThemeContext';

/**
 * Floating action button that switches between light and dark themes.
 *
 * @returns The animated theme toggle button.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <motion.button
      type="button"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      whileHover={{ scale: 1.1, rotate: 15 }}
      whileTap={{ scale: 0.9 }}
      aria-label="Toggle theme"
      className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full bg-surface border border-white/10 flex items-center justify-center text-secondary shadow-[0_0_20px_rgba(0,206,201,0.3)] hover:shadow-[0_0_30px_rgba(0,206,201,0.5)] transition-shadow"
    >
      {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
    </motion.button>
  );
}
