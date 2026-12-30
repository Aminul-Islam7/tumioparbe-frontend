'use client';

import React, { useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { motion } from 'framer-motion';
import { Sun, Moon, Stars } from 'lucide-react';

interface LightDarkSwitchProps {
  className?: string;
}

export default function LightDarkSwitch({ className }: LightDarkSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  const isDarkMode = resolvedTheme === 'dark';

  const toggleTheme = () => {
    setIsHovered(false);
    setTheme(isDarkMode ? 'light' : 'dark');
  };

  const handleHoverStart = () => {
    if (!isTouchDevice) setIsHovered(true);
  };

  const handleHoverEnd = () => {
    setIsHovered(false);
  };

  return (
    <motion.button
      type="button"
      className={`relative flex items-center justify-center rounded-full cursor-pointer p-2 ${className ?? ''}`}
      onClick={toggleTheme}
      onMouseEnter={handleHoverStart}
      onMouseLeave={handleHoverEnd}
      whileTap={{ scale: 0.9 }}
      aria-label="Toggle theme"
    >
      <motion.div
        className="absolute inset-0 rounded-full"
        initial={false}
        animate={{
          boxShadow:
            mounted && isHovered
              ? '0 0 8px 2px hsl(var(--brand-bubblegum-500) / 0.7), inset 0 0 8px hsl(var(--brand-bubblegum-500) / 0.4)'
              : 'none',
        }}
        transition={{ type: 'tween', duration: 0.3 }}
      />

      <div className="relative flex h-6 w-6 items-center justify-center">
        {/* Sun (light mode) — pure CSS visibility avoids hydration delay/flicker */}
        <span
          className="flex items-center justify-center transition-colors dark:hidden"
          style={{
            color:
              mounted && isHovered
                ? 'var(--color-primary)'
                : 'var(--color-accent-tangerine)',
          }}
        >
          <Sun className="h-5 w-5" strokeWidth={2} />
        </span>

        {/* Moon & stars (dark mode) */}
        <span
          className="relative hidden items-center justify-center transition-colors dark:flex"
          style={{
            color:
              mounted && isHovered
                ? 'var(--color-primary)'
                : 'var(--color-secondary)',
          }}
        >
          <Moon className="h-5 w-5" strokeWidth={2} />
          <Stars
            className="absolute -right-0.5 -top-0.5 h-2 w-2 text-sunny"
            strokeWidth={2}
          />
        </span>
      </div>
    </motion.button>
  );
}
