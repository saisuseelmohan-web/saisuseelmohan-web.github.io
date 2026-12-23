import { setUpTheme } from './theme'

const root = document.documentElement
setUpTheme()

// Header: solid once the page moves, away while reading down, back when scrolling up.
const top = document.querySelector<HTMLElement>('[data-top]')!
let last = scrollY
addEventListener(
  'scroll',
  () => {
    const y = scrollY
    top.toggleAttribute('data-solid', y > 40)
    if (Math.abs(y - last) > 6) {
      top.toggleAttribute('data-away', y > last && y > 300)
      last = y
    }
  },
  { passive: true },
)

// The fixed WhatsApp button hides while the same button is already on the screen.
const bar = document.querySelector<HTMLElement>('[data-bar]')!
const seen = new Set<Element>()
const watcher = new IntersectionObserver((entries) => {
  entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)))
  bar.toggleAttribute('data-hidden', seen.size > 0)
})
document.querySelectorAll('[data-quote=hero], [data-quote=contact]').forEach((b) => watcher.observe(b))

/** Everything the page needs also works without 3D, so any failure falls back to the still pictures. */
function useStills() {
  root.dataset.mode = 'still'
  delete root.dataset.scene
  // The street is shorter without 3D, so scroll effects measure the page again.
  dispatchEvent(new Event('resize'))
}

async function start() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    if (!calm) await import('./motion').then((m) => m.startMotion())
    if (root.dataset.mode === '3d') await import('../scene/mount').then((m) => m.mountScene(useStills))
  } catch (error) {
    console.warn('3D is off, still pictures are shown instead.', error)
    useStills()
  }
}

// Text first: 3D is only fetched after the page has loaded and the browser is idle.
const whenIdle = (run: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 1500 }) : setTimeout(run, 300))
if (document.readyState === 'complete') whenIdle(start)
else addEventListener('load', () => whenIdle(start), { once: true })
