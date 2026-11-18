import typography from '@tailwindcss/typography';
import scrollbarHide from 'tailwind-scrollbar-hide';
import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ["class"],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',

        // Lifekeeper Signature Palette
        forest: {
          DEFAULT: 'hsl(var(--forest))',
          foreground: 'hsl(var(--forest-foreground))',
          50: '#F2F6F3',
          100: '#E1EDE4',
          200: '#C2DBC7',
          300: '#9EBF95',
          400: '#6C8E75',
          500: '#47634F', // Core forest green
          600: '#3A5241',
          700: '#2E4134',
          800: '#223027',
          900: '#17211A',
        },
        sage: {
          DEFAULT: 'hsl(var(--sage))',
          foreground: 'hsl(var(--sage-foreground))',
          50: '#F7FAF6',
          100: '#E8EDE5', // Core pale sage
          200: '#D5DFD0',
          300: '#BDCEB6',
          400: '#A1B999',
        },
        terracotta: {
          DEFAULT: 'hsl(var(--terracotta))',
          foreground: 'hsl(var(--terracotta-foreground))',
          50: '#FBF5F2',
          100: '#F5E6DF',
          200: '#ECCDC0',
          300: '#DEB09D',
          400: '#CF937B',
          500: '#B9785C', // Core terracotta
          600: '#9D6047',
          700: '#7C4B37',
        },
        parchment: {
          DEFAULT: '#F7F6F2',
          surface: '#FFFFFF',
          border: '#E8E6DF',
          charcoal: '#242721',
          subtle: '#777A72',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        xl: 'calc(var(--radius) + 4px)',
      },
      boxShadow: {
        'subtle': '0 1px 2px rgba(36, 39, 33, 0.04), 0 1px 3px rgba(36, 39, 33, 0.06)',
        'card': '0 2px 4px rgba(36, 39, 33, 0.03), 0 6px 16px rgba(36, 39, 33, 0.05)',
        'elevated': '0 4px 8px rgba(36, 39, 33, 0.04), 0 16px 32px rgba(36, 39, 33, 0.08)',
        'dropdown': '0 10px 30px rgba(36, 39, 33, 0.10)',
      },
      fontFamily: {
        sans: ['Inter', 'DM Sans', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['Instrument Serif', 'DM Serif Display', 'Playfair Display', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [typography, scrollbarHide],
}

export default config
