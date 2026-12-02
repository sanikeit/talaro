import type { Config } from "tailwindcss"
import plugin from "tailwindcss/plugin"

export default {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-hindi)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
        hindi: ["var(--font-hindi)", "var(--font-sans)", "sans-serif"],
      },
      boxShadow: {
        sticky: "var(--shadow-sticky)",
        card: "var(--shadow-card)",
        "card-hover": "var(--shadow-card-hover)",
      },
      backgroundColor: {
        primary: "rgb(var(--rgb-surface) / <alpha-value>)",
        secondary: "rgb(var(--rgb-canvas) / <alpha-value>)",
        tertiary: "rgb(var(--rgb-ink) / <alpha-value>)",
        disabled: "rgb(var(--rgb-bg-disabled) / <alpha-value>)",
        component: {
          primary: "var(--bg-component-primary)",
          DEFAULT: "var(--bg-component-primary)",
          hover: "var(--bg-component-primary-hover)",
          secondary: {
            DEFAULT: "var(--bg-component-secondary)",
            hover: "var(--bg-component-secondary-hover)",
          },
        },
        action: {
          DEFAULT: "var(--bg-action-primary)",
          hover: "var(--bg-action-primary-hover)",
          pressed: "var(--bg-action-primary-pressed)",
          secondary: {
            DEFAULT: "var(--bg-action-secondary)",
            hover: "var(--bg-action-secondary-hover)",
            pressed: "var(--bg-action-secondary-pressed)",
          },
          tertiary: {
            DEFAULT: "var(--bg-action-tertiary)",
            hover: "var(--bg-action-tertiary-hover)",
            pressed: "var(--bg-action-tertiary-pressed)",
          },
        },
        positive: {
          DEFAULT: "var(--bg-positive-primary)",
          hover: "var(--bg-positive-primary-hover)",
          pressed: "var(--bg-positive-primary-pressed)",
          secondary: {
            DEFAULT: "var(--bg-positive-secondary)",
            hover: "var(--bg-positive-secondary-hover)",
            pressed: "var(--bg-positive-secondary-pressed)",
          },
        },
        negative: {
          DEFAULT: "var(--bg-negative-primary)",
          hover: "var(--bg-negative-primary-hover)",
          pressed: "var(--bg-negative-primary-pressed)",
          secondary: {
            DEFAULT: "var(--bg-negative-secondary)",
            hover: "var(--bg-negative-secondary-hover)",
            pressed: "var(--bg-negative-secondary-pressed)",
          },
        },
        warning: {
          DEFAULT: "var(--bg-warning-primary)",
          hover: "var(--bg-warning-primary-hover)",
          pressed: "var(--bg-warning-primary-pressed)",
          secondary: {
            DEFAULT: "var(--bg-warning-secondary)",
            hover: "var(--bg-warning-secondary-hover)",
            pressed: "var(--bg-warning-secondary-pressed)",
          },
        },
      },
      colors: {
        canvas: "rgb(var(--rgb-canvas) / <alpha-value>)",
        surface: "rgb(var(--rgb-surface) / <alpha-value>)",
        "surface-elevated": "rgb(var(--rgb-surface-elevated) / <alpha-value>)",
        ink: "rgb(var(--rgb-ink) / <alpha-value>)",
        "ink-secondary": "rgb(var(--rgb-ink-secondary) / <alpha-value>)",
        "ink-tertiary": "rgb(var(--rgb-ink-tertiary) / <alpha-value>)",
        border: "rgb(var(--rgb-border) / <alpha-value>)",
        "border-strong": "rgb(var(--rgb-border-strong) / <alpha-value>)",
        "action-pressed": "var(--action-pressed)",
        "action-foreground": "var(--action-foreground)",
        accent: "rgb(var(--rgb-brand-accent) / <alpha-value>)",
        "accent-hover": "var(--brand-accent-hover)",
        "accent-soft": "var(--brand-accent-soft)",
        "accent-text": "var(--brand-accent-text)",
        verified: "rgb(var(--rgb-verified) / <alpha-value>)",
        "verified-bg": "var(--verified-bg)",
        stale: "var(--stale)",
        "stale-bg": "var(--stale-bg)",
        whatsapp: "var(--whatsapp)",
        "whatsapp-foreground": "var(--whatsapp-foreground)",
        price: "var(--price)",
        primary: "rgb(var(--rgb-ink) / <alpha-value>)",
        background: "rgb(var(--rgb-canvas) / <alpha-value>)",
        foreground: "rgb(var(--rgb-ink) / <alpha-value>)",
        muted: { DEFAULT: "rgb(var(--rgb-ink-secondary) / <alpha-value>)", foreground: "rgb(var(--rgb-ink-secondary) / <alpha-value>)" },
        card: { DEFAULT: "rgb(var(--rgb-surface) / <alpha-value>)", foreground: "rgb(var(--rgb-ink) / <alpha-value>)" },
        ring: "rgb(var(--rgb-brand-accent) / <alpha-value>)",
        secondary: "rgb(var(--rgb-ink-secondary) / <alpha-value>)",
        tertiary: "rgb(var(--rgb-canvas) / <alpha-value>)",
        disabled: "rgb(var(--rgb-ink-tertiary) / <alpha-value>)",
        action: {
          DEFAULT: "var(--content-action-primary)",
          hover: "var(--content-action-primary-hover)",
          pressed: "var(--content-action-primary-pressed)",
          on: {
            primary: "var(--content-action-on-primary)",
            secondary: "var(--content-action-on-secondary)",
            tertiary: "var(--content-action-on-tertiary)",
          },
        },
        positive: {
          DEFAULT: "var(--content-positive-primary)",
          on: {
            primary: "var(--content-positive-on-primary)",
            secondary: "var(--content-positive-on-secondary)",
          },
        },
        negative: {
          DEFAULT: "var(--content-negative-primary)",
          on: {
            primary: "var(--content-negative-on-primary)",
            secondary: "var(--content-negative-on-secondary)",
          },
        },
        warning: {
          DEFAULT: "var(--content-warning-primary)",
          on: {
            primary: "var(--content-warning-on-primary)",
            secondary: "var(--content-warning-on-secondary)",
          },
        },
      },
      borderColor: {
        DEFAULT: "rgb(var(--rgb-border) / <alpha-value>)",
        primary: "rgb(var(--rgb-border) / <alpha-value>)",
        secondary: "rgb(var(--rgb-border-strong) / <alpha-value>)",
        ink: "rgb(var(--rgb-ink) / <alpha-value>)",
        action: "rgb(var(--rgb-action) / <alpha-value>)",
        negative: {
          DEFAULT: "var(--border-negative-primary)",
          secondary: "var(--border-negative-secondary)",
        },
        positive: {
          DEFAULT: "var(--border-positive-primary)",
          secondary: "var(--border-positive-secondary)",
        },
        warning: {
          DEFAULT: "var(--border-warning-primary)",
          secondary: "var(--border-warning-secondary)",
        },
        disabled: "rgb(var(--rgb-border) / <alpha-value>)",
      },
      borderRadius: {
        utility: "var(--radius-utility)",
        card: "var(--radius-card)",
        pill: "var(--radius-pill)",
        xs: "var(--radius-utility)",
        sm: "var(--radius-utility)",
        md: "var(--radius-card)",
        full: "var(--radius-pill)",
      },
      fill: {
        primary: "var(--content-action-on-primary)",
        secondary: "var(--content-action-on-secondary)",
        disabled: "var(--content-disabled)",
      },
    },
  },
  plugins: [
    plugin(function ({ addUtilities }) {
      addUtilities({
        '.scrollbar-hide': {
          /* Firefox */
          'scrollbar-width': 'none',
          /* Safari and Chrome */
          '&::-webkit-scrollbar': {
            display: 'none'
          }
        }
      })
    })
  ],
} satisfies Config
