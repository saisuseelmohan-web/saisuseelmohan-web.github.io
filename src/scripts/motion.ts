import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'

/** Values the page shares with the 3D scene. */
export const shared = { route: 0, routeX: 0, routeY: 0, routeOn: false }

let lenis: Lenis | undefined
let settled = false

/** Shows every heading at once and measures the page again. Used when the 3D stops. */
export function settle() {
  settled = true
  for (const t of ScrollTrigger.getAll()) if (t.vars.once) t.animation?.progress(1)
  ScrollTrigger.refresh()
}

/** Moves the page without an animation. */
export function jump(by: number) {
  if (lenis) lenis.scrollTo(scrollY + by, { immediate: true, force: true })
  else scrollBy({ top: by, behavior: 'instant' })
}

/** On a narrow screen the camera reaches each building a little later, so its words change later too. */
const tall = matchMedia('(max-aspect-ratio: 9/10)')

export async function startMotion() {
  gsap.registerPlugin(ScrollTrigger, SplitText)

  // Smooth wheel scrolling on computers. Phones keep their own natural scrolling.
  if (matchMedia('(pointer: fine)').matches) {
    const smooth = (lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 }))
    smooth.on('scroll', ScrollTrigger.update)
    gsap.ticker.add((time) => smooth.raf(time * 1000))
    gsap.ticker.lagSmoothing(0)
  }

  // One small job at a time, so the page can react to a tap in between.
  for (const job of [liftWords, walkStreet, flyRoute, tickPoints, raiseHeadings]) {
    await quiet()
    job()
  }
  document.fonts.ready.then(() => ScrollTrigger.refresh())
}

const quiet = () => new Promise<void>((done) => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 300 }) : setTimeout(done, 16)))

/** The ticks beside each list appear one after another. */
function tickPoints() {
  document.querySelectorAll('.points').forEach((list) => {
    gsap.from(list.querySelectorAll('svg'), {
      scale: 0,
      duration: 0.5,
      ease: 'back.out(2.4)',
      stagger: 0.12,
      scrollTrigger: { trigger: list, start: 'top 82%', once: true },
    })
  })
}

/** Headings unfold upwards, word by word. */
function raiseHeadings() {
  document.querySelectorAll<HTMLElement>('[data-rise]').forEach((el) => {
    if (settled || el.getBoundingClientRect().top < innerHeight * 0.8) return
    SplitText.create(el, {
      type: 'words',
      onSplit: (self) =>
        gsap.from(self.words, {
          onComplete: () => self.revert(),
          opacity: 0,
          yPercent: 60,
          rotationX: -70,
          transformOrigin: '50% 100%',
          duration: 0.8,
          ease: 'power3.out',
          stagger: 0.05,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        }),
    })
  })
}

/** While the camera falls towards India, the first words rise faster than the page. */
function liftWords() {
  const text = document.querySelector<HTMLElement>('.hero__text')
  if (!text || document.documentElement.dataset.mode !== '3d') return
  gsap.matchMedia().add('(min-width: 1024px)', () => {
    gsap.to(text, { y: () => innerHeight * -0.55, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: () => `+=${innerHeight * 0.75}`, scrub: true, invalidateOnRefresh: true } })
  })
}

/** In the street, the words change as the plane passes each building. */
function walkStreet() {
  const street = document.querySelector<HTMLElement>('[data-street]')
  if (!street) return
  street.setAttribute('data-walk', '')
  const stops = [...street.querySelectorAll<HTMLElement>('[data-stop]')]
  const show = (p: number) => {
    const now = p < 0.09 || p >= 0.89 ? -1 : p < (tall.matches ? 0.355 : 0.33) ? 0 : p < (tall.matches ? 0.605 : 0.55) ? 1 : 2
    stops.forEach((s, i) => s.toggleAttribute('data-now', i === now))
    street.toggleAttribute('data-open', p >= 0.7)
    // Through the door: only the page itself is left.
    street.toggleAttribute('data-out', p >= 0.89)
    street.toggleAttribute('data-through', p >= 0.982)
  }
  ScrollTrigger.create({ trigger: street, start: 'top top', end: 'bottom bottom', onUpdate: (s) => show(s.progress), onRefresh: (s) => show(s.progress) })
  // The street waits behind the clouds until the camera is through them.
  const here = (s: ScrollTrigger) => street.toggleAttribute('data-here', s.scroll() >= s.start)
  ScrollTrigger.create({ trigger: street, start: 'top top+=1', end: 'max', onToggle: here, onRefresh: here })
}

/** The plane's route in "How it works" fills in as you scroll. */
function flyRoute() {
  const track = document.querySelector<HTMLElement>('[data-route]')
  if (!track) return
  const svg = track.querySelector('svg')!
  const all = track.querySelector<SVGPathElement>('.route-all')!
  const flown = track.querySelector<SVGPathElement>('.route-flown')!
  const items = [...track.querySelectorAll<HTMLElement>('[data-step]')]
  const state = { v: 0 }
  // Drawn in real pixels, so distances along it are right at any height.
  const draw = () => {
    const w = svg.clientWidth
    const h = svg.clientHeight
    if (!w || !h) return
    const bends = Math.max(4, Math.round(h / 150))
    let d = `M ${w / 2} 0`
    for (let i = 0; i < bends; i++) {
      const y = (h / bends) * i
      const out = w / 2 + (i % 2 ? -1 : 1) * w * (0.3 + 0.1 * Math.sin(i * 2.3))
      d += ` C ${out} ${y + h / bends / 3}, ${out} ${y + (h / bends) * 0.66}, ${w / 2} ${y + h / bends}`
    }
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    for (const p of [all, flown]) p.setAttribute('d', d)
    update()
  }
  const update = () => {
    const long = all.getTotalLength()
    const at = all.getPointAtLength(state.v * long)
    flown.style.strokeDasharray = `${state.v * long} ${long}`
    const box = svg.getBoundingClientRect()
    shared.route = state.v
    shared.routeX = box.left + at.x
    shared.routeY = box.top + scrollY + at.y
    items.forEach((item) => item.toggleAttribute('data-reached', item.offsetTop / track.offsetHeight < state.v + 0.02))
  }
  draw()
  gsap.to(state, {
    v: 1,
    ease: 'none',
    onUpdate: update,
    scrollTrigger: { trigger: track, start: 'top 62%', end: 'bottom 55%', scrub: 0.4, onToggle: (s) => (shared.routeOn = s.isActive), onRefresh: draw },
  })
}
