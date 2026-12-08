import type { Config } from 'tailwindcss'
import typography from '@tailwindcss/typography'

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-dm-sans)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-dm-serif-display)', 'Georgia', 'serif'],
      },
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
        forest: {
          DEFAULT: 'hsl(var(--forest))',
          foreground: 'hsl(var(--forest-foreground))',
        },
        sage: {
          DEFAULT: 'hsl(var(--sage))',
          foreground: 'hsl(var(--sage-foreground))',
        },
        terracotta: {
          DEFAULT: 'hsl(var(--terracotta))',
          foreground: 'hsl(var(--terracotta-foreground))',
        },
        warm: {
          white: 'hsl(var(--card))',
          light: 'hsl(var(--background))',
          border: 'hsl(var(--border))',
          ink: 'hsl(var(--foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(20, 22, 18, 0.05)',
        card: '0 1px 3px 0 rgba(20, 22, 18, 0.06), 0 1px 2px -1px rgba(20, 22, 18, 0.04)',
        elevated: '0 6px 18px -4px rgba(20, 22, 18, 0.10), 0 2px 6px -2px rgba(20, 22, 18, 0.05)',
        dropdown: '0 12px 28px -6px rgba(20, 22, 18, 0.16), 0 4px 10px -4px rgba(20, 22, 18, 0.08)',
      },
    },
  },
  plugins: [typography],
}

export default config
