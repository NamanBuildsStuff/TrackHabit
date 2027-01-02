import {
  DEFAULT_UI_CONFIG,
  type CornerRadius,
  type CustomThemeColors,
  type ThemePresetId,
  type UiConfig,
} from '../types/habit'

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, 'system' | 'custom'>
  name: string
  tagline: string
  colors: CustomThemeColors
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'paper',
    name: 'Warm Paper',
    tagline: 'Cream linen & charcoal ink',
    colors: {
      bg: '#f9f5ef',
      surface: '#ffffff',
      text: '#1c1917',
      accent: '#1c1917',
    },
  },
  {
    id: 'monochrome',
    name: 'Studio Light',
    tagline: 'Crisp minimalist white',
    colors: {
      bg: '#fafafa',
      surface: '#ffffff',
      text: '#111113',
      accent: '#18181b',
    },
  },
  {
    id: 'sage',
    name: 'Botanical Sage',
    tagline: 'Calm mist & deep forest',
    colors: {
      bg: '#f2f6f3',
      surface: '#ffffff',
      text: '#18241e',
      accent: '#1f4b38',
    },
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    tagline: 'Pure matte dark',
    colors: {
      bg: '#0b0b0d',
      surface: '#141417',
      text: '#f4f4f5',
      accent: '#f4f4f5',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Slate',
    tagline: 'Deep navy & sky accent',
    colors: {
      bg: '#0d1117',
      surface: '#151b24',
      text: '#e6edf3',
      accent: '#58a6ff',
    },
  },
  {
    id: 'espresso',
    name: 'Espresso',
    tagline: 'Warm dark roast & sand',
    colors: {
      bg: '#14110f',
      surface: '#1d1916',
      text: '#f3ece4',
      accent: '#e2cbb2',
    },
  },
]

function normalizeHex(hex: string, fallback: string): string {
  const clean = hex.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toLowerCase()
  }
  return fallback
}

function hexToRgb(hex: string): [number, number, number] {
  const n = normalizeHex(hex, '#18181b').slice(1)
  return [
    parseInt(n.slice(0, 2), 16),
    parseInt(n.slice(2, 4), 16),
    parseInt(n.slice(4, 6), 16),
  ]
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  )
}

function mixHex(a: string, b: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(a)
  const [r2, g2, b2] = hexToRgb(b)
  const w = Math.max(0, Math.min(1, weightB))
  return rgbToHex(r1 * (1 - w) + r2 * w, g1 * (1 - w) + g2 * w, b1 * (1 - w) + b2 * w)
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  return [h * 60, s, l]
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360
  const sn = Math.max(0, Math.min(1, s))
  const ln = Math.max(0, Math.min(1, l))
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = ln - c / 2
  let r = 0
  let g = 0
  let b = 0
  if (hn < 60) [r, g, b] = [c, x, 0]
  else if (hn < 120) [r, g, b] = [x, c, 0]
  else if (hn < 180) [r, g, b] = [0, c, x]
  else if (hn < 240) [r, g, b] = [0, x, c]
  else if (hn < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255)
}

/**
 * Derives 3 harmonious aurora colors from the user's accent color.
 * For monochrome/neutral accents, gently defaults to a refined mint-to-sky aura.
 */
function deriveAuroraColors(accentHex: string, dark: boolean): [string, string, string] {
  const [r, g, b] = hexToRgb(accentHex)
  const [h, s] = rgbToHsl(r, g, b)

  // Low-saturation monochrome accent -> serene mint/cyan/sky aurora
  if (s < 0.14) {
    return dark ? ['#10b981', '#38bdf8', '#818cf8'] : ['#6ee7b7', '#7dd3fc', '#a7f3d0']
  }

  // Chromatic accent -> analogous harmony anchored on the accent's exact hue
  const sat = Math.min(0.85, Math.max(0.55, s))
  const light = dark ? 0.56 : 0.66
  const aura1 = hslToHex(h, sat, light)
  const aura2 = hslToHex(h + 32, Math.min(0.88, sat + 0.08), dark ? 0.58 : 0.7)
  const aura3 = hslToHex(h - 26, Math.max(0.45, sat - 0.05), dark ? 0.52 : 0.72)
  return [aura1, aura2, aura3]
}

export function getLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function isDarkColor(hex: string): boolean {
  return getLuminance(hex) < 0.35
}

export function getContrastForeground(bgHex: string): string {
  return getLuminance(bgHex) > 0.42 ? '#111113' : '#fafafa'
}

export function resolvePalette(uiConfig: UiConfig, systemPrefersDark: boolean): CustomThemeColors {
  if (uiConfig.preset === 'custom') {
    return {
      bg: normalizeHex(uiConfig.customColors.bg, DEFAULT_UI_CONFIG.customColors.bg),
      surface: normalizeHex(uiConfig.customColors.surface, DEFAULT_UI_CONFIG.customColors.surface),
      text: normalizeHex(uiConfig.customColors.text, DEFAULT_UI_CONFIG.customColors.text),
      accent: normalizeHex(uiConfig.customColors.accent, DEFAULT_UI_CONFIG.customColors.accent),
    }
  }

  if (uiConfig.preset === 'system') {
    const targetId = systemPrefersDark ? 'obsidian' : 'paper'
    return THEME_PRESETS.find((p) => p.id === targetId)!.colors
  }

  const found = THEME_PRESETS.find((p) => p.id === uiConfig.preset)
  return found ? found.colors : THEME_PRESETS[0].colors
}

