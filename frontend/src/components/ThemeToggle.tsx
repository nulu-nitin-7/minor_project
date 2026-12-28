import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();
  const label = theme === 'light' ? 'Dark mode' : 'Light mode';
  const Icon = theme === 'light' ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`pressable grid h-11 w-11 cursor-pointer place-items-center rounded-full text-ink-soft hover:bg-primary-soft hover:text-ink ${className}`}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
};

export default ThemeToggle;
