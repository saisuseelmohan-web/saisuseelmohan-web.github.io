/** Light and dark switch, with a quick sweep of flame across the page (0.56 s). */
export type Theme = 'light' | 'dark'
const root = document.documentElement

export const currentTheme = (): Theme => (root.dataset.theme === 'light' ? 'light' : 'dark')

function apply(theme: Theme) {
  root.dataset.theme = theme
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = theme === 'light' ? '#fff7ea' : '#150908'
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
  const layers = [...sweep.querySelectorAll('svg')]
  const runs = layers.map((layer, i) =>
    layer.animate([{ transform: 'translateY(56%)' }, { transform: 'translateY(-102%)' }], {
      duration: 470,
      delay: i * 45,
      easing: 'cubic-bezier(0.45, 0.1, 0.55, 0.9)',
      fill: 'both',
    }),
  )
  setTimeout(() => apply(theme), 265)
  Promise.all(runs.map((r) => r.finished)).finally(() => {
    runs.forEach((r) => r.cancel())
    sweep.style.visibility = 'hidden'
    busy = false
  })
}

export function setUpTheme() {
  document.querySelectorAll('[data-theme-switch]').forEach((b) => {
    b.setAttribute('aria-checked', String(currentTheme() === 'dark'))
    b.addEventListener('click', () => {
      if (!busy) change(currentTheme() === 'dark' ? 'light' : 'dark')
    })
  })
}