const RADIUS_TOKENS: Record<CornerRadius, { card: string; control: string }> = {
  sharp: { card: '0.625rem', control: '0.5rem' },
  soft: { card: '1.125rem', control: '0.75rem' },
  round: { card: '1.5rem', control: '1rem' },
}

export function applyThemeToDocument(uiConfig: UiConfig, systemPrefersDark: boolean) {
  const palette = resolvePalette(uiConfig, systemPrefersDark)
  const dark = isDarkColor(palette.bg)
  const root = document.documentElement

  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'

  const surfaceAlt = mixHex(palette.surface, palette.text, dark ? 0.06 : 0.045)
  const border = mixHex(palette.surface, palette.text, dark ? 0.14 : 0.11)
  const borderStrong = mixHex(palette.surface, palette.text, dark ? 0.24 : 0.2)
  const muted = mixHex(palette.text, palette.bg, 0.48)
  const accentFg = getContrastForeground(palette.accent)
  const radius = RADIUS_TOKENS[uiConfig.radius] ?? RADIUS_TOKENS.soft
  const [aura1, aura2, aura3] = deriveAuroraColors(palette.accent, dark)
  const [ar, ag, ab] = hexToRgb(palette.accent)
  const [, accentSat] = rgbToHsl(ar, ag, ab)
  const ringColor = accentSat < 0.14 ? '#10b981' : palette.accent

  root.style.setProperty('--th-bg', palette.bg)
  root.style.setProperty('--th-surface', palette.surface)
  root.style.setProperty('--th-surface-alt', surfaceAlt)
  root.style.setProperty('--th-border', border)
  root.style.setProperty('--th-border-strong', borderStrong)
  root.style.setProperty('--th-text', palette.text)
  root.style.setProperty('--th-muted', muted)
  root.style.setProperty('--th-accent', palette.accent)
  root.style.setProperty('--th-accent-fg', accentFg)
  root.style.setProperty('--th-ring', ringColor)
  root.style.setProperty('--th-ring-fg', getContrastForeground(ringColor))
  root.style.setProperty('--th-ring-track', dark ? `${ringColor}2e` : `${ringColor}26`)
  root.style.setProperty('--th-radius-card', radius.card)
  root.style.setProperty('--th-radius-control', radius.control)
  root.style.setProperty('--th-aura-1', aura1)
  root.style.setProperty('--th-aura-2', aura2)
  root.style.setProperty('--th-aura-3', aura3)
  root.style.setProperty('--th-aura-opacity', dark ? '0.24' : '0.42')

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', palette.bg)
  }
}

/**
 * Smoothly fills the viewport with the newly selected theme radiating outward
 * from the clicked button using the View Transitions API (with graceful CSS fallback).
 */
export function animateThemeTransition(
  applyChange: () => void,
  origin?: { x: number; y: number }
) {
  if (typeof document === 'undefined') {
    applyChange()
    return
  }

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> }
  }

  if (prefersReduced || typeof doc.startViewTransition !== 'function') {
    document.documentElement.classList.add('th-theme-transitioning')
    applyChange()
    window.setTimeout(() => {
      document.documentElement.classList.remove('th-theme-transitioning')
    }, 420)
    return
  }

  const x = origin?.x ?? window.innerWidth / 2
  const y = origin?.y ?? window.innerHeight / 2
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  )

  const root = document.documentElement
  root.style.setProperty('--th-transition-x', `${x}px`)
  root.style.setProperty('--th-transition-y', `${y}px`)
  root.style.setProperty('--th-transition-r', `${maxRadius}px`)
  root.classList.add('th-theme-vt-active')

  const transition = doc.startViewTransition(() => {
    applyChange()
  })

  transition.finished.finally(() => {
    root.classList.remove('th-theme-vt-active')
  })
}

export function mergeUiConfig(raw: unknown): UiConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_UI_CONFIG }
  const obj = raw as Partial<UiConfig>
  const colors = obj.customColors as Partial<CustomThemeColors> | undefined
  return {
    preset: obj.preset ?? DEFAULT_UI_CONFIG.preset,
    customColors: {
      bg: colors?.bg ?? DEFAULT_UI_CONFIG.customColors.bg,
      surface: colors?.surface ?? DEFAULT_UI_CONFIG.customColors.surface,
      text: colors?.text ?? DEFAULT_UI_CONFIG.customColors.text,
      accent: colors?.accent ?? DEFAULT_UI_CONFIG.customColors.accent,
    },
    emojiStyle: obj.emojiStyle === 'grayscale' ? 'grayscale' : 'color',
    radius:
      obj.radius === 'sharp' || obj.radius === 'round' || obj.radius === 'soft'
        ? obj.radius
        : DEFAULT_UI_CONFIG.radius,
    ambientGradient: obj.ambientGradient !== false,
  }
}
