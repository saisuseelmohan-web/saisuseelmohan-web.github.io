import { setUpTheme } from './theme'

const root = document.documentElement
setUpTheme()

// Header: solid once the page moves. On phones it leaves while reading down and comes back when scrolling up.
// On computers it stays, because it holds the WhatsApp button there.
const wide = matchMedia('(min-width: 1260px)')
const top = document.querySelector<HTMLElement>('[data-top]')!
let last = scrollY
addEventListener(
  'scroll',
  () => {
    const y = scrollY
    top.toggleAttribute('data-solid', y > 40)
    if (Math.abs(y - last) > 6) {
      top.toggleAttribute('data-away', !wide.matches && y > last && y > 300)
      last = y
    }
  },
  { passive: true },
)

// The fixed WhatsApp button steps back while the same button, or the message builder with its own button, is on the screen.
const fixed = document.querySelectorAll<HTMLElement>('[data-bar], [data-quote=top]')
const seen = new Set<Element>()
const watcher = new IntersectionObserver((entries) => {
  entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)))
  fixed.forEach((el) => el.toggleAttribute('data-hidden', seen.size > 0))
})
document.querySelectorAll('[data-quote=hero], [data-quote=contact], [data-builder]').forEach((b) => watcher.observe(b))

let motion: typeof import('./motion') | undefined

/** Everything the page needs also works without 3D, so any failure falls back to the still pictures. */
function useStills() {
  if (root.dataset.mode === 'still' && !root.dataset.scene) return motion?.settle()
  // The street is shorter without 3D. The reader stays at the same place of the page.
  const place = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('section')
  const before = place?.getBoundingClientRect().top ?? 0
  root.dataset.mode = 'still'
  delete root.dataset.scene
  const box = place?.getBoundingClientRect()
  let jump = (box?.top ?? 0) - before
  // The first screen and the street are much shorter without 3D, so there the start of the street comes to the top.
  if (box && place?.matches('.hero')) jump = box.bottom < innerHeight / 2 ? box.bottom : 0
  if (box && place?.matches('[data-street]')) jump = box.top
  if (place) {
    if (motion) motion.jump(jump)
    else scrollBy({ top: jump, behavior: 'instant' })
  }
  motion?.settle()
}

/** Without a working graphics chip the computer would have to draw every point itself, which freezes the page. */
function hasGraphics() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!gl) return false
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return !/swiftshader|llvmpipe|softpipe|basic render/i.test(name)
}

async function start() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  try {
    if (!calm.matches) {
      motion = await import('./motion')
      await motion.startMotion()
    }
    if (root.dataset.mode === '3d') {
      if (hasGraphics()) await import('../scene/mount').then((m) => m.mountScene(useStills))
      else useStills()
    }
  } catch (error) {
    console.warn('3D is off, still pictures are shown instead.', error)
    useStills()
  }
  // Someone who asks for less motion during the visit gets the calm page, with a fresh start.
  calm.addEventListener('change', (e) => e.matches && location.reload())
}

// On paper every heading is visible, also those the visitor has not reached yet.
addEventListener('beforeprint', () => motion?.settle())

// Turning the phone changes the height of everything. Afterwards the reader is back at the same words.
const parts = [...document.querySelectorAll<HTMLElement>('main > section, main article, main li, main details, main .builder, main .gadget, .foot')].reverse()
const LINE = 110
let width = innerWidth
let place: { part: HTMLElement; share: number } | undefined
let turning = 0
/** How far a part has to be scrolled, from its first to its last position. Tall parts that stand still are counted by their walk. */
const range = (part: HTMLElement) => (part.matches('.hero, [data-street]') ? { from: 0, length: Math.max(1, part.offsetHeight - innerHeight) } : { from: LINE, length: Math.max(1, part.offsetHeight) })
addEventListener(
  'scroll',
  () => {
    if (innerWidth !== width || turning) return
    const part = parts.find((p) => {
      const box = p.getBoundingClientRect()
      return box.top <= LINE && box.bottom > LINE
    })
    if (!part) return (place = undefined)
    const { from, length } = range(part)
    place = { part, share: (from - part.getBoundingClientRect().top) / length }
  },
  { passive: true },
)
addEventListener('resize', () => {
  if (innerWidth === width) return
  clearTimeout(turning)
  turning = window.setTimeout(() => {
    width = innerWidth
    turning = 0
    if (!place || scrollY < 40) return
    const { from, length } = range(place.part)
    const by = place.part.getBoundingClientRect().top - from + place.share * length
    if (Math.abs(by) < 4) return
    if (motion) motion.jump(by)
    else scrollBy({ top: by, behavior: 'instant' })
  }, 320)
})

// Text first: 3D is only fetched after the page has loaded and the browser is idle.
const whenIdle = (run: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 1500 }) : setTimeout(run, 300))
if (document.readyState === 'complete') whenIdle(start)
else addEventListener('load', () => whenIdle(start), { once: true })
