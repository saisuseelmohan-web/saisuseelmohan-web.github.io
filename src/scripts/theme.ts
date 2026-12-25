/** Light and dark switch, with a band of sky that crosses the page (0.62 s). */
export type Theme = 'light' | 'dark'
const root = document.documentElement

export const currentTheme = (): Theme => (root.dataset.theme === 'light' ? 'light' : 'dark')

function apply(theme: Theme) {
  root.dataset.theme = theme
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => (m.content = theme === 'light' ? '#cbe6fb' : '#070b20'))
  document.querySelectorAll('[data-theme-switch]').forEach((b) => b.setAttribute('aria-checked', String(theme === 'dark')))
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }))
}

let busy = false
function change(theme: Theme) {
  try {
    localStorage.setItem('theme', theme)
  } catch {
    // Private windows may refuse storage. The switch still works for this visit.
  }
  const sweep = document.querySelector<HTMLElement>('[data-sweep]')
  if (!sweep || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(theme)
  busy = true
  sweep.style.visibility = 'visible'
  const run = sweep.firstElementChild!.animate([{ transform: 'translateY(70%)' }, { transform: 'translateY(-100%)' }], { duration: 620, easing: 'cubic-bezier(0.45, 0.1, 0.55, 0.9)', fill: 'both' })
  setTimeout(() => apply(theme), 300)
  run.finished.finally(() => {
    run.cancel()
    sweep.style.visibility = 'hidden'
    busy = false
  })
}

export function setUpTheme() {
  // Follows the device, for example at sunset, until the visitor chooses a theme.
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
    let saved: string | null = null
    try {
      saved = localStorage.getItem('theme')
    } catch {
      // Storage may be blocked.
    }
    if (!saved) apply(e.matches ? 'light' : 'dark')
  })
  document.querySelectorAll('[data-theme-switch]').forEach((b) => {
    b.setAttribute('aria-checked', String(currentTheme() === 'dark'))
    b.addEventListener('click', () => {
      if (!busy) change(currentTheme() === 'dark' ? 'light' : 'dark')
    })
  })
}
